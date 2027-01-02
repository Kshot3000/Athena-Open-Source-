// WATCH-TALK-1: pages to keep an eye on, asked for and talked about as people do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createWatchRunner } from "../ui/watch-runner.mjs";
import { watchTalking } from "../ui/watch-does.mjs";
import { calledIn, everyIn, named, watchReal, wishOf } from "../ui/watch-real.mjs";
import { decodeWatches, encodeWatches, look, makeWatch, newsWords, waitsFor } from "../ui/watch-source.mjs";

const PAN = "https://shop.example/pan", kettle = { id: "k", name: "Halden kettle, 1.7 liters", address: "https://shop.example/kettle", kind: "price", price: 89, said: "$89.00" }, shoes = { id: "s", name: "Air Max 90", called: "running shoes", address: "https://feet.example/am", kind: "stock" };
const cold = said => watchReal(said), near = said => watchReal(said, { near: true, watches: [kettle], about: "k" }), own = said => watchReal(said, { watches: [kettle] }), two = said => watchReal(said, { watches: [kettle, shoes] });
const wants = (read, rows) => { for (const [said, want] of rows) { const got = read(said); if (want === null) assert.equal(got, null, said); else { assert.ok(got, said); for (const [key, value] of Object.entries(want)) assert.deepEqual(got[key], value, `${said}: ${key} of ${JSON.stringify(got)}`); } } };
const wish = (kind, more = {}) => ({ said: true, kind, ...more });

