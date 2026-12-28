// NOW-WORDS-1: scores and prices, asked the way people ask, and answered as asked.
import assert from "node:assert/strict";
import test from "node:test";
import { followTeam, gameLast, parseNowRequest } from "../ui/now-ask.mjs";
import { amountWords, askedDay, askedGames, daysToAsk, gameAnswer, hoursWords, marketsMoved, moveWords, nearestLeague, onAskedDay } from "../ui/game-words.mjs";
import { parseQuote, parseScores, parseStanding } from "../ui/now-feeds.mjs";
import { createLookups, planCards } from "../ui/now-view.mjs";
import { lookUpAsk } from "../ui/look-up.mjs";
import { teamNamed } from "../ui/teams.mjs";
import * as F from "./now-fixtures.mjs";

const team = (name, leagues, more = {}) => ({ kind: "team", team: name, city: "", leagues, ...more });
const NBA = ["nba"], NFL = ["nfl"];

test("a question about a game says which game and what about it", () => {
  for (const [ask, want] of [
    ["who's winning the Lakers game", team("Lakers", NBA, { about: "lead" })], ["whos winning the lakers game?", team("Lakers", NBA, { about: "lead" })], ["are the Lakers winning", team("Lakers", NBA, { about: "lead" })],
    ["what channel is the Cowboys game on", team("Cowboys", NFL, { about: "tv" })], ["where can I watch the Bears game tonight", team("Bears", NFL, { about: "tv" })], ["Athena, can you tell me what channel the Packers game is on", team("Packers", NFL, { about: "tv" })], ["do you know when the Bears play", team("Bears", NFL, { ahead: "next" })],
    ["is the Lakers game over yet", team("Lakers", NBA, { about: "state" })], ["what's the Lakers' record", team("Lakers", NBA, { about: "record" })], ["how are the Bulls doing this season", team("Bulls", NBA, { about: "record" })], ["how did the Bulls do this season", team("Bulls", NBA, { about: "record" })],
    ["did the Chiefs beat the Bills", team("Chiefs", NFL, { against: "Bills", about: "beat" })], ["did the Packers lose to the Bears", team("Packers", NFL, { against: "Bears", about: "beat", lost: true })],
    ["who won the Chiefs Bills game", team("Chiefs", NFL, { against: "Bills", about: "result" })], ["Lakers vs Celtics", team("Lakers", NBA, { against: "Celtics", about: "result" })], ["when do the Lakers play the Celtics", team("Lakers", NBA, { against: "Celtics", about: "next", ahead: "next" })],
    // The Giants are two teams; against the Cowboys they are one.
    ["who won the Giants Cowboys game", team("Giants", NFL, { against: "Cowboys", about: "result" })],
    ["Bears schedule", team("Bears", NFL, { about: "schedule" })], ["do the Bears play this Sunday", team("Bears", NFL, { ahead: "next", day: "sunday" })], ["did the Cowboys win last weekend", team("Cowboys", NFL, { day: "weekend", past: true })],
    ["who beat the Bears", team("Bears", NFL)], ["how did the Bears game end", team("Bears", NFL)], ["what time does the Cowboys game start", team("Cowboys", NFL, { ahead: "next" })],
    ["what NFL games are on Sunday", { kind: "topic", topic: "sports", league: "nfl", day: "sunday" }], ["who plays Monday night football", { kind: "topic", topic: "sports", league: "nfl", day: "monday", night: true }],
    ["any football on today", { kind: "topic", topic: "sports", league: "nfl" }], ["who won the NBA games yesterday", { kind: "topic", topic: "sports", league: "nba", day: "yesterday" }],
  ]) assert.deepEqual(parseNowRequest(ask), want, ask);
  assert.equal(teamNamed("lakers celtics"), null);
  assert.deepEqual(teamNamed("the KC Chiefs"), { team: "Chiefs", city: "kansas city", leagues: NFL });
});

