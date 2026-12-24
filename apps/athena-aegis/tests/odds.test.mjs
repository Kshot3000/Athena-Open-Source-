// SPORTS-ODDS-1: the sums are right, a line is read as the source wrote it, two
// sources are matched by both teams, and a thin market is never sold as a forecast.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { american, breakEven, decimal, fairChances, finePercent, fromChance, oddsText, payout, percent, spokenOdds } from "../ui/odds-math.mjs";
import { TITLES, agreeWords, marketFor, oddsWords, parseBoard, parseGame, parseHistory, parseLines, parseMarkets, parseSportsNews, parseTable, parseTitle, picksOf, sameTeam, settledWords, titleWords, viewsOf } from "../ui/odds-feeds.mjs";
import { parseOddsQuery, parseOddsRequest, sumAnswer } from "../ui/odds-ask.mjs";
import { createOddsLookups } from "../ui/odds-lookups.mjs";
import { SPORTS_KEY, admitSports } from "../ui/odds-view.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { KEPT } from "../ui/privacy.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { TOKEN, answers, board, history, markets, news, odds, over, summary, table, title } from "./odds-fixtures.mjs";

const NOW = Date.now(), text = value => JSON.stringify(value), near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
const games = () => parseBoard(text(board(NOW)), "nfl"), next = () => { const g = games().find(each => each.id === "nfl:101"); g.market = marketFor(g, parseMarkets(text(markets(NOW)))); g.more = parseGame(text(summary)); return g; };

