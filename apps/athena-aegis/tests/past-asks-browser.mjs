// PAST-ASKS-1 browser proof: "what did I ask you yesterday" comes from the chats
// on this device, without her model, and a care message is not in the list.
// Usage: NODE_PATH=$(npm root -g) node tests/past-asks-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/past-asks", { answer: request => { asked.push(request); return "The winner is not known to me. Write “remember that the winner is unknown” to save this fact."; }, native: async () => { throw new Error("Not in this stand-in"); } });
const { page, errors, shot, say, lastReply } = await app.open(DESKTOP);
await say("what did i ask you yesterday"); assert.match(await lastReply(), /nothing from yesterday in the chats on this device\. Chats go when Athena closes/); assert.equal(asked.length, 0);
await say("who won the cup"); assert.match(await lastReply(), /The winner is not known to me\./); assert.doesNotMatch(await lastReply(), /remember that/); assert.equal(asked.length, 1);
await say("what did we talk about today"); assert.match(await lastReply(), /Today you asked:\s+who won the cup/); await shot("today");
assert.equal(asked.length, 1); assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Earlier questions: every check passed.");
