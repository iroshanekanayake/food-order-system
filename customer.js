import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, getDoc, onSnapshot, setDoc, serverTimestamp, collection, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { customerBalances } from "./balances.js";
import { initReminders, markOrdered } from "./customer-push.js";

const $ = id => document.getElementById(id);
const form = $("orderForm"), submitButton = $("submitButton");
let dateChosenByUser = false;
let prevKey = null, prevStops = [], prevRows = [], prevPaid = new Map(), paySettings = null;
let db, activeOrder = null, unsubscribeOrder = null, unsubscribePublicOrders = null, publicOrdersDate = null, pendingOrder = null, customerOrderBlob = null;
function showMessage(text, type = "success") {
  const box = $("formMessage"); box.textContent = text;
  box.className = `message-box ${type === "error" ? "message-error" : "message-success"}`;
}
function sriLankaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}
function formatDate(value) { if (!value) return ""; const [y,m,d] = value.split("-"); return `${d}/${m}/${y}`; }
function configIsReady() { return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId); }
function sriLankaMinutesNow() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map(x => [x.type, x.value])); return Number(p.hour) * 60 + Number(p.minute);
}
function toMinutes(value) { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value || "")) return -1; const [h,m] = value.split(":").map(Number); return h * 60 + m; }
function withinHours(order) {
  const start = toMinutes(order?.openingTime || "07:00"), end = toMinutes(order?.closingTime || "10:00");
  if (start < 0 || end < 0 || start === end) return false;
  const now = sriLankaMinutesNow(); return start < end ? now >= start && now < end : now >= start || now < end;
}
function publicBoardDate(order) {
  const today = sriLankaToday();
  const opening = toMinutes(order?.openingTime || "07:00");
  // Default to yesterday before today's opening; the customer may choose yesterday or any later date.
  const earliest = order?.date && order.date < today ? order.date : (order?.previousDate || previousSriLankaDate(today));
  return opening >= 0 && sriLankaMinutesNow() < opening ? earliest : today;
}
function previousSriLankaDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day - 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}-${String(date.getUTCDate()).padStart(2,"0")}`;
}

function selectedMealType() { return new FormData(form).get("mealType") || "normal"; }
function priceForMeal(type) { return Number(type === "egg" ? activeOrder?.eggPrice : activeOrder?.normalPrice) || 0; }
function updateMealPricePreview() {
  const type = selectedMealType(), qty = Number(new FormData(form).get("quantity") || 1), price = priceForMeal(type);
  $("mealTotalPreview").textContent = price > 0 ? `මුළු මුදල: රු. ${(price * qty).toLocaleString("en-LK")}` : "මෙම කෑම වර්ගයේ මිල තවම සකසා නැත.";
}
function renderMealOptions() {
  const enabled = Boolean(activeOrder?.eggOptionEnabled) && canOrderNow();
  $("mealTypeField").hidden = !enabled;
  $("eggMealOption").hidden = !enabled;
  const normalPrice = priceForMeal("normal"), eggPrice = priceForMeal("egg");
  $("normalPriceLabel").textContent = normalPrice > 0 ? `රු. ${normalPrice.toLocaleString("en-LK")} / එකක්` : "මිල තවම සකසා නැත";
  $("eggPriceLabel").textContent = eggPrice > 0 ? `රු. ${eggPrice.toLocaleString("en-LK")} / එකක්` : "මිල තවම සකසා නැත";
  if (!enabled) form.querySelector('input[name="mealType"][value="normal"]').checked = true;
  updateMealPricePreview();
}
function canOrderNow() { return Boolean(activeOrder?.isOpen) && withinHours(activeOrder); }
function selectedOrderDate() { return $("customerOrderDate").value || publicBoardDate(activeOrder || {}); }
function tomorrowDate() {
  const day = new Date(`${sriLankaToday()}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}
