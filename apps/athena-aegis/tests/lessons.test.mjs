import test from "node:test";
import assert from "node:assert/strict";
import { GAPS, LESSONS_KEY, LIMITS, dayWords, dueNow, findLesson, finished, loadLessons, mark, newStep, nextDue, parseLessonRequest, readLetter, readPlan, readQuestion, readText, resumeAt, saveLessons, shuffled } from "../ui/lessons-source.mjs";
import { createTeacher } from "../ui/lessons-teacher.mjs";
import { figure } from "../ui/lessons-view.mjs";
import { briefPlan } from "../ui/athena-brief.mjs";
import { KEPT } from "../ui/privacy.mjs";
import { READY_TOOLS } from "../ui/tool-library.mjs";

const box = (start = {}) => { const map = new Map(Object.entries(start)); return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) }; };
const now = new Date(2026, 11, 22, 14, 30);
const CHECK = { question: "What bends light?", options: ["Gravity", "Sound", "Paint"], answer: 0, why: "Gravity bends the path of light." };
const lesson = (id, title, steps) => ({ id, title, brief: title.toLowerCase(), source: "", made: now.toISOString(), steps: steps.map(s => ({ ...newStep({ heading: "One" }), state: "done", text: ["Words about it that are long enough."], check: { ...CHECK }, ...s })) });

test("plain requests to be taught are understood", () => {
  for (const [said, brief, count = 0] of [["Teach me about black holes", "black holes"], ["Athena, can you please teach me how to play chess openings?", "how to play chess openings"], ["teach me the basics of investing in five steps", "the basics of investing", 5],
    ["give me a short 4-step lesson on tides", "tides", 4], ["I'd like to learn about the Silk Road, please", "the Silk Road"], ["help me study about cells", "cells"], ["tutor me in algebra", "algebra"]])
    assert.deepEqual(parseLessonRequest(said), { action: "teach", brief, count, pointing: false }, said);
  assert.equal(parseLessonRequest("teach me this document").pointing, true);
  for (const said of ["what should I review?", "quiz me on my lessons", "Review my lessons", "test me on what you taught me"]) assert.equal(parseLessonRequest(said)?.action, "review", said);
  assert.deepEqual(parseLessonRequest("continue my lesson on black holes"), { action: "resume", about: "black holes" });
  assert.deepEqual(parseLessonRequest("resume the lesson"), { action: "resume", about: "" });
  for (const said of ["show my lessons", "/lessons", "what have you taught me?"]) assert.equal(parseLessonRequest(said)?.action, "show", said);
  for (const said of ["teach me a joke", "teach me something new", "teach me something", "how do I teach my dog", "what's the best way to learn guitar", "learn that as morning check", "what have I taught you", "continue", "review this contract", "write a lesson plan for my class", "x".repeat(400), "", null])
    assert.equal(parseLessonRequest(said), null, String(said));
});

test("a plan, an explanation and a question are read, or refused", () => {
  const plan = readPlan("Title: **Black Holes**\n1. What gravity does | it pulls | on light\n2. **A star falls in** | collapse\n3. The edge | horizon", { count: 2 });
  assert.equal(plan.title, "Black Holes"); assert.deepEqual(plan.steps.map(s => [s.heading, s.covers]), [["What gravity does", "it pulls. on light"], ["A star falls in", "collapse"]]);
  assert.equal(readPlan("Here is your lesson."), null);
  assert.equal(readPlan("Title: One\n1. Only step | x"), null);
  assert.deepEqual(readText("## Heading\nGravity pulls on **everything**, even light.\n\nExample: a ball falls."), ["Gravity pulls on everything, even light.", "Example: a ball falls."]);
  assert.deepEqual(readText("Massive stars fall in when their fuel runs out.\nNote: I cannot verify limits."), ["Massive stars fall in when their fuel runs out."]);
  assert.equal(readText("Sure!"), null);
  assert.ok(readText("word ".repeat(2000)).join("").length <= LIMITS.text);
  const text = "Question: What bends light?\nA) Gravity\nB) Sound\n**C)** Paint\nAnswer: A\nWhy: Gravity bends it.";
  assert.deepEqual(readQuestion(text), { ...CHECK, why: "Gravity bends it." });
  const wordy = readQuestion(text.replace("light?", "light according to the lesson?").replace("Gravity bends it.", "The text explicitly states that gravity bends it."));
  assert.deepEqual([wordy.question, wordy.why], [CHECK.question, "Gravity bends it."]);
  assert.equal(readQuestion(text.replace("Answer: A", "")), null, "no key");
  assert.equal(readQuestion(text.replace("Sound", "gravity")), null, "two options the same");
  assert.equal(readQuestion(text.replace("**C)** Paint\n", "")), null, "an option missing");
  assert.equal(readQuestion(text.replace("Gravity bends it.", "Option A is right.")).why, "", "letters move, so a why may not name one");
  assert.equal(readQuestion(text.replace("Gravity bends it.", "A star bends it.")).why, "A star bends it.");
});

