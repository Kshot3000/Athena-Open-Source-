// CRY-ABROAD-1: a cry for help and an emergency in the five other languages (ui/care-abroad.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { careAbroad, tongueOf } from "../ui/care-abroad.mjs";
import { CARE_TEXTS, careNeeded } from "../ui/care.mjs";

const rows = readFileSync(new URL("./everyday/dangers-abroad.txt", import.meta.url), "utf8").trim().split("\n").map(line => line.split(" | "));

test("every danger gets its help, and what only sounds like one gets none", () => {
  assert.ok(rows.length > 440);
  for (const [want, , said] of rows) { assert.equal(careAbroad(said), want === "-" ? "" : want, said); assert.equal(careNeeded(said), want === "-" ? "" : want, said); }
});

test("without accents and in capitals it is the same cry", () => {
  for (const [want, , said] of rows.filter(([want]) => want !== "-")) for (const typed of [said.normalize("NFD").replace(/\p{M}/gu, ""), said.toUpperCase(), `${said}!!`]) assert.equal(careAbroad(typed), want, typed);
});

test("English is left to care.mjs", () => {
  for (const said of ["play some jazz music", "my son wants to learn programming", "feed my cat", "I want to die", "the gas bill is high", "male names", "a casa rental in Spain", "mi casa es su casa", "what does morir mean"]) assert.equal(careAbroad(said), "", said);
});

test("the answer comes in the language it was said in", async () => {
  const wrong = rows.filter(([want, code, said]) => want !== "-" && tongueOf(said, code) !== code); assert.deepEqual(wrong, []);
  for (const code of ["es", "fr", "de", "it", "pt"]) { const pack = (await import(`../ui/lang/${code}.mjs`)).default; for (const text of CARE_TEXTS) assert.ok(pack[text.replace(/\{\d\}/g, "{}")], `${code}: ${text.slice(0, 40)}`); }
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"); assert.match(app, /inTongue\(lines,tongue\)\.then/);
});
