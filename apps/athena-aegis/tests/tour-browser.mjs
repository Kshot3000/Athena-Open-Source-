// TOUR-1 browser proof: "Show me around" walks through the real app, by pointer,
// by keyboard and by her voice, and always leaves the owner somewhere sensible.
// Usage: node tests/tour-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";
import { openPage } from "./open-ability.mjs";

const app = await launch(process.argv[2] ?? "/tmp/tour", { answer: async prompt => `About ${prompt}` });
const on = page => page.evaluate(() => document.querySelector("#tour").matches(":popover-open"));
const stop = page => page.getAttribute("#tour", "data-stop");
const settled = page => page.waitForTimeout(1100);
const lit = page => page.evaluate(() => {
  const box = node => { const { x, y, width, height } = document.querySelector(node).getBoundingClientRect(); return { x, y, right: x + width, bottom: y + height }; };
  return { light: box("[data-tour=light]"), card: box("[data-tour=card]"), width: innerWidth, height: innerHeight, focus: document.activeElement.dataset.tour ?? document.activeElement.id };
});
/** Through the whole tour with Next. Answers the stops it made. */
async function walk(page, shot, name) {
  const made = [];
  for (let i = 0; i < 12 && await on(page); i++) {
    await settled(page);
    const id = await stop(page), { light, card, width, height, focus } = await lit(page);
    // ORB-SHOWS-1: the three moods are shown one after the other, and only at the first stop.
    if (id === "home") for (const mood of ["Listening", "Thinking", "Speaking"]) await page.waitForFunction(mood => document.querySelector(".tour-moods [data-on=true]")?.textContent === mood, mood);
    else assert.equal(await page.evaluate(() => document.querySelector(".tour-moods").hidden), true, `${name} ${id}`);
    made.push(id); await shot(`${name}-${i}-${id}`);
    assert.ok(card.x >= 0 && card.y >= 0 && card.right <= width && card.bottom <= height, `${name} ${id}: her words are on the screen`);
    assert.ok(light.right > light.x + 40 && light.bottom > light.y + 40, `${name} ${id}: something is lit`);
    assert.equal(focus, "next", `${name} ${id}: Enter goes on`);
    await page.keyboard.press("Enter");
  }
  return made;
}
try {
  // The very first day offers it, and it needs no brain and no account.
  const { page, errors, shot, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" });
  await page.waitForTimeout(800); assert.equal(await page.textContent("#oly-try"), "Show me around");
  await page.click("#oly-try"); await page.waitForSelector("#tour:popover-open");
  assert.deepEqual(await walk(page, shot, "pc"), ["home", "ask", "stars", "explore", "view", "day", "yours", "end"]);
  assert.equal(await page.getAttribute("#olympus", "data-view"), "home"); assert.equal(await page.evaluate(() => document.activeElement.id), "prompt");
  assert.equal(await page.locator("dialog[open]").count(), 0, "no view is left open"); assert.notEqual(await page.textContent("#oly-try"), "Show me around");

  // From Explore, with the arrow keys; Escape ends it and closes nothing else first.
  await openPage(page, "explore"); await page.click("#tour-start"); await page.waitForSelector("#tour:popover-open"); assert.equal(await stop(page), "home");
  for (const next of ["ask", "stars", "explore", "view"]) { await page.keyboard.press("ArrowRight"); assert.equal(await stop(page), next); }
  assert.equal(await page.isVisible("#solar"), true); await page.keyboard.press("ArrowLeft"); assert.equal(await stop(page), "explore"); assert.equal(await page.isVisible("#solar"), false, "back closes the view it opened");
  await page.keyboard.press("ArrowRight"); await settled(page);
  // The solar system can be tried out while the tour waits.
  await page.locator("#solar button", { hasText: "Saturn" }).first().click(); assert.equal(await on(page), true);
  await page.keyboard.press("Escape"); assert.equal(await on(page), false); assert.equal(await page.isVisible("#solar"), false); assert.equal(await page.getAttribute("#olympus", "data-view"), "home");

  // With motion on, the orb takes its time to fly home, and the light goes the whole way with it.
  const moving = await app.open({ viewport: { width: 1396, height: 889 } });
  await moving.page.waitForTimeout(800); await openPage(moving.page, "explore"); await moving.page.click("#tour-start"); await moving.page.waitForSelector("#tour:popover-open");
  await moving.page.waitForFunction(() => {
    const middle = node => { const { x, y, width, height } = document.querySelector(node).getBoundingClientRect(); return [x + width / 2, y + height / 2]; };
    const orb = middle("#oly-touch"), now = performance.now(), still = window.orbWas?.at.every((n, i) => Math.abs(n - orb[i]) < 1);
    if (!still) window.orbWas = { at: orb, since: now };
    if (now - window.orbWas.since < 1500) return false;
    return middle("[data-tour=light]").every((n, i) => Math.abs(n - orb[i]) < 6);
  }, null, { timeout: 15000 });
  await moving.shot("pc-from-explore"); await moving.context.close();

  // A real button pressed ends it, and stays where it leads.
  await openPage(page, "explore"); await page.click("#tour-start"); await page.click('.oly-tab[data-group="learn"]');
  assert.equal(await on(page), false); assert.equal(await page.getAttribute("#olympus", "data-group"), "learn");

  // The last stop asks for real.
  await openPage(page, "explore"); await page.click("#tour-start"); while (await stop(page) !== "end") await page.click("[data-tour=next]");
  await page.locator("[data-tour=asks] button", { hasText: "thank-you note" }).click(); await page.waitForFunction(() => /About Help me write/.test(document.querySelector("#messages").textContent));
  assert.equal(await on(page), false); assert.deepEqual(errors, []);

  // Her voice carries it from stop to stop, until someone takes over.
  const told = await page.evaluate(async () => {
    const { createTour } = await import("./tour.mjs"), root = document.querySelector("#tour").cloneNode(true); root.id = "tour-again"; document.body.append(root);
    const said = [], wait = ms => new Promise(done => setTimeout(done, ms));
    const tour = createTour(root, { show() {}, roomy: () => true, child: false, aloud: () => true, speak: async texts => { said.push(texts[0]); await wait(20); return "done"; }, hush() {}, look() {}, ask() {}, done() {} });
    tour.start(); await wait(1900); const alone = said.length; tour.hear("back"); await wait(1500); const after = said.length; tour.hear("stop"); root.remove();
    return { alone, after, on: tour.on, said };
  });
  assert.ok(told.alone >= 3, `she goes on by herself: ${told.alone}`); assert.equal(told.after, told.alone + 1, "after “back” she waits"); assert.equal(told.on, false);
  await context.close();

  // A narrow window: no view that would cover the tour, no stars that are not there.
  const phone = await app.open({ ...PHONE, reducedMotion: "reduce" }); await openPage(phone.page, "explore"); await phone.shot("phone-explore");
  // SHORT-PAGES-1: two cards stand side by side, so nobody scrolls through forty screens.
  const cards = await phone.page.evaluate(() => {
    const seen = [...document.querySelectorAll(".ability-box")].filter(node => node.checkVisibility() && !node.closest(".oly-set")).map(node => node.getBoundingClientRect());
    return { pairs: seen.filter((box, i) => i && Math.abs(box.top - seen[i - 1].top) < 2).length, count: seen.length, wide: document.documentElement.scrollWidth - innerWidth, long: Math.max(...[...document.querySelectorAll(".oly-pages, .oly-page")].map(node => node.scrollHeight)) / innerHeight };
  });
  assert.ok(cards.count > 60 && cards.pairs > cards.count * .4, `two in a row: ${JSON.stringify(cards)}`); assert.ok(cards.wide <= 0); assert.ok(cards.long < 18, `Explore is ${cards.long.toFixed(1)} screens long`);
  await phone.page.click("#tour-start");
  assert.deepEqual(await walk(phone.page, phone.shot, "phone"), ["home", "ask", "explore", "day", "yours", "end"]); assert.deepEqual(phone.errors, []); await phone.context.close();
  console.log("Tour proof passed");
} finally { await app.close(); }
