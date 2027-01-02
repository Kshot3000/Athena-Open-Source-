// MAP-REAL-1: what people say about the places Maps just showed, what she asks
// them, and first sentences the older reader left to her small model.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mapAlone, mapNext, reachOf } from "../ui/map-real.mjs";
import { mapTalking } from "../ui/map-does.mjs";
import { parseMapRequest } from "../ui/map-source.mjs";
import { whereTo } from "../ui/where-to.mjs";

const NOW = new Date(2027, 0, 1, 14, 10);
const SHOPS = [["CVS Pharmacy", 41.882, -87.627], ["Walgreens", 41.8795, -87.634], ["Lou's Corner Drugs", 41.91, -87.66]].map(([name, lat, lon]) => ({ name, kind: "pharmacy", lat, lon }));
const FOUND = { about: "pharmacy", from: { name: "Chicago", lat: 41.88, lon: -87.63, town: true }, label: "the middle of Chicago", places: SHOPS, at: 0 };
const WAY = { places: [SHOPS[0]], at: 0, way: { from: { name: "Navy Pier", lat: 41.89, lon: -87.6 }, to: SHOPS[0], mode: "walk", ways: {} } };
const reads = (held, rows) => { for (const [said, want] of rows) { const got = mapNext(said, held, NOW); assert.deepEqual(got && Object.fromEntries(Object.keys(want ?? {}).map(key => [key, got[key]])), want, said); } };