test("a wish with its address begins at once", () => {
  wants(cold, [[`${PAN} let me know when it's under 50`, { do: "start", address: PAN, wish: wish("price", { below: 50 }) }], [`when ${PAN} drops below $40 tell me`, { do: "start", wish: wish("price", { below: 40 }) }], ["check shop.example/pan every day for changes", { do: "start", address: PAN, wish: wish("any", { every: "day" }) }],
    [`this is sold out, tell me when it's back: ${PAN}`, { do: "start", wish: wish("stock") }], [`can you watch ${PAN}`, { do: "start", wish: { said: false, kind: "any" } }], ["tell me when the price on shop.example/pan changes", { do: "start", wish: wish("price", { move: "any" }), called: "" }], [`let me know if the price of these shoes drops 20 percent ${PAN}`, { do: "start", wish: wish("price", { off: 20 }), called: "shoes" }], [`let me know when tickets go on sale ${PAN}`, { do: "start", wish: wish("stock") }]]);
  for (const said of ["tell me if shop.example/pan is legit", `is ${PAN} a scam`, `read ${PAN}`, "what is shop.example", "tell me about example.com", "watch report.pdf", "watch a movie with me"]) assert.ok(["none", undefined].includes(cold(said)?.do), said);
});
test("without an address she asks for one, and takes the one named a moment ago", () => {
  wants(cold, [["tell me when the price of this drops", { do: "ask", wish: wish("price"), called: "" }], ["tell me when the PS5 is back in stock", { do: "ask", wish: wish("stock"), called: "PS5" }], ["watch the price of the Ninja blender on Amazon", { do: "ask", called: "Ninja blender" }], ["set a price alert for AirPods", { do: "ask", called: "AirPods" }], ["tell me when flights to Miami get cheaper", { do: "ask", wish: wish("price") }], ["let me know when registration opens for swim class", { do: "ask", wish: wish("any") }], ["tell me when bitcoin drops below 50000", { do: "ask", market: true }], ["let me know when the concert tickets go on sale", { do: "ask", wish: wish("stock") }],
    ...["let me know when dinner is ready", "tell me when it's 5 o'clock", "tell me when you are done", "let me know when the power is back", "tell me when it gets below 30 degrees", "tell me when it goes up", "track the price of bitcoin", "let me know if you need anything", "remind me when I get home", "has the price dropped yet", "stop watching it", "make it 40"].map(said => [said, null])]);
  assert.deepEqual(watchReal("tell me when the price drops", { before: PAN }), { do: "start", address: PAN, wish: wish("price"), called: "" });
  const asking = { near: true, asking: { wish: wish("price"), called: "tv" } }; for (const [said, what] of [["how do i get the address", "link"], ["amazon", "shop"], ["never mind", "no"], ["under 300", "ask"]]) assert.equal(watchReal(said, asking)?.do, what, said);
  assert.deepEqual(watchReal("here: https://shop.example/tv", asking), { do: "start", address: "https://shop.example/tv", wish: wish("price"), called: "tv" }); assert.equal(watchReal("what's the weather", asking), null);
});
test("what is said right after it", () => {
  const limit = (kind, more) => ({ do: "limit", id: "k", wish: wish(kind, more) });
  wants(near, [["only if it goes under $50", limit("price", { below: 50 })], ["make it 40", limit("price", { at: 40 })], ["20% off", limit("price", { off: 20 })], ["4.80 dollars less", limit("price", { less: 4.8 })], ["any lower price", limit("price")], ["tell me when it goes up", limit("price", { move: "up" })], ["tell me when it's back in stock instead", limit("stock")], ["let me know about any change", limit("any")], ["when it says \"in stock now\"", limit("says", { words: "in stock now" })],
    ["check it every hour", { do: "every", every: "hour" }], ["every 30 minutes", { do: "every", every: "hour", near: true }], ["check every morning at 8", { do: "every", every: "day", hour: true }], ["more often", { do: "every", step: -1 }], ["has it dropped", { do: "look" }], ["how much is it now", { do: "look" }], ["any change", { do: "look" }], ["what changed", { do: "changes" }], ["stop", { do: "stop" }], ["delete it", { do: "drop" }], ["i bought it", { do: "bought" }], ["undo", { do: "undo" }], ["will you email me", { do: "tell" }], ["what was the lowest price", { do: "past" }], ["open it", { do: "open" }],
    ...["thanks", "how do I make tea", "any ideas for dinner", "add milk to my list", "remind me at 5", "tell me at 4", "at 11 call mom", "make it under 5 MB", "when does the bank open", "any new emails", "every day at 9 send an email to Bob", "a drop of oil on each hinge", "what is the capital of France", "buy one get one half off 30 dollars"].map(said => [said, null])]);
});
test("by name, and when nobody spoke of it just now", () => {
  wants(own, [["has the price of the kettle dropped", { do: "look", id: "k" }], ["how much is the kettle", { do: "look", id: "k" }], ["stop watching the kettle", { do: "stop", id: "k" }], ["check the kettle every hour", { do: "every", id: "k" }], ["i bought the kettle", { do: "bought", id: "k" }], ["are you still watching the kettle", { do: "when", id: "k" }], ["what are you watching", { do: "list" }], ["has the price dropped yet", { do: "look", id: "k" }],
    ...["stop watching the kids", "is the kettle on", "how is the weather", "what is the price of gas", "has anything changed", "how's mom doing", "show my watchlist", "ok open that page", "make it 40", "stop", "undo", "every hour", "what is the kettle"].map(said => [said, null])]);
  wants(two, [["are the running shoes back in stock yet", { id: "s" }], ["any price drops", { do: "look", ids: ["k", "s"] }], ["stop watching everything", { do: "stop", ids: ["k", "s"] }], ["cancel the kettle alert", { do: "drop", id: "k" }]]);
  assert.deepEqual(named("the shoe", [kettle, shoes]), [shoes]); assert.deepEqual(named("the toaster", [kettle, shoes]), []); assert.equal(calledIn("tell me when the price of this drops"), ""); assert.equal(everyIn("on friday"), null); assert.equal(wishOf("good morning").said, false);
});

