/**
 * TEACHER-1: writes the lessons, one small piece at a time, on the owner's
 * own model. No DOM. The chat always comes first, and so does a question the
 * owner asks inside a lesson: the piece being written is dropped and done
 * again afterwards.
 */
import { createTurns } from "./model-turn.mjs";
import { outlinePrompt, readOutline } from "./lesson-courses.mjs";
import { phraseSteps } from "./lesson-phrases.mjs";
import { DEFAULT_STEPS, LIMITS, againPrompt, askPrompt, checkPrompt, newStep, planPrompt, questionPrompt, readLetter, readPlan, readQuestion, readText, shuffled, stepPrompt } from "./lessons-source.mjs";

const TRIES = 2, QUESTION_TRIES = 3;
const written = step => step.state === "done" || step.state === "failed";

/**
 * @param host {ask(prompt,{level}), idle(), waiting(), wait(ms), cancelAsk(), save(lessons), changed(), now(), id(), material(brief)}
 * `material` gives {name, pick(question)} when the owner means an attached document.
 */
export function createTeacher(host, kept = []) {
  let lessons = kept, writing = false, asked = 0;
  const queue = [], sources = new Map(), stopped = new Error("Stopped");
  const live = item => { if (item.lesson && !lessons.includes(item.lesson)) throw stopped; };
  const changed = () => host.changed();
  const tools = { ...host, idle: () => host.idle() && !asked };
  const writer = createTurns(tools, { live, stopped, changed }), helper = createTurns(host, { live, stopped, changed });
  const keep = () => host.save(lessons);
  const material = (lesson, about) => sources.get(lesson.id)?.(about) ?? "";

  async function plan(lesson, item) {
    const prompt = planPrompt({ brief: lesson.brief, count: lesson.count, source: material(lesson, lesson.brief), course: lesson.course });
    for (let go = 0; go < TRIES; go++) {
      const got = readPlan(await writer.think(item, prompt, "off"), { count: lesson.count || DEFAULT_STEPS });
      // A lesson of a course keeps the name it has on the course page.
      if (got) { Object.assign(lesson, got, lesson.course && !host.translated?.() && { title: lesson.brief.slice(0, LIMITS.title) }); return; }
    }
    throw new Error("I could not plan that lesson. Say a little more about what you want to learn.");
  }
  /** A question whose key a second reading agrees with, or null. */
  async function question(lesson, index, item) {
    const step = lesson.steps[index]; let avoid = "";
    for (let go = 0; go < QUESTION_TRIES; go++) {
      const check = readQuestion(await writer.think(item, questionPrompt(lesson, index, avoid), "off"));
      if (!check) continue;
      const order = shuffled(3), picked = readLetter(await writer.think(item, checkPrompt(step, check, order), "off"), order);
      if (picked === check.answer) return check;
      avoid = check.question;
    }
    return null;
  }
  async function writeStep(lesson, index, item) {
    const step = lesson.steps[index];
    if (!step.text.length) {
      step.state = "writing"; changed();
      const prompt = stepPrompt(lesson, index, { source: material(lesson, `${step.heading} ${step.covers}`) });
      for (let go = 0; go < TRIES && !step.text.length; go++) step.text = readText(await writer.think(item, prompt, "off"), { rich: !!lesson.course }) ?? [];
      if (!step.text.length) { step.state = "failed"; return; }
    }
    step.state = "asking"; keep(); changed();
    step.check = await question(lesson, index, item);
    step.state = "done";
  }
  const drop = lesson => { const at = queue.indexOf(lesson); if (at >= 0) queue.splice(at, 1); };
  async function run() {
    if (writing) return;
    writing = true;
    try {
      while (queue.length) {
        const lesson = queue[0], item = { lesson, get reason() { return lesson.reason ?? ""; }, set reason(why) { lesson.reason = why; } };
        try {
          if (!lesson.steps.length) await plan(lesson, item);
          else {
            const index = lesson.steps.findIndex(step => !written(step));
            if (index < 0) { drop(lesson); lesson.reason = ""; changed(); continue; }
            if (lesson.source && !sources.has(lesson.id) && !lesson.steps[index].text.length) throw new Error(`The rest of this lesson needs ${lesson.source}. Attach it and ask me to teach it again.`);
            await writeStep(lesson, index, item);
          }
          keep();
        } catch (error) {
          drop(lesson); lesson.reason = "";
          for (const step of lesson.steps) if (step.state === "writing") step.state = "waiting";
          if (error !== stopped) lesson.problem = String(error?.message ?? error);
        }
        changed();
      }
    } finally { writing = false; }
  }
  /** Write what is missing, this lesson before any other. */
  function resume(lesson) {
    if (lesson.steps.length && lesson.steps.every(written)) return;
    drop(lesson); queue.unshift(lesson); lesson.problem = ""; void run(); changed();
  }
  function begin({ brief, count = 0, course = null }) {
    const from = course ? null : host.material(brief), lesson = { id: host.id(), title: brief.replace(/^./, c => c.toUpperCase()).slice(0, LIMITS.title), brief: brief.slice(0, LIMITS.brief), source: from?.name ?? "", made: host.now().toISOString(), steps: [], count, ...(course && { course }) };
    // The phrases of a language course stand in the app, so that lesson is ready at once.
    if (course?.phrases) { lesson.title = brief; lesson.steps = phraseSteps(course.lang, course.at).map(step => ({ ...newStep(step), ...step, state: "done" })); }
    if (from) sources.set(lesson.id, from.pick);
    lessons = [lesson, ...lessons].slice(0, LIMITS.lessons); if (lesson.steps.length) keep();
    resume(lesson); return lesson;
  }
  /** Something the owner is waiting for now. Returns paragraphs, or throws. */
  async function urgent(lesson, prompt, read = text => readText(text, { rich: !!lesson?.course }), none = "I could not find the words for that. Ask me another way.") {
    asked++;
    if (writer.asking) host.cancelAsk();
    try {
      for (let go = 0; go < TRIES; go++) { const text = read(await helper.think({ lesson, reason: "" }, prompt, "off")); if (text) return text; }
      throw new Error(none);
    } finally { asked--; }
  }
  function remove(lesson) {
    const busy = queue[0] === lesson && writer.asking;
    lessons = lessons.filter(each => each !== lesson); drop(lesson); sources.delete(lesson.id);
    if (busy) host.cancelAsk();
    keep(); changed();
  }
  return Object.freeze({
    begin, resume, remove, keep,
    retry(lesson, step) { if (step.state === "failed") step.state = "waiting"; resume(lesson); },
    /** The lesson names of a course on a subject the library does not have. */
    outline: (brief, level) => urgent(null, outlinePrompt(brief, level), readOutline, "I could not plan that course. Say a little more about what you want to learn."),
    again: (lesson, index) => urgent(lesson, againPrompt(lesson, index)),
    answer: (lesson, index, words) => urgent(lesson, askPrompt(lesson, index, words)),
    forget() { const busy = writer.asking; lessons = []; queue.length = 0; sources.clear(); if (busy) host.cancelAsk(); changed(); },
    working: lesson => queue.includes(lesson),
    get lessons() { return lessons; },
  });
}
