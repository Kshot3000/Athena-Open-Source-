// HOME-1: what a sentence asks of the home, what needs a yes, what she says.
import { readFileSync, readdirSync, statSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { doneWords, findThings, needsYes, parseHomeRequest, settled, stateWords, targetProblem, tellWords } from "../ui/home.mjs";
import { createHome } from "../ui/home-control.mjs";
import { picturesOf, signOf, twoColumns } from "../ui/home-view.mjs";
import { homeThings } from "./fixtures/home.mjs";

const T = homeThings(), ids = (text, things = T) => parseHomeRequest(text, things)?.ids;
const say = text => { const found = parseHomeRequest(text, T); return found && [found.verb, ...(found.value === undefined ? [] : [found.value]), ...(found.ids ?? [])]; };

test("everyday sentences find the right thing", () => {
  for (const [text, want] of [
    ["turn off the living room lights", ["off", "light.sofa", "light.lr"]], ["Athena, could you please turn on the sofa lamp?", ["on", "light.sofa"]], ["turn the lights off", ["off", "light.sofa", "light.lr", "light.bed"]],
    ["switch the bedroom fan on", ["on", "fan.bed"]], ["lock the front door", ["lock", "lock.front"]], ["unlock the door", ["unlock", "lock.front"]], ["open the garage", ["open", "cover.garage"]], ["close the blinds", ["close", "cover.lr"]],
    ["set the thermostat to 72", ["target", 72, "climate.main"]], ["turn up the heat to 74 degrees", ["target", 74, "climate.main"]], ["set the living room lights to 40%", ["level", 40, "light.sofa", "light.lr"]], ["dim the sofa lamp", ["level", 30, "light.sofa"]],
    ["make the sofa lamp blue", ["color", "blue", "light.sofa"]], ["start movie time", ["run", "scene.movie"]], ["turn on movie time", ["run", "scene.movie"]], ["turn on the tv", ["on", "media_player.tv"]], ["pause the living room tv", ["pause", "media_player.tv"]],
    ["turn off everything", ["off", "light.sofa"]], ["arm the alarm", ["arm", "alarm_control_panel.home"]], ["start the vacuum", ["on", "vacuum.dusty"]],
  ]) assert.deepEqual(say(text), want, text);
});

test("what is not in the home is left alone", () => {
  for (const text of ["open the window", "open Notepad", "turn on captions", "play some music", "set a timer to 10", "lock my computer", "turn it off", "what is a light year", "run the numbers", "open the door", "remind me to turn off the lights at 9", "how do I dim lights in Unity", "make the text blue", "start a new chat", ""]) assert.equal(parseHomeRequest(text, T), null, text);
  assert.equal(parseHomeRequest("turn on the kitchen lights", [], false).action, "link"); for (const text of ["turn on dark mode", "turn on offline mode", "lock the screen"]) assert.equal(parseHomeRequest(text, [], false), null, text);
  assert.equal(parseHomeRequest("open my smart home").action, "open");
});

test("a question never changes anything, and one light of many is asked about", () => {
  for (const text of ["is the front door locked?", "did I leave the sofa lamp on", "which lights are on?", "are any windows open", "how warm is it inside?", "what's the temperature in the bedroom"]) assert.ok(["tell", "on"].includes(parseHomeRequest(text, T).action), text);
  assert.deepEqual(parseHomeRequest("turn on the light", T).names, ["Sofa lamp", "Living room ceiling", "Bedroom light"]);
  assert.match(parseHomeRequest("disarm the alarm", T).why, /your code/); assert.deepEqual(ids("what's the temperature in the bedroom"), ["sensor.bed"]);
  assert.deepEqual(findThings("nothing here", T), []);
});

test("opening the home waits for a yes", () => {
  const of = (...names) => T.filter(thing => names.includes(thing.id));
  assert.match(needsYes("unlock", of("lock.front")), /unlocks Front door/); assert.match(needsYes("open", of("cover.garage")), /opens Garage door/); assert.match(needsYes("off", of("switch.fridge", "switch.fan")), /cuts the power/); assert.match(needsYes("run", of("script.x")), /script/);
  for (const [verb, id] of [["off", "light.sofa"], ["lock", "lock.front"], ["close", "cover.garage"], ["open", "cover.lr"], ["run", "scene.movie"], ["off", "switch.fridge"]]) assert.equal(needsYes(verb, of(id)), "", verb);
  assert.match(targetProblem(150, { unit: "°F" }), /45 and 90/); assert.match(targetProblem(70, { unit: "°C" }), /7 and 32/); assert.equal(targetProblem(21, { unit: "°C" }), "");
});

test("answers use the home's own words", () => {
  const tell = text => { const request = parseHomeRequest(text, T); return tellWords(request, request.action === "on" ? T : request.ids.map(id => T.find(thing => thing.id === id))); };
  assert.equal(tell("which lights are on?"), "Sofa lamp is on."); assert.equal(tell("are any windows open"), "Kitchen window is open."); assert.equal(tell("is the front door locked"), "Front door is locked."); assert.equal(tell("which fans are on"), "None of the 1 fans is on. Bedroom fan is not answering.");
  assert.equal(tell("how warm is it inside"), "Main thermostat: 68°F. Bedroom temperature: 66°F."); assert.equal(stateWords(T.find(thing => thing.id === "climate.main")), "68° now, set to 70°");
  assert.equal(doneWords("off", undefined, [{ name: "Lamp" }, { name: "Fan" }], [{ name: "TV", state: "unavailable" }]), "Lamp and Fan are off. TV is not answering.");
  assert.equal(settled("level", 40, { state: "on", level: 41 }), true); assert.equal(settled("off", undefined, { state: "on" }), false);
});

function rig({ follow = true, fail = "" } = {}) {
  const things = homeThings(), done = []; let home, asked = 0;
  home = createHome({ wait: async () => {}, changed() {}, needs() { asked++; }, native: async (command, args) => {
    if (command === "status") return { linked: true, address: "http://homeassistant.local:8123/", at_home: true };
    if (command === "things") { if (fail === "things") throw new Error("Home could not be reached."); return structuredClone(things); }
    if (command === "do") { if (fail === "do") throw new Error("No."); done.push(args); if (follow) for (const id of args.ids) { const thing = things.find(each => each.id === id); thing.state = { off: "off", on: "on", unlock: "unlocked", open: "open" }[args.action] ?? thing.state; if (args.action === "level") thing.level = args.value; } }
  } });
  return { home, done, asked: () => asked, go: async text => { await home.start(); return home.carryOut(home.parse(text)); } };
}
test("she does it, looks again, and reports what the home says", async () => {
  const good = rig(); assert.equal(await good.go("turn off the sofa lamp"), "Sofa lamp is off."); assert.deepEqual(good.done, [{ ids: ["light.sofa"], action: "off", value: null }]);
  assert.equal(await rig({ follow: false }).go("turn off the sofa lamp"), "I asked, but Sofa lamp still says on, 50%.");
  assert.equal(await rig({ fail: "do" }).go("turn off the sofa lamp"), "That did not work. No.");
  assert.equal(await rig().go("set the thermostat to 99"), "I only set a thermostat between 45 and 90 degrees.");
});
test("unlocking happens only after a yes", async () => {
  for (const yes of [false, true]) {
    const r = rig(); await r.home.start(); const answer = r.home.carryOut(r.home.parse("unlock the front door")); await new Promise(done => setTimeout(done, 5));
    assert.equal(r.done.length, 0); assert.match(r.home.card.reason, /unlocks Front door/); r.home.answer(yes);
    assert.equal(await answer, yes ? "Front door is unlocked." : "All right, I left it as it is."); assert.equal(r.done.length, yes ? 1 : 0); assert.equal(r.home.card, null);
  }
});
test("HOME-LOOK-1: every thing has a sign, a lock shows how it stands, and danger has its own", () => {
  for (const thing of [...T, { kind: "climate", class: "" }, { kind: "person", class: "" }, { kind: "sensor", class: "energy" }]) assert.notEqual(signOf(thing), "other", thing.id);
  assert.equal(signOf({ kind: "lock", state: "locked", class: "" }), "lock"); assert.equal(signOf({ kind: "lock", state: "unlocked", class: "" }), "unlocked");
  assert.equal(signOf({ kind: "binary_sensor", state: "on", class: "lock" }), "unlocked"); assert.equal(signOf({ kind: "binary_sensor", state: "off", class: "smoke" }), "warning");
  assert.equal(signOf({ kind: "something new", state: "on", class: "" }), "other");
});
test("HOUSE-3D-1: a thing looks the way it stands, and every picture is there", () => {
  const thing = (kind, state, what = "") => picturesOf({ kind, state, class: what });
  assert.deepEqual(thing("light", "off"), ["light"]); assert.deepEqual(thing("light", "on"), ["light", "lit"]); assert.deepEqual(thing("lock", "unlocked"), ["unlocked"]);
  assert.deepEqual(thing("binary_sensor", "on", "door"), ["dooropen"]); assert.deepEqual(thing("binary_sensor", "off", "window"), ["window"]);
  assert.deepEqual(thing("media_player", "idle"), ["tvon"]); assert.deepEqual(thing("media_player", "unavailable"), ["tv"]); assert.deepEqual(thing("cover", "open", "garage"), ["garage", "garageshut"]); assert.deepEqual(thing("something new", "on"), ["other"]);
  const there = readdirSync(new URL("../ui/assets/house/", import.meta.url)).map(file => file.replace(".webp", "")), pieces = readFileSync(new URL("../release/abilities/pieces.py", import.meta.url), "utf8"), shown = new Set();
  for (const kind of ["light", "switch", "input_boolean", "fan", "media_player", "lock", "cover", "climate", "person", "scene", "script", "vacuum", "alarm_control_panel", "new"]) for (const state of ["on", "off", "unlocked"]) for (const name of thing(kind, state)) shown.add(name);
  for (const what of ["garage", "temperature", "humidity", "power", "illuminance", "air", "door", "window", "smoke"]) for (const state of ["on", "off"]) for (const name of thing("binary_sensor", state, what)) shown.add(name);
  assert.deepEqual([...shown].sort(), there.sort()); for (const name of there) { assert.match(pieces, new RegExp(`\\ndef house_${name}\\(`), name); assert.ok(statSync(new URL(`../ui/assets/house/${name}.webp`, import.meta.url)).size < 9000, name); }
});
test("HOME-LOOK-1: rooms keep their order over two columns of about the same height", () => {
  const rooms = [["Bath", 1], ["Bedroom", 3], ["Hall", 3], ["Kitchen", 3], ["Living room", 6]].map(([name, count]) => [name, Array(count).fill({})]), [left, right] = twoColumns(rooms);
  assert.deepEqual([...left, ...right], rooms); assert.deepEqual(left.map(([name]) => name), ["Bath", "Bedroom", "Hall"]);
  assert.deepEqual(twoColumns([["Hall", [{}]]]).map(part => part.length), [1, 0]); assert.deepEqual(twoColumns([]), [[], []]);
});
