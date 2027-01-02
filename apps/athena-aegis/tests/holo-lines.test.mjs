// HOLO-LINES-1: Athena's hologram, drawn in lines of light and projected from a
// plate of light (owner, 2026-12-23: "design the athena hologram better").
// Run: node --test tests/holo-lines.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BELT, STATUE, goddessFrame, groundOf } from "../ui/statue.mjs";

const read = file => readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8");
const statue = read("statue.mjs"), screen = read("olympus.mjs");

test("her body is a deep clear blue with lines of light, and the gold stays gold", () => {
  // A line is where the painting is brighter than its own blur; her outline is where the blurred painting ends.
  assert.match(statue, /vec4 around=textureLod\(skin,from,log2\(wideB\)\+2\.8\);/);
  assert.match(statue, /float crest=clamp\(\(lumB-dot\(around\.rgb,greyB\)\)\*7\.,0\.,1\.\)\*\(1\.-finer\),brink=\(1\.-smoothstep\(\.5,\.97,around\.a\)\)\*\(1\.-finer\);/);
  assert.match(statue, /lightly\+=[^\n]*\(crest\*mix\(\.50-\.20\*clamp\(soft\.z\+soft\.x,0\.,1\.\),\.9,metal\)\+brink\*\.42\);/);
  const [, r, g, b] = /vec3 deep=mix\(vec3\(([\d.]+),([\d.]+),([\d.]+)\)/.exec(statue).map(Number);
  assert.ok(b > 2.5 * g && g > 4 * r, "deep blue, not grey");
  assert.match(statue, /v=mix\(v,max\(v,\.72\),metal\);/, "her crown, belt and jewels never go dull");
  // Lines of the projection that are the same three dots apart at any size.
  assert.match(statue, /float lines=\.5\+\.5\*sin\(gl_FragCoord\.y\/dots\*2\.0944-time\*1\.3\);/);
  assert.match(statue, /shared\(body, \{ dots: ratio,/);
  assert.doesNotMatch(statue, /sin\(uv\.y\*(?:1500|3200)\./, "no lines finer than the screen");
});

test("she is projected from a plate of light, in front of a deeper night", () => {
  assert.match(statue, /float plate=exp\(-sq\(\(d-\.318\)\*58\.\)\)\*\.62/);
  assert.match(statue, /reach: Math\.min\(\.318, width \/ tall \* \.44\)/, "the plate fits her place");
  // The dark behind her ends before the sides of her place, or a dark band stands beside her.
  assert.match(statue, /veil=min\(pow\(max\(0\.,1\.-side\*side\),1\.5\),exp\(-sq\(here\.x\/\.43\)\)\)/);
  assert.match(statue, /paint=vec4\(light,max\(max\(light\.r,max\(light\.g,light\.b\)\)\*\.6,veil\)\);/);
  // That light is drawn on every PC: without the plate she would end in nothing.
  assert.doesNotMatch(statue, /if \(glowing\) \{\s+gl\.disable\(gl\.DEPTH_TEST\);\s+gl\.useProgram\(air\.program\)/);
  assert.match(statue, /low: \.5 - Math\.min\(1, groundOf\(fade\)\)/);
});

test("fewer and finer stars, so that she never turns to snow", () => {
  const [, least, share] = /const drawn = Math\.round\(stars \* Math\.max\(([\d.]+), Math\.min\(1, \(tall \* ratio \/ 1000\) \*\* 1\.4\) \* \(([\d.]+) - \.19 \* zoom\)\)/.exec(statue).map(Number);
  assert.ok(least <= .2 && share <= .6);
  assert.match(statue, /float loose=step\(\.94,luck\.z\)/);
  assert.match(statue, /float spark=step\(\.955,fract\(luck\.x\*7\.13\+luck\.z\*3\.7\)\);/, "a few of them are real sparks");
});

test("with the close-up switched off she is shown whole, from her crown to her feet on the plate", () => {
  const wide = 250, high = 840, frame = goddessFrame(wide, high, 16, false), ground = groundOf(frame.fade);
  assert.ok(frame.fade[0] >= 1 && ground >= STATUE.feet, "nothing of her fades, and the plate lies at her feet");
  // Close up, as the owner chose on 2026-12-26, the plate lies where her gown has faded.
  const near = goddessFrame(wide, high, 16).fade;
  assert.ok(groundOf(near) > near[0] && groundOf(near) < near[1]);
  // Her painting is two thirds as wide as it is high, so this many widths of her column always hold her.
  assert.ok(frame.tall * STATUE.aspect <= wide, `her painting is ${(frame.tall * STATUE.aspect / wide).toFixed(2)} of her column wide`);
  assert.ok(frame.tall / high * (STATUE.feet - STATUE.crown) < .6, "the upper part of her column stays free for the orb");
  assert.match(screen, /const \{ width, tall, waist \} = standing\(u\), free = waist - tall \* \.485,/);
  assert.doesNotMatch(screen, /\{[^}]*\bmiddle\b[^}]*\} = standing\(/, "`middle` is the middle part of the screen here");
  // In a tall window the orb stays near her and does not hang in the middle of a long empty sky.
  assert.match(screen, /y: her\.offsetTop - middle\.offsetTop \+ Math\.max\(free \* \.47, free - across \* 1\.45\), across \}/);
  // Her painting, which stands in for her, fades at the same place.
  assert.match(screen, /--from:\$\{fade\[0\] \* 100\}%;--to:\$\{fade\[1\] \* 100\}%/);
  assert.match(read("olympus.css"), /\.oly-portrait img\{[^}]*mask-image:linear-gradient\(#000 var\(--from,100%\),transparent var\(--to,100%\)\)/);
});

test("her belt is gold at the size a PC shows her (seen pale silver on the owner's PC)", () => {
  // In the painting the belt is a pale gold on a pale ground. At 356 dots of height the two
  // blend, the measure for gold (more red than blue) fails, and the belt came out silver.
  // So within the belt everything warmer than her gown is gold.
  assert.match(statue, /vec2 girdle=uv-\$\{at2\(BELT\.middle\)\};girdle\.y-=\$\{BELT\.bow\.toFixed\(1\)\}\*girdle\.x\*girdle\.x;girdle\/=\$\{at2\(BELT\.reach\)\};/);
  assert.match(statue, /metal=max\(metal,\(1\.-smoothstep\(\.8,1\.,abs\(girdle\.x\)\)\)\*\(1\.-smoothstep\(\.75,1\.,abs\(girdle\.y\)\)\)\*smoothstep\(-\.20,0\.,art\.r-art\.b\)\);/);
  // Measured on her painting: the belt's middle and its two ends, which hang a little lower.
  const within = (x, y) => Math.abs((x - BELT.middle[0]) / BELT.reach[0]) < .8 && Math.abs((y - BELT.middle[1] - BELT.bow * (x - BELT.middle[0]) ** 2) / BELT.reach[1]) < .75;
  for (const [x, y] of [[.515, .349], [.45, .357], [.58, .355]]) assert.ok(within(x, y), `${x}, ${y} is on her belt`);
  // Her gown above and below it, and her arms beside it, stay blue whatever their colour in the painting.
  for (const [x, y] of [[.515, .325], [.515, .375], [.41, .355], [.62, .355]]) assert.ok(!within(x, y), `${x}, ${y} is not on her belt`);
});

test("no square in her shaders is a pow() of a number that can be below zero", () => {
  // pow(x, 2.) is not defined for x below zero: some graphics chips answer with nothing, and a ring or her light is gone on one side.
  assert.doesNotMatch(statue, /pow\((?!max\(|abs\(|\.5\+\.5\*|wave|fract\(|fall|1\.-n\.z)[^;\n]{0,40}?,(?:2|4)\.\)/);
  assert.match(statue, /float sq\(float x\)\{return x\*x;\}/);
  assert.doesNotMatch(read("light-orb.mjs"), /pow\(\(r-R-\.05\)\*60\.,2\.\)/);
});

test("the app keeps whether she stands close or whole, and names both round buttons in every language", async () => {
  assert.match(screen, /let closePortrait = host\.closeUp\?\.\(\) \?\? true, lensPosition = Number\(closePortrait\);/);
  assert.match(read("app.js"), /closeUp:\(\)=>deviceStorage\(\)\?\.getItem\("athena\.portrait\.v1"\)!=="whole"/);
  for (const name of ["de", "es", "fr", "it", "pt"]) {
    const words = read(`lang/${name}.mjs`);
    for (const text of ["Close-up", "Talk", "Stop her", "Send it now", "End the talk", "Write to Athena"]) assert.ok(words.includes(`  "${text}": `), `${name}: ${text}`);
  }
});

// SILK-1: in her close-up everything of her gown hung still, because only the skirt swayed.
test("a breeze moves her gown above the belt, and her skin, her owl and the belt stay", () => {
  const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const body = /vec3 silk\(vec2 uv\)\{([^}]*)\}/.exec(statue)[1].replace("float free", "const free").replaceAll("uv.", "").replace("return vec3(", "return [").replace(/\);\s*$/, "];").replaceAll(/(?<![\d])\.(\d)/g, "0.$1").replaceAll(/(\d)\.(?!\d)/g, "$1.0");
  const silk = new Function("x", "y", "smoothstep", body), most = (x, y) => Math.max(...silk(x, y, smoothstep));
  for (const [what, x, y] of [["the end of the piece from her brooch", .415, .33], ["the sleeve", .335, .33], ["the folds across her", .53, .27]]) assert.ok(most(x, y) > .6, what);
  for (const [what, x, y] of [["her face", .5, .1], ["her owl", .38, .18], ["her brooch", .4, .22], ["her shoulder", .62, .21], ["her arm", .645, .3], ["her belt", .445, .348], ["her belt", .52, .35], ["her hand", .36, .5]]) assert.ok(most(x, y) < .03, `${what}: ${most(x, y)}`);
  // It is heard by her shape and by her light: both ask the same breeze.
  assert.match(statue, /silk\(uv\)\*breeze\(flow\)/); assert.match(statue, /silk\(uv\)\*breeze\(time\)/);
});
