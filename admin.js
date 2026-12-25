import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore, doc, getDoc, setDoc, collection, query, where,
  onSnapshot, deleteDoc, serverTimestamp, writeBatch
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
function renderReminderStatus(data) {
  const fmt = ts => ts?.toDate ? ts.toDate().toLocaleString("si-LK", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" }) : "";
  const kinds = { evening: "හවස මතක් කිරීම", closing: "අවසන් වීමට පෙර මතක් කිරීම", test: "පරීක්ෂණ" };
  if (!data) { $("reminderSubscribers").textContent = "තවම Reminder run එකක් සිදු වී නැත (GitHub Actions පරීක්ෂා කරන්න)."; $("reminderLast").textContent = ""; $("reminderError").hidden = true; return; }
  $("reminderSubscribers").textContent = `🔔 Reminders සක්‍රිය කළ customers: ${data.subscribers ?? 0}${data.checkedAt ? ` (පරීක්ෂා කළේ ${fmt(data.checkedAt)})` : ""}`;
  $("reminderLast").textContent = data.lastSentAt ? `අවසන් යැවීම: ${kinds[data.lastKind] || data.lastKind} – ${fmt(data.lastSentAt)} – සාර්ථක ${data.lastSent ?? 0}, අසාර්ථක ${data.lastFailed ?? 0}` : "තවම notification යවා නැත.";
  $("reminderError").hidden = !data.lastError; $("reminderError").textContent = data.lastError ? `⚠️ අවසන් දෝෂය: ${data.lastError}` : "";
}
function listenReminderStatus() {
  onSnapshot(doc(db, "pushState", "last"), snap => renderReminderStatus(snap.exists() ? snap.data() : null), () => { $("reminderSubscribers").textContent = "Reminder තත්ත්වය කියවීමට නොහැක (Firestore Rules Publish කරන්න)."; });
}
let db, orders = [], activeOrder = null, ordersUnsubscribe = null;
let selectedDate = "";
let dateRolloverBusy = false;
let notificationRegistration = null;
let closingNotificationTimer = null;
let notificationWasHandled = false;
const NOTIFICATION_PREF_KEY = "foodOrderClosingNotificationEnabled";
const DEFAULTS = { openingTime: "07:00", closingTime: "10:00", cancelMinutes: 2, eggOptionEnabled: false, normalPrice: 0, eggPrice: 0, appTheme: "forest", profileColour: "#1F5A40", appWallpaper: "none", wallpaperBrightness: 80 };

function message(text, error = false) {
  // Success status banners were removed to keep the dashboard compact.
  if (error) alert(text);
}
function previousSriLankaDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day - 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}-${String(date.getUTCDate()).padStart(2,"0")}`;
}
function sriLankaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}
function slMinutesNow() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return Number(p.hour) * 60 + Number(p.minute);
}
function toMinutes(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value || "")) return -1;
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}
function withinHours(settings) {
  const start = toMinutes(settings?.openingTime || DEFAULTS.openingTime);
  const end = toMinutes(settings?.closingTime || DEFAULTS.closingTime);
  if (start < 0 || end < 0 || start === end) return false;
  const now = slMinutesNow();
  return start < end ? now >= start && now < end : now >= start || now < end;
}
function canAcceptOrders() { return Boolean(activeOrder?.isOpen) && withinHours(activeOrder); }
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function applyAppAppearance(settings) {
  const theme = ["forest", "ocean", "sunset", "royal", "night"].includes(settings?.appTheme) ? settings.appTheme : "forest";
  const wallpaper = ["mist", "sunrise", "aqua", "deep", "rose", "pastel", "none"].includes(settings?.appWallpaper) ? settings.appWallpaper : "none";
  document.documentElement.dataset.appTheme = theme;
  document.documentElement.dataset.appWallpaper = wallpaper;
  const brightness = Math.min(100, Math.max(50, Number(settings?.wallpaperBrightness ?? 80)));
  document.documentElement.style.setProperty("--wallpaper-brightness", `${brightness / 100}`);
  document.documentElement.style.setProperty("--app-accent", /^#[0-9a-fA-F]{6}$/.test(settings?.profileColour || "") ? settings.profileColour : "#1F5A40");
  const root = document.documentElement;
  try {
    localStorage.setItem("foodOrderAppearance", JSON.stringify({ theme, wallpaper, brightness: String(brightness / 100), accent: root.style.getPropertyValue("--app-accent") }));
  } catch (_) {}
  root.classList.remove("booting");
}
function setRadioValue(name, value) {
  const radio = document.querySelector(`input[name="${name}"][value="${CSS.escape(String(value))}"]`);
  if (radio) radio.checked = true;
}
function updateStats() {
  $("totalPeople").textContent = orders.length;
  $("totalMeals").textContent = orders.reduce((sum, order) => sum + Number(order.quantity || 0), 0);
  const collected = orders.reduce((sum, order) => sum + paidFor(order.id), 0);
  const pending = orders.reduce((sum, order) => sum + balanceOf(order), 0);
  $("todayCollected").textContent = fmtMoney(collected);
  $("todayPending").textContent = fmtMoney(pending);
  renderDayChips();
  $("todayPendingNote").textContent = pending > 0 ? `රු. · ${orders.filter(o => balanceOf(o) > 0).length} දෙනෙක්` : "රු. · සියල්ල ගෙවා ඇත ✓";
}
function renderOrders() {
  const search = $("searchInput").value.trim().toLocaleLowerCase("si-LK");
  const filtered = orders.filter(order => `${order.name || ""} ${order.phone || ""}`.toLocaleLowerCase("si-LK").includes(search));
  $("ordersBody").innerHTML = filtered.length ? filtered.map((order, index) => `
    <tr><td>${index + 1}</td><td>${escapeHtml(order.name)}</td><td>${escapeHtml(order.phone || "—")}</td><td>${order.mealType === "egg" ? "බිත්තර" : "සාමාන්‍ය"}</td><td>${Number(order.quantity)}</td><td>${Number(order.totalPrice || 0).toLocaleString("en-LK")}</td><td>${payCell(order)}</td>
    <td class="no-print"><button class="btn row-delete" type="button" data-delete="${escapeHtml(order.id)}">මකන්න</button></td></tr>`).join("")
    : `<tr><td colspan="8" class="empty-cell">ඇණවුම් හමු නොවීය.</td></tr>`;
  $("ordersBody").querySelectorAll("[data-delete]").forEach(button => button.addEventListener("click", () => removeOrder(button.dataset.delete)));
  updateStats();
}
async function removeOrder(id) {
  const hadPayment = paidFor(id) > 0;
  if (!confirm(hadPayment ? "මෙම ඇණවුමට ගෙවීමක් සටහන් වී ඇත. ඇණවුම සහ ගෙවීම් සටහන දෙකම මකා දැමීමට අවශ්‍යද?" : "මෙම ඇණවුම මකා දැමීමට අවශ්‍යද?")) return;
  try { await deleteDoc(doc(db, "orders", id)); if (payments.has(id)) await deleteDoc(doc(db, "payRecords", id)).catch(() => {}); message("ඇණවුම මකා දැමුවා."); }
  catch (error) { alert("ඇණවුම මකා දැමීමට නොහැකි වුණා. " + error.message); }
}
function scheduleWindowState(settings) {
  const start = toMinutes(settings?.openingTime || DEFAULTS.openingTime);
  const end = toMinutes(settings?.closingTime || DEFAULTS.closingTime);
  const now = slMinutesNow();
  if (start < 0 || end < 0 || start === end) return "invalid";
  if (start < end) return now < start ? "waiting" : now >= end ? "ended" : "open";
  return now >= start || now < end ? "open" : "waiting";
}
function updateOrderStatus() {
  const scheduleEnabled = Boolean(activeOrder?.isOpen);
  if (activeOrder?.eggOptionEnabled && scheduleWindowState(activeOrder) === "ended" && db) {
    activeOrder = { ...activeOrder, eggOptionEnabled: false };
    setDoc(doc(db, "settings", "activeOrder"), { ...activeOrder, updatedAt: serverTimestamp() }).catch(error => console.warn("Could not auto-disable egg option", error));
    const eggToggle = $("eggOptionEnabled"); if (eggToggle) eggToggle.checked = false;
  }
  const windowState = scheduleWindowState(activeOrder);
  const status = !scheduleEnabled ? "කාලසටහන අක්‍රියයි" : windowState === "open" ? "ඇණවුම් විවෘතයි" : windowState === "waiting" ? "ආරම්භ වීමට නියමිතයි" : windowState === "ended" ? "අද කාලය අවසන්" : "වේලා සැකසුම පරීක්ෂා කරන්න";
  $("orderStatus").textContent = status;
  $("orderStatus").classList.toggle("closed", !scheduleEnabled || windowState !== "open");
  $("orderStatus").classList.toggle("is-open", scheduleEnabled && windowState === "open");
  $("toggleOrdersButton").textContent = scheduleEnabled ? "කාලසටහන අක්‍රිය කරන්න" : "කාලසටහන සක්‍රිය කරන්න";
}
async function loadSettings() {
  const ref = doc(db, "settings", "activeOrder");
  const snapshot = await getDoc(ref);
  if (snapshot.exists()) activeOrder = { ...DEFAULTS, ...snapshot.data() };
  else {
    activeOrder = { date: sriLankaToday(), previousDate: previousSriLankaDate(sriLankaToday()), title: "දවල් කෑම ඇණවුම්", isOpen: false, ...DEFAULTS };
    await setDoc(ref, { ...activeOrder, updatedAt: serverTimestamp() });
  }
  // A new Sri Lankan calendar day starts a fresh order session.
  // Keep the meal/time settings, but close ordering until Management opens it again.
  const today = sriLankaToday();
  if (activeOrder.date !== today) {
    activeOrder = { ...activeOrder, previousDate: previousSriLankaDate(today), date: today, eggOptionEnabled: false };
    await setDoc(ref, { ...activeOrder, updatedAt: serverTimestamp() });
  } else {
    const migrated = { ...activeOrder, previousDate: activeOrder.previousDate || previousSriLankaDate(today), ...Object.fromEntries(Object.entries(DEFAULTS).filter(([key]) => activeOrder[key] === undefined)) };
    if (Object.keys(migrated).some(key => activeOrder[key] !== migrated[key])) {
      activeOrder = migrated;
      await setDoc(ref, { ...activeOrder, updatedAt: serverTimestamp() });
    }
  }
  if (activeOrder.eggOptionEnabled && scheduleWindowState(activeOrder) === "ended") {
    activeOrder = { ...activeOrder, eggOptionEnabled: false };
    await setDoc(ref, { ...activeOrder, updatedAt: serverTimestamp() });
  }
  activeOrder.openingMinute = toMinutes(activeOrder.openingTime || DEFAULTS.openingTime);
  activeOrder.closingMinute = toMinutes(activeOrder.closingTime || DEFAULTS.closingTime);
  $("activeDate").value = activeOrder.date || sriLankaToday();
  $("manualOrderDate").value = selectedDate || activeOrder.date || sriLankaToday();
  $("activeTitle").value = activeOrder.title || "";
  $("openingTime").value = activeOrder.openingTime || DEFAULTS.openingTime;
  $("closingTime").value = activeOrder.closingTime || DEFAULTS.closingTime;
  $("cancelMinutes").value = String(activeOrder.cancelMinutes || DEFAULTS.cancelMinutes);
  $("eggOptionEnabled").checked = Boolean(activeOrder.eggOptionEnabled);
  $("normalPrice").value = Number(activeOrder.normalPrice || 0) || "";
  $("eggPrice").value = Number(activeOrder.eggPrice || 0) || "";
  setRadioValue("appTheme", activeOrder.appTheme || "forest");
  setRadioValue("profileColour", activeOrder.profileColour || "#1F5A40");
  setRadioValue("appWallpaper", activeOrder.appWallpaper || "none");
  $("wallpaperBrightness").value = Number(activeOrder.wallpaperBrightness ?? 80);
  $("wallpaperBrightnessValue").textContent = `${$("wallpaperBrightness").value}%`;
  applyAppAppearance(activeOrder);
  updateOrderStatus();
  updateManualPricePreview();
  scheduleClosingNotification();
}
function listenForOrders(date) {
  selectedDate = date;
  $("listDateLabel").textContent = `ඇණවුම් දිනය: ${date}`;
  if (ordersUnsubscribe) ordersUnsubscribe();
  ordersUnsubscribe = onSnapshot(query(collection(db, "orders"), where("orderDate", "==", date)), snapshot => {
    orders = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || "", "si"));
    renderOrders();
    $("listMessage").textContent = `මෙම දිනය සඳහා ඇණවුම් ${orders.length}ක් ඇත.`;
    if (new URLSearchParams(location.search).get("downloadOrders") === "1") handleNotificationDownloadRequest();
  }, error => { console.error(error); $("listMessage").textContent = "ඇණවුම් ලබාගැනීමට නොහැකි වුණා: " + error.message; });
}
async function createManualOrder() {
  const date = $("manualOrderDate").value;
  const name = $("manualCustomerName").value.trim().replace(/\s+/g, " ");
  const phone = $("manualCustomerPhone").value.replace(/\D/g, "");
  const mealType = $("manualMealType").value;
  const quantity = Number($("manualQuantity").value);
  if (!date) return alert("ඇණවුම් දිනය තෝරන්න.");
  if (name.length < 2) return alert("Customer නම නිවැරදිව ඇතුළත් කරන්න.");
  if (!/^07[0-9]{8}$/.test(phone)) return alert("දුරකථන අංකය 07XXXXXXXX ආකාරයට ඇතුළත් කරන්න.");
  if (![1,2,3,4].includes(quantity)) return alert("කෑම ප්‍රමාණය තෝරන්න.");
  if (mealType === "egg" && !activeOrder?.eggOptionEnabled) return alert("බිත්තර කෑම විකල්පය Settings තුළ සක්‍රිය කර නැහැ.");
  const unitPrice = Number(mealType === "egg" ? activeOrder?.eggPrice : activeOrder?.normalPrice) || 0;
  const totalPrice = unitPrice * quantity;
  const normalizedName = name.toLocaleLowerCase("si-LK");
  const id = await sha256(`${date}|${normalizedName}|${phone}`);
  try {
    await setDoc(doc(db, "orders", id), { name, normalizedName, phone, quantity, mealType, unitPrice, totalPrice, orderDate: date, manualEntry: true, createdAt: serverTimestamp() });
    $("manualCustomerName").value = ""; $("manualCustomerPhone").value = "";
    if (selectedDate !== date) { $("activeDate").value = date; listenForOrders(date); }
    alert(`Manual Order එක ${date} දිනට සාර්ථකව ඇතුළත් කළා.`);
  } catch (error) {
    console.error(error);
    if (error.code === "permission-denied" || error.code === "already-exists") alert("මෙම දිනයේ එකම නම සහ දුරකථන අංකයෙන් Order එකක් තිබෙනවා, නැතහොත් Firebase Rules Publish කර නැහැ. " + error.message);
    else alert("Manual Order එක Save කිරීමට නොහැකි වුණා. " + error.message);
  }
}
function updateManualPricePreview() {
  const type = $("manualMealType").value, qty = Number($("manualQuantity").value || 1);
  const price = Number(type === "egg" ? activeOrder?.eggPrice : activeOrder?.normalPrice) || 0;
  $("manualPricePreview").textContent = `එකක මිල: රු. ${price.toLocaleString("en-LK")} · මුළු මුදල: රු. ${(price * qty).toLocaleString("en-LK")}`;
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function refreshAll() {
  try { await loadSettings(); startLedger(); listenForOrders($("activeDate").value || sriLankaToday()); message("Admin පාලක පිටුව සූදානම්."); }
  catch (error) { console.error(error); message("Dashboard දත්ත ලබාගැනීමට නොහැකි වුණා. Firebase Rules සහ Configuration පරීක්ෂා කරන්න. " + error.message, true); }
}
async function downloadOrderImage() {
  const rows = orders.slice().sort((a, b) => (a.name || "").localeCompare(b.name || "", "si"));
  if (!rows.length) return alert("රූපයක් සෑදීමට ඇණවුම් කිසිවක් නැහැ.");
  if (document.fonts?.ready) await document.fonts.ready;
  const width = 1080, pad = 64, rowHeight = 78, headerHeight = 330;
  const height = 530 + rows.length * rowHeight;
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f5f7f5"; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#123b2b"; ctx.fillRect(0, 0, width, 245);
  ctx.fillStyle = "#b9f2cd"; ctx.font = "700 25px Inter, sans-serif"; ctx.fillText("FOOD ORDER MANAGEMENT", pad, 66);
  ctx.fillStyle = "#ffffff"; ctx.font = "800 48px 'Noto Sans Sinhala', sans-serif"; ctx.fillText("අද ලැබුණු කෑම ඇණවුම්", pad, 137);
  ctx.font = "500 27px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(`දිනය: ${selectedDate || sriLankaToday()}`, pad, 194);
  const mealTitle = activeOrder?.title || "දෛනික කෑම ඇණවුම්";
  ctx.fillStyle = "#25352c"; ctx.font = "700 31px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(mealTitle, pad, 300);
  ctx.fillStyle = "#e2eee6"; ctx.fillRect(pad, 350, width - pad * 2, 68);
  ctx.fillStyle = "#24543a"; ctx.font = "700 24px 'Noto Sans Sinhala', sans-serif";
  ctx.fillText("අංකය", pad + 15, 394); ctx.fillText("නම", pad + 125, 394); ctx.fillText("දුරකථන අංකය", 660, 394); ctx.fillText("වර්ගය", 820, 394); ctx.fillText("ප්‍රමාණය", 930, 394);
  rows.forEach((order, index) => {
    const y = 418 + index * rowHeight;
    ctx.fillStyle = index % 2 ? "#ffffff" : "#edf3ef"; ctx.fillRect(pad, y, width - pad * 2, rowHeight);
    ctx.fillStyle = "#202923"; ctx.font = "600 25px Inter, 'Noto Sans Sinhala', sans-serif";
    ctx.fillText(String(index + 1), pad + 20, y + 48);
    ctx.font = "600 25px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(String(order.name || "").slice(0, 24), pad + 125, y + 48);
    ctx.font = "500 23px Inter, sans-serif"; ctx.fillText(String(order.phone || "—"), 660, y + 48);
    ctx.font = "600 20px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(order.mealType === "egg" ? "බිත්තර" : "සාමාන්‍ය", 820, y + 48);
    ctx.font = "700 26px Inter, sans-serif"; ctx.fillText(String(order.quantity || 0), 955, y + 48);
  });
  const totalMeals = rows.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const footerY = 418 + rows.length * rowHeight + 48;
  ctx.fillStyle = "#123b2b"; ctx.font = "700 25px 'Noto Sans Sinhala', sans-serif";
  ctx.fillText(`මුළු ඇණවුම්: ${rows.length}    |    මුළු කෑම ප්‍රමාණය: ${totalMeals}`, pad, footerY);
  ctx.fillStyle = "#6d786f"; ctx.font = "400 18px Inter, sans-serif"; ctx.fillText("Food Order System", pad, height - 35);

  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) return alert("රූපය සෑදීමට නොහැකි වුණා. නැවත උත්සාහ කරන්න.");
  const file = new File([blob], `food-orders-${selectedDate || sriLankaToday()}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    try { await navigator.share({ title: "අද කෑම ඇණවුම්", text: `දිනය: ${selectedDate}`, files: [file] }); return; }
    catch (error) { if (error.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  alert("ඇණවුම් රූපය Download කළා. දැන් WhatsApp එකට Upload කරන්න.");
}
function closingTimeDate(dateValue, timeValue) {
  if (!dateValue || !timeValue) return null;
  // Construct the target instant using Sri Lanka's fixed UTC+05:30 offset.
  const target = new Date(`${dateValue}T${timeValue}:00+05:30`);
  return Number.isNaN(target.getTime()) ? null : target;
}
function updateNotificationStatus(text) {
  const el = $("notificationStatus");
  if (el) el.textContent = text;
}
async function prepareClosingNotifications() {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    updateNotificationStatus("මෙම Browser එකේ Notification පහසුකම සහාය නොදක්වයි.");
    $("enableNotificationButton").disabled = true;
    return;
  }
  try {
    notificationRegistration = await navigator.serviceWorker.register("./service-worker.js", {
      scope: "./", updateViaCache: "none"
    });
    if (localStorage.getItem(NOTIFICATION_PREF_KEY) === "yes" && Notification.permission === "granted") {
      $("enableNotificationButton").textContent = "Notification සක්‍රියයි";
      updateNotificationStatus("Notification අවසරය ලබාදී ඇත. App එක විවෘතව/Background ක්‍රියාත්මකව තිබෙන විට නියමිත වේලාවට මතක් කරයි.");
      scheduleClosingNotification();
    } else {
      updateNotificationStatus("පළමු වරට “Notification සක්‍රිය කරන්න” ඔබා අවසරය ලබාදෙන්න.");
    }
  } catch (error) {
    console.warn("Notification setup failed:", error);
    updateNotificationStatus("Notification සකස් කිරීමට නොහැකි වුණා. Chrome අවසර පරීක්ෂා කරන්න.");
  }
}
async function enableClosingNotifications() {
  if (!("Notification" in window)) return alert("මෙම Browser එක Notification සඳහා සහාය නොදක්වයි.");
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      updateNotificationStatus("Notification අවසරය ලබාදී නැහැ. Chrome Site Settings තුළ Notifications Allow කරන්න.");
      return;
    }
    notificationRegistration = notificationRegistration || await navigator.serviceWorker.register("./service-worker.js", { scope: "./", updateViaCache: "none" });
    localStorage.setItem(NOTIFICATION_PREF_KEY, "yes");
    $("enableNotificationButton").textContent = "Notification සක්‍රියයි";
    updateNotificationStatus("Notification සක්‍රියයි. අවසන් වේලාවට ළඟා වූ විට මතක් කිරීමක් පෙන්වීමට උත්සාහ කරයි.");
    scheduleClosingNotification();
    alert("Notification අවසරය සාර්ථකයි. නියමිත වේලාවට මතක් කිරීමක් ලැබීමට Management App එක Background එකේ ක්‍රියාත්මකව තිබිය යුතුයි.");
  } catch (error) {
    console.error(error);
    alert("Notification සක්‍රිය කිරීමට නොහැකි වුණා: " + error.message);
  }
}
function scheduleClosingNotification() {
  if (closingNotificationTimer) clearTimeout(closingNotificationTimer);
  if (localStorage.getItem(NOTIFICATION_PREF_KEY) !== "yes" || Notification.permission !== "granted") return;
  if (!activeOrder?.date || !activeOrder?.closingTime) return;

  const target = closingTimeDate(activeOrder.date, activeOrder.closingTime);
  if (!target) return;
  const delay = target.getTime() - Date.now();
  if (delay <= 0) {
    updateNotificationStatus("අද ඇණවුම් අවසන් වන වේලාව පසු වී ඇත. හෙට දිනය සඳහා නැවත සකස් වේ.");
    return;
  }
  updateNotificationStatus(`අද ${activeOrder.closingTime} ට Notification මතක් කිරීම සකසා ඇත. App එක Background එකේ ක්‍රියාත්මකව තිබිය යුතුයි.`);
  closingNotificationTimer = setTimeout(async () => {
    try {
      const registration = notificationRegistration || await navigator.serviceWorker.ready;
      await registration.showNotification("Food Order – ඇණවුම් අවසන්", {
        body: `අද ඇණවුම් අවසන් වන වේලාව ${activeOrder?.closingTime || ""}. Order Image එක ලබාගන්න Touch කරන්න.`,
        icon: "./admin-icon-192.png",
        badge: "./admin-icon-192.png",
        tag: `food-order-closing-${activeOrder?.date || sriLankaToday()}`,
        renotify: false,
        data: { url: `./admin.html?downloadOrders=1&date=${encodeURIComponent(activeOrder?.date || sriLankaToday())}` }
      });
      updateNotificationStatus("අවසන් වේලාව සඳහා Notification එක යැව්වා.");
    } catch (error) {
      console.error("Could not show closing notification:", error);
      updateNotificationStatus("Notification පෙන්වීමට නොහැකි වුණා. Browser අවසර සහ Battery settings පරීක්ෂා කරන්න.");
    }
  }, Math.min(delay, 2147480000));
}
async function handleNotificationDownloadRequest() {
  const params = new URLSearchParams(location.search);
  if (params.get("downloadOrders") !== "1" || notificationWasHandled) return;
  notificationWasHandled = true;
  const requestedDate = params.get("date");
  if (requestedDate && requestedDate !== $("activeDate").value) {
    $("activeDate").value = requestedDate;
    listenForOrders(requestedDate);
  }
  // Wait for the live Firestore query to populate the order list before generating the image.
  const started = Date.now();
  const waitForOrders = () => {
    if (orders.length > 0 || Date.now() - started > 12000) {
      history.replaceState({}, "", location.pathname);
      if (orders.length > 0) downloadOrderImage();
      else alert("එම දිනය සඳහා ඇණවුම් හමු නොවීය. Management App එකෙන් දිනය තෝරා Image / WhatsApp ඔබන්න.");
      return;
    }
    setTimeout(waitForOrders, 400);
  };
  waitForOrders();
}

