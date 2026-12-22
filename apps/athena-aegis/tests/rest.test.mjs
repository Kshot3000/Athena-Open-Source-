import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { KEEP, letGo, restWhenClosed, takeBack } from "../ui/rest.mjs";

// SMOOTH-1: closed views give their graphics memory back.
function fakeCanvas() {
  const canvas = new EventTarget();
  let lost = false;
  const send = name => queueMicrotask(() => canvas.dispatchEvent(new Event(name, { cancelable: true })));
  const way = { loseContext() { lost = true; send("webglcontextlost"); }, restoreContext() { lost = false; send("webglcontextrestored"); } };
  const gl = { isContextLost: () => lost, getExtension: () => way };
  return Object.assign(canvas, { width: 1920, height: 1080, getContext: () => gl, lost: () => lost });
}

test("a rested canvas is freed and can be drawn on again", async () => {
  const canvas = fakeCanvas();
  assert.equal(letGo(canvas), true);
  assert.ok(canvas.lost() && canvas.width === 1);
  assert.equal(letGo(canvas), false, "once is enough");
  await takeBack(canvas);
  assert.equal(canvas.lost(), false);
  await takeBack(canvas);
});

test("a view that is opened again in time keeps its drawing", async () => {
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const root = Object.assign(new EventTarget(), { open: false }), canvas = fakeCanvas();
  restWhenClosed(root, canvas, () => true, { keep: 5 });
  root.dispatchEvent(new Event("close"));
  root.open = true;
  await wait(15);
  assert.equal(canvas.lost(), false);
  root.open = false;
  root.dispatchEvent(new Event("close"));
  await wait(15);
  assert.equal(canvas.lost(), true);
  assert.ok(KEEP >= 10000);
});

test("every full-screen 3D view rests when it is closed", () => {
  const folder = new URL("../ui/", import.meta.url);
  for (const name of readdirSync(folder).filter(file => file.endsWith("-view.mjs"))) {
    const source = readFileSync(new URL(name, folder), "utf8");
    if (!/create\w*Scene\(|createWater\(/.test(source) || name === "world-view.mjs") continue;
    assert.match(source, /restWhenClosed\(/, `${name} keeps its graphics memory after closing`);
  }
});
