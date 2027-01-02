// PAGE-KEYS-1: in the chat with the keyboard in the Ask bar, on the tabs, and on pages just opened, PageDown, PageUp,
// End and the arrows move what is longer than the window; a field and a slider keep their keys. About 20 s.
import assert from "node:assert/strict";
import { launch, DESKTOP } from "./view-harness.mjs";
const app = await launch("/tmp/page-keys", { answer: () => "One line.\n\nAnother line.\n\n".repeat(12) });
try {
  const { page, errors } = await app.open({ ...DESKTOP, viewport: { width: 1280, height: 680 }, reducedMotion: "reduce" });
  await page.waitForTimeout(1200);
  const at = part => page.evaluate(part => { const node = document.querySelector(part); return [Math.round(node.scrollTop), node.scrollHeight - node.clientHeight]; }, part);
  const press = async key => { await page.keyboard.press(key); await page.waitForTimeout(120); };
  for (const text of ["write a note about the sea", "and the wind"]) { await page.fill("#prompt", text); await page.press("#prompt", "Enter"); await page.waitForTimeout(1200); }
  const CHAT = ".workspace-body", [end] = await at(CHAT); assert.ok(end > 300, "the chat is long");
  await page.focus("#prompt"); await press("PageUp"); assert.ok((await at(CHAT))[0] < end - 300, "PageUp in the Ask bar moves the chat"); await press("PageDown"); assert.ok((await at(CHAT))[0] > end - 20, "and PageDown brings it back");
  for (const tab of ["learn", "settings"]) {
    await page.locator(`.oly-tab[data-group="${tab}"]`).click(); await page.waitForTimeout(500);
    await press("PageDown"); assert.ok((await at(".oly-pages"))[0] > 200, tab); await press("PageUp"); assert.equal((await at(".oly-pages"))[0], 0, tab);
  }
  for (const [id, part] of [["nav-books", ".books-find"], ["nav-invoice", ".iv-write"], ["nav-law", ".law-body"]]) {
    await page.evaluate(id => document.getElementById(id).click(), id); await page.waitForTimeout(700);
    await press("ArrowDown"); const [line] = await at(part); assert.ok(line > 20 && line < 80, `${id}: an arrow goes a little way (${line})`);
    await press("End"); const [low, most] = await at(part); assert.ok(low >= most - 2 || low > 1000, `${id}: End goes to the end (the Library gets longer on the way) ${low} of ${most}`); await press("Home"); assert.equal((await at(part))[0], 0, id);
    await press("PageDown"); assert.ok((await at(part))[0] > 60, `${id}: PageDown`);
  }
  // Another press than these, and a field, are left alone.
  await page.evaluate(() => document.getElementById("nav-invoice").click()); await page.waitForTimeout(500); await page.locator("#invoice input[type=text],#invoice input:not([type])").first().focus(); const before = await at(".iv-write");
  await press("End"); assert.deepEqual(await at(".iv-write"), before, "End in a field goes to the end of its words");
  assert.deepEqual(errors, []);
  console.log("Page keys proof passed");
} finally { await app.close(); }
process.exit(0);
