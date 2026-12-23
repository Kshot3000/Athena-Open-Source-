// HOLO-LINES-1: Athena's hologram, drawn in lines of light and projected from a
// plate of light (owner, 2026-12-23: "design the athena hologram better").
// Run: node --test tests/holo-lines.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { STATUE, groundOf } from "../ui/statue.mjs";

const read = file => readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8");
const statue = read("statue.mjs"), screen = read("olympus.mjs");
const frame = Function(`return ${/const FRAME = Object\.freeze\((\{[^}]+\})\);/.exec(screen)[1]}`)();

test("her body is a deep clear blue with lines of light, and the gold stays gold", () => {
  // A line is where the painting is brighter than its own blur; her outline is where the blurred painting ends.
  assert.match(statue, /vec4 around=textureLod\(skin,from,log2\(wideB\)\+2\.8\);/);
  assert.match(statue, /float crest=clamp\(\(lumB-dot\(around\.rgb,greyB\)\)\*7\.,0\.,1\.\)\*\(1\.-finer\),brink=\(1\.-smoothstep\(\.5,\.97,around\.a\)\)\*\(1\.-finer\);/);
  assert.match(statue, /lightly\+=[^\n]*\(crest\*mix\(\.50,\.9,metal\)\+brink\*\.42\);/);
  const [, r, g, b] = /vec3 deep=mix\(vec3\(([\d.]+),([\d.]+),([\d.]+)\)/.exec(statue).map(Number);
  assert.ok(b > 2.5 * g && g > 4 * r, "deep blue, not grey");
  assert.match(statue, /v=mix\(v,max\(v,\.72\),metal\);/, "her crown, belt and jewels never go dull");
  // Lines of the projection that are the same three dots apart at any size.
  assert.match(statue, /float lines=\.5\+\.5\*sin\(gl_FragCoord\.y\/dots\*2\.0944-time\*1\.3\);/);
  assert.match(statue, /shared\(body, \{ dots: ratio,/);
  assert.doesNotMatch(statue, /sin\(uv\.y\*(?:1500|3200)\./, "no lines finer than the screen");
});

test("she is projected from a plate of light, in front of a deeper night", () => {
  assert.match(statue, /float plate=exp\(-pow\(\(d-\.318\)\*58\.,2\.\)\)\*\.62/);
  assert.match(statue, /reach: Math\.min\(\.318, width \/ tall \* \.44\)/, "the plate fits her place");
  // The dark behind her ends before the sides of her place, or a dark band stands beside her.
  assert.match(statue, /veil=min\(pow\(max\(0\.,1\.-side\*side\),1\.5\),exp\(-pow\(here\.x\/\.43,2\.\)\)\)/);
  assert.match(statue, /paint=vec4\(light,max\(max\(light\.r,max\(light\.g,light\.b\)\)\*\.6,veil\)\);/);
  // That light is drawn on every PC: without the plate she would end in nothing.
  assert.doesNotMatch(statue, /if \(glowing\) \{\s+gl\.disable\(gl\.DEPTH_TEST\);\s+gl\.useProgram\(air\.program\)/);
  assert.match(statue, /low: \.5 - Math\.min\(1, groundOf\(fade\)\)/);
});

test("fewer and finer stars, so that she never turns to snow", () => {
  const [, least, share] = /const drawn = Math\.round\(stars \* Math\.max\(([\d.]+), Math\.min\(1, \(tall \* ratio \/ 1000\) \*\* 1\.4\) \* ([\d.]+)\)/.exec(statue).map(Number);
  assert.ok(least <= .2 && share <= .6);
  assert.match(statue, /float loose=step\(\.94,luck\.z\)/);
  assert.match(statue, /float spark=step\(\.955,fract\(luck\.x\*7\.13\+luck\.z\*3\.7\)\);/, "a few of them are real sparks");
});

test("she is shown whole, as the owner chose: from her crown to her feet on the plate", () => {
  const ground = groundOf(frame.fade);
  assert.ok(frame.fade[0] >= 1 && ground >= STATUE.feet, "nothing of her fades, and the plate lies at her feet");
  // The closer look the owner did not choose still works: there the plate lies where her gown has faded.
  assert.ok(groundOf([.5, .68]) > .5 && groundOf([.5, .68]) < .68);
  // Her painting is two thirds as wide as it is high, so this many widths of her column always hold her.
  assert.ok(frame.wide * STATUE.aspect <= 1, `her painting is ${(frame.wide * STATUE.aspect).toFixed(2)} of her column wide`);
  assert.ok(frame.high * (STATUE.feet - STATUE.crown) < .6, "the upper part of her column stays free for the orb");
  assert.match(screen, /const \{ width, tall, waist \} = standing\(u\), free = waist - tall \* \.485,/);
  assert.doesNotMatch(screen, /\{[^}]*\bmiddle\b[^}]*\} = standing\(/, "`middle` is the middle part of the screen here");
  // In a tall window the orb stays near her and does not hang in the middle of a long empty sky.
  assert.match(screen, /y: her\.offsetTop - middle\.offsetTop \+ Math\.max\(free \* \.47, free - across \* 1\.45\), across \}/);
  // Her painting, which stands in for her, fades at the same place.
  assert.match(screen, /--from:\$\{FRAME\.fade\[0\] \* 100\}%;--to:\$\{FRAME\.fade\[1\] \* 100\}%/);
  assert.match(read("olympus.css"), /\.oly-portrait img\{[^}]*mask-image:linear-gradient\(#000 var\(--from,100%\),transparent var\(--to,100%\)\)/);
});
