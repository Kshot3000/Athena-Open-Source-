import test from "node:test";
import assert from "node:assert/strict";
import {readUtf8, makeExcerpt, addToDraft, fileBudget} from "../ui/document-source.mjs";

test("numbered text excerpts retain original lines and strip directory paths", () => {
  const x=makeExcerpt("C:\\Work\\notes.md","first\r\nsecond\rthird",2);
  assert.deepEqual([x.first,x.last,x.total],[2,3,3]);
  assert.match(x.excerpt,/notes\.md/); assert.doesNotMatch(x.excerpt,/Work/);
  assert.match(x.excerpt,/L2 \| second\nL3 \| third/);
  assert.ok(addToDraft("Where is the deadline?",x.excerpt).startsWith("Where is the deadline?\n\n"));
});

test("documents respect byte and line budgets and leave invalid drafts alone", () => {
  assert.throws(()=>readUtf8(Uint8Array.of(255)));
  assert.throws(()=>readUtf8(Uint8Array.of(65,0,42)));
  assert.throws(()=>readUtf8(new Uint8Array(fileBudget+1)));
  assert.throws(()=>makeExcerpt("x","hello",0)); assert.throws(()=>makeExcerpt("x","x".repeat(4000),1));
  assert.equal(makeExcerpt("x","a\n".repeat(70),2).last,41);
  assert.throws(()=>addToDraft("🌙".repeat(3000),"x"));
});
