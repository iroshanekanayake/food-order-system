// Sends customer reminders through Firebase Cloud Messaging. Run by GitHub Actions (see .github/workflows/reminders.yml).
// Needs the FIREBASE_SERVICE_ACCOUNT secret (service-account JSON). Never commit that JSON.
import admin from "firebase-admin";
import { sriLankaNow, decide } from "./reminder-logic.mjs";

if (process.env.REMINDERS_ENABLED === "false") { console.log("Reminders paused (REMINDERS_ENABLED=false)."); process.exit(0); }
const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) { console.error("FIREBASE_SERVICE_ACCOUNT secret is missing."); process.exit(1); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
const db = admin.firestore();

const now = process.env.FORCE_KIND ? null : sriLankaNow();
const [settingsSnap, stateSnap] = await Promise.all([db.doc("settings/activeOrder").get(), db.doc("pushState/last").get()]);
const settings = settingsSnap.exists ? settingsSnap.data() : null;
const state = stateSnap.exists ? stateSnap.data() : {};
const siteUrl = process.env.SITE_URL || "./index.html";

let plan = null;
if (process.env.FORCE_KIND) {
  // Manual test run from the Actions tab: sends a test message to every saved token.
  const n = sriLankaNow();
  plan = { kind: "test", targetDate: "none", stateKey: null, title: "🔔 Food Order test", body: "මෙය පරීක්ෂණ notification එකක්." };
  console.log("Forced test run at", n.date);
} else {
  plan = decide({ now, settings, state });
}
if (!plan) { console.log("Nothing to send now.", now); process.exit(0); }

// At-most-once: record first so a retry/late duplicate cron run cannot send twice.
if (plan.stateKey) await db.doc("pushState/last").set({ [plan.stateKey]: plan.targetDate, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });

const snap = await db.collection("pushTokens").get();
const targets = snap.docs.filter(d => d.data().lastOrderDate !== plan.targetDate);
console.log(`${plan.kind}: ${targets.length} of ${snap.size} subscribers (target date ${plan.targetDate}).`);

let sent = 0, removed = 0;
for (let i = 0; i < targets.length; i += 500) {
  const chunk = targets.slice(i, i + 500);
  const res = await admin.messaging().sendEachForMulticast({
    tokens: chunk.map(d => d.data().token),
    data: { title: plan.title, body: plan.body, url: siteUrl, tag: `food-order-${plan.kind}` },
    webpush: { headers: { TTL: "7200", Urgency: "high" } }
  });
  sent += res.successCount;
  await Promise.all(res.responses.map(async (r, idx) => {
    const code = r.error?.code;
    if (code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token") {
      await chunk[idx].ref.delete(); removed++;
    }
  }));
}
console.log(`Sent ${sent}, removed ${removed} dead tokens.`);
