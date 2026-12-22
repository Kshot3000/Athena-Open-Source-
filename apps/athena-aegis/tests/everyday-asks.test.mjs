import test from "node:test";
import assert from "node:assert/strict";
import { plainView } from "../ui/everyday-asks.mjs";
import { parseGlobeAsk, parseRecent, parseWorldRequest, recentScript } from "../ui/world-brief.mjs";
import { notOnGlobe, openView } from "../ui/view-tool.mjs";
import { planAgentToolCall } from "../ui/agent-tools.mjs";
import { routeOf } from "./everyday/route.mjs";

test("everyday wording becomes the plain request a view knows", () => {
  for (const [ask, want] of Object.entries({
    "Is there an eclipse coming up?": "when is the next eclipse",
    "Hey Athena, what phase is the moon in": "what is the moon phase",
    "where should I look to find the north star": "find polaris in the sky",
    "how far away is Mars right now": "take me to Mars",
    "Take me to Paris": "/world fly me to Paris",
    "Where's Mount Everest?": "/world fly me to Mount Everest",
    "where is Madagascar": "/world fly me to Madagascar",
    "show me Tokyo on the globe": "/world fly me to Tokyo",
    "what's everyone saying about AI agents lately": "what are people saying about AI agents lately",
    "graph a bell curve": "plot exp(-x^2/2)",
    "can you beat me at chess": "play chess",
  })) assert.equal(plainView(ask), want);
});
test("conversation is left alone, and so are requests that only look alike", () => {
  for (const ask of ["where is my phone", "where is the nearest hospital", "where's John", "take me through the plan", "Take me to Settings", "how far is Chicago", "what does it look like",
    "how do I find Orion Pharma's phone number and call them about my order", "draw a conclusion", "I like chess", "what is a stock market", "play Bohemian Rhapsody", "is there a fire extinguisher in my kitchen",
    "how do I put out a grease fire", "what do people think of me", "show me flights to Denver", "are there any fire stations near me", "put on your thinking cap", "when is the game", "what star sign am I", "line one\nwhere is Peru"]) {
    assert.equal(plainView(ask), ask);
    assert.equal(routeOf(ask, new Date(2026, 11, 22, 13)), null, ask);
  }
  // Not a graph to plot: since MAKE-2 she paints it.
  assert.equal(plainView("draw a horse"), "draw a horse"); assert.equal(routeOf("draw a horse", new Date(2026, 11, 22, 13)), "studio");
});

const now = Date.UTC(2026, 11, 22, 12), hour = 3_600_000;
const event = (kind, title, hours, more = {}) => ({ kind, title, time: now - hours * hour, source: "NASA EONET", ...more });
test("a kind of event is read from the live layers, never searched for as a town", () => {
  assert.deepEqual(parseGlobeAsk("wildfires"), { action: "recent", kind: "fires", hours: 168 });
  assert.deepEqual(parseGlobeAsk("earthquakes today"), { action: "recent", kind: "quakes", hours: 24 });
  assert.equal(parseWorldRequest("are there any hurricanes right now?").action, "command");
  assert.equal(parseWorldRequest("is there any flooding anywhere right now").action, "command");
  for (const ask of ["show earthquakes", "hide wildfires", "biggest earthquake", "earthquakes near Tokyo", "storm in a teacup", "what is a volcano", "fire", "Storm Lake"]) assert.equal(parseRecent(ask), null, ask);
});
test("what she says about events is counted from the sources", () => {
  const items = [event("Wildfires", "Fire A", 30), event("Wildfires", "Fire B", 2), event("Severe Storms", "Storm C", 1)];
  const fires = recentScript({ kind: "fires", hours: 168 }, items, now);
  assert.deepEqual(fires.list.map(item => item.title), ["Fire B", "Fire A"]);
  assert.equal(fires.text, "NASA EONET lists 2 wildfires being tracked now. The newest report is Fire B, 2 hours ago. Others: Fire A.");
  const quakes = [{ title: "Magnitude 5.0, A", mag: 5, time: now - 2 * hour, source: "USGS" }, { title: "Magnitude 6.1, B", mag: 6.1, time: now - 50 * hour, source: "USGS" }];
  assert.match(recentScript({ kind: "quakes", hours: 24 }, quakes, now).text, /^USGS lists 1 earthquake of magnitude 2\.5 or more in the last 24 hours\. The strongest is Magnitude 5\.0, A/);
  assert.match(recentScript({ kind: "quakes", hours: 168 }, quakes, now).text, /strongest is Magnitude 6\.1, B/);
  assert.equal(recentScript({ kind: "floods", hours: 168 }, items, now).text, "GDACS lists no floods being tracked now.");
});

const call = (name, args) => ({ id: "c1", name, arguments: JSON.stringify(args) });
test("a planet the model asks the globe for opens in the view that holds it", () => {
  for (const [what, view, subject] of [["Mars", "solar_system", "Mars"], ["Mars weather", "solar_system", "Mars"], ["eclipses", "night_sky", "eclipses"], ["the North Star", "night_sky", "the North Star"]]) {
    const plan = planAgentToolCall(call("show_on_globe", { what }), { "show-view": "allow", "web-fetch": "allow" });
    assert.equal(plan.ok, true, plan.reason); assert.equal(plan.name, "show_view"); assert.deepEqual({ ...plan.args }, { view, subject });
  }
  for (const what of ["Paris", "Mars Hill", "Moon Township", "Star, Idaho", "world news", "space station", "Phoenix"]) assert.equal(notOnGlobe(what), null, what);
  assert.equal(planAgentToolCall(call("show_on_globe", { what: "Mars" }), { "show-view": "deny" }).ok, false, "the owner's Deny still holds");
});
test("loose subjects still open what was meant", () => {
  const open = (view, subject) => { let got; const take = { open: request => ((got = request), "") }; openView({ view, subject }, { sky: take, solar: take }); return got; };
  assert.equal(open("night_sky", "bright star in the west tonight").target, null);
  assert.match(open("night_sky", "the North Star").target, /Polaris|star:/i);
  assert.equal(open("night_sky", "eclipses").coming, "eclipse");
  assert.equal(open("night_sky", "constellation").target, null);
  assert.equal(open("solar_system", "Jupiter moons").body, "jupiter");
  assert.equal(open("solar_system", "distance to Mars").body, "mars");
  assert.throws(() => open("solar_system", "Narnia"), /nothing called Narnia/);
});
