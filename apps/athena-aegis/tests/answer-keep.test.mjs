import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { answerHtml, answerText, copyAnswer, letterFrom, placeWays, waysFor } from "../ui/answer-keep.mjs";
import { documentFrom, sheetFrom } from "../ui/answer-document.mjs";
import { makeFile } from "../ui/studio-files.mjs";
import { loadWorks, saveWorks, workMarkdown } from "../ui/studio-source.mjs";
import { keptBlock, markedWords, runsOf } from "../ui/studio-text.mjs";
import { parseMarkdown } from "../ui/markdown.mjs";

const PLAN = "## Trip\n\nPack **warm *wool* coats**, see [the zoo](https://zoo.example/a?b=1&c=2).\n\n1. Book\n   - a crib\n2. Drive\n\nThen rest.\n\n3. Sleep\n\n- [x] Coats\n- [ ] Snacks\n\n| Day | Cost |\n|---|---:|\n| Sat | $4 |\n\n```js\na < b\n```\n\nRoses are red,\nViolets are blue.";
test("copied as words: no signs, a tab between cells, the address of a link beside it", () => {
  assert.equal(answerText(PLAN), "Trip\n\nPack warm wool coats, see the zoo (https://zoo.example/a?b=1&c=2).\n\n1. Book\n   • a crib\n2. Drive\n\nThen rest.\n\n3. Sleep\n\n☑ Coats\n☐ Snacks\n\nDay\tCost\nSat\t$4\n\na < b\n\nRoses are red,\nViolets are blue.");
  assert.equal(answerText("See https://a.example/x today"), "See https://a.example/x today");
});
test("copied with its look, and nothing of hers can be anything but words", () => {
  const html = answerHtml(PLAN);
  assert.match(html, /<strong>warm <em>wool<\/em> coats<\/strong>/); assert.match(html, /<a href="https:\/\/zoo\.example\/a\?b=1&amp;c=2">the zoo<\/a>/); assert.match(html, /<li>Book<ul><li>a crib<\/li><\/ul><\/li>/); assert.match(html, /<ol start="3">/); assert.match(html, /<th align="right">Cost<\/th>/); assert.match(html, /<pre>a &lt; b<\/pre>/); assert.match(html, /red,<br>Violets/);
  const bad = answerHtml("<img src=x onerror=alert(1)> **<script>x</script>** `<b>`\n\n| <i> | b |\n|---|---|\n| \"q\" | 1 |\n\n[x](https://a.example/\"onclick=y)");
  assert.doesNotMatch(bad, /<(?:img|script|b|i)\b/); assert.doesNotMatch(bad, /"onclick/);
});
test("a device that takes plain text only still gets it", async () => {
  const got = [], plain = { writeText: async text => got.push(text), write: async () => { throw new Error("no"); } };
  await copyAnswer("**Hi**", { clipboard: plain, Item: class {} }); await copyAnswer("**Hi**", { clipboard: { writeText: plain.writeText }, Item: undefined });
  assert.deepEqual(got, ["Hi", "Hi"]);
  await assert.rejects(copyAnswer("x", { clipboard: { writeText: async () => { throw new Error("denied"); } }, Item: undefined }));
});
test("only what works for this answer on this device is offered", () => {
  const ids = (answer, on) => waysFor(answer, on).map(way => way.id), letter = "Dear Ms. Lee, the heater has been broken since Monday. Kay";
  assert.deepEqual(ids(PLAN, { pc: true }), ["word", "sheet", "print", "mail"]); assert.deepEqual(ids(letter, { pc: true }), ["word", "print", "mail"]);
  assert.deepEqual(ids(letter), ["word", "mail"], "a phone has no print window"); assert.deepEqual(ids(letter, { pc: true, child: true }), ["word", "print"], "a child sends no email");
  assert.deepEqual(ids("Yes."), []); assert.deepEqual(ids("I set your timer for ten minutes. It rings at 10:40.", { pc: true, app: true }), []);
});
test("a letter keeps its own subject, and else the one from what was asked", () => {
  assert.deepEqual(letterFrom("Here is your email:\n\n**Subject:** The heater\n\nDear Ms. Lee,\n\nIt is **broken**.\n\nWould you like me to change it?", "Letter"), { subject: "The heater", text: "Dear Ms. Lee,\n\nIt is broken." });
  assert.deepEqual(letterFrom("Dear Sam,\nthank you.", "Letter to Sam"), { subject: "Letter to Sam", text: "Dear Sam,\nthank you." });
});
test("the list opens above its button, below it at the top, and never leaves the window", () => {
  const room = { width: 1396, height: 889 }, list = { width: 390, height: 240 };
  assert.deepEqual(placeWays({ left: 516, top: 736, bottom: 766 }, list, room), { x: 516, y: 490 });
  assert.deepEqual(placeWays({ left: 516, top: 100, bottom: 130 }, list, room), { x: 516, y: 136 });
  const far = placeWays({ left: 1300, top: 120, bottom: 150 }, list, { width: 1396, height: 300 }); assert.ok(far.x + 390 <= 1388 && far.y >= 8 && far.y + 240 <= 292);
});

test("a document has every word, with bold, links, boxes and lists inside lists", async () => {
  const made = documentFrom(PLAN), { blocks } = made.pieces[0];
  assert.equal(made.title, "Trip");
  assert.deepEqual(blocks.map(({ type, text, level, n, box }) => [type, text, level, n, box].filter(value => value !== undefined)), [["p", "Pack warm wool coats, see the zoo."], ["ol", "Book", 1], ["ul", "a crib", 1], ["ol", "Drive", 2], ["p", "Then rest."], ["ol", "Sleep", 3], ["ul", "Coats", true], ["ul", "Snacks", false], ["table"], ["code", "a < b"], ["p", "Roses are red,\nViolets are blue."]]);
  assert.deepEqual(runsOf(blocks[0]), [{ text: "Pack " }, { text: "warm ", b: true }, { text: "wool", i: true, b: true }, { text: " coats", b: true }, { text: ", see " }, { text: "the zoo", a: "https://zoo.example/a?b=1&c=2" }, { text: "." }]);
  assert.match(workMarkdown({ kind: "document", ...made }), /Pack \*\*warm \*wool\* coats\*\*, see \[the zoo\]\(https:\/\/zoo\.example\/a\?b=1&c=2\)\.\n/);
  // A long poem and a long line were once cut without a word about it.
  const long = Array.from({ length: 90 }, (_, i) => `Verse ${i}`).join("\n\n"), wide = "word ".repeat(900).trim();
  assert.equal(documentFrom(long).pieces[0].blocks.length, 90); assert.equal(documentFrom(wide).pieces[0].blocks[0].text, wide);

  const xml = part(await makeFile({ kind: "document", subtitle: "", ...made }, "docx"), "word/document.xml");
  assert.match(xml, /<w:b\/>.{0,60}<w:t xml:space="preserve">warm <\/w:t>/); assert.match(xml, /<w:hyperlink /); assert.match(xml, /red,<\/w:t><\/w:r><w:r>.{0,40}<w:br\/>/); assert.match(xml, /Consolas/);
  const numbers = [...xml.matchAll(/<w:ilvl w:val="(\d)"\/><w:numId w:val="(\d+)"\/>/g)].map(m => m.slice(1)); assert.equal(numbers.length, 6);
  assert.deepEqual([numbers[0], numbers[1][0], numbers[2], numbers[3]], [numbers[0], "1", numbers[0], numbers[0]], "1, 2 and, after a line between, 3 are one list");
});
test("two numbered lists do not count on from each other", async () => {
  const xml = part(await makeFile({ kind: "document", subtitle: "", ...documentFrom("- One\n  1. a\n  2. b\n- Two\n  1. c\n\nText\n\n4. d\n5. e") }, "docx"), "word/document.xml");
  const ids = [...xml.matchAll(/<w:numId w:val="(\d+)"\/>/g)].map(m => m[1]); const [one, a, b, two, c, d, e] = ids;
  assert.equal(one, two); assert.equal(a, b); assert.notEqual(a, c); assert.equal(d, e); assert.notEqual(c, d);
});
test("what is kept on the device comes back whole, and what was tampered with does not", () => {
  const made = documentFrom(PLAN), box = new Map(), storage = { getItem: key => box.get(key) ?? null, setItem: (key, value) => box.set(key, value) };
  assert.ok(saveWorks([{ id: "a", kind: "document", brief: "trip", subtitle: "", theme: "olympus", source: "", at: 1, ...made }], storage));
  assert.deepEqual(loadWorks(storage)[0].pieces[0].blocks, made.pieces[0].blocks);
  assert.deepEqual(keptBlock({ type: "script", text: "abc", marks: [[0, 9, "b"], [2, 1, "b"], [0, 2, "x"], [0, 2, "a", "javascript:alert(1)"], [0, 1, "constructor"], "no", [0, 2, "i"]], level: 99, n: -1, box: "yes" }), { type: "p", text: "abc", marks: [[0, 2, "i"]], level: 3 });
});
test("the longest table becomes the sheet, with long cells whole", () => {
  const cell = "a long note ".repeat(20).trim(), made = sheetFrom(`| A | B |\n|---|---|\n| 1 | 2 |\n\nAnd:\n\n| Day | Note |\n|---|---|\n| Mon | ${cell} |\n| Tue | **x** |`);
  assert.deepEqual(made.pieces[0].sheet.rows, [["Day", "Note"], ["Mon", cell], ["Tue", "x"]]);
});
test("an all-bold line is a small heading, a bold sentence is not", () => {
  const types = text => documentFrom(`# T\n\n${text}`).pieces.at(-1).blocks.map(block => [block.type, block.text]);
  assert.deepEqual(types("**Ingredients:**\n\n- Eggs"), [["h", "Ingredients"], ["ul", "Eggs"]]);
  assert.deepEqual(types("**Never mix bleach and vinegar. It makes a poison gas.**")[0][0], "p");
  assert.deepEqual(markedWords(parseMarkdown("a **b**", { rich: true })[0].inline), { text: "a b", marks: [[2, 3, "b"]] });
});
test("the buttons under an answer say what they do", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /"Save or send"/); assert.doesNotMatch(app, /"Regenerate"/);
  assert.match(app, /menu\(\)\{if\(answerWays\.close\(\)\|\|againWays\.close\(\)\|\|chatWays\.close\(\)\)return true;/, "the back gesture closes the list first");
});

/** One part of a zip as text. */
function part(file, name) {
  const bytes = Buffer.from(file); let at = bytes.readUInt32LE(bytes.length - 22 + 16);
  for (let n = bytes.readUInt16LE(bytes.length - 22 + 10); n > 0; n--) {
    const size = bytes.readUInt32LE(at + 20), called = bytes.readUInt16LE(at + 28), extra = bytes.readUInt16LE(at + 30), note = bytes.readUInt16LE(at + 32), local = bytes.readUInt32LE(at + 42);
    if (bytes.toString("utf8", at + 46, at + 46 + called) === name) { const from = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28), raw = bytes.subarray(from, from + size); return (bytes.readUInt16LE(at + 10) ? inflateRawSync(raw) : raw).toString("utf8"); }
    at += 46 + called + extra + note;
  }
  throw new Error(`${name} is not in the file`);
}
