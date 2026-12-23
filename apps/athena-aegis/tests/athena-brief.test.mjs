// ATHENA-PROACTIVE-2: daily brief on open, follow-ups on open questions.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  dayKey, closingQuestion, openFollowUps, followUpKey, remindersToday, briefPlan,
  loadBriefDay, saveBriefDay, loadDismissed, saveDismissed, BRIEF_LIMITS, BRIEF_DAY_KEY, DISMISSED_KEY,
} from "../ui/athena-brief.mjs";

const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8");
const pkg = readFileSync(new URL("../package.json", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../../../.github/workflows/tests.yml", import.meta.url), "utf8");
// Tuesday 8 December 2026, 9:10 am local.
const NOW = new Date(2026, 11, 8, 9, 10);
const hoursAgo = h => new Date(NOW.getTime() - h * 3600_000);

function memStore(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m };
}
const thread = (id, title, messages) => ({ id, title, messages });
const asked = (content, h = 3, extra = {}) => ({ role: "assistant", content, mode: "athena", ts: hoursAgo(h), ...extra });
const owner = (content, h = 4) => ({ role: "user", content, mode: "athena", ts: hoursAgo(h) });

test("day key is the owner's local calendar day", () => {
  assert.equal(dayKey(NOW), "2026-12-08");
  assert.equal(dayKey(new Date(2026, 0, 3, 23, 59)), "2026-01-03");
  assert.throws(() => dayKey(new Date("nope")));
});

test("closing question is quoted exactly from her last sentence", () => {
  assert.equal(closingQuestion("I drafted the outline. Shall I write the store listing next?"), "Shall I write the store listing next?");
  assert.equal(closingQuestion("Here it is.\n\n**Do you want the short version?**"), "Do you want the short version?");
  assert.equal(closingQuestion("Which do you prefer, A or B?”"), "Which do you prefer, A or B?");
  for (const manners of ["Hello! How can I help you this evening?", "Done. Is there anything else you need?", "Hi. What would you like to talk about?"])
    assert.equal(closingQuestion(manners), null, `${manners} waits for nothing`);
});

test("statements, code, lists and fragments are not open questions", () => {
  for (const text of [
    "The plan is ready.",
    "```js\nconst a = b ? c : d?\n```",
    "Options:\n- is it A?",
    "1. Should we?",
    "Why?",
    "",
  ]) assert.equal(closingQuestion(text), null, text);
  const long = "Would you " + "like ".repeat(60) + "this?";
  assert.ok(closingQuestion(long).length <= BRIEF_LIMITS.maxQuestionChars);
  assert.ok(closingQuestion(long).endsWith("…"));
});

test("follow-ups: only her unanswered question, never app-authored or Aegis replies", () => {
  const threads = [
    thread("a", "Plan the Android launch", [owner("help"), asked("Shall I draft the store listing?", 2)]),
    thread("b", "Answered", [asked("Shall I go on?", 6), owner("yes", 5)]),
    thread("c", "Memory", [owner("remember that I like tea"), asked("Shall I keep that?", 1, { source: "memory" })]),
    thread("d", "Reminder", [asked("Is it time?", 1, { source: "reminder" })]),
    thread("e", "Aegis", [asked("Do you want the scan report?", 1, { mode: "aegis" })]),
    thread("f", "Statement", [asked("Done. The file is saved.", 1)]),
    thread("g", "Old", [asked("Do you still need this?", 24 * 15)]),
    thread("h", "Future", [asked("Did the clock skew?", -2)]),
    thread("i", "Empty", []),
  ];
  const ups = openFollowUps(threads, NOW);
  assert.deepEqual(ups.map(u => u.threadId), ["a"]);
  assert.equal(ups[0].title, "Plan the Android launch");
  assert.equal(ups[0].question, "Shall I draft the store listing?");
  assert.equal(ups[0].key, followUpKey("a", hoursAgo(2)));
});

test("follow-ups skip the open chat and dismissed ones, newest first and capped", () => {
  const threads = [
    thread("x", "One", [asked("Shall I continue the outline?", 9)]),
    thread("y", "Two", [asked("Shall I compare the two quotes?", 1)]),
    thread("z", "Three", [asked("Want the summary as a table?", 5)]),
    thread("w", "Four", [{ ...asked("Should I check the logs again?", 2), ts: hoursAgo(2).toISOString() }]),
  ];
  assert.deepEqual(openFollowUps(threads, NOW).map(u => u.threadId), ["y", "w"]);
  assert.deepEqual(openFollowUps(threads, NOW, { excludeId: "y" }).map(u => u.threadId), ["w", "z"]);
  const dismissed = new Set([followUpKey("y", hoursAgo(1)), followUpKey("w", hoursAgo(2))]);
  assert.deepEqual(openFollowUps(threads, NOW, { dismissed }).map(u => u.threadId), ["z", "x"]);
  // A newer question in a dismissed chat is a new follow-up.
  const again = [thread("y", "Two", [asked("Shall I compare the two quotes?", 1), owner("not yet", 0.9), asked("Shall I try tomorrow then?", 0.5)])];
  assert.equal(openFollowUps(again, NOW, { dismissed }).length, 1);
});

test("reminders today: still to come, this local day, soonest first", () => {
  const r = (text, due) => ({ id: text, text, due: due.toISOString(), set: hoursAgo(30).toISOString() });
  const list = [
    r("call the bank", new Date(2026, 11, 8, 15, 0)),
    r("stretch", new Date(2026, 11, 8, 10, 30)),
    r("already rang", new Date(2026, 11, 8, 8, 0)),
    r("renew the domain", new Date(2026, 11, 9, 9, 0)),
  ];
  assert.deepEqual(remindersToday(list, NOW).map(x => x.text), ["stretch", "call the bank"]);
  const plan = briefPlan({ now: NOW, lastBriefDay: "2026-12-07", reminders: list });
  assert.equal(plan.daily, true);
  assert.equal(plan.heading, "Your day");
  assert.deepEqual(plan.lines, ["Due today: 10:30 am, stretch; 3:00 pm, call the bank."]);
});

test("the daily brief comes once per local day; follow-ups stay until answered or dismissed", () => {
  const followUps = [{ key: "k", threadId: "a", title: "T", question: "Shall I go on?", ts: hoursAgo(1) }];
  const first = briefPlan({ now: NOW, lastBriefDay: null, followUps });
  assert.equal(first.daily, true);
  assert.deepEqual(first.lines, ["I asked you something and did not hear back."]);
  const later = briefPlan({ now: NOW, lastBriefDay: "2026-12-08", followUps });
  assert.equal(later.daily, false);
  assert.equal(later.heading, "Still open");
  const quiet = briefPlan({ now: NOW, lastBriefDay: "2026-12-08" });
  assert.deepEqual(quiet.lines, []);
  assert.equal(quiet.heading, "");
  const empty = briefPlan({ now: NOW, lastBriefDay: "2026-12-07" });
  assert.deepEqual(empty.lines, ["Nothing is waiting on you today."]);
  const two = briefPlan({ now: NOW, lastBriefDay: "2026-12-08", followUps: [followUps[0], { ...followUps[0], key: "j" }] });
  assert.deepEqual(two.lines, ["I asked you 2 things and did not hear back."]);
});

test("many reminders are counted, not all listed", () => {
  const list = [11, 12, 13, 14, 15].map(h => ({ id: String(h), text: `task ${h}`, due: new Date(2026, 11, 8, h).toISOString(), set: NOW.toISOString() }));
  const plan = briefPlan({ now: NOW, lastBriefDay: null, reminders: list });
  assert.match(plan.lines[0], /task 13; and 2 more\.$/);
});

test("her brief keeps the voice rules: no exclamation marks", () => {
  const all = [
    briefPlan({ now: NOW, lastBriefDay: null }),
    briefPlan({ now: NOW, lastBriefDay: null, followUps: [{ key: "k", threadId: "a", title: "T", question: "Q?", ts: NOW }] }),
  ].flatMap(p => [p.heading, ...p.lines]).join(" ");
  assert.doesNotMatch(all, /!/);
});

test("storage: brief day and dismissed follow-ups round-trip and stay bounded", () => {
  const s = memStore();
  assert.equal(loadBriefDay(s), null);
  assert.ok(saveBriefDay("2026-12-08", s));
  assert.equal(loadBriefDay(s), "2026-12-08");
  s.setItem(BRIEF_DAY_KEY, "garbage");
  assert.equal(loadBriefDay(s), null);
  const set = new Set(Array.from({ length: 80 }, (_, i) => `t${i}@x`));
  assert.ok(saveDismissed(set, s));
  const back = loadDismissed(s);
  assert.equal(back.size, BRIEF_LIMITS.maxDismissed);
  assert.ok(back.has("t79@x") && !back.has("t0@x"));
  s.setItem(DISMISSED_KEY, "{not json");
  assert.equal(loadDismissed(s).size, 0);
  const broken = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  assert.equal(loadBriefDay(broken), null);
  assert.equal(saveBriefDay("2026-12-08", broken), false);
  assert.equal(saveDismissed(new Set(["a"]), broken), false);
});

test("app wiring: brief renders under her greeting, records the day, and is checked in CI", () => {
  assert.match(html, /id="athena-brief"[^>]*hidden/);
  assert.match(html, /id="athena-follow-ups"/);
  assert.match(appJs, /from "\.\/athena-brief\.mjs"/);
  assert.match(appJs, /saveBriefDay\(dayKey\(new Date\(\)\)\)/);
  assert.match(appJs, /excludeId:state\.selectedId/);
  assert.match(appJs, /textContent="Pick it up"/);
  assert.match(css, /\.athena-follow-ups/);
  assert.doesNotMatch(css.slice(css.indexOf("ATHENA-PROACTIVE-2")), /#b91c1c|purple/i);
  // APP-CHECK-AUTO-1 (PR #125): the hand-kept node --check lists are gone;
  // check-ui.mjs discovers every ui/*.mjs, so this module is syntax-checked
  // in CI by being shipped in ui/ (its discovery is pinned by
  // tests/test_app_script_checks.py against the shipped file list).
  assert.match(pkg, /node scripts\/check-ui\.mjs/);
  assert.match(workflow, /node apps\/athena-aegis\/scripts\/check-ui\.mjs/);
});
