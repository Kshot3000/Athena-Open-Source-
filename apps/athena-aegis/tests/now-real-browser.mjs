// NOW-REAL-1 browser proof: whole conversations about games, prices and headlines, on a PC and on a phone.
// Scores, prices and headlines are made-up samples, so this proves the wiring and not the live sources.
// Usage: NODE_PATH=$(npm root -g) node tests/now-real-browser.mjs [folder]
import assert from "node:assert/strict";
import * as F from "./now-fixtures.mjs";
import { answer as markets } from "./markets-fixtures.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

// Tuesday, January 5 2027, 10:05 in the morning, in Chicago.
const NOW = Date.parse("2027-01-05T10:05:00-06:00"), clock = `{const Real=Date,shift=${NOW}-Real.now();globalThis.Date=class extends Real{constructor(...a){super(...(a.length?a:[Real.now()+shift]));}static now(){return Real.now()+shift;}};}`;
const CITY = { Cowboys: ["6", "Dallas Cowboys", "002a5c"], Eagles: ["21", "Philadelphia Eagles", "06424d"], Giants: ["19", "New York Giants", "003c7f"] };
const side = (name, homeAway, score, winner) => ({ homeAway, winner, score, records: [{ type: "total", summary: "10-6" }], team: { id: CITY[name][0], displayName: CITY[name][1], shortDisplayName: name, name, abbreviation: name.slice(0, 3).toUpperCase(), color: CITY[name][2] } });
const game = (id, date, away, home, a, h) => ({ id, date: new Date(date).toISOString(), status: { type: { state: a ? "post" : "pre", completed: Boolean(a), shortDetail: a ? "Final" : "" } }, competitions: [{ broadcasts: a ? [] : [{ market: "national", names: ["FOX"] }], competitors: [side(home, "home", h, a < h), side(away, "away", a, a > h)] }] });
const events = [game("1", "2027-01-03T21:25:00Z", "Cowboys", "Eagles", 20, 24), game("2", "2027-01-09T21:30:00Z", "Cowboys", "Giants")];
const HEADS = ["Senate passes budget bill", "Storm closes roads in Denver", "New phone goes on sale", "Mayor opens new bridge", "Team wins final", "Museum finds lost painting", "Rain breaks record"];
const PRICES = { AAPL: ["Apple Inc.", 210, 207], TSLA: ["Tesla, Inc.", 310, 322], "USDEUR=X": ["USD/EUR", .9, .9, "EUR"], "EURUSD=X": ["EUR/USD", 1.1, 1.1, "USD"] };
const inTime = text => [[NOW / 1000 - 60, F.NOW / 1000 - 60], [NOW / 1000 - 5400, F.NOW / 1000 - 3 * 3600], [NOW / 1000 + 18_000, F.NOW / 1000 + 3 * 3600]].reduce((out, [now, old]) => out.replaceAll(String(old), String(now)), text);
function feed(kind, query = "") {
  if (kind === "teams") return { sports: [{ leagues: [{ teams: Object.entries(CITY).map(([name, [id, displayName, color]]) => ({ team: { id, displayName, shortDisplayName: name, name, color } })) }] }] };
  if (kind === "schedule") return { team: { recordSummary: "10-6", standingSummary: "2nd in NFC East", seasonSummary: "2026" }, events };
  if (kind === "scores" || kind === "day") return { events: /nfl/.test(query) ? events : [] };
  if (kind === "quote") { const [shortName, price, before, currency = "USD"] = PRICES[query] ?? [query, 100, 99]; return inTime(JSON.stringify(F.quote(query, price, before, { shortName, currency, ...(query.includes("=") && { instrumentType: "CURRENCY" }) }))); }
  if (kind === "crypto" || kind === "coin") return F.crypto;
  if (kind === "news" || kind === "search") return F.news(HEADS);
  if (kind === "place") return { results: [{ name: "Chicago", admin1: "Illinois", country: "United States", country_code: "US", latitude: 41.9, longitude: -87.6, timezone: "America/Chicago" }] };
  return markets(kind, query);
}
const TALKS = {
  game: [["did the cowboys win last week", /^The Eagles beat the Cowboys 24–20 on Sunday/], ["by how much", /^By 4 points: the Eagles beat/], ["how did they do this year", /^The Cowboys have 10 wins and 6 losses/], ["when is their next away game", /^Their next away game: the Cowboys at the Giants/], ["is that my time", /^That is your own time already: on Saturday, January 9 at 3:30/], ["remind me an hour before", /^I will remind you Saturday, January 9 at 2:30 pm: the Cowboys vs Giants game\./]],
  plan: [["put the next cowboys game on my calendar", /^It is on your calendar: Cowboys vs Giants game, on Saturday from 3:30 pm to 6:30 pm/], ["remind me when the cowboys play", /^I will remind you Saturday, January 9 at 3:30 pm/]],
  price: [["hows apple doing", /^Apple \(AAPL\) is at \$210\.00/], ["how much would 3 shares cost", /^3 Apple shares are worth \$630\.00/], ["convert that to euros", /^630 US dollars is/], ["and tesla", /^Tesla \(TSLA\) is at \$310\.00/], ["which one did better today", /^Apple did better: up 1\.45%\. Tesla is down 3\.73%/], ["i bought 10 shares at 200 how much have i made", /^You're up \$1,100\.00, or 55\.00%/], ["what was it last week", /over a week, between/, "#markets"]],
  list: [["how are my stocks doing", /^On your Markets list: S&P 500 \+1\.25%/, "#markets"], ["if i put 500 dollars in bitcoin how much would i get", /^\$500\.00 buys about [\d.]+ Bitcoin/]],
  news: [["whats in the news", /^Top stories right now/, "#now"], ["any other news", /^More from the same list:/], ["any local news", /^The latest from Chicago, Illinois/, "#now"]],
  team: [["did my team win", /^Which team is yours\?/], ["the cowboys", /^The Eagles beat the Cowboys/]],
};
const asked = [], app = await launch(process.argv[2] ?? "/tmp/now-real", { answer: said => { asked.push(said); return "From her model."; }, native: (command, args) => {
  if (command !== "now_feed") throw new Error("Not in this stand-in");
  const value = feed(args.kind, args.query); return { text: typeof value === "string" ? value : JSON.stringify(value), fetched_at: NOW, stale: false, note: "" };
} });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size).map(async ([size, options]) => {
    for (const [name, lines] of Object.entries(TALKS)) {
      const { page, errors, shot, say, context } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { init: clock, storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: false }), "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "allow" }) } });
      for (const [ask, want, seenOn] of lines) {
        const seen = await page.locator("#messages .message-athena").count(); await say(ask);
        const got = () => page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.replace(/\s+/g, " ").trim() ?? "");
        await page.waitForFunction(seen => { const all = document.querySelectorAll("#messages .message-athena .message-content"); return all.length > seen && !/^Looking that up/.test(all[all.length - 1].textContent.trim()); }, seen, { timeout: 30_000 }).catch(() => assert.fail(`${size}, ${name}: no answer to “${ask}”`));
        assert.match(await got(), want, `${size}, ${name}: ${ask}`);
        if (seenOn) { assert.ok(await page.locator(`${seenOn}[open]`).count(), `${size}: ${ask} opens ${seenOn}`); await page.waitForTimeout(300); await shot(`${size}-${name}-page`); }
        await page.evaluate(() => { for (const id of ["now", "markets"]) document.getElementById(id)?.close?.(); });
      }
      await page.waitForTimeout(300); await shot(`${size}-${name}`); assert.deepEqual(await tooWide(page), [], `${size}, ${name}: fits`); assert.deepEqual(errors, [], `${size}, ${name}`); await context.close(); console.log("ok", size, name);
    }
  }));
  assert.deepEqual(asked, [], "nothing here was left to her model");
  console.log("NOW-REAL-1: all conversations answered by the app, on a PC and on a phone.");
} finally { await app.close(); }
