// CHATS-BY-DAY-1, in a browser: the Chats window sorts kept chats under the
// day they were used last, with their time and newest words; its list scrolls
// under a head that stays; the list at the left fades where more lies beyond;
// and the greeting names the chat used last.
// node tests/chat-days-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";
import { CONVERSATION_STORAGE_KEY, encodeConversations } from "../ui/conversation-store.mjs";

const now = Date.now(), H = 3_600_000, D = 24 * H;
const names = ["Dinner plan for the week", "Fix the squeaky door", "Birthday gift for Mom", "Lighthouse story", "Tax papers checklist", "Trip to Chicago", "Why is the sky blue", "First paragraph of a letter", "Oil change reminder", "Lasagna recipe", "Spanish words for travel", "Budget for December", "Garden plan for spring", "Movie night ideas", "Letter to the landlord", "Workout for bad knees", "The Wi-Fi keeps dropping", "Names for the puppy", "Compare two laptops", "Bedtime story about a fox", "Packing list for camping", "How vaccines work", "Thank-you note", "Notes from Monday", "Car seat rules", "Paint colours for the hall"];
// Noon of a day back, so the test reads the same at any hour; the first three are of today, even a minute after midnight.
const noon = back => { const day = new Date(now - back * D); day.setHours(12, 0, 0, 0); return now - +day; };
const sinceMidnight = now - new Date(now).setHours(0, 0, 0, 0);
const ages = [sinceMidnight * .01, sinceMidnight * .02, sinceMidnight * .03, noon(1), noon(1) + H, noon(1) + 2 * H, noon(2), noon(3), noon(4), noon(5), noon(6), noon(8), noon(9), noon(12), noon(15), noon(20), noon(25), noon(33), noon(40), noon(48), noon(60), noon(75), noon(100), noon(150), noon(220), noon(400)];
const said = ["Here is a plan with **five dinners**, one pot each:\n\n1. Monday: lentil soup\n2. Tuesday: baked salmon", "A drop of oil on each hinge pin usually does it.", "Three ideas she would not buy herself: a framed photo of the garden, good secateurs, a day out by train.", "The lamp turned once more, and the keeper's daughter saw the boat at last.", "## What to gather\n\n- W-2 from each job\n- 1099 forms"];
const threads = names.map((title, i) => { const ts = new Date(now - ages[i]).toISOString(); return { id: `t${i}`, title, pinned: i === 9, messages: [{ role: "user", content: `${title}?`, ts }, { role: "assistant", content: said[i % said.length], ts }] }; });
const storage = { "athena.tour": "done", "athena.keepConversations": "on", [CONVERSATION_STORAGE_KEY]: encodeConversations(threads, now, []).json };

const app = await launch(process.argv[2] ?? "/tmp/chat-days", { answer: () => "Yes." });
const { page, errors, shot } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { storage });
await page.waitForTimeout(2500);

// The greeting names the chat used last. The one kept at the top is five days old.
assert.equal(await page.textContent("#athena-greeting-detail"), "Last time we were on “Dinner plan for the week”.");

// The list at the left: five names of 26, and its last row fades to say so.
const edge = () => page.evaluate(() => { const list = document.querySelector("#threads"), look = getComputedStyle(list); return [list.dataset.more ?? "", look.maskImage !== "none" || look.webkitMaskImage !== "none"]; });
assert.deepEqual(await edge(), ["below", true]);
await shot("list-at-the-left");
await page.mouse.move(120, 640); await page.mouse.wheel(0, 300); await page.waitForTimeout(400);
assert.deepEqual(await edge(), ["both", true]);
await page.mouse.wheel(0, 5000); await page.waitForTimeout(400);
assert.deepEqual(await edge(), ["above", true]);
await page.mouse.wheel(0, -5000); await page.waitForTimeout(400);