const made = new Date("2027-01-02T09:00:00Z"), at = hours => new Date(made.getTime() + hours * 3_600_000);
test("a price that goes up or only moves, and what older versions kept", () => {
  const shop = price => ({ title: "Pan", url: PAN, offer: { price, currency: "USD" }, text: "Pan" }), up = makeWatch(shop(80), { kind: "price", move: "up" }, { id: "1", now: made }), over = makeWatch(shop(80), { kind: "price", above: 100 }, { id: "2", now: made }), any = makeWatch(shop(80), { kind: "price", move: "any", called: "my pan" }, { id: "3", now: made });
  assert.deepEqual([up, over, any].map(waitsFor), ["A higher price", "The price at $100 or more", "A different price"]);
  for (const watch of [up, over, any]) { const seen = [75, 90, 90, 110].map((price, i) => look(watch, shop(price), at(i + 1))).map(news => news && newsWords(watch, news)); assert.deepEqual(seen.map(Boolean), watch === up ? [false, true, false, true] : watch === over ? [false, false, false, true] : [true, true, false, true]); assert.match(seen[3], /went up from \$90\.00 to \$110\.00/); }
  assert.deepEqual(decodeWatches(encodeWatches([up, over, any])).watches, [up, over, any]); const [kept] = decodeWatches(encodeWatches([{ ...any, move: "sideways", above: "x", called: 7 }])).watches; assert.ok(kept && !("move" in kept) && !("above" in kept) && !("called" in kept));
  const plain = makeWatch(shop(80), { kind: "price", below: 60 }, { id: "4", now: made }); assert.ok(!("move" in plain) && !("above" in plain) && !("called" in plain), "as 0.1.8 wrote it");
});

