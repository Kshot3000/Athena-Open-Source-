import assert from "node:assert/strict";
import test from "node:test";
import { findConversationMatches } from "../ui/conversation-search.mjs";

const thread = (title, ...messages) => ({
  title, messages: messages.map(content => ({ content })),
});

test("finds literal, case-insensitive message phrases across whitespace", () => {
  const build = thread("Build notes",
    "Use C++ [draft] on Monday.",
    "Move the c++\n [draft] review to Tuesday.");
  const other = thread("C++ [draft] follow-up");
  const result = findConversationMatches([build, other], " C++ [DRAFT] ");
  assert.equal(result.truncated, false);
  assert.deepEqual(result.results.map(match => [match.thread, match.messageIndex]), [
    [build, 1], [build, 0], [other, null],
  ]);
  assert.match(result.results[0].preview, /c\+\+ \[draft\] review to Tuesday/);
});

test("shows title-only hits and a bounded excerpt around late message hits", () => {
  const topic = thread("Milestones", "x".repeat(250) + " résumé milestone " + "y".repeat(250));
  const title = thread("Milestone schedule", "Nothing scheduled yet.");
  const { results } = findConversationMatches([topic, title], "milestone");
  assert.deepEqual(results.map(match => match.messageIndex), [0, null]);
  assert.match(results[0].preview, /^….*résumé milestone.*…$/u);
  assert.ok(results[0].preview.length < 140);
  assert.equal(results[1].preview, "");
});

test("supports an empty query and no results", () => {
  const chats = [thread("Plans", "Review mañana")];
  const empty = { results: [], truncated: false };
  assert.deepEqual(findConversationMatches(chats, " \n "), empty);
  assert.deepEqual(findConversationMatches(chats, ".*"), empty);
  assert.equal(findConversationMatches(chats, "MAÑANA").results.length, 1);
});

test("caps rendered matches and reports truncation only if another hit exists", () => {
  const comments = Array.from({ length: 40 }, (_, i) => "Topic " + i);
  const exact = findConversationMatches([thread("Topic", ...comments)], "topic");
  assert.equal(exact.results.length, 40);
  assert.equal(exact.results[0].messageIndex, 39);
  assert.equal(exact.truncated, false);
  const overflow = findConversationMatches([thread("Topic", ...comments), thread("Topic")], "topic");
  assert.equal(overflow.results.length, 40);
  assert.equal(overflow.truncated, true);
});
