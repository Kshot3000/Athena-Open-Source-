// REST-KEEPS-1: what reads every question builds its patterns once. Built anew each time, a question after a few
// quiet minutes cost a slow phone half a second more, because the browser had forgotten them.
import test from "node:test";
import assert from "node:assert/strict";
import { kept, keptAll, keptFor } from "../ui/kept-pattern.mjs";

const Real = RegExp; let made = [], counting = false;
globalThis.RegExp = new Proxy(Real, { construct(target, args, to) { if (counting) made.push(String(args[0]?.source ?? args[0]).slice(0, 80)); return Reflect.construct(target, args, to); } });
const { parseQuickRequest } = await import("../ui/quick-answers.mjs"), { timerReal } = await import("../ui/timer-real.mjs"), { toldSum } = await import("../ui/told-sums.mjs"), { parseNowRequest } = await import("../ui/now-ask.mjs");
const { proposeMemory } = await import("../ui/memory-proposals.mjs"), { wordsAsked } = await import("../ui/say-in.mjs"), { parseInvoiceRequest } = await import("../ui/invoice-source.mjs");

test("a second question builds next to nothing", () => {
  const before = ["what do owls eat", "my brother moves house next month"], ask = said => {
    parseQuickRequest(said, new Date(), before[0], before, [], before); parseNowRequest(said); proposeMemory(said); wordsAsked(said, before); parseInvoiceRequest(said);
    timerReal(said, { open: [], alarms: [], notes: [] }); toldSum(said, [["what is 15% of 80", "15% of 80 is 12."]], () => null, { late: true });
  };
  for (const said of ["can you help me thank him", "my sister got a new dog last week", "what should I do about the noise"]) ask(said);
  counting = true; ask("my son starts school in the fall"); counting = false;
  assert.ok(made.length < 40, `${made.length} patterns were built anew: ${made.slice(0, 8).join("\n")}`);
});

test("a pattern is kept by its words and flags, and one that remembers its place is only shared where that does no harm", () => {
  assert.equal(kept("ab+", "i"), kept("ab+", "i")); assert.notEqual(kept("ab+", "i"), kept("ab+"));
  assert.notEqual(kept("ab+", "g"), kept("ab+", "g")); assert.equal(keptAll("ab+", "g"), keptAll("ab+", "g"));
  for (let i = 0; i < 2; i++) { assert.equal("ab abb".replace(keptAll("ab+", "g"), "x"), "x x"); assert.equal([..."ab abb".matchAll(keptAll("ab+", "g"))].length, 2); }
  assert.equal(keptFor(/timer/, "^set a timer$").exec("set an alarm"), null); assert.ok(keptFor(/timer/, "^set a timer$").exec("set a timer"));
});