async function copyCustomerLink() {
  const link = new URL("./index.html", window.location.href).href;
  try { await navigator.clipboard.writeText(link); alert("Customer Link එක Copy කළා."); }
  catch { prompt("Customer Link එක Copy කරන්න:", link); }
}

$("saveSettingsButton").addEventListener("click", async () => {
  const date = $("activeDate").value, title = $("activeTitle").value.trim();
  const openingTime = $("openingTime").value, closingTime = $("closingTime").value;
  const cancelMinutes = Number($("cancelMinutes").value);
  const eggOptionEnabled = $("eggOptionEnabled").checked;
  const normalPrice = Number($("normalPrice").value || 0);
  const eggPrice = Number($("eggPrice").value || 0);
  const appTheme = document.querySelector('input[name="appTheme"]:checked')?.value || "forest";
  const profileColour = document.querySelector('input[name="profileColour"]:checked')?.value || "#1F5A40";
  const appWallpaper = document.querySelector('input[name="appWallpaper"]:checked')?.value || "none";
  const wallpaperBrightness = Math.min(100, Math.max(50, Number($("wallpaperBrightness").value || 80)));
  if (!Number.isFinite(normalPrice) || normalPrice < 0 || !Number.isFinite(eggPrice) || eggPrice < 0) return alert("කෑම මිල නිවැරදිව ඇතුළත් කරන්න.");
  if (eggOptionEnabled && eggPrice <= 0) return alert("බිත්තර කෑම විකල්පය ON කිරීමට පෙර බිත්තර කෑම මිල ඇතුළත් කරන්න.");
  if (!date || title.length < 2) return alert("ඇණවුම් දිනය සහ කෑම විස්තරය ඇතුළත් කරන්න.");
  if (toMinutes(openingTime) < 0 || toMinutes(closingTime) < 0 || openingTime === closingTime) return alert("විවෘත වන සහ අවසන් වන වේලාවන් නිවැරදිව තෝරන්න. වේලාවන් දෙක සමාන විය නොහැක.");
  if (![1, 2, 3, 5, 10].includes(cancelMinutes)) return alert("අවලංගු කිරීමේ කාලය තෝරන්න.");
  try {
    activeOrder = { ...activeOrder, date, title, openingTime, closingTime, openingMinute: toMinutes(openingTime), closingMinute: toMinutes(closingTime), cancelMinutes, eggOptionEnabled, normalPrice, eggPrice, appTheme, profileColour, appWallpaper, wallpaperBrightness, isOpen: true };
    applyAppAppearance(activeOrder);
    await setDoc(doc(db, "settings", "activeOrder"), { ...activeOrder, updatedAt: serverTimestamp() });
    updateOrderStatus(); updateManualPricePreview(); scheduleClosingNotification(); if (selectedDate !== date) listenForOrders(date);
    message("කෑම සහ කාලසටහන Save කළා. නියමිත ආරම්භක වේලාවේදී Orders ස්වයංක්‍රීයව විවෘත වේ.");
  } catch (error) { console.error(error); alert("සැකසුම් Save කිරීමට නොහැකි වුණා. " + error.message); }
});
$("toggleOrdersButton").addEventListener("click", async () => {
  if (!activeOrder) return;
  const next = !activeOrder.isOpen;
  if (next && (!activeOrder.date || !activeOrder.title)) return alert("පළමුව දිනය සහ කෑම විස්තරය Save කරන්න.");
  try {
    activeOrder = { ...activeOrder, isOpen: next, ...(next ? {} : { eggOptionEnabled: false }) };
    await setDoc(doc(db, "settings", "activeOrder"), { ...activeOrder, updatedAt: serverTimestamp() });
    updateOrderStatus(); scheduleClosingNotification(); message(next ? "කාලසටහන සක්‍රිය කළා. නියමිත ආරම්භක වේලාවේදී Orders විවෘත වේ." : "කාලසටහන අක්‍රිය කළා. Orders භාරගන්නේ නැහැ.");
  } catch (error) { activeOrder.isOpen = !next; updateOrderStatus(); alert("තත්ත්වය වෙනස් කිරීමට නොහැකි වුණා. " + error.message); }
});
$("activeDate").addEventListener("change", e => listenForOrders(e.target.value));
$("searchInput").addEventListener("input", renderOrders);
$("refreshButton").addEventListener("click", () => listenForOrders($("activeDate").value || sriLankaToday()));
$("imageButton").addEventListener("click", downloadOrderImage);
$("addManualOrderButton").addEventListener("click", createManualOrder);
$("manualMealType").addEventListener("change", updateManualPricePreview);
$("manualQuantity").addEventListener("change", updateManualPricePreview);
$("enableNotificationButton").addEventListener("click", enableClosingNotifications);
$("copyLinkButton").addEventListener("click", copyCustomerLink);
async function checkSriLankaDateRollover() {
  if (!db || !activeOrder || dateRolloverBusy) return;
  const today = sriLankaToday();
  if (activeOrder.date === today) return;
  dateRolloverBusy = true;
  try {
    activeOrder = { ...activeOrder, previousDate: previousSriLankaDate(today), date: today, eggOptionEnabled: false };
    await setDoc(doc(db, "settings", "activeOrder"), { ...activeOrder, updatedAt: serverTimestamp() });
    $("activeDate").value = today;
    listenForOrders(today);
    updateOrderStatus();
    scheduleClosingNotification();
    message("අලුත් දිනය ආරම්භ වුණා. සක්‍රිය කාලසටහන අනුව අද Orders නියමිත වේලාවේදී විවෘත වේ.");
  } catch (error) {
    console.error("Date rollover failed:", error);
  } finally { dateRolloverBusy = false; }
}
setInterval(() => { updateOrderStatus(); checkSriLankaDateRollover(); }, 10000);


