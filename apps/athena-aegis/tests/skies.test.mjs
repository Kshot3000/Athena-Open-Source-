// SKIES-1: a chosen sky takes the place of the real hour's light and nothing else.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { PLAIN, easeSky, readSky } from "../ui/sky-hour.mjs";
import { HOME_SKY_KEY, SKIES, skyNamed, under } from "../ui/skies.mjs";
import { SETTINGS } from "../ui/privacy.mjs";

const hour = async iso => (await readSky({ place: () => ({ name: "Chicago", lat: 41.88, lon: -87.63, zone: "America/Chicago" }), now: () => new Date(iso) }))();
test("without a choice the sky is the real one, untouched", async () => {
  const real = await hour("2026-12-23T22:28:00Z");
  assert.deepEqual(under(real, "outside"), { ...real, aurora: 0, river: 0 }); assert.deepEqual(under(real, "constructor"), under(real, "outside"));
  assert.equal(skyNamed(null).id, "outside"); assert.equal(skyNamed("<b>").id, "outside"); assert.ok(SETTINGS.includes(HOME_SKY_KEY));
});
test("a chosen sky looks the same at every hour and keeps the real Moon", async () => {
  const [noon, night] = [await hour("2026-12-23T18:00:00Z"), await hour("2026-12-24T03:30:00Z")];
  for (const { id } of SKIES.slice(1)) {
    const a = under(noon, id), b = under(night, id);
    for (const part of ["low", "blush", "high", "sun", "stars", "aurora", "river"]) assert.deepEqual(a[part], b[part], `${id} ${part}`);
    for (const part of ["lit", "alt", "az", "face", "name", "phase"]) assert.deepEqual(b[part], night[part], `${id} ${part}`);
    assert.equal(a.moon, 0, "down is down"); assert.equal(b.moon, 1);
    assert.ok(existsSync(new URL(`../ui/assets/skies/${id}.webp`, import.meta.url)), id);
  }
  assert.deepEqual([under(night, "aurora").aurora, under(night, "milkyway").river, under(night, "night").aurora + under(night, "night").river], [1, 1, 0]);
  assert.ok(under(night, "sunset").low[0] > .3 && under(night, "night").low[0] === 0);
});
test("one sky turns into the next without a jump", async () => {
  const to = under(await hour("2026-12-24T03:30:00Z"), "aurora"), half = easeSky(PLAIN, to, .5);
  assert.equal(half.aurora, .5); assert.equal(easeSky(half, { ...to, aurora: 0, river: 1 }, .5).river, .5);
  const olympus = readFileSync(new URL("../ui/olympus.mjs", import.meta.url), "utf8"); assert.match(olympus, /hour\.aurora \?\? 0\) - hourNow\.aurora/, "a change of only the aurora is eased as well");
});
