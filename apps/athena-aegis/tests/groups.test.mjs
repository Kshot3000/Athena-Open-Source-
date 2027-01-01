// CALM-HOME-1: everything she can do has a card people can find, and the
// stars of the home screen never lie on each other or on the orb.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { FEW, SKY, placeHome } from "../ui/olympus.mjs";
import { FIRST, GROUPS, ORB_GROUPS, STARS, TRY, WORDS, groupOf, wordsOf } from "../ui/groups.mjs";
import { routeOf } from "./everyday/route.mjs";
import { READY_TOOLS } from "../ui/tool-library.mjs";
import { graphicsLevel, heroFrameRate, skyPixels, strongCard } from "../ui/pace.mjs";

const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const all = GROUPS.flatMap(group => group.abilities);
// These are on the main screen itself: the rail, or the + in the Ask bar.
const ELSEWHERE = ["new-chat", "find-conversations", "attach-document", "document-open", "reasoning-select"];

test("every ability has a card on exactly one page, with a line that says what it does", () => {
  assert.equal(new Set(all).size, all.length, "nothing is on two pages");
  for (const { id, abilities } of GROUPS) {
    const start = page.indexOf(`id="page-${id}"`), section = page.slice(start, page.indexOf("</section>\n      <section", start));
    assert.ok(start > 0, id);
    for (const ability of abilities) assert.match(section, new RegExp(`id="${ability}" class="ability"[^]*?<b class="sidebar-link-label">[^<]+</b>[^]*?<span class="ability-line">[^<]{8,60}</span>`), `${ability} needs its card on the ${id} page`);
  }
  const cards = [...page.matchAll(/id="([\w-]+)" class="ability"/g)].map(match => match[1]);
  assert.deepEqual(cards.filter(id => !all.includes(id)), [], "a card nobody sorted");
});

test("a tool that opens a screen can be found on a page", () => {
  const lost = READY_TOOLS.map(tool => tool.target).filter(target => target && !all.includes(target) && !ELSEWHERE.includes(target));
  assert.deepEqual([...new Set(lost)], [], "add it to groups.mjs and give it a card in index.html");
});

test("the stars and the words to try belong to real cards", () => {
  assert.deepEqual(Object.keys(STARS), ORB_GROUPS.map(group => group.id));
  for (const { id, abilities } of ORB_GROUPS) assert.ok(STARS[id].length === 2 && STARS[id].every(star => abilities.includes(star)), id);
  for (const [id, words] of Object.entries(TRY)) { assert.ok(all.includes(id), id); assert.ok(routeOf(words), `${id}: "${words}" is sent to the app itself, not to the model`); }
  for (const { icon } of ORB_GROUPS) assert.ok(existsSync(new URL(`../ui/assets/olympus/app-${icon}.svg`, import.meta.url)), icon);
  assert.equal(groupOf("tool:get_weather"), "world");
  assert.equal(groupOf("app:nav-chess"), "play");
});

test("everyday words find a card, and every card has its picture", () => {
  assert.deepEqual(Object.keys(WORDS).sort(), [...all].sort(), "add everyday words for it in groups.mjs");
  for (const id of ORB_GROUPS.flatMap(group => group.abilities)) assert.ok(existsSync(new URL(`../ui/assets/abilities/${id.slice(4)}.webp`, import.meta.url)),
    `${id} needs a picture of its screen, or a scene in release/abilities/scenes.py`);
  // TOOLS-3D-1: small, and each that is a scene can be made again.
  const scenes = readFileSync(new URL("../release/abilities/scenes.py", import.meta.url), "utf8"), screens = ["body", "chess", "draw", "graphs", "map", "molecules", "music", "physics", "places", "play", "pulse", "sky", "solar", "water", "world"];
  for (const name of ORB_GROUPS.flatMap(group => group.abilities).map(id => id.slice(4))) { const { size } = statSync(new URL(`../ui/assets/abilities/${name}.webp`, import.meta.url)); assert.ok(size < (screens.includes(name) ? 50_000 : 30_000), `${name}: ${size} bytes`); assert.ok(screens.includes(name) || scenes.includes(`@scene\ndef ${name}(`), name); }
  // FIND-3D-1: and a small one for its line in Find.
  for (const name of ORB_GROUPS.flatMap(group => group.abilities).map(id => id.slice(4))) assert.ok(statSync(new URL(`../ui/assets/abilities/small/${name}.webp`, import.meta.url)).size < 9_000, `${name}, small: run release/abilities/pack.py again`);
  for (const id of FIRST) assert.ok(TRY[id] && existsSync(new URL(`../ui/assets/abilities/wide/${id.slice(4)}.webp`, import.meta.url)), id);
  assert.deepEqual(wordsOf("How do I make a picture?"), ["make", "picture"]);
  assert.deepEqual(wordsOf("me"), ["me"]);
  assert.deepEqual(wordsOf(" "), []);
});

