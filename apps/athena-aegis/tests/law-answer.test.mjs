import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CASES } from "../ui/law-guide.mjs";
import { NOT_A_LAWYER } from "../ui/law-source.mjs";
import { contractSummary, readContract } from "../ui/law-papers.mjs";
import { readCase, readContractAnswer, readFound, standing, wholeLaw } from "../ui/law-answer.mjs";
import * as F from "./law-fixtures.mjs";

const of = (read, kind) => read.parts.filter(one => one.kind === kind).map(one => one.text);
test("LAW-CHAT-1: every case she knows is a volume with its year, and says when it is no longer law, letter for letter", () => {
  for (const one of CASES) {
    const text = `${one.name} (${one.cite}, ${one.year}): ${one.line}${one.now ? ` ${one.now}` : ""}`, read = readCase(text); assert.ok(read, text); assert.equal(wholeLaw(read), text);
    assert.deepEqual([of(read, "name"), of(read, "cite"), of(read, "year"), of(read, "line")], [[one.name], [one.cite], [String(one.year)], [one.line]], text);
    assert.equal(read.state, one.now ? /^No longer/.test(one.now) ? "gone" : "changed" : "", text); assert.equal([...of(read, "stands"), ...of(read, "why")].join(" "), one.now ?? "", text);
    const found = `, ${one.cite} (${one.year})${one.now ? `. ${one.now}` : ""}`, row = readFound(found); assert.ok(row, found); assert.equal(wholeLaw(row), found); assert.deepEqual([of(row, "cite"), of(row, "year"), row.state], [[one.cite], [String(one.year)], read.state]);
  }
  assert.equal(CASES.filter(one => standing(one.now ?? "") === "gone").length, 3); assert.ok(CASES.every(one => !one.now || standing(one.now)), "a new word about standing needs a form in STANDS");
});
test("LAW-CHAT-1: a case in plain words has no line behind it, and what is no case stays a sentence", () => {
  assert.equal(wholeLaw(readCase("Doe v. Landlord (123 A.3d 45, 2016)")), "Doe v. Landlord (123 A.3d 45, 2016)");
  for (const text of ["I opened it on the Law page.", "I'm opening 15 U.S.C. § 1692g on the Law page.", "The Law page is open. Ask a question, read a court case, check a contract or write a letter."]) assert.equal(readCase(text), null, text);
  for (const text of [" and more", ", so I kept it (1969). That is all."]) assert.equal(readFound(text), null, text);
  assert.equal(wholeLaw(readFound(", No. 21-1234")), ", No. 21-1234");
});
test("LAW-CHAT-1: what she found in a contract stands first, and that she is no lawyer stands last", () => {
  for (const lease of [F.LEASE, "This agreement is between two people. ".repeat(20)]) { const text = `${contractSummary(readContract(lease))} The parts are on the Law page, in the contract's own words. ${NOT_A_LAWYER}`, read = readContractAnswer(text); assert.ok(read, text); assert.equal(wholeLaw(read), text); assert.deepEqual(of(read, "note"), [NOT_A_LAWYER]); assert.match(of(read, "most")[0], /^I found /); }
});
test("LAW-CHAT-1: the forms fit what law-view.mjs writes", () => {
  const view = readFileSync(new URL("../ui/law-view.mjs", import.meta.url), "utf8");
  for (const words of ["`**${known.name}** (${known.cite}, ${known.year}): ${known.line}", "`**${got.name}** (${got.cite}, ${got.year})", "`**${law.heading}:** ${AMENDMENTS[law.number]}`", "`- [${one.name}](${one.url}), ${one.cite}", "`[${one.number}] ["]) assert.ok(view.includes(words), words);
});
