// WEATHER-ASK-2 browser proof: which day, warmer or colder, and two towns, asked in the chat on a PC
// and on a phone. The forecast is a made-up sample, so this proves the wiring and not the live source.
// Usage: NODE_PATH=$(npm root -g) node tests/weather-days-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const TOWNS = { Dallas: { name: "Dallas", latitude: 32.8, longitude: -96.8, country_code: "US", admin1: "Texas", country: "United States", timezone: "America/Chicago" }, Phoenix: { name: "Phoenix", latitude: 33.4, longitude: -112.1, country_code: "US", admin1: "Arizona", country: "United States", timezone: "America/Phoenix" } };
const start = Math.floor(Date.now() / 86_400_000) * 86_400, now = Math.floor(Date.now() / 1000), H = Array.from({ length: 168 }, (_, i) => i), D = [0, 1, 2, 3, 4, 5, 6];
const forecast = base => ({ utc_offset_seconds: 0, current: { time: now, temperature_2m: base, apparent_temperature: base, relative_humidity_2m: 40, weather_code: 3, wind_speed_10m: 9, is_day: 1 },
  hourly: { time: H.map(i => start + i * 3600), temperature_2m: H.map(i => base + 5 * Math.sin((i % 24 - 9) / 12 * Math.PI) + Math.floor(i / 24)), precipitation_probability: H.map(i => (i >= 58 && i < 66 ? 75 : 5)), weather_code: H.map(i => (i >= 58 && i < 66 ? 63 : i >= 72 && i < 96 ? 0 : 3)), wind_speed_10m: H.map(() => 12), relative_humidity_2m: H.map(() => 45) },
  daily: { time: D.map(d => start + d * 86_400), weather_code: [3, 3, 63, 0, 3, 3, 3], temperature_2m_max: D.map(d => base + 5 + d * 2), temperature_2m_min: D.map(d => base - 5 + d * 2), precipitation_probability_max: [5, 5, 75, 5, 5, 5, 5], sunrise: D.map(d => start + d * 86_400 + 25_000), sunset: D.map(d => start + d * 86_400 + 62_000), uv_index_max: D.map(() => 3), wind_speed_10m_max: D.map(() => 20), wind_gusts_10m_max: D.map(() => 30), precipitation_sum: D.map(d => (d === 2 ? 9 : 0)), snowfall_sum: D.map(() => 0) } });
const day = n => new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format((start + n * 86_400) * 1000), asked = [];
const app = await launch(process.argv[2] ?? "/tmp/weather-days", { answer: said => { asked.push(said); return "From her model."; }, native: (command, args) => {
  if (command !== "now_feed") throw new Error("Not in this stand-in");
  const value = args.kind === "place" ? { results: [TOWNS[args.query] ?? TOWNS.Dallas] } : args.kind === "weather" ? forecast(args.latitude > 33 ? 20 : 12) : null; if (!value) throw new Error("no answer");
  return { text: JSON.stringify(value), fetched_at: Date.now(), stale: false, note: "" };
} });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { page, errors, shot, say, context } = await app.open({ ...options, timezoneId: "UTC", reducedMotion: "reduce" }, { storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: false }), "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "allow" }) } });
    const answered = words => page.waitForFunction(words => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(words), words, { timeout: 8000 }).catch(async () => { throw new Error(`${words} / said: ${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent)}`); });
    for (const [ask, want] of [["when is the next sunny day", `looks like ${day(3)}`], ["which days will it rain", `Rain is likely in Dallas, Texas on ${day(2)}`], ["hottest day this week", `is ${day(6)}: up to 84°`], ["will it be warmer tomorrow", "Yes, warmer in Dallas, Texas tomorrow"], ["will it get above 90 this week", "No, it does not get above 90°"]]) { await say(ask); await answered(want); }
    await shot(`${size}-answer`);
    await say("is it warmer in Dallas or Phoenix"); await page.waitForSelector("#now[open]");
    await page.waitForFunction(() => document.querySelectorAll("#now .now-temp").length === 2);
    await answered("Phoenix, Arizona is 14° warmer right now."); await page.waitForTimeout(600); await shot(`${size}-two`);
    const wide = await page.evaluate(() => [...document.querySelectorAll("#now *, #messages *")].filter(node => !node.closest(".now-rail") && node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).map(node => `${node.tagName}.${node.className}<${node.parentElement?.className}`));
    assert.deepEqual(wide, [], `${size}: nothing past the edge`);
    assert.deepEqual(asked, [], "her model was not asked"); assert.deepEqual(errors, []); await context.close();
  }));
  console.log("Weather across the days and two towns: PC and phone pass");
} finally { await app.close(); }
