// PRESS-1 browser proof: what is pressed gives way and comes back, by mouse and by finger; a scroll, a
// wish for less motion and things that are dragged leave it alone.
// Usage: NODE_PATH=$(npm root -g) node tests/press-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
const app = await launch(process.argv[2] ?? "/tmp/press", { answer: () => "Yes." });
const small = (page, at) => page.evaluate(at => { const node = document.querySelector(at), box = node.getBoundingClientRect(); return { wide: box.width, scale: getComputedStyle(node).scale }; }, at);
for (const [label, options] of [["pc", DESKTOP], ["phone", PHONE], ["calm", { ...DESKTOP, reducedMotion: "reduce" }]]) { // One at a time: how long a press lasts is what is looked at.
  const { page, errors, context } = await app.open({ reducedMotion: "no-preference", ...options }, { storage: { "athena.tour": "done" } }); await page.waitForTimeout(3000);
  const at = "button";
  const spot = await page.evaluate(at => { const node = [...document.querySelectorAll(at)].find(one => { const box = one.getBoundingClientRect(); const look = getComputedStyle(one); return box.width > 20 && !one.disabled && look.scale === "none" && look.display !== "inline" && look.touchAction !== "none" && one.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)); }); node.id ||= "pressed-here"; node.addEventListener("click", e => { e.stopImmediatePropagation(); e.preventDefault(); }, true); const box = node.getBoundingClientRect(); return { id: `#${node.id}`, x: box.x + box.width / 2, y: box.y + box.height / 2 }; }, at);
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).webkitTapHighlightColor), "rgba(0, 0, 0, 0)");
  const was = await small(page, spot.id);
  const touch = label === "phone" ? await page.context().newCDPSession(page) : null, finger = (type, points) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  if (touch) await finger("touchStart", [{ x: spot.x, y: spot.y }]); else { await page.mouse.move(spot.x, spot.y); await page.mouse.down(); }
  if (label === "calm") await page.waitForTimeout(260); else await page.waitForFunction(([id, wide]) => wide - document.querySelector(id).getBoundingClientRect().width > 2, [spot.id, was.wide], { timeout: 6000 }); const down = await small(page, spot.id);
  if (label === "calm") assert.equal(down.wide, was.wide, "nothing moves for who wants it so"); else assert.ok(was.wide - down.wide > 2 && was.wide - down.wide < 9, `${label}: ${was.wide} to ${down.wide}`);
  if (touch) await finger("touchEnd", []); else await page.mouse.up();
  await page.waitForFunction(id => getComputedStyle(document.querySelector(id)).scale === "none", spot.id, { timeout: 6000 }); const back = await small(page, spot.id); assert.ok(Math.abs(back.wide - was.wide) < .01, `${label}: it is back`); assert.equal(back.scale, "none"); assert.equal(await page.evaluate(id => document.querySelector(id).getAnimations().filter(one => one.effect.getKeyframes().some(k => k.scale)).length, spot.id), 0);
  // PRESS-KEPT-1: held a moment at its very edge, and let go there, it is still a press. So is one on the words beside a switch.
  if (label !== "calm") {
    const hold = async (x, y) => { if (touch) await finger("touchStart", [{ x, y }]); else { await page.mouse.move(x, y); await page.mouse.down(); } await page.waitForTimeout(250); if (touch) await finger("touchEnd", []); else await page.mouse.up(); await page.waitForTimeout(450); };
    await page.evaluate(() => document.getElementById("nav-lists").click()); await page.waitForTimeout(900);
    const box = await page.evaluate(() => { const node = [...document.querySelectorAll("#lists button")].find(one => one.checkVisibility() && one.offsetWidth > 90); window.got = 0; node.addEventListener("click", event => { window.got++; event.stopImmediatePropagation(); }, true); const { left, right, top, height } = node.getBoundingClientRect(); return { left, right, middle: top + height / 2 }; });
    await hold(box.left + 1, box.middle); await hold(box.right - 1, box.middle); assert.equal(await page.evaluate(() => window.got), 2, `${label}: both edges press`);
    await page.evaluate(() => { document.getElementById("lists").close(); document.getElementById("nav-access").click(); }); await page.waitForTimeout(900);
    const words = await page.locator("#access-captions-label").boundingBox(); await hold(words.x + 4, words.y + 4); assert.equal(await page.getAttribute("#access [data-access=captions]", "aria-checked"), "true", `${label}: the words of a switch press it`);
  }
  assert.deepEqual(errors, [], label); console.log(`${label}: ok`); await context.close();
}
process.exit(0);
