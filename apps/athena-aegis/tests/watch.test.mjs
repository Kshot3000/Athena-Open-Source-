import assert from "node:assert/strict";
import test from "node:test";
import { EVERY, GIVE_UP, WATCH_LIMITS, amount, compare, decodeWatches, dueWatch, encodeWatches, inStock, linesOf, look, makeWatch, newsWords, pageAddress, parseWatchRequest, pathOf, pricesOn, waitsFor, watchProblem } from "../ui/watch-source.mjs";
import { createWatchRunner } from "../ui/watch-runner.mjs";

const NOW = new Date("2026-12-25T12:00:00Z"), later = hours => new Date(NOW.getTime() + hours * 3_600_000), made = { id: "w1", now: NOW };
const page = (text, more = {}) => ({ title: "Cast iron pan, 12 inch", url: "https://shop.example/pan", text, offer: null, ...more });

test("asks to watch a page, and the talk that is not one", () => {
  const ask = text => { const got = parseWatchRequest(text); return got && [got.action, got.address, got.kind, got.below ?? got.words ?? "", got.every].filter(Boolean).join(" "); };
  for (const [said, want] of [
    ["Watch https://shop.example/pan and tell me when it changes", "watch https://shop.example/pan any six"],
    ["Keep an eye on shop.example/pan", "watch https://shop.example/pan any six"],
    ["Athena, can you tell me when https://shop.example/pan drops below $50?", "watch https://shop.example/pan price 50 six"],
    ["track the price on www.shop.example/pan every day", "watch https://www.shop.example/pan price day"],
    ["let me know if shop.example/pan is back in stock", "watch https://shop.example/pan stock six"],
    ["monitor example.gov/permits hourly and tell me when it says \"applications open\"", "watch https://example.gov/permits says applications open hour"],
    ["notify me when the price of shop.example/tv falls to 1,200 dollars", "watch https://shop.example/tv price 1200 six"],
    ["open page watch", "open"], ["what pages are you watching?", "open"], ["watch a website for me", "open"],
  ]) assert.equal(ask(said), want, said);
  for (const said of ["watch a movie with me", "keep an eye on my dog", "tell me when dinner is ready", "read https://shop.example/pan", "what is shop.example", "watch report.pdf", "follow the recipe on food.example and make a list\nplease", "tell me about example.com", ""])
    assert.equal(parseWatchRequest(said), null, said);
});

test("only a public https page is an address", () => {
  assert.equal(pageAddress("http://shop.example/pan#top"), "https://shop.example/pan");
  for (const bad of ["", "pan", "file:///etc/passwd", "https://kim:pw@shop.example/", "https://shop.example:8080/", "https://localhost/", "https://192.168.1.1/", "javascript:alert(1)", "two words.com"]) assert.equal(pageAddress(bad), "", bad);
});

test("a change is a line that came or went, and a ticking clock is none", () => {
  const before = linesOf("Pan\nUpdated 3 minutes ago\n12:41 pm\n1,204 views\nMade in Ohio\nMade in Ohio"), after = linesOf("Pan\nUpdated 2 hours ago\n6:02 pm\n1,911 views\nMade in Ohio\nNew: a lid");
  assert.deepEqual(compare(before, after), { added: ["New: a lid"], removed: [] });
  const watch = makeWatch(page("Pan\nMade in Ohio"), { kind: "any" }, made);
  assert.equal(look(watch, page("Pan\nMade in Ohio"), later(6)), null);
  const news = look(watch, page("Pan\nMade in Texas"), later(12));
  assert.deepEqual([news.added, news.removed, watch.unread], [["Made in Texas"], ["Made in Ohio"], true]);
  assert.equal(look(watch, page("Pan\nMade in Texas"), later(18)), null, "told once");
  assert.equal(newsWords(watch, news), "The page you watch on shop.example has changed.");
});

