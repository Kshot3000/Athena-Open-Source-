import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { COURSES, COURSE_LIMITS, SUBJECTS, admitCourses, courseById, kindFor, matchCourse, matchSubject, nextIn, phraseOf, placeInCourse, readOutline } from "../ui/lesson-courses.mjs";
import { MEANINGS, PHRASES, PHRASE_LESSONS, phraseSteps } from "../ui/lesson-phrases.mjs";
import { LESSONS_KEY, loadCourses, loadLessons, parseLessonRequest, planPrompt, readText, saveLessons, stepPrompt } from "../ui/lessons-source.mjs";
import { createTeacher } from "../ui/lessons-teacher.mjs";
import { countKept, KEPT } from "../ui/privacy.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const box = () => { const map = new Map(); return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) }; };
const inCourse = (id, at, level = "new") => { const course = courseById(id); return { ...course, at, of: course.lessons.length, level, before: course.lessons.slice(0, at), after: course.lessons.slice(at + 1, at + 4) }; };

test("the library is whole: names, lessons and screens", () => {
  const ids = COURSES.map(c => c.id), names = COURSES.flatMap(c => [...new Set(c.also)]);
  assert.equal(new Set(ids).size, ids.length); assert.equal(new Set(names).size, names.length, "one name leads to one course");
  const page = read("../ui/index.html"), de = read("../ui/lang/de.mjs");
  for (const s of SUBJECTS) assert.ok(page.includes(`id="${s.view}"`), s.view);
  for (const c of COURSES) {
    assert.ok(c.lessons.length >= 8 && c.lessons.length <= COURSE_LIMITS.lessons && new Set(c.lessons).size === c.lessons.length, c.id);
    assert.ok(/^(?:Python|JavaScript|Rust|C)$/.test(c.name) || de.includes(`"${c.name}": `), `${c.name} in the other languages`);
  }
});

test("plain words lead to a course, a subject, or a course of their own", () => {
  const to = said => { const asked = parseLessonRequest(said); return [asked?.action, matchCourse(asked?.brief)?.id ?? matchSubject(asked?.brief)?.id ?? null]; };
  for (const [said, action, where] of [["Teach me quantum physics", "teach", "quantum-ideas"], ["teach me Spanish", "teach", "speak-es"], ["I want to learn how to speak Japanese", "course", "speak-ja"], ["I want to learn to code", "course", "python"],
    ["teach me the basics of algebra", "teach", "algebra"], ["teach me mathematics", "teach", "maths"], ["teach me a language", "teach", "languages"], ["open the physics course", "course", "mechanics"], ["teach me biology", "teach", "cells"],
    ["give me a course on beekeeping", "course", null], ["teach me everything about sourdough", "course", null], ["teach me about black holes", "teach", null], ["what can you teach me?", "subjects", null], ["show me all courses", "subjects", null]]) assert.deepEqual(to(said), [action, where], said);
  for (const said of ["I want to learn to cook", "of course", "what is the course of the river", "course correction", "I failed my physics course"]) assert.equal(parseLessonRequest(said), null, said);
  assert.equal(kindFor("Kotlin programming").code, "kotlin"); assert.equal(kindFor("to speak Greek").tongue, "Greek"); assert.equal(kindFor("fluid dynamics").kind, "sums"); assert.equal(kindFor("beekeeping").kind, "");
});

