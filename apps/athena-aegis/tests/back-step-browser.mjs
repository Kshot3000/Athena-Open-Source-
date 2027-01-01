// BACK-STEP-1 browser proof: on a phone the back gesture leads one step up inside a tool, and
// out of it only from its first page. node tests/back-step-browser.mjs [folder for pictures]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/back-step", { answer: () => "Understood." });
const { page, shot, errors } = await app.open({ ...PHONE, reducedMotion: "reduce" });
const gesture = async () => { const did = await page.evaluate(async () => { const { goBack } = await import("./phone-back.mjs"); return goBack(document, { menu: () => false, home: () => false }); }); await page.waitForTimeout(250); return did; };
/** What stands on the page of a tool now, in a few words. */
const stands = id => page.evaluate(id => { const view = document.getElementById(id); return view.open && [view.dataset.page, view.dataset.panel, view.dataset.browse].map(value => value ?? "-").join() + "|" + [...view.querySelectorAll("h2,h3")].filter(node => node.getClientRects().length).map(node => node.textContent.trim()).join("|"); }, id);
const press = async (id, name) => { await page.locator(`#${id} button:visible`, { hasText: name }).first().click(); await page.waitForTimeout(350); };
// What to press on the way in, and how often the gesture then stays inside the tool.
const TOOLS = [
  { id: "lessons", steps: ["Mathematics", async () => { await page.locator("#lessons .lessons-courses button").first().click(); }, "Start the course"] },
  { id: "flash", steps: [async () => { await page.locator("#flash button:visible", { hasText: "Times tables" }).first().click(); }] },
  { id: "songbook", steps: ["Ode to Joy"] },
  { id: "habits", first: async () => { await page.fill("#habits input:visible", "Read"); await page.keyboard.press("Enter"); await page.waitForTimeout(400); }, steps: [async () => { await page.locator("#habits .hb-open").first().click(); }] },
  { id: "world", steps: [async () => { await page.click("#world [data-w=layers-tab]"); }] },
  { id: "body", steps: ["Browse"] },
  { id: "family", steps: ["See an example"] },
];
const only = process.env.TOOL?.split(",");
for (const { id, steps, first } of TOOLS) {
  if (only && !only.includes(id)) continue;
  await page.evaluate(id => document.getElementById(`nav-${id}`).click(), id); await page.waitForSelector(`#${id === "body" ? "body-view" : id}[open]`); await page.waitForTimeout(700); await first?.();
  const own = id === "body" ? "body-view" : id, been = [await stands(own)];
  for (const step of steps) { if (typeof step === "function") await step(); else await press(own, step); await page.waitForTimeout(500); been.push(await stands(own)); }
  assert.equal(new Set(been).size, steps.length + 1, `${id}: each press opened something, ${JSON.stringify(been)}`); await shot(`${id}-inside`);
  const back = []; for (const _ of steps) { await gesture(); back.push(await stands(own)); }
  // A first page may have more on it afterwards, such as the set that was begun.
  been.slice(0, -1).reverse().forEach((was, i) => assert.ok(String(back[i]).startsWith(was), `${id}: back to ${was}, not ${back[i]}`));
  await gesture(); assert.equal(await stands(own), false, `${id}: from its first page out of it`);
  console.log(`${id}: ${steps.length} in, ${steps.length} back, out`);
}
// What was asked for in the chat leads straight back to it, however deep it stands.
if (!only) {
  await page.fill("#prompt", "start the algebra course"); await page.keyboard.press("Enter"); await page.waitForSelector("#lessons[open]"); await page.waitForTimeout(500);
  assert.match(await stands("lessons"), /^lesson/); await gesture(); assert.equal(await stands("lessons"), false, "one step, and the chat is there");
}
assert.deepEqual(errors, []); await app.close(); console.log("Back step: every check passed.");
