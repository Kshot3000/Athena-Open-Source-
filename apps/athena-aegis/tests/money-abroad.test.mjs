// MONEY-ABROAD-1: "how much is 50 dollars in pesos".
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MONEY, figure, followMoney, homeMoney, inWords, moneyItem, moneyLast, moneyWords, parseMoneyAbroad, parseRates, quotedPair } from "../ui/money-abroad.mjs";
import { parseNowRequest } from "../ui/now-ask.mjs";
import { parseQuote } from "../ui/now-feeds.mjs";
import { createLookups, planCards } from "../ui/now-view.mjs";
import { sceneOf } from "../ui/answer-scene.mjs";
import * as F from "./now-fixtures.mjs";

const short = r => r && `${r.amount} ${r.from}>${r.to}`;
const fx = (pair, price, more = {}) => JSON.stringify(F.quote(`${pair}=X`, price, price * 0.99, { instrumentType: "CURRENCY", currency: pair.slice(3), ...more }));
const TABLE = JSON.stringify({ data: { currency: "USD", rates: { USD: "1.0", EUR: "0.8", MXN: "20", JPY: "160", VND: "26000" } } });

test("plain words give an amount and two currencies", () => {
  for (const [ask, want] of [
    ["how much is a dollar in euros", "1 USD>EUR"], ["50 dollars in pesos", "50 USD>MXN"], ["Athena, can you convert 30 euros to US dollars please?", "30 EUR>USD"], ["what is £20 in us dollars", "20 GBP>USD"],
    ["€50 in dollars", "50 EUR>USD"], ["50€ in dollars", "50 EUR>USD"], ["$50 Canadian in US dollars", "50 CAD>USD"], ["how much is $50 in Japan", "50 USD>JPY"], ["5k yen in dollars", "5000 JPY>USD"], ["1.5 million won in dollars", "1500000 KRW>USD"],
    ["how much is 2,500.50 pesos in us dollars", "2500.5 MXN>USD"], ["twenty-five dollars in euros", "25 USD>EUR"], ["two thousand rupees in dollars", "2000 INR>USD"], ["half a pound in dollars", "0.5 GBP>USD"],
    ["how many pesos can I get for 100 dollars", "100 USD>MXN"], ["how many yen to the dollar", "1 USD>JPY"], ["usd to eur", "1 USD>EUR"], ["EUR/USD", "1 EUR>USD"], ["what's the exchange rate for the yen", "1 USD>JPY"],
    ["what's the euro to dollar exchange rate", "1 EUR>USD"], ["how is the dollar doing against the euro", "1 USD>EUR"], ["how much is 100 euros", "100 EUR>USD"], ["how much is the euro right now", "1 EUR>USD"],
  ]) { assert.equal(short(parseMoneyAbroad(ask, "USD")), want, ask); assert.equal(parseNowRequest(ask)?.kind, "fx", ask); }
});

test("weights, purchases, explanations and other talk stay where they were", () => {
  for (const ask of ["convert 5 pounds to kilos", "how much is 5 pounds", "how much is a pound of beef", "how much is a real tree", "what is a euro", "what is the yen", "how much is 100 dollars", "how much is 50 euros in germany",
    "how much is 20 dollars in gas", "how much was 100 dollars in 1950", "what does 50 dollars buy in japan", "is it cheaper to pay in euros or dollars", "price of gold in euros", "put 50 dollars in savings", "euros and dollars", "2 cups to try", "i won", "0 dollars in euros", "50 dollars in dollars", "", "50 dollars\nin euros"])
    assert.equal(parseMoneyAbroad(ask, "USD"), null, ask);
});

test("where the owner lives decides what dollars and pesos are", () => {
  assert.deepEqual(["Australia/Sydney", "America/Toronto", "America/Argentina/Buenos_Aires", "Europe/Paris", "America/Chicago", "UTC"].map(homeMoney), ["AUD", "CAD", "ARS", "EUR", "USD", "USD"]);
  assert.equal(short(parseMoneyAbroad("50 dollars in euros", "AUD")), "50 AUD>EUR");
  assert.equal(short(parseMoneyAbroad("50 us dollars in pesos", "ARS")), "50 USD>ARS");
  assert.equal(short(parseMoneyAbroad("how much is 100 yen", "EUR")), "100 JPY>EUR");
});

test("the next question goes with the sum before it, and only the one before it", () => {
  const last = parseMoneyAbroad("50 dollars in euros", "USD"), next = ask => short(followMoney(ask, last, "USD"));
  assert.deepEqual(["and in yen?", "what about 200?", "and 30 euros", "the other way round", "200 yen", "what about pounds"].map(next), ["50 USD>JPY", "200 USD>EUR", "30 EUR>USD", "50 EUR>USD", "200 JPY>EUR", "50 USD>GBP"]);
  for (const ask of ["tell me a joke", "and that", "2 more", "in general", "what about lunch"]) assert.equal(followMoney(ask, last, "USD"), null, ask);
  assert.equal(followMoney("and 200", null), null);
  assert.equal(short(moneyLast(["50 dollars in euros", "and in yen?", "what about 200?"], "USD")), "200 USD>JPY");
  assert.equal(moneyLast(["50 dollars in euros", "tell me a joke"], "USD"), null);
});

