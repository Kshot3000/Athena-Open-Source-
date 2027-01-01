// WITHOUT-1 and NO-ROOM-1: no internet, no microphone, no room. She says so plainly, and never claims what did not happen.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { OPEN_ONLY } from "../ui/athena-reminders.mjs";
import { GONE, createNoRoom, unkept } from "../ui/no-room.mjs";
import { cutShort, lossWords, notGot } from "../ui/now-reach.mjs";

const read = file => readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8"), HOST = "Athena could not resolve that host.", NONE = "I can't reach the internet right now. Check the connection, then try again.";
test("one lost connection is told in one way", () => {
  for (const raw of [HOST, "ESPN did not answer. Check the internet connection.", "The fetch failed or timed out.", "Hugging Face could not be reached. Try again in a moment.", "The book did not arrive. Check the internet connection and try again.", "The connection dropped."]) assert.equal(lossWords(new Error(raw), "", false), NONE, raw);
  assert.equal(lossWords(HOST, "exampel.com", true), "I can't find exampel.com. Check the address, or the internet connection."); assert.match(lossWords("The fetch failed or timed out.", "example.com", true), /^example\.com did not answer\./);
  // What is no connection's fault stays as it is, also without one.
  for (const raw of ["That page is not text.", "The password is wrong.", "Athena is set to stay offline. Turn that off in Privacy to use the internet."]) for (const on of [true, false]) assert.equal(lossWords(raw, "", on), raw);
});
test("in the chat she asks to be asked again, and one busy source is not the internet", () => {
  assert.equal(notGot(HOST, true), "I can't reach the internet right now. Ask me again when the connection is back."); assert.equal(notGot("ESPN did not answer. Check the internet connection.", false), notGot(HOST, true));
  assert.equal(notGot("ESPN is busy right now. Try again in a minute.", false), "I couldn't get that. ESPN is busy right now. Try again in a minute."); assert.match(notGot("ESPN did not answer. Check the internet connection.", true), /^I couldn't get that\. ESPN/);
});
test("over the globe no list of sources stands for a lost connection", () => {
  assert.equal(cutShort("This is Chicago, United States. I could not reach Open-Meteo, adsb.lol, and Wikipedia.", false), "This is Chicago, United States. There is no internet right now, so I have no weather or news for it.");
  assert.equal(cutShort("I could not reach USGS just now.", false), "I can't reach the internet right now, so there is nothing new to show here.");
  for (const text of ["I could not reach USGS just now.", "This is Chicago."]) assert.equal(cutShort(text, true), text); assert.equal(cutShort("I could not find a place called Xyz.", false), "I could not find a place called Xyz.");
});
test("an answer does not promise what was not kept", () => {
  const told = unkept(`I will remind you today at 5:00 pm: call mom. ${OPEN_ONLY}`); assert.equal(told, `I will remind you today at 5:00 pm: call mom.\n\n${GONE}`); assert.equal(unkept(told), told);
  const own = "I put milk on your shopping list. This device would not save it, so it is gone when I close."; assert.equal(unkept(own), own);
});
test("the door to the storage tells of every save", async () => {
  const kept = new Map(), full = { now: false }, before = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: { getItem: key => kept.get(key) ?? null, setItem(key, value) { if (full.now) throw new Error("full"); kept.set(key, String(value)); }, removeItem: key => void kept.delete(key) } });
  try {
    const { deviceStorage, onSaving } = await import("../ui/device-storage.mjs"), heard = []; onSaving((key, ok) => heard.push([key, ok])); const box = deviceStorage();
    box.setItem("a", "1"); full.now = true; assert.throws(() => box.setItem("b", "2"), /full/); assert.deepEqual(heard, [["a", true], ["b", false]]); assert.equal(box.getItem("a"), "1"); assert.equal(deviceStorage(), box); onSaving(() => {});
  } finally { Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: before }); }
});
test("with no page open there is no line, and the app listens", () => {
  assert.equal(createNoRoom({ querySelectorAll: () => [] }).show(), false); const app = read("app.js"); assert.match(app, /onSaving\(\(key,kept\)=>/); assert.match(app, /deaf\(words\)/); assert.match(read("recorder-view.mjs"), /host\.deaf\?\.\(why\)/);
});
test("the new sentences are in every language", () => {
  const all = [NONE, notGot(HOST, true), "I can't find {}. Check the address, or the internet connection.", "{} did not answer. Check the internet connection, or try again in a minute.", cutShort("I could not reach X.", false), "There is no internet right now, so I have no weather or news for it.", GONE];
  for (const code of ["es", "fr", "de", "it", "pt"]) { const pack = read(`lang/${code}.mjs`); for (const line of all) assert.ok(pack.includes(`${JSON.stringify(line)}: `), `${code}: ${line}`); }
});
