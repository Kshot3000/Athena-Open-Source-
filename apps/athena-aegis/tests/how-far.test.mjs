import { test } from "node:test";
import assert from "node:assert/strict";
import { citiesOnTheWay, howFar, measure, wayIn, withWayHint } from "../ui/how-far.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

test("the way between two cities is measured, not remembered", () => {
  const said = howFar("how far is Denver from Chicago");
  assert.match(said, /^Chicago to Denver is about 900 miles \(1,450 km\) in a straight line\. By road it is roughly 1,000 to 1,200 miles, so about 15 to 18 hours/);
  assert.match(said, /estimate/);
  assert.equal(parseQuickRequest("how far is denver from chicago?").answer, said);
});
test("real roads fall inside the estimate", () => {
  // Miles by road, as motoring guides give them.
  for (const [text, road] of [["how far is dallas from houston", 240], ["distance from boston to nyc", 215], ["how far is it from la to las vegas", 270], ["how far is kansas city from st. louis", 250], ["how far is chicago from denver", 1003], ["how far is los angeles from new york", 2790]]) {
    const way = wayIn(text), [low, high] = measure(way).road.replace(/,/g, "").match(/\d+/g).map(Number);
    assert.ok(low <= road * 1.05 && high >= road * .95, `${text}: ${low} to ${high}, really ${road}`);
  }
});
test("no road is offered across the sea", () => {
  for (const text of ["how far is london from new york", "how far is honolulu from san francisco", "how long is the flight from los angeles to tokyo"]) { const said = howFar(text); assert.doesNotMatch(said, /By road/, text); assert.match(said, /in the air/, text); }
});
test("one name for two cities is settled by the other, by the state, or not at all", () => {
  // The table holds Portland in Oregon only, and that is not the one.
  assert.equal(wayIn("how far is portland, maine from boston"), null);
  assert.equal(wayIn("how far is portland or from seattle").to.region, "OR");
  assert.equal(wayIn("a flight from boston in march to austin").from.region, "MA");
  assert.equal(wayIn("how far is vancouver from seattle").to.code, "CA");
  assert.equal(wayIn("how far is birmingham from london").to.code, "GB");
  assert.equal(wayIn("how far is birmingham from atlanta").to.region, "AL");
  assert.equal(wayIn("how far is springfield from chicago"), null);
});
test("anything else goes to her", () => {
  for (const text of ["how far is saturn from earth", "how far is it to denver", "how long do i boil eggs", "how far along is the house from last week", "how long does shipping take from chicago to denver", "nice to meet you", "from now on be brief", ""]) assert.equal(howFar(text), null, text);
});
test("a trip is planned on measured figures", () => {
  const ask = [{ role: "user", content: "were driving to denver from chicago with 2 kids, how long and where do we stop" }], sent = withWayHint(ask, ask[0].content);
  assert.match(sent[0].content, /Chicago to Denver is about 900 miles in a straight line, roughly 1,000 to 1,200 miles by road and 15 to 18 hours/);
  assert.match(sent[0].content, /Cities near that line, in order: Cedar Rapids \(3 to 4 hours from Chicago\), Omaha \(7 to 9 hours from Chicago\)\./);
  assert.deepEqual(screenInput(sent[0].content), []);
  assert.deepEqual(citiesOnTheWay(wayIn("from dallas to houston")), []);
  const chat = [{ role: "user", content: "i moved from chicago to denver and i feel lonely" }]; assert.equal(withWayHint(chat, chat[0].content), chat);
});
