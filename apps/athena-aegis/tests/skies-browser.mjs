// SKIES-1 browser proof: every sky that can be picked is drawn, and every word
// of the home screen stays easy to read on it; picking one changes the screen
// at once and is kept; without a choice it is the real one, as before.
// Usage: NODE_PATH=$(npm root -g) node tests/skies-browser.mjs [folder] [pictures]
// "pictures" also writes the small pictures of the page (ui/assets/skies).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { faintest } from "./faintest.mjs";
import { PHONE, launch } from "./view-harness.mjs";
import { SKIES } from "../ui/skies.mjs";

const out = process.argv[2] ?? "/tmp/skies", pictures = process.argv[3] === "pictures";
const app = await launch(out, { native: () => { throw new Error("Not in this stand-in"); } });
const at = iso => `(() => { const D = Date, off = D.parse(${JSON.stringify(iso)}) - D.now(); globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } }; })()`;
const start = async (storage = {}, iso = "2026-12-24T03:30:00Z", more = {}) => {
  const opened = await app.open({ viewport: { width: 1396, height: 889 }, timezoneId: "America/Chicago", reducedMotion: "reduce", ...more }, { storage: { "athena.tour": "done", ...storage }, init: at(iso) });
  if (!more.isMobile) await opened.page.waitForFunction(() => document.querySelector("#olympus").dataset.night === "alive" && document.querySelector(".oly-moon").title);
  await opened.page.waitForTimeout(600); return opened;
};
/** The mean colour of the free sky left of the orb and right of it. */
const colour = async page => {
  const picture = (await page.screenshot({ clip: { x: 260, y: 60, width: 1130, height: 440 } })).toString("base64");
  return page.evaluate(async picture => { const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), c => c.charCodeAt(0))], { type: "image/png" })), canvas = new OffscreenCanvas(image.width, image.height), pen = canvas.getContext("2d"); pen.drawImage(image, 0, 0); const { data } = pen.getImageData(0, 0, image.width, image.height), sum = [0, 0, 0]; for (let i = 0; i < data.length; i++) if (i % 4 < 3) sum[i % 4] += data[i]; return sum.map(n => n / data.length * 4); }, picture);
};
try {
  // Noon outside: a chosen sky does not care, and the row says which one it is.
  const noon = "2026-12-23T18:00:00Z", faint = {};
  await Promise.all(SKIES.map(async ({ id, name }, turn) => {
    await new Promise(done => setTimeout(done, turn * 500));
    const { page, shot, errors, context } = await start({ "athena.home.sky.v1": id }, id === "outside" ? pictures ? "2026-12-23T23:05:00Z" : undefined : noon);
    assert.equal(await page.textContent("#sky-now"), name); await shot(id);
    if (pictures) {
      const sheet = await page.addStyleTag({ content: "body *{visibility:hidden!important}#oly-night{visibility:visible!important}" }); await page.waitForTimeout(200);
      const png = `${out}/bare-${id}.png`; await page.screenshot({ path: png, clip: { x: 500, y: 60, width: 896, height: 504 } });
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-vf", "scale=480:270:flags=lanczos", "-quality", "82", fileURLToPath(new URL(`../ui/assets/skies/${id}.webp`, import.meta.url))]);
      await sheet.evaluate(node => node.remove());
    }
    faint[id] = (await faintest(page))[0]; assert.deepEqual(errors, [], id); await context.close();
  }));
  console.log(Object.entries(faint).map(([id, { words, contrast }]) => `${id}: ${contrast} (${words})`).join(", "));
  for (const [id, { words, contrast }] of Object.entries(faint)) assert.ok(contrast >= 4.5, `${id}: "${words}" has a contrast of ${contrast}`);

  // Picked by hand: the screen changes behind the page, and the choice is kept.
  const { page, shot, errors, context } = await start(), seen = [];
  assert.equal(await page.textContent("#sky-now"), "Like outside");
  await page.evaluate(() => document.querySelector("#nav-skies").click()); await page.waitForSelector("#skies[open]");
  await page.waitForFunction(() => [...document.querySelectorAll("#skies img")].length === 6 && [...document.querySelectorAll("#skies img")].every(image => image.naturalWidth)); await shot("page");
  for (const { id } of SKIES.slice(1)) {
    await page.click(`#skies label:has([value=${id}])`); await page.click("[data-skies=close]"); await page.waitForTimeout(500);
    seen.push(await colour(page)); await page.evaluate(() => document.querySelector("#nav-skies").click());
  }
  assert.ok(seen[2][1] > seen[0][1] + 4, `the northern lights are green: ${seen}`); assert.ok(seen[4][0] > seen[0][0] + 10, `the sunset is red: ${seen}`);
  assert.equal(await page.isChecked("#skies [value=sunset]"), true); await page.click("[data-skies=close]");
  const ask = async (words, answer) => { const count = await page.locator("#messages .message-athena").count(); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(count => document.querySelectorAll("#messages .message-athena").length > count, count); assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1).textContent), answer); };
  await ask("put the northern lights behind you", /“Northern lights” now/); assert.equal(await page.textContent("#sky-now"), "Northern lights");
  await ask("change the sky", /Press a sky here/); assert.equal(await page.isChecked("#skies [value=aurora]"), true); await page.click("[data-skies=close]");
  assert.equal(await page.evaluate(() => Object.entries(localStorage).find(([key]) => key.endsWith("athena.home.sky.v1"))[1]), "aurora");
  assert.deepEqual(errors, []); await context.close();

  // German, narrow.
  const german = await start({ "athena.language.v1": "de" }, undefined, { viewport: { width: 700, height: 760 } }); await german.page.evaluate(() => document.querySelector("#nav-skies").click()); await german.page.waitForTimeout(500); await german.shot("german");
  for (const cut of await german.page.$$eval("#skies label", all => all.map(node => node.scrollWidth > node.clientWidth + 1))) assert.equal(cut, false); await german.context.close();
  // PHONE-SKY-1: a phone shows a still picture of the hour outside, and of the sky picked in Settings.
  const phone = await start({}, "2026-12-23T22:28:00Z", PHONE), sky = name => phone.page.waitForFunction(want => document.querySelector("#olympus").dataset.sky === want, name);
  await sky("sunset"); await phone.shot("phone-sunset"); const least = (await faintest(phone.page))[0]; assert.ok(least.contrast >= 4.5, JSON.stringify(least));
  await phone.page.evaluate(() => document.querySelector("#nav-skies").click()); await phone.page.waitForSelector("#skies[open]"); await phone.page.waitForTimeout(400); await phone.shot("phone-skies");
  await phone.page.locator("#skies label", { has: phone.page.locator("[value=aurora]") }).click(); await sky("aurora");
  assert.deepEqual(phone.errors, []); await phone.context.close();
  console.log("skies: ok");
} finally { await app.close(); }
