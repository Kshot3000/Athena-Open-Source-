// MAP-REAL-1 browser proof: a talk over Maps in the real app, with a stand-in
// for the saved map and for her model. The model answers one fixed word, so a
// sentence that reaches it is seen at once.
// Usage: NODE_PATH=$(npm root -g) node tests/map-real-browser.mjs <outdir>
// ONLY=desktop or ONLY=phone does one of them.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const AREA = { id: "chicago", name: "Chicago", lat: 41.88, lon: -87.63, km: 15, bytes: 25612388, places: 27667 };
const PLACES = [["Millennium Park", "park", 41.883, -87.623], ["Union Station", "station", 41.8787, -87.6403], ["Navy Pier", "attraction", 41.8917, -87.6086], ["CVS Pharmacy", "pharmacy", 41.882, -87.627], ["Walgreens", "pharmacy", 41.8795, -87.634], ["Lou's Drugs", "pharmacy", 41.91, -87.66], ["Intelligentsia", "cafe", 41.8835, -87.6255], ["120 North Main Street", "address", 41.89, -87.62]].map(([name, kind, lat, lon]) => ({ name, kind, lat, lon }));
const OF = [[/pharmac/, "pharmacy"], [/coffee/, "cafe"]];
const way = ({ from, to, mode }) => ({ mode, meters: 1900, seconds: { walk: 1425, bike: 480, drive: 300 }[mode], line: [[from[1], from[0]], [from[1], to[0]], [to[1], to[0]]], steps: [{ turn: "south", name: "South Michigan Avenue", on: "street", meters: 1100, at: 0 }, { turn: "left", name: "", on: "path", meters: 800, at: 1, along: "East Jackson Drive" }] });
const find = ({ words, lat, lon }) => { const kind = OF.find(([word]) => word.test(words))?.[1], said = words.toLowerCase(); return PLACES.filter(p => kind ? p.kind === kind : said.split(" ").every(w => p.name.toLowerCase().includes(w))).sort((a, b) => Math.hypot(a.lat - lat, a.lon - lon) - Math.hypot(b.lat - lat, b.lon - lon)); };
let here = true; const wrong = [];
const native = (command, args) => {
  if (command === "map_areas") return here ? [AREA] : []; if (command === "map_plan") return 25612388 * args.area.km / 15; if (command === "map_find") return find(args); if (command === "map_route") return way(args);
  if (command === "map_here") return { name: "201 East Randolph Street", kind: "address", lat: args.lat, lon: args.lon }; if (command === "map_download") { here = true; return null; } if (command === "map_lights" || command === "map_tile") return [];
  if (command === "world_feed" && args.id === "find") return { text: JSON.stringify({ results: [{ name: "Chicago", admin1: "Illinois", latitude: 41.88, longitude: -87.63 }] }) };
  throw new Error("Not in this stand-in");
};
const still = { init: () => { globalThis.matchMedia = (real => q => /reduced-motion/.test(q) ? Object.assign(new EventTarget(), { matches: true, media: q, addListener() {}, removeListener() {} }) : real.call(globalThis, q))(globalThis.matchMedia); } };
const TOWN = { "athena.now.place.v1": JSON.stringify({ name: "Chicago", region: "Illinois", lat: 41.88, lon: -87.63 }) };
const app = await launch(process.argv[2] ?? "/tmp/map-real-browser", { native, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const [name, options] of [["desktop", DESKTOP], ["phone", PHONE]].filter(([each]) => !process.env.ONLY || process.env.ONLY === each)) {
  const talk = async (storage, lines, shots = {}) => {
    const view = await app.open({ ...options, reducedMotion: "reduce" }, { ...still, storage }), { page: p } = view; p.setDefaultTimeout(60_000);
    const last = () => p.evaluate(() => { const all = [...document.querySelectorAll("#messages .message-athena .message-content")]; return { n: all.length, text: all.at(-1)?.textContent ?? "" }; });
    for (const [ask, want, opens] of lines) {
      if (await p.isVisible("#map[open]")) await p.click("[data-map=close]");
      const before = (await last()).n; await view.say(ask); await p.waitForFunction(n => document.querySelectorAll("#messages .message-athena .message-content").length > n, before, { timeout: 20_000 }).catch(() => {});
      await p.waitForTimeout(150); const { text } = await last(); if (process.env.SHOW) console.log(`> ${ask}\n  ${text.replace(/\n+/g, " | ").slice(0, 420)}`); if (want && !want.test(text.replace(/\s+/g, " "))) wrong.push(`${name}, ${ask} => ${text.slice(0, 200)}`);
      if (opens !== undefined) if (await p.isVisible("#map[open]") !== opens) wrong.push(`${name}, ${ask}: the map should ${opens ? "open" : "stay closed"}`);
      if (shots[ask]) { await p.waitForTimeout(700); await view.shot(`${name}-${shots[ask]}`); }
    }
    assert.deepEqual(view.errors, []); return view;
  };
  here = true;
  let view = await talk(TOWN, [
    ["which pharmacy is closest", /CVS Pharmacy is the closest.*Say “I'm at” with your street/, true],
    ["the second one", /Walgreens is at 201 East Randolph Street, .+ from the middle of Chicago in a straight line/, true],
    ["is it open?", /The map knows no opening hours\. Shall I look on the web for “Walgreens 201 East Randolph Street Chicago opening hours”/, false],
    ["no thanks", /^All right\./, false],
    ["pharmacies near Navy Pier", /is the closest, .+ from Navy Pier in a straight line/, true],
    ["what else is there?", /From the closest on:.*CVS Pharmacy, .+Walgreens, .+Lou's Drugs/, false],
    ["how long is the walk to Lou's?", /From Navy Pier to Lou's Drugs it is .+, about 24 min on foot/, false],
    ["and by car?", /By car it is .+, about 5 min\. I know no traffic/, false],
    ["what are the directions", /Head south on South Michigan Avenue, .+Turn left onto the path, along East Jackson Drive, .+You arrive at Lou's Drugs/, false],
    ["when would I get there if I leave at 5 pm", /If you leave at 5:00 PM, you get there at about 5:05 PM by car/, false],
    ["from Union Station instead", /From Union Station to Lou's Drugs it is/, false],
    ["and coffee near there?", /Intelligentsia is the closest, .+ from Lou's Drugs in a straight line/, true],
    ["I'm at 120 North Main Street", /I count from 120 North Main Street now.*Intelligentsia is the closest, .+ from 120 North Main Street/, true],
    ["take me there", /On foot|By car|By bike/, true],
    ["where am I", /You told me 120 North Main Street, and I count from there/, false],
    ["forget where I am", /Your spot is forgotten/, false],
    ["pharmacies within a mile", /CVS Pharmacy is the closest.*Then comes Walgreens \(0.2 mi\)\. I only/, true],
    ["which maps do I have", /One street map is on this device: Chicago, 15 km around, \d+ MB/, false],
    ["delete the map of Chicago", /Press Remove beside Chicago, and once more/, true],
  ], { "the second one": "second", "what are the directions": "steps", "what else is there?": "list" });
  assert.equal(view.calls.filter(c => /^qwen_chat|^web_fetch/.test(c[0])).length, 0, "her model was never asked, and nothing went online"); await view.context.close();
  // Her two questions, answered in the chat.
  here = true; view = await talk(TOWN, [["how do I get to Navy Pier", /Where do you start\? Tell me a place/, true], ["directions to Navy Pier", /Where do you start\?/, true], ["Union Station", /from Union Station to Navy Pier it is/, true], ["how do I get to sleep", /Then don't force it/]]); await view.context.close();
  here = false; view = await talk({}, [
    ["pharmacies near me", /Which town are you in\? Tell me here/, true], ["Chicago", /The street map of Chicago with 15 km around it is \d+ MB\. Say “download it”/, true], ["smaller", /with 5 km around it is/, true]], { Chicago: "offer" });
  assert.ok(!view.calls.some(c => c[0] === "map_download"), "nothing is downloaded before the yes"); const { page: p } = view; await p.click("[data-map=close]"); await view.say("yes, download it"); await p.waitForFunction(() => /I'm downloading the street map of Chicago[\s\S]*is the closest, .+ from the middle of Chicago/.test(document.getElementById("messages").textContent));
  assert.equal(view.calls.filter(c => c[0] === "map_download").length, 1); assert.deepEqual(view.errors, []); await view.context.close();
}
await app.close(); assert.deepEqual(wrong, []); console.log("Maps: 30 sentences in a row are answered about the places and the way that were shown."); process.exit(0);
