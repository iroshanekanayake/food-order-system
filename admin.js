import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, collection, query, where, getDocs, updateDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
const configReady = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("PASTE_") &&
                    firebaseConfig.projectId && !firebaseConfig.projectId.startsWith("PASTE_");
let auth, db, orders = [], activeOrder = null, unsubscribe = null;

function message(id, text, error=false) { const el=$(id); el.textContent=text; el.style.color=error?"#b42318":"#187343"; }
function today() { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function esc(value) { return String(value).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function updateStats(list) {
  $("totalPeople").textContent=list.length;
  $("totalMeals").textContent=list.reduce((sum,o)=>sum+Number(o.quantity||0),0);
}
function renderOrders() {
  const search=$("searchInput").value.trim().toLocaleLowerCase("si-LK");
  const filtered=orders.filter(o=>o.name.toLocaleLowerCase("si-LK").includes(search));
  $("ordersBody").innerHTML = filtered.length ? filtered.map((o,i)=>`
    <tr><td>${i+1}</td><td>${esc(o.name)}</td><td>${o.quantity}</td>
    <td class="no-print"><button class="btn row-delete" data-delete="${esc(o.id)}">මකන්න</button></td></tr>`).join("")
    : `<tr><td colspan="4" class="empty-cell">ඇණවුම් හමු නොවීය.</td></tr>`;
  $("ordersBody").querySelectorAll("[data-delete]").forEach(btn=>btn.addEventListener("click",()=>removeOrder(btn.dataset.delete)));
  updateStats(orders);
}
async function removeOrder(id) {
  if (!confirm("මෙම ඇණවුම මකා දැමීමට අවශ්‍යද?")) return;
  try { await deleteDoc(doc(db,"orders",id)); }
  catch(e) { alert("මකා දැමීමට නොහැකි වුණා: "+e.message); }
}
async function loadSettings() {
  const snap=await getDoc(doc(db,"settings","activeOrder"));
  if (snap.exists()) activeOrder=snap.data();
  else {
    activeOrder={date:today(),title:"දවල් කෑම ඇණවුම්",isOpen:true};
    await setDoc(doc(db,"settings","activeOrder"),{...activeOrder,updatedAt:serverTimestamp()});
  }
  $("activeDate").value=activeOrder.date||today();
  $("activeTitle").value=activeOrder.title||"";
  updateOrderStatus();
}
function updateOrderStatus() {
  const open=!!activeOrder?.isOpen;
  $("orderStatus").textContent=open?"ඇණවුම් විවෘතයි":"ඇණවුම් වසා ඇත";
  $("orderStatus").classList.toggle("closed",!open);
  $("toggleOrdersButton").textContent=open?"ඇණවුම් වසා දමන්න":"නැවත විවෘත කරන්න";
}
async function loadOrders() {
  const date=$("activeDate").value||today();
  $("listDateLabel").textContent=`ඇණවුම් දිනය: ${date}`;
  const snap=await getDocs(query(collection(db,"orders"),where("orderDate","==",date)));
  orders=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.name||"").localeCompare(b.name||"","si"));
  renderOrders();
  $("listMessage").textContent=`මෙම දිනය සඳහා ඇණවුම් ${orders.length}ක් ඇත.`;
}
async function refreshAll() {
  try { await loadSettings(); await loadOrders(); }
  catch(e) { message("loginMessage","දත්ත ලබාගැනීමට නොහැකි වුණා: "+e.message,true); }
}
$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();
  try {
    await signInWithEmailAndPassword(auth,$("adminEmail").value.trim(),$("adminPassword").value);
    message("loginMessage","");
  } catch(err) { message("loginMessage","Login අසාර්ථකයි. Email සහ Password පරීක්ෂා කරන්න.",true); }
});
$("logoutButton").addEventListener("click",()=>signOut(auth));
$("saveSettingsButton").addEventListener("click",async()=>{
  const date=$("activeDate").value, title=$("activeTitle").value.trim();
  if(!date||!title) return alert("දිනය සහ කෑම විස්තරය ඇතුළත් කරන්න.");
  try {
    activeOrder={...activeOrder,date,title};
    await setDoc(doc(db,"settings","activeOrder"),{...activeOrder,updatedAt:serverTimestamp()});
    updateOrderStatus(); await loadOrders(); alert("සැකසුම් Save කළා.");
  } catch(e) { alert("Save කිරීමට නොහැකි වුණා: "+e.message); }
});
$("toggleOrdersButton").addEventListener("click",async()=>{
  if(!activeOrder) return;
  activeOrder.isOpen=!activeOrder.isOpen;
  try { await setDoc(doc(db,"settings","activeOrder"),{...activeOrder,updatedAt:serverTimestamp()}); updateOrderStatus(); }
  catch(e) { activeOrder.isOpen=!activeOrder.isOpen; alert("වෙනස් කිරීමට නොහැකි වුණා: "+e.message); }
});
$("activeDate").addEventListener("change",loadOrders);
$("searchInput").addEventListener("input",renderOrders);
$("refreshButton").addEventListener("click",loadOrders);
$("pdfButton").addEventListener("click",()=>window.print());
$("csvButton").addEventListener("click",()=>{
  const rows=[["No","Name","Quantity"],...orders.map((o,i)=>[i+1,o.name,o.quantity])];
  const csv="\uFEFF"+rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=`food-orders-${$("activeDate").value}.csv`;a.click();URL.revokeObjectURL(url);
});
if(!configReady) {
  message("loginMessage","පළමුව public/js/firebase-config.js තුළ ඔබගේ Firebase Web App config එක ඇතුළත් කරන්න.",true);
} else {
  const app=initializeApp(firebaseConfig); auth=getAuth(app); db=getFirestore(app);
  onAuthStateChanged(auth,async user=>{
    $("loginPanel").classList.toggle("hidden",!!user);
    $("dashboard").classList.toggle("hidden",!user);
    $("logoutButton").classList.toggle("hidden",!user);
    if(user) await refreshAll();
  });
}
