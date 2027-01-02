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
/** Names and times that are partly inside their entry and partly cut off by its edge, or under another entry. */
const cutWords = page => page.evaluate(() => [...document.querySelectorAll("#calendar .cal-column .cal-event")].filter(node => node.checkVisibility()).flatMap(node => {
  const box = node.getBoundingClientRect(), end = box.bottom - (parseFloat(node.style.getPropertyValue("--under")) || 0);
  return [...node.children].filter(part => !part.classList.contains("sr-only") && part.checkVisibility()).filter(part => { const r = part.getBoundingClientRect(); return r.left < box.right && (r.bottom > end + .5 || r.top < box.top); }).map(part => part.textContent);
}));
const app = await launch(process.argv[2] ?? "/tmp/calendar", { native, answer: () => "Understood." });
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  reset(); const { page, errors, shot, say, lastReply } = await app.open(options, { init: clock, storage: { "athena.world.sources.v6": "{}" } });
  const wait = ms => page.waitForTimeout(ms), press = text => page.locator("#calendar .cal-panel button", { hasText: text }).first().click(), events = () => page.$$eval("#calendar .cal-column .cal-event strong", nodes => nodes.map(n => n.textContent)), status = () => page.textContent("#calendar [data-cal=status]");
  // Her own calendar, from the chat, with no account.
  await say("add dentist Friday at 3pm to my calendar"); await wait(500); assert.match(await lastReply(), /It is on your calendar: Dentist, on Friday from 3 pm to 4 pm\./); await wait(400); assert.ok(sent.some(n => n.event && n.text === "Dentist at 3 pm"));
  await say("am I free Friday afternoon?"); await page.waitForFunction(() => /Dentist from 3 pm to 4 pm/.test([...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent));
  await say("what's on my calendar tomorrow?"); await page.waitForFunction(() => /^Nothing is on your calendar tomorrow\.$/.test([...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent.trim())); await shot(`${label}-chat`);
  await say("open my calendar"); await page.waitForSelector("#calendar[open]"); await wait(300); assert.ok((await events()).includes("Dentist"));
  // Linking: a wrong password first, then the right one.
  await page.click("#calendar [data-cal=links]"); await shot(`${label}-link`); await press("iCloud"); await page.fill("#calendar .cal-form input:not([type=password])", "kay@example.org"); await page.fill("#calendar .cal-form input[type=password]", "wrong"); await press("Link it"); await wait(200);
  assert.match(await page.textContent("#calendar .jobs-problem"), /not accepted/); await page.fill("#calendar .cal-form input[type=password]", "app-pass"); await press("Link it"); await wait(500); assert.match(await status(), /kay is linked: Home/); await page.click("#calendar .cal-panel .pulse-close"); await wait(300);
  if (label === "phone") await page.locator("#calendar .cal-day").nth(2).click(); await wait(300);
  assert.equal((await events()).filter(t => t === "Team standup").length, 5); assert.ok((await events()).includes("Concert")); assert.match(await page.textContent("#calendar .cal-allday"), /Grandma visits/); await shot(`${label}-week`);
  // A phone shows one day, and above it only what fills that day. Thursday's guest does not stand over Wednesday.
  if (label === "phone") { const whole = () => page.$$eval("#calendar .cal-allday .cal-event", nodes => nodes.filter(node => node.checkVisibility()).map(node => node.querySelector("strong").textContent)), day = page.locator("#calendar .cal-day"); assert.deepEqual(await whole(), []); await day.nth(3).click(); assert.deepEqual(await whole(), ["Grandma visits"]); await day.nth(2).click(); await wait(200); }
  // No picture lies under the words of its entry.
  assert.deepEqual(await page.$$eval("#calendar .cal-column .cal-event:is([data-thing=middle],[data-thing=large])", nodes => nodes.filter(node => node.checkVisibility()).filter(node => { const box = node.getBoundingClientRect(), range = document.createRange(), picture = getComputedStyle(node, "::after"), left = box.right - parseFloat(picture.width) - 4, top = box.bottom - (parseFloat(node.style.getPropertyValue("--under")) || 0) - parseFloat(picture.height); return [...node.querySelectorAll("strong,span:not(.sr-only)")].some(part => { range.selectNodeContents(part); const at = part.getBoundingClientRect(); return at.left < box.right && [...range.getClientRects()].some(r => Math.min(r.right, at.right) > left + 1 && Math.min(r.bottom, at.bottom) > top + 4); }); }).map(node => node.textContent)), []);
  // CAL-LOOK-1: an entry wears its calendar's color, what is over is dimmed, and a stay of three days is one bar.
  const edge = name => page.evaluate(name => getComputedStyle([...document.querySelectorAll("#calendar .cal-event")].find(node => node.textContent.includes(name) && !node.dataset.over)).borderLeftColor, name);
  assert.equal(await edge("Dentist"), "rgb(98, 229, 255)", "her own calendar"); assert.equal(await edge("Concert"), "rgb(255, 159, 90)", "the linked one");
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#calendar .cal-event[data-over]")).boxShadow), "none");
  assert.equal(await page.locator("#calendar .cal-allday .cal-event", { hasText: "Grandma visits" }).count(), 1);
  const stay = await page.evaluate(() => { const at = node => { const r = node.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; }; return { bar: at(document.querySelector("#calendar .cal-allday .cal-event")), days: [...document.querySelectorAll("#calendar .cal-day")].map(at) }; });
  if (label === "desktop") { assert.ok(Math.abs(stay.bar[0] - stay.days[3][0]) <= 5 && Math.abs(stay.bar[1] - stay.days[5][1]) <= 5, `from Thursday to Saturday: ${JSON.stringify(stay)}`); assert.equal(await page.textContent("#calendar [data-cal=range]"), "December 21 to 27"); }
  else {
    // A phone shows one day: its name, its first entry in sight, the all-day bar on its own days only, and a word when it is empty.
    const day = n => page.locator("#calendar .cal-day").nth(n), range = () => page.textContent("#calendar [data-cal=range]"), inSight = name => page.evaluate(name => { const grid = document.querySelector("#calendar .cal-grid").getBoundingClientRect(), box = [...document.querySelectorAll("#calendar .cal-column[data-chosen=true] .cal-event")].find(node => node.textContent.includes(name)).getBoundingClientRect(); return box.top >= grid.top && box.bottom <= grid.bottom; }, name);
    assert.equal(await range(), "December 23"); assert.ok(await inSight("Team standup"), "the day opens at its first entry"); assert.equal(await page.isVisible("#calendar .cal-allday"), false);
    assert.equal(await page.evaluate(() => document.activeElement.classList.contains("cal-day")), true, "the pressed day keeps the focus");
    await day(4).click(); await wait(200); assert.equal(await range(), "December 25"); assert.equal(await page.isVisible("#calendar .cal-allday .cal-event"), true); await shot("phone-friday");
    await day(6).click(); await wait(200); assert.match(await page.textContent("#calendar [data-cal=free]"), /^Nothing is planned on this day\.Next/); assert.ok(await page.isVisible("#calendar [data-cal=free]")); await shot("phone-empty"); await day(1).click(); await wait(200); await shot("phone-today"); await day(2).click(); await wait(200);
  }
  assert.deepEqual(await cutWords(page), [], "whole lines of words only");
  assert.deepEqual(await tooWide(page, "#calendar .cal-week, #calendar .cal-nav, #calendar .pulse-bar, #calendar .cal-days"), []);
  if (label === "desktop") {
    // CAL-SHARED-1: lunch and a call share the hour after noon and stand side by side. The call is short and narrow, so its name is cut.
    // Under the mouse, or the keyboard's focus, the whole name and the time stand beside it in the same column, and go again.
    const entry = name => page.locator("#calendar .cal-column .cal-event", { hasText: name }).first(), tip = page.locator("#calendar .cal-tip");
    assert.equal(await entry("Call the bank").getAttribute("data-lanes"), "2"); assert.equal(await entry("Lunch with Sam").getAttribute("data-lanes"), "2"); assert.equal(await entry("Concert").getAttribute("data-lanes"), null);
    assert.equal(await tip.count(), 0); await entry("Call the bank").hover(); await tip.waitFor();
    assert.match(await tip.innerText(), /^Call the bank\n12:30 to 1 pm$/, await tip.innerText());
    const boxes = await page.evaluate(() => { const box = node => { const r = node.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }, tip = document.querySelector("#calendar .cal-tip"), own = [...document.querySelectorAll("#calendar .cal-column .cal-event")].find(node => /Call the bank/.test(node.textContent));
      return { tip: box(tip), own: box(own), column: box(tip.parentElement), grid: box(document.querySelector("#calendar .cal-grid")), small: parseFloat(getComputedStyle(tip).fontSize) }; });
    assert.ok(boxes.tip[0] >= boxes.column[0] && boxes.tip[2] <= boxes.column[2], `the words stay in the day's column: ${JSON.stringify(boxes)}`);
    assert.ok(boxes.tip[3] <= boxes.own[1] || boxes.tip[1] >= boxes.own[3], "and do not lie on the entry itself"); assert.ok(boxes.tip[1] >= boxes.grid[1] && boxes.tip[3] <= boxes.grid[3], "nor outside what is seen"); assert.ok(boxes.small >= 12);
    await shot("desktop-shared-hour");
    // CAL-WHOLE-1: the call lies on lunch, whose name stays in sight above it, and no entry cuts a line of words through.
    const over = await page.evaluate(() => { const named = name => [...document.querySelectorAll("#calendar .cal-column .cal-event")].find(node => node.textContent.includes(name)).getBoundingClientRect(), lunch = named("Lunch"), call = named("Call the bank"); return { inward: call.left - lunch.left, words: call.top - lunch.top, wide: call.width / lunch.width }; });
    assert.ok(over.inward > 10 && over.words >= 28 && over.wide > .75, JSON.stringify(over));
    await entry("Concert").hover(); await wait(100); assert.equal(await tip.count(), 0, "an entry that shows its whole name needs no second one");
    await page.mouse.move(5, 5); await wait(100); assert.equal(await tip.count(), 0);
    // CAL-NAME-1: a long entry keeps its name in sight while the day is scrolled, and what is hidden is told beside the hours, never on an entry.
    const kept = await page.evaluate(async () => {
      const grid = document.querySelector("#calendar .cal-grid"), was = grid.scrollTop, node = [...document.querySelectorAll("#calendar .cal-column .cal-event")].find(node => node.textContent.includes("Concert")), at = node.offsetTop;
      grid.style.maxHeight = "150px"; grid.scrollTop = at + 60; await new Promise(done => setTimeout(done, 250)); const hidden = grid.getBoundingClientRect().top - node.getBoundingClientRect().top, name = node.querySelector("strong").getBoundingClientRect(), time = node.querySelector("strong ~ span").getBoundingClientRect(), more = document.querySelector("#calendar [data-cal=above]").getBoundingClientRect(), columns = document.querySelector("#calendar .cal-columns").getBoundingClientRect();
      const out = { hidden, name: name.top - grid.getBoundingClientRect().top, time: time.top - name.bottom, more: more.right - columns.left }; globalThis.wasTop = was; return out; });
    await shot("desktop-scrolled");
    assert.ok(kept.hidden > 20 && kept.name >= 0 && kept.time >= -1, JSON.stringify(kept)); assert.ok(kept.more <= 0, JSON.stringify(kept));
    await page.evaluate(() => { document.querySelector("#calendar .cal-grid").style.maxHeight = ""; document.querySelector("#calendar .cal-grid").scrollTop = globalThis.wasTop; });
    await entry("Lunch with Sam").focus(); await page.keyboard.press("Tab"); await wait(100); assert.match(await tip.innerText(), /^Call the bank\n/, "the same from the keyboard");
    await page.keyboard.press("Shift+Tab"); await page.evaluate(() => document.activeElement.blur()); await wait(100); assert.equal(await tip.count(), 0);
  }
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
