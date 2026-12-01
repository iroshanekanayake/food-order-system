import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore, doc, getDoc, setDoc, collection, query, where,
  onSnapshot, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
let db, orders = [], activeOrder = null, ordersUnsubscribe = null;
let selectedDate = "";
let dateRolloverBusy = false;
const DEFAULTS = { openingTime: "07:00", closingTime: "10:00", cancelMinutes: 2 };

function message(text, error = false) {
  // Success status banners were removed to keep the dashboard compact.
  if (error) alert(text);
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
function updateStats() {
  $("totalPeople").textContent = orders.length;
  $("totalMeals").textContent = orders.reduce((sum, order) => sum + Number(order.quantity || 0), 0);
}
function renderOrders() {
  const search = $("searchInput").value.trim().toLocaleLowerCase("si-LK");
  const filtered = orders.filter(order => `${order.name || ""} ${order.phone || ""}`.toLocaleLowerCase("si-LK").includes(search));
  $("ordersBody").innerHTML = filtered.length ? filtered.map((order, index) => `
    <tr><td>${index + 1}</td><td>${escapeHtml(order.name)}</td><td>${escapeHtml(order.phone || "—")}</td><td>${Number(order.quantity)}</td>
    <td class="no-print"><button class="btn row-delete" type="button" data-delete="${escapeHtml(order.id)}">මකන්න</button></td></tr>`).join("")
    : `<tr><td colspan="5" class="empty-cell">ඇණවුම් හමු නොවීය.</td></tr>`;
  $("ordersBody").querySelectorAll("[data-delete]").forEach(button => button.addEventListener("click", () => removeOrder(button.dataset.delete)));
  updateStats();
}
async function removeOrder(id) {
  if (!confirm("මෙම ඇණවුම මකා දැමීමට අවශ්‍යද?")) return;
  try { await deleteDoc(doc(db, "orders", id)); message("ඇණවුම මකා දැමුවා."); }
  catch (error) { alert("ඇණවුම මකා දැමීමට නොහැකි වුණා. " + error.message); }
}
function updateOrderStatus() {
  const manualOpen = Boolean(activeOrder?.isOpen);
  const scheduledOpen = manualOpen && withinHours(activeOrder);
  $("orderStatus").textContent = !manualOpen ? "ඇණවුම් වසා ඇත" : scheduledOpen ? "ඇණවුම් විවෘතයි" : "නියමිත වේලාවෙන් පිටත";
  $("orderStatus").classList.toggle("closed", !scheduledOpen);
  $("toggleOrdersButton").textContent = manualOpen ? "ඇණවුම් වසා දමන්න" : "ඇණවුම් විවෘත කරන්න";
}
async function loadSettings() {
  const ref = doc(db, "settings", "activeOrder");
  const snapshot = await getDoc(ref);
  if (snapshot.exists()) activeOrder = { ...DEFAULTS, ...snapshot.data() };
  else {
    activeOrder = { date: sriLankaToday(), title: "දවල් කෑම ඇණවුම්", isOpen: false, ...DEFAULTS };
    await setDoc(ref, { ...activeOrder, updatedAt: serverTimestamp() });
  }
  // A new Sri Lankan calendar day starts a fresh order session.
  // Keep the meal/time settings, but close ordering until Management opens it again.
  const today = sriLankaToday();
  if (activeOrder.date !== today) {
    activeOrder = { ...activeOrder, date: today, isOpen: false };
    await setDoc(ref, { ...activeOrder, updatedAt: serverTimestamp() });
  }
  activeOrder.openingMinute = toMinutes(activeOrder.openingTime || DEFAULTS.openingTime);
  activeOrder.closingMinute = toMinutes(activeOrder.closingTime || DEFAULTS.closingTime);
  $("activeDate").value = activeOrder.date || sriLankaToday();
  $("activeTitle").value = activeOrder.title || "";
  $("openingTime").value = activeOrder.openingTime || DEFAULTS.openingTime;
  $("closingTime").value = activeOrder.closingTime || DEFAULTS.closingTime;
  $("cancelMinutes").value = String(activeOrder.cancelMinutes || DEFAULTS.cancelMinutes);
  updateOrderStatus();
}
function listenForOrders(date) {
  selectedDate = date;
  $("listDateLabel").textContent = `ඇණවුම් දිනය: ${date}`;
  if (ordersUnsubscribe) ordersUnsubscribe();
  ordersUnsubscribe = onSnapshot(query(collection(db, "orders"), where("orderDate", "==", date)), snapshot => {
    orders = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || "", "si"));
    renderOrders();
    $("listMessage").textContent = `මෙම දිනය සඳහා ඇණවුම් ${orders.length}ක් ඇත.`;
  }, error => { console.error(error); $("listMessage").textContent = "ඇණවුම් ලබාගැනීමට නොහැකි වුණා: " + error.message; });
}
async function refreshAll() {
  try { await loadSettings(); listenForOrders($("activeDate").value || sriLankaToday()); message("Admin පාලක පිටුව සූදානම්."); }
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
  ctx.fillText("අංකය", pad + 15, 394); ctx.fillText("නම", pad + 125, 394); ctx.fillText("දුරකථන අංකය", 660, 394); ctx.fillText("ප්‍රමාණය", 930, 394);
  rows.forEach((order, index) => {
    const y = 418 + index * rowHeight;
    ctx.fillStyle = index % 2 ? "#ffffff" : "#edf3ef"; ctx.fillRect(pad, y, width - pad * 2, rowHeight);
    ctx.fillStyle = "#202923"; ctx.font = "600 25px Inter, 'Noto Sans Sinhala', sans-serif";
    ctx.fillText(String(index + 1), pad + 20, y + 48);
    ctx.font = "600 25px 'Noto Sans Sinhala', sans-serif"; ctx.fillText(String(order.name || "").slice(0, 24), pad + 125, y + 48);
    ctx.font = "500 23px Inter, sans-serif"; ctx.fillText(String(order.phone || "—"), 660, y + 48);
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
async function copyCustomerLink() {
  const link = new URL("./index.html", window.location.href).href;
  try { await navigator.clipboard.writeText(link); alert("Customer Link එක Copy කළා."); }
  catch { prompt("Customer Link එක Copy කරන්න:", link); }
}

$("saveSettingsButton").addEventListener("click", async () => {
  const date = $("activeDate").value, title = $("activeTitle").value.trim();
  const openingTime = $("openingTime").value, closingTime = $("closingTime").value;
  const cancelMinutes = Number($("cancelMinutes").value);
  if (!date || title.length < 2) return alert("ඇණවුම් දිනය සහ කෑම විස්තරය ඇතුළත් කරන්න.");
  if (toMinutes(openingTime) < 0 || toMinutes(closingTime) < 0 || openingTime === closingTime) return alert("විවෘත වන සහ අවසන් වන වේලාවන් නිවැරදිව තෝරන්න. වේලාවන් දෙක සමාන විය නොහැක.");
  if (![1, 2, 3, 5, 10].includes(cancelMinutes)) return alert("අවලංගු කිරීමේ කාලය තෝරන්න.");
  try {
    activeOrder = { ...activeOrder, date, title, openingTime, closingTime, openingMinute: toMinutes(openingTime), closingMinute: toMinutes(closingTime), cancelMinutes };
    await setDoc(doc(db, "settings", "activeOrder"), { ...activeOrder, updatedAt: serverTimestamp() });
    updateOrderStatus(); if (selectedDate !== date) listenForOrders(date);
    message("කෑම, දිනය, විවෘත/අවසන් වේලාව සහ Cancel කාලය Save කළා.");
  } catch (error) { console.error(error); alert("සැකසුම් Save කිරීමට නොහැකි වුණා. " + error.message); }
});
$("toggleOrdersButton").addEventListener("click", async () => {
  if (!activeOrder) return;
  const next = !activeOrder.isOpen;
  if (next && (!activeOrder.date || !activeOrder.title)) return alert("පළමුව දිනය සහ කෑම විස්තරය Save කරන්න.");
  try {
    activeOrder = { ...activeOrder, isOpen: next };
    await setDoc(doc(db, "settings", "activeOrder"), { ...activeOrder, updatedAt: serverTimestamp() });
    updateOrderStatus(); message(next ? "ඇණවුම් විවෘත කළා. නියමිත වේලාව තුළ පමණක් Orders භාරගනී." : "ඇණවුම් වසා දැමුවා.");
  } catch (error) { activeOrder.isOpen = !next; updateOrderStatus(); alert("තත්ත්වය වෙනස් කිරීමට නොහැකි වුණා. " + error.message); }
});
$("activeDate").addEventListener("change", e => listenForOrders(e.target.value));
$("searchInput").addEventListener("input", renderOrders);
$("refreshButton").addEventListener("click", () => listenForOrders($("activeDate").value || sriLankaToday()));
$("imageButton").addEventListener("click", downloadOrderImage);
$("copyLinkButton").addEventListener("click", copyCustomerLink);
async function checkSriLankaDateRollover() {
  if (!db || !activeOrder || dateRolloverBusy) return;
  const today = sriLankaToday();
  if (activeOrder.date === today) return;
  dateRolloverBusy = true;
  try {
    activeOrder = { ...activeOrder, date: today, isOpen: false };
    await setDoc(doc(db, "settings", "activeOrder"), { ...activeOrder, updatedAt: serverTimestamp() });
    $("activeDate").value = today;
    listenForOrders(today);
    updateOrderStatus();
    message("අලුත් දිනය ආරම්භ වුණා. අද දිනයට ඇණවුම් සැකසුම සූදානම්. ඇණවුම් භාරගැනීමට Open කරන්න.");
  } catch (error) {
    console.error("Date rollover failed:", error);
  } finally { dateRolloverBusy = false; }
}
setInterval(() => { updateOrderStatus(); checkSriLankaDateRollover(); }, 10000);

if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) message("firebase-config.js තුළ Firebase Configuration එක පරීක්ෂා කරන්න.", true);
else { try { const app = initializeApp(firebaseConfig); db = getFirestore(app); refreshAll(); } catch (error) { console.error(error); message("Firebase වෙත සම්බන්ධ වීමට නොහැකි වුණා: " + error.message, true); } }
window.addEventListener("beforeunload", () => ordersUnsubscribe?.());