test("the second reading is matched through the shuffled order", () => {
  assert.equal(readLetter("B", [2, 0, 1]), 0); assert.equal(readLetter("**C)** Paint", [2, 0, 1]), 1); assert.equal(readLetter("The answer is A.", [2, 0, 1]), 2);
  assert.equal(readLetter("The first paragraph says so. Option B is wrong.\n\nC", [2, 0, 1]), 1, "a letter on its own last line");
  assert.equal(readLetter("Option B is wrong because light has no mass, and A bends too", [2, 0, 1]), -1, "an explanation with no answer");
  for (const said of ["none", "Both are right", "", "All of them"]) assert.equal(readLetter(said, [0, 1, 2]), -1, said);
  assert.deepEqual(shuffled(3, () => 0).toSorted(), [0, 1, 2]);
});

test("right answers come back later and later, a wrong one tomorrow", () => {
  const step = newStep({ heading: "x" }), days = [];
  for (let i = 0; i < 8; i++) { mark(step, true, now); days.push(Math.round((new Date(step.due) - new Date(2026, 11, 22)) / 864e5)); }
  assert.deepEqual(days, [...GAPS.slice(1), 90, 90]);
  mark(step, false, now); assert.equal(step.right, 0); assert.equal(step.last, "wrong"); assert.equal(new Date(step.due).getTime(), new Date(2026, 11, 23).getTime());
  assert.equal(step.seen, true);
  assert.equal(dayWords(new Date(step.due), now), "tomorrow"); assert.equal(dayWords(new Date(2026, 11, 25), now), "on Friday"); assert.equal(dayWords(new Date(2027, 0, 7), now), "in 16 days"); assert.equal(dayWords(now, now), "today");
});

test("what is due, and which lesson is meant", () => {
  const a = lesson("a", "Black Holes", [{ due: new Date(2026, 11, 22).toISOString(), seen: true }, { due: new Date(2026, 11, 30).toISOString(), seen: true }]), b = lesson("b", "Tides of the Sea", [{ due: new Date(2026, 11, 20).toISOString(), seen: true }, {}]);
  assert.deepEqual(dueNow([a, b], now).map(d => [d.lesson.id, d.index]), [["b", 0], ["a", 0]]);
  assert.equal(nextDue([a]).getTime(), new Date(2026, 11, 22).getTime()); assert.equal(nextDue([]), null);
  assert.equal(findLesson([a, b]), b, "the unfinished one"); assert.equal(findLesson([a, b], "the black hole"), a); assert.equal(findLesson([a, b], "volcanoes"), null);
  assert.equal(finished(a), true); assert.equal(resumeAt(b), 1);
});

test("lessons are kept on the device and checked when they are loaded", () => {
  const storage = box(), kept = lesson("a", "Tides", [{ due: now.toISOString(), last: "wrong", right: 2, seen: true }, { state: "writing", text: [], check: null }, { state: "asking", check: null }]);
  kept.reason = "Waiting"; kept.count = 3;
  assert.equal(saveLessons([kept, { ...kept, id: "b", steps: [] }], storage), true);
  const [back, ...rest] = loadLessons(storage);
  assert.equal(rest.length, 0, "a lesson with no plan is not kept"); assert.equal(back.reason, undefined);
  assert.deepEqual(back.steps.map(s => s.state), ["done", "waiting", "asking"]); assert.equal(back.steps[0].last, "wrong");
  saveLessons([], storage); assert.equal(storage.getItem(LESSONS_KEY), null);
  for (const bad of ["{", "[]", '{"v":2,"lessons":[]}', '{"v":1,"lessons":[null,{"id":"x"},{"id":"x","title":"T","steps":[{}]}]}']) assert.deepEqual(loadLessons(box({ [LESSONS_KEY]: bad })), [], bad);
  const tampered = loadLessons(box({ [LESSONS_KEY]: JSON.stringify({ v: 1, lessons: [{ ...kept, steps: [{ ...kept.steps[0], check: { ...CHECK, answer: 7 }, right: 99 }] }] }) }))[0].steps[0];
  assert.equal(tampered.check, null); assert.equal(tampered.due, null); assert.equal(tampered.right, GAPS.length - 1);
  assert.equal(saveLessons([kept], { setItem() { throw new Error("full"); } }), false);
});

test("each lesson has its own figure, inside the sky", () => {
  for (const count of [2, 5, 9]) for (const { x, y } of figure("abc", count)) assert.ok(x >= 9 && x <= 91 && y >= 10 && y <= 75);
  assert.notDeepEqual(figure("abc", 5), figure("abd", 5)); assert.deepEqual(figure("abc", 5), figure("abc", 5));
});