test("the next sentence is about the places she showed", () => {
  reads(FOUND, [
    ["the second one", { do: "pick", at: 1 }], ["what about Walgreens?", { do: "pick", at: 1 }], ["tell me about Lou's", { do: "pick", at: 2 }], ["number 3", { do: "pick", at: 2 }], ["the last one", { do: "pick", at: 2 }],
    ["how far is it?", { do: "time", at: 0, mode: "" }], ["How long is the walk to Walgreens", { do: "time", at: 1, mode: "walk" }], ["can I walk there", { do: "time", mode: "walk" }], ["how far is it from Union Station", { do: "time", from: "Union Station" }],
    ["take me to the second one", { do: "route", at: 1 }], ["how do I get there by bike", { do: "route", mode: "bike" }], ["let's go", { do: "route", at: 0 }],
    ["what's the address", { do: "address", at: 0 }], ["where exactly is it", { do: "address", at: 0 }],
    ["is it open?", { do: "fact", kind: "hours", at: 0 }], ["what time does Walgreens close tonight", { do: "fact", kind: "hours", at: 1 }], ["which one is open on Sunday", { do: "fact", kind: "hours", which: true }], ["do you have their phone number", { do: "fact", kind: "phone" }], ["is it any good", { do: "fact", kind: "rated" }], ["do they have a drive thru", { do: "fact", kind: "drive thru" }],
    ["what else is there", { do: "list" }], ["any others?", { do: "list" }], ["another one", { do: "next" }], ["I don't like that one", { do: "next" }], ["how many are there", { do: "count" }], ["is there one closer", { do: "closest" }],
    ["and coffee?", { do: "find", about: "coffee" }], ["what about a gas station", { do: "find", about: "gas station" }], ["is there parking near there", { do: "find", about: "parking", near: 0 }], ["any coffee near Walgreens", { do: "find", about: "coffee", near: 1 }],
    ["only within a mile", { do: "find", about: "pharmacy", within: 1.609 }], ["I'm at 120 Main Street", { do: "here", place: "120 Main Street" }], ["that's where I am", { do: "here", at: 0 }], ["show it on the map", { do: "show" }]]);
});
test("what is about something else is left alone", () => {
  for (const said of ["what's the weather", "thanks", "play some jazz", "set a timer for 5 minutes", "add milk to my list", "buy milk", "remind me to go there at 5", "last week", "show me the first photo", "open the last invoice", "is it safe to eat raw eggs", "how long do I boil eggs", "how far is it from Chicago to Milwaukee", "how much is that at 18 an hour", "make an appointment with Dr. Lee friday at 2",
    "I'm at the store, add milk to my list", "I'm at a loss", "I'm at the grocery store", "I work at a school", "how long will it last", "No list.", "open the library", "exercise", "Spanish", "translate that", "what is ibuprofen for", "no", "the fourth amendment"]) assert.equal(mapNext(said, FOUND, NOW), null, said);
  assert.equal(mapNext("the second one", null, NOW), null);
});
test("the next sentence is about the way", () => {
  reads(WAY, [["and by car?", { do: "mode", mode: "drive" }], ["is it faster to drive", { do: "mode", mode: "drive" }], ["what's the fastest way", { do: "compare" }], ["how long does it take", { do: "mode", mode: "walk" }], ["what are the directions", { do: "steps" }], ["what's the first step", { do: "step", at: 0 }], ["then what?", { do: "step", at: "next" }], ["next", { do: "step", at: "next" }],
    ["how do I get back", { do: "back" }], ["is there traffic", { do: "traffic" }], ["can I take the train", { do: "transit" }], ["when will I get there", { do: "arrive", at: 850 }], ["what time would I get there if I leave at 5", { do: "arrive", at: 1020 }], ["when should I leave to be there by 6 pm", { do: "leave", at: 1080 }], ["if I leave at 9", { do: "arrive", at: 1260 }],
    ["from Union Station instead", { do: "other", from: "Union Station" }], ["to Willis Tower instead", { do: "other", to: "Willis Tower" }], ["and coffee near there", { do: "find", about: "coffee", near: 0 }], ["is it open", { do: "fact", kind: "hours" }], ["thanks", null], ["play music", null], ["how far is it from la to las vegas", { do: "mode" }].slice(0, 1).concat([null])]);
});
test("her own questions are answered in the chat", () => {
  reads({ ask: "town", request: {} }, [["Chicago", { do: "town", town: "Chicago" }], ["I'm in Naperville.", { do: "town", town: "Naperville" }], ["i live in springfield illinois", { do: "town", town: "springfield illinois" }], ["60601", { do: "town", town: "60601" }], ["never mind", { do: "no" }], ["I'm tired", null], ["Where's Mount Everest?", null], ["play music", null]]);
  reads({ ask: "offer", request: {} }, [["Yes, please!", { do: "fetch" }], ["ok download it", { do: "fetch" }], ["press the button", { do: "fetch" }], ["smaller", { do: "size", by: -1 }], ["how big is it", { do: "howbig" }], ["no", { do: "no" }], ["no, I'm in Naperville", { do: "town", town: "Naperville" }], ["do it again", null], ["thanks", null], ["Settings", null]]);
  reads({ ask: "start", to: SHOPS[0], places: [SHOPS[0]], at: 0 }, [["Union Station", { do: "start", name: "Union Station" }], ["from Navy Pier", { do: "start", name: "Navy Pier", sure: true }], ["120 Main Street", { do: "start", sure: true }], ["I'm at Willis Tower", { do: "here", place: "Willis Tower" }], ["here", { do: "unknown" }], ["what's the weather", null], ["play some music", null]]);
  reads({ ...FOUND, ask: "web" }, [["yes", { do: "look" }], ["look it up", { do: "look" }], ["no thanks", { do: "no" }], ["the second one", { do: "pick", at: 1 }]]);
});
test("plain first sentences about places reach Maps", () => {
  const here = { saved: true, areas: ["Chicago"] };
  for (const [said, about, more = {}] of [["which pharmacy is closest", "pharmacy"], ["where can I get my car washed", "car wash"], ["where can I get an oil change", "mechanic"], ["find me a place to get my hair cut", "hairdresser"], ["where can I buy stamps", "post office"], ["where can I get a key made", "hardware store"], ["find a playground for the kids", "playground"], ["is there a Walgreens around", "walgreens"], ["what pizza places do we have around here", "pizza"],
    ["closest place to get coffee", "coffee"], ["I'm hungry, what's close by", "food"], ["we need to stop for gas", "gas station"], ["how far is Walmart from here", "walmart"], ["where's a good place for breakfast", "breakfast", { rated: true }], ["restaurants within 2 miles of me", "restaurant", { within: 3.218 }], ["what's the address of the nearest post office", "post office", { address: true }], ["gas station on the way home", "gas station", { along: true }]]) {
    assert.equal(parseMapRequest(said), null, `${said}: the older reader has it now`); for (const where of [{}, here]) assert.deepEqual(mapAlone(said, where), { action: "find", about, near: "", ...more }, said);
  }
  for (const [said, about, near] of [["what restaurants are around Times Square", "restaurant", "Times Square"], ["coffee shops near Union Station in Chicago", "coffee", "Union Station"], ["is there anywhere to eat near the airport", "food", "airport"]]) { assert.deepEqual(mapAlone(said, here), { action: "find", about, near }, said); assert.equal(mapAlone(said), null, said); }
  for (const [said, action] of [["which maps do I have", "maps"], ["delete the map of Chicago", "drop"], ["update my maps", "renew"], ["do my maps work offline", "offline"], ["where am I", "where"], ["directions home", "home"], ["what's around here", "kinds"], ["forget where I am", "forget"], ["find 233 S Wacker Dr", "show"], ["how do I get to Navy Pier", "route"]]) assert.equal(mapAlone(said, here)?.action, action, said);
  for (const said of ["delete the map of my garden", "buy stamps by Friday", "exercise 30 min walk", "what's the best way to learn guitar", "where can I get some money", "where can I sleep tonight", "what's going on around here", "find my notes", "where can I find my photos", "weather near me", "how do I get rid of ants"]) assert.equal(mapAlone(said, here), null, said);
  assert.equal(whereTo("take me home")?.do, "home", "her own home screen keeps that");
  assert.equal(reachOf("within 10 minutes walk"), .75); assert.equal(reachOf("within walking distance"), 1.2); assert.equal(reachOf("the second one"), 0);
});