test("a question about a price names the price, never a company called \"how much is tesla\"", () => {
  const quote = (symbol, more = {}) => ({ kind: "quote", symbol, ...more }), coin = (id, more = {}) => ({ kind: "coin", id, ...more });
  for (const [ask, want] of [
    ["how much is Tesla stock", quote("TSLA")], ["how much is a share of Apple", quote("AAPL")], ["price of Tesla stock", quote("TSLA")], ["how did Apple stock do today", quote("AAPL")], ["what did Apple close at", quote("AAPL")],
    ["is Tesla up today", quote("TSLA", { moved: "up" })], ["is Tesla up or down", quote("TSLA", { moved: "which" })], ["is Apple stock down", quote("AAPL", { moved: "down" })], ["did the Dow go up today", quote("^DJI", { moved: "up" })], ["did bitcoin go down", coin("bitcoin", { moved: "down" })],
    ["how's bitcoin", coin("bitcoin")], ["how much is 0.5 bitcoin", coin("bitcoin", { amount: .5 })], ["how much are 10 shares of Apple", quote("AAPL", { amount: 10 })], ["the Dow", quote("^DJI")], ["silver price", quote("SI=F")], ["how much is an ounce of gold", quote("GC=F")],
    ["are stocks up", { kind: "topic", topic: "markets", moved: "up" }], ["how did the market close", { kind: "topic", topic: "markets", moved: "which" }], ["is the stock market open today", quote("^GSPC", { hours: true })], ["what time does the market close", quote("^GSPC", { hours: true })],
  ]) assert.deepEqual(parseNowRequest(ask), want, ask);
});

test("words that only look like these stay with her model", () => {
  for (const ask of ["what is bitcoin", "what's gold", "is Reddit down", "is Netflix down", "is Target up on 5th street", "are the bills up this month", "are the dolphins smart", "where can I see the stars tonight", "is the heat up", "who won last night", "who won the election yesterday",
    "how is Barcelona", "is Chelsea on", "is my sister up", "did the baby go down", "is the farmers market open", "what is my dog worth", "how did the Giants get their name", "when did the Lakers move to Los Angeles", "who plays for the Lakers", "how many games are in a season", "what games can I play today", "who is winning"])
    assert.equal(parseNowRequest(ask), null, ask);
});

test("the next question goes with the game before it", () => {
  const cowboys = parseNowRequest("when do the Cowboys play");
  assert.deepEqual(followTeam("what channel is it on?", cowboys), team("Cowboys", NFL, { about: "tv" }));
  assert.deepEqual(followTeam("who are they playing", cowboys), team("Cowboys", NFL, { ahead: "next" }));
  assert.deepEqual(followTeam("and what's their record", cowboys), team("Cowboys", NFL, { about: "record" }));
  assert.deepEqual(followTeam("what about the Bears?", cowboys), team("Bears", NFL, { ahead: "next" }));
  assert.deepEqual(gameLast(["did the Chiefs beat the Bills", "who won"]), team("Chiefs", NFL, { against: "Bills", about: "result" }));
  for (const other of ["are they expensive", "how do I cook it", "tell me about them", "what about dinner"]) assert.equal(followTeam(other, cowboys), null, other);
  assert.equal(followTeam("what channel is it on", null), null);
  assert.equal(gameLast(["did the Bears win", "Apple stock"]), null, "another lookup ends it");
});

// ---- Answers --------------------------------------------------------------
const now = new Date(2026, 11, 28, 14).getTime(), at = (days, hour = 19) => new Date(2026, 11, 28 + days, hour).getTime();
const side = (id, name, home, score, won) => ({ homeAway: home ? "home" : "away", winner: won, score: score === null ? undefined : String(score), team: { id, displayName: `City ${name}`, shortDisplayName: name, name, abbreviation: name.slice(0, 3).toUpperCase() } });
const event = (id, time, away, home, state, { a = null, h = null, detail = "Final", broadcasts = [] } = {}) => ({ id, date: new Date(time).toISOString(), status: { type: { state, completed: state === "post", shortDetail: detail } }, competitions: [{ broadcasts, competitors: [side(home[0], home[1], true, h, h > a && state === "post"), side(away[0], away[1], false, a, a > h && state === "post")] }] });
const LAL = ["13", "Lakers"], BOS = ["2", "Celtics"], NYK = ["18", "Knicks"];
const read = (events, league = "nba") => parseScores(JSON.stringify({ events }), league);
const past = event("1", at(-20), LAL, BOS, "post", { a: 101, h: 110 }), last = event("2", at(-1), NYK, LAL, "post", { a: 98, h: 110 }), next = event("3", at(1), LAL, NYK, "pre", { detail: "", broadcasts: [{ market: "national", names: ["NBC"] }] }), again = event("4", at(10), BOS, LAL, "pre", { detail: "", broadcasts: [{ market: { type: "Home" }, media: { shortName: "Spectrum" } }] });
const answer = (ask, events = [past, last, next, again], more = {}) => { const want = parseNowRequest(ask), games = read(events); for (const g of askedGames(games, want, now)) g.asked = true; return gameAnswer(want, games, { now, ...more }); };

