import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { burning, kindle, rekindle } from "../ui/kindle.mjs";

// SMOOTH-2: shaders are built aside, so the app answers while she loads.
function fakeChip({ aside = true, takes = 3, works = true } = {}) {
  const asked = [];
  let left = takes;
  const gl = { VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3, asked,
    getExtension: () => aside ? { COMPLETION_STATUS_KHR: 4 } : null,
    getProgramParameter: (_, what) => { asked.push(what); return what === 4 ? --left <= 0 : works; },
    getProgramInfoLog: () => "no", isContextLost: () => false, createProgram: () => ({}), createShader: () => ({}) };
  for (const name of ["shaderSource", "compileShader", "attachShader", "bindAttribLocation", "linkProgram"]) gl[name] = () => {};
  return gl;
}

test("handing a shader over asks the driver nothing", () => {
  const gl = fakeChip();
  kindle(gl, "a", "b", "corner");
  assert.deepEqual(gl.asked, []);
});

test("a layer waits until its shaders are done, and says when one is not", async () => {
  const gl = fakeChip();
  await burning(gl, [{}]);
  assert.deepEqual(gl.asked, [4, 4, 4, 3], "the slow question comes last");
  await burning(fakeChip({ aside: false }), [{}, {}]);
  await assert.rejects(burning(fakeChip({ works: false }), [{}]));
});

test("a layer the graphics chip dropped is drawn anew", async () => {
  const canvas = new EventTarget(), lost = new Event("webglcontextlost", { cancelable: true });
  let again = 0;
  rekindle(canvas, () => { again++; });
  canvas.dispatchEvent(lost);
  assert.ok(lost.defaultPrevented, "without this the browser never gives it back");
  canvas.dispatchEvent(new Event("webglcontextrestored"));
  await new Promise(done => setTimeout(done, 5));
  assert.equal(again, 1);
});

test("no layer of the main screen waits for the driver while it starts", () => {
  for (const name of ["night", "statue", "light-orb"])
    assert.doesNotMatch(readFileSync(new URL(`../ui/${name}.mjs`, import.meta.url), "utf8"), /LINK_STATUS/, name);
});

test("each layer of the main screen has a still form for the time the graphics chip is away", () => {
  const screen = readFileSync(new URL("../ui/olympus.mjs", import.meta.url), "utf8"), look = readFileSync(new URL("../ui/olympus.css", import.meta.url), "utf8");
  // BASE-BACK-1: without these the middle of the screen was empty until the chip came back.
  assert.equal(screen.match(/addEventListener\("webglcontextlost"/g).length, 3, "the orb, the sky and Athena");
  const still = /\.oly-core\[data-still=true\]\{background:url\("\.\/(assets\/olympus\/[\w-]+\.webp)"\)/.exec(look);
  assert.ok(still, "the still orb is a picture of the orb itself");
  assert.ok(readFileSync(new URL(`../ui/${still[1]}`, import.meta.url)).length > 20000);
});
