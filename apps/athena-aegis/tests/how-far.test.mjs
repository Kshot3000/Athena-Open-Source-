import { test } from "node:test";
import assert from "node:assert/strict";
import { citiesOnTheWay, farFromHome, howFar, measure, parseFarRequest, wayIn, withWayHint } from "../ui/how-far.mjs";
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

// MAP-TALK-1: asked from home, her small model gave a figure from nowhere: it knows no map and not the owner's town.
const DALLAS = { name: "Dallas", region: "Texas", code: "US", lat: 32.78, lon: -96.8 }, from = (text, home = DALLAS) => farFromHome(parseFarRequest(text), home);
test("a city is measured from the owner's own town", () => {
  for (const text of ["how far is Chicago", "How far away is Chicago from here?", "how many miles to chicago", "how long does it take to drive to Chicago", "how far am I from Chicago, please", "what's the distance to Chicago, Illinois", "how long to get to chicago by car"]) assert.match(from(text), /^Chicago is about 800 miles \(1,300 km\) from Dallas in a straight line\. By road it is roughly 850 to 1,050 miles, so about 13 to 16 hours of driving/, text);
  assert.match(from("how long is the flight to london"), /^London is .+ from Dallas .+ A direct flight takes about 10 hours/);
  for (const text of ["how do I get to Denver", "directions to denver", "what's the best way to get to Denver from here"]) assert.match(from(text), /By road .+ A direct flight .+ use a map app for the way there\.$/, text);
  assert.equal(parseFarRequest("directions to denver").how, "turns"); assert.equal(parseFarRequest("how do I get to denver").how, "way");
  assert.match(from("how far is springfield"), /^Springfield, Missouri is/, "of two, the nearest, and which one it is"); assert.match(from("how far is portland"), /^Portland, Oregon is/); assert.match(from("how far is Dallas"), /already/);
});
test("without a town nothing is guessed, and no road crosses the sea", () => {
  assert.match(farFromHome(parseFarRequest("how far is chicago"), null), /don't know which town you are in/); assert.doesNotMatch(farFromHome(parseFarRequest("how far is chicago"), null), /\d/);
  for (const home of [{ name: "Hilo", region: "Hawaii", code: "US", lat: 19.7, lon: -155.1 }, { name: "Hilo", lat: 19.7, lon: -155.1 }, { name: "Havana", lat: 23.11, lon: -82.37 }]) assert.doesNotMatch(from("how far is chicago", home), /By road/, home.name);
  // A town from a map kept here comes with no country.
  assert.match(from("how far is Seattle", { name: "Bozeman", lat: 45.68, lon: -111.04 }), /from Bozeman .+ By road/);
});
test("what is no city, or asks for more, goes on", () => {
  for (const text of ["how far is mars", "how far is the airport", "how do I get to sleep", "how far is it to walk to denver", "how long until christmas", "how far is portland, maine", "how do I get to Chicago's airport", "how far is denver from chicago", "how far along is chicago", "directions to make pancakes", "how do i get there", ""]) assert.equal(parseFarRequest(text), null, text);
});
test("walking, running and cycling a distance", () => {
  for (const [text, said] of [["how long does it take to walk 3 miles", /^3 miles are about \*\*55 minutes to 1 hour 5 minutes\*\* of walking/], ["how long to walk a mile", /^1 mile is about \*\*18 to 20 minutes/], ["how long would it take to bike 10 km", /\*\*30 to 40 minutes\*\* of cycling/], ["how long does it take to run 5k?", /^5 km are about \*\*25 to 35 minutes/]]) assert.match(parseQuickRequest(text)?.answer ?? "", said, text);
  for (const text of ["how long to walk to denver", "how long should I walk 3 dogs", "how long does it take to walk 0 miles"]) assert.doesNotMatch(parseQuickRequest(text)?.answer ?? "", /everyday pace/, text);
});