/** The map's hands, with four places and the same way between any two. */
function talking({ me = null, webOff = false } = {}) {
  const ALL = [...SHOPS, { name: "Union Station", kind: "station", lat: 41.8787, lon: -87.6403 }, { name: "120 North Main Street", kind: "address", lat: 41.89, lon: -87.62 }], calls = []; let own = me, last = null;
  const steps = [{ turn: "south", name: "Michigan Avenue", on: "street", meters: 1100, at: 0, along: "" }, { turn: "left", name: "", on: "path", meters: 800, at: 1, along: "Jackson Drive" }], made = seconds => ({ meters: 1900, seconds, line: [], steps });
  const talk = { search: async name => ALL.filter(p => p.name.toLowerCase().includes(name.toLowerCase().replace("main", "north main"))), here: async () => ({ name: "201 East Randolph Street" }), far: () => "0.2 mi", long: m => `${m} m`, covers: () => true, areas: [{ name: "Chicago", km: 15, bytes: 1 }], middle: FOUND.from, size: { name: "Chicago", km: 15, bytes: "26 MB" },
    get me() { return own; }, keepHere(at) { calls.push(["here", at?.name ?? null]); own = at; }, async pick(list, at) { calls.push(["pick", list[at].name]); }, async find(about, near, asked) { calls.push(["find", about, near.name, asked.within ?? 0]); last = { ...FOUND, about, from: near }; return "Found."; },
    async travel(from, to) { calls.push(["travel", from?.name ?? null, to.name]); last = { places: [to], at: 0, way: { from, to, mode: "walk", ways: {} } }; return from ? "The way." : "Where do you start? Type a place or an address under Starting point, and I will work out the way."; },
    ways: async () => ({ walk: made(1425), bike: made(480), drive: made(300) }), async town(name) { calls.push(["town", name]); return null; }, async fetch() { calls.push(["fetch"]); return null; }, async resize(km) { calls.push(["size", km]); return null; }, async list() {} };
  const maps = mapTalking({ talk, get last() { return last; }, webOff, size: () => "26 MB", later: () => {}, clock: at => `${Math.floor(at / 60) % 24}:${String(at % 60).padStart(2, "0")}` });
  return { maps, calls, say: async (said, held) => maps.next(said, said, held, NOW) };
}
test("she does it, and says only what the map knows", async () => {
  const { say, calls } = talking(); let on = await say("the second one", FOUND); assert.match(on.words, /^Walgreens is at 201 East Randolph Street, 0\.2 mi from the middle of Chicago in a straight line\.$/); assert.deepEqual(calls.at(-1), ["pick", "Walgreens"]); assert.equal(on.held.at, 1);
  on = await say("is it open", on.held); assert.match(on.words, /^The map knows no opening hours\. Shall I look on the web for “Walgreens 201 East Randolph Street Chicago opening hours”\?$/); assert.deepEqual(await say("yes", on.held), { look: "Walgreens 201 East Randolph Street Chicago opening hours" });
  assert.match((await say("is it open", { ...FOUND })).words, /Shall I look/); assert.match((await talking({ webOff: true }).say("is it open", FOUND)).words, /Web access is off in Settings/);
  // No start is made up: a town's middle is none. The next sentence is one.
  on = await say("how far is it", FOUND); assert.match(on.words, /I can't sense where you are\. Tell me where you start/); on = await say("Union Station", on.held); assert.deepEqual(calls.at(-1), ["travel", "Union Station", "CVS Pharmacy"]);
  on = await say("the sixth one", FOUND); assert.equal(on.words, "There are only 3 on the map.");
  on = await say("the third one", FOUND); on = await say("another one", on.held); assert.match(on.words, /^That was the last one I found/);
});
test("the way is told step by step, and times add up", async () => {
  const { say } = talking(); let on = await say("how long is the walk from Union Station", FOUND); assert.match(on.words, /^From Union Station to CVS Pharmacy it is 1900 m, about 24 min on foot\.$/);
  const way = on.held; assert.match((await say("by car", way)).words, /^By car it is 1900 m, about 5 min\. I know no traffic\.$/); assert.match((await say("what's the fastest way", way)).words, /^By car is the fastest: .+ By bike it is 8 min, and on foot it is 24 min\./);
  assert.match((await say("what are the directions", way)).words, /1\. Head south on Michigan Avenue, 1100 m\n2\. Turn left onto the path, along Jackson Drive, 800 m\n3\. You arrive at CVS Pharmacy\.$/);
  on = await say("what's the first step", way); assert.match(on.words, /^Head south on Michigan Avenue, 1100 m\. Say “next”/); on = await say("next", on.held); assert.match(on.words, /^Turn left onto the path/); on = await say("next", on.held); assert.equal(on.words, "You arrive at CVS Pharmacy.");
  assert.match((await say("what time would I get there if I leave at 5 pm", way)).words, /^If you leave at 17:00, you get there at about 17:24 on foot\.$/); assert.match((await say("when should I leave to be there by 6 pm", way)).words, /^Leave at 17:36 at the latest to be there at 18:00 on foot\.$/);
  assert.match((await say("the way back", way)).words, /^From CVS Pharmacy to Union Station/); assert.equal(await say("from nowhere at all", way), null);
});
test("her questions lead on, and a spot is kept only when it is said", async () => {
  const { say, calls, maps } = talking(); let on = await say("I'm at 120 Main Street", FOUND); assert.deepEqual(calls.slice(-2), [["here", "120 North Main Street"], ["find", "pharmacy", "120 North Main Street", 0]]); assert.match(on.words, /^I count from 120 North Main Street now, until you say “forget where I am”\. Found\.$/);
  on = await maps.alone({ action: "where" }); assert.match(on.words, /You told me 120 North Main Street/); await maps.alone({ action: "forget" }); assert.deepEqual(calls.at(-1), ["here", null]); assert.match((await maps.alone({ action: "where" })).words, /^I can't sense where you are\./);
  const ask = { ask: "town", request: { action: "find", about: "pharmacy" } }; on = await say("Chicago", ask); assert.match(on.words, /15 km around it is 26 MB\. Say “download it”/); assert.ok(!calls.some(([name]) => name === "fetch"), "its size first"); on = await say("smaller", on.held); assert.deepEqual(calls.at(-1), ["size", 5]); on = await say("yes", on.held); assert.deepEqual(calls.at(-1), ["fetch"]); assert.match(on.words, /^I'm downloading/);
  assert.equal(await say("blood thinners", { ...FOUND, ask: "start", to: SHOPS[0] }), null, "no place of the map, no answer"); assert.equal(maps.spoken("Which town are you in? Type it in Maps."), "Which town are you in? Tell me here, or type it in Maps.");
});
