import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseThisPc, stateReply, volumeReply } from "../ui/this-pc.mjs";

const GB = 1024 ** 3, pc = more => ({ memory_bytes: 32 * GB, memory_free_bytes: 20 * GB, disk_bytes: 931 * GB, disk_free_bytes: 500 * GB, up_seconds: 86400 * 2, battery_percent: null, plugged_in: null, address: "192.168.1.20", ...more });
test("read this pdf and print this are heard", () => {
  for (const text of ["read this pdf", "open a pdf", "can you read pdfs", "summarize this document", "ask about a document"]) assert.deepEqual(parseThisPc(text), { do: "file" }, text);
  for (const text of ["print this", "print that out", "can you print this for me", "print the recipe"]) assert.deepEqual(parseThisPc(text), { do: "print" }, text);
  assert.deepEqual(parseThisPc("print my shopping list"), { do: "print", list: "shopping" });
});
test("the volume goes where they say", () => {
  for (const [text, want] of [["set volume to 50", { to: 50 }], ["volume 30%", { to: 30 }], ["turn the volume down", { by: -16 }], ["turn the volume up a bit", { by: 6 }], ["mute the computer", { mute: true }], ["unmute", { mute: false }], ["whats the volume", {}]]) assert.deepEqual(parseThisPc(text), { do: "volume", ...want }, text);
  // Her own music is on: then it is the music that gets softer, unless they name the computer.
  assert.equal(parseThisPc("turn the volume down", { playing: true }), null); assert.equal(parseThisPc("mute the computer", { playing: true }).mute, true);
  assert.equal(volumeReply({ percent: 50, muted: false }), "The volume is at 50%."); assert.match(volumeReply({ percent: 50, muted: true }), /off/);
});
test("how the computer is doing is measured", () => {
  for (const [text, about] of [["why is my computer so slow", "slow"], ["my laptop is really slow what do i do", "slow"], ["is my computer ok", "health"], ["how much space is left on my computer", "space"], ["is my hard drive full", "space"], ["how much ram do i have", "memory"], ["how much battery is left", "battery"], ["whats my ip address", "address"], ["how long has my computer been on", "since"]]) assert.deepEqual(parseThisPc(text), { do: "state", about }, text);
  const slow = stateReply("slow", pc({ memory_free_bytes: 2 * GB, disk_free_bytes: 41 * GB, up_seconds: 86400 * 12 }));
  assert.match(slow, /1\. The memory is nearly full.*\n2\. The drive is nearly full.*\n3\. It has not been restarted for 12 days/); assert.match(slow, /41 GB of 931 GB is free/);
  assert.match(stateReply("slow", pc()), /don't explain it/); assert.match(stateReply("health", pc()), /Nothing I can measure looks wrong/);
  assert.match(stateReply("address", pc()), /192\.168\.1\.20.*router/); assert.match(stateReply("address", pc({ address: null })), /not on a network/);
  assert.match(stateReply("battery", pc()), /no battery/); assert.match(stateReply("battery", pc({ battery_percent: 82, plugged_in: true })), /82% and plugged in/);
  // Nothing was read, so nothing is claimed.
  const none = { memory_bytes: null, memory_free_bytes: null, disk_bytes: null, disk_free_bytes: null, up_seconds: null, battery_percent: null };
  for (const about of ["slow", "health", "space", "memory", "since"]) assert.equal(stateReply(about, none), "Windows did not tell me that.", about);
});
test("other things with the same words go to her", () => {
  for (const text of ["open word", "read the letter", "read a book", "print hello world in python", "turn it down", "how much memory does a phone need", "what is the volume of a sphere", "set volume to 500", "why is the sky blue", "how is the battery made", "check my computer for viruses", "how much space is there between stars", "my computer is blue", "pdf", ""]) assert.equal(parseThisPc(text), null, text);
});
test("a child's profile gets none of it from the native side", () => {
  const may = /const CHILD_MAY[\s\S]*?\];/.exec(readFileSync(new URL("../src-tauri/src/profiles.rs", import.meta.url), "utf8"))[0];
  assert.doesNotMatch(may, /pc_state|pc_volume/);
});
