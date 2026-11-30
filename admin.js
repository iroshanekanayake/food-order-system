import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore, doc, getDoc, setDoc, collection, query, where,
  onSnapshot, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
let db, orders = [], activeOrder = null, ordersUnsubscribe = null;
let selectedDate = "";
const DEFAULTS = { openingTime: "07:00", closingTime: "10:00", cancelMinutes: 2 };

function message(text, error = false) {
  const el = $("adminMessage");
  if (!el) return;
  el.textContent = text;
  el.className = `message-box ${error ? "message-error" : "message-success"}`;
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
  const filtered = orders.filter(order => (order.name || "").toLocaleLowerCase("si-LK").includes(search));
  $("ordersBody").innerHTML = filtered.length ? filtered.map((order, index) => `
    <tr><td>${index + 1}</td><td>${escapeHtml(order.name)}</td><td>${Number(order.quantity)}</td>
    <td class="no-print"><button class="btn row-delete" type="button" data-delete="${escapeHtml(order.id)}">මකන්න</button></td></tr>`).join("")
    : `<tr><td colspan="4" class="empty-cell">ඇණවුම් හමු නොවීය.</td></tr>`;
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
function downloadCsv() {
  const rows = [["No", "Name", "Quantity"], ...orders.map((o, i) => [i + 1, o.name, o.quantity])];
  const safe = v => { let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
  const blob = new Blob(["\uFEFF" + rows.map(r => r.map(safe).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = `food-orders-${selectedDate || sriLankaToday()}.csv`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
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
$("csvButton").addEventListener("click", downloadCsv);
$("pdfButton").addEventListener("click", () => window.print());
$("copyLinkButton").addEventListener("click", copyCustomerLink);
setInterval(updateOrderStatus, 15000);

if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) message("firebase-config.js තුළ Firebase Configuration එක පරීක්ෂා කරන්න.", true);
else { try { const app = initializeApp(firebaseConfig); db = getFirestore(app); refreshAll(); } catch (error) { console.error(error); message("Firebase වෙත සම්බන්ධ වීමට නොහැකි වුණා: " + error.message, true); } }
window.addEventListener("beforeunload", () => ordersUnsubscribe?.());
