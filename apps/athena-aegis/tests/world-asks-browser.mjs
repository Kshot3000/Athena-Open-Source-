// WORLD-ASK-1 browser proof, in the real page: World's layers asked for in the chat open World,
// are answered in words there, and the answer stands in the chat. The sources are stand-ins;
// WORLD_FEEDS=<folder> reads saved answers of the real ones instead, for pictures.
// Usage: NODE_PATH=$(npm root -g) node tests/world-asks-browser.mjs [folder]
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const real = process.env.WORLD_FEEDS, now = Date.now();
const plane = (hex, flight, lat, lon) => ({ hex, flight, t: "A320", lat, lon, alt_baro: 31000, gs: 440, track: 90, seen_pos: 1, type: "adsb_icao", version: 2, nic: 8, nac_p: 9 });
const FEEDS = {
  aircraft: ({ latitude: lat, longitude: lon }) => ({ now, ac: [plane("a00001", "TEST1", lat + 0.2, lon), plane("a00002", "TEST2", lat + 2, lon)] }),
  aurora: () => ({ "Forecast Time": new Date(now).toISOString(), coordinates: [[212, 65, 42], [20, 70, 12]] }),
  advice: () => [["Mexico", 2, "Exercise Increased Caution"], ["Mali", 4, "Do Not Travel"], ["Japan", 1, "Exercise Normal Precautions"]].map(([land, level, says]) => ({ Title: `${land} - Level ${level}: ${says}`, Summary: "<p>Because of crime.</p>", Updated: "2026-11-03T00:00:00" })),
  stability: () => [{}, [{ country: { value: "Mexico" }, date: "2024", value: 22 }, { country: { value: "Japan" }, date: "2024", value: 88 }]],
};
const asked = [];
const native = (command, args = {}) => {
  if (command !== "world_feed") throw new Error("Not in this stand-in");
  asked.push(args);
  const kept = real && existsSync(`${real}/${args.id}`) ? readFileSync(`${real}/${args.id}`, "utf8") : FEEDS[args.id] ? JSON.stringify(FEEDS[args.id](args)) : null;
  if (kept === null) throw new Error("Not in this stand-in");
  return { text: kept, fetched_at: now, stale: false, note: "" };
};
const place = JSON.stringify({ name: "Chicago", region: "Illinois", country: "United States", code: "US", lat: 41.88, lon: -87.63, zone: "America/Chicago" });
const app = await launch(process.argv[2] ?? "/tmp/world-asks", { native, args: real ? ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--disable-3d-apis"] });
try {
  for (const [size, options] of [["desktop", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size)) {
    const { page, shot, errors } = await app.open(options, { storage: { "athena.world.sources.v6": "allowed", "athena.now.place.v1": place } });
    const ask = async (words, answer, name) => {
      await page.evaluate(words => { const box = document.querySelector("#prompt"); box.value = words; box.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#composer").requestSubmit(); }, words);
      await page.waitForFunction(([source, flags]) => new RegExp(source, flags).test(document.querySelector("#world [data-w=caption]").textContent), [answer.source, answer.flags], { timeout: real ? 90_000 : 15_000 })
        .catch(async error => { await shot(`${size}-wrong`); console.log(words, "=>", await page.textContent("#world [data-w=caption]")); throw error; });
      await page.waitForTimeout(real ? 6000 : 100); if (name !== "cancun") assert.ok(await page.isVisible("#world [data-w=caption]"), `${words}: her words are on screen`); await shot(`${size}-${name}`);
      await page.evaluate(() => document.querySelector("#world").close()); await page.waitForTimeout(300);
      assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent), answer, `${words}: in the chat`);
    };
    await ask("show undersea cables", /undersea cables from OpenStreetMap, about [\d,]+ kilometres/, "cables");
    await ask("what planes are flying over me", /adsb\.lol hears [\d,]+ aircraft in the air within 460 kilometres of Chicago right now/, "planes");
    const at = asked.findLast(each => each.id === "aircraft"); assert.deepEqual([Math.round(at.latitude), Math.round(at.longitude)], [42, -88], "asked around the owner's town");
    const on = id => page.evaluate(id => document.querySelector(`#world [data-w=layer-${id}] input`).checked, id);
    assert.deepEqual([await on("cables"), await on("aircraft")], [false, true], "one asked layer at a time");
    await ask("can I see the northern lights tonight?", /NOAA sees almost no chance of the northern lights over Chicago/, "northern-lights");
    await ask("is it safe to go to Cancun?", /Cancun is in Mexico\. US travel advice: level \d of 4/, "cancun");
    await ask("which countries are dangerous", /says not to travel to \d+ countr(?:y|ies), shown in red: .*Mali/, "dangerous");
    assert.deepEqual(errors, []);
    if (!real) await shot(`${size}-chat`);
    await page.close();
  }
  console.log("Asked for in the chat, World opens the layer, says what it shows, and the answer stays in the chat.");
} finally { await app.close(); }
