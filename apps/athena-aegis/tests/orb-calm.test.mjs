// ORB-CALM-1: three faults of the orb measured on the owner's PC (2026-12-23).
// Its light followed every syllable of her voice, it flew into a chat in jerks,
// and with her brain switched off it looked as it does awake.
// Run: node --test tests/orb-calm.test.mjs   Seen in the screen: tests/orb-calm-browser.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { aboveSeat, overWords } from "../ui/olympus.mjs";
import { CORE_LOOKS, NOT_RUNNING, lookOf, olympusState } from "../ui/olympus-state.mjs";
import { EASED_FPS, SLOW_FPS, createPace, meetCard, softwareCard } from "../ui/pace.mjs";

const read = file => readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8");
const run = (pace, from, count, gap, busy, fps = 60) => { let drawn = 0; for (let i = 1; i <= count; i++) drawn += pace.due(from + i * gap, busy ? fps : 0, busy); return drawn; };

test("a PC with a graphics chip that runs late while she answers draws a little less, never 8 pictures a second", () => {
  for (const name of ["", "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)", "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)", "llvmpipe (LLVM 15.0.7, 256 bits)"]) assert.equal(softwareCard(name), true, name);
  for (const name of ["ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 (0x00002684) Direct3D11 vs_5_0 ps_5_0, D3D11)", "ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11 vs_5_0 ps_5_0, D3D11)", "Apple M2"]) assert.equal(softwareCard(name), false, name);
  try {
    meetCard("ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 (0x00002684) Direct3D11 vs_5_0 ps_5_0, D3D11)");
    const pace = createPace();
    run(pace, 0, 30, 45, true);   // the moment an answer begins, her brain takes the chip
    assert.equal(pace.strained, true);
    const drawn = run(pace, 5000, 288, 1000 / 144, true);
    assert.ok(drawn >= 2 * EASED_FPS - 14 && drawn <= 2 * EASED_FPS + 1, `${drawn} pictures in two seconds`);
    assert.equal(run(pace, 9000, 144, 1000 / 144, false), 144, "full motion when she is done");
    meetCard("");
    const poor = createPace();
    run(poor, 0, 30, 90, true);
    const few = run(poor, 5000, 120, 1000 / 60, true);
    assert.ok(few <= 2 * SLOW_FPS + 1, `without a chip her brain keeps the processor: ${few}`);
  } finally { meetCard(""); }
  assert.match(read("olympus.mjs"), /meetCard\(core\?\.card\)/);
});

test("the orb's light takes the slow measure of a voice, and only the waves inside move with each sound", () => {
  const screen = read("olympus.mjs"), orb = read("light-orb.mjs");
  assert.match(screen, /murmur \+= \(sound - murmur\)[^\n]+\n\s+hum \+= \(murmur - hum\)/, "eased twice");
  assert.match(screen, /level = look\.level \+ hum \* look\.voice \+ glint \* \.4/);
  assert.match(screen, /core\?\.draw\(\{[^\n]*sound: hum, stir: sound, level \}\)/);
  const [, swell, ebb] = /const SWELL = (\d+), EBB = (\d+);/.exec(screen).map(Number);
  assert.ok(swell >= 250 && ebb >= 500, "a syllable lasts about a tenth of a second");
  // In the shader the fast measure reaches nothing but the place of the waves.
  const uses = orb.split("\n").filter(line => /\bstir\b/.test(line) && !/^\s*\/\/|uniform|scalars|values\[name\]/.test(line));
  assert.deepEqual(uses.map(line => line.trim()), ["u*=1.+in_*(.16+.22*stir)-out_*stir*.13*(1.-d);"]);
  assert.match(orb, /values\[name\] \?\? \(name === "stir" \? values\.sound : 0\)/, "a caller that knows one measure still draws");
});

test("a hand moves the water in the orb, and with no hand near nothing in it changes", () => {
  const screen = read("olympus.mjs"), orb = read("light-orb.mjs");
  assert.match(orb, /AWAY = Object\.freeze\(\[0, 0, 0\]\), STILL = Object\.freeze\(\[0, 0, -1\]\)/, "a caller that knows no hand draws the orb as it always was");
  assert.match(orb, /close=hand\.z\*/, "all that a hand does is measured by how near it is");
  assert.match(orb, /ring=step\(0\.,poke\.z\)\*/, "no wave before a press");
  assert.match(screen, /if \(!half \|\| !running\(\)\) \{ near = null; return; \}/, "held still for who asks for less motion");
  assert.match(screen, /"pointerup", "pointercancel"[^\n]+near = null/, "a finger that lifts lets go");
});

