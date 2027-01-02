import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LIGHT_PIXELS, TOO_HEAVY, TOO_HEAVY_WORDS, finishShaders, isLight, pixelsFor, plainSurfaces } from "../ui/light.mjs";
import { KEEP, restAfter, restWhenClosed } from "../ui/rest.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const app = read("../ui/app.js"), page = read("../ui/index.html");

test("a phone draws fewer dots and lets a closed view go at once", () => {
  globalThis.devicePixelRatio = 2.6;
  assert.equal(pixelsFor(true, 2), LIGHT_PIXELS); assert.equal(pixelsFor(false, 2), 2);
  assert.equal(isLight(), false); assert.equal(restAfter(), KEEP);
  globalThis.document = { documentElement: { dataset: { light: "on" } } };
  assert.equal(isLight(), true); assert.ok(restAfter() < 1000);
  delete globalThis.document; delete globalThis.devicePixelRatio;
});

test("a view closed while it was still loading is freed once it is there", async () => {
  const root = Object.assign(new EventTarget(), { open: false }); let made = false, freed = 0;
  restWhenClosed(root, { getContext: () => null }, () => made && ++freed, { keep: 4 });
  root.dispatchEvent(new Event("close"));
  setTimeout(() => { made = true; }, 10);
  await new Promise(done => setTimeout(done, 80));
  assert.equal(freed, 1);
});

test("what is too heavy is not offered on a phone, and she says so", () => {
  for (const id of TOO_HEAVY) assert.ok(page.includes(`id="${id}"`), `${id} is a real menu button`);
  assert.match(app, /if\(platform==="android"\)for\(const id of TOO_HEAVY\)\$\(id\)\.hidden=true;/);
  assert.match(app, /platform!=="android"\|\|!TOO_HEAVY\.includes\(tool\.target\)/);
  for (const name of ["places", "room", "hands"]) assert.match(app, new RegExp(`if\\(${name}Request\\)\\{const \\w+=current\\(\\);if\\(\\w+\\)\\{if\\(platform==="android"\\)\\{answerLocally\\(\\w+,content,TOO_HEAVY_WORDS`));
  assert.match(TOO_HEAVY_WORDS, /too heavy for a phone/);
});

test("without the glow each shader finishes its own colours, once", () => {
  const glass = { isShaderMaterial: true, userData: {}, fragmentShader: "void main(){ gl_FragColor=vec4(1.0); }" }, stone = { clearcoat: 1 };
  const scene = { traverse: each => [{ material: glass }, { material: [stone] }, {}].forEach(each) };
  finishShaders(scene); finishShaders(scene); plainSurfaces(scene);
  assert.equal(glass.fragmentShader.split("<colorspace_fragment>").length, 2);
  assert.equal(stone.clearcoat, 0);
});

test("PLAIN-FIRST-1: a phone's surfaces lose their coat before the first picture, never in it", async () => {
  const { readFile, readdir } = await import("node:fs/promises"), ui = new URL("../ui/", import.meta.url);
  for (const name of (await readdir(ui)).filter(each => /-scene\.mjs$/.test(each))) {
    const text = await readFile(new URL(name, ui), "utf8"), at = text.search(/\n {2}function draw\(/); if (at < 0) continue;
    const end = text.indexOf("\n  }", at), oneLine = text.slice(at + 1, text.indexOf("\n", at + 1)), body = oneLine.endsWith("}") ? oneLine : text.slice(at, end);
    assert.doesNotMatch(body, /plainSurfaces\(/, `${name} makes its surfaces a second time in draw()`);
  }
});
