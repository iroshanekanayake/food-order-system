// Pure decision logic for customer reminders (no network). Times are Asia/Colombo.
export const EVENING_MINUTE = 20 * 60;      // 8:00 PM
export const EVENING_GRACE = 90;            // GitHub cron can be late; still send within 90 min
export const CLOSING_LEAD = 30;             // closing reminder: 30 min before closing time

export function sriLankaNow(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(date).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}
export function addDays(ymd, n) {
  const d = new Date(`${ymd}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}
const toMinutes = v => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || "") ? Number(v.slice(0, 2)) * 60 + Number(v.slice(3)) : -1);
export const to12Hour = v => { const m = toMinutes(v); if (m < 0) return v; const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0"); return `${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`; };

// Returns { kind, targetDate, title, body } or null when nothing should be sent right now.
export function decide({ now, settings, state }) {
  if (!settings) return null;
  const open = settings.openingTime || "07:00", close = settings.closingTime || "10:00";
  const closeMin = toMinutes(close), openMin = toMinutes(open);
  const windowText = `${to12Hour(open)} සිට ${to12Hour(close)} දක්වා`;

  // 1) Evening reminder for tomorrow
  if (now.minute >= EVENING_MINUTE && now.minute < EVENING_MINUTE + EVENING_GRACE) {
    const target = addDays(now.date, 1);
    if (state?.eveningFor !== target) {
      return { kind: "evening", targetDate: target, stateKey: "eveningFor",
        title: "🍱 හෙට කෑම ඇණවුම් කළාද?",
        body: `ඇණවුම් කළ හැක්කේ ${windowText} පමණයි. දැන්ම ඇණවුම දාන්න.` };
    }
    return null;
  }
  // 2) Closing-soon reminder for today
  if (closeMin > openMin && settings.isOpen === true
      && now.minute >= closeMin - CLOSING_LEAD && now.minute < closeMin - 5 && now.minute >= openMin) {
    const target = now.date;
    if (state?.closingFor !== target) {
      return { kind: "closing", targetDate: target, stateKey: "closingFor",
        title: "⏰ ඇණවුම් අවසන් වීමට ආසන්නයි",
        body: `${to12Hour(close)} ට ඇණවුම් වසා දමනවා. තවම ඇණවුම් කර නැත්නම් දැන්ම කරන්න.` };
    }
  }
  return null;
}