test("the orb's way has its own clock and is shown in every frame, however few pictures a busy PC gets", () => {
  const screen = read("olympus.mjs");
  assert.match(screen, /if \(!pace\.due\(now, fps, busy\)\) \{ if \(flying\(\)\) \{ float\(now\); place\(\); \} else floated = now;/);
  assert.match(screen, /function float\(now\) \{\s+const time = Math\.min\(pace\.strained \? 160 : 50, Math\.max\(0, now - floated\)\)/);
  assert.match(screen, /last = floated = performance\.now\(\)/, "no leap after a rest");
});

test("asleep she rests: dimmer and slower than awake, and it is not a fault", () => {
  const asleep = olympusState({ model: { state: "disconnected" } }), awake = olympusState({ model: { state: "ready" } });
  assert.equal(asleep.label, "Asleep"); assert.equal(asleep.state, "standby"); assert.equal(asleep.asleep, true); assert.equal(awake.asleep, undefined);
  const rest = lookOf(asleep), up = lookOf(awake);
  assert.deepEqual(up, CORE_LOOKS.standby);
  assert.ok(rest.level <= up.level - .2 && rest.churn < up.churn && rest.fault >= .4 && rest.fault < CORE_LOOKS.error.fault);
  assert.deepEqual(rest.color, up.color, "her own colour, not the grey of trouble");
  assert.equal(lookOf(olympusState({ model: { state: "starting" } })), CORE_LOOKS.standby, "waking up, her light is back");
  assert.match(read("olympus.mjs"), /face\.lids = mood\.asleep \? 1 :/, "her eyes are closed");
});

// The second look at the same PC (2026-12-23): the three faults were gone, and three smaller things showed.

test("on its way up beside her the orb goes pale while it lies over the words of a chat", () => {
  const goal = { x: 1118, y: 208, across: 175 }, home = { x: 479, y: 380, across: 520 };
  assert.equal(overWords(home, goal), 1, "all of it over the words");
  assert.equal(overWords(goal, goal), 0, "its own light where it belongs");
  const half = overWords({ x: goal.x - 80, y: 208, across: 190 }, goal);
  assert.ok(half > .3 && half < .6, `on the last part of its way ${half.toFixed(2)}`);
  assert.equal(overWords({ x: goal.x + 300, y: 0, across: 175 }, goal), 0, "never the other way round");
  assert.equal(overWords({ x: 0, y: 0, across: 0 }, goal), 1, "no width yet, no fault");
  const screen = read("olympus.mjs"), [, share] = /const PALE = ([\d.]+);/.exec(screen).map(Number);
  assert.ok(share >= .6 && share <= .8, "pale enough to read over, and still there");
  // Only on the way to its place above her, with its own clock, and gone when it lands.
  assert.match(screen, /orb === "above" \? overWords\(spot, goal\) : orb === "seat" \? aboveSeat\(spot, goal\) : 0;/);
  assert.match(screen, /pale \+= \(crossing - pale\) \* \(1 - Math\.exp\(-time \/ \(orb === "seat" \? \.08 : \.16\)\)\);/);
  assert.match(screen, /core_\.style\.opacity = pale > \.004 \? \(1 - pale \* PALE\)\.toFixed\(3\) : "";/);
  assert.match(screen, /const land = \(\) => \{[^}]*\}\); pale = 0; arrive\(true\); \};/);
});

test("asleep, the line says how to wake her and never the app's inner words", () => {
  const rust = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
  assert.ok(rust.includes(`view("not_installed", "${NOT_RUNNING}")`), "the sentence the app gives for every brain that is not running");
  const asleep = (model, wakes = true) => olympusState({ model, wakes });
  assert.equal(asleep({ state: "not_installed", description: NOT_RUNNING }).detail, "Ask something and she wakes up.");
  assert.equal(asleep({ state: "disconnected" }).detail, "Ask something and she wakes up.");
  assert.equal(asleep({ state: "not_installed", description: NOT_RUNNING }, false).detail, "Her brain isn't loaded.", "a model server the owner runs is not woken from here");
  // A reason of its own is news, and is told in everyday words (TROUBLE-PLAIN-1).
  const phone = "Qwen is not running. Last Hexagon attempt - no device. Keep Athena open and start Qwen again; details in System readiness.";
  assert.equal(asleep({ state: "not_installed", description: phone }).detail, "Her brain could not start on this phone. Keep Athena open and try again. If it keeps failing, pick a smaller brain under Models.");
  for (const state of ["not_installed", "disconnected"]) assert.equal(asleep({ state, description: NOT_RUNNING }).label, "Asleep");
  assert.match(read("app.js"), /loading:modelLoading\(\)\|\|openingUp\(\),wakes:canWake\(\),/);
  for (const lang of ["es", "fr", "de", "it", "pt"]) assert.match(read(`lang/${lang}.mjs`), /"Ask something and she wakes up\.": "[^"]+",/);
});

test("from the first picture of a start she is waking up, not asleep for half a second first", () => {
  const app = read("app.js");
  assert.match(app, /let opening=nativeAvailable\(\);/);
  // Not when her brain is missing, a server of the owner's answers, or it is known that she failed.
  assert.match(app, /const openingUp=\(\)=>opening&&!modelLoading\(\)&&\(state\.model\.state==="preview"\|\|state\.model\.state==="not_installed"\)&&state\.model\.runtime_source!=="local_server"&&!firstRun\?\.needed\(\);/);
  assert.match(app, /modelState:state\.startingModel\|\|openingUp\(\)\?"starting":/, "her greeting says the same");
  // It ends when the start has begun, or when Windows opened her quietly and her brain waits.
  assert.match(app, /if\(stay\.quiet&&state\.model\.state!=="ready"\)\{opening=false;renderStatus\(\);return;\}/);
  assert.match(app, /\?startModel\(\):null;\s+opening=false;renderStatus\(\);\s+await starting;/);
  assert.equal(olympusState({ model: { state: "not_installed", description: NOT_RUNNING }, loading: true }).label, "Waking up");
  assert.equal(olympusState({ model: { state: "preview", description: "Looking for her brain…" }, loading: true }).label, "Waking up");
});

test("on its way down into the Ask bar of a phone it goes pale over the words too", () => {
  const seat = { x: 279, y: 784, across: 37 }, home = { x: 195, y: 330, across: 260 };
  assert.equal(aboveSeat(home, seat), 1, "all of it over the words");
  assert.equal(aboveSeat(seat, seat), 0, "its own light in its seat");
  const late = aboveSeat({ x: 260, y: 740, across: 80 }, seat);
  assert.ok(late > .5 && late < 1, `near the bar ${late.toFixed(2)}`);
  assert.equal(aboveSeat({ x: 279, y: 900, across: 37 }, seat), 0, "never from below");
  assert.equal(aboveSeat({ x: 0, y: 0, across: 0 }, seat), 1, "no width yet, no fault");
});
