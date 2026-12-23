// OPEN-1 browser proof: at the first opening of a 3D view the page never stands
// still for a shader. A program that is used in the same moment it is asked for
// makes the page wait until the driver has built it, which took up to five
// seconds on a fast PC; one that is given time is built beside the page.
// Usage: NODE_PATH=$(npm root -g) node tests/openings-browser.mjs <outdir> [view ...]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const VIEWS = ["chess", "physics", "molecules", "sky", "solar", "body", "graphs", "play", "pulse"];
const [, , folder = "/tmp/openings-browser", ...only] = process.argv, list = only.length ? only : VIEWS, problems = [];
const app = await launch(folder, { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });

/** Notes each program that is used before the page has had a turn since. */
function watch() {
  let turn = 0; const post = new MessageChannel(); post.port1.onmessage = () => { turn++; };
  const rushed = globalThis.rushed = [], P = WebGL2RenderingContext.prototype, sources = new WeakMap(), programs = new Map(), wrap = (name, act) => { const real = P[name]; P[name] = function (...a) { return act.call(this, (...b) => real.apply(this, b), ...a); }; };
  const use = program => { const one = programs.get(program); if (!one) return; programs.delete(program); if (one.turn === turn) rushed.push(`${one.name || "unnamed"}, ${one.size} letters`); };
  wrap("shaderSource", function (real, shader, text) { sources.set(shader, text); real(shader, text); });
  wrap("attachShader", function (real, program, shader) { const text = sources.get(shader) ?? ""; if (!/gl_Position/.test(text)) programs.set(program, { turn: -1, size: text.length, name: text.match(/#define SHADER_NAME (\w+)/)?.[1] }); real(program, shader); });
  wrap("linkProgram", function (real, program) { real(program); const one = programs.get(program); if (one) { one.turn = turn; post.port2.postMessage(0); } });
  wrap("getProgramParameter", function (real, program, what) { if (what !== 0x91B1) use(program); const answer = real(program, what); if (what === 0x91B1 && answer) programs.delete(program); return answer; });
  for (const name of ["getProgramInfoLog", "getUniformLocation", "getActiveUniform", "getAttribLocation", "useProgram"]) wrap(name, function (real, program, ...rest) { use(program); return real(program, ...rest); });
}

for (const name of list) {
  const view = await app.open(DESKTOP, { init: watch }), { page } = view;
  await page.evaluate(id => document.getElementById(id).click(), `nav-${name}`); await page.waitForTimeout(8000);
  const rushed = await page.evaluate(() => globalThis.rushed); console.log(`${name}: ${rushed.length ? rushed.join("; ") : "nothing the page waits for"}`);
  if (rushed.length) problems.push(`${name} waits for ${rushed.join("; ")}`); if (view.errors.length) problems.push(`${name}: ${view.errors.join(" | ")}`); await view.context.close();
}
await app.close();
assert.deepEqual(problems, []);
console.log("Every first opening is free of shaders the page waits for");
