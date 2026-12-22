import { doc, setDoc, writeBatch, collection, query, where, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { customerBalances } from "./balances.js";

const $ = id => document.getElementById(id);
const money = n => `රු. ${Number(n || 0).toLocaleString("en-LK")}`;
let db, stops = [], orders = [], paid = new Map(), ready = 0, settings = null, settingsStop = null;

const paidAt = order => paid.get(order.id)?.paid ? (paid.get(order.id).updatedAt?.toMillis?.() || 0) : 0;

// Rules allow only a few order lookups per batch, so write in small groups.
async function mark(list, value) {
  try {
    for (let i = 0; i < list.length; i += 20) {
      const batch = writeBatch(db);
      list.slice(i, i + 20).forEach(o => batch.set(doc(db, "payments", o.id), { orderDate: o.orderDate, paid: value, amount: Number(o.totalPrice || 0), updatedAt: serverTimestamp() }));
      await batch.commit();
    }
  } catch (error) { alert("Save කිරීමට නොහැකි වුණා. Firebase Rules Publish කර ඇත්දැයි බලන්න. " + error.message); }
}

function render() {
  if (ready < 2) return;
  const date = $("payDate").value;
  let bill = 0, old = 0, due = 0;
  const rows = [];
  for (const p of customerBalances(orders, paid, date)) {
    bill += p.bill; old += p.old; due += p.due;
    const last = Math.max(0, ...p.orders.map(paidAt));
    if (!p.due && !p.orders.some(o => o.orderDate === date) && Date.now() - last > 86400000) continue;
    const row = document.createElement("div"); row.className = `pay-row${p.due ? "" : " is-paid"}`;
    const info = document.createElement("div");
    const name = document.createElement("strong"); name.textContent = `${rows.length + 1}. ${p.name}`;
    const sub = document.createElement("small");
    sub.textContent = p.due ? `${money(p.due)}${p.old ? ` (පරණ හිඟ ${money(p.old)} + මේ දිනය ${money(p.today)})` : ""} · ✕ ලැබී නැත` : `${money(p.bill)} · ✓ සල්ලි ලැබුණා`;
    info.append(name, sub);
    const button = document.createElement("button");
    button.type = "button"; button.className = `btn ${p.due ? "btn-primary" : "btn-soft"}`;
    button.textContent = p.due ? "OK" : "අවලංගු";
    button.disabled = !p.due && !last;
    // Cancel reverses everything that was marked together by the last OK.
    button.addEventListener("click", () => p.due ? mark(p.unpaid, true) : mark(p.orders.filter(o => paidAt(o) === last), false));
    row.append(info, button); rows.push(row);
  }
  $("payList").replaceChildren(...rows);
  if (!rows.length) $("payList").textContent = "මෙම දිනයට ඇණවුම් හෝ හිඟ මුදල් නැත.";
  $("payTotal").textContent = money(bill);
  $("payGot").textContent = money(old);
  $("payDue").textContent = money(due);
}

function listen() {
  stops.forEach(stop => stop()); stops = []; orders = []; paid = new Map(); ready = 0;
  $("payList").textContent = "ලබාගනිමින්...";
  const date = $("payDate").value;
  if (!date) return;
  const range = name => query(collection(db, name), where("orderDate", ">=", settings?.arrearsFrom || ""), where("orderDate", "<=", date));
  const fail = error => { $("payList").textContent = "ලබාගැනීමට නොහැකි වුණා: " + error.message; };
  let gotOrders = false, gotPaid = false;
  stops = [
    onSnapshot(range("orders"), snap => { orders = snap.docs.map(d => ({ id: d.id, ...d.data() })); gotOrders = true; ready = gotOrders + gotPaid; render(); }, fail),
    onSnapshot(range("payments"), snap => { paid = new Map(snap.docs.map(d => [d.id, d.data({ serverTimestamps: "estimate" })])); gotPaid = true; ready = gotOrders + gotPaid; render(); }, fail)
  ];
}

function saveSettings() {
  setDoc(doc(db, "settings", "payments"), { showToCustomer: $("payShowCustomer").checked, arrearsFrom: $("payFrom").value, updatedAt: serverTimestamp() })
    .catch(error => alert("Save කිරීමට නොහැකි වුණා. අලුත් Firebase Rules Publish කරන්න. " + error.message));
}

export function openPayments(database, date) {
  db = database; if (!db) return;
  if (!$("payDate").value) $("payDate").value = date;
  $("payDate").onchange = listen;
  $("payShowCustomer").onchange = $("payFrom").onchange = saveSettings;
  if (!settingsStop) settingsStop = onSnapshot(doc(db, "settings", "payments"), snap => {
    settings = { showToCustomer: true, arrearsFrom: "", ...snap.data() };
    $("payShowCustomer").checked = settings.showToCustomer;
    $("payFrom").value = settings.arrearsFrom;
    listen();
  }, () => listen());
  else listen();
}