test("odds: what they mean, what they pay and what the bookmaker keeps", () => {
  for (const [raw, value] of [["-331", -331], ["+267", 267], ["−150", -150], ["EVEN", 100], [120, 120], ["99", null], ["", null], [null, null], ["12a", null], [NaN, null]]) assert.equal(american(raw), value, String(raw));
  near(decimal(150), 2.5); near(decimal(-200), 1.5); near(breakEven(-200), 2 / 3); near(breakEven(100), 0.5);
  assert.deepEqual(payout(20, decimal(-150)), { back: 33.33, profit: 13.33 }); assert.deepEqual(payout(50, decimal(200)), { back: 150, profit: 100 });
  const fair = fairChances([-110, -110]); near(fair.chances[0], 0.5); near(fair.cut, 1 - 1 / (2 * 110 / 210)); near(fairChances([225, 260, 120]).chances.reduce((a, b) => a + b), 1);
  assert.equal(fairChances([300, 300]), null, "two prices that leave a gap are not one market"); assert.equal(fairChances([-110]), null); assert.equal(fairChances([-110, null]), null);
  assert.equal(fromChance(0.75), -300); assert.equal(fromChance(0.25), 300); assert.equal(fromChance(0), null);
  assert.deepEqual(["american", "decimal", "chance"].map(format => oddsText(-300, format)), ["−300", "1.33", "75%"]);
  assert.equal(percent(0.004), "under 1%"); assert.equal(percent(0.996), "over 99%"); assert.equal(percent(1), "100%"); assert.equal(finePercent(0.0004), "under 0.1%"); assert.equal(finePercent(0.053), "5.3%");
  assert.equal(spokenOdds("−330 to win, +7"), "minus 330 to win, plus 7");
});
test("the lines are read as the source wrote them, or not at all", () => {
  const lines = parseLines([null, odds]); assert.equal(lines.book, "DraftKings"); assert.deepEqual(lines.win.away, { odds: -300, line: null, openOdds: 110, openLine: null }); assert.equal(lines.spread.home.line, 6.5); assert.equal(lines.spread.away.openLine, 1.5); assert.equal(lines.total.over.line, 44.5);
  for (const broken of [null, [], [{}], [{ moneyline: { away: { close: { odds: "-300" } } } }], [{ moneyline: { away: { close: { odds: "OFF" } }, home: { close: { odds: "OFF" } } } }]]) assert.equal(parseLines(broken), null);
  assert.throws(() => parseBoard("<html>", "nfl"));
});
test("Polymarket's price goes to the game with both teams, in the right order", () => {
  const g = next(); assert.deepEqual([g.market.away, g.market.home, g.market.token], [0.735, 0.265, TOKEN]); near(g.market.change, -0.02);
  const all = parseMarkets(text(markets(NOW))); assert.equal(marketFor({ ...g, time: g.time + 30 * 3_600_000 }, all), null, "not the same two teams another day"); assert.equal(marketFor(games().find(each => each.id === "nfl:102"), all), null);
  assert.equal(sameTeam("Man City", { full: "Manchester United", name: "Man United", nick: "" }), false); assert.equal(sameTeam("Eagles", g.sides[1]), true);
  const soccer = parseMarkets(text([["Leeds United FC", 0.29], ["Draw (Leeds United FC vs. Aston Villa FC)", 0.26], ["Aston Villa FC", 0.45]].map(([groupItemTitle, p]) => ({ gameStartTime: "2026-12-26 12:30:00+00", outcomes: '["Yes","No"]', outcomePrices: text([String(p), String(1 - p)]), clobTokenIds: text([TOKEN, TOKEN]), groupItemTitle, events: [{ slug: "epl" }] }))));
  const market = marketFor({ time: Date.parse("2026-12-26T12:30:00Z"), sides: [{ full: "Leeds United", name: "Leeds", nick: "" }, { full: "Aston Villa", name: "Aston Villa", nick: "" }] }, soccer); assert.deepEqual([market.away, market.draw, market.home], [0.29, 0.26, 0.45]);
  assert.throws(() => parseMarkets("{}"));
});
test("she says who is favored, by whom, and nothing she does not have", () => {
  const g = next(), views = viewsOf(g); assert.deepEqual(views.map(v => v.id), ["book", "market", "forecast"]); assert.equal(agreeWords(g), "All three favor the Texans.");
  assert.match(oddsWords(g), /At DraftKings, the Texans are favored by 6\.5 points, −300 to win, and the total is 44\.5\. The odds give them 72%, Polymarket gives them 74%, and ESPN's forecast says 71%\.$/);
  assert.match(oddsWords({ ...g, lines: null, market: null, more: null }), /No odds are listed for it yet\.$/);
  assert.equal(agreeWords({ ...g, market: { away: 0.4, home: 0.6 } }), "They do not agree on a favorite.");
  const picks = picksOf(g); assert.deepEqual(picks.map(p => p.label), ["Texans to win", "Eagles to win", "Texans −6.5", "Eagles +6.5", "Over 44.5", "Under 44.5"]); near(picks[0].fair + picks[1].fair, 1);
});
test("a finished game: the last lines, settled by the score", () => {
  const g = games().find(each => each.id === "nfl:102"), more = parseGame(text(over)); g.lines = more.lines;
  assert.deepEqual(settledWords(g), ["The Bills had to win by more than 3.5 and did not.", "The total was 44, under the line of 44.5."]);
  g.lines.total.over.line = 44; assert.equal(settledWords(g)[1], "The total was exactly 44.");
  g.sides[0].score = 27; g.sides[1].score = 24; g.lines.spread.away.line = -3; assert.match(settledWords(g)[0], /landed exactly on it/); g.sides[0].score = 30; assert.match(settledWords(g)[0], /and did\.$/);
  assert.equal(more.course.length, 3, "a chance above one is no chance"); assert.deepEqual(more.course.at(-1), { home: 1, when: "0:00, 4th Quarter", score: [20, 24] });
  const own = parseGame(text(summary)); assert.deepEqual(own.hurt.get("34").map(h => h.status), ["Out", "Questionable"]); assert.deepEqual(own.form.get("34").map(f => f.result), ["W", "L", "D"]);
});
test("the title race: the right market, best first, and a thin one says so", () => {
  const race = parseTitle(text(title())); assert.equal(race.name, "Pro Football Champion 2027"); assert.deepEqual(race.items.map(i => i.name), ["Houston Texans", "Buffalo Bills", "Denver Broncos", "Philadelphia Eagles"]); assert.equal(race.early, false);
  assert.equal(titleWords("nfl", race), "To win the Super Bowl, Polymarket has the Houston Texans at 31%, the Buffalo Bills at 17%, and the Denver Broncos at 5.3%."); assert.match(titleWords("nfl", race, race.items[1]), /number 2 on the list\. The Houston Texans lead with 31%/);
  const thin = parseTitle(text(title(900))); assert.equal(thin.early, true); assert.doesNotMatch(titleWords("nfl", thin), /%/); assert.match(titleWords("nfl", parseTitle('{"events":[]}')), /no open market/);
  assert.equal(parseHistory(text(history(NOW))).length, 60); assert.deepEqual(parseHistory('{"data":[{"timestamp":1,"price":3},{"price":0.2}]}'), []); assert.throws(() => parseHistory('{"error":"CLOB price history has been retired"}'), /changed its answer/, "a retired address is a fault, not a quiet market");
});
test("tables and news", () => {
  const got = parseTable(text(table), "nfl"); assert.deepEqual(got.groups[0].rows.map(r => r.name), ["Bills", "Broncos", "Texans"]); assert.deepEqual(got.columns, ["W", "L", "T", "Pct", "Diff", "Streak"]); assert.throws(() => parseTable("{}", "nfl"), /no table/);
  assert.deepEqual(parseSportsNews(text(news(NOW)), NOW).map(s => s.title), ["Texans keep their quarterback"], "only ESPN's own pages, and nothing from tomorrow");
});
test("one league that does not answer does not empty the page", async () => {
  const give = answers(NOW), look = createOddsLookups({ now: () => NOW, feed: async (kind, query) => { if (query.startsWith("nba")) throw new Error("ESPN did not answer."); return { text: text(give(kind, query)), fetched_at: NOW }; } });
  const got = await look.boards(["nfl", "nba"]); assert.deepEqual(got.items.map(g => g.id), ["nfl:101", "nfl:102"]); assert.deepEqual(got.missing, ["NBA"]); await assert.rejects(look.boards(["nba"]));
  await look.markets("nfl", got.items); assert.equal(got.items[0].market.home, 0.265); assert.equal((await look.title("nfl")).value.items[0].color, "#00143f");
});
test("asking: a game, a league, a title, a table, a sum, and everything that is none of these", () => {
  for (const [said, want] of [["open sports and odds", { kind: "open" }], ["NBA odds", { kind: "games", league: "nba" }], ["Bills vs Broncos odds", { kind: "team", team: "Bills", city: "", leagues: ["nfl"], against: "Broncos" }], ["chances the Celtics win tonight", { kind: "team", team: "Celtics", city: "", leagues: ["nba"] }],
    ["who will win the super bowl", { kind: "title", league: "nfl" }], ["will the Chiefs win the Super Bowl", { kind: "title", league: "nfl", team: "Chiefs", city: "" }], ["premier league table", { kind: "table", league: "epl" }], ["how much does $20 on -150 pay", { kind: "sum", stake: 20, odds: -150 }]]) assert.deepEqual(parseOddsRequest(said), want, said);
  for (const said of ["", "what are the odds of rain", "odds of winning the lottery", "will I win", "who will win the election", "did the Lakers win", "NFL scores", "who won the super bowl", "what are the chances of getting cancer", "I have a gambling problem", "how do sports odds work", "nba odds\nand more"]) assert.equal(parseOddsRequest(said), null, said);
  assert.equal(parseOddsQuery("Texans").kind, "team"); assert.equal(parseOddsQuery("nfl").kind, "games"); assert.deepEqual(parseOddsQuery("Coventry"), { kind: "find", name: "Coventry" }); assert.equal(parseOddsQuery("  "), null);
  assert.equal(sumAnswer({ stake: 20, odds: -150 }), "$20 at −150 pays $33.33 if it wins: your $20 back and $13.33 on top. A bet at −150 has to win 60% of the time to come out even."); assert.match(sumAnswer({ stake: 0, odds: 250 }), /a \$100 bet wins \$250/);
});
test("what is kept is checked, named on the Privacy page, and closed to a child", () => {
  assert.deepEqual(admitSports(null), { teams: [], format: "american", stake: 10 });
  assert.deepEqual(admitSports({ teams: [{ league: "nfl", id: "34", name: "Texans", more: 1 }, { league: "??", id: "1", name: "x" }, { league: "nfl", id: "<b>", name: "x" }, null], format: "roman", stake: -4 }), { teams: [{ league: "nfl", id: "34", name: "Texans" }], format: "american", stake: 10 });
  assert.ok(KEPT.some(kept => kept.keys.includes(SPORTS_KEY))); assert.ok(!CHILD_SCREENS.includes("nav-sports") && !CHILD_SCREENS.includes("sports"));
});
test("it reads prices and can place nothing; help is named; every language has the page", async () => {
  const view = readFileSync(new URL("../ui/odds-view.mjs", import.meta.url), "utf8"), rust = readFileSync(new URL("../src-tauri/src/now_feeds.rs", import.meta.url), "utf8");
  assert.match(view, /never places a bet[^"]*1-800-MY-RESET/); assert.doesNotMatch(view, /https?:\/\/|sportsbook\.|affiliate/i); for (const kind of ["game", "table", "sportsnews", "betmarkets", "title", "pricehistory"]) assert.ok(rust.includes(`"${kind}"`), kind);
  for (const code of ["es", "fr", "de", "it", "pt"]) { const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default);
    for (const said of [agreeWords(next()), "Sports and odds", "Both favor the Panthers, but they are 12 points apart.", "$1.3K traded on Polymarket, Panthers +1 point in a day", ...Object.keys(TITLES).filter(id => id !== "laliga").map(id => TITLES[id]), "Lost 13-10 at Pittsburgh Steelers"]) assert.ok(say(said), `${code}: ${said}`);
    assert.equal(say("Won 26-3 against Indianapolis Colts").match(/\d+/g).join(), "26,3"); }
});
