import { deviceStorage } from "./device-storage.mjs";

// ATHENA-NOTICE-1: owner opt-in system notifications for reminders —
// pure logic, no DOM, no clock of its own.
//
// When the owner turns "Notify me" on, the app hands the native side
// the schedule of open reminders. The native process holds the timers
// (src-tauri/src/reminder_notice.rs), re-screens the text, and raises a
// system notification only if the main window is not focused at the due
// time. Nothing runs when the app is closed: a reminder due then is
// delivered in the chat at the next launch, exactly as before.

import { REMINDER_LIMITS } from "./athena-reminders.mjs";

export const NOTICE_STORAGE_KEY = "athena.reminderNotices.v1";

/** The schedule to send to the native side: future reminders only. */
export function noticeSchedule(reminders, { enabled = false, now } = {}) {
  if (!(now instanceof Date)) throw new Error("now must be a Date");
  if (!enabled || !Array.isArray(reminders)) return [];
  return reminders
    .filter(r => r && typeof r.id === "string" && typeof r.text === "string" && Date.parse(r.due) > now.getTime())
    .slice(0, REMINDER_LIMITS.maxOpen)
    .map(r => ({ id: r.id, dueMs: Date.parse(r.due), text: r.text }));
}

/** The hint under the switch: says what it does and what it does not. */
export function noticeHint({ enabled = false, native = false, scheduled = null, permission = null } = {}) {
  if (!native) return "System notifications need the installed app; this preview shows reminders in the chat only.";
  if (!enabled) return "Off: reminders appear in the chat while Athena is open.";
  if (permission === "denied") return "On, but this device is blocking Athena's notifications, so reminders appear in the chat only until notifications are allowed for Athena.";
  if (permission === "unknown") return "On, but Athena could not confirm this device will show notifications, so a reminder may appear in the chat only.";
  const count = Number.isInteger(scheduled)
    ? ` ${scheduled} ${scheduled === 1 ? "reminder is" : "reminders are"} waiting.`
    : "";
  return "On: when a reminder comes due while Athena's window is in the background, she sends a system notification. Only while the app is running. The reminder text may be visible on the lock screen or in the notification shade." + count;
}

const NOTICE_PERMISSIONS = new Set(["granted", "denied", "unknown", "off"]);

/** Validate the native schedule outcome before anything trusts it. */
export function noticeOutcome(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!Number.isInteger(raw.scheduled) || raw.scheduled < 0) return null;
  if (!NOTICE_PERMISSIONS.has(raw.permission)) return null;
  return { scheduled: raw.scheduled, permission: raw.permission };
}

export function loadNoticeSetting(storage = deviceStorage()) {
  try { return storage?.getItem(NOTICE_STORAGE_KEY) === "on"; }
  catch { return false; }
}

export function saveNoticeSetting(enabled, storage = deviceStorage()) {
  try { storage.setItem(NOTICE_STORAGE_KEY, enabled ? "on" : "off"); return true; }
  catch { return false; }
}