/** The whole talk, with invented pages. */
function talking({ permission = "allow" } = {}) {
  const shop = { price: 89, stock: false, down: "" }, seen = [], opened = []; let n = 0, now = made;
  const runner = createWatchRunner({ readPage: async url => { seen.push(url); if (shop.down) throw new Error(shop.down); if (url.includes("plain")) return { title: "Plain", url, offer: null, text: "Nothing here" }; if (url.includes("many")) return { title: "Lamps", url, offer: null, text: "Desk lamp\n$59.99\nFloor lamp\n$120.00" }; if (url.includes("show")) return { title: "The Lanterns", url, offer: null, text: shop.stock ? "Add to cart" : "Sold out" }; return { title: "Halden kettle", url, offer: { price: shop.price, currency: "USD", in_stock: true }, text: "Kettle" }; }, permissions: () => ({ "web-fetch": permission }), now: () => now, id: () => `w${++n}`, save: () => {}, changed: () => {}, news: () => assert.fail("told twice") });
  const t = { messages: [] }, view = { isOpen: false, open: () => opened.push("open"), choose: () => opened.push("choose"), chosen: id => opened.push(id) };
  const app = watchTalking({ runner, view, page: url => opened.push(url), when: date => date.toISOString().slice(0, 16), phone: false, finish(message, words) { message.content = words; }, answerLocally(chat, said, words, source) { chat.messages.push({ role: "user", content: said }, { role: "assistant", content: words, source }); } });
  const say = async said => { const before = t.messages.length, got = app.hear(said, said, t, {}); await new Promise(done => setTimeout(done, 5)); if (!got) { t.messages.push({ role: "user", content: said }, { role: "assistant", content: "MODEL" }); return null; } assert.equal(t.messages.length, before + 2); return t.messages.at(-1).content; };
  return { say, runner, shop, seen, opened, t, later: hours => { now = at(hours); } };
}
test("one talk from the wish to the news", async () => {
  const { say, runner, shop, seen, later } = talking();
  assert.match(await say("tell me when the price of this drops"), /^I can do that for a page on the web/); assert.equal(seen.length, 0); assert.match(await say("under $60"), /^All right, when it is 60 or less\. Now paste/);
  assert.match(await say("https://shop.example/kettle"), /^I'm watching “Halden kettle” on shop\.example\. It costs \$89\.00 now, and I tell you when it is \$60 or less/); assert.deepEqual([runner.watches[0].below, runner.watches[0].every], [60, "six"]);
  later(1); shop.price = 79; assert.equal(await say("has it dropped"), "Yes, it went down, from $89.00 to $79.00. That is still $19 above your $60."); assert.equal(await say("how much is it now"), "No change: it is still $79.00. That is still $19 above your $60.");
  assert.match(await say("make it 90"), /when it is \$90 or more\. It is \$79\.00 now/); assert.match(await say("undo"), /As it was before: I tell you when it is \$60 or less/); assert.equal(runner.watches[0].above, undefined);
  assert.match(await say("under 80"), /already, so there is nothing to wait for/); assert.equal(runner.watches[0].below, 60); assert.match(await say("twice a day"), /every 6 hours already/); assert.equal(await say("thank you"), null);
  assert.match(await say("stop watching the kettle"), /^I stopped watching/); assert.equal(runner.watches[0].state, "paused"); assert.match(await say("undo"), /watching “Halden kettle” again/); assert.match(await say("delete it"), /off the list/); assert.equal(runner.watches.length, 0); assert.match(await say("undo"), /is back/); assert.equal(runner.watches.length, 1);
});
test("she never claims a watch she does not have", async () => {
  const { say, runner, shop, opened } = talking();
  shop.down = "The site answered HTTP 404"; assert.match(await say("tell me when https://shop.example/kettle drops"), /404\. So I am not watching it/); assert.equal(runner.watches.length, 0); shop.down = "";
  assert.match(await say("tell me when https://shop.example/kettle is under $100"), /^It is \$89\.00 right now, so there is nothing to wait for/); assert.equal(runner.watches.length, 0); assert.match(await say("any lower price"), /^I'm watching .+ when it goes down/); assert.equal(runner.watches.length, 1);
  assert.match(await say("tell me when https://shop.example/plain gets cheaper"), /^I can read no price on this page, so I tell you about any change on it instead/); assert.equal(runner.watches[0].kind, "any"); assert.match(await say("let me know when https://shop.example/plain is back in stock"), /^The page does not say whether it can be had/); assert.equal(runner.watches.length, 2, "the same page is not watched twice");
  assert.match(await say("tell me when the price on shop.example/many drops"), /\$59\.99 or \$120\.00\. Which one/); assert.match(await say("120"), /costs \$120\.00 now/); assert.ok(opened.includes("choose"));
  assert.match(await say("watch https://shop.example/show"), /What should I wait for/); assert.match(await say("when it's back in stock"), /I tell you when it is in stock/); shop.stock = true; assert.equal(await say("is it in stock"), "Yes, it is in stock now.");
  assert.match(await say("stop watching it"), /^I stopped watching “The Lanterns”/); await say("tell me a joke"); assert.match(await say("stop watching it"), /^Which one: /); assert.match(await say("the kettle"), /^I stopped watching “Halden kettle”/);
  assert.match(await say("delete all my price alerts"), /^Take all 4 pages off\?/); assert.equal(runner.watches.length, 4); assert.match(await say("no"), /stays as it is/); assert.equal(runner.watches.length, 4);
  const shut = talking({ permission: "deny" }); assert.match(await shut.say("tell me when https://shop.example/kettle drops"), /Web access is set to Deny.+not watching it/); assert.equal(shut.seen.length, 0);
});
test("every sentence of the guide is understood", () => {
  const guide = readFileSync(new URL("../../../docs/PAGE_WATCH.md", import.meta.url), "utf8").split("## Said as people say it")[1].split("\n## ")[0], lines = [...guide.matchAll(/"([^"]+)"/g)].map(hit => hit[1]).filter(said => said !== "this"); assert.ok(lines.length > 35, String(lines.length));
  for (const said of lines) assert.ok(cold(said) ?? near(said) ?? own(said) ?? watchReal(said, { near: true, asking: { wish: wish("price"), called: "" } }), said);
});
