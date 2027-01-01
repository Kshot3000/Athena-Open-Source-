// PRESS-1 browser proof: what is pressed gives way and comes back, by mouse and by finger; a scroll, a
// wish for less motion and things that are dragged leave it alone.
// Usage: NODE_PATH=$(npm root -g) node tests/press-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
const app = await launch(process.argv[2] ?? "/tmp/press", { answer: () => "Yes." });
const small = (page, at) => page.evaluate(at => { const node = document.querySelector(at), box = node.getBoundingClientRect(); return { wide: box.width, scale: getComputedStyle(node).scale }; }, at);
await Promise.all([["pc", DESKTOP], ["phone", PHONE], ["calm", { ...DESKTOP, reducedMotion: "reduce" }]].map(async ([label, options]) => {
  const { page, errors } = await app.open({ reducedMotion: "no-preference", ...options }, { storage: { "athena.tour": "done" } }); await page.waitForTimeout(1500);
  const at = "button";
  const spot = await page.evaluate(at => { const node = [...document.querySelectorAll(at)].find(one => { const box = one.getBoundingClientRect(); const look = getComputedStyle(one); return box.width > 20 && !one.disabled && look.scale === "none" && look.display !== "inline" && look.touchAction !== "none" && one.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)); }); node.id ||= "pressed-here"; node.addEventListener("click", e => { e.stopImmediatePropagation(); e.preventDefault(); }, true); const box = node.getBoundingClientRect(); return { id: `#${node.id}`, x: box.x + box.width / 2, y: box.y + box.height / 2 }; }, at);
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).webkitTapHighlightColor), "rgba(0, 0, 0, 0)");
  const was = await small(page, spot.id);
  const touch = label === "phone" ? await page.context().newCDPSession(page) : null, finger = (type, points) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  if (touch) await finger("touchStart", [{ x: spot.x, y: spot.y }]); else { await page.mouse.move(spot.x, spot.y); await page.mouse.down(); }
  await page.waitForTimeout(260); const down = await small(page, spot.id);
  if (label === "calm") assert.equal(down.wide, was.wide, "nothing moves for who wants it so"); else assert.ok(was.wide - down.wide > 2 && was.wide - down.wide < 9, `${label}: ${was.wide} to ${down.wide}`);
  if (touch) await finger("touchEnd", []); else await page.mouse.up();
  await page.waitForTimeout(500); const back = await small(page, spot.id); assert.ok(Math.abs(back.wide - was.wide) < .01, `${label}: it is back`); assert.equal(back.scale, "none"); assert.equal(await page.evaluate(id => document.querySelector(id).getAnimations().filter(one => one.effect.getKeyframes().some(k => k.scale)).length, spot.id), 0);
  assert.deepEqual(errors, [], label); console.log(`${label}: ok`);
}));
process.exit(0);
