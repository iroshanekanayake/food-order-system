import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, collection, query, where,
  onSnapshot, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
let auth, db, orders = [], activeOrder = null, ordersUnsubscribe = null;
let selectedDate = "";

function message(id, text, error = false) {
  const el = $(id);
  el.textContent = text;
  el.className = `message-box ${error ? "message-error" : "message-success"}`;
}
function sriLankaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function updateStats() {
  $("totalPeople").textContent = orders.length;
  $("totalMeals").textContent = orders.reduce((sum, order) => sum + Number(order.quantity || 0), 0);
}
function renderOrders() {
  const search = $("searchInput").value.trim().toLocaleLowerCase("si-LK");
  const filtered = orders.filter(order => (order.name || "").toLocaleLowerCase("si-LK").includes(search));
  $("ordersBody").innerHTML = filtered.length
    ? filtered.map((order, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(order.name)}</td>
        <td>${Number(order.quantity)}</td>
        <td class="no-print"><button class="btn row-delete" type="button" data-delete="${escapeHtml(order.id)}">මකන්න</button></td>
      </tr>`).join("")
    : `<tr><td colspan="4" class="empty-cell">ඇණවුම් හමු නොවීය.</td></tr>`;

  $("ordersBody").querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () => removeOrder(button.dataset.delete));
  });
  updateStats();
}
async function removeOrder(id) {
  if (!confirm("මෙම ඇණවුම මකා දැමීමට අවශ්‍යද?")) return;
  try {
    await deleteDoc(doc(db, "orders", id));
  } catch (error) {
    alert("ඇණවුම මකා දැමීමට නොහැකි වුණා. " + error.message);
  }
}
function updateOrderStatus() {
  const open = Boolean(activeOrder?.isOpen);
  $("orderStatus").textContent = open ? "ඇණවුම් විවෘතයි" : "ඇණවුම් වසා ඇත";
  $("orderStatus").classList.toggle("closed", !open);
  $("toggleOrdersButton").textContent = open ? "ඇණවුම් වසා දමන්න" : "ඇණවුම් විවෘත කරන්න";
}
async function loadSettings() {
  const settingsRef = doc(db, "settings", "activeOrder");
  const snapshot = await getDoc(settingsRef);
  if (snapshot.exists()) {
    activeOrder = snapshot.data();
  } else {
    activeOrder = { date: sriLankaToday(), title: "දවල් කෑම ඇණවුම්", isOpen: false };
    await setDoc(settingsRef, { ...activeOrder, updatedAt: serverTimestamp() });
  }
  $("activeDate").value = activeOrder.date || sriLankaToday();
  $("activeTitle").value = activeOrder.title || "";
  updateOrderStatus();
}
function listenForOrders(date) {
  selectedDate = date;
  $("listDateLabel").textContent = `ඇණවුම් දිනය: ${date}`;
  if (ordersUnsubscribe) ordersUnsubscribe();
  const ordersQuery = query(collection(db, "orders"), where("orderDate", "==", date));
  ordersUnsubscribe = onSnapshot(ordersQuery, snapshot => {
    orders = snapshot.docs
      .map(document => ({ id: document.id, ...document.data() }))
      .sort((a, b) => (a.name || "").localeCompare(b.name || "", "si"));
    renderOrders();
    $("listMessage").textContent = `මෙම දිනය සඳහා ඇණවුම් ${orders.length}ක් ඇත.`;
  }, error => {
    console.error(error);
    $("listMessage").textContent = "ඇණවුම් ලබාගැනීමට නොහැකි වුණා: " + error.message;
  });
}
async function refreshAll() {
  try {
    await loadSettings();
    listenForOrders($("activeDate").value || sriLankaToday());
  } catch (error) {
    console.error(error);
    message("loginMessage", "Dashboard දත්ත ලබාගැනීමට අවසර නැහැ. Admin UID සහ Firestore Rules පරීක්ෂා කරන්න.", true);
  }
}
function downloadCsv() {
  const rows = [["No", "Name", "Quantity"], ...orders.map((order, index) => [index + 1, order.name, order.quantity])];
  const safeCell = value => {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const csv = "\uFEFF" + rows.map(row => row.map(safeCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `food-orders-${selectedDate || sriLankaToday()}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
async function copyCustomerLink() {
  const customerUrl = new URL("./index.html", window.location.href).href;
  try {
    await navigator.clipboard.writeText(customerUrl);
    alert("Customer Link එක Copy කළා. දැන් WhatsApp Group එකට Paste කරන්න.");
  } catch {
    prompt("මෙම Customer Link එක Copy කර WhatsApp Group එකට යවන්න:", customerUrl);
  }
}

$("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  $("loginButton").disabled = true;
  message("loginMessage", "Login වෙමින්...");
  try {
    await signInWithEmailAndPassword(auth, $("adminEmail").value.trim(), $("adminPassword").value);
  } catch (error) {
    console.error(error);
    message("loginMessage", "Login අසාර්ථකයි. Email සහ Password පරීක්ෂා කරන්න.", true);
  } finally {
    $("loginButton").disabled = false;
  }
});
$("logoutButton").addEventListener("click", async () => {
  if (ordersUnsubscribe) ordersUnsubscribe();
  await signOut(auth);
});
$("saveSettingsButton").addEventListener("click", async () => {
  const date = $("activeDate").value;
  const title = $("activeTitle").value.trim();
  if (!date || title.length < 2) {
    alert("ඇණවුම් දිනය සහ කෑම විස්තරය ඇතුළත් කරන්න.");
    return;
  }
  try {
    activeOrder = { date, title, isOpen: Boolean(activeOrder?.isOpen) };
    await setDoc(doc(db, "settings", "activeOrder"), { ...activeOrder, updatedAt: serverTimestamp() });
    updateOrderStatus();
    if (selectedDate !== date) listenForOrders(date);
    alert("කෑම විස්තර සහ දිනය Save කළා.");
  } catch (error) {
    console.error(error);
    alert("සැකසුම් Save කිරීමට නොහැකි වුණා. " + error.message);
  }
});
$("toggleOrdersButton").addEventListener("click", async () => {
  if (!activeOrder) return;
  const nextState = !activeOrder.isOpen;
  if (nextState && (!activeOrder.date || !activeOrder.title)) {
    alert("පළමුව දිනය සහ කෑම විස්තරය Save කරන්න.");
    return;
  }
  try {
    activeOrder = { ...activeOrder, isOpen: nextState };
    await setDoc(doc(db, "settings", "activeOrder"), { ...activeOrder, updatedAt: serverTimestamp() });
    updateOrderStatus();
  } catch (error) {
    activeOrder.isOpen = !nextState;
    updateOrderStatus();
    alert("ඇණවුම් තත්ත්වය වෙනස් කිරීමට නොහැකි වුණා. " + error.message);
  }
});
$("activeDate").addEventListener("change", event => listenForOrders(event.target.value));
$("searchInput").addEventListener("input", renderOrders);
$("refreshButton").addEventListener("click", () => listenForOrders($("activeDate").value || sriLankaToday()));
$("csvButton").addEventListener("click", downloadCsv);
$("pdfButton").addEventListener("click", () => window.print());
$("copyLinkButton").addEventListener("click", copyCustomerLink);

if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) {
  message("loginMessage", "firebase-config.js තුළ Firebase Configuration එක පරීක්ෂා කරන්න.", true);
} else {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);

  onAuthStateChanged(auth, async user => {
    if (!user) {
      if (ordersUnsubscribe) ordersUnsubscribe();
      ordersUnsubscribe = null;
      $("loginPanel").classList.remove("hidden");
      $("dashboard").classList.add("hidden");
      $("logoutButton").classList.add("hidden");
      return;
    }

    try {
      const adminSnapshot = await getDoc(doc(db, "admins", user.uid));
      if (!adminSnapshot.exists() || adminSnapshot.data().enabled !== true) {
        const reason = !adminSnapshot.exists()
          ? "Firestore admins Collection එකේ මේ UID එකට Document එකක් හමු වුණේ නැහැ."
          : "Document එක හමු වුණා. නමුත් enabled අගය Boolean true නොවේ.";
        message(
          "loginMessage",
          `${reason}\\n\\nAuthentication UID: ${user.uid}\\n\\nFirestore admins / Document ID එක මේ UID එකට හරියටම සමානද සහ enabled = true (Boolean) ද කියලා පරීක්ෂා කරන්න.`,
          true
        );
        await signOut(auth);
        return;
      }
      $("loginPanel").classList.add("hidden");
      $("dashboard").classList.remove("hidden");
      $("logoutButton").classList.remove("hidden");
      await refreshAll();
    } catch (error) {
      console.error("Admin verification failed:", error);
      message(
        "loginMessage",
        `Admin අවසරය තහවුරු කළ නොහැක.\\nError: ${error.code || error.message}\\nAuthentication UID: ${user.uid}\\nFirestore admins/{UID} read permission සහ Rules පරීක්ෂා කරන්න.`,
        true
      );
      await signOut(auth);
    }
  });
}
