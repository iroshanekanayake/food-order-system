import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
const form = $("orderForm");
const submitButton = $("submitButton");
let activeOrder = null;
let firebaseReady = false;

function showMessage(message, type = "success") {
  const box = $("formMessage");
  box.textContent = message;
  box.style.color = type === "error" ? "#b42318" : "#187343";
}
function formatDate(value) {
  if (!value) return "";
  const [y,m,d] = value.split("-");
  return `${d}/${m}/${y}`;
}
function configIsReady() {
  return firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("PASTE_") &&
         firebaseConfig.projectId && !firebaseConfig.projectId.startsWith("PASTE_");
}
async function loadActiveOrder(db) {
  const snap = await getDoc(doc(db, "settings", "activeOrder"));
  if (!snap.exists()) {
    $("orderTitle").textContent = "ඇණවුම් තවම ආරම්භ කර නැත";
    $("orderDate").textContent = "කරුණාකර පසුව නැවත බලන්න.";
    submitButton.disabled = true;
    return;
  }
  activeOrder = snap.data();
  $("orderTitle").textContent = activeOrder.title || "කෑම ඇණවුම්";
  $("orderDate").textContent = formatDate(activeOrder.date);
  if (!activeOrder.isOpen) {
    $("orderTitle").textContent = "ඇණවුම් භාරගැනීම අවසන්";
    showMessage("දැනට ඇණවුම් භාරගන්නේ නැත. ස්තූතියි!", "error");
    submitButton.disabled = true;
  }
}
async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2,"0")).join("");
}
if (!configIsReady()) {
  $("orderTitle").textContent = "Firebase සම්බන්ධතාව සකස් කළ යුතුයි";
  $("orderDate").textContent = "Admin විසින් Firebase setup එක අවසන් කළ පසු ඇණවුම් ලබාගත හැක.";
  submitButton.disabled = true;
} else {
  try {
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);
    firebaseReady = true;
    await loadActiveOrder(db);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!firebaseReady || !activeOrder?.isOpen) return;
      const name = $("customerName").value.trim().replace(/\s+/g, " ");
      const quantity = Number(new FormData(form).get("quantity"));
      if (name.length < 2) return showMessage("කරුණාකර නිවැරදි නමක් ඇතුළත් කරන්න.", "error");
      if (![1,2,3,4].includes(quantity)) return showMessage("කෑම ප්‍රමාණය තෝරන්න.", "error");
      submitButton.disabled = true;
      submitButton.textContent = "යවමින්...";
      try {
        const normalized = name.toLocaleLowerCase("si-LK");
        const id = await sha256(`${activeOrder.date}|${normalized}`);
        await setDoc(doc(db, "orders", id), {
          name,
          normalizedName: normalized,
          quantity,
          orderDate: activeOrder.date,
          createdAt: serverTimestamp()
        });
        form.reset();
        showMessage("✅ ඔබගේ ඇණවුම සාර්ථකව ලැබුණා! ස්තූතියි.");
      } catch (error) {
        if (error.code === "permission-denied" || error.code === "already-exists") {
          showMessage("මෙම නමින් ඇණවුමක් දැනටමත් තිබෙනවා. වෙනසක් අවශ්‍ය නම් ඇණවුම් භාරගන්නා පුද්ගලයා අමතන්න.", "error");
        } else {
          console.error(error);
          showMessage("ඇණවුම යැවීමට නොහැකි වුණා. Internet සම්බන්ධතාව පරීක්ෂා කර නැවත උත්සාහ කරන්න.", "error");
        }
      } finally {
        submitButton.disabled = !activeOrder?.isOpen;
        submitButton.textContent = "Submit Order";
      }
    });
  } catch (error) {
    console.error(error);
    showMessage("System එකට සම්බන්ධ වීමට නොහැකි වුණා. පසුව නැවත උත්සාහ කරන්න.", "error");
    submitButton.disabled = true;
  }
}