test("a weak currency keeps its digits, because the pair is read the strong way round", () => {
  const ask = parseMoneyAbroad("1000 yen in dollars", "USD");
  assert.deepEqual(quotedPair(ask), { one: "USD", other: "JPY", flip: true, symbol: "USDJPY=X" });
  assert.equal(moneyWords(moneyItem(ask, { rate: 160, time: 1, source: "Yahoo Finance" }), "9:00 AM"), "1,000 Japanese yen is 6.25 US dollars, at 160 to the US dollar, as of 9:00 AM.");
  const one = moneyItem(parseMoneyAbroad("1 dong in dollars", "USD"), { rate: 26000, time: 1, source: "Yahoo Finance" });
  assert.match(moneyWords(one, ""), /^1 Vietnamese dong is 0\.000038 US dollars/);
  assert.equal(inWords(1, "USD"), "1 US dollar");
  assert.equal(figure(1234.5, "MXN"), "1,234.50");
  assert.throws(() => moneyItem(ask, { rate: 0 }), /no usable rate/);
});

test("the answer names the money it chose when a word has several", () => {
  const say = ask => moneyWords(moneyItem(parseMoneyAbroad(ask, "USD"), { rate: 20, time: 1, source: "Yahoo Finance" }), "");
  assert.equal(say("50 dollars in pesos"), "50 US dollars is 1,000 Mexican pesos, at 20 to the US dollar. I took pesos to be Mexican pesos. Say the country if you meant others.");
  assert.doesNotMatch(say("50 dollars in Mexican pesos"), /I took/);
  assert.equal(say("a dollar in mexican pesos"), "1 US dollar is 20 Mexican pesos.");
});

test("every currency can be asked for by its name and has a pair the native side accepts", () => {
  for (const { code } of MONEY) {
    const pair = quotedPair({ from: code, to: code === "USD" ? "EUR" : "USD" }).symbol;
    assert.match(pair, /^[A-Z]{6}=X$/);
    assert.equal(parseMoneyAbroad(`5 ${code} in ${code === "USD" ? "EUR" : "USD"}`, "USD")?.from, code, code);
  }
  assert.match(readFileSync(new URL("../src-tauri/src/now_feeds.rs", import.meta.url), "utf8"), /"rates" if query\.is_empty\(\)/);
});

const look = answers => createLookups({ now: () => F.NOW, feed: async (kind, query) => { const out = answers(kind, query); if (out instanceof Error) throw out; return { text: out, fetched_at: F.NOW, stale: false, note: "" }; } });
const card = (ask, answers) => planCards(parseMoneyAbroad(ask, "USD"), look(answers)).cards[0];

test("the live pair answers, with its own time", async () => {
  const one = card("50 dollars in mexican pesos", (kind, query) => kind === "quote" && query === "USDMXN=X" ? fx("USDMXN", 20) : new Error("wrong lookup")), data = await one.load();
  assert.match(one.say(data), /^50 US dollars is 1,000 Mexican pesos, at 20 to the US dollar, as of /);
  const scene = sceneOf({ kind: one.kind, data });
  assert.deepEqual([scene.title, scene.big, scene.under], ["50 US dollars", "1,000", "Mexican pesos"]);
  assert.match(scene.source, /^Yahoo Finance · /);
  assert.doesNotMatch([scene.title, scene.big, scene.source, ...scene.facts.flat(), ...scene.line.ends, one.write(data)].join(" "), /undefined|null|NaN/);
});

test("Coinbase stands in when Yahoo has no answer or answers for something else", async () => {
  for (const yahoo of [new Error("limited"), fx("USDMXN", 20, { currency: "EUR" }), fx("USDMXN", 20, { instrumentType: "EQUITY" })]) {
    const one = card("50 euros in mexican pesos", kind => kind === "rates" ? TABLE : yahoo), data = await one.load();
    assert.equal(data.items[0].source, "Coinbase");
    assert.match(one.say(data), /^50 euros is about 1,250 Mexican pesos, at 25 to the euro, as of /);
    assert.ok(sceneOf({ kind: "fx", data }));
  }
  await assert.rejects(card("50 dollars in euros", kind => new Error(`${kind} is down`)).load(), /quote is down/);
  assert.throws(() => parseRates(TABLE, { one: "USD", other: "PLN" }), /no rate/);
  assert.throws(() => parseRates("<html>", { one: "USD", other: "EUR" }), /cannot read/);
  assert.equal(parseQuote(fx("USDMXN", 20)).currency, "MXN");
});

test("the app asks the follow-up with the messages before it", () => {
  assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /parseNowRequest\(asked\)\?\?\(childHere\?null:followMoney\(said,moneyAsked\(current\(\)\)\)\)/);
});
