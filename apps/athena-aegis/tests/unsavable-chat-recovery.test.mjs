import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONVERSATION_STORAGE_KEY as key, KEEP_KEY, STORE_LIMITS,
  loadConversations, saveConversations, setKeepConversations } from "../ui/conversation-store.mjs";

// P3: one chat larger than the whole saved-history budget must not pause
// saving for the session once the owner explicitly keeps it in memory
// only. Without that choice nothing is written, wherever it sits.
function fixture() {
  const data = new Map([[KEEP_KEY, "on"]]);
  const writes = [];
  return { writes, getItem: k => data.get(k) ?? null,
    setItem: (k, v) => { writes.push(k); data.set(k, v); },
    removeItem: k => data.delete(k) };
}
const msg = content => ({ role: "assistant", content, mode: "athena", ts: new Date(0) });
const small = (id, title = id) => ({ id, title, messages: [msg("hello " + id)] });
// Alone over the whole budget, and fits-alone-but-not-together, both sized
// from the real constant rather than copied byte counts.
const huge = (id, title = id) => ({ id, title, messages: [msg("x".repeat(STORE_LIMITS.maxBytes))] });
const big = id => ({ id, title: id, messages: [msg("y".repeat(Math.floor(STORE_LIMITS.maxBytes * 0.6)))] });
const ids = disk => loadConversations(disk).threads.map(t => t.id);

test("an unsavable chat is identified by id wherever it sits, with zero writes", () => {
  for (const threads of [
    [huge("huge"), small("old")],
    [small("new"), huge("huge"), small("old")],
    [small("old"), huge("huge")],
    // Behind an ordinary byte stop: the prefix already stopped on a chat
    // that fits alone, so a prefix-only guard would commit and erase.
    [big("a"), big("b"), huge("huge"), small("old")],
  ]) {
    const disk = fixture();
    assert.equal(saveConversations([small("old")], disk).saved, true);
    const before = disk.getItem(key);
    disk.writes.length = 0;
    const result = saveConversations(threads, disk);
    assert.equal(result.problem, "oversized");
    assert.deepEqual(result.oversizedIds, ["huge"]);
    assert.deepEqual(disk.writes, [], "refused means no write was attempted");
    assert.equal(disk.getItem(key), before);
  }
});

test("memory-only exclusion resumes saving the rest, in order, and is never persisted", () => {
  const disk = fixture();
  saveConversations([small("old")], disk);
  const session = new Set(["huge"]);
  const result = saveConversations([small("new"), huge("huge"), small("old")], disk, Date.now(), session);
  assert.equal(result.saved, true);
  assert.deepEqual(ids(disk), ["new", "old"]);
  assert.ok(!disk.getItem(key).includes("huge"), "neither the chat nor the exclusion is stored");
  // A later small chat saves without further prompting.
  assert.equal(saveConversations(
    [small("later"), small("new"), huge("huge"), small("old")], disk, Date.now(), session).saved, true);
  assert.deepEqual(ids(disk), ["later", "new", "old"]);
  // Fresh session (no exclusion carried over): the choice is re-asked.
  const before = disk.getItem(key);
  disk.writes.length = 0;
  assert.equal(saveConversations([small("later"), huge("huge")], disk).problem, "oversized");
  assert.deepEqual(disk.writes, []);
  assert.equal(disk.getItem(key), before);
});

test("two unsavable chats: excluding the first re-refuses on the second", () => {
  const disk = fixture();
  saveConversations([small("old")], disk);
  const before = disk.getItem(key);
  const threads = [small("new"), huge("huge-a"), huge("huge-b"), small("old")];
  assert.deepEqual(saveConversations(threads, disk).oversizedIds, ["huge-a", "huge-b"]);
  disk.writes.length = 0;
  const again = saveConversations(threads, disk, Date.now(), new Set(["huge-a"]));
  assert.equal(again.problem, "oversized");
  assert.deepEqual(again.oversizedIds, ["huge-b"]);
  assert.deepEqual(disk.writes, []);
  assert.equal(disk.getItem(key), before);
  assert.equal(saveConversations(threads, disk, Date.now(), new Set(["huge-a", "huge-b"])).saved, true);
  assert.deepEqual(ids(disk), ["new", "old"]);
});

test("ordinary trimming is unchanged and never reports an unsavable chat", () => {
  const disk = fixture();
  const result = saveConversations([big("new"), big("old")], disk);
  assert.equal(result.saved, true);
  assert.equal(result.kept, 1);
  assert.equal(result.omitted, 1);
  assert.deepEqual(result.oversizedIds, []);
  const many = Array.from({ length: STORE_LIMITS.maxThreads + 3 }, (_, i) => small("t" + i));
  const capped = saveConversations(many, disk);
  assert.equal(capped.saved, true);
  assert.equal(capped.kept, STORE_LIMITS.maxThreads);
  assert.deepEqual(capped.oversizedIds, []);
});

