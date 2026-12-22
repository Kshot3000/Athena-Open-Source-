import assert from "node:assert/strict";

/** Runs in the page: what sticks out at the side of the window. Light
 *  drawn behind a panel may reach further; it is cut off and holds nothing. */
const outOfReach = () => [...(document.querySelector("dialog[open]") ?? document.body).querySelectorAll("button,input,select,textarea,a,h2,h3,p")]
  .filter(node => { const box = node.getBoundingClientRect(); return node.checkVisibility() && box.width > 1 && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.id || node.textContent.trim().slice(0, 60));
/** A view grows into place when it opens, so it gets a moment to settle. */
export async function inReach(page) {
  let out = [];
  for (let tries = 0; tries < 20; tries++) { out = await page.evaluate(outOfReach); if (!out.length) return; await page.waitForTimeout(250); }
  assert.deepEqual(out, []);
}
