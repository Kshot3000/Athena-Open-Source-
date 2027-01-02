import assert from "node:assert/strict";
import test from "node:test";
import { capitalOf } from "../ui/flash-facts.mjs";
import { parseWorldCommand, worldQuestion } from "../ui/world-brief.mjs";
import { parseEvents, parseNews, parseQuakes } from "../ui/world-feeds.mjs";
import { compassWay, extremeOf, farWords, lineAbout, plainOrder, placeSaid, storyOf, worldTalk } from "../ui/world-talk.mjs";
import { smallWorld } from "./small-world.mjs";

const now = Date.UTC(2027, 0, 2, 12), feed = id => smallWorld(now).native("world_feed", { id }).text;
const quakes = parseQuakes(feed("quakes")), events = parseEvents(feed("events")), news = parseNews(feed("news-aljazeera"), "news-aljazeera", new Map([["Japan", { lat: 36, lon: 138 }], ["Kenya", { lat: 0, lon: 38 }], ["Brazil", { lat: -10, lon: -52 }]]), now);
const paris = { title: "Paris, France", name: "Paris", town: "Paris", country: "France", lat: 48.86, lon: 2.35, whole: false, nearby: [{ title: "Louvre", km: .8 }, { title: "Notre-Dame", km: 1.4 }], about: { title: "Paris", summary: "Paris is the capital of France. About two million people live there. It was founded in the 3rd century BC." } };
const japan = { title: "Japan", name: "Japan", country: "Japan", lat: 36, lon: 138, whole: true, nearby: [], about: { title: "Japan", summary: "Japan is an island country in East Asia." } };
const base = { chosen: null, place: null, newer: "", list: [], at: 0, told: null, safe: [], before: null, briefing: false, held: false, now, was: "", home: { name: "Chicago", lat: 41.88, lon: -87.63 }, over: () => "in Japan", landAt: () => "Japan", items: id => ({ quakes, events })[id] ?? [], on: ["quakes", "events"] };
const quake = { ...base, chosen: quakes[0], newer: "card", list: quakes, told: { kind: "quakes" } }, story = { ...base, chosen: news[0], newer: "card", list: news, told: { kind: "brief" } }, storm = { ...base, chosen: events[0], newer: "card", list: [events[0]], told: { kind: "storms" } }, there = { ...base, place: paris, newer: "place" };
const say = (text, c) => worldTalk(text, c)?.say ?? "";

