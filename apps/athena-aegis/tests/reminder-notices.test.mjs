// ATHENA-NOTICE-1: reminders reach the owner as a system notification
// while Athena's window is in the background, and with her closed where the
// system holds the schedule.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { noticeSchedule, noticeHint, whenLabel, noticeOutcome, loadNoticeSetting, saveNoticeSetting, NOTICE_STORAGE_KEY } from "../ui/reminder-notices.mjs";
import { REMINDER_LIMITS, OPEN_ONLY, parseReminderCommand, planReminder } from "../ui/athena-reminders.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const appJs = read("../ui/app.js");
const html = read("../ui/index.html");
const bridge = read("../ui/model-bridge.js");
const rust = read("../src-tauri/src/reminder_notice.rs");
const lib = read("../src-tauri/src/lib.rs");
const cargo = read("../src-tauri/Cargo.toml");
const caps = JSON.parse(read("../src-tauri/capabilities/default.json"));

const NOW = new Date(2026, 11, 8, 14, 30);
const r = (id, minutes, text = "stretch") => ({ id, text, due: new Date(NOW.getTime() + minutes * 60000).toISOString(), set: NOW.toISOString() });

test("nothing is scheduled unless the owner turned it on", () => {
  assert.deepEqual(noticeSchedule([r("r1", 5)], { now: NOW }), []);
  assert.deepEqual(noticeSchedule([r("r1", 5)], { enabled: false, now: NOW }), []);
  assert.throws(() => noticeSchedule([], { enabled: true }), /now must be a Date/);
});

test("only future reminders are sent, with their id, due time and text", () => {
  const plan = noticeSchedule([r("r0", -1), r("r1", 5, "call the bank")], { enabled: true, now: NOW });
  assert.deepEqual(plan, [{ id: "r1", dueMs: NOW.getTime() + 5 * 60000, text: "call the bank" }]);
});

test("the schedule never exceeds the reminder limit and skips malformed rows", () => {
  const many = Array.from({ length: REMINDER_LIMITS.maxOpen + 5 }, (_, i) => r(`r${i}`, i + 1));
  assert.equal(noticeSchedule([null, { id: 1 }, ...many], { enabled: true, now: NOW }).length, REMINDER_LIMITS.maxOpen);
  assert.deepEqual(noticeSchedule("nope", { enabled: true, now: NOW }), []);
});

test("the hint is truthful about where and when notices appear", () => {
  assert.match(noticeHint({ native: false }), /installed app/);
  assert.match(noticeHint({ native: true, enabled: false }), /^Off: reminders appear in the chat/);
  const on = noticeHint({ native: true, enabled: true, scheduled: 2 });
  assert.match(on, /in the background/);
  assert.match(on, /Only while the app is running\./);
  assert.match(noticeHint({ native: true, enabled: true, scheduled: 2, whenClosed: true }), /also when she is closed\. If the device is off/);
  assert.match(on, /2 reminders are waiting\./);
  assert.match(noticeHint({ native: true, enabled: true, scheduled: 1 }), /1 reminder is waiting\./);
  for (const text of [on, noticeHint({ native: true })]) assert.doesNotMatch(text, /!|always|even when closed/i);
});

