// FAST-START-1: which code waits until its page is opened, and what answers meanwhile.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ASLEEP, later, readSoon } from "../ui/later.mjs";

const ui = fileURLToPath(new URL("../ui/", import.meta.url)), app = readFileSync(`${ui}app.js`, "utf8");
const PAGES = [...app.matchAll(/^const (\w+)=pageLater\(\(\)=>import\("\.\/([\w-]+\.mjs)"\),\(\{(\w+)\}\)=>\3\(/gm)].map(([, name, file]) => ({ name, file }));

test("a page is read once, when something needs it, and everything asked meanwhile comes in order", async () => {
  let read = 0; const done = [], page = later(async () => { read++; return { make: () => ({ isOpen: true, open: what => { done.push(what); return `open ${what}`; }, save: () => done.push("save"), hear: () => true }) }; }, module => module.make(), { count: 0 });
  assert.equal(page.isOpen, false); assert.equal(page.count, 0); assert.equal(page.hear("stop"), false); page.render(); page.forget(); assert.equal(read, 0);
  assert.equal(await page, page, "it is no promise itself");
  const [one] = await Promise.all([page.open(1), page.save(), page.open(2)]);
  assert.equal(one, "open 1"); assert.deepEqual(done, [1, "save", 2]); assert.equal(read, 1);
  assert.equal(page.isOpen, true); assert.equal(page.hear(), true); assert.equal(page.open(3), "open 3", "from now on it is the page itself");
});

test("code that could not be read is said, and tried again the next time", async () => {
  let fail = true; const said = [], page = later(async () => { if (fail) throw new Error("gone"); return {}; }, () => ({ open: () => "open" }), {}, error => said.push(error.message));
  assert.equal(await page.open(), undefined); assert.deepEqual(said, ["gone"]);
  fail = false; assert.equal(await page.open(), "open");
});

test("what the app asks a page that was never opened has an answer", () => {
  assert.ok(PAGES.length >= 55, String(PAGES.length));
  for (const { name, file } of PAGES) {
    assert.ok(existsSync(ui + file), file); assert.doesNotMatch(app, new RegExp(`^import .*"\\./${file.replace(".", "\\.")}"`, "m"), `${file} is read at the start after all`);
    const from = app.indexOf(`const ${name}=pageLater(`), own = app.slice(from, app.indexOf("\n$(\"nav-", from));
    // Anything read without calling it would be a function here, and so always true.
    for (const [, key] of app.matchAll(new RegExp(`(?<![\\w.$])${name}\\??\\.(\\w+)(?![\\w(])`, "g"))) assert.ok(key in ASLEEP || new RegExp(`[{,](?:get )?${key}\\b[:(]`).test(own) || app.includes(`awake(${name},`), `${name}.${key} needs an answer for the time before`);
  }
});

test("the start stays small: what is read before the home screen", () => {
  const seen = new Map(), read = file => {
    if (seen.has(file) || !existsSync(file)) return; const code = readFileSync(file, "utf8"); seen.set(file, code.length);
    for (const [, next] of code.matchAll(/(?:^|[;\n}\s])(?:import|export)\s*(?:[\w*${}\s,]+from\s*)?["'](\.{1,2}\/[^"']+)["']/g)) read(resolve(dirname(file), next));
  };
  read(`${ui}app.js`); const size = [...seen.values()].reduce((sum, each) => sum + each, 0), largest = () => [...seen].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([file, each]) => `${relative(ui, file)} ${each}`).join(", ");
  // On 2026-12-31 it was 648 files and 10.9 MB, and a phone stayed dark for four seconds. A new page belongs behind pageLater in app.js.
  // What only a page needs stays out of the file that reads the question: draw-ask.mjs beside draw-source.mjs.
  assert.ok(seen.size <= 500 && size <= 8_200_000, `${seen.size} files, ${size} characters: ${largest()}`);
});

