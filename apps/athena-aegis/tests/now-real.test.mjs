// NOW-REAL-1: games, prices and headlines as they are talked about, one sentence after the other.
import assert from "node:assert/strict";
import test from "node:test";
import { gameOrder, nowAgain, nowReal } from "../ui/now-real.mjs";
import { gainWords, spendWords } from "../ui/game-words.mjs";
import { lookUpAsk } from "../ui/look-up.mjs";
import { parseNowRequest } from "../ui/now-ask.mjs";
import { parseMarketsRequest } from "../ui/markets-ask.mjs";
import { plainView } from "../ui/everyday-asks.mjs";
import { planAgentToolCall } from "../ui/agent-tools.mjs";
import { lookUpCall, searchWords } from "../ui/look-up.mjs";
import { spanWords } from "../ui/markets-view.mjs";
import { rangeOf } from "../ui/markets-feeds.mjs";

const NOW = new Date(2027, 0, 5, 10, 5).getTime(), at = (day, hour, minute = 0) => new Date(2027, 0, day, hour, minute).getTime();
const game = (time, away, home, score) => ({ kind: "game", league: "nfl", time, done: !!score, mine: "6", tv: ["FOX"], sides: [[away, false], [home, true]].map(([[name, team], isHome], i) => ({ name, team, home: isHome, score: score?.[i] ?? null, won: !!score && score[i] === Math.max(...score) })) });
const COWBOYS = ["Cowboys", "6"], EAGLES = ["Eagles", "21"], GIANTS = ["Giants", "19"], RAMS = ["Rams", "14"];
const games = [game(at(3, 15, 25), COWBOYS, EAGLES, [20, 24]), game(at(9, 15, 30), COWBOYS, GIANTS), game(at(16, 12), RAMS, COWBOYS)];
const team = (ago = 0, more = {}) => ({ ago, request: { kind: "team", team: "Cowboys", city: "dallas", leagues: ["nfl"] }, data: { kind: "games", items: games }, ...more });
const quote = (name, symbol, price, change, more = {}) => ({ kind: "quote", type: "EQUITY", name, symbol, price, change, before: price / (1 + change / 100), currency: "USD", time: NOW, ...more });
const TESLA = quote("Tesla", "TSLA", 310, -3.73, { before: 322 }), APPLE = quote("Apple", "AAPL", 210, 1.45);
const priced = (q, ago = 0, more = {}) => ({ ago, request: q.symbol === "BTC" ? { kind: "coin", id: "bitcoin" } : { kind: "company", name: q.name.toLowerCase() }, data: { kind: "price", items: [q] }, ...more });
const stories = ["Senate passes budget bill", "Storm closes roads in Denver", "New phone goes on sale", "Mayor opens new bridge", "Team wins final", "Museum finds lost painting", "Rain breaks record"].map(title => ({ title, outlet: "Test Paper", time: NOW }));
const news = (ago = 0) => ({ ago, request: { kind: "topic", topic: "top" }, data: { kind: "news", items: stories } });
const say = (words, ...held) => nowReal(words, { held, now: NOW });

