// MENU-FITS-1 (owner, 2026-12-23: "improving Gui ... improving User experience
// and interface"): in a low window the menu column gives up room in steps, so
// that Find, Settings and "Built by" never leave the screen. On a laptop with
// 768 lines Settings was cut off.
// Run: node --test tests/menu-fits.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ROOMS, fitMenu } from "../ui/menu-fits.mjs";

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
/** A column that needs so much at each step and has so much. */
const column = (has, needs) => { const dataset = {}; return { dataset, clientHeight: has, get scrollHeight() { return Math.max(has, needs[dataset.room ?? ""]); } }; };
const NEEDS = { "": 740, close: 664, low: 626, lowest: 572 };

test("the column takes the first step at which it fits", () => {
  assert.deepEqual(ROOMS, ["", "close", "low", "lowest"]);
  for (const [has, room] of [[889, ""], [740, ""], [738, "close"], [664, "close"], [662, "low"], [626, "low"], [624, "lowest"], [610, "lowest"]]) {
    const menu = column(has, NEEDS);
    assert.equal(fitMenu(menu), room, `${has} lines`);
    assert.equal(menu.dataset.room, room || undefined, `${has} lines: what the style sheet reads`);
  }
});

test("a window made taller again gets its list back, and half a pixel of rounding is not a reason to give anything up", () => {
  const menu = column(650, NEEDS);
  assert.equal(fitMenu(menu), "low");
  menu.clientHeight = 889;
  assert.equal(fitMenu(menu), ""); assert.equal("room" in menu.dataset, false);
  const nearly = column(739.4, { ...NEEDS, "": 740 });
  assert.equal(fitMenu(nearly), "");
});

test("where nothing fits the last step stays, and the column scrolls as it always could", () => {
  const menu = column(400, NEEDS);
  assert.equal(fitMenu(menu), "lowest"); assert.equal(menu.dataset.room, "lowest");
  assert.match(read("ui/olympus.css"), /\.sidebar\{[^}]*overflow:hidden auto/u);
});

test("the style sheet does each step, and the app watches the column", () => {
  const css = read("ui/olympus.css"), app = read("ui/app.js");
  assert.match(css, /\.oly-recent\{flex:1 1 148px;min-height:auto;/u, "the list shrinks before anything is cut");
  // Rows only stand closer where a mouse points; a finger keeps its full rows.
  assert.match(css, /@media \(hover:hover\) and \(pointer:fine\)\{[^@]*\.sidebar\[data-room\] \.oly-tab\{min-height:max\(32px,/u);
  // FOUR-CHATS-1: the rows stand closer before fewer than four recent chats are in sight.
  assert.match(css, /@media \(hover:hover\) and \(pointer:fine\)\{\.sidebar:not\(\[data-room\]\) \.oly-recent \.threads\{flex-basis:calc\(var\(--a-u\)\*10\.4\)\}/u);
  assert.match(css, /\.sidebar:is\(\[data-room=low\],\[data-room=lowest\]\) :is\(\.threads,\.oly-keep\)\{display:none\}/u);
  assert.match(css, /\.sidebar:is\(\[data-room=low\],\[data-room=lowest\]\) \.oly-recent\{flex:1 0 auto\}/u, "what is left of it still pushes Find and Settings to the bottom");
  assert.match(css, /\.sidebar\[data-room=lowest\] \.oly-recent\{display:none\}/u);
  assert.match(css, /\.sidebar\[data-room=lowest\] \.oly-recent~\.oly-tabs\{margin-top:auto\}/u);
  assert.match(app, /import \{ watchMenu \} from "\.\/menu-fits\.mjs";/u); assert.match(app, /watchMenu\(el\.panel\);/u);
  // "Built by" with the owner's two accounts is never among the things given up.
  assert.doesNotMatch(css, /data-room[^{]*\.oly-made[^{]*\{[^}]*display:none/u);
});

test("her words under the orb stay between the two lower stars in a narrow window too", () => {
  assert.match(read("ui/olympus.mjs"), /stage\.style\.setProperty\("--under", home\.ring\.length > 2 \? Math\.max\(u \* 17, 2 \* \(home\.x - home\.ring\[2\]\.x - u \* 4\)\) \+ "px" : "100%"\);/u);
});