test("the looks of closed pages wait for the first picture", () => {
  const links = [...readFileSync(`${ui}index.html`, "utf8").matchAll(/<link rel="stylesheet" href="\.\/([^"]+)"( data-page disabled)?>/g)], first = links.filter(link => !link[2]);
  assert.ok(first.length <= 30, `${first.length} stylesheets hold the first picture back: ${first.map(link => link[1]).join(", ")}`); assert.ok(links.length - first.length >= 70);
  assert.match(app, /^void dressPages\(document\);$/m); assert.match(readFileSync(`${ui}dialogs.css`, "utf8"), /:root\[data-dressing\] dialog\[open\]/);
});
test("the home screen stands there first: the night, and the orb where it was", () => {
  const html = readFileSync(`${ui}index.html`, "utf8"), css = readFileSync(`${ui}olympus.css`, "utf8"), code = readFileSync(`${ui}opening.js`, "utf8");
  assert.ok(html.indexOf('src="./opening.js"') < html.indexOf('rel="stylesheet"'), "before everything else");
  const start = (agent, kept, width = 390) => {
    const style = {}, root = { dataset: {}, style: { setProperty: (name, value) => { style[name] = value; } } };
    new Function("document", "navigator", "localStorage", "innerWidth", "innerHeight", code)({ documentElement: root }, { userAgent: agent }, { getItem: key => key === "athena.opening.v1" ? kept : null }, width, 844);
    return { ...root.dataset, ...style };
  };
  const kept = '{"w":390,"h":844,"x":-37.74,"y":-31.95,"size":465.5}';
  assert.deepEqual(start("Linux; Android 16", kept), { simple: "true", light: "on", opening: "true", "--opening-x": "-37.74px", "--opening-y": "-31.95px", "--opening-size": "465.5px" });
  assert.deepEqual(start("Windows NT 10.0", kept, 1396), {}, "another window: no guess");
  for (const odd of [null, "{broken", '{"w":390,"h":844,"x":"0;}","y":1,"size":300}', '{"w":390,"h":844,"x":1,"y":1,"size":1e9}']) assert.deepEqual(start("Windows", odd), {}, String(odd));
  assert.match(css, /\[data-opening=true\] \.oly-core\{[^}]*orb-still\.webp/);
});

test("a button that is pressed, or that a mouse rests on, has its page read; one passed over does not", () => {
  const heard = {}, read = [], waits = new Map(); let nr = 0;
  const pages = Object.fromEntries(["draw", "water"].map(name => [name, { ready: () => { read.push(name); return Promise.resolve(); } }]));
  readSoon({ addEventListener: (name, run) => { heard[name] = run; } }, pages, run => { waits.set(++nr, run); return nr; }, timer => waits.delete(timer));
  const on = (id, opens) => ({ pointerType: "mouse", target: { closest: () => id || opens ? { id, dataset: opens ? { opens } : {} } : null } }), later = () => { for (const [timer, run] of [...waits]) { waits.delete(timer); run(); } };
  heard.pointerover(on("nav-draw")); heard.pointerover(on("")); later(); assert.deepEqual(read, []);
  heard.pointerover(on("nav-draw")); heard.pointerover(on("nav-draw")); later(); assert.deepEqual(read, ["draw"]);
  heard.pointerover({ ...on("nav-water"), pointerType: "touch" }); later(); heard.pointerdown(on("nav-chess")); heard.pointerdown(on("nav-toString")); assert.deepEqual(read, ["draw"]);
  heard.pointerdown(on("", "nav-water")); assert.deepEqual(read, ["draw", "water"]);
  const table = /readSoon\(document,\{([^}]+)\}/.exec(app)[1].split(",").map(each => each.trim().split(":").at(-1));
  assert.deepEqual([...table].sort(), PAGES.map(({ name }) => name).sort(), "a new page is in the list in app.js");
});

test("a question is under way until the page it opens was read", () => {
  // Spoken words that reached nobody end the talk. With "void" sendMessage was over while the page was still
  // being read, so "open the graphs", said aloud, switched the microphone off (2026-12-31).
  const waits = [...app.matchAll(/async function (\w+)\(/g)].filter(hit => /await awake\(/.test(app.slice(hit.index, app.indexOf("\n}\n", hit.index)))).map(hit => hit[1]);
  assert.ok(waits.length > 12);
  assert.deepEqual(waits.filter(name => new RegExp(`(?<!await |function )\\b${name}\\(`).test(app.slice(app.indexOf("async function viewNext("), app.indexOf("DIAGRAM-1", app.indexOf("async function sendMessage("))))), []);
});

// FREE-START-1, 2027-01-01, the real app: loaded again in the middle of an answer, she said "Finish or cancel the current generation first" to every message.
test("A new page ends the answer of the page before it", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"); assert.match(app, /if\(nativeAvailable\(\)\)void cancelQwen\(\)\.catch\(\(\)=>\{\}\);\nmountModelsPage\(\);/);
});