// Compact bottom navigation inspired by the supplied dashboard reference.
document.querySelectorAll("[data-admin-nav]").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll("[data-admin-nav]").forEach(item => item.classList.toggle("active", item === button));
  const destination = button.dataset.adminNav;
  if (destination === "settings") {
    const panel = $("settingsPanel");
    panel.hidden = !panel.hidden;
    if (!panel.hidden) panel.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (destination === "payments") {
    $("settingsPanel").hidden = true;
    $("paymentsCard").scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (destination === "orders") {
    $("settingsPanel").hidden = true;
    $("ordersBody").closest(".orders-card").scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    $("settingsPanel").hidden = true;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}));


// ================= v1.32: Payments ledger =================
const LEDGER_DAYS = 90;
const fmtMoney = n => Number(n || 0).toLocaleString("en-LK");
let ledgerOrders = [], payments = new Map(), ledgerStarted = false, payModalOrderId = null;
const openDebtors = new Set();
function shiftDate(value, days) {
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}
function paidFor(id) { return Number(payments.get(id)?.paid || 0); }
function dueOf(order) { return Number(order?.totalPrice || 0); }
function balanceOf(order) { return Math.max(0, dueOf(order) - paidFor(order.id)); }
function findOrder(id) { return orders.find(o => o.id === id) || ledgerOrders.find(o => o.id === id); }
function paymentError(error) {
  console.error(error);
  if (error?.code === "permission-denied") alert("ගෙවීම Save කිරීමට නොහැකි වුණා. Firebase Rules (payments) Publish කර නැතිව ඇත. README_SI.txt බලන්න.");
  else alert("ගෙවීම Save කිරීමට නොහැකි වුණා. " + (error?.message || ""));
}
async function setPayment(order, amount) {
  const paid = Math.round(Number(amount) * 100) / 100;
  if (!order || !Number.isFinite(paid) || paid < 0 || paid > 1000000) return alert("ගෙවූ මුදල නිවැරදිව ඇතුළත් කරන්න.");
  try {
    if (paid === 0) { if (payments.has(order.id)) await deleteDoc(doc(db, "payRecords", order.id)); return; }
    await setDoc(doc(db, "payRecords", order.id), { orderDate: order.orderDate, name: String(order.name || "").slice(0, 60), phone: String(order.phone || "").slice(0, 10), due: dueOf(order), paid, updatedAt: serverTimestamp() });
  } catch (error) { paymentError(error); }
}
function startLedger() {
  if (ledgerStarted || !db) return;
  ledgerStarted = true;
  const from = shiftDate(sriLankaToday(), -LEDGER_DAYS);
  onSnapshot(query(collection(db, "orders"), where("orderDate", ">=", from)), snap => {
    ledgerOrders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderPayments(); renderOrders();
  }, error => { console.error(error); $("paymentsMessage").textContent = "ඇණවුම් ලබාගැනීමට නොහැකි වුණා: " + error.message; });
  onSnapshot(query(collection(db, "payRecords"), where("orderDate", ">=", from)), snap => {
    payments = new Map(snap.docs.map(d => [d.id, { id: d.id, ...d.data() }]));
    $("paymentsMessage").textContent = "";
    renderPayments(); renderOrders();
  }, error => {
    console.error(error);
    $("paymentsMessage").textContent = error.code === "permission-denied" ? "⚠️ ගෙවීම් කියවීමට නොහැක. අලුත් firestore.rules Firebase Console එකේ Publish කරන්න." : "ගෙවීම් ලබාගැනීමට නොහැකි වුණා: " + error.message;
  });
}
function payCell(order) {
  const due = dueOf(order), paid = paidFor(order.id), id = escapeHtml(order.id);
  if (paid > 0 && paid >= due) return `<div class="pay-cell"><button class="pay-chip paid" type="button" data-pay-edit="${id}">✓ රු.${fmtMoney(paid)}</button></div>`;
  if (paid > 0) return `<div class="pay-cell"><button class="pay-chip partial" type="button" data-pay-edit="${id}">රු.${fmtMoney(paid)} / ${fmtMoney(due)}</button></div>`;
  return `<div class="pay-cell"><button class="pay-chip unpaid" type="button" data-pay-full="${id}">ගෙව්වා ✓</button><button class="pay-edit" type="button" data-pay-edit="${id}" aria-label="මුදල වෙනස් කරන්න">✎</button></div>`;
}
function debtGroups() {
  const map = new Map();
  for (const order of ledgerOrders) {
    const bal = balanceOf(order);
    if (bal <= 0) continue;
    const key = order.phone || order.normalizedName || order.name || order.id;
    if (!map.has(key)) map.set(key, { key, name: order.name || "—", phone: order.phone || "", total: 0, items: [] });
    const g = map.get(key);
    g.total += bal; g.items.push({ order, bal });
    if (order.createdAt?.seconds && (!g.latest || order.createdAt.seconds > g.latest)) { g.latest = order.createdAt.seconds; g.name = order.name || g.name; }
  }
  const groups = [...map.values()];
  groups.forEach(g => g.items.sort((a, b) => String(a.order.orderDate).localeCompare(String(b.order.orderDate))));
  return groups.sort((a, b) => b.total - a.total);
}
function whatsappLink(group) {
  const digits = String(group.phone || "").replace(/\D/g, "");
  if (!/^07\d{8}$/.test(digits)) return "";
  const dates = group.items.map(i => i.order.orderDate);
  const when = dates.length <= 4 ? dates.join(", ") : `දින ${dates.length}ක`;
  const text = `ආයුබෝවන් ${group.name}, ${when} සඳහා කෑම සල්ලි රු. ${fmtMoney(group.total)} ඉතිරියි. කරුණාකර ගෙවන්න. ස්තූතියි 🙏`;
  return `https://wa.me/94${digits.slice(1)}?text=${encodeURIComponent(text)}`;
}
function renderPayments() {
  renderDayChips();
  const groups = debtGroups();
  const total = groups.reduce((s, g) => s + g.total, 0);
  $("debtTotal").textContent = `රු. ${fmtMoney(total)}`;
  $("debtPeople").textContent = groups.length;
  $("debtList").innerHTML = groups.length ? groups.map(g => {
    const wa = whatsappLink(g), key = escapeHtml(g.key);
    return `<details class="debtor" data-key="${key}"${openDebtors.has(g.key) ? " open" : ""}>
      <summary><span class="debtor-name">${escapeHtml(g.name)}</span><span class="debtor-meta">දින ${g.items.length}</span><strong class="debtor-total">රු. ${fmtMoney(g.total)}</strong></summary>
      <div class="debtor-body">
        ${g.items.map(({ order, bal }) => `<div class="debt-line"><span>${escapeHtml(order.orderDate)}${paidFor(order.id) > 0 ? ` <small class="muted">(ගෙවූ ${fmtMoney(paidFor(order.id))})</small>` : ""}</span><strong>රු. ${fmtMoney(bal)}</strong><button class="btn btn-soft" type="button" data-debt-pay="${escapeHtml(order.id)}">ගෙව්වා ✓</button></div>`).join("")}
        <div class="action-row">
          <button class="btn btn-primary" type="button" data-debt-payall="${key}">සියල්ල ගෙව්වා ✓</button>
          ${wa ? `<a class="btn btn-soft" href="${wa}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
          ${g.phone ? `<a class="btn btn-soft" href="tel:${escapeHtml(g.phone)}">📞 Call</a>` : ""}
        </div>
      </div></details>`;
  }).join("") : `<p class="muted small">🎉 හිඟ මුදල් කිසිවක් නැත.</p>`;
  const days = new Map();
  for (const o of ledgerOrders) {
    const d = days.get(o.orderDate) || { count: 0, due: 0, paid: 0 };
    d.count += 1; d.due += dueOf(o); d.paid += Math.min(paidFor(o.id), Math.max(dueOf(o), paidFor(o.id))); days.set(o.orderDate, d);
  }
  const rows = [...days.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 30);
  $("dailyBody").innerHTML = rows.length ? rows.map(([date, d]) => {
    const pending = Math.max(0, d.due - d.paid);
    return `<tr data-day="${escapeHtml(date)}"><td>${escapeHtml(date)}</td><td>${d.count}</td><td class="ok">${fmtMoney(d.paid)}</td><td class="${pending ? "owed" : "ok"}">${pending ? fmtMoney(pending) : "✓"}</td></tr>`;
  }).join("") : `<tr><td colspan="4" class="empty-cell">දත්ත නැත.</td></tr>`;
}
function openPayModal(id) {
  const order = findOrder(id); if (!order) return;
  payModalOrderId = id;
  $("payModalName").textContent = order.name || "—";
  $("payModalInfo").textContent = `${order.orderDate} · ගෙවිය යුතු: රු. ${fmtMoney(dueOf(order))}` + (paidFor(id) ? ` · ගෙවා ඇත: රු. ${fmtMoney(paidFor(id))}` : "");
  $("payAmount").value = paidFor(id) || dueOf(order) || "";
  $("payOverlay").hidden = false;
}
function closePayModal() { $("payOverlay").hidden = true; payModalOrderId = null; }
async function payAllFor(key) {
  const g = debtGroups().find(x => x.key === key); if (!g) return;
  if (!confirm(`${g.name} ගේ දින ${g.items.length}ක හිඟය (රු. ${fmtMoney(g.total)}) සම්පූර්ණයෙන් ගෙව්වා ලෙස සලකුණු කරන්නද?`)) return;
  try {
    for (let i = 0; i < g.items.length; i += 10) {
      const batch = writeBatch(db);
      g.items.slice(i, i + 10).forEach(({ order }) => batch.set(doc(db, "payRecords", order.id), { orderDate: order.orderDate, name: String(order.name || "").slice(0, 60), phone: String(order.phone || "").slice(0, 10), due: dueOf(order), paid: dueOf(order), updatedAt: serverTimestamp() }));
      await batch.commit();
    }
  } catch (error) { paymentError(error); }
}
async function shareDebts() {
  const groups = debtGroups();
  if (!groups.length) return alert("හිඟ මුදල් කිසිවක් නැත.");
  const total = groups.reduce((s, g) => s + g.total, 0);
  const text = `කෑම සල්ලි හිඟ ලැයිස්තුව (${sriLankaToday()})\n\n` + groups.map((g, i) => `${i + 1}. ${g.name} – රු. ${fmtMoney(g.total)} (දින ${g.items.length})`).join("\n") + `\n\nමුළු හිඟය: රු. ${fmtMoney(total)}`;
  if (navigator.share) { try { await navigator.share({ title: "හිඟ ලැයිස්තුව", text }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text); alert("හිඟ ලැයිස්තුව Copy කළා."); } catch { prompt("Copy කරන්න:", text); }
}
$("ordersBody").addEventListener("click", e => {
  const full = e.target.closest("[data-pay-full]"), edit = e.target.closest("[data-pay-edit]");
  if (full) { const o = findOrder(full.dataset.payFull); if (o) { if (dueOf(o) <= 0) openPayModal(o.id); else setPayment(o, dueOf(o)); } }
  else if (edit) openPayModal(edit.dataset.payEdit);
});
$("debtList").addEventListener("click", e => {
  const one = e.target.closest("[data-debt-pay]"), all = e.target.closest("[data-debt-payall]");
  if (one) { const o = findOrder(one.dataset.debtPay); if (o) setPayment(o, dueOf(o)); }
  else if (all) payAllFor(all.dataset.debtPayall);
});
$("debtList").addEventListener("toggle", e => {
  const key = e.target?.dataset?.key; if (key === undefined) return;
  if (e.target.open) openDebtors.add(key); else openDebtors.delete(key);
}, true);
$("dailyBody").addEventListener("click", e => {
  const row = e.target.closest("[data-day]"); if (!row) return;
  $("activeDate").value = row.dataset.day; listenForOrders(row.dataset.day);
  $("ordersBody").closest(".orders-card").scrollIntoView({ behavior: "smooth", block: "start" });
});
$("shareDebtsButton").addEventListener("click", shareDebts);
$("payFullButton").addEventListener("click", async () => { const o = findOrder(payModalOrderId); if (!o) return; await setPayment(o, dueOf(o)); closePayModal(); });
$("paySaveButton").addEventListener("click", async () => { const o = findOrder(payModalOrderId); if (!o) return; const v = $("payAmount").value; if (v === "") return alert("ගෙවූ මුදල ඇතුළත් කරන්න."); await setPayment(o, v); closePayModal(); });
$("payClearButton").addEventListener("click", async () => { const o = findOrder(payModalOrderId); if (!o) return; await setPayment(o, 0); closePayModal(); });
$("payCloseButton").addEventListener("click", closePayModal);
$("payOverlay").addEventListener("click", e => { if (e.target === $("payOverlay")) closePayModal(); });


// ================= v1.35: last-7-days quick view (for the cook) =================
function renderDayChips() {
  const box = $("dayChips"); if (!box) return;
  const today = sriLankaToday(), stats = new Map();
  for (const o of ledgerOrders) {
    const s = stats.get(o.orderDate) || { n: 0, meals: 0 };
    s.n += 1; s.meals += Number(o.quantity || 0); stats.set(o.orderDate, s);
  }
  box.innerHTML = Array.from({ length: 7 }, (_, i) => shiftDate(today, -i)).map((d, i) => {
    const s = stats.get(d) || { n: 0, meals: 0 };
    const label = i === 0 ? "අද" : i === 1 ? "ඊයේ" : d.slice(5);
    return `<button type="button" class="day-chip${d === selectedDate ? " active" : ""}${s.n ? "" : " empty"}" data-day-chip="${d}"><b>${label}</b><strong>${s.meals}</strong><small>කෑම · ඇණවුම් ${s.n}</small></button>`;
  }).join("");
}
$("dayChips").addEventListener("click", e => {
  const chip = e.target.closest("[data-day-chip]"); if (!chip) return;
  $("activeDate").value = chip.dataset.dayChip; listenForOrders(chip.dataset.dayChip);
});

// ================= v1.32: PIN screen lock =================
const PIN_KEY = "foodOrderAdminPinHash", UNLOCK_KEY = "foodOrderAdminUnlocked";
const storedPin = () => { try { return localStorage.getItem(PIN_KEY) || ""; } catch { return ""; } };
const pinHash = pin => sha256(`food-order-admin-pin|${pin}`);
function refreshPinUi() {
  const has = Boolean(storedPin());
  $("pinStatus").textContent = has ? "✅ PIN Lock සක්‍රියයි. App එක නැවත විවෘත කරන විට PIN ඉල්ලයි." : "PIN Lock සකසා නැත. PIN එකක් දැමුවොත් App එක විවෘත කරන විට ඉල්ලයි.";
  $("pinCurrentRow").hidden = !has; $("removePinButton").hidden = !has; $("lockNowButton").hidden = !has;
}
function lockNow() {
  if (!storedPin()) return;
  try { sessionStorage.removeItem(UNLOCK_KEY); } catch (_) {}
  document.documentElement.classList.add("locked");
  $("lockInput").value = ""; $("lockError").hidden = true; setTimeout(() => $("lockInput").focus(), 50);
}
async function tryUnlock() {
  const pin = $("lockInput").value.trim();
  if (pin && await pinHash(pin) === storedPin()) {
    try { sessionStorage.setItem(UNLOCK_KEY, "1"); } catch (_) {}
    document.documentElement.classList.remove("locked"); $("lockInput").value = ""; $("lockError").hidden = true;
  } else { $("lockError").hidden = false; $("lockInput").value = ""; }
}
async function verifyCurrentPin() {
  if (!storedPin()) return true;
  if (await pinHash($("pinCurrent").value.trim()) === storedPin()) return true;
  alert("වත්මන් PIN එක වැරදියි."); return false;
}
$("savePinButton").addEventListener("click", async () => {
  const next = $("pinNew").value.trim();
  if (!/^\d{4,8}$/.test(next)) return alert("PIN එක ඉලක්කම් 4ත් 8ත් අතර විය යුතුයි.");
  if (!(await verifyCurrentPin())) return;
  try { localStorage.setItem(PIN_KEY, await pinHash(next)); sessionStorage.setItem(UNLOCK_KEY, "1"); } catch (_) { return alert("PIN සුරැකීමට නොහැකි වුණා."); }
  $("pinNew").value = ""; $("pinCurrent").value = ""; refreshPinUi(); alert("PIN Lock සක්‍රිය කළා.");
});
$("removePinButton").addEventListener("click", async () => {
  if (!(await verifyCurrentPin())) return;
  try { localStorage.removeItem(PIN_KEY); } catch (_) {}
  $("pinCurrent").value = ""; document.documentElement.classList.remove("locked"); refreshPinUi(); alert("PIN Lock ඉවත් කළා.");
});
$("lockNowButton").addEventListener("click", lockNow);
$("lockButton").addEventListener("click", tryUnlock);
$("lockInput").addEventListener("keydown", e => { if (e.key === "Enter") tryUnlock(); });
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 5 * 60 * 1000) lockNow();
});
refreshPinUi();
if (document.documentElement.classList.contains("locked")) setTimeout(() => $("lockInput").focus(), 200);

if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) message("firebase-config.js තුළ Firebase Configuration එක පරීක්ෂා කරන්න.", true);
else { try { const app = initializeApp(firebaseConfig); db = getFirestore(app); listenReminderStatus(); refreshAll().then(() => handleNotificationDownloadRequest()); prepareClosingNotifications(); } catch (error) { console.error(error); message("Firebase වෙත සම්බන්ධ වීමට නොහැකි වුණා: " + error.message, true); } }
window.addEventListener("beforeunload", () => ordersUnsubscribe?.());

// LIFE-BUDDY reference: live wallpaper brightness preview
document.addEventListener("DOMContentLoaded", () => {
  const range = document.getElementById("wallpaperBrightness");
  const output = document.getElementById("wallpaperBrightnessValue");
  if (range && output) range.addEventListener("input", () => {
    output.textContent = `${range.value}%`;
    document.documentElement.style.setProperty("--wallpaper-brightness", String(Number(range.value) / 100));
  });
});
