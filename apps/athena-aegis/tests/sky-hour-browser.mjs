// SKY-HOUR-1 browser proof: at sunset, at dusk, by day and at night every
// word of the home screen stays easy to read over the sky; the Moon stands in
// the free sky above Athena, says its phase and opens Night sky close up; and
// it is not there in a narrow window, in a chat or when it is down.
// Usage: NODE_PATH=$(npm root -g) node tests/sky-hour-browser.mjs [output-folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";
import { openPage } from "./open-ability.mjs";

const out = process.argv[2] ?? "/tmp/sky-hour";
const app = await launch(out, { native: () => { throw new Error("Not in this stand-in"); } });
/** The app at another moment: only the date is moved, every timer runs as usual. */
const at = iso => `(() => { const D = Date, off = D.parse(${JSON.stringify(iso)}) - D.now(); globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } }; })()`;
const start = async (iso, { width = 1396, height = 889, storage = {}, ...more } = {}) => {
  const opened = await app.open({ viewport: { width, height }, timezoneId: "America/Chicago", reducedMotion: "reduce", ...more }, { storage: { "athena.tour": "done", ...storage }, init: at(iso) });
  await opened.page.waitForFunction(() => document.querySelector("#olympus").dataset.night === "alive" && document.querySelector(".oly-moon").title);
  await opened.page.waitForTimeout(600);
  return opened;
};
const moon = page => page.$eval(".oly-moon", node => { const r = node.getBoundingClientRect(); return node.hidden ? null : { words: node.title, name: node.getAttribute("aria-label"), x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2.6 }; });

/** How bright the gold greeting is on the screen: it is painted through its letters, so its colour says nothing. */
async function gold(page) {
  const box = await page.locator("#athena-greeting-line").boundingBox(), picture = (await page.screenshot({ clip: box })).toString("base64");
  return page.evaluate(async picture => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), c => c.charCodeAt(0))], { type: "image/png" }));
    const canvas = new OffscreenCanvas(image.width, image.height), pen = canvas.getContext("2d"); pen.drawImage(image, 0, 0);
    const { data } = pen.getImageData(0, 0, image.width, image.height), red = [];
    for (let i = 0; i < data.length; i += 4) red.push(data[i]);
    return red.sort((a, b) => b - a)[Math.floor(red.length * .03)];
  }, picture);
}

/** The least contrast of any word on the home screen with what is right behind it: the sky and its own soft shadow. */
async function faintest(page) {
  const words = await page.evaluate(() => {
    const all = [...document.querySelectorAll(".oly-name,.oly-under *")].filter(n => [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && n.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && getComputedStyle(n).backgroundClip !== "text");
    const found = all.map(n => { const range = document.createRange(); range.selectNodeContents(n); const r = range.getBoundingClientRect(); return { words: n.textContent.trim().slice(0, 30), colour: getComputedStyle(n).color, x: r.x, y: r.y, w: r.width, h: r.height }; }).filter(r => r.w && r.h);
    const sheet = new CSSStyleSheet(); sheet.replaceSync(".oly-name,.oly-under *{color:transparent!important;-webkit-text-fill-color:transparent!important}"); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return found;
  });
  await page.waitForTimeout(300);
  const picture = (await page.screenshot()).toString("base64");
  return page.evaluate(async ({ words, picture }) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), c => c.charCodeAt(0))], { type: "image/png" }));
    const canvas = new OffscreenCanvas(image.width, image.height), pen = canvas.getContext("2d", { willReadFrequently: true }); pen.drawImage(image, 0, 0);
    const light = ([r, g, b]) => { const [x, y, z] = [r, g, b].map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * x + .7152 * y + .0722 * z; };
    return words.map(word => {
      const { data } = pen.getImageData(Math.round(word.x), Math.round(word.y), Math.max(1, Math.round(word.w)), Math.max(1, Math.round(word.h))), under = [];
      for (let i = 0; i < data.length; i += 4) under.push(light([data[i], data[i + 1], data[i + 2]]));
      under.sort((a, b) => a - b);
      const own = light((word.colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)), behind = under[Math.floor(under.length * .9)];
      return { words: word.words, contrast: Number(((Math.max(own, behind) + .05) / (Math.min(own, behind) + .05)).toFixed(1)) };
    }).sort((a, b) => a.contrast - b.contrast);
  }, { words, picture });
}

