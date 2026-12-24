// CHESS-LINE-1 browser proof: moves typed faster than the pieces slide are played in the order they
// were typed, a wrong one stops the rest and stays in the field; and the physics playground says
// that everything is back once time has been turned back.
// Usage: NODE_PATH=$(npm root -g) node tests/quick-moves-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/quick-moves", { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const { page, errors, shot } = await app.open(DESKTOP, {});
  const open = async id => { await page.evaluate(id => document.getElementById(`nav-${id}`).click(), id); await page.waitForSelector(`#${id}[open]`); };
  const type = words => page.evaluate(words => { const field = document.querySelector("#chess [data-chess=say]"); field.value = words; field.form.requestSubmit(); return field.value; }, words);
  const played = () => page.evaluate(() => [...document.querySelectorAll("#chess [data-chess=moves] li")].map(li => li.innerText.replace(/\s+/g, " ").trim()).join(" "));
  const until = (what, more) => page.waitForFunction(what, more, { timeout: 60_000, polling: 100 });

  await open("chess"); await page.evaluate(() => document.querySelector("#chess [data-side=both]").click()); await page.waitForTimeout(2500);
  for (const move of ["e4", "e5", "Nf3", "Nc6", "Bb5"]) { await type(move); await page.waitForTimeout(90); }
  await until(() => /Bb5/.test(document.querySelector("#chess [data-chess=moves]").innerText)); console.log("quick:", await played());
  assert.match((await played()).replace(/[^\w ]/g, " ").replace(/\s+/g, " "), /e4.*e5.*Nf3.*Nc6.*Bb5/); await page.waitForTimeout(900);
  // A move that is none stops the ones behind it, and stands in the field to be put right.
  for (const move of ["a6", "Ba9", "d6"]) { await type(move); await page.waitForTimeout(60); }
  await until(() => document.querySelector("#chess [data-chess=say]").value === "Ba9"); await page.waitForTimeout(700); assert.match(await played(), /a6/); assert.doesNotMatch(await played(), /d6/); await shot("chess");
  await page.evaluate(() => document.querySelector("#chess [data-chess=close]").click()); await page.waitForTimeout(700);

  await open("physics"); await page.waitForTimeout(3000); const press = what => page.evaluate(what => document.querySelector(`#physics [data-physics=${what}]`).click(), what);
  await press("act"); await until(() => parseInt(document.querySelector("#physics [data-physics=readout]").textContent) > 25); await shot("temple-down");
  await press("back"); await until(() => document.querySelector("#physics [data-physics=status]").textContent === "Everything is back in its place."); assert.equal(await page.textContent("#physics [data-physics=readout]"), ""); await shot("temple-back");
  assert.deepEqual(errors, []); console.log("quick moves: all passed");
} finally { await app.close?.(); }
