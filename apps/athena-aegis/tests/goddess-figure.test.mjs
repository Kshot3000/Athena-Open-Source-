// APP-FACE-8-FIGURE-1 (Kyle, 2026-12-07): the app carried the WRONG
// goddess — a golden armored render (athena.jpg) — while Kyle's
// approved launch figure is the translucent cyan circuit-gown
// goddess (sun-ray crown, owl on her shoulder, full body on the
// Ionic pedestal). These pins keep the approved figure on every
// Athena surface, keep the stage composed in SEPARATE LAYERS
// (background water / halo / figure / pedestal / rings as distinct
// elements, never one flattened scene, so each can be animated
// independently), and keep the blocked state's red halo accent.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const appCss = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8");
const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const orrery = readFileSync(new URL("../ui/orb-orrery.mjs", import.meta.url), "utf8");
const figureUrl = new URL("../ui/assets/goddess/athena-launch.webp", import.meta.url);
const FIGURE_REF = "./assets/goddess/athena-launch.webp?v=235de49a";

test("the approved launch figure is packaged and its cache key is its sha256 prefix", () => {
  assert.ok(existsSync(figureUrl), "the launch figure is not packaged in ui/assets/goddess");
  const digest = createHash("sha256").update(readFileSync(figureUrl)).digest("hex");
  assert.ok(FIGURE_REF.endsWith(`?v=${digest.slice(0, 8)}`),
    "the pinned ?v= key does not match the shipped figure asset");
});

test("hero and Obelisk stage both render the approved figure", () => {
  assert.ok(html.includes(`<img id="hero-portrait" src="${FIGURE_REF}"`),
    "the hero portrait is not the approved launch figure");
  assert.ok(html.includes(`<img class="ob-stage-goddess" src="${FIGURE_REF}"`),
    "the Obelisk stage goddess is not the approved launch figure");
  assert.ok(appJs.includes(`image:"${FIGURE_REF}"`),
    "the Athena portrait config does not resolve to the launch figure");
});

test("no Athena surface still renders the retired golden render", () => {
  for (const [name, text] of [["index.html", html], ["obelisk.css", css], ["app.css", appCss], ["app.js", appJs]]) {
    assert.ok(!text.includes("athena.jpg"), `${name} still references the retired athena.jpg render`);
  }
});

test("the stage is layered: sanctuary backdrop, halo, figure, pedestal, rings stay separate elements", () => {
  const map = html.match(/<div id="ob-map"[\s\S]*?<div id="ob-list"/);
  assert.ok(map, "no #ob-map block found");
  assert.ok(/<div class="ob-stage-halo"/.test(map[0]), "the halo is not its own element on the stage");
  assert.ok(/<img class="ob-pedestal"/.test(map[0]), "the pedestal is not its own element on the stage");
  assert.ok(/<div class="ob-orrery"/.test(map[0]), "the ring layer is not its own element on the stage");
  assert.ok(/\.ob-water\{[^}]*sanctuary-water\.webp\?v=889605a8/.test(css),
    "the background-water layer does not wear the sanctuary scene (columns, sky, water)");
  assert.ok(!/\.ob-stage-goddess\{[^}]*background/.test(css),
    "the figure must be an <img> layer, never a baked background scene");
});

test("the figure cutout keeps its own alpha silhouette (no edge mask)", () => {
  assert.ok(/\.ob-stage-goddess\{-webkit-mask-image:none;mask-image:none/.test(css),
    "the stage goddess is still edge-masked like the retired rectangular render");
});

test("the halo is a gold ring, and blocking turns its accent red", () => {
  assert.ok(/\.ob-stage-halo\{[^}]*border:2px solid #eec96f/.test(css),
    "the stage halo is not a gold ring");
  assert.ok(/\.obelisk\[data-presence=blocked\] \.ob-stage-halo\{[^}]*border-color:#ff6a4d/.test(css),
    "the blocked state does not red-accent the halo ring");
});

test("the stage rings read bright cyan, on the stage tracks and the orrery tracks", () => {
  // APP-FACE-8 remodel (2026-12-07): the CSS ring stack retired —
  // the stage rings are the SVG tracks the orbs ride, drawn by
  // obelisk-orrery.mjs from the layout's ring plan. The bright
  // cyan family is unchanged.
  assert.ok(/\.ob-track\{[^}]*stroke:#5fe8ff/.test(css),
    "the stage tracks are not bright cyan");
  assert.ok(orrery.includes('ORRERY_WATER_HEX = "#5FE8FF"'),
    "the orrery orbit tracks are not bright cyan");
});

test("the hero wears the same sanctuary stage and halo layer", () => {
  assert.ok(html.includes('<img class="hero-stage-backdrop" src="./assets/goddess/sanctuary-stage.webp?v=4e28fce3"'),
    "the hero has no sanctuary backdrop layer (APP-UI-GOTO-2: the painted stage derived from the sanctuary art)");
  assert.ok(html.includes('<div class="hero-halo"><img class="hero-halo-ring" src="./assets/constellation-meander.webp?v=4c5fbebc"'),
    "the hero has no halo layer behind the figure (APP-UI-OVERALL-2: the halo now carries the engraved meander ring)");
  assert.ok(/\.hero-halo\{[^}]*border:2px solid #eec96f/.test(css),
    "the hero halo is not a gold ring");
});
