// MENU-FITS-1, in a browser: at every window height down to the smallest the
// app allows, Find, Settings and "Built by" are on the screen and the menu
// column needs no scrolling; the list of recent chats comes back when the
// window is made taller; and in a narrow window her words under the orb stay
// between the lower stars.
// node tests/menu-fits-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";
import { CONVERSATION_STORAGE_KEY, encodeConversations } from "../ui/conversation-store.mjs";

const now = Date.now();
const threads = ["Dinner plan for the week", "Fix the squeaky door", "Birthday gift for Mom", "Lighthouse story", "Tax papers checklist", "Trip to Chicago", "Why is the sky blue", "Oil change reminder", "Lasagna recipe"].map((title, i) => { const ts = new Date(now - i * 50_000_000).toISOString(); return { id: `t${i}`, title, messages: [{ role: "user", content: `${title}?`, ts }, { role: "assistant", content: "Here is a start.", ts }] }; });
const storage = { "athena.tour": "done", "athena.keepConversations": "on", [CONVERSATION_STORAGE_KEY]: encodeConversations(threads, now, []).json };

// With the scroll bars a PC draws.
const app = await launch(process.argv[2] ?? "/tmp/menu-fits", { bars: true });
const { page, errors, shot } = await app.open({ viewport: { width: 1366, height: 889 }, reducedMotion: "reduce" }, { storage });
await page.waitForTimeout(2500);
const menu = () => page.evaluate(() => {
  const column = document.querySelector("#workspace-menu"), seen = at => { const part = document.querySelector(at), box = part.getBoundingClientRect(); return part.checkVisibility() && box.height > 0 && box.top >= 0 && box.bottom <= innerHeight; };
  const tabs = [...column.querySelectorAll(".oly-tab")].filter(tab => tab.checkVisibility());
  return { room: column.dataset.room ?? "", fits: column.scrollHeight <= column.clientHeight + 1, find: seen("#oly-find"), settings: seen('.oly-tab[data-group="settings"]'), made: seen("#workspace-menu .oly-made"), tabs: tabs.length, apart: tabs.every((tab, at) => !at || tab.getBoundingClientRect().top >= tabs[at - 1].getBoundingClientRect().bottom - .5), list: Math.round(document.querySelector("#threads").clientHeight), head: document.querySelector(".oly-recent-head").checkVisibility(), low: Math.round(Math.min(...tabs.map(tab => tab.getBoundingClientRect().height))) };
});
const steps = [], lists = {};
for (const height of [889, 800, 768, 740, 720, 700, 688, 650, 610, 580, 550]) {
  await page.setViewportSize({ width: 1366, height }); await page.waitForTimeout(350);
  const now = await menu(); steps.push(`${height}:${now.room || "all"}`); lists[height] = now.list;
  assert.deepEqual({ fits: now.fits, find: now.find, settings: now.settings, made: now.made, tabs: now.tabs, apart: now.apart }, { fits: true, find: true, settings: true, made: true, tabs: 11, apart: true }, `${height} lines high: ${JSON.stringify(now)}`);
  // A list is whole rows or it is not there: never a sliver nobody can read.
  assert.ok(now.list === 0 || now.list >= 36, `${height}: a list of ${now.list}px`);
  assert.equal(now.head, now.room !== "lowest", `${height}: the heading with its magnifier stays as long as it can`);
  assert.ok(now.low >= 32, `${height}: rows of ${now.low}px`);
  if (height === 768 || height === 688 || height === 610) await shot(`menu-${height}`);
}
console.log(JSON.stringify(lists), steps.join(" "));
assert.equal(steps[0], "889:all"); assert.ok(steps.includes("610:close"), "the smallest window still shows recent chats"); assert.equal(steps.at(-1), "550:lowest");
// FOUR-CHATS-1: on a common laptop three recent chats are in sight, and four where the menu has its full rows.
assert.ok(lists[688] >= 110, `688 lines: a list of ${lists[688]}px`); assert.ok(lists[889] >= 160, `889 lines: a list of ${lists[889]}px`);
assert.ok(steps.includes("688:close"), "a maximised window on a laptop with 768 lines still shows recent chats");
// Every step is used on the way down, in order.
assert.deepEqual([...new Set(steps.map(step => step.split(":")[1]))], ["all", "close", "low", "lowest"]);

// Taller again: the list is back, rows have their full height.
await page.setViewportSize({ width: 1366, height: 889 }); await page.waitForTimeout(400);
const back = await menu();
assert.equal(back.room, ""); assert.ok(back.list > 150, `list ${back.list}`); assert.ok(back.low >= 40);
// The magnifier still opens every chat when the list itself is gone.
await page.setViewportSize({ width: 1366, height: 580 }); await page.waitForTimeout(400);
assert.equal((await menu()).list, 0);
await page.click(".oly-recent-head button"); await page.waitForSelector("#search-dialog[open]");
assert.equal(await page.locator("#search-results .search-result").count(), 9);
assert.equal(await page.evaluate(() => { const box = document.querySelector("#search-dialog").getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; }), true, "the Chats window fits a low window");
await page.click("#search-close");

// The smallest window: her words under the orb stay between the two lower stars.
await page.setViewportSize({ width: 850, height: 610 }); await page.waitForTimeout(900);
const words = await page.evaluate(() => {
  const stars = [...document.querySelectorAll("#oly-stage .oly-orb")].filter(star => star.checkVisibility()).map(star => { const box = star.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; }).sort((a, b) => b.y - a.y).slice(0, 2).sort((a, b) => a.x - b.x);
  const said = [...document.querySelectorAll("#athena-greeting-detail, #athena-brief-lines")].filter(line => line.checkVisibility()).map(line => { const range = document.createRange(); range.selectNodeContents(line); return range.getBoundingClientRect(); }).filter(box => box.width);
  return { stars: stars.length, left: Math.round(Math.min(...said.map(box => box.left)) - stars[0].x), right: Math.round(stars[1].x - Math.max(...said.map(box => box.right))) };
});
assert.equal(words.stars, 2); assert.ok(words.left >= 24 && words.right >= 24, `her words and the stars: ${JSON.stringify(words)}`);
await shot("smallest-home");
assert.deepEqual(errors ?? [], []);
await page.context().close();

// A phone's menu is a drawer as tall as the screen: nothing is given up there, and its rows keep the height a finger needs.
const phone = await app.open(PHONE, { storage });
await phone.page.waitForTimeout(1800);
const drawer = await phone.page.evaluate(() => ({ room: document.querySelector("#workspace-menu").dataset.room ?? "", rows: Math.min(...[...document.querySelectorAll("#workspace-menu .oly-tab")].map(tab => parseFloat(getComputedStyle(tab).minHeight))) }));
assert.deepEqual(drawer, { room: "", rows: 42.4 });
assert.deepEqual(phone.errors ?? [], []);
await phone.page.context().close();
await app.close();
console.log("menu-fits: ok");
