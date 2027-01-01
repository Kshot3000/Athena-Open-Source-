// PANELS-1: one look for everything that opens over the Constellation.
import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";

const ui = new URL("../ui/", import.meta.url);
const read = name => readFile(new URL(name, ui), "utf8");
const [css, html] = await Promise.all([read("panels.css"), read("index.html")]);

test("the panes come after the views and before high contrast", () => {
  const links = [...html.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)"(?: data-page disabled)?>/g)].map(m => m[1]);
  assert.deepEqual(links.slice(-5), ["panels.css", "view-frame.css", "dialogs.css", "olympus.css", "access.css"]);
});

test("every picture the panes use is in the app", async () => {
  const used = [...css.matchAll(/url\("\.\/([^"]+)"\)/g)].map(m => m[1]);
  assert.ok(used.includes("assets/olympus/galaxy-still.webp"));
  for (const name of new Set(used)) await access(new URL(name, ui));
});

// The owner's own wish: her face stands only large, at home. Beside her words it is the orb.
test("beside what she says stands her orb, never a small face", async () => {
  const pages = (await readdir(ui)).filter(name => /\.(html|css|mjs|js)$/.test(name));
  for (const name of pages) assert.doesNotMatch(await read(name), /athena-face-owl|athena-hologram-face/, name);
  const page = await read("index.html"), beside = [...page.matchAll(/class="(?:w-face"[^>]*>|pulse-panel pulse-caption"[^>]*>\s*|now-athena">\s*|chess-words">)<img src="([^"]+)"/g)].map(found => found[1]);
  assert.ok(beside.length >= 12); for (const picture of beside) assert.equal(picture, "./assets/orb-small.webp");
  await access(new URL("assets/orb-small.webp", ui));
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

test("a screen built on the long-jobs look shows something in a narrow window", async () => {
  // jobs.css hides the page of such a screen in a narrow window until something is picked from its list.
  // A screen without a list must say so (data-any) or keep its page, or it opens empty: the smart home did.
  const page = await readFile(new URL("../ui/index.html", import.meta.url), "utf8"), home = await readFile(new URL("../ui/home.css", import.meta.url), "utf8");
  const views = { jobs: "jobs-view", workshop: "workshop-view", addons: "addons-view", links: "connections-view", sites: "sites-view", watch: "watch-view" };
  const screens = [...page.matchAll(/<dialog id="([\w-]+)" class="pulse jobs[^"]*"/g)].map(found => found[1]);
  assert.ok(screens.length >= 6);
  for (const id of screens) {
    if (id === "home") { assert.match(home, /\.jobs\.home-view:not\(\[data-picked=true\]\):not\(\[data-any=false\]\) \.jobs-body/); continue; }
    assert.ok(views[id], `${id}: say here which script fills it`);
    assert.match(await readFile(new URL(`../ui/${views[id]}.mjs`, import.meta.url), "utf8"), /root\.dataset\.any = /, id);
  }
});
