// TALKS-LATER-1: reading home-talks.mjs at the start tries no sentence on any pattern; that is done a little at a time.
import assert from "node:assert/strict";
import test from "node:test";
import { provePatterns } from "../ui/kept-pattern.mjs";

test("reading the talks tries nothing, and putting them together can stop in between", async () => {
  let tried = 0; provePatterns({ made() {}, skipped() { tried++; } });
  const { homeTalk, talksReady } = await import("../ui/home-talks.mjs"); assert.equal(tried, 0, "a table that looks its talks up belongs in joinTalks");
  let steps = 0, longest = 0;
  await talksReady(go => { steps++; setTimeout(() => { const began = performance.now(); go(); longest = Math.max(longest, performance.now() - began); }, 0); }); provePatterns(null);
  assert.ok(tried > 1000); assert.ok(steps > 10, `${steps} steps`);
  const again = await import("../ui/home-talks.mjs?all-at-once"), lines = [["i start a new job on monday"], ["i start a new job on monday", "what should i wear"], ["my dog died", "i miss him"], ["my kid got a bad grade"], ["we are moving", "what do people forget"]];
  const told = lines.map(line => homeTalk(line.at(-1), line.slice(0, -1))); assert.ok(told.filter(Boolean).length > 2, JSON.stringify(told.map(Boolean)));
  assert.deepEqual(lines.map(line => again.homeTalk(line.at(-1), line.slice(0, -1))), told);
});