function updateCustomerDateRange() {
  $("foodDate").value = formatDate(tomorrowDate());
  const input = $("customerOrderDate");
  const today = sriLankaToday();
  const minimum = activeOrder?.date && activeOrder.date < today ? activeOrder.date : (activeOrder?.previousDate || previousSriLankaDate(today));
  input.min = minimum;
  if (!dateChosenByUser || !input.value || input.value < minimum) input.value = publicBoardDate(activeOrder || {});
  listenForPublicOrders(selectedOrderDate());
  updatePreviousBoard();
  $("orderDate").textContent = activeOrder ? `ඇණවුම් දිනය: ${formatDate(selectedOrderDate())}` : "කරුණාකර පසුව නැවත බලන්න.";
}
function to12Hour(value) {
  const [h, m] = value.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
function orderWindowText(order) { return `ඇණවුම් කළ හැක්කේ ${to12Hour(order.openingTime || "07:00")} සිට ${to12Hour(order.closingTime || "10:00")} දක්වා පමණයි.`; }
function applyAppAppearance(settings) {
  const theme = ["forest", "ocean", "sunset", "royal", "night"].includes(settings?.appTheme) ? settings.appTheme : "forest";
  const wallpaper = ["mist", "sunrise", "aqua", "deep", "rose", "pastel", "none"].includes(settings?.appWallpaper) ? settings.appWallpaper : "none";
  document.documentElement.dataset.appTheme = theme;
  document.documentElement.dataset.appWallpaper = wallpaper;
  const brightness = Math.min(100, Math.max(50, Number(settings?.wallpaperBrightness ?? 80)));
  document.documentElement.style.setProperty("--wallpaper-brightness", String(brightness / 100));
  document.documentElement.style.setProperty("--app-accent", /^#[0-9a-fA-F]{6}$/.test(settings?.profileColour || "") ? settings.profileColour : "#1F5A40");
  const root = document.documentElement;
  try {
    localStorage.setItem("foodOrderAppearance", JSON.stringify({ theme, wallpaper, brightness: String(brightness / 100), accent: root.style.getPropertyValue("--app-accent") }));
  } catch (_) {}
  root.classList.remove("booting");
}
function setOrderState(order) {
  $("loadHelp")?.remove();
  activeOrder = order;
  applyAppAppearance(order || {});
  updateCustomerDateRange();
  const available = canOrderNow();
  $("orderTitle").textContent = order?.title || (order ? "කෑම ඇණවුම්" : "ඇණවුම් තවම ආරම්භ කර නැත");
  const today = sriLankaToday();
  $("orderDate").textContent = order ? `ඇණවුම් දිනය: ${formatDate(selectedOrderDate())}` : "කරුණාකර පසුව නැවත බලන්න.";
  const startTime = order?.openingTime || "07:00", endTime = order?.closingTime || "10:00";
  const nowMinute = sriLankaMinutesNow(), startMinute = toMinutes(startTime), endMinute = toMinutes(endTime);
  const beforeOpen = startMinute >= 0 && (startMinute < endMinute ? nowMinute < startMinute : nowMinute < startMinute && nowMinute >= endMinute);
  $("orderWindowNotice").textContent = order ? (available ? `● දැන් ඇණවුම් භාරගනී · අවසන් වේලාව ${to12Hour(endTime)}` : beforeOpen ? `● විවෘත වන වේලාව ${to12Hour(startTime)}` : `● ඇණවුම් වසා ඇත · ඊළඟ විවෘත වන වේලාව ${to12Hour(startTime)}`) : "";
  $("customerStatus").textContent = available ? "ඇණවුම් විවෘතයි" : "ඇණවුම් වසා ඇත";
  $("customerStatus").classList.toggle("closed", !available);
  $("customerStatus").classList.toggle("is-open", available);
  $("orderWindowNotice").classList.toggle("notice-closed", !available);
  $("orderWindowNotice").classList.toggle("notice-open", available);
  $("statusDot").classList.toggle("closed-dot", !available);
  submitButton.disabled = !available;
  renderMealOptions();
  if (!available) {
    const reason = !order ? "ඇණවුම් ආරම්භ වූ පසු මෙතැනින් යවන්න." : order.date !== today ? "අද දිනයේ ඇණවුම් සැකසුම Management App එකෙන් සකස් කළ යුතුයි." : !order.isOpen ? "දැනට කාලසටහන අක්‍රියයි." : withinHours(order) ? orderWindowText(order) : `ඇණවුම් භාරගන්නා වේලාව නොවේ. ${orderWindowText(order)}`;
    showMessage(reason, "error");
  } else if (["දැනට ඇණවුම්", "ආරම්භ වූ", "වේලාව අවසන්"].some(t => $("formMessage").textContent.includes(t))) {
    showMessage(orderWindowText(order));
  }
}
function orderedTime(order) {
  const when = order.createdAt?.toDate?.();
  if (!when) return "";
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: true }).formatToParts(when);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return `${p.day}/${p.month} ${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}`;
}
async function renderPublicOrders(rows, date) {
  const list = $("publicOrderList"), image = $("publicOrdersImage");
  list.replaceChildren();
  const sorted = rows.slice().sort((a, b) => (a.name || "").localeCompare(b.name || "", "si"));
  sorted.forEach((order, index) => {
    const row = document.createElement("div"); row.className = "public-order-row";
    const number = document.createElement("span"); number.className = "public-order-number"; number.textContent = String(index + 1);
    const name = document.createElement("span"); name.className = "public-order-name"; name.textContent = order.name || "නම සඳහන් නැත";
    const type = document.createElement("span"); type.className = "public-order-type"; type.textContent = `${order.mealType === "egg" ? "🥚 බිත්තර" : "සාමාන්‍ය"}${orderedTime(order) ? ` · 🕒 ${orderedTime(order)}` : ""}`;
    const qty = document.createElement("strong"); qty.className = "public-order-qty"; qty.textContent = `${Number(order.quantity || 0)}ක්`;
    row.append(number, name, type, qty); list.append(row);
  });
  const totalMeals = sorted.reduce((sum, order) => sum + Number(order.quantity || 0), 0);
  $("publicOrderCount").textContent = String(sorted.length);
  $("publicMealTotal").textContent = String(totalMeals);
  $("publicOrdersEmpty").hidden = sorted.length > 0;
  if (document.fonts?.ready) await document.fonts.ready;
  const rowHeight = 76, headerHeight = 300, footerHeight = 145;
  const canvas = document.createElement("canvas"); canvas.width = 1000; canvas.height = headerHeight + Math.max(sorted.length, 1) * rowHeight + footerHeight;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f5f7f5"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#123b2b"; ctx.fillRect(0, 0, canvas.width, 235);
  ctx.fillStyle = "#b9f2cd"; ctx.font = "700 25px Inter, sans-serif"; ctx.fillText("FOOD ORDER – LIVE LIST", 55, 62);
  ctx.fillStyle = "#fff"; ctx.font = "800 43px 'Noto Sans Sinhala', sans-serif"; ctx.fillText("අද ලැබුණු කෑම ඇණවුම්", 55, 132);
  ctx.font = "500 25px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(`දිනය: ${formatDate(date)}`, 55, 190);
  ctx.fillStyle = "#e2eee6"; ctx.fillRect(55, 260, 890, 62);
  ctx.fillStyle = "#24543a"; ctx.font = "700 24px 'Noto Sans Sinhala', sans-serif"; ctx.fillText("අංකය", 78, 300); ctx.fillText("නම", 190, 300); ctx.fillText("වර්ගය", 670, 300); ctx.fillText("කෑම ප්‍රමාණය", 790, 300);
  sorted.forEach((order, index) => {
    const y = 322 + index * rowHeight;
    ctx.fillStyle = index % 2 ? "#fff" : "#edf3ef"; ctx.fillRect(55, y, 890, rowHeight);
    ctx.fillStyle = "#202923"; ctx.font = "600 25px Inter, sans-serif"; ctx.fillText(String(index + 1), 82, y + 48);
    ctx.font = "600 25px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(String(order.name || "").slice(0, 30), 190, y + 36);
    ctx.fillStyle = "#6d786f"; ctx.font = "500 18px Inter, sans-serif"; ctx.fillText(orderedTime(order), 190, y + 63); ctx.fillStyle = "#202923";
    ctx.font = "600 20px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(order.mealType === "egg" ? "බිත්තර" : "සාමාන්‍ය", 670, y + 48);
    ctx.font = "700 26px 'Noto Sans Sinhala', sans-serif"; ctx.textAlign = "right"; ctx.fillText(`${Number(order.quantity || 0)}ක්`, 910, y + 48); ctx.textAlign = "left";
  });
  const footerY = 322 + sorted.length * rowHeight + 55;
  ctx.fillStyle = "#123b2b"; ctx.font = "700 27px 'Noto Sans Sinhala', sans-serif";
  ctx.fillText(`මුළු ඇණවුම්: ${sorted.length}    |    මුළු කෑම ප්‍රමාණය: ${totalMeals}`, 55, footerY);
  ctx.fillStyle = "#6d786f"; ctx.font = "400 18px Inter, sans-serif"; ctx.fillText("දුරකථන අංක පුද්ගලිකත්වය සඳහා පෙන්වන්නේ නැත", 55, canvas.height - 28);
  const publicListBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  if (publicListBlob) {
    const url = URL.createObjectURL(publicListBlob);
    if (image.dataset.objectUrl) URL.revokeObjectURL(image.dataset.objectUrl);
    image.src = url; image.dataset.objectUrl = url;
  }
}
function renderPrevious() {
  const today = sriLankaToday();
  const lastDay = prevRows.reduce((max, o) => o.orderDate < today && o.orderDate > max ? o.orderDate : max, "");
  // Everyone who owes money, plus those who fully paid on the last order day.
  const people = customerBalances(prevRows, prevPaid, today).filter(p => p.due || p.orders.some(o => o.orderDate === lastDay));
  const money = n => `රු. ${n.toLocaleString("en-LK")}`;
  $("prevList").replaceChildren(...people.map((p, i) => {
    const row = document.createElement("div"); row.className = `prev-row${p.due ? "" : " is-paid"}`;
    const name = document.createElement("span"); name.textContent = `${i + 1}. ${p.name}${p.due ? ` (${money(p.due)})` : ""}`;
    if (p.old && p.today) {
      const detail = document.createElement("small"); detail.style.display = "block";
      detail.textContent = `පරණ හිඟ ${money(p.old)} + අද ${money(p.today)}`; name.append(detail);
    }
    const status = document.createElement("strong"); status.textContent = p.due ? "✕ ගෙවා නැත" : "✓ ගෙවා ඇත";
    row.append(name, status); return row;
  }));
  $("prevBoard").hidden = !people.length;
}
// Payment board: visible during ordering hours, if the Admin has switched it on.
function updatePreviousBoard() {
  const today = sriLankaToday();
  const show = Boolean(db && activeOrder && paySettings?.showToCustomer) && withinHours(activeOrder);
  const key = show ? `${today}|${paySettings.arrearsFrom}` : null;
  if (!show) $("prevBoard").hidden = true;
  if (key === prevKey) return;
  prevKey = key;
  prevStops.forEach(stop => stop()); prevStops = [];
  prevRows = []; prevPaid = new Map(); $("prevBoard").hidden = true;
  if (!key) return;
  $("prevDate").textContent = `${formatDate(today)} දක්වා ගෙවිය යුතු මුළු මුදල`;
  const range = name => query(collection(db, name), where("orderDate", ">=", paySettings.arrearsFrom), where("orderDate", "<=", today));
  let gotOrders = false, gotPaid = false;
  const draw = () => { if (gotOrders && gotPaid) renderPrevious(); };
  prevStops = [
    onSnapshot(range("orders"), snap => { prevRows = snap.docs.map(d => ({ id: d.id, ...d.data() })); gotOrders = true; draw(); }, console.error),
    onSnapshot(range("payments"), snap => { prevPaid = new Map(snap.docs.map(d => [d.id, d.data()])); gotPaid = true; draw(); }, console.error)
  ];
}
function listenForPublicOrders(date) {
  if (!db || !date || publicOrdersDate === date) return;
  publicOrdersDate = date;
  if (unsubscribePublicOrders) unsubscribePublicOrders();
  $("publicOrdersDate").textContent = `දිනය: ${formatDate(date)}${date !== sriLankaToday() ? " · අද ඇණවුම් ආරම්භ වන තුරු ඊයේ ලැයිස්තුව" : ""}`;
  $("publicOrdersLoading").hidden = false;
  unsubscribePublicOrders = onSnapshot(query(collection(db, "orders"), where("orderDate", "==", date)), snapshot => {
    const rows = snapshot.docs.map(item => item.data({ serverTimestamps: "estimate" }));
    $("publicOrdersLoading").hidden = true;
    renderPublicOrders(rows, date).catch(error => console.error("Public order image error", error));
  }, error => {
    console.error("Public orders listener error", error);
    $("publicOrdersLoading").textContent = "ඇණවුම් ලැයිස්තුව ලබාගැනීමට නොහැකි වුණා.";
    $("publicOrdersLoading").hidden = false;
  });
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
function hideConfirmation() { $("confirmPanel").hidden = true; pendingOrder = null; }
async function makeCustomerOrderImage(order) {
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 900; canvas.height = 960;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f5f7f5"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#123b2b"; ctx.fillRect(0, 0, canvas.width, 230);
  ctx.fillStyle = "#b9f2cd"; ctx.font = "700 25px Inter, sans-serif"; ctx.fillText("FOOD ORDER", 55, 65);
  ctx.fillStyle = "#fff"; ctx.font = "800 43px 'Noto Sans Sinhala', sans-serif"; ctx.fillText("ඔබගේ කෑම ඇණවුම", 55, 135);
  ctx.font = "500 25px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(`දිනය: ${formatDate(order.orderDate)}`, 55, 185);
  ctx.fillStyle = "#25352c"; ctx.font = "700 31px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(String(order.title || "අද දවසේ කෑම").slice(0, 28), 55, 305);
  const rows = [["නම", order.name], ["දුරකථන අංකය", order.phone], ["කෑම වර්ගය", order.mealType === "egg" ? "බිත්තර කෑම" : "සාමාන්‍ය කෑම"], ["කෑම ප්‍රමාණය", String(order.quantity)], ["මුළු මුදල", order.totalPrice > 0 ? `රු. ${Number(order.totalPrice).toLocaleString("en-LK")}` : "මිල සකසා නැත"]];
  rows.forEach(([label, value], i) => {
    const y = 340 + i * 100;
    ctx.fillStyle = i % 2 ? "#fff" : "#eaf1ec"; ctx.fillRect(55, y, 790, 88);
    ctx.fillStyle = "#24543a"; ctx.font = "700 25px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(label, 80, y + 54);
    ctx.fillStyle = "#202923"; ctx.font = "600 28px 'Noto Sans Sinhala', sans-serif"; ctx.textAlign = "right"; ctx.fillText(String(value), 810, y + 54); ctx.textAlign = "left";
  });
  ctx.fillStyle = "#123b2b"; ctx.font = "700 26px 'Noto Sans Sinhala', sans-serif"; ctx.fillText("ඔබගේ ඇණවුම අපට ලැබී ඇත. ස්තූතියි!", 55, 910);
  return await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}
async function showCustomerOrder(order) {
  customerOrderBlob = await makeCustomerOrderImage(order);
  if (!customerOrderBlob) throw new Error("image-generation-failed");
  const url = URL.createObjectURL(customerOrderBlob);
  const image = $("customerOrderImage");
  if (image.dataset.objectUrl) URL.revokeObjectURL(image.dataset.objectUrl);
  image.src = url; image.dataset.objectUrl = url;
  $("customerOrderResult").hidden = false;
  form.hidden = true;
  $("confirmPanel").hidden = true;
  $("customerOrderResult").scrollIntoView({ behavior: "smooth", block: "start" });
}
async function confirmOrder() {
  if (!pendingOrder || !canOrderNow()) { hideConfirmation(); showMessage("දැන් ඇණවුම් භාරගන්නේ නැහැ. " + (activeOrder ? orderWindowText(activeOrder) : ""), "error"); return; }
  if (!navigator.onLine) { showMessage("Internet සම්බන්ධතාව නැහැ. සම්බන්ධ වූ පසු නැවත තහවුරු කරන්න.", "error"); return; }
  const order = pendingOrder;
  $("confirmOrderButton").disabled = true; $("confirmOrderButton").textContent = "යවමින්...";
  try {
    const ref = doc(db, "orders", order.id);
    await setDoc(ref, {
      name: order.name, normalizedName: order.normalizedName, phone: order.phone, quantity: order.quantity,
      mealType: order.mealType, unitPrice: order.unitPrice, totalPrice: order.totalPrice,
      orderDate: order.orderDate, createdAt: serverTimestamp()
    });
    markOrdered(order.orderDate);
    showMessage("ඔබගේ ඇණවුම සාර්ථකව ලැබුණා! ස්තූතියි.");
    await showCustomerOrder({ ...order, title: activeOrder.title });
  } catch (error) {
    console.error(error);
    if (error.code === "permission-denied" || error.code === "already-exists") showMessage("මෙම නම සහ දුරකථන අංකයෙන් අද ඇණවුමක් දැනටමත් ලැබී තිබෙනවා. දෙවැනි ඇණවුමක් යැවිය නොහැක.", "error");
    else showMessage("ඇණවුම යැවීමට හෝ රූපය සෑදීමට නොහැකි වුණා. Internet සම්බන්ධතාව පරීක්ෂා කර නැවත උත්සාහ කරන්න.", "error");
  } finally { $("confirmOrderButton").disabled = false; $("confirmOrderButton").textContent = "ඔව්, ඇණවුම තහවුරු කරන්න"; }
}

if (!configIsReady()) {
  $("orderTitle").textContent = "Firebase Configuration අවශ්‍යයි";
  $("orderDate").textContent = "Admin විසින් Setup එක සම්පූර්ණ කළ යුතුයි.";
  showMessage("පද්ධතිය සකස් කරමින් පවතී. පසුව නැවත උත්සාහ කරන්න.", "error");
} else {
  try {
    const app = initializeApp(firebaseConfig); db = getFirestore(app);
    initReminders();
    const setPaySettings = data => { paySettings = { showToCustomer: true, arrearsFrom: "", ...data }; updatePreviousBoard(); };
    onSnapshot(doc(db, "settings", "payments"), snap => setPaySettings(snap.data()), () => setPaySettings());
    unsubscribeOrder = onSnapshot(doc(db, "settings", "activeOrder"), snapshot => setOrderState(snapshot.exists() ? snapshot.data() : null), error => {
      console.error(error); showMessage("ඇණවුම් තොරතුරු ලබාගැනීමට නොහැකි වුණා. Internet පරීක්ෂා කරන්න.", "error"); submitButton.disabled = true;
    });
    $("customerOrderDate").addEventListener("change", () => {
      dateChosenByUser = true;
      hideConfirmation();
      listenForPublicOrders(selectedOrderDate());
      $("orderDate").textContent = `ඇණවුම් දිනය: ${formatDate(selectedOrderDate())}`;
      showMessage(`තෝරාගත් දිනය: ${formatDate(selectedOrderDate())}`);
    });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!canOrderNow()) { showMessage("දැනට ඇණවුම් භාරගන්නේ නැහැ. " + (activeOrder ? orderWindowText(activeOrder) : ""), "error"); return; }
      const name = $("customerName").value.trim().replace(/\s+/g, " ");
      const phone = $("customerPhone").value.replace(/\D/g, "");
      const quantity = Number(new FormData(form).get("quantity"));
      const mealType = activeOrder.eggOptionEnabled && canOrderNow() ? selectedMealType() : "normal";
      const unitPrice = priceForMeal(mealType);
      const totalPrice = unitPrice * quantity;
      if (name.length < 2) return showMessage("කරුණාකර නිවැරදි නමක් ඇතුළත් කරන්න.", "error");
      if (!/^07[0-9]{8}$/.test(phone)) return showMessage("කරුණාකර 07XXXXXXXX ආකාරයට නිවැරදි දුරකථන අංකයක් ඇතුළත් කරන්න.", "error");
      if (![1,2,3,4].includes(quantity)) return showMessage("කෑම ප්‍රමාණය තෝරන්න.", "error");
      const normalizedName = name.toLocaleLowerCase("si-LK");
      const orderDate = selectedOrderDate();
      const today = sriLankaToday();
  const minimum = activeOrder?.date && activeOrder.date < today ? activeOrder.date : (activeOrder?.previousDate || previousSriLankaDate(today));
      if (orderDate < minimum) return showMessage("ඊයේ දිනයට පෙර දිනයක් තෝරාගත නොහැක.", "error");
      const id = await sha256(`${orderDate}|${normalizedName}|${phone}`);
      pendingOrder = { id, name, normalizedName, phone, quantity, mealType, unitPrice, totalPrice, orderDate };
      $("previewDetails").textContent = `ඇණවුම් දිනය: ${formatDate(orderDate)} | නම: ${name} | දුරකථන අංකය: ${phone} | වර්ගය: ${mealType === "egg" ? "බිත්තර" : "සාමාන්‍ය"} | ප්‍රමාණය: ${quantity} | මුළු මුදල: ${unitPrice > 0 ? `රු. ${totalPrice.toLocaleString("en-LK")}` : "මිල සකසා නැත"}`;
      $("confirmPanel").hidden = false; $("confirmPanel").scrollIntoView({ behavior: "smooth", block: "center" });
      showMessage("තහවුරු කිරීමට පෙර ඇණවුම පරීක්ෂා කරන්න.");
    });
    form.querySelectorAll('input[name="mealType"], input[name="quantity"]').forEach(input => input.addEventListener("change", updateMealPricePreview));
    $("confirmOrderButton").addEventListener("click", confirmOrder);
    $("editOrderButton").addEventListener("click", () => { hideConfirmation(); showMessage("ඔබගේ තොරතුරු නැවත පරීක්ෂා කර Submit කරන්න."); });
    setInterval(() => { if (activeOrder) setOrderState(activeOrder); }, 10000);
  } catch (error) {
    console.error(error); showMessage("System එකට සම්බන්ධ වීමට නොහැකි වුණා. පසුව නැවත උත්සාහ කරන්න.", "error"); submitButton.disabled = true;
  }
}
window.addEventListener("beforeunload", () => { unsubscribeOrder?.(); unsubscribePublicOrders?.(); const image = $("customerOrderImage"); if (image?.dataset.objectUrl) URL.revokeObjectURL(image.dataset.objectUrl); const publicImage = $("publicOrdersImage"); if (publicImage?.dataset.objectUrl) URL.revokeObjectURL(publicImage.dataset.objectUrl); });