try {
  const faint = {};
  const moments = { sunrise: "2026-12-23T13:15:00Z", day: "2026-12-23T18:00:00Z", sunset: "2026-12-23T22:28:00Z", dusk: "2026-12-23T23:10:00Z", night: "2026-12-24T03:30:00Z" };
  const seen = {};
  await Promise.all(Object.entries(moments).map(async ([name, iso], turn) => {
    await new Promise(done => setTimeout(done, turn * 700));
    const { page, errors, context, shot } = await start(iso);
    seen[name] = await moon(page); await shot(name); assert.ok(await gold(page) > 190, `${name}: the greeting is gold`); faint[name] = (await faintest(page))[0];
    assert.deepEqual(errors, [], name); await context.close();
  }));
  console.log(Object.entries(faint).map(([name, { words, contrast }]) => `${name}: ${contrast} (${words})`).join(", "));
  for (const [name, { words, contrast }] of Object.entries(faint)) assert.ok(contrast >= 4.5, `${name}: "${words}" has a contrast of ${contrast}`);

  // The full Moon of December 2026 comes up at sunset, is high in the night and down at noon.
  assert.equal(seen.day, null); assert.equal(seen.night.words, "Full Moon. See it up close"); assert.equal(seen.night.name, seen.night.words);
  assert.ok(seen.night.y < seen.dusk.y - 40, "it climbs");

  // Above her, in the window, on no star; a press opens it close up.
  const evening = await start(moments.dusk), { page } = evening, here = await moon(page);
  const crowd = await page.$$eval(".oly-name", all => all.map(n => n.getBoundingClientRect()).filter(r => r.width).map(r => [r.left, r.top, r.right, r.bottom]));
  for (const [left, top, right, bottom] of crowd) assert.ok(Math.hypot(Math.max(left - here.x, 0, here.x - right), Math.max(top - here.y, 0, here.y - bottom)) > here.r, "the Moon lies on no word");
  assert.ok(here.x + here.r < 1396 && here.y - here.r > 0);
  await page.click(".oly-moon"); await page.waitForSelector("#sky[open]");
  await page.waitForFunction(() => /Moon/.test(document.querySelector("#sky").textContent) && /Step back/.test(document.querySelector("#sky").textContent));
  await page.click("#sky [data-frame=back]"); await page.waitForFunction(() => !document.querySelector("#sky").open);
  // (Esc first steps back from the Moon to the whole sky, as in Night sky itself.)
  // On a page of cards the place to press goes with the home screen.
  await openPage(page, "play"); await page.waitForFunction(() => document.querySelector(".oly-moon").hidden);
  assert.deepEqual(evening.errors, []); await evening.context.close();

  // The place the owner chose in Night sky counts before the time zone: it is morning in Sydney.
  const sydney = await start("2026-12-23T18:30:00Z", { storage: { "athena.sky.place.v1": JSON.stringify({ name: "Sydney", lat: -33.87, lon: 151.2, zone: "Australia/Sydney" }) } });
  await sydney.shot("sydney"); assert.deepEqual(sydney.errors, []); await sydney.context.close();
  // German, and a window too narrow for her.
  const german = await start(moments.night, { locale: "de-DE" });
  await german.page.waitForFunction(() => document.querySelector(".oly-moon").title === "Vollmond. Sieh ihn dir aus der Nähe an"); await german.context.close();
  const narrow = await start(moments.sunset, { width: 1000, height: 760 }); assert.equal(await moon(narrow.page), null);
  const [least] = await faintest(narrow.page); console.log(`narrow window at sunset: ${least.contrast} (${least.words})`);
  assert.ok(least.contrast >= 4.5, `narrow: "${least.words}" has a contrast of ${least.contrast}`); await narrow.context.close();
  console.log("sky-hour: ok");
} finally { await app.close(); }
