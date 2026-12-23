// PANELS-1: one look for everything that opens over the Constellation.
import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";

const ui = new URL("../ui/", import.meta.url);
const read = name => readFile(new URL(name, ui), "utf8");
const [css, html] = await Promise.all([read("panels.css"), read("index.html")]);

test("the panes come after the views and before high contrast", () => {
  const links = [...html.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)">/g)].map(m => m[1]);
  assert.deepEqual(links.slice(-5), ["panels.css", "view-frame.css", "dialogs.css", "olympus.css", "access.css"]);
});

test("every picture the panes use is in the app", async () => {
  const used = [...css.matchAll(/url\("\.\/([^"]+)"\)/g)].map(m => m[1]);
  assert.ok(used.includes("assets/olympus/galaxy-still.webp"));
  for (const name of new Set(used)) await access(new URL(name, ui));
});

test("no view still shows the old painted portrait", async () => {
  for (const name of ["index.html", "diagram-view.mjs", "now.css"]) assert.doesNotMatch(await read(name), /athena-face-owl/, name);
  await access(new URL("assets/goddess/athena-hologram-face.webp", ui));
});

test("nothing in a pane moves unless motion is on", () => {
  const moving = [...css.matchAll(/^.*\banimation:.*$/gm)].map(m => m[0]);
  assert.ok(moving.length > 0);
  for (const line of moving) assert.match(line, /:root\[data-motion=running\]/);
  assert.equal(css.match(/prefers-reduced-motion:no-preference/g).length, moving.length);
});

test("a ::before or ::after stands outside :is(), where a browser would drop it without a word", async () => {
  for (const name of (await readdir(ui)).filter(name => name.endsWith(".css"))) assert.doesNotMatch(await read(name), /:(?:is|where|not|has)\([^(){}]*::/, name);
});
