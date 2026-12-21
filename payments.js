import { doc, setDoc, collection, query, where, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = id => document.getElementById(id);
const money = n => `රු. ${Number(n || 0).toLocaleString("en-LK")}`;
let db, stops = [], orders = [], paid = new Map();

const isPaid = o => paid.get(o.id)?.paid === true && paid.get(o.id).amount === Number(o.totalPrice || 0);

function render() {
  let total = 0, got = 0;
  $("payList").replaceChildren(...orders.map((o, i) => {
    const amount = Number(o.totalPrice || 0), ok = isPaid(o);
    total += amount; if (ok) got += amount;
    const row = document.createElement("div"); row.className = "pay-row";
    const info = document.createElement("div");
    const name = document.createElement("strong"); name.textContent = `${i + 1}. ${o.name}`;
    const sub = document.createElement("small"); sub.textContent = `${money(amount)} · ${ok ? "✓ සල්ලි ලැබුණා" : "✕ ලැබී නැත"}`;
    info.append(name, sub);
    const button = document.createElement("button");
    button.type = "button"; button.className = `btn ${ok ? "btn-soft" : "btn-primary"}`;
    button.textContent = ok ? "අවලංගු" : "OK";
    button.addEventListener("click", () => setDoc(doc(db, "payments", o.id), { orderDate: o.orderDate, paid: !ok, amount, updatedAt: serverTimestamp() })
      .catch(error => alert("Save කිරීමට නොහැකි වුණා. Firebase Rules Publish කර ඇත්දැයි බලන්න. " + error.message)));
    row.append(info, button); row.classList.toggle("is-paid", ok);
    return row;
  }));
  if (!orders.length) $("payList").textContent = "මෙම දිනයට ඇණවුම් නැත.";
  $("payTotal").textContent = money(total);
  $("payGot").textContent = money(got);
  $("payDue").textContent = money(total - got);
}

function listen(date) {
  stops.forEach(stop => stop()); orders = []; paid = new Map(); render();
  if (!date) return;
  const byDate = name => query(collection(db, name), where("orderDate", "==", date));
  const fail = error => { $("payList").textContent = "ලබාගැනීමට නොහැකි වුණා: " + error.message; };
  stops = [
    onSnapshot(byDate("orders"), snap => { orders = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || "", "si")); render(); }, fail),
    onSnapshot(byDate("payments"), snap => { paid = new Map(snap.docs.map(d => [d.id, d.data()])); render(); }, fail)
  ];
}

export function openPayments(database, date) {
  db = database; if (!db) return;
  if (!$("payDate").value) $("payDate").value = date;
  $("payDate").onchange = e => listen(e.target.value);
  listen($("payDate").value);
}
