import test from "node:test";
import assert from "node:assert/strict";
import { notGot, cutShort } from "../ui/now-reach.mjs";
import { readOffline } from "../ui/offline-answer.mjs";

test("OFFLINE-CARD-1: what she says without a connection is a card, letter for letter", () => {
  for (const text of [notGot(new Error("could not resolve that host"), false), notGot(new Error("fetch failed or timed out"), false), cutShort("I could not reach USGS.", false)]) { const read = readOffline(text); assert.ok(read, text); assert.equal(read.first + read.gap + read.rest, text); }
});
test("OFFLINE-CARD-1: another trouble and an answer that came stay as they are", () => {
  for (const text of ["I couldn't get that. That city is not known.", "It is 72 degrees. There is no internet right now, so I have no news for it.", "You can't reach the internet on a plane."]) assert.equal(readOffline(text), null, text);
});