// ── The teacher, with a scripted model ──────────────────────────
const TEXT = "Gravity is a pull between things, and it bends light too.\n\nExample: a dropped ball.";
function rig({ answer, material = () => null, about } = {}) {
  const seen = [], host = { free: true, saves: 0, cancelled: 0 };
  let stop = null;
  Object.assign(host, {
    ask: (prompt, { level }) => { seen.push(prompt); assert.equal(level, "off"); return new Promise((done, fail) => { stop = () => fail(new Error("Generation cancelled")); Promise.resolve(answer?.(prompt, seen.length)).then(said => done(said ?? script(prompt)), fail); }); },
    idle: () => host.free, waiting: () => "Waiting while she talks with you", wait: () => new Promise(done => setTimeout(done, 1)),
    cancelAsk: () => { host.cancelled++; stop?.(); }, save: lessons => { host.saves++; host.kept = lessons; }, changed() {}, now: () => now, id: () => `l${seen.length}-${host.saves}`, material, about,
  });
  return { host, seen, teacher: createTeacher(host) };
}
/** Answers the way the real model is asked to; the check picks the option that says Gravity. */
function script(prompt) {
  if (prompt.startsWith("Plan a short lesson")) return "Title: Gravity\n1. The pull | what it is\n2. Light bends | why";
  if (prompt.startsWith("Here is one step")) return "Question: What bends light?\nA) Sound\nB) Gravity\nC) Paint\nAnswer: B\nWhy: Gravity bends its path.";
  if (prompt.startsWith("Read this,")) return /([ABC])\) Gravity/.exec(prompt)[1];
  return TEXT;
}
const until = async test => { for (let i = 0; i < 2000 && !test(); i++) await new Promise(done => setTimeout(done, 1)); assert.ok(test()); };

test("a whole lesson is planned, written and saved, with a question for every step", async () => {
  const { teacher, host } = rig(), made = teacher.begin({ brief: "gravity" });
  await until(() => !teacher.working(made));
  assert.equal(made.title, "Gravity"); assert.deepEqual(made.steps.map(s => [s.state, s.text.length, s.check?.options[s.check.answer]]), [["done", 2, "Gravity"], ["done", 2, "Gravity"]]);
  assert.equal(host.kept[0], made);
});

test("a question her second reading disagrees with is never kept", async () => {
  let asked = 0;
  const { teacher } = rig({ answer: p => { if (p.startsWith("Here is one step")) asked++; return p.startsWith("Read this,") ? /([ABC])\) Paint/.exec(p)[1] : undefined; } }), made = teacher.begin({ brief: "gravity" });
  await until(() => !teacher.working(made));
  assert.deepEqual(made.steps.map(s => [s.state, s.check]), [["done", null], ["done", null]]); assert.equal(asked, 6);
});

test("a step she cannot write is said to have failed, and can be written again", async () => {
  let broken = true;
  const { teacher } = rig({ answer: p => broken && p.includes("Teach step 2") ? "No." : undefined }), made = teacher.begin({ brief: "gravity" });
  await until(() => !teacher.working(made)); assert.deepEqual(made.steps.map(s => s.state), ["done", "failed"]);
  broken = false; teacher.retry(made, made.steps[1]); await until(() => !teacher.working(made)); assert.equal(made.steps[1].state, "done");
});

test("no plan is a plain problem, not an invented lesson", async () => {
  const { teacher } = rig({ answer: () => "Happy to help!" }), made = teacher.begin({ brief: "gravity" });
  await until(() => !teacher.working(made)); assert.match(made.problem, /could not plan/); assert.equal(made.steps.length, 0);
});

test("the chat comes first, and she says what she is waiting for", async () => {
  const { teacher, host, seen } = rig(); host.free = false;
  const made = teacher.begin({ brief: "gravity" }); await until(() => made.reason === "Waiting while she talks with you"); assert.equal(seen.length, 0);
  host.free = true; await until(() => !teacher.working(made)); assert.equal(made.steps.length, 2); assert.equal(made.reason, "");
});

test("the owner's question interrupts the writing, which is then done again", async () => {
  let hold; const { teacher, host, seen } = rig({ answer: p => p.includes("Teach step 2") && !hold ? new Promise(() => { hold = true; }) : p.includes("The learner asks") ? "Because gravity bends the space that light moves through." : undefined });
  const made = teacher.begin({ brief: "gravity" }); await until(() => hold);
  assert.deepEqual(await teacher.answer(made, 0, "why does light bend?"), ["Because gravity bends the space that light moves through."]);
  assert.equal(host.cancelled, 1); await until(() => !teacher.working(made));
  assert.equal(made.steps[1].state, "done"); assert.equal(seen.filter(p => p.includes("Teach step 2")).length, 2);
});