test("a game: by how much, the clock, the next one at home", () => {
  for (const words of ["by how much", "how much did they lose by", "was it close"]) assert.match(say(words, team()).reply, /^By 4 points: the Eagles beat the Cowboys 24–20\.$/, words);
  assert.match(say("is that my time", team()).reply, /^That is your own time already: on Saturday, January 9 at 3:30 PM\.$/);
  assert.match(say("what time is that eastern", team()).reply, /^Eastern time it's \d+:30 [AP]M\. On this device's clock it's 3:30 PM\.$/);
  assert.match(say("when is their next home game", team()).reply, /^Their next home game: the Rams at the Cowboys is on Saturday, January 16/);
  assert.match(say("when is their next away game", team()).reply, /Cowboys at the Giants/);
  // Nobody asked about a game: these are the clock and other tools.
  for (const words of ["what time is it", "what day is it", "by how much", "is that my time"]) assert.equal(say(words), null, words);
  for (const words of ["what time is it", "what day is it", "get it", "read it"]) assert.equal(say(words, team()), null, words);
});

test("what only the web knows about a team goes out with names from the app's own list, and nothing else", () => {
  const coach = say("who's their coach", team());
  assert.equal(coach.look, "who is dallas Cowboys NFL coach"); assert.equal(say("who is their quarterback", team()).look, "who is dallas Cowboys NFL quarterback");
  const plan = (look, owner) => planAgentToolCall(lookUpCall(searchWords(look.look)), { "web-fetch": "allow" }, look.names ? `${owner} ${look.names}` : owner);
  assert.equal(plan(coach, "who's their coach").autoSearch, true);
  assert.equal(plan(say("are they gonna make the playoffs", team()), "are they gonna make the playoffs").autoSearch, true);
  assert.equal(plan(say("is lebron playing tonight", team()), "is lebron playing tonight").autoSearch, true);
  // A headline is somebody else's text: the search for it waits for a yes.
  const more = say("tell me more about the first one", news()); assert.deepEqual(more, { look: "Senate passes budget bill" });
  assert.equal(plan(more, "tell me more about the first one").autoSearch, false);
  // With no game before, a name is somebody's child, and a title race belongs to the odds page.
  assert.equal(say("is emma playing tonight"), null); assert.equal(say("is my son playing tonight", team()), null);
  assert.equal(say("will the Chiefs win the Super Bowl"), null); assert.deepEqual(say("will they win the super bowl", team()), { say: "will the dallas Cowboys win the super bowl" });
});

test("a reminder or a calendar entry for a game takes its day and time from the schedule", () => {
  const order = (words, ...held) => { const talk = say(words, ...held); return talk?.game ? gameOrder(talk, talk.held ?? games, NOW) : talk; };
  assert.deepEqual(order("remind me when the cowboys play"), { say: "remind me about the Cowboys vs Giants game on January 9 at 3:30 pm" });
  assert.deepEqual(order("remind me an hour before the cowboys game"), { say: "remind me about the Cowboys vs Giants game on January 9 at 2:30 pm" });
  assert.deepEqual(order("remind me 30 minutes before", team()), { say: "remind me about the Cowboys vs Giants game on January 9 at 3:00 pm" });
  assert.deepEqual(order("remind me about it", team()), { say: "remind me about the Cowboys vs Giants game on January 9 at 3:30 pm" });
  for (const [words, held] of [["put the next cowboys game on my calendar", []], ["put it on my calendar", [team()]], ["add that to my calendar", [team()]]]) assert.deepEqual(order(words, ...held), { say: "put Cowboys vs Giants game on my calendar on January 9 from 3:30 pm to 6:30 pm" }, words);
  assert.match(gameOrder({ game: team().request, act: "remind", before: 0 }, [games[0]], NOW).reply, /^I found no coming Cowboys game/);
  assert.match(gameOrder({ game: team().request, act: "remind", before: 0 }, [{ ...games[1], tbd: true }], NOW).reply, /no time is set for it yet/);
  assert.match(gameOrder({ game: team().request, act: "remind", before: 60 }, [{ ...games[1], time: NOW + 20 * 60_000 }], NOW).reply, /^That moment has passed/);
  // A time of their own, a bill and an animal are not a schedule.
  for (const words of ["remind me about the cowboys game at 3pm", "remind me about the bills", "remind me to call mom when the cowboys game is over", "put the bears in my calendar", "remind me to watch the game", "put it on my calendar", "remind me an hour before"]) assert.equal(say(words), null, words);
  assert.equal(say("remind me to call mom", team()), null);
});

test("a price: shares, money, profit, the other one, another day", () => {
  const TWO = [priced(TESLA), priced(APPLE, 1)];
  assert.equal(say("how much would 3 shares cost", priced(APPLE)).reply, "3 Apple shares are worth $630.00, at $210.00 each.");
  assert.equal(say("what are 10 worth", priced(APPLE)).value, 2100); assert.equal(say("i have 5 shares", priced(TESLA)).many, 5);
  assert.match(say("if i put in 500 dollars how much would i get", priced(quote("Bitcoin", "BTC", 100000, 2.5, { kind: "coin" }))).reply, /^\$500\.00 buys about 0\.005 Bitcoin at \$100,000\.00 each, before any fees\.$/);
  assert.match(say("i bought 10 shares at 200 how much have i made", priced(TESLA)).reply, /^You're up \$1,100\.00, or 55\.00%, before fees and taxes\. 10 shares of Tesla cost you \$2,000\.00 and are worth \$3,100\.00/);
  assert.match(say("i paid 180 each how much am i up", priced(TESLA, 0, { many: 5 })).reply, /^You're up \$650\.00, or 72\.22%/);
  assert.match(say("which one did better today", ...TWO).reply, /^Apple did better: up 1\.45%\. Tesla is down 3\.73%\.$/); assert.match(say("which one did worse", ...TWO).reply, /^Tesla did worse/);
  assert.match(say("is it up", priced(TESLA)).reply, /^No\. Tesla/); assert.match(say("is it up or down", priced(TESLA)).reply, /^Tesla/);
  assert.equal(say("what was it yesterday", priced(TESLA)).reply, "The close before was $322.00. Now it's $310.00.");
  assert.deepEqual(say("what was it last week", priced(TESLA)).markets.range, "1w"); assert.equal(say("whats the highest its ever been", priced(TESLA)).markets.high, true);
  assert.deepEqual(say("why is it down", priced(TESLA)), { now: { kind: "search", query: "Tesla stock" } });
  // Three shares came to 930, and that is what "that" is.
  assert.equal(say("convert that to euros", priced(TESLA, 0, { value: 930 })).now.amount, 930); assert.equal(say("whats it worth in pesos", priced(TESLA)).now.to, "MXN");
  // Numbers alone belong to whatever was asked last; the shares come back by name.
  assert.equal(say("and 200", priced(TESLA, 1)), null); assert.match(say("and 200 shares", priced(TESLA, 1)).reply, /^200 Tesla shares/);
  for (const words of ["and 200", "how much is that a year", "is it up", "in Tokyo", "which one is better"]) assert.equal(say(words), null, words);
  assert.equal(say("how much is that a year", priced(TESLA)), null);
});

test("sums with a price are right", () => {
  assert.match(spendWords(APPLE, 1000), /^\$1,000\.00 buys about 4\.762 shares of Apple at \$210\.00 each/); assert.match(spendWords({ ...APPLE, price: 1000 }, 1000), /about 1 share of Apple/);
  assert.match(gainWords(TESLA, 0, 620), /you're down 50\.00%, which is \$310\.00 on each one/); assert.match(gainWords(TESLA, 2, 310), /so you're even\.$/); assert.match(gainWords(TESLA, 1, 300), /1 share of Tesla cost you \$300\.00 and is worth \$310\.00/);
});

test("headlines: one of them, by its place or its words, and the rest of the list", () => {
  for (const [words, title] of [["read me the second one", 1], ["whats the second one about", 1], ["tell me more about the storm", 1], ["what happened with the storm", 1], ["open number 3", 2], ["the last one", 5], ["tell me more about that", 0]]) assert.equal(say(words, news())?.look, stories[title].title, words);
  const more = say("any other news", news()); assert.match(more.reply, /^More from the same list:\n\n1\. Rain breaks record/);
  assert.match(nowReal("what else", { held: [{ ...news(), stories: more.stories }], now: NOW }).reply, /^Those were all the headlines/);
  assert.equal(nowReal("tell me more about the first one", { held: [{ ...news(), stories: more.stories }], now: NOW }).look, "Rain breaks record");
  for (const words of ["tell me more about the moon landing", "what is the weather", "tell me a joke"]) assert.equal(say(words, news()), null, words);
  for (const words of ["next", "go on", "the first one"]) { assert.equal(say(words), null, words); assert.equal(say(words, news(1)), null, words); }
});

test("asked with nothing before it", () => {
  const now = words => say(words)?.now;
  assert.deepEqual(now("who won the game last night"), { kind: "topic", topic: "sports", day: "yesterday", past: true }); assert.deepEqual(now("what time does the game start tonight"), { kind: "topic", topic: "sports", day: "today" });
  assert.deepEqual(now("when is the next nfl game"), { kind: "topic", topic: "sports", league: "nfl" });
  assert.deepEqual(now("any local news"), { kind: "search", query: "", local: true }); assert.deepEqual(now("what happened in denver today"), { kind: "search", query: "Denver" }); assert.deepEqual(now("anything big happen today"), { kind: "topic", topic: "top" });
  assert.deepEqual(now("i have 10 shares of apple what are they worth"), { ...parseNowRequest("apple stock"), amount: 10 }); assert.equal(now("how many shares of apple can i buy with 1000 dollars").spend, 1000); assert.equal(now("how much bitcoin can i get for 500 dollars").spend, 500);
  assert.equal(now("if i put $500 in bitcoin how much would i get").spend, 500); assert.deepEqual((({ many, paid }) => [many, paid])(now("i bought 10 shares of tesla at 200 how much have i made")), [10, 200]); assert.equal(now("i bought tesla at 250 am i up").paid, 250);
  assert.deepEqual(say("how are my stocks doing"), { markets: { kind: "list", list: "mine", told: true } });
  // Her World view, somebody's own game, a child's day at school and a shopping list keep their own answers.
  for (const words of ["what's happening in the world today", "what's happening in Japan right now", "what time does my son's game start tonight", "what happened in class today", "what happened in the meeting today", "i have 10 apples", "i bought milk", "how much paint can i get for 50 dollars", "what should i buy", "how are my kids doing", "anything new"]) assert.equal(say(words), null, words);
});

test("my team: from what was told, else she asks once and takes the name", () => {
  assert.deepEqual(nowReal("did my team win", { told: () => ["I like pizza", "my favorite team is the Cowboys"] }).now.team, "Cowboys");
  const asked = say("did my team win"); assert.match(asked.reply, /^Which team is yours\?/);
  assert.equal(say("the cowboys", { ago: 0, ask: asked.ask }).now.team, "Cowboys"); assert.equal(say("never mind", { ago: 0, ask: asked.ask }), null); assert.equal(say("the cowboys", { ago: 1, ask: asked.ask }), null);
});

test("after something else was said, the game and the price are still known", () => {
  assert.equal(nowAgain("what channel is it on", [team(1)]).about, "tv"); assert.equal(nowAgain("what about the giants", [team(2)]).team, "Giants"); assert.equal(nowAgain("what channel is it on", [team(3)]), null);
  assert.equal(nowAgain("and apple", [priced(TESLA, 1)]).name ?? nowAgain("and apple", [priced(TESLA, 1)]).symbol, parseNowRequest("apple stock").name ?? parseNowRequest("apple stock").symbol); assert.equal(nowAgain("and my mom", [priced(TESLA, 1)]), null);
});

test("sentences the older readers got wrong", () => {
  assert.deepEqual(parseNowRequest("any sports news"), { kind: "topic", topic: "sports", news: true }); assert.equal(parseNowRequest("any other news"), null);
  for (const words of ["did the cowboys win last week", "who do the cowboys play next week"]) assert.equal(parseNowRequest(words)?.team, "Cowboys", words);
  assert.equal(parseNowRequest(plainView("is the stock market open today")).hours, true);
  assert.deepEqual(parseMarketsRequest("what are the top stocks today"), { kind: "list", list: "gainers" }); assert.equal(parseMarketsRequest("what are the best stocks to buy"), null);
  for (const words of ["how much is gas right now", "when is the super bowl", "when does baseball season start", "who is the cowboys quarterback", "why is the market down today", "why is bitcoin crashing"]) assert.equal(lookUpAsk(words)?.kind, "live", words);
  for (const words of ["when is the game", "when does school start", "who is my coach", "why is my stock pot sticky", "how much is a gas grill", "who is the owner of this house"]) assert.equal(lookUpAsk(words), null, words);
});

test("how it was last week, and the highest ever, are answered before the price of today", () => {
  const day = 86_400_000, item = quote("Bitcoin", "BTC-USD", 90, 1, { type: "CRYPTOCURRENCY" }), bars = [80, 100, 120, 90].map((close, i) => ({ time: NOW - (3 - i) * 2 * day, day: i, close, high: close + 5, low: close - 5 }));
  assert.equal(spanWords(item, bars, rangeOf("1w")), "Bitcoin is up 12.5% over a week, between $75.00 and $125.00."); assert.equal(spanWords(item, bars, rangeOf("1d")), "");
  assert.match(spanWords(item, bars, rangeOf("max"), true), /^The highest on this chart is \$125\.00, January 2027\. Now it's \$90\.00, 28\.0% below that\.$/);
});
