// TYPED-1 and APP-ASKS-1: the way people type, and what they ask of the app.
import test from "node:test";
import assert from "node:assert/strict";
import { asTyped } from "../ui/typing.mjs";
import { parseAppRequest, parsePageRequest } from "../ui/app-asks.mjs";
import { parseAccessRequest } from "../ui/access.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

test("everyday typing is read as it was meant", () => {
  for (const [typed, meant] of [["wats the weather tmrw", "what's the weather tomorrow"], ["Whats on my screen", "What's on my screen"], ["remnd me in 20 min to check the oven", "remind me in 20 min to check the oven"],
    ["set a remidner for tommorow", "set a reminder for tomorrow"], ["lets play chess", "let's play chess"], ["u there?", "you there?"]]) assert.equal(asTyped(typed), meant);
});
test("names, addresses, code and real words are left alone", () => {
  for (const text of ["the U.S. economy", "email me at im.sam@x.com", "open im-notes.txt", "the remainder of 7/2", "whether it rains", "IM a robot", "I reminded him", "https://example.org/whats", "`dont`", "say \"whats up\"", "x".repeat(201) + " tmrw", "line one\nwhats"])
    assert.equal(asTyped(text), text);
});
test("her own buttons, asked for in words", () => {
  for (const [said, does] of [["new chat", "new"], ["start a new conversation", "new"], ["clear the chat", "new"], ["open settings", "settings"], ["athena, show me the settings please", "settings"], ["go home", "home"], ["show me my old chats", "chats"],
    ["say that again", "again"], ["read it out loud", "again"], ["copy that", "copy"], ["minimize", "window"], ["go full screen", "window"], ["call mom", "call"], ["phone the dentist", "call"]]) assert.equal(parseAppRequest(said)?.do, does, said);
  assert.equal(parseAppRequest("find the chat about the landlord").about, "landlord");
  assert.equal(parseAppRequest("text dave i'm running late").words, "I'm running late.");
  for (const said of ["how do I start a new chat in Teams", "call me Sam", "call it a day", "call a function in python", "read that book review and tell me", "message board is down", "go", "what are good settings for my camera", "home remedies for a cold", "close the door behind you when you leave"]) assert.equal(parseAppRequest(said), null, said);
});
test("a page opens by its name; a task on it stays a task", () => {
  assert.deepEqual(parsePageRequest("can you open youtube for me"), { name: "YouTube", address: "https://www.youtube.com/", known: true });
  assert.deepEqual(parsePageRequest("open example.org/cats"), { name: "example.org", address: "https://example.org/cats", known: false });
  for (const said of ["open amazon and find a lamp", "open the door", "show me the news", "open my downloads folder", "go to paris", "open resume.docx"]) assert.equal(parsePageRequest(said), null, said);
});
test("the bill, a date next year, another joke, and what stands still", () => {
  const now = new Date(2026, 11, 22, 21), answer = (text, before) => parseQuickRequest(text, now, before)?.answer;
  assert.equal(answer("split 126.40 between 5 people with 20% tip"), "With a 20% tip it comes to $151.68. Each of the 5 pays $30.34.");
  assert.equal(answer("split $100 3 ways"), "Each of the 3 pays $33.34.", "never a cent short");
  assert.equal(answer("divide 126 by 5"), "126 ÷ 5 is 25.2.", "a sum, no bill");
  assert.match(answer("what day is july 4th next year"), /^Sunday, July 4, 2027/); assert.match(answer("what day is christmas in 2027"), /^Saturday, December 25, 2027/);
  assert.ok(answer("another one", "tell me a joke")); assert.equal(answer("another one", "What is a quark?"), undefined);
  assert.match(answer("where am i"), /never look at your location/);
  assert.deepEqual(parseAccessRequest("turn off the animations"), { action: "motion", on: false }); assert.deepEqual(parseAccessRequest("start the animations"), { action: "motion", on: true });
});
test("one chat, all of them, or all she keeps: each is its own ask", () => {
  for (const [said, does] of [["delete this chat", "delete"], ["please delete this conversation", "delete"], ["delete all my chats", "deleteAll"], ["clear my chat history", "deleteAll"], ["erase all conversations", "deleteAll"], ["delete everything you know about me", "privacy"], ["delete all my data", "privacy"],
    ["delete the chat about the landlord", "chats"], ["rename this chat to Trip to Rome", "rename"]]) assert.equal(parseAppRequest(said)?.do, does, said);
  assert.equal(parseAppRequest("rename this chat to Trip to Rome").title, "Trip to Rome"); assert.equal(parseAppRequest("call this chat “Sunday bread”").title, "Sunday bread");
  for (const said of ["delete this", "delete the milk", "delete my reminder", "delete all rows in excel", "clear this up for me", "rename the file to notes.txt", "delete this chat group on whatsapp", "how do I delete my history in chrome", "call this function twice"]) assert.equal(parseAppRequest(said), null, said);
});
