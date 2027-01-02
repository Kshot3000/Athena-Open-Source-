import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { doneWords, tellWords } from "../ui/home.mjs";
import { housePictures, readHouse, readWheel } from "../ui/house-answer.mjs";
import { homeThings } from "./fixtures/home.mjs";

const whole = text => { const rows = readHouse(text); assert.ok(rows, text); assert.equal(rows.map(row => row.parts.map(({ text }) => text).join("")).join(" "), text); return rows; };
const files = (name, state) => housePictures(name, state).files.join("+");

test("HOUSE-CARD-1: everything she says after doing something in the home has a row, letter for letter", () => {
  const things = homeThings(), lamp = things.find(thing => thing.kind === "light");
  for (const [verb, value] of [["on"], ["off"], ["open"], ["close"], ["lock"], ["unlock"], ["level", 50], ["target", 70], ["color", "blue"], ["run"], ["play"], ["pause"], ["arm"]]) whole(doneWords(verb, value, [lamp], []));
  const rows = whole(doneWords("off", undefined, [lamp, { ...lamp, name: "Sofa lamp" }], [{ ...lamp, name: "Hall fan", state: "unavailable" }, { ...lamp, name: "Hall plug", state: "on" }]));
  assert.deepEqual(rows.map(row => [row.things.length, row.tone]), [[2, "off"], [1, "dead"], [1, "off"]]);
});
test("HOUSE-CARD-1: everything she reads from the home has a row", () => {
  const things = homeThings();
  for (const thing of things.filter(({ kind }) => !["scene", "script", "person"].includes(kind))) whole(tellWords({ action: "tell", about: "on" }, [thing]));
  whole(tellWords({ action: "tell", about: "temperature" }, things.filter(thing => thing.class === "temperature" || thing.kind === "climate")));
  for (const noun of ["light", "door", "lock"]) whole(tellWords({ action: "on", noun, room: "", state: noun === "lock" ? "unlocked" : noun === "door" ? "open" : "on" }, things));
  assert.equal(readHouse("None of the 4 lights is on.")[0].things[0].files.join(), "light");
});
test("HOUSE-CARD-1: a question back, a refusal and trouble stay plain", () => {
  for (const text of ["Your home is open.", "I am not linked to your home yet. I opened Home, where you can link your Home Assistant.", "Which one do you mean: Hall light, Hall lamp?", "All right, I left it as it is.", "That did not work. The address is wrong.", "I only set a thermostat between 45 and 90 degrees.", "Turning the alarm off needs your code, so that stays with you. I only turn it on.", "One moment…", "Home Assistant no longer has that.", "Sofa lamp can only be on or off."]) assert.equal(readHouse(text), null, text);
});
test("HOUSE-CARD-1: the picture shows how the thing stands", () => {
  assert.equal(files("Sofa lamp", "on"), "light+lit"); assert.equal(files("Sofa lamp", "off"), "light"); assert.equal(files("Sofa lamp", "at 40%"), "light+lit"); assert.equal(housePictures("Sofa lamp", "at 40%").part, .4);
  assert.equal(files("Front door", "unlocked"), "unlocked"); assert.equal(files("Front door", "open"), "dooropen"); assert.equal(files("Garage door", "closing"), "garageshut"); assert.equal(files("Bedroom window", "closed"), "window");
  assert.equal(files("Living room blinds", "opening"), "cover+blind"); assert.equal(files("Living room TV", "off"), "tv"); assert.equal(files("Main thermostat", "68° now, set to 70°"), "climate"); assert.equal(files("Bedroom temperature", "66°F"), "temperature"); assert.equal(files("3 things", "off"), "other");
  for (const name of ["Lamp", "Fan", "TV", "Blinds", "Garage", "Window", "Door", "Plug", "Vacuum", "Alarm", "Heater", "Motion", "Xyz"]) for (const state of ["on", "off", "open", "closed", "locked", "unlocked", "at 30%", "45%", "20°C", "playing", "armed", "docked", "not answering"]) for (const file of housePictures(name, state).files) assert.ok(existsSync(new URL(`../ui/assets/house/${file}.webp`, import.meta.url)), file);
});
test("HOUSE-CARD-1: where the wheel stopped", () => {
  assert.deepEqual(readWheel("The wheel stopped at Pizza.").map(({ text }) => text), ["The wheel stopped at", " ", "Pizza", "."]); assert.equal(readWheel("The wheel is turning."), null);
});