test("a lesson knows its place, its level and what it may hold", () => {
  const sums = inCourse("algebra", 1, "deep"), prompt = planPrompt({ brief: "Solving for x", course: sums });
  assert.match(prompt, /lesson 2 of 8 in a course called "Algebra"\. Earlier lessons were: Letters for numbers\./); assert.match(prompt, /depth of a university course/); assert.doesNotMatch(prompt, /beginner/);
  const steps = [{ heading: "One", covers: "", text: [] }, { heading: "Two", covers: "", text: [] }], ask = course => stepPrompt({ title: "T", brief: "b", steps, course }, 0);
  assert.match(ask(sums), /between dollar signs/); assert.match(ask(inCourse("python", 3)), /```python/); assert.match(ask(undefined), /explains something to a beginner/); assert.equal(placeInCourse(null), "");
});

test("code stays whole and formulas are left alone", () => {
  assert.deepEqual(readText("A loop goes round until `done` is true.\n\n```python\nwhile x:\n    x = x - 1\n```\n\nExample: it stops.", { rich: true }), ["A loop goes round until `done` is true.", "```python\nwhile x:\n    x = x - 1\n```", "Example: it stops."]);
  assert.deepEqual(readText("An unfinished block is still shown to them.\n```js\nlet a = 1;", { rich: true }).at(-1), "```js\nlet a = 1;\n```");
  assert.deepEqual(readText("Newton's law says $F = m_1 * a_1$ for every body there is.", { rich: true }), ["Newton's law says $F = m_1 * a_1$ for every body there is."]);
});

test("an outline is read, or refused", () => {
  assert.deepEqual(readOutline("Title: **beekeeping**\n1. The hive\n2. Lesson 2: Bees\n3. Honey | sweet\n3. Honey"), { name: "Beekeeping", lessons: ["The hive", "Bees", "Honey"] });
  assert.equal(readOutline("Happy to help!"), null); assert.equal(readOutline("Title: x\n1. One\n2. Two"), null);
});

test("every phrase has its sound and its meaning, and makes a fair question", () => {
  assert.equal(PHRASE_LESSONS.length, 12); assert.ok(MEANINGS.length === 12 && MEANINGS.every(row => row.length === 6));
  for (const [code, lessons] of Object.entries(PHRASES)) {
    assert.equal(lessons.length, 12, code);
    lessons.forEach((rows, at) => {
      assert.ok(rows.length === 6 && rows.every(row => row.length === 2 && row.every(Boolean)), `${code} ${at}`);
      for (const step of phraseSteps(code, at)) { assert.equal(new Set(step.check.options).size, 3, `${code} ${at}`); assert.ok(step.text.filter(t => t.includes(" | ")).every(phraseOf)); }
    });
  }
});

test("a language lesson is ready at once, without the model", () => {
  const host = { ask: () => assert.fail("asked the model"), idle: () => true, waiting: () => "", wait: async () => {}, cancelAsk() {}, save(lessons) { host.kept = lessons; }, changed() {}, now: () => new Date(2026, 11, 24), id: () => "a", material: () => null };
  const teacher = createTeacher(host), made = teacher.begin({ brief: "Saying hello and goodbye", course: { ...inCourse("speak-es", 0), phrases: true } });
  assert.deepEqual(made.steps.map(s => [s.state, !!s.check]), [["done", true], ["done", true], ["done", true]]); assert.equal(teacher.working(made), false); assert.equal(host.kept[0], made);
});

test("progress is kept beside the lessons, checked when it is loaded, and an older Athena can read the rest", () => {
  const storage = box(), own = { id: "own-1", name: "Beekeeping", brief: "beekeeping", kind: "", lessons: ["A", "B", "C"] };
  const courses = { algebra: { level: "deep", done: [0, 2], last: "2026-12-24T10:00:00.000Z" }, "own-1": { level: "new", done: [], last: "", own } };
  assert.ok(saveLessons([], storage, courses)); const kept = JSON.parse(storage.getItem(LESSONS_KEY)); assert.equal(kept.v, 1); assert.ok(Array.isArray(kept.lessons));
  const back = loadCourses(storage); assert.deepEqual(back.algebra, courses.algebra); assert.equal(back["own-1"].own.name, "Beekeeping"); assert.deepEqual(loadLessons(storage), []);
  assert.equal(nextIn(courseById("algebra"), back.algebra), 1); assert.equal(countKept(KEPT.find(k => k.id === "lessons"), storage), 0);
  assert.deepEqual(admitCourses({ algebra: { level: "x", done: [99, "a", 1, 1] }, gone: { done: [] }, bad: null }), { algebra: { level: "new", done: [1], last: "" } });
  assert.deepEqual(admitCourses([]), {}); saveLessons([], storage, {}); assert.equal(storage.getItem(LESSONS_KEY), null);
});