test("a deleted lesson stops being written", async () => {
  let hold; const { teacher, seen, host } = rig({ answer: p => p.includes("Teach step 1") ? new Promise(() => { hold = true; }) : undefined });
  const made = teacher.begin({ brief: "gravity" }); await until(() => hold); teacher.remove(made);
  await until(() => !teacher.working(made)); const count = seen.length; await new Promise(done => setTimeout(done, 20));
  assert.equal(seen.length, count); assert.deepEqual(teacher.lessons, []); assert.deepEqual(host.kept, []);
});

test("a lesson from a document uses its words, and will not go on without it", async () => {
  const { teacher, seen } = rig({ material: () => ({ name: "notes.pdf", pick: q => `PASSAGE for ${q}` }) }), made = teacher.begin({ brief: "this document" });
  await until(() => !teacher.working(made)); assert.equal(made.source, "notes.pdf");
  assert.ok(seen.filter(p => /^Plan|Teach step/.test(p)).every(p => p.includes("PASSAGE for") && p.includes("Teach only from this material")));
  const later = createTeacher({ ...rig().host }, [{ ...made, steps: [made.steps[0], newStep({ heading: "Light bends" })] }]), [again] = later.lessons;
  later.resume(again); await until(() => !later.working(again)); assert.match(again.problem, /needs notes\.pdf/);
});

test("WHOLE-1: a lesson on a subject is taught from the encyclopedia's article, and goes on after a restart", async () => {
  const opened = [], article = name => ({ title: "Gravity", plan: "GRAVITY IS A PULL. The article goes on about: Light.", pick: q => `ARTICLE${name} for ${q}` }), about = async (topic, title) => { opened.push([topic, title]); return article(title ? " again" : ""); };
  const { teacher, seen } = rig({ about }), made = teacher.begin({ brief: "how gravity works" }); await until(() => !teacher.working(made));
  assert.deepEqual(opened, [["gravity", undefined]]); assert.equal(made.source, "Wikipedia: Gravity");
  assert.match(seen.find(p => p.startsWith("Plan")), /GRAVITY IS A PULL/); assert.ok(seen.filter(p => /Teach step/.test(p)).every(p => p.includes("ARTICLE for") && p.includes("Teach only from this material")));
  await teacher.answer(made, 0, "Why does it pull?"); assert.match(seen.at(-1), /What is known about it:\nARTICLE for Gravity Why does it pull\?/);
  const half = () => [{ ...made, steps: [made.steps[0], newStep({ heading: "Light bends" })] }], go = async host => { const later = createTeacher(host, half()), [again] = later.lessons; later.resume(again); await until(() => !later.working(again)); return again; };
  const second = rig({ about }), back = await go(second.host); assert.equal(back.problem, ""); assert.equal(back.steps[1].state, "done"); assert.deepEqual(opened.at(-1), ["", "Gravity"]); assert.match(second.seen[0], /ARTICLE again for Light bends/);
  const offline = rig({ about: async () => { throw new Error("no internet"); } }), alone = await go(offline.host); assert.equal(alone.steps[1].state, "done", "without internet she goes on from what she knows"); assert.doesNotMatch(offline.seen[0], /Teach only from/);
  for (const brief of ["fractions", "to cook rice"]) { const count = opened.length, own = rig({ about }), plain = own.teacher.begin({ brief }); await until(() => !own.teacher.working(plain)); assert.equal(opened.length, count, brief); assert.equal(plain.source, ""); }
  const years = rig({ about, answer: p => p.includes("Teach step") ? "Gravity is a pull between things. It was found in 1687 by a man. It bends light.\n\nExample: a dropped ball." : undefined }), sure = years.teacher.begin({ brief: "gravity" });
  await until(() => !years.teacher.working(sure)); assert.equal(sure.steps[0].text[0], "Gravity is a pull between things. It bends light.", "a year the article does not give is left out");
});

test("lessons are an orb, a menu entry, a line on the Privacy page and part of her greeting", () => {
  assert.ok(READY_TOOLS.some(tool => tool.target === "nav-lessons")); assert.deepEqual(KEPT.find(kind => kind.id === "lessons").keys, [LESSONS_KEY]);
  const plan = briefPlan({ now, lastBriefDay: "2026-12-22", review: 2 }); assert.deepEqual([plan.heading, plan.lines], ["", []], "the button says it");
  assert.deepEqual(briefPlan({ now, review: 2 }).lines, [], "a day with a review is not empty");
  assert.deepEqual(briefPlan({ now }).lines, ["Nothing is waiting on you today."]);
});
