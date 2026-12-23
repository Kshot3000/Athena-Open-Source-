// CHAT-ROW-1: what the "…" of a chat does, and the order of the list.
import assert from "node:assert/strict";
import test from "node:test";
import { chatDocument, exchangesOf, inOrder } from "../ui/chat-paper.mjs";
import { waysForChat } from "../ui/answer-keep.mjs";
import { parseAppRequest } from "../ui/app-asks.mjs";
import { decodeConversations, encodeConversations } from "../ui/conversation-store.mjs";
import { pieceText, workMarkdown } from "../ui/studio-source.mjs";

const said = (role, content, day = 1, more = {}) => ({ role, content, mode: "athena", ts: new Date(2026, 11, day), ...more });
const LONG = `${"I would like to plan a trip for my family to the coast in the summer holidays ".repeat(3)}and stay cheap`;
test("a chat becomes a document with every word in it, a question over each answer", () => {
  const doc = chatDocument([said("user", "what do bees eat"), said("assistant", "**Nectar** and pollen.\n\n## In winter\n- honey\n- sugar water"), said("user", LONG), said("assistant", "Go to Oregon."), said("assistant", "Reminder: call mom.")], "Bees and a trip");
  assert.equal(doc.title, "Bees and a trip"); assert.deepEqual(doc.pieces.map(p => p.heading)[0], "What do bees eat"); assert.equal(doc.pieces.length, 2);
  assert.ok(doc.pieces[1].heading.length <= 90 && doc.pieces[1].heading.endsWith("…")); assert.equal(doc.pieces[1].blocks[0].text, LONG, "a long question stands under its heading, whole");
  const text = workMarkdown({ kind: "document", title: doc.title, pieces: doc.pieces }); for (const words of ["**Nectar** and pollen.", "In winter", "- honey", "Go to Oregon.", "Reminder: call mom."]) assert.ok(text.includes(words), words);
  assert.equal(typeof pieceText, "function"); assert.equal(chatDocument([], "Empty"), null);
});
test("what she said first has no question over it, and pages she used are named", () => {
  const [first, second] = exchangesOf([said("assistant", "Good morning."), said("user", "news about ants"), said("assistant", "Ants moved.", 1, { web: [{ url: "https://example.org/ants", title: "Ants", kind: "read" }] })]);
  assert.deepEqual(first, { heading: "", asked: "", answer: "Good morning." }); assert.match(second.answer, /example\.org\/ants/);
});
test("the chat used last comes first, after those kept at the top", () => {
  const chat = (id, day, more = {}) => ({ id, title: id, draft: "", messages: day ? [said("user", "hello there", day)] : [], ...more });
  const threads = [chat("new", 0), chat("monday", 7), chat("used again", 20), chat("old and kept", 1, { pinned: true })];
  assert.deepEqual(inOrder(threads).map(t => t.id), ["old and kept", "new", "used again", "monday"]);
  // It is kept with the chat, and no longer once it is let go.
  const again = decodeConversations(encodeConversations(inOrder(threads)).json).threads; assert.deepEqual(again.map(t => [t.id, t.pinned]), [["old and kept", true], ["used again", undefined], ["monday", undefined]]);
  delete threads[3].pinned; assert.ok(!encodeConversations(threads).json.includes("pinned"), "a chat written before is written anew");
});
test("what a chat offers fits the device and the person", () => {
  assert.deepEqual(waysForChat({ pc: true }).map(w => w.id), ["edit", "pin", "word", "print", "bin"]);
  assert.deepEqual(waysForChat({ pinned: true, child: true }).map(w => w.id), ["edit", "unpin", "word"]);
});
test("the same by asking", () => {
  for (const [text, does] of [["pin this chat", "pin"], ["keep this conversation at the top, please", "pin"], ["unpin this chat", "unpin"], ["export this chat", "chatWord"], ["save this whole conversation as a Word document", "chatWord"], ["print this chat", "chatPrint"], ["save this chat as a pdf", "chatPrint"]]) assert.equal(parseAppRequest(text)?.do, does, text);
  for (const text of ["print this", "pin this to the wall", "export my photos", "save this", "how do i export this chat to notion", "download the file"]) assert.ok(!["pin", "unpin", "chatWord", "chatPrint"].includes(parseAppRequest(text)?.do), text);
});
test("the source of an answer of the app stays known after a restart", () => {
  const kept = source => decodeConversations(encodeConversations([{ id: "a", title: "A", draft: "", messages: [said("user", "x"), said("assistant", "y", 1, { source })] }]).json).threads[0].messages[1].source;
  assert.equal(kept("pc"), "pc"); assert.equal(kept("cook"), "cook"); assert.equal(kept("made up"), undefined);
});
