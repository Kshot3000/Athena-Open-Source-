import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import * as F from "./now-fixtures.mjs";
import { parseWeather, parseQuote, parseScores, gameWords, marketsWords, priceWords, weatherWords } from "../ui/now-feeds.mjs";
import { weatherAnswer } from "../ui/weather-words.mjs";
import { readGame, readLive, skyPicture, wholeLive } from "../ui/live-answer.mjs";

const DENVER = { name: "Denver", region: "Colorado", country: "United States", code: "US", lat: 39.7, lon: -105, zone: "America/Denver" }, W = parseWeather(JSON.stringify(F.weather()));
const looks = blocks => blocks.filter(({ look }) => look !== "mark").map(({ look }) => look), of = (blocks, kind) => blocks.flatMap(({ parts }) => parts).filter(each => each.kind === kind).map(({ text }) => text);
const whole = text => { const read = readLive(text); assert.ok(read, text); assert.equal(wholeLive(read), text); for (const { thing } of read) if (thing) assert.ok(existsSync(new URL(`../ui/assets/${thing}.webp`, import.meta.url)), thing); return read; };

test("LIVE-CARD-1: the forecast she says has its sky, large degrees and a line for each day, letter for letter", () => {
  const now = whole(`${weatherWords(DENVER, W)} Source: Open-Meteo.`); assert.deepEqual(looks(now), ["hero", "day", "day", "source"]); assert.equal(of(now, "most").length, 1); assert.equal(now[0].thing, "weather/snow"); assert.equal(of(now, "high").length, 2);
  const next = whole(`${weatherWords(DENVER, W, "tomorrow")} Source: Open-Meteo.`); assert.deepEqual(looks(next), ["asked", "note", "source"]); assert.match(of(next, "town")[0], /^Denver/);
  assert.deepEqual(looks(whole(`${weatherWords(DENVER, W, "weekend")} Source: Open-Meteo.`)), ["head", "day", "day", "source"]);
  assert.deepEqual(looks(whole(`${weatherWords(DENVER, W, "now", "umbrella")} Source: Open-Meteo.`)).slice(0, 2), ["say", "hero"]);
  for (const said of [{ about: "rain", when: "tomorrow" }, { about: "wind" }, { about: "humidity" }, { about: "high" }, { about: "uv" }, { about: "hours" }, { about: "freeze" }, { about: "best", when: "tomorrow" }, { about: "nice", when: "tomorrow" }]) { const text = weatherAnswer(DENVER, W, said); if (text) assert.equal(looks(whole(`${text} Source: Open-Meteo.`))[0], "say", text); }
});
test("LIVE-CARD-1: a town with a dot in its name is not cut in two", () => {
  const read = whole("It's 41° in St. Louis, Missouri with cloudy, and it feels like 35°. Source: Open-Meteo."); assert.deepEqual(looks(read), ["hero", "source"]);
  assert.deepEqual(looks(whole("The wind in St. Louis, Missouri is 10 mph right now, a light breeze. Source: Open-Meteo.")), ["say", "source"]);
});
test("LIVE-CARD-1: a price shows which way it went, and markets are rows", () => {
  const up = whole(`${priceWords(parseQuote(JSON.stringify(F.quote("AAPL"))), F.NOW)} Source: Yahoo Finance.`); assert.equal(up[0].state, "up"); assert.deepEqual(of(up, "most"), ["$210.00"]); assert.match(of(up, "moved")[0], /^up 5\.00%$/);
  const rows = whole(`Markets: ${marketsWords([parseQuote(JSON.stringify(F.quote("^GSPC"))), parseQuote(JSON.stringify(F.quote("TSLA", 190, 200)))])} Source: Yahoo Finance.`).filter(({ look }) => look === "row"); assert.deepEqual(rows.map(({ state }) => state), ["up", "down"]); assert.deepEqual(of(rows, "price"), ["210.00", "$190.00"]);
  assert.deepEqual(of(whole("50 US dollars is 999.05 Mexican pesos, at 19.981 to the US dollar, as of 10:59 AM. I took pesos to be Mexican pesos. Say the country if you meant others. Source: Yahoo Finance."), "most"), ["999.05 Mexican pesos"]);
  assert.deepEqual(of(whole("Solana is $0.1234, unchanged in the last 24 hours. Source: CoinGecko."), "moved"), ["unchanged"]);
  assert.deepEqual(of(whole("10 Apple shares are worth $2,100.00, at $210.00 each. Source: Yahoo Finance."), "most"), ["$2,100.00"]);
});
test("LIVE-CARD-1: each game stands on a board with the winner first", () => {
  const games = parseScores(JSON.stringify(F.scores), "nba"); assert.ok(games.length > 2);
  for (const game of games) { const text = gameWords(game, F.NOW), read = readGame(text); assert.ok(read, text); assert.equal(wholeLive([read]), text); assert.equal(read.state, game.live ? "live" : game.off ? "off" : game.done ? "won" : "coming"); }
  assert.deepEqual(readGame("Arsenal and Leeds drew 2–2 yesterday.").state, "drew");
  assert.deepEqual(looks(whole("The Lakers beat the Suns 118–109 on Sunday, December 20. Next: the Lakers at the Warriors is tomorrow at 8:00 PM. Source: ESPN.")), ["game", "game", "source"]);
});
test("LIVE-CARD-1: what fits no form, or names no source, stays a sentence", () => {
  for (const text of ["Looking that up…", "It's 28° in my room.", "I found no recent or coming Lakers game. Source: ESPN.", "The Lakers at the Warriors is under way. Source: ESPN."]) assert.equal(readLive(text), null, text);
  assert.equal(skyPicture("clear", false), "weather/night"); assert.equal(skyPicture("clear"), "weather/clear"); assert.equal(skyPicture("nothing"), "");
});
