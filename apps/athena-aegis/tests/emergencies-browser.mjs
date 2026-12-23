// EMERGENCIES-1 browser proof: the first step stands there at once, without her
// model, and the person who sees no point is asked plainly and gets a line.
// Usage: NODE_PATH=$(npm root -g) node tests/emergencies-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/emergencies", { answer: prompt => { asked.push(prompt); return "I'm here. Tell me more."; } });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
for (const [text, words, name] of [
  ["my kid is missing", /^\s*Call 911 now[^]*closets/, "missing"], ["my car is sinking", /Get out now, before you call/, "car"], ["grandpa fell he says hes ok but hit his head", /Have a doctor look today[^]*blood thinners/i, "head"],
  ["my 5 month old has 101.5 fever", /Call the doctor today/, "fever"], ["my dog is having a seizure", /animal emergency clinic/, "dog"], ["my dad has chest pain", /911/, "chest"], ["my son is having an asthma attack", /911[^]*10 puffs/, "asthma"],
  ["i dont see the point anymore", /are you thinking about ending your life\?[^]*988/, "low"],
]) { await say(text); assert.match(await lastReply(), words, text); await shot(name); }
assert.equal(asked.length, 0, "the first words come from the app");
await say("i dont know, everything is too much"); assert.match(asked.at(-1), /This person sounds hopeless/); assert.equal(await page.getByText("This person sounds hopeless").count(), 0); await shot("low-2");
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Emergencies: every check passed.");
