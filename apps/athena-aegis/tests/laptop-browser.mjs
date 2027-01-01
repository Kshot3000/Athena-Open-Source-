// LAPTOP-1: a laptop with 1366 x 768 lines, or a larger one at 150 %, leaves about 1280 x 680 points for the window.
// What a page is for has to stand in that window while it is used: nothing it needs is covered, cut off or below the edge.
//   NODE_PATH=$(npm root -g) node tests/laptop-browser.mjs [output folder]   (about 30 s)
// Every page as it opens: SIZE=laptop node tests/small-phone-browser.mjs
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";
import { openAbility } from "./open-ability.mjs";

const app = await launch(process.argv[2] ?? "/tmp/laptop");
const { page, say, shot, errors } = await app.open({ viewport: { width: 1280, height: 680 }, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.tour": "done" } });
await page.waitForTimeout(800);
/** What of `selector` is not whole in the window, or lies under another thing. */
const hidden = selector => page.evaluate(selector => {
  const nodes = [...document.querySelectorAll(selector)].filter(node => node.checkVisibility({ visibilityProperty: true }));
  if (!nodes.length) return [`${selector}: not there`];
  return nodes.flatMap(node => {
    const { left, top, right, bottom } = node.getBoundingClientRect(), name = (node.textContent.trim() || selector).slice(0, 30);
    if (left < 0 || top < 0 || right > innerWidth + .5 || bottom > innerHeight + .5) return [`${name}: outside`];
    return [[left + 4, (top + bottom) / 2], [(left + right) / 2, (top + bottom) / 2], [right - 4, (top + bottom) / 2]].some(([x, y]) => { const at = document.elementFromPoint(x, y); return !at || !(node.contains(at) || at.contains(node)); }) ? [`${name}: covered`] : [];
  });
}, selector);
const whole = async (name, selector) => { await page.waitForTimeout(350); const bad = await hidden(selector); await shot(name); assert.deepEqual(bad, [], name); };
const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
const open = async id => { await openAbility(page, `nav-${id}`); await page.waitForSelector(`#${id}[open]`); await page.waitForTimeout(300); };

await open("bills"); await whole("bills", "#bills [data-bl=name], #bills [data-bl=save]"); await shut();
await open("habits"); await page.click("#habits [data-how=days]"); await whole("habits", "#habits [data-hb=name], #habits [data-hb=start]"); await shut();
await say("make a strong password"); await page.waitForSelector("#password[open]"); await whole("password", "#password [data-pass=copy], #password [data-pass-kind], #password .pass-length"); await shut();
await say("teach my daughter the alphabet"); await page.waitForSelector("#kids[open]"); await whole("letters", "#kids .kids-card");
await page.click('#kids .kids-card[data-item="B"]'); await whole("letter", "#kids .kids-side button"); await shut();
await say("make a garage sale flyer for Saturday 9 am to 3 pm at 12 Oak Street, furniture, toys and books"); await page.waitForSelector("#poster [data-ps=sheet]"); await page.waitForTimeout(500);
const sheet = await page.locator("#poster [data-ps=sheet]").boundingBox(); await page.mouse.click(sheet.x + sheet.width / 2, sheet.y + sheet.height * .45); await whole("poster", "#poster .ps-one button, #poster .ps-acts button"); await shut();
await say("add dentist Friday at 3pm to my calendar"); await page.waitForTimeout(600); await say("open my calendar"); await page.waitForSelector("#calendar[open]"); await page.fill("#calendar .pulse-form input", "Lunch with Sam tomorrow at noon"); await page.keyboard.press("Enter"); await page.waitForSelector("#calendar .cal-form");
await whole("calendar", "#calendar .cal-form .pulse-actions button"); await shut();
// FOUR-CHATS-1 is tests/menu-fits-browser.mjs; Studio's page between its cards, and every page in use: LOOK_SIZE=1280x680 with its own proof.
assert.deepEqual(errors, []);
await app.close();
console.log("Laptop: what a page is for stands in the window.");