// The Chats window: every kept chat under the day it was used last, no row for the empty home screen.
await page.click(".oly-recent-head button"); await page.waitForSelector("#search-dialog[open]"); await page.waitForTimeout(500);
const rows = () => page.evaluate(() => [...document.querySelectorAll("#search-results > li")].map(row => row.classList.contains("chat-day") ? `# ${row.textContent}` : row.querySelector("strong")?.textContent ?? row.textContent));
const list = await rows();
assert.deepEqual(list.filter(row => row.startsWith("# ")), ["# Kept at the top", "# Today", "# Yesterday", "# Past 7 days", "# Past 30 days", "# Earlier"]);
assert.deepEqual(list.slice(0, 9), ["# Kept at the top", "Lasagna recipe", "# Today", "Dinner plan for the week", "Fix the squeaky door", "Birthday gift for Mom", "# Yesterday", "Lighthouse story", "Tax papers checklist"]);
assert.equal(list.filter(row => !row.startsWith("# ")).length, 26); assert.ok(!list.includes("New conversation"));
const first = await page.evaluate(() => { const row = document.querySelector("#search-results .search-result"), when = row.querySelector("time"); return { when: when.textContent, full: when.title, stamp: when.dateTime, words: row.querySelector(".chat-words").textContent, by: row.querySelector(".chat-words b").textContent }; });
assert.match(first.when, /day$/u, "a chat of five days ago says its weekday"); assert.ok(first.full.length > first.when.length); assert.ok(!Number.isNaN(Date.parse(first.stamp)));
assert.equal(first.by, "Athena"); assert.ok(!/[*#`]/u.test(first.words), first.words);
const today = await page.evaluate(() => [...document.querySelectorAll("#search-results .search-result")][1].querySelector("time").textContent);
assert.match(today, /^\d{1,2}:\d{2}/u, "a chat of today says its time");
// No line of a row is cut by the next one or runs out of the window.
assert.equal(await page.evaluate(() => [...document.querySelectorAll("#search-results .search-result")].every(row => row.scrollWidth <= row.clientWidth + 1 && [...row.children].every(part => parseFloat(getComputedStyle(part).fontSize) >= 12))), true);
await shot("chats-by-day");

// With a mouse the cross to delete takes the place of the time while its row is pointed at.
const cross = n => page.evaluate(n => { const row = document.querySelectorAll("#search-results > li:not(.chat-day)")[n]; return [getComputedStyle(row.querySelector(".thread-delete")).opacity, getComputedStyle(row.querySelector("time")).opacity]; }, n);
await page.mouse.move(700, 30); await page.waitForTimeout(300);
assert.deepEqual(await cross(1), ["0", "1"]);
await page.hover("#search-results > li:not(.chat-day) >> nth=1"); await page.waitForTimeout(400);
assert.deepEqual(await cross(1), ["1", "0"]); assert.deepEqual(await cross(2), ["0", "1"]);
await shot("chats-pointed-at");
// By keyboard too: the cross shows as soon as its row is reached.
await page.focus("#search-results > li:not(.chat-day) >> nth=2 >> .search-result"); await page.mouse.move(700, 30); await page.waitForTimeout(400);
assert.deepEqual(await cross(2), ["1", "0"]);

// The list scrolls; the head, the field and "Delete all chats" stay, and the day in view stays named.
await page.hover("#search-results"); await page.mouse.wheel(0, 760); await page.waitForTimeout(500);
const scrolled = await page.evaluate(() => {
  const window_ = document.querySelector("#search-dialog").getBoundingClientRect(), list = document.querySelector("#search-results"), box = list.getBoundingClientRect();
  const inside = id => { const r = document.querySelector(id).getBoundingClientRect(); return r.top >= window_.top && r.bottom <= window_.bottom && r.height > 0; };
  const top = [...list.querySelectorAll(".chat-day")].filter(day => Math.abs(day.getBoundingClientRect().top - box.top) < 2).map(day => day.textContent);
  return { window: document.querySelector("#search-dialog").scrollTop, list: list.scrollTop > 0, field: inside("#search-query"), all: inside("#delete-chats"), head: inside("#search-title"), top, more: list.dataset.more };
});
assert.deepEqual({ ...scrolled, top: scrolled.top.length }, { window: 0, list: true, field: true, all: true, head: true, top: scrolled.top.length, more: "both" });
assert.ok(scrolled.top.length >= 1 && /^Past/u.test(scrolled.top.at(-1)), `the day in view is named at the top: ${scrolled.top}`);
await shot("chats-scrolled");

// Looking for a word: no days, every place it was found, and the word lit.
await page.fill("#search-query", "plan"); await page.waitForTimeout(500);
const found = await page.evaluate(() => ({ days: document.querySelectorAll("#search-results .chat-day").length, lit: [...document.querySelectorAll("#search-results mark")].map(mark => mark.textContent.toLowerCase()), status: document.querySelector("#search-status").textContent, raw: /\*\*/u.test(document.querySelector("#search-results").textContent), top: document.querySelector("#search-results").scrollTop }));
assert.equal(found.days, 0); assert.ok(found.lit.length >= 8 && found.lit.every(word => word === "plan")); assert.match(found.status, /^\d+ matches$/u); assert.equal(found.raw, false, "no signs of formatting in what was found");
await shot("chats-looked-for");

// Deleting from here still works and can still be taken back.
await page.fill("#search-query", "landlord"); await page.waitForTimeout(400);
assert.equal(await page.locator("#search-results .thread-delete").count(), 1);
await page.click("#search-results .thread-delete"); assert.match(await page.textContent("#search-results"), /Chat deletedUndo/u);
await page.click("#search-results .thread-undo"); await page.waitForTimeout(300);
assert.equal(await page.locator("#search-results .search-result strong", { hasText: "Letter to the landlord" }).count() >= 1, true);

// A row opens its chat.
await page.fill("#search-query", ""); await page.waitForTimeout(300);
await page.click("#search-results .search-result >> nth=3"); await page.waitForTimeout(900);
assert.equal(await page.evaluate(() => document.querySelector("#search-dialog").open), false);
assert.match(await page.textContent("#messages"), /Birthday gift for Mom\?/u);
// The open chat is the gold one when the window is opened again.
await page.keyboard.press("Control+f"); await page.waitForSelector("#search-dialog[open]"); await page.waitForTimeout(400);
assert.equal(await page.evaluate(() => document.querySelector("#search-results .search-result[aria-current=true] strong")?.textContent), "Birthday gift for Mom");
assert.deepEqual(errors ?? [], []);
await page.context().close();

// In German the days are German, and a chat's own name stays as its owner wrote it.
const german = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce", locale: "de-DE" }, { storage });
await german.page.waitForTimeout(2500); await german.page.click(".oly-recent-head button"); await german.page.waitForSelector("#search-dialog[open]"); await german.page.waitForTimeout(700);
const inGerman = await german.page.evaluate(() => ({ days: [...document.querySelectorAll("#search-results .chat-day")].map(day => day.textContent), name: document.querySelector("#search-results .search-result strong").textContent, when: document.querySelector("#search-results .search-result time").textContent }));
assert.deepEqual(inGerman.days, ["Oben gehalten", "Heute", "Gestern", "Letzte 7 Tage", "Letzte 30 Tage", "Früher"]);
assert.equal(inGerman.name, "Lasagna recipe"); assert.match(inGerman.when, /tag$|^Mittwoch$/u, inGerman.when);
// WAY-OUT-1: with its label translated, the cross of every small window is still round, and in this one it stands at the right with "Neuer Chat" beside the title.
const crosses = await german.page.evaluate(() => [...document.querySelectorAll(":is(.about-dialog,.update-dialog,.diagnostics-dialog,.tool-library-dialog)>:is(.dialog-head,header)>button:last-child")].map(cross => { const look = getComputedStyle(cross); return `${cross.getAttribute("aria-label").startsWith("Close") ? "not translated" : look.borderRadius} ${look.width}`; }));
assert.ok(crosses.length >= 20 && crosses.every(look => look === "50% 44px"), crosses.join(", "));
const head = await german.page.evaluate(() => { const box = id => document.querySelector(id).getBoundingClientRect(), field = box("#search-query"); return { cross: Math.round(field.right - box("#search-close").right), beside: box("#session-new").left - box("#search-title").right < 24 }; });
assert.deepEqual(head, { cross: 0, beside: true });
await german.shot("chats-german");
assert.deepEqual(german.errors ?? [], []);
await german.page.context().close();

// On a phone nothing can be pointed at: the cross always stands beside its row, and never over the time.
const phone = await app.open(PHONE, { storage });
await phone.page.waitForTimeout(2000); await phone.page.evaluate(() => document.querySelector(".oly-recent-head button").click()); await phone.page.waitForSelector("#search-dialog[open]"); await phone.page.waitForTimeout(600);
const onPhone = await phone.page.evaluate(() => { const row = document.querySelectorAll("#search-results > li:not(.chat-day)")[1], cross = row.querySelector(".thread-delete").getBoundingClientRect(), when = row.querySelector("time").getBoundingClientRect(), window_ = document.querySelector("#search-dialog").getBoundingClientRect(); return { seen: getComputedStyle(row.querySelector(".thread-delete")).opacity, apart: cross.left >= when.right - 1, inside: cross.right <= window_.right + 1, wide: document.documentElement.scrollWidth <= innerWidth + 1 }; });
assert.deepEqual(onPhone, { seen: "1", apart: true, inside: true, wide: true });
await phone.shot("chats-phone");
// CHAT-NAMES-1: a name has the whole line there, and the word that was looked for is never cut off.
const cut = () => phone.page.evaluate(() => [...document.querySelectorAll("#search-results .search-result strong")].slice(0, 12).filter(name => name.scrollWidth > name.clientWidth + 1 || name.scrollHeight > name.clientHeight + 2).map(name => name.textContent));
assert.deepEqual(await cut(), []); assert.equal(await phone.page.isVisible("#delete-chats"), true);
await phone.page.fill("#search-query", "night"); await phone.page.waitForTimeout(500);
assert.deepEqual(await cut(), []); assert.equal(await phone.page.isVisible("#delete-chats"), false, "beside the matches it would seem to delete those");
assert.equal(await phone.page.evaluate(() => [...document.querySelectorAll("#search-results mark")].every(word => { const cell = word.closest("strong, .chat-words").getBoundingClientRect(), at = word.getBoundingClientRect(); return at.right <= cell.right + 1 && at.bottom <= cell.bottom + 2; })), true);
await phone.shot("chats-phone-looked-for");
await phone.page.fill("#search-query", "zzz"); await phone.page.waitForTimeout(400); assert.equal(await phone.page.textContent("#search-status"), "No chat has these words.");
assert.deepEqual(phone.errors ?? [], []);
await phone.page.context().close();
await app.close();

// With the scroll bar a PC draws (10px, taken from the list) the times still end where the field ends.
const pc = await launch(process.argv[2] ?? "/tmp/chat-days", { answer: () => "Yes.", bars: true });
const barred = await pc.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { storage });
await barred.page.waitForTimeout(2500); await barred.page.click(".oly-recent-head button"); await barred.page.waitForSelector("#search-dialog[open]"); await barred.page.waitForTimeout(500);
const edges = await barred.page.evaluate(() => { const box = at => document.querySelector(at).getBoundingClientRect(), list = document.querySelector("#search-results"); return { bar: list.offsetWidth - list.clientWidth, when: Math.round(box("#search-results time").right - box("#search-query").right), name: Math.round(box("#search-results strong").left - box("#search-query").left), inside: box("#search-results").right <= box("#search-dialog").right }; });
assert.deepEqual(edges, { bar: 10, when: 0, name: 0, inside: true });
await barred.shot("chats-with-a-scroll-bar");
assert.deepEqual(barred.errors ?? [], []);
await pc.close();
console.log("chat-days: ok");
