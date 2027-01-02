// CAN-CARD-1: what she can do, as cards: each line has a picture that is there, and no word is lost.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { ABROAD, askOf, readCan } from "../ui/can-answer.mjs";
import { answerAbroad } from "../ui/answer-abroad.mjs";
import { openedSign } from "../ui/planned-things.mjs";
import { readFileSync } from "node:fs";
import { helpReply, signOfLine } from "../ui/what-can-you-do.mjs";

const lines = text => [...text.matchAll(/^- \*\*(.+?)\*\*(.*)$/gm)].map(([, what, rest]) => ({ what, rest })), stands = sign => assert.ok(sign && existsSync(new URL(`../ui/assets/signs/${sign}.webp`, import.meta.url)), sign);
const TOOLS = [...new Set([..."lists workout reps track scan pdf photos writer sheet collage poster near wallcal roomplan cards qr password cook world jobs studio workshop watch sites pc anywhere dictate stay calendar meeting recorder words lessons sky markets law chess guess sports books flash resume invoice scores crossword sudoku solitaire family jigsaw songbook tuner wheel practice prompter bills habits programs movie beats metronome kids coding".split(" ")])].map(name => ({ target: `nav-${name}` }));

test("every line of hers has a picture and an example to press", () => {
  const all = lines(helpReply(TOOLS, { all: true })); assert.ok(all.length > 60);
  for (const { what, rest } of all) { const read = readCan(what, rest); assert.ok(read, what + rest); assert.equal(read.says.map(({ before, say }) => before + say).join(""), rest); assert.doesNotMatch(askOf(read.says[0].say), /[“”]/); stands(signOfLine(what.replace(/:$/, ""))); }
  assert.equal(askOf("“let's play chess”"), "let's play chess"); assert.equal(signOfLine("Something else"), "");
});
test("the same in the other languages", () => {
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const all = lines(answerAbroad(helpReply(TOOLS), code)); assert.equal(all.length, ABROAD.length, code);
    for (const { what, rest } of all) { const read = readCan(what, rest); assert.ok(read, `${code}: ${what}${rest}`); for (const { say } of read.says) assert.match(askOf(say), /^[^\s“„«].*[^\s”“»]$/u); }
  }
  ABROAD.forEach(stands);
});
test("a page that was opened shows its sign", () => {
  const all = new Set(["ui/groups.mjs", "ui/olympus-entities.mjs"].flatMap(name => readFileSync(new URL(`../${name}`, import.meta.url), "utf8").match(/\bnav-[a-z]+\b(?!-)/g))); assert.ok(all.size > 60);
  for (const target of all) stands(openedSign(target).replace("signs/", "")); assert.equal(openedSign("nav-addon-x"), ""); assert.equal(openedSign(""), "");
});
