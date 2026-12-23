// CALENDAR-1 browser proof: the week, her own calendar from the chat, and a
// linked one that changes only after a press on the card.
// Usage: NODE_PATH=$(npm root -g) node tests/calendar-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

// Tuesday, December 22 2026, 13:05.
const clock = "{const Real=Date,shift=new Real(2026,11,22,13,5).getTime()-Real.now();globalThis.Date=class extends Real{constructor(...a){super(...(a.length?a:[Real.now()+shift]));}static now(){return Real.now()+shift;}};}";
const vevent = (uid, title, from, to, more = "") => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:${uid}\r\nDTSTAMP:20261201T000000Z\r\nSUMMARY:${title}\r\nDTSTART${from}\r\nDTEND${to}\r\n${more}END:VEVENT\r\nEND:VCALENDAR\r\n`;
let store, linked, writes, broken;
const reset = () => { broken = false; writes = []; linked = false; store = new Map([
  ["/kay/home/standup.ics", vevent("s", "Team standup", ":20261201T093000", ":20261201T100000", "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR\r\n")], ["/kay/home/trip.ics", vevent("t", "Grandma visits", ";VALUE=DATE:20261224", ";VALUE=DATE:20261227")],
  ["/kay/home/lunch.ics", vevent("l", "Lunch with Sam", ":20261223T120000", ":20261223T131500", "LOCATION:Joe's Diner\r\n")], ["/kay/home/call.ics", vevent("c", "Call the bank", ":20261223T123000", ":20261223T130000")], ["/kay/home/show.ics", vevent("w", "Concert", ":20261225T200000", ":20261225T223000")],
]); };
const view = () => ({ id: "l1", name: "kay", place: "caldav.example.org", calendars: [{ href: "/kay/home/", name: "Home", color: "#ff9f5a", write: true }] });
const native = (command, args) => {
  if (command === "calendar_links") return linked ? [view()] : [];
  if (command === "calendar_link") { if (args.password !== "app-pass") throw new Error("That name or password was not accepted."); linked = true; return view(); }
  if (command === "calendar_unlink") { linked = false; return null; }
  if (command === "calendar_events") return linked ? [{ link: "l1", calendar: "/kay/home/", name: "Home", color: "#ff9f5a", write: true, problem: broken ? "The calendar could not be reached." : "", items: broken ? [] : [...store].map(([href, ics]) => ({ href, etag: `"${ics.length}"`, ics })) }] : [];
  if (command === "calendar_save") { writes.push(args); store.set(args.href.startsWith("/") ? args.href : `/kay/home/${args.href}`, args.ics); return null; }
  if (command === "calendar_remove") { writes.push(args); store.delete(args.href); return null; }
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") { sent = args.notices; return { scheduled: args.notices.length, permission: "granted", whenClosed: true }; }
  throw new Error("Not in this stand-in");
};
let sent = [];
const app = await launch(process.argv[2] ?? "/tmp/calendar", { native, answer: () => "Understood." });
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  reset(); const { page, errors, shot, say, lastReply } = await app.open(options, { init: clock, storage: { "athena.world.sources.v5": "{}" } });
  const wait = ms => page.waitForTimeout(ms), press = text => page.locator("#calendar .cal-panel button", { hasText: text }).first().click(), events = () => page.$$eval("#calendar .cal-column .cal-event strong", nodes => nodes.map(n => n.textContent)), status = () => page.textContent("#calendar [data-cal=status]");
  // Her own calendar, from the chat, with no account.
  await say("add dentist Friday at 3pm to my calendar"); await wait(500); assert.match(await lastReply(), /It is on your calendar: Dentist, on Friday from 3 pm to 4 pm\./); await wait(400); assert.ok(sent.some(n => n.event && n.text === "Dentist at 3 pm"));
  await say("am I free Friday afternoon?"); await wait(300); assert.match(await lastReply(), /Dentist from 3 pm to 4 pm/);
  await say("what's on my calendar tomorrow?"); await wait(300); assert.equal((await lastReply()).trim(), "Nothing is on your calendar tomorrow."); await shot(`${label}-chat`);
  await say("open my calendar"); await page.waitForSelector("#calendar[open]"); await wait(300); assert.ok((await events()).includes("Dentist"));
  // Linking: a wrong password first, then the right one.
  await page.click("#calendar [data-cal=links]"); await shot(`${label}-link`); await press("iCloud"); await page.fill("#calendar .cal-form input:not([type=password])", "kay@example.org"); await page.fill("#calendar .cal-form input[type=password]", "wrong"); await press("Link it"); await wait(200);
  assert.match(await page.textContent("#calendar .jobs-problem"), /not accepted/); await page.fill("#calendar .cal-form input[type=password]", "app-pass"); await press("Link it"); await wait(500); assert.match(await status(), /kay is linked: Home/); await page.click("#calendar .cal-panel .pulse-close"); await wait(300);
  if (label === "phone") await page.locator("#calendar .cal-day").nth(2).click(); await wait(300);
  assert.equal((await events()).filter(t => t === "Team standup").length, 5); assert.ok((await events()).includes("Concert")); assert.match(await page.textContent("#calendar .cal-allday"), /Grandma visits/); await shot(`${label}-week`);
  assert.deepEqual(await tooWide(page, "#calendar .cal-week, #calendar .cal-nav, #calendar .pulse-bar, #calendar .cal-days"), []);
  // Quick add goes to the linked calendar only after a yes.
  await page.fill("#calendar-quick", "Vet Thursday at 11 for 30 minutes"); await page.press("#calendar-quick", "Enter"); await wait(200); await page.locator("#calendar .cal-form select").last().selectOption({ label: "Home (kay)" }); await shot(`${label}-approve`); assert.equal(writes.length, 0); assert.deepEqual(await tooWide(page, "#calendar .cal-panel"), []);
  await press("Add it"); await wait(500); assert.equal(writes.length, 1); assert.match(writes[0].ics, /SUMMARY:Vet/); assert.equal(writes[0].etag, ""); assert.match(await status(), /Added: Vet, on Thursday from 11 am to 11:30 am/); assert.ok((await events()).includes("Vet"));
  // A repeating one is shown but not changed here.
  await page.locator("#calendar .cal-column[data-chosen=true] .cal-event", { hasText: "Team standup" }).click(); assert.match(await page.textContent("#calendar .cal-panel"), /repeats/); assert.equal(await page.locator("#calendar .cal-panel button", { hasText: "Remove" }).count(), 0); await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#calendar .cal-panel"), false); assert.ok(await page.isVisible("#calendar"));
  await page.click("#calendar [data-cal=close]");
  // From the chat: moving waits for the press, "Not now" leaves it.
  await say("move lunch with Sam on my calendar to Friday"); await page.waitForSelector("#calendar[open]"); await wait(300); assert.match(await lastReply(), /when you press Save the change/); await shot(`${label}-move`); await press("Not now"); await wait(200); assert.equal(writes.length, 1); assert.match(await lastReply(), /left your calendar as it was/); await page.click("#calendar [data-cal=close]");
  await say("cancel lunch with Sam from my calendar"); await page.waitForSelector("#calendar[open]"); await wait(300); await shot(`${label}-remove`); assert.equal(writes.length, 1); await press("Remove it"); await wait(500); assert.equal(writes.length, 2); assert.equal(writes[1].href, "/kay/home/lunch.ics"); assert.match(await lastReply(), /Removed: Lunch with Sam/); await page.click("#calendar [data-cal=close]");
  // A calendar that does not answer keeps what was read, and she says so.
  broken = true; await say("what's on my calendar this week?"); await wait(500); assert.match(await lastReply(), /Concert/); assert.match(await lastReply(), /could not read everything\. Home: The calendar could not be reached/); broken = false; await shot(`${label}-answer`);
  await say("open my calendar"); await page.waitForSelector("#calendar[open]"); await wait(300); await page.click("#calendar [data-cal=links]"); await press("Unlink"); await press("Yes, unlink"); await wait(400); assert.equal(linked, false); await page.click("#calendar .cal-panel .pulse-close"); assert.deepEqual((await events()).filter(t => t !== "Dentist"), []);
  await page.reload(); await wait(1200); assert.match(await page.evaluate(() => localStorage.getItem("athena.calendar.v1")), /Dentist/); assert.deepEqual(errors, []); console.log(`${label}: added, linked, approved, refused, removed, unlinked`);
}
await app.close(); console.log("Calendar: every check passed.");