test("a price is followed at its own place on the page", () => {
  assert.deepEqual([amount("$1,299.00"), amount("1.299,00 €"), amount("$45"), amount("1,299")], [1299, 1299, 45, 1299]);
  const text = price => `Free shipping over $35\nWas $80.00\nNow only ${price}\nLid $15.00`;
  const all = pricesOn(page(text("$59.99")));
  assert.deepEqual(all.map(each => each.said), ["$35", "$80.00", "$59.99", "$15.00"]);
  const watch = makeWatch(page(text("$59.99")), { kind: "price", pick: 2, below: 50 }, made);
  assert.equal(watchProblem(watch), ""); assert.equal(waitsFor(watch), "The price at $50 or less");
  assert.equal(look(watch, page(text("$55.00")), later(6)), null, "lower, but not low enough");
  const news = look(watch, page(text("$49.50")), later(12));
  assert.equal(newsWords(watch, news), "The price on shop.example went down from $55.00 to $49.50.");
  assert.equal(look(watch, page(text("$48.00")), later(18)), null, "it is below already");
  look(watch, page(text("$70.00")), later(24)); assert.ok(look(watch, page(text("$49.00")), later(30)), "up and down again is news again");
  assert.equal(look(watch, page("This pan is gone"), later(36)), null); assert.match(watch.reason, /can't find the price/);
});

test("the prices she read are kept as a line, and an older watch joins up what it can", () => {
  const shop = price => page("Pan", { offer: { price, currency: "USD" } }), watch = makeWatch(shop(89), { kind: "price", below: 60 }, made);
  for (const [i, price] of [89, 94, 94, 79].entries()) look(watch, shop(price), later(6 * (i + 1)));
  assert.deepEqual(pathOf(watch).map(step => [step.said, step.at]), [["$89.00", later(0).toISOString()], ["$94.00", later(12).toISOString()], ["$79.00", later(24).toISOString()]]);
  assert.deepEqual(decodeWatches(encodeWatches([watch])).watches[0], watch);
  for (let i = 0; i < 200; i++) look(watch, shop(70 + i % 2), later(30 + i)); assert.equal(watch.path.length, WATCH_LIMITS.path); assert.notEqual(watch.path[0].at, watch.created, "the oldest goes first"); assert.equal(watch.path.at(-1).value, 71); assert.equal(decodeWatches(encodeWatches([watch])).watches.length, 1);
  // What 0.1.7 kept: drops only, and no line.
  const old = (price, drops) => { const kept = makeWatch(shop(price), { kind: "price" }, made); delete kept.path; kept.looked = later(99).toISOString(); kept.events = drops.map(([was, is], i) => ({ at: later(10 * (i + 1)).toISOString(), was, is, added: [], removed: [] })).reverse(); return decodeWatches(encodeWatches([kept])).watches[0]; };
  const line = kept => pathOf(kept).map(step => step.said).join(" ");
  assert.equal(line(old(69, [["$89.00", "$79.00"], ["$79.00", "$69.00"]])), "$89.00 $79.00 $69.00");
  assert.equal(line(old(69, [["$89.00", "$79.00"], ["$85.00", "$69.00"]])), "$69.00", "nobody saw when it went up to 85");
  assert.equal(line(old(75, [["$89.00", "$69.00"]])), "$75.00"); assert.equal(line(old(89, [])), "$89.00");
  const grown = old(69, [["$89.00", "$69.00"]]); look(grown, shop(72), later(120)); assert.equal(line(grown), "$89.00 $69.00 $72.00");
  // A line that can't be read costs the line, never the page.
  for (const path of ["x", [{ at: "never", value: 1, said: "$1" }], [null]]) { const [kept] = decodeWatches(encodeWatches([{ ...watch, path }])).watches; assert.ok(kept && !kept.path); assert.ok(pathOf(kept).length); }
  assert.deepEqual(pathOf(makeWatch(page("Pan"), { kind: "any" }, made)), []);
});

test("what the shop says about itself goes before the words on the page", () => {
  const shop = (price, in_stock) => page("Pan\nFrom $10\nSold out in blue", { offer: { price, currency: "USD", in_stock } });
  assert.equal(pricesOn(shop(89, true))[0].said, "$89.00"); assert.equal(inStock(shop(89, true)), true);
  const watch = makeWatch(shop(89, true), { kind: "price", below: 0 }, made);
  assert.equal(look(watch, shop(95, true), later(6)), null); assert.equal(look(watch, shop(79, true), later(12)).is, "$79.00");
  const stock = makeWatch(shop(89, false), { kind: "stock" }, made);
  assert.equal(look(stock, shop(89, false), later(6)), null); assert.ok(look(stock, shop(89, true), later(12))); assert.equal(look(stock, shop(89, true), later(18)), null);
  assert.equal(inStock(page("Pan\nCurrently unavailable\nAdd to cart")), false); assert.equal(inStock(page("Pan\nAdd to cart")), true); assert.equal(inStock(page("Pan")), null);
});

test("words that appear are told once", () => {
  const watch = makeWatch(page("Permits\nClosed"), { kind: "says", words: "applications open" }, made);
  assert.equal(look(watch, page("Permits\nClosed"), later(1)), null);
  assert.deepEqual(look(watch, page("Permits\nApplications open on Monday"), later(2)).added, ["Applications open on Monday"]);
  assert.equal(look(watch, page("Permits\nApplications open on Monday"), later(3)), null);
  assert.match(watchProblem(makeWatch(page("x"), { kind: "says", words: "" }, made)), /words to wait for/);
  assert.match(watchProblem(makeWatch(page("no money here"), { kind: "price" }, made)), /no price/);
});

test("what is kept is checked when it is read again", () => {
  const watch = makeWatch(page("Pan\n$5"), { kind: "price" }, made), raw = encodeWatches([watch]);
  assert.deepEqual(decodeWatches(raw).watches, [watch]);
  const bad = JSON.parse(raw); bad.watches.push({ ...watch, address: "https://192.168.1.1/" }, { ...watch, every: "constructor" });
  assert.equal(decodeWatches(JSON.stringify(bad)).watches.length, 1); assert.match(decodeWatches(JSON.stringify(bad)).problem, /left out/);
  assert.match(decodeWatches("{").problem, /could not be read/); assert.equal(decodeWatches(null).problem, "");
});

test("she looks when it is time, one page at a time, and stops after a few failures", async () => {
  let now = NOW, text = "Pan\nOld", fail = "", permission = "ask", n = 0;
  const seen = [], told = [], runner = createWatchRunner({ readPage: async url => { seen.push(url); if (fail) throw new Error(fail); return page(text); }, permissions: () => ({ "web-fetch": permission }), now: () => now, id: () => `w${++n}`, save: () => {}, changed: () => {}, news: (watch, news) => told.push([watch.id, news.added]) });
  const first = await runner.see("https://shop.example/pan"), { watch } = runner.add(first, { kind: "any", every: "hour" });
  assert.equal(runner.tick(), null, "not yet"); now = later(1); text = "Pan\nNew";
  assert.equal(dueWatch(runner.watches, now), watch); await runner.tick(); assert.deepEqual(told, [["w1", ["New"]]]);
  now = later(2); permission = "deny"; assert.equal(runner.tick(), null); await assert.rejects(runner.see("https://shop.example/pan"), /Deny/); permission = "ask";
  fail = "The site answered HTTP 403";
  for (let i = 0; i < GIVE_UP; i++) { now = new Date(now.getTime() + EVERY.hour); await runner.tick(); }
  assert.deepEqual([watch.state, watch.reason], ["paused", "The site answered HTTP 403"]);
  runner.pause("w1", false); fail = "Athena could not resolve that host.";
  for (let i = 0; i < GIVE_UP + 2; i++) { now = new Date(now.getTime() + EVERY.hour); await runner.tick(); }
  assert.equal(watch.state, "on", "without internet she keeps trying");
  while (!runner.add(first, { kind: "any" }).problem); assert.equal(runner.watches.length, WATCH_LIMITS.watches);
  assert.ok(new Set(seen).size === 1);
});