test("the thing that was asked comes first", () => {
  assert.match(answer("did the Lakers beat the Celtics").words, /^No, the Celtics beat the Lakers 110–101 on Tuesday, December 8\. They meet again on Thursday, January 7 at 7:00 PM\.$/);
  assert.match(answer("did the Lakers lose to the Celtics").words, /^Yes, the Celtics beat/);
  assert.match(answer("did the Lakers beat the Knicks").words, /^Yes, the Lakers beat the Knicks 110–98 yesterday\./);
  assert.equal(answer("who won the Lakers Celtics game").game.id, "nba:1", "the game that is meant, not the latest one");
  assert.match(answer("when do the Lakers play the Celtics").words, /^Next game: the Celtics at the Lakers, on Thursday, January 7 at 7:00 PM\.$/);
  assert.equal(answer("what channel is the Lakers game on").words, "It's on NBC in the US: the Lakers at the Knicks, tomorrow at 7:00 PM.");
  assert.match(answer("what channel is the Lakers Celtics game on").words, /^No national channel is listed\. In the teams' own areas it's on Spectrum:/);
  assert.match(answer("what channel is the Lakers game on", [event("9", at(2), LAL, NYK, "pre", { detail: "" })]).words, /^ESPN lists no TV channel for it yet:/);
  assert.match(answer("who's winning the Lakers game").words, /^No Lakers game is on right now\. Next game: the Lakers at the Knicks, tomorrow/);
  const live = event("5", at(0, 13), LAL, NYK, "in", { a: 80, h: 88, detail: "4:12 - 3rd" });
  assert.equal(answer("who's winning the Lakers game", [past, live]).words, "The Knicks lead the Lakers 88–80 (4:12 - 3rd).");
  assert.match(answer("who's winning the Lakers game", [event("5", at(0, 13), LAL, NYK, "in", { a: 80, h: 80, detail: "Half" })]).words, /^It's tied 80–80/);
  assert.match(answer("is the Lakers game over", [live]).words, /^It's on now\. Lakers 80, Knicks 88/);
  assert.match(answer("is the Lakers game over", [event("6", at(0, 19), LAL, NYK, "pre", { detail: "" })]).words, /^It hasn't started yet/);
  assert.match(answer("do the Lakers play on Wednesday").words, /^No Lakers game on Wednesday, December 30\. Next game: the Lakers at the Knicks, tomorrow/);
  assert.match(answer("do the Lakers play tomorrow").words, /^Yes: the Lakers at the Knicks, tomorrow at 7:00 PM\.$/);
  assert.match(answer("did the Lakers beat the Magic").words, /^I found no game between the Lakers and the Magic in this season's schedule\.$/);
});

test("a record is the source's own, and missing when it gave none", () => {
  const standing = parseStanding(JSON.stringify({ team: { recordSummary: "24-8", standingSummary: "1st in Pacific Division", seasonSummary: "2026-27" } }), "nba");
  assert.match(answer("what's the Lakers' record", undefined, { standing }).words, /^The Lakers have 24 wins and 8 losses in the 2026-27 season, 1st in the Pacific Division\.$/);
  assert.match(answer("what's the Lakers' record").words, /^The source gives no record for the Lakers right now\./);
  assert.equal(parseStanding(JSON.stringify({ team: { recordSummary: "great" } }), "nba"), null);
  // Soccer writes wins, draws, losses.
  assert.match(gameAnswer(parseNowRequest("what's Arsenal's record"), [], { now, standing: { league: "epl", record: "11-5-1", place: "", season: "" } }).words, /^Arsenal have 11 wins, 5 draws, and 1 loss this season\./);
});

test("a day by its name is the coming one, or the one just gone", () => {
  const monday = new Date(2026, 11, 28, 14).getTime(), day = want => daysToAsk(want, monday).join();
  assert.equal(day({ day: "sunday" }), "20270103"); assert.equal(day({ day: "sunday", past: true }), "20261227"); assert.equal(day({ day: "monday" }), "20261228"); assert.equal(day({ day: "monday", past: true }), "20261228");
  assert.equal(day({ day: "weekend" }), "20270102,20270103"); assert.equal(day({ day: "weekend", past: true }), "20261226,20261227"); assert.equal(day({ day: "yesterday" }), "20261227");
  const [from, to] = askedDay({ day: "tomorrow" }, monday); assert.equal(to - from, 86_400_000);
  // "Sunday night football" is the late game alone.
  const games = [event("7", Date.parse("2027-01-03T18:00:00Z"), LAL, NYK, "pre", { detail: "" }), event("8", Date.parse("2027-01-04T01:20:00Z"), BOS, NYK, "pre", { detail: "" })];
  assert.deepEqual(onAskedDay(read(games), { day: "sunday", night: true }, monday).map(g => g.id), Date.parse("2027-01-04T01:20:00Z") < new Date(2027, 0, 4).getTime() ? ["nba:8"] : []);
  assert.equal(nearestLeague([{ league: "nfl", time: monday + 1e6 }, { league: "mlb", time: monday + 1e10 }], monday), "nfl");
});

test("yes or no, then the price", () => {
  const q = (price, before, more) => parseQuote(JSON.stringify(F.quote("TSLA", price, before, more)));
  assert.match(moveWords(q(210, 200), "up", F.NOW), /^Yes\. TSLA Test Co \(TSLA\) is at \$210\.00, up 5\.00%/);
  assert.match(moveWords(q(190, 200), "up", F.NOW), /^No\. .*down 5\.00%/);
  assert.match(moveWords(q(210, 200), "which", F.NOW), /^TSLA Test Co/);
  assert.match(moveWords(q(210, 200), "up", F.NOW + 3 * 86_400_000), /^There has been no trading today\./);
  assert.equal(amountWords(q(210, 200), 10), "10 TSLA Test Co shares are worth $2,100.00, at $210.00 each.");
  const main = (a, b) => ["^GSPC", "^DJI"].map((symbol, i) => parseQuote(JSON.stringify(F.quote(symbol, [a, b][i], 100))));
  assert.match(marketsMoved(main(101, 102), "up", F.NOW), /^ ?Yes, stocks are up\. S&P 500 101\.00, up 1\.00%/);
  assert.match(marketsMoved(main(99, 98), "up", F.NOW), /No, stocks are down\./); assert.match(marketsMoved(main(99, 102), "which", F.NOW), /It's mixed\./);
});

test("the market is called open only while it trades, because a holiday has session times too", () => {
  const start = F.NOW / 1000 - 3 * 3600, end = F.NOW / 1000 + 3 * 3600, q = time => parseQuote(JSON.stringify(F.quote("^GSPC", 100, 99, { regularMarketTime: time, currentTradingPeriod: { regular: { start, end } } })));
  assert.match(hoursWords(q(F.NOW / 1000 - 60), F.NOW), /^Yes, the US stock market is open until /);
  assert.match(hoursWords(q(start - 20 * 3600), F.NOW), /^It looks closed today: the last trade was yesterday\./);
  assert.match(hoursWords(q(start - 20 * 3600), start * 1000 - 3_600_000), /^No, the US stock market is closed\. It should open /);
  assert.match(hoursWords(q(end), end * 1000 + 60_000), /^No, the US stock market is closed\. It /);
});

test("the page looks up a day's own scoreboard and puts the game that is meant in front", async () => {
  const asked = [], feed = async (kind, query) => { asked.push(`${kind} ${query}`); return { text: JSON.stringify(kind === "teams" ? { sports: [{ leagues: [{ teams: [LAL, BOS, NYK].map(([id, name]) => ({ team: { id, displayName: `City ${name}`, shortDisplayName: name, name } })) }] }] }
    : kind === "schedule" ? { team: { recordSummary: "24-8" }, events: [past, last, next, again] } : { events: [] }), fetched_at: now }; };
  const look = createLookups({ feed, now: () => now });
  const plan = ask => planCards(parseNowRequest(ask), look, () => null).cards[0];
  const met = await plan("did the Lakers beat the Celtics").load(); assert.ok(met.items.find(g => g.id === "nba:1").asked);
  assert.equal((await plan("what's the Lakers' record").load()).standings[0].record, "24-8");
  asked.length = 0; await look.league("nba", { day: "wednesday" }); assert.deepEqual(asked, ["day nba:20261230"]);
  asked.length = 0; await look.league("nfl", { day: "monday" }); assert.deepEqual(asked, ["scores nfl"], "today's has the scores as they change");
});

test("what Right now has no source for is searched, not remembered", () => {
  for (const ask of ["who won the Super Bowl", "who won the World Series last year", "gas prices", "what are gas prices in Texas", "mortgage rates today", "F1 results", "golf scores"]) assert.equal(lookUpAsk(ask)?.kind, "record", ask);
  for (const ask of ["who won the war", "interest rates on my card", "who won the bet", "what is golf"]) assert.equal(lookUpAsk(ask), null, ask);
});
