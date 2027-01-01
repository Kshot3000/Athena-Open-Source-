// WATCH-LOOK-1 browser proof: what a watched page looks like, for every kind of
// waiting, on a PC, a phone, a very small phone and in German.
// Usage: NODE_PATH=$(npm root -g) node tests/watch-look-browser.mjs [folder]
// ONLY=pc,wide,phone,small,german picks some; BEFORE=1 only takes the pictures.
import assert from "node:assert/strict";
import { openAbility } from "./open-ability.mjs";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const HOUR = 3_600_000, ago = hours => new Date(Date.now() - hours * HOUR).toISOString();
const watch = (id, name, address, more) => ({ id, address, name, kind: "any", every: "six", created: ago(240), looked: ago(2), state: "on", reason: "", failed: 0, lines: ["One", "Two", "Three"], words: "", place: "", nth: 0, twins: 0, price: 0, said: "", below: 0, stock: null, had: false, unread: false, events: [], ...more });
const event = (hours, more) => ({ at: ago(hours), was: "", is: "", added: [], removed: [], ...more });
// As 0.1.7 kept them: the first has no line of prices of its own yet.
const kettle = watch("kettle", "Halden kettle, 1.7 liters", "https://shop.example/kettle", { kind: "price", place: "offer", price: 69, said: "$69.00", below: 60, events: [event(50, { was: "$79.00", is: "$69.00" }), event(150, { was: "$89.00", is: "$79.00" })] });
const WATCHES = [
  { ...kettle, path: [[240, 89, "$89.00"], [200, 94.5, "$94.50"], [150, 79, "$79.00"], [96, 84, "$84.00"], [50, 69, "$69.00"]].map(([hours, value, said]) => ({ at: ago(hours), value, said })) },
  watch("bike", "City bike, 28 inch", "https://bikes.example/city", { kind: "stock", stock: false, every: "hour", looked: ago(.3) }),
  watch("jobs", "Open positions at the Lighthouse Museum", "https://museum.example/jobs", { kind: "says", words: "Applications open", every: "day", looked: ago(20) }),
  watch("pool", "Opening hours of the public pool", "https://town.example/pool", { lines: Array.from({ length: 42 }, (_, i) => `Line ${i}`), events: [event(30, { added: ["Saturday 9 AM to 8 PM", "The water slide is open again."], removed: ["Saturday 10 AM to 6 PM"] }), event(120, { added: ["Closed on January 1."] })] }),
  watch("old", "Garden chairs, set of four", "https://chairs.example/four", { kind: "price", place: "offer", price: 120, said: "$120.00", state: "paused", failed: 5, reason: "The site answered HTTP 404" }),
  watch("new", "A lamp", "https://lamp.example/lamp", { kind: "price", place: "offer", price: 45, said: "$45.00", created: ago(.01), looked: ago(.01) }),
  { ...kettle, id: "legacy", name: "Kettle from an older Athena", price: 65, said: "$65.00", below: 0, events: [event(50, { was: "$79.00", is: "$65.00" }), event(150, { was: "$89.00", is: "$79.00" })] },
];
/** Nothing leaves the card, nothing is too small to touch, and the words say what is so. */
async function check(page, size, id) {
  const seen = await page.evaluate(() => {
    const at = selector => document.querySelector(`#watch ${selector}`), all = selector => [...document.querySelectorAll(`#watch ${selector}`)], stage = at(".watch-stage").getBoundingClientRect();
    return { now: at(".watch-now strong").textContent.replace(/\u00a0/g, " "), line: at(".watch-now p")?.textContent ?? "", eye: at(".watch-eye p").innerText, state: at(".watch-eye").dataset.state, dots: all(".watch-dot").length, prices: all(".watch-said").map(node => node.textContent), wanted: at(".watch-wanted")?.textContent ?? "", why: at(".watch-why")?.innerText ?? "", main: at(".watch-actions .jobs-main").textContent,
      outside: all(".watch-stage :is(strong,p,span,dd,dt)").filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.left < stage.left || box.right > stage.right + .5 || box.bottom > stage.bottom + .5 || box.top < stage.top); }).map(node => node.textContent), low: all(".watch-actions button").filter(node => node.getBoundingClientRect().height < 43.5).length, text: at(".watch-stage").innerText };
  });
  assert.deepEqual([seen.outside, seen.low], [[], 0], `${size} ${id}`); assert.deepEqual(await tooWide(page, "#watch .jobs-body, #watch .watch-stage, #watch .watch-stage :is(p,strong,dd)"), [], `${size} ${id}`);
  if (size === "german") { assert.doesNotMatch(seen.text, /\b(?:She|Next|Last|Now|Not|Nothing|Still|less|price|first|hours?|Pause[d]|Look)\b/, id); return; }
  const want = { kettle: ["$69.00", "Still $9 above your price", 6, ["$94.50", "$69.00"], "$60"], bike: ["Not in stock", "", 0, [], ""], jobs: ["Not on the page yet", "", 0, [], ""], pool: [, "She compares 42 lines of it, word by word.", 0, [], ""], old: ["$120.00", "", , , ""], new: ["$45.00", "", 0, [], ""], legacy: ["$65.00", "$24 less than at first", 4, ["$89.00", "$65.00"], ""] }[id];
  for (const [i, got] of [seen.now, seen.line, seen.dots, seen.prices, seen.wanted].entries()) if (want[i] !== undefined && want[i] !== "") assert.deepEqual(got, want[i], `${size} ${id}`);
  if (id === "old") { assert.equal(seen.state, "paused"); assert.match(seen.why, /She stopped.*404/s); assert.equal(seen.main, "Go on watching"); assert.equal(seen.line, ""); } else { assert.match(seen.eye, /Next look\s+in \d+ (?:hours|minutes)/); assert.equal(seen.main, "Open the page"); }
}
const native = command => { if (command === "tool_read_page") return { title: "Halden kettle, 1.7 liters", url: "https://shop.example/kettle", withheld: 0, links: [], offer: { price: 58, currency: "USD", in_stock: true }, text: "Halden kettle, 1.7 liters" }; if (command === "watch_notice") return true; throw new Error("Not in this stand-in"); };
const app = await launch(process.argv[2] ?? "/tmp/watch-look", { native }), only = process.env.ONLY?.split(",");
const SIZES = [["pc", { viewport: { width: 1396, height: 889 } }], ["wide", { viewport: { width: 2560, height: 1369 } }], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", { ...PHONE, locale: "de-DE" }]].filter(([size]) => !only || only.includes(size));
try {
  await Promise.all(SIZES.map(async ([size, options]) => {
    const { page, errors, shot, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.watches.v1": JSON.stringify({ v: 1, watches: WATCHES }), ...(size === "german" && { "athena.language.v1": "de" }) } });
    await openAbility(page, "nav-watch"); await page.waitForSelector("#watch[open]"); await page.waitForTimeout(500); if (options.isMobile) await shot(`${size}-list`);
    for (const [i, { id }] of WATCHES.entries()) {
      await page.locator("#watch .jobs-pick").nth(i).click(); await page.waitForTimeout(250); await shot(`${size}-${id}`);
      if (!process.env.BEFORE) await check(page, size, id);
      if (options.isMobile) await page.click("#watch [data-watch=back]");
    }
    if (!process.env.BEFORE && size === "pc") {
      // A look with the page in front of her: the line goes on, and the ring begins again.
      await page.locator("#watch .jobs-pick").first().click(); await page.getByRole("button", { name: "Look now", exact: true }).click(); await page.waitForFunction(() => /\$58\.00/.test(document.querySelector("#watch .watch-now strong").textContent));
      assert.deepEqual(await page.evaluate(() => [document.querySelector("#watch .watch-now p").textContent, document.querySelector("#watch .watch-now").dataset.good, document.querySelectorAll("#watch .watch-dot").length, document.querySelector("#watch .watch-eye strong").textContent, document.querySelector("#watch .watch-drop em").textContent]), ["Your price is reached", "true", 7, "in 6 hours", "−$11"]); await shot("pc-reached");
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("athena.watches.v1")).watches[0].path.map(step => step.said)), ["$89.00", "$94.50", "$79.00", "$84.00", "$69.00", "$58.00"]);
    }
    assert.deepEqual(errors, []); await context.close(); console.log(`${size}: ok`);
  }));
} finally { await app.close(); }