test("at every window size the stars are clear of each other, the orb and the edges", () => {
  const seen = { all: 0, few: 0, none: 0 };
  for (let width = 340; width <= 3000; width += 41) for (let height = 260; height <= 1700; height += 47) {
    const u = Math.max(16, Math.min(21, .0042 * (width + 500) + 9.6)), below = u * 9;
    const { x, y, across, ring, small } = placeHome({ width, height, below, u }), at = `${width}x${height}`;
    assert.ok(across > 0 && x === width / 2 && y - across / 2 >= 0, at);
    seen[small.length ? "all" : ring.length ? "few" : "none"]++;
    const stars = [...ring.map(spot => ({ ...spot, wide: 5.4, up: 2.3, down: 4.6 })), ...small.map(spot => ({ ...spot, wide: 5.4, up: 1.2, down: 2.9 }))];
    for (const [i, a] of stars.entries()) {
      assert.ok(a.x - a.wide * u / 2 >= -u && a.x + a.wide * u / 2 <= width + u && a.y - a.up * u >= -u && a.y + a.down * u <= height + u, `${at} star ${i} is inside`);
      assert.ok(Math.hypot(a.x - x, a.y - y) > across / 2 + u * 1.6, `${at} star ${i} is off the orb`);
      for (const [j, b] of stars.entries()) if (j > i) {
        const [upper, lower] = a.y < b.y ? [a, b] : [b, a];
        assert.ok(Math.abs(a.x - b.x) >= (a.wide + b.wide) / 2 * u || lower.y - upper.y >= (upper.down + lower.up) * u, `${at} stars ${i} and ${j}`);
      }
    }
  }
  assert.ok(seen.all > 100 && seen.few > 20 && seen.none > 0, JSON.stringify(seen));
  assert.equal(placeHome({ width: 900, height: 900, phone: true }).ring.length, 0, "a phone shows the orb alone");
  assert.ok(SKY.length === 3 && FEW.length === 3);
});

test("a strong graphics card gets the richest picture by itself, and gives it back when it struggles", () => {
  for (const card of ["ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 (0x00002204) Direct3D11 vs_5_0 ps_5_0, D3D11)", "NVIDIA GeForce RTX 4080 SUPER", "NVIDIA GeForce RTX 5070 Ti", "AMD Radeon RX 7900 XTX", "Apple M3 Max"]) assert.ok(strongCard(card), card);
  for (const card of ["", "ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E9B) Direct3D11)", "NVIDIA GeForce GTX 1650", "NVIDIA GeForce RTX 3050 Laptop GPU", "AMD Radeon(TM) Graphics", "Google SwiftShader", "Adreno (TM) 830"]) assert.ok(!strongCard(card), card);
  const card = "NVIDIA GeForce RTX 3090";
  assert.equal(graphicsLevel({ card }), "ultra");
  assert.equal(graphicsLevel({ card, sharpness: .8 }), "standard", "late frames come first");
  assert.equal(graphicsLevel({ card, choice: "light" }), "light");
  assert.equal(graphicsLevel({ choice: "ultra" }), "ultra");
  assert.equal(heroFrameRate({ platform: "windows", busy: true, graphics: "ultra" }), 60);
  assert.equal(heroFrameRate({ platform: "windows", busy: true }), 30);
});

test("FINE-SKY-1: a strong card draws Olympus in the real pixels of an enlarged screen, never more than a plain 2560 x 1440 window has", () => {
  assert.equal(skyPixels(1396, 889, 1), 1); assert.equal(skyPixels(1396, 889, 1.5), 1.5); assert.equal(skyPixels(1396, 889, 3), 1.5); assert.equal(skyPixels(1396, 889, .8), 1); assert.equal(skyPixels(1396, 889, undefined), 1);
  assert.equal(skyPixels(2560, 1440, 1.5), 1); assert.equal(skyPixels(3840, 2160, 1), 1, "as before");
  for (const [wide, high] of [[1920, 1080], [2048, 1152]]) { const fine = skyPixels(wide, high, 1.5); assert.ok(fine > 1.2 && wide * high * fine * fine <= 2560 * 1440 * 1.001, `${wide}: ${fine}`); }
  assert.equal(skyPixels(0, 0, 2), 1.5);
});
