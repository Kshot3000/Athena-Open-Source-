// KEEP-WHOLE-1 browser proof: a kept chat of a hundred questions is still whole
// after Athena is closed and opened again, she is sent its newest part, and the
// line under the Ask bar says so. LONG-CHAT-FAST-1: that newest part begins at
// the same question for several turns. Her brain is a stand-in: this proves what is
// kept, shown and sent, not what she answers.
// Usage: NODE_PATH=$(npm root -g) node tests/long-chat-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const requests = [], recaps = [];
const app = await launch(process.argv[2] ?? "/tmp/long-chat", {
  native(command, args) { if (command === "qwen_recap") { recaps.push(args.request); return { content: "The owner asked a hundred everyday questions, the first about thing number 1." }; } throw new Error("Not in this stand-in"); },
  answer(_, request) { requests.push(request); return `That is answer ${requests.length} of today, in a sentence of ordinary length.`; },
});
const began = Date.UTC(2026, 10, 2, 9, 0, 0), ASKED = 100;
const messages = Array.from({ length: ASKED * 2 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", mode: "athena", ts: new Date(began + i * 40_000).toISOString(),
  content: i % 2 ? `Answer ${(i + 1) / 2}: a few ordinary sentences with one **bold** word.\n\n- one thing\n- another thing` : `Question ${i / 2 + 1}: what about thing number ${i / 2 + 1}?` }));
const halted = [{ role: "user", mode: "athena", ts: new Date(began - 90_000).toISOString(), content: "tell me about lighthouses" }, { role: "assistant", mode: "athena", ts: new Date(began - 60_000).toISOString(), content: "A lighthouse is a tower with a lamp at its top. Its light tells ships where", cut: true, stopped: true }];
const kept = JSON.stringify({ v: 1, savedAt: new Date(began).toISOString(), threads: [{ id: "one-for-everything", title: "One chat for everything", messages }, { id: "halted", title: "Stopped in the middle", messages: halted }] });
try {
  const { page, errors, say, shot } = await app.open(DESKTOP, { storage: { "athena.keepConversations": "on", "athena.conversations.v1": kept } });
  const shown = () => page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].map(node => node.textContent.trim()));
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.conversations.v1")).threads.find(t => t.id === "one-for-everything").messages.map(m => m.content));
  const openIt = async () => { await page.evaluate(() => [...document.querySelectorAll("button")].find(button => /One chat for everything/.test(button.innerText)).click()); await page.waitForFunction(() => document.querySelectorAll("#messages .message").length >= 200); };
  const answered = async count => { await page.waitForFunction(count => document.querySelectorAll("#messages .message").length >= count && document.querySelector("#cancel-chat").hidden, count); await page.waitForTimeout(700); };
  const hint = () => page.evaluate(() => document.querySelector("#composer-hint").innerText);

  // 1. The kept chat opens whole.
  await openIt();
  let on = await shown();
  assert.equal(on.length, 200); assert.match(on[0], /^Question 1:/); assert.match(on.at(-1), /^Answer 100:/);

  // 2. One more question: she is sent the newest part, and the line says so.
  await say("and what about thing number 101?"); await answered(202);
  // LONG-CHAT-FAST-1: the window begins at every fourth question, so that her model does not read the chat anew each time.
  assert.equal(requests.at(-1).messages.length, 25, "the newest twelve questions and answers, and this question");
  assert.match(requests.at(-1).messages[0].content, /^Question 89:/);
  assert.match(await hint(), /This is a long chat, so she worked from its newest part\. All of it is still here\./);
  // What is kept now: every message, the first one too. (At a bound of 200 the first question and its answer went here, unsaid.)
  let disk = await stored();
  assert.equal(disk.length, 202); assert.match(disk[0], /^Question 1:/);
  assert.ok(!/too long to keep whole/.test(await hint()));
  // Her recap of what left the window is asked for after the answer.
  await page.waitForFunction(() => true); await page.waitForTimeout(600);
  assert.equal(recaps.length, 1); assert.match(recaps[0].messages[0].content, /^Question 1:/);

  // 3. Athena is closed and opened again: the chat is all there, and she goes on in it.
  await page.reload(); await page.waitForTimeout(1200); await openIt();
  on = await shown();
  assert.equal(on.length, 202, "all of the chat is back after a restart"); assert.match(on[0], /^Question 1:/); assert.match(on.at(-2), /thing number 101/);
  await say("and number 102?"); await answered(204);
  assert.match(requests.at(-1).messages.at(-3).content, /thing number 101/, "the last question before the restart is in what she is sent");
  assert.match(requests.at(-1).messages[0].content, /^Question 89:/, "and her window begins where it began before, so nothing is read twice");
  // Two more questions: the window still stands; with the next one it jumps by four.
  await say("and number 103?"); await answered(206); assert.match(requests.at(-1).messages[0].content, /^Question 89:/);
  await say("and number 104?"); await answered(208); assert.match(requests.at(-1).messages[0].content, /^Question 89:/);
  assert.equal(requests.at(-1).messages.length, 31, "by now fifteen questions and answers are in it");
  await say("and number 105?"); await answered(210); assert.match(requests.at(-1).messages[0].content, /^Question 93:/);
  assert.equal(requests.at(-1).messages.length, 25);
  assert.match(await hint(), /This is a long chat/);
  disk = await stored(); assert.equal(disk.length, 210); assert.match(disk[0], /^Question 1:/);
  await shot("long-chat");

  // 4. An answer that was stopped before Athena closed still says so, and Go on is still offered.
  await page.evaluate(() => [...document.querySelectorAll("button")].find(button => /Stopped in the middle/.test(button.innerText)).click());
  await page.waitForFunction(() => /tell me about lighthouses/.test(document.querySelector("#messages").innerText));
  const end = await page.evaluate(() => document.querySelector("#messages .message:last-child").innerText);
  assert.match(end, /Go on/); assert.match(end, /You stopped her here\./);
  const before = requests.length; await page.evaluate(() => [...document.querySelectorAll("#messages .message:last-child button")].find(button => button.innerText === "Go on").click());
  await page.waitForFunction(() => document.querySelectorAll("#messages .message").length >= 4 && document.querySelector("#cancel-chat").hidden);
  assert.equal(requests.length, before + 1, "Go on asks her to go on");
  assert.deepEqual(errors, []);
  console.log("Long chat proof passed: 100 kept questions open whole, 210 messages are kept after a restart, her window moves once in four questions, and a stopped answer still offers Go on.");
} finally { await app.close(); }