test("damaged, partly unreadable and newer stores are never overwritten, exclusion or not", () => {
  for (const raw of ["nope", '{"v":99,"threads":[]}',
      JSON.stringify({ v: 1, threads: [{ id: "one", messages: [msg("hi"), null] }] })]) {
    const disk = fixture();
    disk.setItem(key, raw);
    disk.writes.length = 0;
    const result = saveConversations([small("new"), huge("huge")], disk, Date.now(), new Set(["huge"]));
    assert.equal(result.saved, false);
    assert.notEqual(result.problem, "oversized");
    assert.ok(result.problem);
    assert.deepEqual(disk.writes, []);
    assert.equal(disk.getItem(key), raw);
  }
});

test("keep off still erases by the owner's choice, and keep on re-refuses the huge chat", () => {
  const disk = fixture();
  saveConversations([small("old")], disk);
  assert.equal(setKeepConversations(false, disk), true);
  assert.equal(disk.getItem(key), null);
  assert.equal(setKeepConversations(true, disk), true);
  disk.writes.length = 0;
  assert.equal(saveConversations([small("new"), huge("huge")], disk).problem, "oversized");
  assert.deepEqual(disk.writes, [], "toggling never silently drops the blocking chat");
});

// ---- the reachable UI wiring, exercised from the shipped app.js ----
const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
function section(from, to) {
  const start = app.indexOf(from), end = app.indexOf(to, start + 1);
  assert.ok(start >= 0 && end > start, from);
  return app.slice(start, end);
}
function wireUi(state, disk) {
  const elements = { "unsavable-chat-hint": { hidden: true, textContent: "" },
    "unsavable-chat-memory-only": { hidden: true, textContent: "" } };
  const notices = [];
  let api;
  const scope = { state, $: id => elements[id], info: m => notices.push(m),
    saveConversations: (threads, _storage, now, excluded) => saveConversations(threads, disk, now, excluded),
    renderMemory: () => api.renderUnsavableChat() };
  api = new Function(...Object.keys(scope),
    section("function persistConversations(", "function rejectLocalCommand(") +
    "return {persistConversations,renderUnsavableChat,keepBlockingChatInMemoryOnly};")(...Object.values(scope));
  return { api, elements, notices };
}

test("the Memory dialog offers memory-only for the named chat and saving resumes", () => {
  const disk = fixture();
  saveConversations([small("old")], disk);
  const before = disk.getItem(key);
  const state = { busy: false, keepConversations: true, historyProblem: null,
    unsavableChatIds: [], memoryOnlyChatIds: new Set(),
    threads: [small("new"), huge("huge", "The very long chat"), small("old")] };
  const { api, elements, notices } = wireUi(state, disk);
  const notice = api.persistConversations();
  assert.match(notice, /too large to save/);
  assert.match(notice, /Memory/, "the pause notice points at the recovery");
  assert.deepEqual(state.unsavableChatIds, ["huge"]);
  assert.equal(disk.getItem(key), before);
  api.renderUnsavableChat();
  assert.equal(elements["unsavable-chat-memory-only"].hidden, false);
  assert.match(elements["unsavable-chat-hint"].textContent, /The very long chat/);
  api.keepBlockingChatInMemoryOnly();
  assert.deepEqual(ids(disk), ["new", "old"], "the rest saved immediately");
  assert.ok(state.threads.some(t => t.id === "huge"), "the chat stays in this session");
  assert.equal(elements["unsavable-chat-memory-only"].hidden, true);
  assert.match(elements["unsavable-chat-hint"].textContent, /(?:isn|aren).t saved and (?:is|are) gone when Athena closes/);
  assert.ok(notices.some(m => /(?:isn|aren).t saved and (?:is|are) gone when Athena closes/.test(m)));
  // The shipped dialog really carries the control and its listener.
  assert.ok(html.includes('id="unsavable-chat-hint"'));
  assert.ok(html.includes('id="unsavable-chat-memory-only"'));
  assert.match(app, /\$\("unsavable-chat-memory-only"\)\.addEventListener\("click",keepBlockingChatInMemoryOnly\)/);
  assert.match(app, /memoryOnlyChatIds\.clear\(\)/, "switching keep off clears the session choice");
});

test("a protected store shows no recovery and the action is a no-op", () => {
  const disk = fixture();
  disk.setItem(key, '{"v":99,"threads":[]}');
  disk.writes.length = 0;
  const state = { busy: false, keepConversations: true, historyProblem: "unreadable",
    unsavableChatIds: ["huge"], memoryOnlyChatIds: new Set(),
    threads: [small("new"), huge("huge")] };
  const { api, elements } = wireUi(state, disk);
  api.renderUnsavableChat();
  assert.equal(elements["unsavable-chat-memory-only"].hidden, true);
  assert.equal(elements["unsavable-chat-hint"].hidden, true);
  api.keepBlockingChatInMemoryOnly();
  assert.equal(state.memoryOnlyChatIds.size, 0);
  assert.deepEqual(disk.writes, []);
  assert.equal(disk.getItem(key), '{"v":99,"threads":[]}');
});
