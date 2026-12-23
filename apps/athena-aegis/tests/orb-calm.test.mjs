// ORB-CALM-1: three faults of the orb measured on the owner's PC (2026-12-23).
// Its light followed every syllable of her voice, it flew into a chat in jerks,
// and with her brain switched off it looked as it does awake.
// Run: node --test tests/orb-calm.test.mjs   Seen in the screen: tests/orb-calm-browser.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CORE_LOOKS, lookOf, olympusState } from "../ui/olympus-state.mjs";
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
