import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, getDoc, onSnapshot, setDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
const form = $("orderForm"), submitButton = $("submitButton");
let db, activeOrder = null, unsubscribeOrder = null, pendingOrder = null, submittedOrderRef = null, cancelTimer = null, cancelUntilMs = 0;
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
function canOrderNow() { return Boolean(activeOrder?.isOpen) && activeOrder?.date === sriLankaToday() && withinHours(activeOrder); }
function orderWindowText(order) { return `ඇණවුම් කළ හැක්කේ ${order.openingTime || "07:00"} සිට ${order.closingTime || "10:00"} දක්වා පමණයි.`; }
function setOrderState(order) {
  activeOrder = order;
  const available = canOrderNow();
  $("orderTitle").textContent = order?.title || (order ? "කෑම ඇණවුම්" : "ඇණවුම් තවම ආරම්භ කර නැත");
  const today = sriLankaToday();
  // Always display today's Sri Lankan date, never a stale date left in yesterday's settings.
  $("orderDate").textContent = order ? `ඇණවුම් දිනය: ${formatDate(today)}` : "කරුණාකර පසුව නැවත බලන්න.";
  $("orderWindowNotice").textContent = order ? orderWindowText(order) : "";
  $("customerStatus").textContent = available ? "ඇණවුම් විවෘතයි" : "ඇණවුම් වසා ඇත";
  $("customerStatus").classList.toggle("closed", !available);
  $("statusDot").classList.toggle("closed-dot", !available);
  submitButton.disabled = !available;
  if (!available) {
    const reason = !order ? "ඇණවුම් ආරම්භ වූ පසු මෙතැනින් යවන්න." : order.date !== today ? "අද දිනයේ ඇණවුම් ආරම්භ කිරීමට Management App එකෙන් අද දිනය Save කර ඇණවුම් විවෘත කරන්න." : !order.isOpen ? "දැනට ඇණවුම් භාරගන්නේ නැහැ." : `අද ඇණවුම් භාරගන්නා වේලාව අවසන්. ${orderWindowText(order)}`;
    showMessage(reason, "error");
  } else if (["දැනට ඇණවුම්", "ආරම්භ වූ", "වේලාව අවසන්"].some(t => $("formMessage").textContent.includes(t))) {
    showMessage(orderWindowText(order));
  }
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
function hideConfirmation() { $("confirmPanel").hidden = true; pendingOrder = null; }
function stopCancelTimer() { if (cancelTimer) clearInterval(cancelTimer); cancelTimer = null; }
function updateCancelCountdown() {
  const remaining = Math.max(0, Math.ceil((cancelUntilMs - Date.now()) / 1000));
  if (remaining <= 0) {
    stopCancelTimer(); $("cancelOrderButton").disabled = true;
    $("cancelMessage").textContent = "අවලංගු කිරීමේ කාලය අවසන් වී ඇත. අවශ්‍ය නම් ඇණවුම් භාරගන්නා පුද්ගලයා අමතන්න.";
    return;
  }
  $("cancelMessage").textContent = `වැරදි ඇණවුමක් නම් තව ${remaining} තත්පර ඇතුළත අවලංගු කළ හැක.`;
}
async function confirmOrder() {
  if (!pendingOrder || !canOrderNow()) { hideConfirmation(); showMessage("දැන් ඇණවුම් භාරගන්නේ නැහැ. " + (activeOrder ? orderWindowText(activeOrder) : ""), "error"); return; }
  const order = pendingOrder;
  const cancelMinutes = Math.min(10, Math.max(1, Number(activeOrder.cancelMinutes || 2)));
  const cancelDate = new Date(Date.now() + cancelMinutes * 60000);
  $("confirmOrderButton").disabled = true; $("confirmOrderButton").textContent = "යවමින්...";
  try {
    const ref = doc(db, "orders", order.id);
    await setDoc(ref, {
      name: order.name, normalizedName: order.normalizedName, phone: order.phone, quantity: order.quantity,
      orderDate: activeOrder.date, createdAt: serverTimestamp()
    });
    submittedOrderRef = ref;
    try {
      const saved = await getDoc(ref);
      const createdAt = saved.exists() ? saved.data().createdAt : null;
      cancelUntilMs = (createdAt?.toMillis ? createdAt.toMillis() : Date.now()) + cancelMinutes * 60000;
    } catch { cancelUntilMs = Date.now() + cancelMinutes * 60000; }
    hideConfirmation(); form.reset(); $("cancelPanel").hidden = false;
    showMessage("ඔබගේ ඇණවුම සාර්ථකව ලැබුණා! ස්තූතියි.");
    $("cancelOrderButton").disabled = false; updateCancelCountdown();
    stopCancelTimer(); cancelTimer = setInterval(updateCancelCountdown, 1000);
  } catch (error) {
    console.error(error);
    if (error.code === "permission-denied" || error.code === "already-exists") showMessage("මෙම නමින් අද ඇණවුමක් දැනටමත් ලැබී තිබෙනවා. වෙනසක් අවශ්‍ය නම් ඇණවුම් භාරගන්නා පුද්ගලයා අමතන්න.", "error");
    else showMessage("ඇණවුම යැවීමට නොහැකි වුණා. Internet සම්බන්ධතාව පරීක්ෂා කර නැවත උත්සාහ කරන්න.", "error");
  } finally { $("confirmOrderButton").disabled = false; $("confirmOrderButton").textContent = "ඔව්, ඇණවුම තහවුරු කරන්න"; }
}

if (!configIsReady()) {
  $("orderTitle").textContent = "Firebase Configuration අවශ්‍යයි";
  $("orderDate").textContent = "Admin විසින් Setup එක සම්පූර්ණ කළ යුතුයි.";
  showMessage("පද්ධතිය සකස් කරමින් පවතී. පසුව නැවත උත්සාහ කරන්න.", "error");
} else {
  try {
    const app = initializeApp(firebaseConfig); db = getFirestore(app);
    unsubscribeOrder = onSnapshot(doc(db, "settings", "activeOrder"), snapshot => setOrderState(snapshot.exists() ? snapshot.data() : null), error => {
      console.error(error); showMessage("ඇණවුම් තොරතුරු ලබාගැනීමට නොහැකි වුණා. Internet පරීක්ෂා කරන්න.", "error"); submitButton.disabled = true;
    });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!canOrderNow()) { showMessage("දැනට ඇණවුම් භාරගන්නේ නැහැ. " + (activeOrder ? orderWindowText(activeOrder) : ""), "error"); return; }
      const name = $("customerName").value.trim().replace(/\s+/g, " ");
      const phone = $("customerPhone").value.replace(/\D/g, "");
      const quantity = Number(new FormData(form).get("quantity"));
      if (name.length < 2) return showMessage("කරුණාකර නිවැරදි නමක් ඇතුළත් කරන්න.", "error");
      if (!/^07[0-9]{8}$/.test(phone)) return showMessage("කරුණාකර 07XXXXXXXX ආකාරයට නිවැරදි දුරකථන අංකයක් ඇතුළත් කරන්න.", "error");
      if (![1,2,3,4].includes(quantity)) return showMessage("කෑම ප්‍රමාණය තෝරන්න.", "error");
      const normalizedName = name.toLocaleLowerCase("si-LK");
      const id = await sha256(`${activeOrder.date}|${normalizedName}|${phone}`);
      pendingOrder = { id, name, normalizedName, phone, quantity };
      $("previewDetails").textContent = `නම: ${name} | දුරකථන අංකය: ${phone} | කෑම ප්‍රමාණය: ${quantity}`;
      $("confirmPanel").hidden = false; $("confirmPanel").scrollIntoView({ behavior: "smooth", block: "center" });
      showMessage("තහවුරු කිරීමට පෙර ඇණවුම පරීක්ෂා කරන්න.");
    });
    $("confirmOrderButton").addEventListener("click", confirmOrder);
    $("editOrderButton").addEventListener("click", () => { hideConfirmation(); showMessage("ඔබගේ තොරතුරු නැවත පරීක්ෂා කර Submit කරන්න."); });
    $("cancelOrderButton").addEventListener("click", async () => {
      if (!submittedOrderRef || Date.now() > cancelUntilMs) return updateCancelCountdown();
      if (!confirm("ඔබගේ ඇණවුම අවලංගු කරන්නද?")) return;
      try {
        await deleteDoc(submittedOrderRef); submittedOrderRef = null; stopCancelTimer();
        $("cancelPanel").hidden = true; showMessage("ඔබගේ ඇණවුම අවලංගු කළා.", "success");
      } catch (error) { console.error(error); showMessage("අවලංගු කිරීමට නොහැකි වුණා. ඇණවුම් භාරගන්නා පුද්ගලයා අමතන්න.", "error"); }
    });
    setInterval(() => { if (activeOrder) setOrderState(activeOrder); }, 10000);
  } catch (error) {
    console.error(error); showMessage("System එකට සම්බන්ධ වීමට නොහැකි වුණා. පසුව නැවත උත්සාහ කරන්න.", "error"); submitButton.disabled = true;
  }
}
window.addEventListener("beforeunload", () => { unsubscribeOrder?.(); stopCancelTimer(); });
