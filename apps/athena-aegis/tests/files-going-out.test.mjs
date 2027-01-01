// FILES-GOING-OUT-1: what stands in a saved file is what the owner said or had.
import assert from "node:assert/strict";
import { test } from "node:test";
import { asWritten, homeFigures } from "../ui/sheet-logic.mjs";
import { readWork } from "../ui/invoice-source.mjs";
import { parsePosterRequest } from "../ui/poster-source.mjs";
import { answerFamilyTalk, parseFamilyTalk } from "../ui/family-talk.mjs";
import { createFamily } from "../ui/family-tree.mjs";
import { parseRoomTalk } from "../ui/roomplan-source.mjs";
import { moneySigns, readSheet, sheetCells } from "../ui/studio-source.mjs";
import { musicSize } from "../ui/songbook-source.mjs";

test("every job said in one sentence is charged", () => {
  const priced = said => readWork(said).map(line => [line.what, (line.many || 1) * line.each]);
  assert.deepEqual(priced("mowing the lawn 45 dollars, trimming the hedges 30 and hauling away the old fence 120.50").map(line => line[1]), [45, 30, 120.5]);
  assert.deepEqual(priced("plumbing 200 and parts 85.40").map(line => line[1]), [200, 85.4]);
  assert.deepEqual(priced("painting rooms 10 and 12 for $300").map(line => line[1]), [300], "rooms 10 and 12 are no prices");
});
test("zip codes, phone numbers and long numbers stay as they were written", () => {
  for (const code of ["01234", "+1 555 201 3344", "1234567890123456", "12E4", "- milk"]) { const kept = asWritten(code); assert.ok(kept && kept !== true ? String(kept).includes(code) : kept, code); }
  for (const amount of ["0", "0.5", "-3", "12.50", "=A1+A2", "1999"]) assert.ok(!asWritten(amount) || asWritten(amount) === amount, amount);
});
test("a table with the other country's decimal sign is read as the same figures", () => {
  const rows = [["Item", "Price"], ["Milk", "1,50"], ["Cabin", "1.250,00"]], home = homeFigures(rows, ".");
  assert.deepEqual(home.map(row => row[1]).slice(1).map(cell => Number(cell.replace(/,/g, ""))), [1.5, 1250]); assert.deepEqual(homeFigures([["Price"], ["1.50"], ["1,250.00"]], "."), [["Price"], ["1.50"], ["1,250.00"]]);
});
test("Studio's sheets keep the money sign, and a zip code makes its column codes", () => {
  const sheet = readSheet("Title: Trip\n| Item | Cost | Zip |\n|---|---|---|\n| Cabin | $1,250.00 | 02134 |\n| Gas | 95.50 | 10001 |"), { cells, total } = sheetCells(sheet);
  assert.deepEqual(moneySigns(sheet), ["", "$", ""]); assert.deepEqual(cells.map(row => row[2].value), ["02134", "10001"]); assert.deepEqual(total.map(cell => cell.value), ["Total", 1345.5, ""]);
  const made = readSheet("| Item | Quantity | Unit price |\n|---|---|---|\n| Boards | 40 | $12.50 |\n| Glue | 2 | $9 |\nFormula: Cost = Quantity * Unit price");
  assert.deepEqual(moneySigns(made), ["", "", "$", "$"]); assert.deepEqual(moneySigns({ rows: [["A", "B"], ["x", "$5"], ["y", "€5"]] }), ["", ""], "two kinds of money share no sign");
});
test("an address on a flyer needs no “at”", () => {
  const { where, when } = parsePosterRequest("make a yard sale flyer for saturday at 8, 12 oak street").texts; assert.equal(where, "12 Oak Street"); assert.match(when, /Saturday at 8/i);
});
test("two people in one sentence are both in the family tree", () => {
  const family = createFamily(); let lately = { person: "" };
  const say = said => { const told = answerFamilyTalk(parseFamilyTalk(said, family, lately), family, { lately, owner: "" }); lately = told.lately; return told.text; };
  say("add my mom anna cole to my family tree"); assert.match(say("i'm kyle"), /Anna Cole .* as your mother/); assert.match(say("and my dad peter"), /^Peter is .* as your father/);
  assert.match(say("my brother is tom and his wife is sara"), /Tom as your brother and Sara as your sister-in-law/);
  assert.equal(parseFamilyTalk("and my dad peter is sick", family, lately), null);
});
test("a room's size is heard before there is a room, and other sentences are not", () => {
  for (const said of ["make it 12 by 14 feet", "my room is 12 by 14 feet", "12 x 14"]) { const wish = parseRoomTalk(said, { region: "en-US", lately: {} }); assert.ok(wish?.w > 0, said); }
  for (const said of ["make a 10 by 10 grid", "my room is a mess", "what is 12 x 14"]) assert.ok(!parseRoomTalk(said, { region: "en-US", lately: {} })?.w, said);
});
test("a song that runs a few bars over is drawn smaller, a long one keeps its size", () => {
  const page = { top: 150, edge: 50, tall: 1100 };
  assert.equal(musicSize(Array(6).fill(120), page), 1); const k = musicSize(Array(7).fill(130), page); assert.ok(k < 1 && k >= .76); assert.equal(musicSize(Array(13).fill(130), page), 1);
});
