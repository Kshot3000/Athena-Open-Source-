// IN-SIGHT-1 browser proof. On every page: no words lie over other words, when it opens and after something she can't use was
// put in its first field. In Lists, what was added to a long list comes into view; in Cook with me, a dish that failed stays.
// Usage: NODE_PATH=$(npm root -g) node tests/in-sight-browser.mjs   SIZE=small|phone|tablet|half|laptop|pc  CODE=de|fr|es|it|pt  PART=1/3 (a third of the pages)
// LARGE-TEXT-1: TEXT=130 is a phone whose own text size is set to 130 percent. Then no word may leave its button or break in the middle either.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
const SIZES = { small: { ...PHONE, viewport: { width: 360, height: 640 } }, phone: PHONE, laptop: { viewport: { width: 1280, height: 680 } }, tablet: { ...PHONE, viewport: { width: 800, height: 1280 } }, half: { viewport: { width: 960, height: 1040 } }, pc: DESKTOP };
const size = process.env.SIZE ?? "small", code = process.env.CODE, [part, parts] = (process.env.PART ?? "1/1").split("/").map(Number), html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const text = Number(process.env.TEXT ?? 100), pages = [...new Set([...html.matchAll(/id="(nav-[\w-]+)"/g)].map(([, id]) => id))].filter((_, at) => at % parts === part - 1);
const app = await launch(`/tmp/in-sight-${size}-${part}`, { answer: () => "Sure." }), { page, errors } = await app.open({ ...SIZES[size], reducedMotion: "reduce" }, { storage: code ? { "athena.language.v1": code } : {} }); await page.waitForTimeout(2500);
if (text !== 100) await page.addStyleTag({ content: `html{-webkit-text-size-adjust:${text}%!important;text-size-adjust:${text}%!important}` });
const open = async id => { await page.evaluate(id => { for (const one of document.querySelectorAll("dialog[open]")) one.close(); document.getElementById(id)?.click(); }, id); await page.waitForFunction(() => document.querySelector("dialog[open]"), null, { timeout: 900 }).catch(() => {}); await page.waitForTimeout(250); };
/** Pairs of words whose lines lie on each other. What slides away under a bar that stays (position: sticky) is meant to. */
const over = () => page.evaluate(() => {
  const root = [...document.querySelectorAll("dialog[open]")].at(-1), lines = []; if (!root) return []; const walk = document.createTreeWalker(root, 4);
  for (let node; (node = walk.nextNode());) {
    const parent = node.parentElement; if (!node.data.trim() || parent.closest(".sr-only,svg,option,script,style,[aria-hidden=true]") || !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange(), frames = []; range.selectNodeContents(node); let stays = false; for (let up = parent; up && up !== root.parentElement; up = up.parentElement) { const look = getComputedStyle(up); if (look.overflow !== "visible") frames.push(up.getBoundingClientRect()); if (look.position === "sticky") stays = true; }
    for (const box of range.getClientRects()) { const one = { node, stays, left: Math.max(box.left, ...frames.map(f => f.left)), right: Math.min(box.right, ...frames.map(f => f.right)), top: Math.max(box.top + box.height * .15, ...frames.map(f => f.top)), bottom: Math.min(box.bottom - box.height * .15, ...frames.map(f => f.bottom)) }; if (one.right - one.left > 6 && one.bottom - one.top > 4) lines.push(one); }
  }
  const pairs = new Set(); lines.forEach((a, at) => { for (const b of lines.slice(at + 1)) if (a.node !== b.node && !a.stays && !b.stays && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4) pairs.add(`${a.node.data.trim().slice(0, 40)} / ${b.node.data.trim().slice(0, 40)}`); }); return [...pairs];
});
/** Words that reach over the edge of their button, and words that are torn apart. */
const torn = () => page.evaluate(() => {
  const root = [...document.querySelectorAll("dialog[open]")].at(-1), found = new Set(); if (!root) return []; const walk = document.createTreeWalker(root, 4), range = document.createRange();
  for (let node; (node = walk.nextNode());) {
    const parent = node.parentElement; if (!node.data.trim() || parent.closest(".sr-only,svg,option,script,style,[aria-hidden=true],[contenteditable],.pass-word") || !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (parent.getBoundingClientRect().width <= 1) continue; // Only for a screen reader, such as the words of the arrow that leads back.
    const button = parent.closest("button,label,[role=button]"), box = button?.getBoundingClientRect();
    for (const { 0: word, index } of node.data.matchAll(/\p{L}[\p{L}\p{N}'’]+/gu)) {
      range.setStart(node, index); range.setEnd(node, index + word.length); const all = [...range.getClientRects()].filter(each => each.width > 0); if (!all.length) continue;
      if (Math.max(...all.map(each => each.top)) - Math.min(...all.map(each => each.top)) > all[0].height / 2 && !/\u00ad/.test(node.data) && getComputedStyle(parent).hyphens !== "auto") found.add(`torn: ${word} in "${node.data.trim().slice(0, 30)}"`);
      if (box && box.width > 1 && (Math.max(...all.map(each => each.right)) > box.right + 1 || Math.min(...all.map(each => each.left)) < box.left - 1) && getComputedStyle(parent).textOverflow !== "ellipsis") found.add(`over the edge: ${word} of "${button.textContent.trim().slice(0, 30)}"`);
    }
  }
  return [...found];
});
const looks = async () => [...await over(), ...text === 100 ? [] : await torn()];
const wrong = [];
for (const id of pages) {
  await open(id); for (const pair of await looks()) wrong.push(`${id}, opened: ${pair}`);
  const field = page.locator("dialog[open] :is(input[type=text],input[type=search],input:not([type]),textarea):visible").first(); if (!await field.count()) continue;
  await field.fill("zeta", { timeout: 600 }).catch(() => {}); await field.press("Enter", { timeout: 600 }).catch(() => {}); await page.waitForTimeout(450); for (const pair of await looks()) wrong.push(`${id}, after "zeta": ${pair}`);
}
assert.deepEqual(wrong, [], `${size} ${code ?? ""} ${text}`);
if (part === 1 && !code && text === 100) {
  await open("nav-lists"); await page.evaluate(() => document.querySelector("#lists [data-list]").click()); const quick = page.locator("#lists [data-lists=quick]");
  for (let at = 0; at < 24; at++) { await quick.fill(`thing ${at}`); await quick.press("Enter"); }
  const seen = words => page.waitForFunction(words => { const row = [...document.querySelectorAll("#lists .lists-item")].find(one => one.textContent.toLowerCase().includes(words)), box = row.getBoundingClientRect(), frame = document.querySelector("#lists .lists-scroll").getBoundingClientRect(); return box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1 && "arrived" in row.dataset; }, words, { timeout: 3000 });
  await seen("thing 23"); await quick.fill("thing 0"); await quick.press("Enter"); await seen("thing 0"); assert.ok(await quick.evaluate(node => node === document.activeElement), "the field is ready for the next");
  await open("nav-cook"); await page.fill("#cook-dish", "zeta"); await page.press("#cook-dish", "Enter"); await page.waitForFunction(() => document.querySelector("#cook [data-cook=said]").dataset.tone === "error"); assert.equal(await page.inputValue("#cook-dish"), "zeta");
}
assert.deepEqual(errors, []); await app.close(); console.log(`In sight, ${size}${code ? ` ${code}` : ""}${text === 100 ? "" : ` with text at ${text} percent`}, ${pages.length} pages: passes`);
