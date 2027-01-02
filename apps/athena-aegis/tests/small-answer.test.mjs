import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { FACTS, JOKES } from "../ui/jokes.mjs";
import { readSmall, smallThings } from "../ui/small-answer.mjs";
import { SIGN_OF, signOf } from "../ui/planned-things.mjs";

const whole = ({ parts }) => parts.map(({ text }) => text).join(""), of = (read, kind) => read.parts.find(each => each.kind === kind)?.text;
test("SMALL-CARD-1: every joke and fact has its card, letter for letter", () => {
  for (const joke of JOKES) { const read = readSmall(joke, ""); assert.equal(read.look, "joke"); assert.equal(whole(read), joke); assert.ok(of(read, "most")); }
  for (const fact of FACTS) { const read = readSmall(fact, ""); assert.equal(read.look, "fact"); assert.equal(whole(read), fact); }
  assert.equal(of(readSmall("Why did the coffee file a police report? It was mugged.", ""), "most"), "It was mugged.");
  for (const thing of smallThings()) assert.ok(existsSync(new URL(`../ui/assets/${thing}.webp`, import.meta.url)), thing);
});
test("SMALL-CARD-1: what was told and the next birthday stand large", () => {
  const park = readSmall("On level 3. You told me that today at 5:10 AM.", "memory"); assert.equal(of(park, "most"), "On level 3"); assert.equal(whole(park), "On level 3. You told me that today at 5:10 AM.");
  const text = "Mom, Wednesday, March 3, in 60 days. After that comes Ben, Friday, May 7, in 125 days.", day = readSmall(text, "memory"); assert.equal(whole(day), text); assert.deepEqual(["lead", "most", "rest", "note"].map(kind => of(day, kind)), ["Mom", "Wednesday, March 3", "in 60 days", "After that comes Ben, Friday, May 7, in 125 days."]);
});
test("BORN-DAY-1: a birthday she was told has its day on a leaf, and every word stays", () => {
  for (const [text, most, leaf, note = ""] of [["Your mom's birthday is March 3. The next one is a Wednesday, in 60 days.", "March 3", ["Mar", "3"]], ["Your birthday is January 3. The next one is tomorrow. That makes 40.", "January 3", ["Jan", "3"], "That makes 40."], ["Ben's birthday is today, Saturday, January 2.", "today", ["Jan", "2"]], ["60 days, about 9 weeks. Your wedding anniversary is Wednesday, March 3. That makes 12 years.", "60 days, about 9 weeks", ["Mar", "3"], "That makes 12 years."]]) {
    const read = readSmall(text, "memory"); assert.equal(whole(read), text); assert.equal(of(read, "most"), most); assert.deepEqual(read.leaf, leaf); assert.equal(of(read, "note") ?? "", note); assert.equal(readSmall(text, ""), null);
  }
});
test("SMALL-CARD-1: other sentences stay as they are", () => {
  for (const [text, source] of [["Why did my model say this? Nobody knows.", ""], ["You have not told me any birthdays yet.", "memory"], ["On level 3. You told me that today at 5:10 AM.", ""], ["Understood.", ""]]) assert.equal(readSmall(text, source), null, text);
});
test("SIGN-LINE-1: every tool has its sign, and her own talk has none", () => {
  for (const [source, sign] of Object.entries(SIGN_OF)) assert.ok(existsSync(new URL(`../ui/assets/${sign}.webp`, import.meta.url)), `${source}: ${sign}`);
  assert.equal(signOf("calendar", "Nothing is on your calendar today."), "signs/calendar"); assert.equal(signOf("access", "High contrast is off."), "signs/access"); assert.equal(signOf("access", "I think with Qwen3.5-4B, and it runs on this device."), "signs/models");
  for (const source of ["", "care", "quick", "constructor"]) assert.equal(signOf(source, "Updates is open."), "");
});
