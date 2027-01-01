// WEATHER-REAL-1 browser proof: whole conversations about the weather as they are really held, on a PC
// and on a phone. The forecast is a made-up sample, so this proves the wiring and not the live source.
// Usage: NODE_PATH=$(npm root -g) node tests/weather-real-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

// Tuesday, January 5 2027, 10:05 in the morning, in Chicago.
const NOW = Date.parse("2027-01-05T10:05:00-06:00") / 1000, midnight = Date.parse("2027-01-05T00:00:00-06:00") / 1000;
const clock = `{const Real=Date,shift=${NOW * 1000}-Real.now();globalThis.Date=class extends Real{constructor(...a){super(...(a.length?a:[Real.now()+shift]));}static now(){return Real.now()+shift;}};}`;
const town = (name, admin1, latitude, longitude, timezone) => ({ name, admin1, latitude, longitude, timezone, country_code: "US", country: "United States" });
const TOWNS = { chicago: town("Chicago", "Illinois", 41.9, -87.6, "America/Chicago"), phoenix: town("Phoenix", "Arizona", 33.4, -112.1, "America/Phoenix") };
// [high, low, code, chance] in Celsius, from Tuesday on.
const DAYS = [[12, 5, 61, 70], [10, 4, 3, 10], [6, -4, 3, 0], [9, 2, 1, 5], [15, 4, 2, 10], [17, 8, 63, 80], [13, 5, 3, 15]], H = [...Array(168).keys()], D = [0, 1, 2, 3, 4, 5, 6];
const rain = i => { const d = Math.floor(i / 24), h = i % 24; return d === 0 && h >= 7 && h < 13 ? 75 : d === 5 && h >= 8 && h < 15 ? 80 : Math.min(DAYS[d][3], 15); };
const forecast = warm => { const add = warm ? 12 : 0, MID = midnight + (warm ? 3600 : 0), temp = i => { const [high, low] = DAYS[Math.floor(i / 24)]; return add + low + (high - low) * Math.max(0, Math.sin((i % 24 - 6) / 14 * Math.PI)); }; return { utc_offset_seconds: warm ? -25_200 : -21_600,
  current: { time: NOW, temperature_2m: 8 + add, apparent_temperature: 5 + add, relative_humidity_2m: 82, weather_code: warm ? 0 : 61, wind_speed_10m: 14, is_day: 1 },
  hourly: { time: H.map(i => MID + i * 3600), temperature_2m: H.map(temp), precipitation_probability: H.map(i => (warm ? 0 : rain(i))), weather_code: H.map(i => (warm ? 0 : rain(i) > 50 ? 61 : 3)), wind_speed_10m: H.map(() => 12), relative_humidity_2m: H.map(() => 60) },
  daily: { time: D.map(d => MID + d * 86_400), weather_code: DAYS.map(d => (warm ? 0 : d[2])), temperature_2m_max: DAYS.map(d => d[0] + add), temperature_2m_min: DAYS.map(d => d[1] + add), precipitation_probability_max: DAYS.map(d => (warm ? 0 : d[3])), sunrise: D.map(d => MID + d * 86_400 + 26_900), sunset: D.map(d => MID + d * 86_400 + 63_400), uv_index_max: D.map(() => 3), wind_speed_10m_max: D.map(() => 20), wind_gusts_10m_max: D.map(() => 28), precipitation_sum: DAYS.map(d => (!warm && d[3] > 50 ? 8 : 0)), snowfall_sum: D.map(() => 0) } }; };
const TALKS = {
  bbq: [["im having a bbq saturday afternoon will it be dry", /^Yes, it looks dry in Chicago, Illinois on Saturday/], ["what about sunday instead", /^No, rain .*on Sunday/], ["which day is better", /^Saturday looks better in Chicago/], ["how hot will it get saturday", /^The high in Chicago, Illinois on Saturday is 59°/]],
  rain: [["will it rain this weekend", /^Yes, rain is likely .*around 8 AM on Sunday/], ["what time", /^Rain is likely .*from about 8 AM on Sunday/], ["how much", /of rain in Chicago, Illinois this weekend/], ["do i need an umbrella today", /^Yes, take an umbrella/], ["what about tomorrow", /^You don't need an umbrella/]],
  coats: [["do my kids need coats for school tomorrow", /^Yes, .*tomorrow it is between/], ["will the roads be icy tomorrow morning", /stays above freezing|frost on the ground is possible/], ["do i need sunscreen", /UV index in Chicago/], ["weather tomorrow morning in celsius", /^Tomorrow morning in Chicago, Illinois: .*°C/]],
  away: [["im flying to phoenix on friday whats the weather going to be", /^Friday in Phoenix, Arizona: clear, high 70°/], ["do i need a jacket", /^(?:A light one|Yes, take one|No, you can).*Phoenix, Arizona on Friday/], ["whats the weather in phoenix", /in Phoenix, Arizona with clear skies.*0% chance of rain\./], ["is it hotter than here", /^Phoenix, Arizona is \d+° warmer right now/]],
};
const asked = [], app = await launch(process.argv[2] ?? "/tmp/weather-real", { answer: said => { asked.push(said); return "From her model."; }, native: (command, args) => {
  if (command !== "now_feed") throw new Error("Not in this stand-in");
  const value = args.kind === "place" ? { results: [TOWNS[String(args.query).toLowerCase()] ?? TOWNS.chicago] } : args.kind === "weather" ? forecast(args.latitude < 35) : null; if (!value) throw new Error("no answer");
  return { text: JSON.stringify(value), fetched_at: NOW * 1000, stale: false, note: "" };
} });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size).map(async ([size, options]) => {
    for (const [name, lines] of Object.entries(TALKS)) {
      const { page, errors, shot, say, context } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { init: clock, storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: false }), "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "allow" }) } });
      for (const [ask, want] of lines) {
        const seen = await page.locator("#messages .message-athena").count(); await say(ask);
        const got = () => page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.replace(/\s+/g, " ").trim() ?? "");
        await page.waitForFunction(seen => { const all = document.querySelectorAll("#messages .message-athena .message-content"); return all.length > seen && !/^Looking that up/.test(all[all.length - 1].textContent.trim()); }, seen, { timeout: 15000 });
        assert.match(await got(), want, `${size}, ${name}: ${ask}`);
        if (await page.locator("#now[open]").count()) { await page.waitForTimeout(300); await shot(`${size}-${name}-page`); await page.evaluate(() => document.querySelector("#now").close()); }
      }
      assert.deepEqual(await tooWide(page, "#messages .message"), [], `${size}: nothing past the edge`); await shot(`${size}-${name}`);
      assert.deepEqual(errors, []); await context.close();
    }
  }));
  assert.deepEqual(asked, [], "her model was not asked"); console.log("Weather as it is asked in real life: every check passed");
} finally { await app.close(); }
