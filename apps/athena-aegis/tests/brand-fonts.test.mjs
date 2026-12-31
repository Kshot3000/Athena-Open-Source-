// APP-BRAND-FONTS-1 (Kyle approved 2026-12-08): the app uses the website's
// self-hosted brand type offline: Cinzel for display, DM Sans for body.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";

const ui = new URL("../ui/", import.meta.url);
const read = name => readFile(new URL(name, ui), "utf8");
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, "");

test("fonts are bundled with their OFL licences and loaded from the app itself", async () => {
  const sheet = await read("brand-fonts.css");
  for (const file of ["cinzel-latin-wght-normal.woff2", "dm-sans-latin-wght-normal.woff2", "cinzel-OFL.txt", "dm-sans-OFL.txt"]) {
    assert.ok((await stat(new URL(`assets/fonts/${file}`, ui))).size > 1000, file);
  }
  assert.match(sheet, /font-family:"Cinzel"[^}]*url\("\.\/assets\/fonts\/cinzel-latin-wght-normal\.woff2"\)/);
  assert.match(sheet, /font-family:"DM Sans"[^}]*url\("\.\/assets\/fonts\/dm-sans-latin-wght-normal\.woff2"\)/);
  assert.doesNotMatch(sheet, /https?:\/\//, "no font CDN: the app must work offline");
  const links = [...(await read("index.html")).matchAll(/<link rel="stylesheet" href="\.\/([^"]+)"(?: data-page disabled)?>/g)].map(m => m[1]);
  assert.equal(links[0], "brand-fonts.css");
});

test("display text uses Cinzel and the body uses DM Sans", async () => {
  const app = strip(await read("app.css"));
  assert.match(app, /body\{[^}]*font:[^;]*"DM Sans",system-ui/);
  assert.match(app, /#athena-greeting-line\{font:[^;]*"Cinzel",Georgia/);
  assert.match(app, /\.hero h1\{font:[^;]*"Cinzel",Georgia/);
  assert.match(app, /\.md-heading\{font-family:"Cinzel",Georgia/);
  for (const name of ["app.css", "update-center.css", "diagnostics-center.css", "olympus.css"]) {
    const css = strip(await read(name));
    const bare = css.split("}").filter(rule => /[\s,:]Georgia/.test(rule) && !/Cinzel/.test(rule) && !/\.info-button\{/.test(rule));
    assert.deepEqual(bare, [], `${name} still falls back to bare Georgia`);
  }
});
