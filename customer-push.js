// Customer reminder notifications (Web Push via Firebase Cloud Messaging).
// Works without installing the app on Android Chrome; on iPhone the app must be added to the Home Screen first.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, setDoc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getMessaging, getToken, isSupported } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js";
import { firebaseConfig, vapidKey } from "./firebase-config.js";

const STORE_KEY = "foodOrderPushId";
const $ = id => document.getElementById(id);
const db = () => getFirestore(getApps().length ? getApp() : initializeApp(firebaseConfig));
const readId = () => { try { return localStorage.getItem(STORE_KEY); } catch (_) { return null; } };
const saveId = id => { try { localStorage.setItem(STORE_KEY, id); } catch (_) {} };

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function note(text) { const el = $("reminderNote"); if (!el) return; el.textContent = text; el.hidden = !text; }
function setActiveUi() {
  const b = $("enableRemindersButton"); if (!b) return;
  b.textContent = "✅ මතක් කිරීම් සක්‍රියයි"; b.disabled = true; b.hidden = false;
}

// Called after an order is saved, so this phone is not reminded again for a date it already ordered.
export async function markOrdered(orderDate) {
  const id = readId(); if (!id) return;
  try { await updateDoc(doc(db(), "pushTokens", id), { lastOrderDate: orderDate, updatedAt: serverTimestamp() }); }
  catch (error) { console.warn("markOrdered failed:", error); }
}

// The app only activates a new service worker after the user taps "Update". Push needs the newest worker
// (it contains the push handler), so activate a waiting one here before subscribing.
async function ensureLatestWorker() {
  let registration = await navigator.serviceWorker.ready;
  try { await registration.update(); } catch (_) {}
  const waiting = registration.waiting;
  if (waiting) {
    await new Promise(resolve => {
      waiting.addEventListener("statechange", () => { if (waiting.state === "activated") resolve(); });
      waiting.postMessage({ type: "SKIP_WAITING" });
      setTimeout(resolve, 4000);
    });
    registration = await navigator.serviceWorker.ready;
  }
  return registration;
}

async function subscribe() {
  const button = $("enableRemindersButton");
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (isIOS && !standalone) { note("iPhone එකේ Share බොත්තම ඔබා ‘Add to Home Screen’ කර, එතැනින් App එක විවෘත කර මෙය සක්‍රිය කරන්න."); return; }
  button.disabled = true;
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") { note("Notification අවසරය ලැබුණේ නැහැ. Browser settings වලින් Allow කර නැවත උත්සාහ කරන්න."); button.disabled = false; return; }
    const registration = await ensureLatestWorker();
    const token = await getToken(getMessaging(getApps().length ? getApp() : initializeApp(firebaseConfig)), { vapidKey, serviceWorkerRegistration: registration });
    if (!token) throw new Error("No token");
    const id = await sha256(token);
    try {
      await setDoc(doc(db(), "pushTokens", id), { token, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } catch (error) {
      // permission-denied is only fine when this phone already saved the same token before.
      if (!(error.code === "permission-denied" && readId() === id)) throw error;
    }
    saveId(id); setActiveUi(); note("හොඳයි! හවස 8ට සහ ඇණවුම් අවසන් වීමට පෙර මතක් කරනවා.");
  } catch (error) {
    console.error(error);
    const hint = error.code === "permission-denied" ? " (Firestore Rules Publish කර නැත)" : error.code ? ` (${error.code})` : "";
    note("මතක් කිරීම් සක්‍රිය කිරීමට නොහැකි වුණා" + hint + ". පසුව නැවත උත්සාහ කරන්න."); button.disabled = false;
  }
}

export async function initReminders() {
  const button = $("enableRemindersButton"); if (!button) return;
  if (!vapidKey || vapidKey.startsWith("PASTE_")) return;
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
  try { if (!(await isSupported())) return; } catch (_) { return; }
  button.hidden = false;
  if (Notification.permission === "granted" && readId()) { setActiveUi(); ensureLatestWorker().catch(() => {}); return; }
  if (Notification.permission === "denied") note("Notification Block කර ඇත. Browser settings වලින් Allow කළොත් මතක් කිරීම් ලබාගත හැක.");
  button.addEventListener("click", subscribe);
}