test("the hint warns when the device blocks notifications and names lock-screen visibility", () => {
  const denied = noticeHint({ native: true, enabled: true, scheduled: 0, permission: "denied" });
  assert.match(denied, /blocking Athena's notifications/);
  assert.match(denied, /chat only/);
  assert.doesNotMatch(denied, /reminders are waiting/);
  const unknown = noticeHint({ native: true, enabled: true, scheduled: 0, permission: "unknown" });
  assert.match(unknown, /could not confirm/);
  const granted = noticeHint({ native: true, enabled: true, scheduled: 2, permission: "granted" });
  assert.match(granted, /2 reminders are waiting\./);
  assert.match(granted, /lock screen/);
});

test("the native outcome is validated before the hint trusts it", () => {
  assert.deepEqual(noticeOutcome({ scheduled: 3, permission: "granted", whenClosed: true }), { scheduled: 3, permission: "granted", whenClosed: true });
  assert.deepEqual(noticeOutcome({ scheduled: 0, permission: "denied" }), { scheduled: 0, permission: "denied", whenClosed: false });
  assert.equal(noticeOutcome({ scheduled: -1, permission: "granted" }), null);
  assert.equal(noticeOutcome({ scheduled: 1.5, permission: "granted" }), null);
  assert.equal(noticeOutcome({ scheduled: 1, permission: "cheerful" }), null);
  assert.equal(noticeOutcome(3), null);
  assert.equal(noticeOutcome(null), null);
});

test("she promises a closed-app notice only when this device will show one", () => {
  const yes = { enabled: true, permission: "granted", whenClosed: true };
  assert.match(whenLabel(yes), /even if Athena is closed/);
  for (const change of [{ enabled: false }, { permission: "denied" }, { permission: "unknown" }, { whenClosed: false }]) assert.equal(whenLabel({ ...yes, ...change }), OPEN_ONLY);
  const set = planReminder([], parseReminderCommand("remind me at 5pm to call Sam", NOW), { now: NOW, whenClosed: whenLabel(yes) });
  assert.match(set.reply, /call Sam\. You will get a notification even if Athena is closed/);
});

test("the setting is on until it is turned off, and survives a failing store", () => {
  const mem = new Map();
  const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(loadNoticeSetting(storage), true);
  assert.equal(saveNoticeSetting(false, storage), true);
  assert.equal(loadNoticeSetting(storage), false);
  assert.equal(saveNoticeSetting(true, storage), true);
  assert.equal(mem.get(NOTICE_STORAGE_KEY), "on");
  assert.equal(loadNoticeSetting(storage), true);
  const broken = { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); } };
  assert.equal(loadNoticeSetting(broken), false);
  assert.equal(saveNoticeSetting(true, broken), false);
});

test("the app syncs the schedule whenever reminders change and offers the switch", () => {
  assert.match(appJs, /function persistReminders\(\)\{[^}]*\n  const synced=syncReminderNotices\(\);/);
  assert.match(appJs, /noticeSchedule\(state\.reminders,\{enabled:state\.reminderNotices,now:new Date\(\)\}\)/);
  assert.match(appJs, /deliverDueReminders\(\);\nsyncReminderNotices\(\);/);
  assert.match(html, /id="reminder-notices"/);
  assert.match(html, /id="reminder-notices-hint"/);
  assert.match(bridge, /nativeCall\("schedule_reminder_notices", \{ notices \}\)/);
  // The native side owns the opt-in: enabling is a native call, and a
  // reply ending delivers any reminder that fell due while she was busy.
  assert.match(bridge, /nativeCall\("set_reminder_notices_enabled", \{ enabled \}\)/);
  assert.match(appJs, /setReminderNoticesEnabled\(state\.reminderNotices\)/);
  assert.match(appJs, /state\.busy=false;syncHeroMotion\(\);syncMotion\(\);\n    deliverDueReminders\(\);/);
});

test("native side: one scoped command, re-screened text, no renderer permission", () => {
  assert.match(cargo, /tauri-plugin-notification = "2"/);
  assert.match(lib, /\.plugin\(tauri_plugin_notification::init\(\)\)/);
  assert.match(lib, /reminder_notice::schedule_reminder_notices,/);
  assert.deepEqual(caps.permissions, ["core:default"]);
  assert.match(rust, /crate::note_screen::screen_note\(&text\)/);
  assert.match(rust, /crate::native_aegis::contains_secret_shape\(&text\)/);
  assert.match(rust, /set_reminder_notices_enabled/);
  assert.match(lib, /reminder_notice::set_reminder_notices_enabled,/);
  assert.match(rust, /permission: "off"/);
  assert.match(rust, /=> "denied"/);
  assert.match(rust, /LATE_AFTER_MS/);
  assert.match(rust, /main_window_focused\(&app\)/);
  assert.match(rust, /current\.load\(Ordering::SeqCst\) != generation/);
  // Same words in the tray as in the chat.
  assert.match(rust, /You asked me to remind you: \{text\}\./);
  assert.match(read("../ui/athena-reminders.mjs"), /You asked me to remind you: \$\{text\}\./);
});
