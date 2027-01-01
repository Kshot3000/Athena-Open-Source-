// NO-SLIP-1: one wrong press can be taken back.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { notesBack } from "../ui/athena-memory.mjs";
import { mergeShared, recordForgotten, shareDocument } from "../ui/memory-share.mjs";
import { undoBeside } from "../ui/undo-line.mjs";

const note = (id, text) => Object.freeze({ id, text, ts: "2026-12-01T10:00:00.000Z" });

test("a note that came back stays, also when a connected device had heard that it was forgotten", () => {
  const before = [note("m1-aaaaaaaaaaaaaaaa", "The spare key is with Ann."), note("m2-bbbbbbbbbbbbbbbb", "The filter is 16 by 25.")], less = before.slice(1);
  const forgotten = recordForgotten([], before, less), there = mergeShared({ notes: before, forgotten: [] }, shareDocument(less, forgotten)); assert.equal(there.notes.length, 1);
  const back = notesBack(before, less); assert.deepEqual(back.map(each => each.text), before.map(each => each.text)); assert.equal(back[1], before[1], "the others are untouched"); assert.notEqual(back[0].id, before[0].id);
  const here = mergeShared({ notes: back, forgotten }, shareDocument(there.notes, there.forgotten)); assert.equal(here.notes.length, 2, "the other device does not take it away again");
  assert.equal(mergeShared(there, shareDocument(back, forgotten)).notes.length, 2, "and has it back too");
});

test("Undo stands only as long as the words it belongs to", () => {
  const done = [], made = { dataset: {}, addEventListener(_, act) { this.click = act; } }, line = undoBeside({ ownerDocument: { createElement: () => made }, after() {} });
  assert.equal(made.hidden, true); line.offer(() => done.push("back"), () => done.push("over")); assert.equal(made.hidden, false); made.click(); assert.deepEqual(done, ["back"]); assert.equal(made.hidden, true); made.click(); assert.deepEqual(done, ["back"], "once");
  line.offer(() => done.push("no"), () => done.push("over")); line.off(); made.click(); assert.deepEqual(done, ["back", "over"]);
  line.offer(() => done.push("first"), () => done.push("first over")); line.offer(() => done.push("second")); made.click(); assert.deepEqual(done.slice(2), ["first over", "second"]);
});

test("a program and a website job are deleted with the second press, as a long job is", () => {
  for (const view of ["workshop", "sites"]) { const code = readFileSync(new URL(`../ui/${view}-view.mjs`, import.meta.url), "utf8"); assert.match(code, /sureButton\(\(\) => \{/); assert.doesNotMatch(code, /button\("Delete", \(\) => \{ (?:endPlay|runner\(\)\.remove|shop\(\)\.remove)/); }
});
