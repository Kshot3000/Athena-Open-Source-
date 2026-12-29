// OFFLINE-2 browser proof of the Maps view: choosing an area, its size first,
// the download, the drawn map, finding places, and taking the area away.
// MAP-2: the way to a place with every turn, and what is within ten minutes.
// Usage: NODE_PATH=$(npm root -g) node tests/map-browser.mjs <outdir>
// ONLY=desktop or ONLY=phone does one of them.
// MAP_SERVER=<program> answers from a real saved area: one JSON line { c, args }
// in, one JSON line out. Without it the squares are empty.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const AREA = { id: "chicago", name: "Chicago", lat: 41.88, lon: -87.63, km: 12, bytes: 25612388, places: 27667 };
const PLACES = [["Millennium Park", "park", 41.883, -87.623], ["CVS Pharmacy", "pharmacy", 41.882, -87.627], ["Walgreens", "pharmacy", 41.88, -87.634]].map(([name, kind, lat, lon]) => ({ name, kind, lat, lon }));
// A made-up way: south, then round a corner on a pavement beside a street.
const way = ({ from, to, mode }) => ({ mode, meters: 1900, seconds: { walk: 1425, bike: 480, drive: 300 }[mode], line: [[from[1], from[0]], [from[1], to[0]], [to[1], to[0]]], steps: [{ turn: "south", name: "South Michigan Avenue", on: "street", meters: 1100, at: 0 }, { turn: "left", name: "", on: "path", meters: 800, at: 1, along: "East Jackson Drive" }] });
const reach = ({ from: [lat, lon] }) => [1, 2, 3, 4, 5].map(n => [[lon - n / 500, lat, lon + n / 500, lat], [lon, lat - n / 700, lon, lat + n / 700]]);
let ask = (c, args) => c === "map_areas" ? [AREA] : c === "map_plan" ? 25612388 : c === "map_find" ? PLACES.filter(p => p.kind === "pharmacy" === /pharmac/.test(args.words)) : c === "map_route" ? way(args) : c === "map_reach" ? reach(args) : c === "map_here" ? { name: "201 East Randolph Street", kind: "address", lat: args.lat, lon: args.lon } : [];
if (process.env.MAP_SERVER) {
  const child = spawn(process.env.MAP_SERVER, { stdio: ["pipe", "pipe", "inherit"] }), waiting = [];
  createInterface({ input: child.stdout }).on("line", line => waiting.shift()(JSON.parse(line)));
  ask = (c, args) => new Promise(done => { waiting.push(done); child.stdin.write(`${JSON.stringify({ c, args })}\n`); }); child.unref();
}
let here = false;
const native = (command, args) => {
  if (command === "map_areas" && !here) return [];
  if (command === "world_feed" && args.id === "find") return { text: JSON.stringify({ results: [{ name: "Chicago", admin1: "Illinois", latitude: 41.88, longitude: -87.63 }] }) };
  if (command === "map_download") { here = true; return null; }
  if (command === "map_remove") { here = false; return null; }
  if (command.startsWith("map_")) return Promise.resolve(ask(command, args)).then(got => { if (got?.error) throw new Error(got.error); return got; });
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/map-browser", { native, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const [name, options] of [["desktop", DESKTOP], ["phone", PHONE]].filter(([each]) => !process.env.ONLY || process.env.ONLY === each)) {
  here = false;
  const view = await app.open(options, { init: () => { globalThis.matchMedia = (real => q => /reduced-motion/.test(q) ? Object.assign(new EventTarget(), { matches: true, media: q, addListener() {}, removeListener() {} }) : real.call(globalThis, q))(globalThis.matchMedia); } }), { page: p } = view, calls = () => view.calls.map(c => c[0]);
  p.setDefaultTimeout(120_000);
  await view.say("download a map of Chicago"); await p.waitForFunction(() => /^Download \d/.test(document.querySelector("[data-map=go]").textContent));
  assert.match(await p.innerText("[data-map=go]"), /\d MB/); assert.match(await p.innerText("[data-map=target]"), /Chicago, Illinois/); assert.ok(!calls().includes("map_download"), "nothing downloads by itself");
  await p.waitForTimeout(500); await view.shot(`${name}-get`);
  await p.click("[data-map=go]"); await p.waitForSelector("#map[data-stage=map] .maplibregl-canvas"); await p.waitForTimeout(process.env.MAP_SERVER ? 9000 : 1500); await view.shot(`${name}-city`);
  await p.fill("#map-field", "pharmacies near Millennium Park"); await p.press("#map-field", "Enter"); await p.waitForSelector(".map-pin[data-on]"); await p.waitForTimeout(process.env.MAP_SERVER ? 8000 : 800);
  assert.ok(await p.locator(".map-pin").count() > 1); assert.match(await p.innerText("[data-map=name]"), /CVS|Walgreens/); await view.shot(`${name}-pharmacies`);
  if (name === "phone") { await p.click("[data-map=browse]"); await p.waitForTimeout(200); await view.shot("phone-list"); await p.click("#map .pulse-story"); await p.waitForTimeout(300); }
  assert.deepEqual(await tooWide(p, "#map, #map :not(.sr-only):not(.streets-canvas):not(.streets-canvas *)"), []);
  await p.click("[data-map=ask]"); assert.match(await p.inputValue("#prompt"), /^About .+: $/);
  // MAP-2: ten minutes on foot around the chosen place, then the way to it with every turn.
  const wait = process.env.MAP_SERVER ? 8000 : 800;
  await view.say("find a pharmacy near Millennium Park"); await p.waitForSelector(".map-pin[data-on]"); await p.waitForFunction(() => document.querySelector("[data-map=street]").textContent);
  assert.match(await p.innerText("[data-map=street]"), process.env.MAP_SERVER ? /\w/ : /201 East Randolph Street/);
  await p.click("[data-map=reach]"); await p.waitForFunction(() => /10 minutes on foot/.test(document.querySelector("[data-map=status]").textContent)); assert.equal(await p.getAttribute("[data-map=reach]", "aria-pressed"), "true"); await p.waitForTimeout(wait); await view.shot(`${name}-reach`);
  await p.click("[data-map=toHere]"); await p.waitForSelector("[data-map=way]:not([hidden])"); assert.match(await p.inputValue("#map-to"), /CVS|Walgreens/); assert.equal(await p.locator(".streets-steps button").count(), 0);
  await p.fill("#map-from", "Millennium Park"); await p.press("#map-from", "Enter"); await p.waitForSelector(".streets-steps button");
  assert.match(await p.innerText("[data-map=sum]"), /\d (?:mi|km|ft|m) · \d+ min/); assert.equal(await p.locator(".streets-modes [aria-pressed=true]").count(), 1); assert.equal(await p.locator(".map-end").count(), 2);
  assert.match(await p.innerText(".streets-steps"), /Head \w+ on .+\n[\s\S]*You arrive at (?:CVS|Walgreens)/); await p.waitForTimeout(wait); await view.shot(`${name}-way`);
  assert.deepEqual(await tooWide(p, "#map, #map :not(.sr-only):not(.streets-canvas):not(.streets-canvas *)"), []);
  await p.click(".streets-modes button:nth-child(3)"); assert.match(await p.innerText(".streets-modes [aria-pressed=true]"), /By car/);
  await p.click("[data-map=swap]"); await p.waitForFunction(() => /CVS|Walgreens/.test(document.getElementById("map-from").value)); await p.waitForSelector(".streets-steps button");
  await p.click(".streets-steps button"); await p.waitForTimeout(300); if (name === "phone") { assert.ok(!(await p.isVisible("[data-map=side]")), "a turn shows the map"); await p.click("[data-map=browse]"); }
  // Escape leaves the directions and not the map.
  await p.keyboard.press("Escape"); await p.waitForTimeout(150); assert.ok(await p.isVisible("#map[open]") && await p.isHidden("[data-map=way]"), "Escape leaves only the directions"); assert.equal(await p.locator(".map-end").count(), 0);
  if (name === "desktop") { await p.click("[data-map=route]"); await p.waitForSelector("[data-map=way]:not([hidden])"); await p.click("[data-map=done]"); assert.ok(await p.isHidden("[data-map=way]")); }
  await p.click("[data-map=close]"); await view.say("directions from Millennium Park to CVS Pharmacy by bike"); await p.waitForFunction(() => /By bike from .+ to .+ it is .+, about \d+ min/.test(document.getElementById("messages").textContent));
  assert.match(await p.innerText(".streets-modes [aria-pressed=true]"), /By bike/); await p.click("[data-map=close]");
  // NEAR-ME-1: the owner's own spot, the nearest from there, and the way to it in one more sentence.
  await view.say("find Millennium Park on my offline map"); await p.waitForSelector("[data-map=me]:visible"); await p.click("[data-map=me]"); assert.equal(await p.getAttribute("[data-map=me]", "aria-pressed"), "true");
  assert.match(await p.innerText("[data-map=status]"), /start from here now/); assert.equal(await p.locator(".map-me").count(), 1); await p.waitForTimeout(wait); await view.shot(`${name}-here`); await p.click("[data-map=close]");
  await view.say("best pharmacy near me open now"); await p.waitForFunction(() => /CVS Pharmacy is the closest, .+ from 201 East Randolph Street in a straight line\. Then comes Walgreens \(.+\)\. The map knows no opening hours and no ratings/.test(document.getElementById("messages").textContent)); await p.waitForTimeout(wait); await view.shot(`${name}-near-me`);
  await p.click("[data-map=close]"); await view.say("how do I get there on foot"); await p.waitForFunction(() => /On foot from 201 East Randolph Street to CVS Pharmacy it is/.test(document.getElementById("messages").textContent)); await p.click("[data-map=close]");
  await view.say("take me to the nearest pharmacy"); await p.waitForFunction(() => /to CVS Pharmacy it is/.test(document.getElementById("messages").textContent.split("take me to the nearest pharmacy")[1] ?? "")); await p.click("[data-map=close]");
  await view.say("where is the nearest pharmacy?"); await p.waitForFunction(() => /the closest, .+ in a straight line/.test(document.getElementById("messages").textContent));
  // MAP-TALK-1: the same without "near me"; a town whose map is here; and that map by its name.
  const last = () => p.evaluate(() => [...document.querySelectorAll("#messages .message.assistant, #messages .assistant")].at(-1)?.textContent ?? document.getElementById("messages").textContent.slice(-600));
  for (const [ask, want] of [["find me a pharmacy", /CVS Pharmacy is the closest, .+ from 201 East Randolph Street in a straight line/], ["best pharmacies in Chicago", /is the closest, .+ from the middle of Chicago in a straight line/], ["show me a map of Chicago", /Here is Chicago, from the map on this device/]]) {
    await p.click("[data-map=close]"); await view.say(ask); await p.waitForFunction(([asked, source]) => new RegExp(source).test(document.getElementById("messages").textContent.split(asked).at(-1)), [ask, want.source]); assert.doesNotMatch((await last()).split(ask).at(-1), /I only know your town/, ask); }
  await p.click("[data-map=close]"); await view.say("how far is Denver"); await p.waitForFunction(() => /Denver is about 900 miles \(1,\d{3} km\) from Chicago in a straight line\. By road/.test(document.getElementById("messages").textContent)); assert.ok(!(await p.isVisible("#map[open]")), "a distance opens nothing");
  await view.say("find me a pharmacy"); await p.waitForSelector(".map-pin[data-on]");
  if (process.env.MAP_SERVER) { await p.click("[data-map=world]"); await p.waitForTimeout(6000); await view.shot(`${name}-world`); }
  if (name === "phone") await p.click("[data-map=browse]"); await p.click("[data-map=clear]"); await p.click(".map-gone"); await p.click(".map-gone"); await p.waitForSelector("#map[data-stage=get]"); assert.ok(calls().includes("map_remove"));
  assert.deepEqual(view.errors, []); await view.context.close();
  // NEAR-ME-1: with no map here, the question waits for it and is answered by itself. The town is known, or it is asked for.
  for (const known of [true, false]) {
    here = false; const next = await app.open(options, { storage: known ? { "athena.now.place.v1": JSON.stringify({ name: "Chicago", region: "Illinois", lat: 41.88, lon: -87.63 }) } : {}, init: () => { globalThis.matchMedia = (real => q => /reduced-motion/.test(q) ? Object.assign(new EventTarget(), { matches: true, media: q, addListener() {}, removeListener() {} }) : real.call(globalThis, q))(globalThis.matchMedia); } }), { page: q } = next; q.setDefaultTimeout(120_000);
    const chat = part => q.waitForFunction(words => document.getElementById("messages").textContent.includes(words), part);
    await next.say("pharmacies near me");
    if (known) await chat("For that I need the street map of Chicago on this device once"); else { await chat("Which town are you in?"); await q.fill("[data-map=where]", "Chicago"); await q.press("[data-map=where]", "Enter"); }
    await q.waitForFunction(() => /^Download \d/.test(document.querySelector("[data-map=go]").textContent) && /go on with what you asked/.test(document.querySelector("[data-map=status]").textContent)); assert.ok(!next.calls.some(c => c[0] === "map_download"), "only the button downloads"); if (known) { await q.waitForTimeout(400); await next.shot(`${name}-first`); }
    await q.click("[data-map=go]"); await chat("from the middle of Chicago in a straight line"); await chat("I only know your town."); await q.waitForSelector(".map-pin[data-on]");
    assert.equal(await q.evaluate(() => JSON.parse(localStorage.getItem("athena.map.here.v1"))?.name ?? null), known ? null : "Chicago"); assert.equal(await q.locator(".map-me").count(), 0);
    assert.equal(next.calls.filter(c => /^qwen_chat/.test(c[0])).length, 0); assert.deepEqual(next.errors, []); await next.context.close();
  }
}
await app.close(); console.log("Maps view: choose, size, download, draw, find, the way with every turn, ten minutes on foot and remove all work.");
process.exit(0);
