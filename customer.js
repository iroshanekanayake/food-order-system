import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, onSnapshot, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
const form = $("orderForm");
const submitButton = $("submitButton");
let activeOrder = null;
let unsubscribeOrder = null;

function showMessage(text, type = "success") {
  const box = $("formMessage");
  box.textContent = text;
  box.className = `message-box ${type === "error" ? "message-error" : "message-success"}`;
}
function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}
function configIsReady() {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}
function setOrderState(order) {
  activeOrder = order;
  const open = Boolean(order && order.isOpen);
  $("orderTitle").textContent = order?.title || (order ? "කෑම ඇණවුම්" : "ඇණවුම් තවම ආරම්භ කර නැත");
  $("orderDate").textContent = order?.date ? `ඇණවුම් දිනය: ${formatDate(order.date)}` : "කරුණාකර පසුව නැවත බලන්න.";
  $("customerStatus").textContent = open ? "ඇණවුම් විවෘතයි" : "ඇණවුම් වසා ඇත";
  $("customerStatus").classList.toggle("closed", !open);
  $("statusDot").classList.toggle("closed-dot", !open);
  submitButton.disabled = !open;
  if (!open) {
    showMessage(order ? "දැනට ඇණවුම් භාරගන්නේ නැහැ. ස්තූතියි!" : "ඇණවුම් ආරම්භ වූ පසු මෙතැනින් යවන්න.", "error");
  } else if ($("formMessage").textContent.includes("දැනට ඇණවුම්") || $("formMessage").textContent.includes("ආරම්භ වූ")) {
    showMessage("");
  }
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

if (!configIsReady()) {
  $("orderTitle").textContent = "Firebase Configuration අවශ්‍යයි";
  $("orderDate").textContent = "Admin විසින් Setup එක සම්පූර්ණ කළ යුතුයි.";
  showMessage("පද්ධතිය සකස් කරමින් පවතී. පසුව නැවත උත්සාහ කරන්න.", "error");
} else {
  try {
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    unsubscribeOrder = onSnapshot(doc(db, "settings", "activeOrder"), snapshot => {
      setOrderState(snapshot.exists() ? snapshot.data() : null);
    }, error => {
      console.error(error);
      showMessage("ඇණවුම් තොරතුරු ලබාගැනීමට නොහැකි වුණා. Internet පරීක්ෂා කරන්න.", "error");
      submitButton.disabled = true;
    });

    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!activeOrder?.isOpen) {
        showMessage("දැනට ඇණවුම් භාරගන්නේ නැහැ.", "error");
        return;
      }
      const name = $("customerName").value.trim().replace(/\s+/g, " ");
      const quantity = Number(new FormData(form).get("quantity"));
      if (name.length < 2) return showMessage("කරුණාකර නිවැරදි නමක් ඇතුළත් කරන්න.", "error");
      if (![1, 2, 3, 4].includes(quantity)) return showMessage("කෑම ප්‍රමාණය තෝරන්න.", "error");

      submitButton.disabled = true;
      submitButton.textContent = "යවමින්...";
      try {
        const normalizedName = name.toLocaleLowerCase("si-LK");
        // One order per normalized name and order date.
        const orderId = await sha256(`${activeOrder.date}|${normalizedName}`);
        await setDoc(doc(db, "orders", orderId), {
          name,
          normalizedName,
          quantity,
          orderDate: activeOrder.date,
          createdAt: serverTimestamp()
        });
        form.reset();
        showMessage("✅ ඔබගේ ඇණවුම සාර්ථකව ලැබුණා! ස්තූතියි.");
      } catch (error) {
        console.error(error);
        if (error.code === "permission-denied" || error.code === "already-exists") {
          showMessage("මෙම නමින් අද ඇණවුමක් දැනටමත් ලැබී තිබෙනවා. වෙනසක් අවශ්‍ය නම් ඇණවුම් භාරගන්නා පුද්ගලයා අමතන්න.", "error");
        } else {
          showMessage("ඇණවුම යැවීමට නොහැකි වුණා. Internet සම්බන්ධතාව පරීක්ෂා කර නැවත උත්සාහ කරන්න.", "error");
        }
      } finally {
        submitButton.disabled = !activeOrder?.isOpen;
        submitButton.textContent = "ඇණවුම යවන්න";
      }
    });
  } catch (error) {
    console.error(error);
    showMessage("System එකට සම්බන්ධ වීමට නොහැකි වුණා. පසුව නැවත උත්සාහ කරන්න.", "error");
    submitButton.disabled = true;
  }
}

window.addEventListener("beforeunload", () => unsubscribeOrder?.());