test("world-talk: an order loses the words around it, and keeps the rest", () => {
  assert.equal(plainOrder("ok can you show me planes over Paris instead please?"), "show me planes over Paris");
  assert.equal(plainOrder("Athena, take me to Rome"), "take me to Rome"); assert.equal(plainOrder("no more"), "no more"); assert.equal(plainOrder("whats the capital"), "what's the capital");
  assert.equal(placeSaid("in egypt"), "egypt"); assert.equal(placeSaid("near us"), ""); assert.equal(placeSaid("the weather"), ""); assert.equal(placeSaid("los angeles"), "Los Angeles");
});
test("world-talk: an earthquake on the card answers for itself, and does not claim what it cannot know", () => {
  assert.match(say("any big ones today", quake), /^Yes, one of magnitude 6 or more in the last 24 hours\. It was magnitude 6\.3, 82 kilometres south-southwest of Kushiro/);
  assert.match(say("was anyone hurt", quake), /^I don't know\. USGS measures the quake itself/); assert.match(say("how deep was it", quake), /^40 kilometres, or 25 miles/);
  assert.match(say("did it cause a tsunami", quake), /tsunami\.gov/); assert.match(say("where was it", quake), /^82 kilometres south-southwest of Kushiro, Japan\.$/); assert.match(say("how long ago was that", quake), /^5 hours ago/);
  assert.match(say("where was the last one", quake), /^The newest is magnitude 2\.9/); assert.match(say("how many were there today", quake), /^3 of magnitude 2\.5 or more/); assert.match(say("did anyone feel it", quake), /People report/);
  assert.deepEqual(worldTalk("what about in california", quake).plan, { action: "quakes", name: "California", hours: 168 }); assert.equal(worldTalk("any near me", quake).plan.name, "Chicago");
  assert.equal(worldTalk("is it safe to go there", quake).plan.country, "Japan"); assert.equal(worldTalk("what time is it there", quake).do, "time");
});
test("world-talk: a storm says where it has been, and sends a forecast elsewhere", () => {
  assert.match(say("how strong is it", storm), /55 knots of wind, which is 102 kilometres an hour or 63 miles/); assert.deepEqual(worldTalk("will it hit florida", storm), { do: "comes", near: "Florida" });
  const moved = { ...storm, chosen: { ...events[0], track: [{ time: now - 9 * 36e5, lat: 18, lon: -55, size: 50, unit: "kts" }, events[0].track[0]] } };
  assert.match(say("where is it heading", moved), /kilometres west in 6 hours/); assert.match(say("where is it heading", storm), /only one report/); assert.equal(compassWay(-44), "northwest");
});
test("world-talk: the list she told can be walked through", () => {
  assert.equal(worldTalk("tell me more about the first one", story).pick, news[0].id); assert.equal(worldTalk("what about the second one", story).at, 1); assert.equal(worldTalk("the one about brazil", story).pick, news[2].id);
  assert.equal(worldTalk("next", story).at, 1); assert.match(say("the fifth one", story), /I told you about 3/); assert.match(say("next", { ...story, at: 2 }), /last of the 3/); assert.match(say("where is that", story), /about Japan/);
  assert.match(storyOf(news[0], base), /^Japan opens a new railway under the sea\. The line joins two islands\./); assert.deepEqual(worldTalk("open the page", story), { do: "page" });
  const brief = { ...story, briefing: true }; assert.equal(worldTalk("skip this", brief).do, "next"); assert.equal(worldTalk("pause", brief).do, "hold"); assert.equal(worldTalk("continue", { ...brief, held: true }).do, "hold"); assert.equal(worldTalk("go back", brief).do, "back");
});
test("world-talk: 'there' is the place on the globe", () => {
  assert.equal(say("what country is that", there), "Paris is in France."); assert.match(say("whats the capital", there), /capital of France is Paris/); assert.match(say("what is there to see", there), /Louvre and Notre-Dame\. All of them lie within 2 kilometres/);
  assert.match(say("how many people live there", there), /^About two million people live there\. That is from Wikipedia\.$/); assert.match(say("how old is it", there), /3rd century BC/); assert.equal(say("how tall is it", there), "");
  assert.equal(worldTalk("how far is that from here", there).from, "@here"); assert.equal(worldTalk("how far is it from rome", there).from, "Rome"); assert.equal(worldTalk("whats the weather like", there).do, "weather"); assert.equal(worldTalk("whats the weather like", quake)?.do, undefined);
  assert.deepEqual(worldTalk("any planes there", there).plan, { action: "layer", layer: "aircraft", on: true, near: "Paris" }); assert.equal(worldTalk("any fires there", { ...there, place: japan }).kind, "fires"); assert.equal(worldTalk("go back", { ...there, before: [] }).do, "before");
  assert.match(say("what is the capital of peru", base), /Peru is Lima/); assert.equal(capitalOf("Ivory Coast").name, "Yamoussoukro"); assert.equal(capitalOf("Atlantis"), null);
});
test("world-talk: the same question for another place", () => {
  const safe = { ...base, told: { kind: "safety" }, safe: [{ country: "Mexico", level: 2, score: 22 }, { country: "Japan", level: 1, score: 88 }] };
  assert.equal(worldTalk("what about egypt", safe).plan.country, "Egypt"); assert.match(say("which is safer", safe), /^Japan: the US travel advice has it at level 1 of 4, and Mexico at level 2\./);
  assert.equal(worldTalk("i want to go to mexico is that safe", base).plan.country, "Mexico"); const planes = { ...base, told: { kind: "layer", plan: { action: "layer", layer: "aircraft", on: true, near: "Chicago" } } };
  assert.equal(worldTalk("how about over paris", planes).plan.near, "Paris"); assert.deepEqual(worldTalk("turn them off", planes), { do: "off", layers: ["aircraft"] }); assert.equal(worldTalk("can i see them from here", planes).plan.near, "@here");
});
test("world-talk: the globe itself", () => {
  for (const [text, what] of [["where am i", "here"], ["show me the night side", "side"], ["spin it a bit to the left", "nudge"], ["stop spinning", "still"], ["which way is north", "north"], ["start over", "reset"], ["close it", "close"], ["what am i looking at", "describe"], ["show me yesterday", "then"], ["replay the week", "replay"], ["where is it the hottest", "extreme"]]) assert.equal(worldTalk(text, base)?.do, what, text);
  assert.deepEqual(worldTalk("only earthquakes", base), { do: "only", layers: ["quakes"] }); assert.deepEqual(worldTalk("hide the satellites", base).layers, ["stations", "starlink"]); assert.match(say("what is this red dot", base), /yellow for an earthquake and red for a fire/);
  assert.match(farWords("Paris", "Chicago", paris, base.home), /^Paris is about 6,650 kilometres, or 4,150 miles, from Chicago in a straight line\. A direct flight/);
  const towns = [{ city: "Cairo", temp: 17, sky: "Rain", facts: [] }, { city: "Sydney", temp: 26, sky: "Clear", facts: [] }]; assert.match(extremeOf("hottest", towns, false).text, /Sydney: 26 degrees Celsius/); assert.match(extremeOf("raining", towns, false).text, /one says so now: Cairo/);
});
test("world-talk: what belongs to somebody else stays theirs", () => {
  for (const c of [base, quake, story, there]) for (const text of ["play some music", "set a timer for 5 minutes", "what is 15 percent of 80", "turn it up a bit", "who is the president of france", "no more", "what time is it", "write a poem about it", "show me texas", "show me the earthquakes", "where is the space station", "zoom in", "turn off the wind", "go back to the list"]) {
    const got = worldTalk(text, c); assert.ok(!got, `${text}: ${JSON.stringify(got)}`); }
  assert.equal(parseWorldCommand("show me texas").action, "find");
  assert.match(worldQuestion("how tall is it", [], now, 2600, { title: "Eiffel Tower", source: "Wikipedia", facts: ["330 metres high."] }), /^how tall is it\n\nThe owner is looking at this on my World globe: Eiffel Tower \(Wikipedia\)\. 330 metres high\.$/);
  assert.equal(lineAbout("It is 3.5 km long. It was built in 1889.", /built/), "It was built in 1889.");
});
