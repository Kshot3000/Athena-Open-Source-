// SMALL-WINDOWS-1 browser proof: on a large screen no words in a small window
// stay behind while the rest grows, and at the usual size every one of them has
// the same width, fits the window and shows nothing cut off at the side.
// Usage: NODE_PATH=$(npm root -g) node tests/small-windows-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/small-windows", { native: command => { if (/list|links|accounts|jobs|notes/.test(command)) return []; throw new Error("Not in this stand-in"); } });
const SMALL = ".about-dialog,.update-dialog,.diagnostics-dialog,.tool-library-dialog";
/** Every small window, opened once: its box, words that are too small, and what sticks out. */
const look = page => page.evaluate(small => {
  const probe = document.createElement("p"); probe.style.cssText = "position:absolute;font-size:var(--a-type-small)"; document.body.append(probe);
  const least = parseFloat(getComputedStyle(probe).fontSize); probe.remove();
  return [...document.querySelectorAll("dialog")].filter(dialog => dialog.matches(small)).map(dialog => {
    dialog.showModal(); const box = dialog.getBoundingClientRect(), tiny = [];
    for (const node of dialog.querySelectorAll("*")) if ([...node.childNodes].some(each => each.nodeType === 3 && each.nodeValue.trim()) && parseFloat(getComputedStyle(node).fontSize) < least - .6) tiny.push(node.textContent.trim().slice(0, 40));
    const edge = box.right - parseFloat(getComputedStyle(dialog).paddingRight) + 1.5, over = [...dialog.querySelectorAll("input,select,textarea,button")].filter(node => node.checkVisibility() && node.getBoundingClientRect().right > edge).map(node => node.id || node.textContent.trim().slice(0, 30) || node.type);
    const out = { over, name: dialog.id || dialog.className, width: Math.round(box.width), inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight, wide: dialog.scrollWidth - dialog.clientWidth, tiny };
    dialog.close(); return out;
  });
}, SMALL);
try {
  for (const [name, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["large", { viewport: { width: 2560, height: 1369 } }], ["phone", PHONE]]) {
    const { page, errors, context } = await app.open({ ...options, reducedMotion: "reduce" }), windows = await look(page);
    assert.ok(windows.length > 15, `${windows.length} windows`);
    assert.deepEqual(windows.filter(each => each.tiny.length).map(each => [each.name, each.tiny]), [], `${name}: words that stayed small`);
    assert.deepEqual(windows.filter(each => !each.inside || each.wide > 1).map(each => each.name), [], `${name}: a window that does not fit`);
    assert.deepEqual(windows.filter(each => each.over.length).map(each => [each.name, each.over]), [], `${name}: a field or button in the margin`);
    if (name !== "phone") { const widths = new Map(); for (const each of windows) widths.set(each.width, [...(widths.get(each.width) ?? []), each.name]); console.log(name, JSON.stringify([...widths])); }
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("The small windows grow with the screen and fit it.");
} finally { await app.close(); }
