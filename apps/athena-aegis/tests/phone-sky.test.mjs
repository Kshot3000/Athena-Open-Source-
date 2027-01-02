// PHONE-SKY-1: a phone shows the sky of its own hour, or the one that was picked, as a still picture.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import { PHONE_SKIES, WIDE, createPhoneSky, stillOf } from "../ui/phone-sky.mjs";
import { SKIES } from "../ui/skies.mjs";

const at = path => new URL(`../ui/${path}`, import.meta.url);

test("every sky has its picture, and none is heavy", () => {
  for (const { id } of SKIES) assert.ok(id === "outside" || PHONE_SKIES.includes(id), id);
  for (const name of PHONE_SKIES) for (const kind of ["phone", "wide"]) assert.ok(statSync(at(`assets/olympus/${kind}-${name}.webp`)).size < 110_000, `${kind} ${name}`);
  // The first picture is the one index.html asks for early.
  assert.match(readFileSync(at("index.html"), "utf8"), /phone-night\.webp" media="\(max-width:820px\)"/);
});

test("the hour outside picks the picture, unless one was picked", () => {
  const seen = (sunAlt, morning) => stillOf("outside", { sunAlt, morning });
  assert.deepEqual([seen(40, true), seen(0, true), seen(0, false), seen(-9, false), seen(-9, true), seen(-30, false)], ["day", "dawn", "sunset", "dusk", "dusk", "night"]);
  assert.equal(stillOf("aurora", { sunAlt: 40 }), "aurora");
  assert.equal(stillOf("night", { sunAlt: 40 }), "night");
  assert.equal(stillOf("outside"), "night");
});

const page = () => ({ dataset: {}, style: { set: [], setProperty(name, value) { this.set.push(value); } } });

test("one goes over into the next through the night, and only the last wish counts", async () => {
  const root = page(), asked = [], show = createPhoneSky(root, { load: async url => { asked.push(url); }, wait: async () => { assert.equal(root.dataset.sky, undefined, "the old one is gone before the new one comes"); } });
  await show("night"); assert.deepEqual(asked, [], "the night is there already");
  await show("sunset"); assert.equal(root.dataset.sky, "sunset");
  await show("sunset"); assert.equal(asked.length, 1);
  await Promise.all([show("dusk"), show("aurora")]); assert.equal(root.dataset.sky, "aurora");
  await show("night"); assert.equal(root.dataset.sky, undefined);
});

test("a picture that does not come leaves the night, and is asked for again", async () => {
  let works = false;
  const root = page(), show = createPhoneSky(root, { load: async () => { if (!works) throw new Error("no"); }, wait: async () => {} });
  await show("day"); assert.equal(root.dataset.sky, undefined);
  works = true; await show("day"); assert.equal(root.dataset.sky, "day");
});

// WIDE-SKY-1: a tablet on its side and a phone held sideways get the whole mountain, and the look says so too.
test("where there is room the wide picture is read, and both are named for a turn of the screen", async () => {
  const root = page(), asked = [], show = createPhoneSky(root, { load: async url => { asked.push(url); }, wide: () => true, wait: async () => {} });
  await show("dusk");
  assert.deepEqual(asked, ["./assets/olympus/wide-dusk.webp"]);
  assert.deepEqual(root.style.set, ['url("./assets/olympus/phone-dusk.webp")', 'url("./assets/olympus/wide-dusk.webp")']);
  assert.ok(readFileSync(new URL("../ui/olympus.css", import.meta.url), "utf8").includes(`@media ${WIDE}{`));
});
