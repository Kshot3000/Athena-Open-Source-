/**
 * TEACHER-1: the Lessons view. Every lesson is a small constellation: a step
 * is a star, it lights when the owner has worked through it, and it turns
 * gold when they got its question right. Questions come back on later days.
 * COURSES-1: around the lessons stands a library: subjects, courses, and how
 * far the owner is in each.
 */
import { dressSign } from "./signs.mjs";
import { LIMITS, dayWords, dueNow, findLesson, finished, loadCourses, loadLessons, mark, nextDue, parseLessonRequest, resumeAt, saveLessons, shuffled } from "./lessons-source.mjs";
import { LEVELS, SUBJECTS, COURSE_LIMITS, courseById, kindFor, matchCourse, matchSubject, nextIn, phraseOf, subjectOf } from "./lesson-courses.mjs";
import { parseMarkdown, renderBlocks, renderMarkdown } from "./markdown.mjs";
import { createTeacher } from "./lessons-teacher.mjs";
import { seatForm } from "./start-page.mjs";
import { NARROW } from "./view-frame.mjs";
import { language } from "./language.mjs";
import { plainTrouble } from "./trouble.mjs";
import { courseThing } from "./course-things.mjs";
import { ghostLines } from "./ghost-lines.mjs";

const NOTE = "Written by the model on this device, from what it knows. It can be wrong, so check anything that matters.";
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** The same number for the same words, 0 to 1. */
const chance = words => { let h = 2166136261; for (const c of words) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
/** Where each step's star stands, in percent. Each lesson has its own figure. */
export function figure(id, count) {
  return Array.from({ length: count }, (_, i) => ({ x: 9 + 82 * (count > 1 ? i / (count - 1) : .5), y: (i % 2 ? 60 : 24) + 22 * (chance(`${id}${i}`) - .5) }));
}

export function createLessons(root, host) {
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries([...root.querySelectorAll("[data-lessons]")].map(node => [node.dataset.lessons, node])), bar = root.querySelector(".pulse-bar");
  const extras = new WeakMap(), orders = new WeakMap(), practice = new WeakSet();
  // LESSON-NAMES-1: the lessons of a course in the chosen language. What she asks her model for stays as it was.
  let names = null; if (language !== "en") import(`./lang/lessons/${language}.mjs`).then(read => { names = read.default; render(true); }, () => {});
  const nameOf = (course, i) => subjectOf(course.id) && names?.[course.id]?.split("|")[i] || course.lessons[i];
  const courses = loadCourses(host.storage()), own = () => Object.values(courses).map(kept => kept.own).filter(Boolean), courseOf = id => courseById(id, own());
  const titled = ({ title, course: from }) => { const course = from && courseOf(from.id); return course?.lessons[from.at] === title ? nameOf(course, from.at) : title; };
  // Where the owner is when no lesson is open: the library, one subject, or one course.
  let place = { page: "welcome" }, voices = null;
  let lesson = null, at = 0, review = null, drawn = "", talk = 0, talking = false, confirming = false, unsaved = false;

  const teacher = createTeacher({ ...host.model, save: lessons => { unsaved = !saveLessons(lessons, host.storage(), courses); }, changed: () => { render(); host.changed(); } }, loadLessons(host.storage()).map(settle));
  /** What a lesson is told about its course. Only the course's name and number are kept with it. */
  function settle(each) {
    const course = each.course && courseOf(each.course.id);
    if (each.course && (!course || each.course.at >= course.lessons.length)) { delete each.course; return each; }
    if (course) each.course = inCourse(course, each.course.at);
    return each;
  }
  function inCourse(course, i) { return { id: course.id, at: i, of: course.lessons.length, name: course.name, kind: course.kind, code: course.code, tongue: course.tongue, lang: course.lang, phrases: !!course.phrases, level: courses[course.id]?.level ?? "new", before: course.lessons.slice(0, i), after: course.lessons.slice(i + 1, i + 4) }; }
  const due = () => dueNow(teacher.lessons, host.now());
  const step = () => lesson?.steps[at];
  function say(text, tone = "") { ui.status.textContent = text; ui.status.dataset.tone = tone; }
  function stopTalk() { talk++; if (voices) host.sayIn([], ""); if (talking) { talking = false; host.hush(); } }
  async function read(words) {
    if (talking) { stopTalk(); render(true); return; }
    const mine = ++talk; talking = true; render(true);
    const how = await host.speak(words);
    if (mine !== talk) return;
    talking = false; if (how === "silent") say("Her voice is not available here."); render(true);
  }

  /** The sky behind the lesson, drawn once for each window size. */
  function stars() {
    const canvas = ui.stars, wide = root.clientWidth, high = root.clientHeight, scale = Math.min(2, devicePixelRatio || 1), pen = canvas.getContext("2d");
    if (!pen || !wide) return;
    canvas.width = wide * scale; canvas.height = high * scale; pen.scale(scale, scale);
    for (let i = 0; i < Math.min(420, wide * high / 3200); i++) {
      const size = .4 + chance(`s${i}`) ** 6 * 1.8, tint = chance(`t${i}`);
      pen.fillStyle = tint < .12 ? "#f7dda4" : tint < .45 ? "#a8dcff" : "#fff"; pen.globalAlpha = .18 + .62 * chance(`a${i}`);
      pen.beginPath(); pen.arc(chance(`x${i}`) * wide, chance(`y${i}`) * high, size, 0, 7); pen.fill();
    }
  }
  new ResizeObserver(() => { if (root.open) stars(); }).observe(root);

  // ── The list ──────────────────────────────────────────────────
  function renderSide() {
    const waiting = due();
    ui.due.hidden = !waiting.length;
    ui.due.textContent = `Review ${plural(waiting.length, "question")}`;
    ui.list.replaceChildren(...teacher.lessons.map(each => {
      const row = make("li"), pick = button("", () => { root.removeAttribute("data-browse"); show(each); }, "pulse-story"), seen = each.steps.filter(s => s.seen).length;
      pick.setAttribute("aria-pressed", String(each === lesson && !review));
      pick.append(make("strong", "", each.title), make("small", "", !each.steps.length ? each.problem ? "Not planned" : "Being planned" : finished(each) ? each.course ? each.course.name : "Finished" : `${seen} of ${plural(each.steps.length, "step")}`));
      row.append(pick); return row;
    }));
    ui.home.hidden = root.dataset.page === "welcome" || narrow() && !trail;
    if (narrow()) ui.home.ariaLabel = above().name; else ui.home.removeAttribute("aria-label");
    const next = nextDue(teacher.lessons);
    ui.none.textContent = !teacher.lessons.length ? "What you learn is kept here, on this device, until you delete it." : !waiting.length && next ? `The next question comes back ${dayWords(next, host.now())}.` : "";
  }

  // ── The library ───────────────────────────────────────────────
  const glyph = name => dressSign(make("span", "start-glyph"), name);
  const progress = course => { const kept = courses[course.id], done = kept?.done.length ?? 0; return !kept ? plural(course.lessons.length, "lesson") : done === course.lessons.length ? "Finished" : `${done} of ${plural(course.lessons.length, "lesson")}`; };
  const meter = course => { const node = make("i", "lessons-meter"); node.style.setProperty("--done", (courses[course.id]?.done.length ?? 0) / course.lessons.length); node.setAttribute("aria-hidden", "true"); return node; };
  /** COURSE-3D-1: the picture of a course. It is read when its page is shown. */
  const thing = course => { const file = course && subjectOf(course.id) ? courseThing(course.id) : ""; if (!file) return null; const node = make("img", "lessons-thing"); node.alt = ""; node.decoding = "async"; node.draggable = false; node.src = `./assets/${file}.webp`; return node; };
  function card(name, line, icon, act, course) {
    const node = button("", act, "start-idea lessons-card"), words = make("span"); words.append(make("strong", "", name), make("small", "", line));
    const own = thing(course); if (own) { node.append(own); node.dataset.thing = ""; } else if (icon) node.append(glyph(icon)); node.append(words); if (course && courses[course.id]) node.append(meter(course)); return node;
  }
  function renderLibrary() {
    const going = Object.entries(courses).map(([id, kept]) => ({ course: courseOf(id), kept })).filter(({ course, kept }) => course && nextIn(course, kept) >= 0).sort((a, b) => b.kept.last.localeCompare(a.kept.last));
    ui.going.hidden = !going.length;
    ui.going.replaceChildren(...going.slice(0, 3).map(({ course, kept }) => card(course.name, `Go on with lesson ${nextIn(course, kept) + 1}`, subjectOf(course.id)?.icon ?? "app-lessons", () => enterCourse(course), course)));
    if (!ui.subjects.children.length) ui.subjects.append(...SUBJECTS.map(subject => card(subject.name, plural(subject.courses.length, "course"), subject.icon, () => goTo({ page: "subject", subject }))));
  }
  /** COURSE-LOOK-1: the top of a subject's or a course's page: its sign, with a ring for how far the owner is, and where it belongs. */
  function lead(name, line, icon, over, course) {
    const node = make("header", "lessons-lead"), sign = make("span", "lessons-sign"), words = make("div"); sign.setAttribute("aria-hidden", "true"); sign.append(thing(course) ?? glyph(icon));
    if (course) { sign.dataset.ring = ""; sign.style.setProperty("--done", (courses[course.id]?.done.length ?? 0) / course.lessons.length); }
    if (over) words.append(over);
    words.append(make("h3", "", name), make("p", "lessons-where", line)); node.append(sign, words); return node;
  }
  function goTo(next) { stopTalk(); say(""); lesson = null; review = null; confirming = false; root.removeAttribute("data-browse"); ui.browse.setAttribute("aria-pressed", "false"); place = next; render(true); ui.body.scrollTop = 0; ui.welcome.scrollTop = 0; if (next.page !== "welcome") ui.body.focus({ preventScroll: true }); }
  const enterCourse = course => goTo({ page: "course", course });
  /** BACK-STEP-1: on a phone the arrow goes one step up: from a lesson to its course, then its subject, then all subjects.
   *  It takes no more presses out than it took in (`trail`), so a lesson asked for in the chat leads straight back to it.
   *  Opened from the menu, every step up is there. */
  let trail = 0, was = "";
  const narrow = () => root.ownerDocument.defaultView.matchMedia(NARROW).matches;
  function above() {
    const course = lesson?.course && !review ? courseOf(lesson.course.id) : null, subject = !lesson && !review && place.page === "course" && place.course ? subjectOf(place.course.id) : null;
    return course ? { name: course.name, go: () => enterCourse(course) } : subject ? { name: subject.name, go: () => goTo({ page: "subject", subject }) } : { name: "All subjects", go: () => goTo({ page: "welcome" }) };
  }
  function subjectPage({ subject }) {
    const page = make("article", "lessons-page lessons-wide"), grid = make("div", "lessons-courses");
    page.append(lead(subject.name, plural(subject.courses.length, "course"), subject.icon));
    grid.append(...subject.courses.map(course => card(course.name, progress(course), subject.icon, () => enterCourse(course), course)));
    page.append(grid, make("p", "pulse-note", "Something else? Write it in the field above, and I plan a course on it.")); return page;
  }
  const lessonAt = (course, i) => teacher.lessons.find(each => each.course?.id === course.id && each.course.at === i);
  function coursePage({ course, brief, problem: trouble }) {
    const page = make("article", "lessons-page lessons-course");
    if (!course) { page.append(make("p", "lessons-where", "A course for you"), make("h3", "", brief), ...(trouble ? [make("p", "lessons-problem", trouble)] : [wait("Planning your course"), ghostLines(document, "page")])); if (trouble) page.append(button("Try again", () => void planCourse(brief), "lessons-gold")); return page; }
    const kept = courses[course.id], subject = subjectOf(course.id), next = nextIn(course, kept), level = kept?.level ?? "new";
    page.append(lead(course.name, progress(course), subject?.icon ?? "app-lessons", subject ? button(subject.name, () => goTo({ page: "subject", subject }), "lessons-up") : make("p", "lessons-where", "A course for you"), course));
    const known = make("div", "lessons-known"), ask = make("p", "", "How much you know already"), pick = make("div", "lessons-levels"); ask.id = "lessons-known"; pick.setAttribute("role", "group"); pick.setAttribute("aria-labelledby", ask.id); known.append(ask, pick);
    pick.append(...LEVELS.map(each => { const node = button(each.name, () => { keepCourse(course).level = each.id; for (const one of teacher.lessons) if (one.course?.id === course.id) one.course.level = each.id; teacher.keep(); render(true); ui.body.querySelector(".lessons-levels [aria-pressed=true]")?.focus({ preventScroll: true }); }); node.setAttribute("aria-pressed", String(each.id === level)); return node; }));
    const row = make("div", "pulse-actions"), checks = checksOf(course);
    row.append(button(next < 0 ? "Go through it again" : kept?.done.length || lessonAt(course, next) ? `Go on with lesson ${next + 1}` : "Start the course", () => enterLesson(course, Math.max(0, next)), "lessons-gold"));
    if (checks.length > 2) row.append(button("Test me on it", () => startReview(checks)));
    if (subject?.view && host.has(subject.view)) row.append(button(`Open ${subject.viewName}`, () => { root.close(); host.elsewhere(subject.view); }));
    if (!course.phrases) page.append(known);
    page.append(row);
    const list = make("ol", "lessons-row");
    course.lessons.forEach((_, i) => {
      const item = make("li"), node = button("", () => enterLesson(course, i)), had = lessonAt(course, i), state = kept?.done.includes(i) ? "done" : i === next ? "next" : "later";
      node.dataset.state = state; node.append(make("b", "", state === "done" ? "" : String(i + 1)), make("span", "", had?.title && had.steps.length ? had.title : nameOf(course, i)), make("small", "", state === "done" ? "Done" : had ? "Begun" : state === "next" ? "Next" : "")); item.append(node); list.append(item);
    });
    page.append(list);
    if (kept) page.append(button(confirming ? "Delete it and its lessons?" : "Remove this course", () => { if (!confirming) { confirming = true; render(true); setTimeout(() => { if (confirming) { confirming = false; render(true); } }, 4000); return; } confirming = false; delete courses[course.id]; for (const each of teacher.lessons.filter(one => one.course?.id === course.id)) teacher.remove(each); teacher.keep(); goTo({ page: "welcome" }); }, "lessons-remove"));
    page.append(make("p", "pulse-note", course.phrases ? "These phrases come with the app. They were written by an AI and not checked by a native speaker." : !subject ? NOTE : "The lessons are written for you by the model on this device when you open them. It can be wrong, so check anything that matters."));
    return page;
  }
  /** The kept progress of a course, begun now if it is new. */
  function keepCourse(course) { return courses[course.id] ??= { level: "new", done: [], last: host.now().toISOString(), ...(!subjectOf(course.id) && { own: course }) }; }
  function enterLesson(course, i) {
    keepCourse(course).last = host.now().toISOString(); place = { page: "course", course };
    const had = lessonAt(course, i); teacher.keep();
    if (had) show(had, finished(had) ? 0 : undefined); else begin({ brief: course.lessons[i], course: inCourse(course, i) });
  }
  const checksOf = course => teacher.lessons.filter(each => each.course?.id === course.id).sort((a, b) => a.course.at - b.course.at).flatMap(each => each.steps.map((step, index) => ({ lesson: each, step, index }))).filter(({ step }) => step.check && step.seen);
  /** A course the library does not have: she names its lessons first. */
  async function planCourse(brief) {
    const mine = { page: "course", brief: brief.replace(/^to (?=\S)/, "").replace(/^./, c => c.toUpperCase()) }; goTo(mine);
    try {
      const got = await teacher.outline(brief, "new"), course = { id: `own-${host.model.id()}`.slice(0, 60), brief, lang: "", code: "", tongue: "", ...kindFor(brief), ...got };
      for (const old of Object.entries(courses).filter(([, kept]) => kept.own).sort((a, b) => a[1].last.localeCompare(b[1].last)).slice(0, Math.max(0, own().length - COURSE_LIMITS.own + 1))) delete courses[old[0]];
      keepCourse(course); teacher.keep(); mine.course = course;
    } catch (error) { mine.problem = plainTrouble(error); }
    if (place === mine) render(true);
  }

  // ── The constellation ─────────────────────────────────────────
  function renderSky() {
    const steps = lesson?.steps ?? [], points = figure(lesson?.id ?? "", steps.length), ns = "http://www.w3.org/2000/svg", lines = document.createElementNS(ns, "svg");
    lines.setAttribute("aria-hidden", "true"); ui.sky.style.setProperty("--steps", steps.length); root.toggleAttribute("data-many", steps.length > 5);
    points.slice(1).forEach((to, i) => {
      const line = document.createElementNS(ns, "line"), from = points[i];
      for (const [name, value] of [["x1", from.x], ["y1", from.y], ["x2", to.x], ["y2", to.y]]) line.setAttribute(name, `${value}%`);
      line.toggleAttribute("data-lit", steps[i].seen && steps[i + 1].seen); lines.append(line);
    });
    ui.sky.replaceChildren(lines, ...steps.map((each, i) => {
      const star = button("", () => go(i), "lessons-star");
      star.style.left = `${points[i].x}%`; star.style.top = `${points[i].y}%`;
      star.dataset.state = each.last === "right" ? "gold" : each.seen ? "seen" : each.text.length ? "ready" : each.state;
      star.dataset.at = i;
      if (i === at && !review) star.setAttribute("aria-current", "step");
      const words = { gold: "answered right", seen: each.last === "wrong" ? "to go over again" : "done", ready: "ready", writing: "being written", failed: "not written" }[star.dataset.state] ?? "not written yet";
      star.setAttribute("aria-label", `Step ${i + 1}, ${each.heading}, ${words}`);
      star.append(make("i"), make("span", "", each.heading)); return star;
    }));
  }

  // ── Questions ─────────────────────────────────────────────────
  function questionCard(owner, target, { fresh = true, after }) {
    const { check } = target, box = make("section", "lessons-question"), done = target.picked !== undefined || !fresh && !practice.has(target);
    box.setAttribute("aria-label", "Question");
    const set = (tag, text) => owner.course ? inline(tag, "", text) : make(tag, "", text);
    box.append(set("h4", check.question));
    let order = orders.get(target); if (!order) orders.set(target, order = shuffled(3));
    const list = make("div", "lessons-options");
    for (const [i, option] of order.entries()) {
      const pick = button("", () => choose(owner, target, option)), right = option === check.answer;
      pick.append(make("b", "", "ABC"[i]), set("span", check.options[option])); pick.disabled = done;
      if (done && right) { pick.dataset.mark = "right"; pick.append(make("small", "", "Right answer")); }
      else if (done && target.picked === option) { pick.dataset.mark = "wrong"; pick.append(make("small", "", "Your answer")); }
      list.append(pick);
    }
    box.append(list);
    if (done) {
      const right = target.picked === undefined ? target.last === "right" : target.picked === check.answer, back = target.due && dayWords(new Date(target.due), host.now()), verdict = make("div", "lessons-verdict");
      verdict.dataset.mark = right ? "right" : "wrong"; verdict.setAttribute("role", "status");
      verdict.append(make("strong", "", right ? "That is right." : "Not this time."));
      if (check.why) verdict.append(set("p", check.why));
      if (back) verdict.append(make("p", "pulse-note", `This question comes back ${back}.`));
      const row = make("div", "pulse-actions");
      if (!right && !review) row.append(button("Try again", () => { delete target.picked; practice.add(target); orders.delete(target); render(true); }));
      row.append(...after()); if (row.children.length) verdict.append(row);
      box.append(verdict);
    }
    return box;
  }
  function choose(owner, target, option) {
    if (target.picked !== undefined) return;
    target.picked = option;
    // Another go at a question already counted is only practice.
    if (!practice.has(target)) { mark(target, option === target.check.answer, host.now()); teacher.keep(); }
    host.changed(); render(true);
    ui.body.querySelector(".lessons-verdict")?.scrollIntoView({ block: "nearest", behavior: host.motion() ? "smooth" : "auto" });
    ui.body.querySelector(".lessons-verdict .lessons-gold")?.focus({ preventScroll: true });
  }

  // ── A step ────────────────────────────────────────────────────
  // One line of a course: words with formulas in them, or a formula standing alone.
  const inline = (tag, className, text) => { const node = make(tag, className), [block] = parseMarkdown(text, { rich: true }); if (block?.type === "para") node.append(...renderBlocks(document, [block]).firstChild.childNodes); else if (block) node.replaceChildren(make("span", "", text)), text.startsWith("$$") && node.replaceChildren(...renderBlocks(document, parseMarkdown(text, { rich: true })).childNodes); else node.textContent = text; return node; };
  /** Words in a course may hold formulas, code and phrases. Elsewhere they are plain. */
  const said = text => {
    const phrase = lesson?.course?.kind === "tongue" && phraseOf(text);
    if (phrase) return phraseRow(phrase);
    if (!lesson?.course) return paragraph(text);
    if (text.startsWith("```")) { const box = make("div", "lessons-code"); box.append(renderMarkdown(document, text, { onCopy: host.copy, onRun: host.run && ((code, lang) => { const go = host.run(code, lang); return go && (() => { root.close(); go(); }); }) })); return box; }
    const example = /^\**example\**\s*:\**\s*/i.exec(text), node = inline("p", example ? "lessons-example" : "", example ? text.slice(example[0].length) : text);
    if (example) node.prepend(make("b", "", "Example:"), " "); return node;
  };
  const canSay = () => !!lesson?.course?.lang && !!voices?.speaks?.includes(lesson.course.lang);
  function phraseRow({ words, sound, means }) {
    const row = make("div", "lessons-phrase"), text = make("p"), strong = make("strong", "", words); strong.lang = lesson.course.lang; strong.translate = false;
    text.append(strong, make("em", "", sound), make("span", "", means));
    if (canSay()) { const play = button("", () => { stopTalk(); void host.sayIn([words], lesson.course.lang).catch(() => say("Her voice stopped working, so read the words instead.", "error")); }, "lessons-hear"); play.setAttribute("aria-label", `Hear “${words}”`); play.append(glyph("app-voice")); row.append(play); }
    row.append(text); return row;
  }
  const paragraph = text => {
    const example = /^example\s*:\s*/i.exec(text);
    if (!example) return make("p", "", text);
    const node = make("p", "lessons-example"); node.append(make("b", "", "Example:"), document.createTextNode(` ${text.slice(example[0].length)}`)); return node;
  };
  const wait = text => { const node = make("p", "lessons-wait"); node.append(make("i"), make("span", "", text)); return node; };
  const problem = act => { const box = make("div", "lessons-problem"); box.append(make("p", "", lesson.problem), button("Try again", act)); return box; };
  function stepPage() {
    const page = make("article", "lessons-page"), now = step(), last = at === lesson.steps.length - 1;
    // BOARD-3D-1: the step is written on the board. What Athena adds stands under it, on her own plate.
    const board = make("section", "lessons-board"); page.append(board);
    board.append(make("p", "lessons-where", lesson.course ? `Lesson ${lesson.course.at + 1}, step ${at + 1} of ${lesson.steps.length}` : `Step ${at + 1} of ${lesson.steps.length}`), make("h3", "", now.heading));
    if (now.state === "failed") { const box = make("div", "lessons-problem"); box.append(make("p", "", "I could not write this step."), button("Write it again", () => teacher.retry(lesson, now))); board.append(box); return page; }
    if (!now.text.length) { board.append(lesson.problem ? problem(() => teacher.resume(lesson)) : wait(lesson.reason || (now.state === "writing" ? "Writing this step" : "This step is next in line"))); return page; }
    const words = make("div", "lessons-words"); words.append(...now.text.map(said)); board.append(words);
    if (lesson.course?.kind === "tongue" && voices && !canSay()) {
      const spoken = ["es", "fr", "it", "pt"].includes(lesson.course.lang), note = make("p", "pulse-note", spoken ? "I can say these aloud once my voices for other languages are on this device." : "I can write this language but not say it aloud yet, so go by the spelling."); page.append(note);
      if (spoken) { const get = make("div", "pulse-actions"); get.append(button("Open Downloads", () => { root.close(); host.downloads(); })); page.append(get); }
    }
    for (const extra of extras.get(now) ?? []) {
      const box = make("section", "lessons-extra"); box.append(make("h4", "", extra.title));
      if (extra.text) box.append(...extra.text.map(said)); else if (extra.problem) box.append(make("p", "", extra.problem)); else box.append(wait("Thinking about it"));
      page.append(box);
    }
    const asking = (extras.get(now) ?? []).some(e => !e.text && !e.problem), phrases = lesson.course?.kind === "tongue" ? now.text.map(phraseOf).filter(Boolean).map(each => each.words) : [], tools = make("div", "pulse-actions"), again = button("Explain it another way", () => void more(now, "Another way to see it", () => teacher.again(lesson, lesson.steps.indexOf(now))));
    again.disabled = asking; if (phrases.length && canSay()) tools.append(button("Hear them all", () => { stopTalk(); void host.sayIn(phrases, lesson.course.lang).catch(() => say("Her voice stopped working, so read the words instead.", "error")); }));
    if (!phrases.length) tools.append(button(talking ? "Stop reading" : "Read it to me", () => void read(now.text.filter(text => !text.startsWith("```")).join("\n\n")))); tools.append(again); page.append(tools);
    const form = make("form", "lessons-ask"), field = make("input"), send = make("button", "", "Ask"); send.type = "submit"; send.disabled = asking;
    field.maxLength = 300; field.placeholder = "Ask me about this step"; field.setAttribute("aria-label", "Ask about this step"); field.autocomplete = "off"; field.enterKeyHint = "send"; field.dataset.keep = "ask"; field.dataset.step = `${lesson.id}/${at}`;
    form.append(field, send); page.append(form);
    form.addEventListener("submit", e => {
      e.preventDefault(); const question = field.value.trim(); if (!question || send.disabled) return;
      if (host.screen(question)) { say("Aegis stopped that question. Ask it another way.", "aegis"); return; }
      field.value = ""; say(""); void more(now, question, () => teacher.answer(lesson, lesson.steps.indexOf(now), question));
    });
    const next = () => [button(last ? "Finish the lesson" : "Next step", () => advance(), "lessons-gold")];
    if (now.check) page.append(questionCard(lesson, now, { fresh: !now.due, after: next }));
    else if (now.state === "asking") page.append(lesson.problem ? problem(() => teacher.resume(lesson)) : wait(lesson.reason || "Writing a question for you"));
    // Honest when no question passed her own second reading.
    if (now.state === "done" && !now.check) page.append(make("p", "pulse-note", "I could not write a question for this step that I was sure of, so there is none."));
    if (!now.check) { const row = make("div", "pulse-actions"); row.append(...next()); page.append(row); }
    page.append(make("p", "pulse-note", lesson.course?.phrases ? "These phrases come with the app. They were written by an AI and not checked by a native speaker." : lesson.source ? `Written by the model on this device from ${lesson.source}. Check it against the original.` : NOTE));
    return page;
  }
  async function more(target, title, act) {
    const extra = { title }, list = extras.get(target) ?? []; extras.set(target, [...list, extra].slice(-4)); render(true);
    try { extra.text = await act(); } catch (error) { extra.problem = plainTrouble(error); }
    render(true); ui.body.querySelector(".lessons-extra:last-of-type")?.scrollIntoView({ block: "nearest", behavior: host.motion() ? "smooth" : "auto" });
  }
  function advance() {
    const now = step(); stopTalk();
    if (!now.seen) { now.seen = true; teacher.keep(); host.changed(); }
    const next = lesson.steps.findIndex((s, i) => i > at && !s.seen), any = next < 0 ? lesson.steps.findIndex(s => !s.seen) : next;
    if (any < 0) { if (lesson.course) { const kept = keepCourse(courseOf(lesson.course.id)); if (!kept.done.includes(lesson.course.at)) kept.done.push(lesson.course.at); teacher.keep(); } at = -1; render(true); ui.body.scrollTop = 0; return; }
    go(any);
  }
  function donePage() {
    const page = make("article", "lessons-page lessons-done"), diploma = make("i", "lessons-diploma"), asked = lesson.steps.filter(s => s.check && s.due), right = asked.filter(s => s.last === "right").length, next = nextDue([lesson]);
    diploma.setAttribute("aria-hidden", "true"); page.append(diploma, make("h3", "", `You finished ${titled(lesson)}`));
    if (asked.length) page.append(make("p", "", `${right} of ${plural(asked.length, "question")} right.${next ? ` I will ask you again ${dayWords(next, host.now())}, so it stays with you.` : ""}`));
    const course = lesson.course && courseOf(lesson.course.id);
    if (course) {
      const next = nextIn(course, courses[course.id]), row = make("div", "pulse-actions");
      if (next < 0) page.append(make("p", "", `That was the last lesson. You have finished ${course.name}.`));
      row.append(next < 0 ? button("Test me on it", () => startReview(checksOf(course)), "lessons-gold") : button(`Go on with lesson ${next + 1}`, () => enterLesson(course, next), "lessons-gold"), button("Back to the course", () => enterCourse(course))); page.append(row); return page;
    }
    const row = make("div", "pulse-actions"); row.append(button("Teach me the next thing", () => { void begin({ brief: `what comes after "${lesson.title}"`.slice(0, LIMITS.brief) }); }, "lessons-gold"), button("Go through it again", () => go(0))); page.append(row);
    return page;
  }

  // ── Review ────────────────────────────────────────────────────
  function startReview(items = due()) {
    stopTalk();
    if (!items.length) return 0;
    for (const { step } of items) { delete step.picked; practice.delete(step); orders.delete(step); }
    review = { items, at: 0, right: 0 }; confirming = false; render(true); ui.body.scrollTop = 0; return items.length;
  }
  function reviewPage() {
    const page = make("article", "lessons-page"), item = review.items[review.at];
    if (!item) {
      const next = nextDue(teacher.lessons); page.classList.add("lessons-done");
      page.append(make("h3", "", "That is all for now"), make("p", "", `You got ${review.right} of ${review.items.length} right.${next ? ` The next question comes back ${dayWords(next, host.now())}.` : ""}`));
      const row = make("div", "pulse-actions"); row.append(button("Back to my lessons", () => { review = null; show(findLesson(teacher.lessons)); }, "lessons-gold")); page.append(row); return page;
    }
    page.append(make("p", "lessons-where", `Review, ${review.at + 1} of ${review.items.length}`), make("h3", "", titled(item.lesson)));
    page.append(questionCard(item.lesson, item.step, { after: () => [
      button("Show me the step", () => { review = null; delete item.step.picked; show(item.lesson, item.index); }),
      button(review.at === review.items.length - 1 ? "Finish" : "Next question", () => { if (item.step.picked === item.step.check.answer) review.right++; delete item.step.picked; review.at++; render(true); ui.body.scrollTop = 0; }, "lessons-gold")] }));
    return page;
  }

  // ── Drawing ───────────────────────────────────────────────────
  function render(force = false) {
    if (!root.open) return;
    if (lesson && !teacher.lessons.includes(lesson)) { lesson = null; at = 0; }
    if (review) review.items = review.items.filter((item, i) => i < review.at || teacher.lessons.includes(item.lesson));
    const page = review ? "review" : lesson ? "lesson" : place.page; root.dataset.page = page; root.dataset.any = String(teacher.lessons.length > 0); root.toggleAttribute("data-finished", page === "lesson" && at < 0 && lesson.steps.length > 0);
    const where = [page, place.course?.id, place.subject?.id, lesson?.id].join(); if (where !== was) { was = where; trail = Math.max(0, trail + 1); }
    // Redraw the page only when it changed: the owner may be typing in it.
    renderSide();
    const stamp = JSON.stringify([page, place.course?.id, place.subject?.id, page === "lesson" ? "" : teacher.lessons.map(each => [each.course?.id, each.steps.length > 0]), voices?.speaks, lesson?.id, at, lesson?.title, lesson?.problem, lesson?.reason, lesson?.steps.map(s => [s.state, s.seen, s.last]), talking, confirming]);
    if (!force && stamp === drawn) return;
    drawn = stamp;
    if (unsaved) { unsaved = false; say("This device would not keep your lessons. They last until the app closes.", "error"); }
    ui.welcome.hidden = page !== "welcome"; seatForm(ui.form, bar, page === "welcome" ? ui.welcome : null); ui.body.hidden = page === "welcome"; ui.sky.hidden = page !== "lesson" || !lesson.steps.length; ui.head.hidden = page !== "lesson";
    if (page === "welcome") { renderLibrary(); return; }
    if (page === "lesson") {
      ui.title.textContent = titled(lesson);
      ui.tools.replaceChildren(...(lesson.course ? [button(lesson.course.name, () => enterCourse(courseOf(lesson.course.id)))] : []));
      renderSky();
    }
    const field = ui.body.querySelector("[data-keep=ask]"), typed = field && { step: field.dataset.step, words: field.value, on: field === document.activeElement, from: field.selectionStart }, top = ui.body.scrollTop;
    let shown;
    if (page === "review") shown = reviewPage();
    else if (page === "subject") shown = subjectPage(place);
    else if (page === "course") shown = coursePage(place);
    else if (!lesson.steps.length) { shown = make("article", "lessons-page"); shown.append(...(lesson.problem ? [problem(() => teacher.resume(lesson))] : [wait(lesson.reason || (lesson.source ? `Reading ${lesson.source} and planning your lesson` : "Planning your lesson")), ghostLines(document, "page")])); }
    else shown = at < 0 ? donePage() : stepPage();
    const removing = document.activeElement?.matches(".lessons-body .lessons-remove");
    if (page === "lesson") shown.append(removeLesson());
    ui.body.replaceChildren(shown); ui.body.scrollTop = top;
    if (removing) ui.body.querySelector(".lessons-remove")?.focus({ preventScroll: true });
    const again = ui.body.querySelector("[data-keep=ask]");
    if (again && typed?.step === again.dataset.step) { again.value = typed.words; if (typed.on) { again.focus({ preventScroll: true }); again.setSelectionRange(typed.from, typed.from); } }
  }
  /** Last on the page, as in a course: it is seldom wanted, and above the words it took a row from them on a phone. */
  function removeLesson() {
    return button(confirming ? "Delete for good?" : "Delete this lesson", () => {
      if (confirming) { stopTalk(); confirming = false; const gone = lesson; lesson = null; teacher.remove(gone); render(true); return; }
      confirming = true; render(true); setTimeout(() => { if (confirming) { confirming = false; render(true); } }, 4000);
    }, "lessons-remove");
  }
  function go(i) {
    stopTalk(); const now = lesson.steps[i];
    if (now !== step()) { delete now.picked; practice.delete(now); }
    at = i; confirming = false; render(true); ui.body.scrollTop = 0; ui.body.focus({ preventScroll: true });
  }
  function show(each, index) {
    review = null; stopTalk(); say(""); confirming = false; lesson = each ?? null; at = lesson ? index ?? resumeAt(lesson) : 0;
    if (lesson) { delete step()?.picked; if (!lesson.problem) teacher.resume(lesson); }
    render(true); ui.body.scrollTop = 0;
    if (lesson?.course?.kind === "tongue" && !voices) void Promise.resolve(host.languages?.()).then(can => { voices = can ?? null; render(true); }, () => {});
  }
  function begin(request) { const made = teacher.begin(request); show(made); return made; }

  /** A course or a subject by its name. Returns the words for the chat, or "" when the library has neither. */
  function openNamed(brief) {
    const course = matchCourse(brief, own()), subject = course ? null : matchSubject(brief);
    if (subject) { goTo({ page: "subject", subject }); return `${subject.name} has ${plural(subject.courses.length, "course")}. Pick the one you want to begin with.`; }
    if (!course) return "";
    const next = Math.max(0, nextIn(course, courses[course.id]));
    enterLesson(course, next); return `We are at lesson ${next + 1} of ${course.lessons.length} in the course “${course.name}”.${course.phrases ? "" : " On the course page you can say how much you know already."}`;
  }
  /** Open the view. Returns the true words for the chat. */
  function open(request = null) {
    if (!root.open) root.showModal();
    const now = host.now(), count = due().length;
    if (request?.action === "subjects") { goTo({ page: "welcome" }); return `Here are ${SUBJECTS.length} subjects, from mathematics to everyday skills. If yours is not there, tell me its name and I will plan a course on it.`; }
    if (request?.action === "course") { const words = openNamed(request.brief); if (words) return words; void planCourse(request.brief); return "I'm planning a course on that. Its lessons appear in a moment, and you can start with the first one."; }
    if (request?.action === "teach" && !request.count && !request.pointing) { const words = openNamed(request.brief); if (words) return words; }
    if (request?.action === "teach") { const made = begin(request); return made.source ? `I'm making a lesson from ${made.source}. It opens step by step, with a question after each one.` : "I'm making your lesson now. It opens step by step, with a question after each one, and I will remember how you did."; }
    if (request?.action === "review") {
      if (startReview()) return `${plural(count, "question")} from your lessons ${count === 1 ? "is" : "are"} ready to go over.`;
      const next = nextDue(teacher.lessons); show(lesson ?? findLesson(teacher.lessons));
      return next ? `Nothing to review today. The next question comes back ${dayWords(next, now)}.` : "There is nothing to review yet. Ask me to teach you something first.";
    }
    if (request?.action === "resume") {
      const found = findLesson(teacher.lessons, request.about);
      if (!found) { show(null); return request.about ? `I have no lesson on ${request.about} yet. Say “teach me about ${request.about}” and I will make one.` : "You have no lessons yet. Say “teach me about” and a subject."; }
      show(found); return finished(found) ? `You finished “${titled(found)}”. It is open so you can go through it again.` : `We are at step ${at + 1} of “${titled(found)}”.`;
    }
    if (!lesson && !review) render(true); else { if (lesson && !review && !lesson.problem) teacher.resume(lesson); render(true); }
    if (!teacher.lessons.length) ui.field.focus();
    return teacher.lessons.length ? `You have ${plural(teacher.lessons.length, "lesson")} with me${count ? `, and ${plural(count, "question")} to review` : ""}.` : "You have no lessons yet. Tell me there what you would like to learn.";
  }

  ui.form.addEventListener("submit", e => {
    e.preventDefault(); const words = ui.field.value.trim(); if (!words) return;
    if (host.screen(words)) { say("Aegis stopped that request. Say it another way.", "aegis"); return; }
    ui.field.value = ""; ui.field.blur(); const asked = parseLessonRequest(words);
    if (asked && !/^(?:teach|course|subjects)$/.test(asked.action)) { say(open(asked)); return; }
    if (asked) { open(asked); return; }
    if (!openNamed(words)) begin({ brief: words.slice(0, LIMITS.brief) });
  });
  ui.due.addEventListener("click", () => { root.removeAttribute("data-browse"); startReview(); });
  ui.home.addEventListener("click", () => narrow() ? (trail -= 2, above().go()) : goTo({ page: "welcome" }));
  ui.browse.addEventListener("click", () => { const on = root.toggleAttribute("data-browse"); ui.browse.setAttribute("aria-pressed", String(on)); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { stopTalk(); if (review && !review.items[review.at]) review = null; });
  /** VIEW-NEXT-1: "I don't understand", "next", "read it to me", said in the chat. @returns her words, or "" when no step is open */
  function asked(what) {
    const now = lesson && !review && at >= 0 ? step() : null; if (!now) return lesson && !review && !lesson.steps.length && !lesson.problem ? "This step is still being written. Ask me again in a moment." : ""; if (!root.open) { root.showModal(); render(true); }
    if (what === "next") { advance(); return at < 0 ? `You finished “${titled(lesson)}”. It is open so you can go through it again.` : `We are at step ${at + 1} of “${titled(lesson)}”.`; }
    if (!now.text.length) return "This step is still being written. Ask me again in a moment.";
    if (what === "read") { if (!talking) void read(now.text.filter(text => !text.startsWith("```")).join("\n\n")); return "I'm reading it to you."; }
    if (!(extras.get(now) ?? []).some(each => !each.text && !each.problem)) void more(now, "Another way to see it", () => teacher.again(lesson, lesson.steps.indexOf(now))); return "I'm explaining it another way. You find it on the lesson's page, under the step.";
  }
  // ── Told by voice or in the chat (LEARN-REAL-1) ─────────────────
  const openLesson = () => root.open && lesson && !review ? lesson : null, courseHere = () => lesson?.course && !review ? courseOf(lesson.course.id) : !lesson && !review && place.page === "course" ? place.course ?? null : null, line = text => text.replace(/^[*_]+|[*_]+$/g, "");
  /** The question on the page: of the step, or of the review. */
  function target() { const item = review ? review.items[review.at] : null; return item ? { owner: item.lesson, step: item.step } : openLesson() && at >= 0 && step()?.check && step().text.length ? { owner: lesson, step: step() } : null; }
  const optionsOf = each => { let order = orders.get(each); if (!order) orders.set(each, order = shuffled(3)); return order; };
  const answered = each => each.picked !== undefined || !review && !!each.due && !practice.has(each);
  function stands() {
    const asks = target(), course = courseHere(), page = !root.open ? "" : review ? review.items[review.at] ? "review" : "reviewed" : lesson ? at < 0 ? "done" : step()?.text.length ? "step" : "writing" : place.page, lists = page === "course" && course ? course.lessons.map((name, i) => ({ name, i })) : page === "subject" ? place.subject.courses.map(each => ({ name: each.name, course: each.id })) : [];
    return { page, tongue: course?.phrases ? course.tongue : "", course: course?.name, lesson: lesson?.title, check: asks && { options: optionsOf(asks.step).map(option => asks.step.check.options[option]), done: answered(asks.step) }, names: [...lists, ...(lesson?.course && course && page !== "course" ? course.lessons.map((name, i) => ({ name, i })) : []), ...(page === "welcome" || page === "subject" ? [...SUBJECTS.map(each => ({ name: each.name, subject: each.id })), ...SUBJECTS.flatMap(each => each.courses.map(one => ({ name: one.name, course: one.id })))] : [])] };
  }
  /* asked in English only */
  const asksNow = asks => `${line(asks.step.check.question)} ${optionsOf(asks.step).map((option, i) => `${"ABC"[i]}: ${line(asks.step.check.options[option])}`).join(". ")}.`.replace(/\.\.$/, ".");
  const verdictOf = ({ step: { check, picked, last } }) => { const right = picked === undefined ? last === "right" : picked === check.answer; return `${right ? "That is right." : `Not this time. The answer is “${line(check.options[check.answer]).replace(/\.$/, "")}”.`}${check.why ? ` ${line(check.why)}` : ""}`; };
  const stepNow = () => !lesson ? "" : at < 0 ? `You finished “${titled(lesson)}”.` : !step()?.text.length ? `“${titled(lesson)}” is being written. It appears step by step.` : `Step ${at + 1} of ${lesson.steps.length}: ${step().heading}.`;
  const courseNow = (course, kept = courses[course.id]) => { const next = nextIn(course, kept), done = kept?.done.length ?? 0; return next < 0 ? `You finished all ${course.lessons.length} lessons of “${course.name}”.` : `“${course.name}” has ${course.lessons.length} lessons${done ? `, and you have done ${done}` : ""}. Next is lesson ${next + 1}, ${nameOf(course, next)}.`; };
  const enter = (course, i) => { enterLesson(course, i); return `Lesson ${i + 1} of “${course.name}”: ${nameOf(course, i)}. ${lesson.steps.length ? stepNow() : "It is being written, step by step."}`.trim(); };
  /** @returns her words, {say, offer} when she asks something back, or "" when it does not fit the page */
  function does({ do: what, at: n = 0, name = "", by = 0, question = "", hit = null, step: ofStep = false, again = false, all = false, sure = false }) {
    if (!root.open) { root.showModal(); render(true); } if (review && /^(?:pick|restart|remove|up|known|open)$/.test(what)) review = null; const asks = target(), course = courseHere(), page = stands().page;
    if (what === "choose") { if (!asks || answered(asks.step)) return ""; choose(asks.owner, asks.step, optionsOf(asks.step)[n]); return `${verdictOf(asks)}${asks.step.picked === asks.step.check.answer ? " Say “next” to go on." : " Say “try again”, or “next”."}`; }
    if (what === "reveal") { if (!asks) return ""; const { check } = asks.step; choose(asks.owner, asks.step, [0, 1, 2].find(option => option !== check.answer)); return `The answer is “${line(check.options[check.answer]).replace(/\.$/, "")}”.${check.why ? ` ${line(check.why)}` : ""} I ask it again another day.`; }
    if (what === "question") return asks ? asksNow(asks) : ""; if (what === "verdict" || what === "why") return asks ? what === "why" && !asks.step.check.why ? "I have no more to say about that one. Ask me about the step." : verdictOf(asks) : "";
    if (what === "retry") { if (!asks || review) return ""; const meant = n < 0 ? -1 : optionsOf(asks.step)[n]; delete asks.step.picked; practice.add(asks.step); orders.delete(asks.step); if (meant >= 0) { choose(asks.owner, asks.step, meant); return `${verdictOf(asks)}${meant === asks.step.check.answer ? " Say “next” to go on." : ""}`; } render(true); return asksNow(asks); }
    if (what === "where") { const wanted = name ? matchCourse(name, own()) : course; if (name && !wanted) return ""; return review ? `Question ${Math.min(review.at + 1, review.items.length)} of ${review.items.length} in the review.` 
      : all && course ? `There are ${course.lessons.length} lessons, and ${courses[course.id]?.done.length ? `you have done ${courses[course.id].done.length}` : "you are at the beginning"}.` : !name && lesson && !lesson.course && !lesson.steps.length ? stepNow() : !name && lesson ? `${lesson.course ? `Lesson ${lesson.course.at + 1} of ${lesson.course.of} in “${lesson.course.name}”. ` : `“${lesson.title}”. `}${stepNow()}` : wanted ? courses[wanted.id] || !name ? courseNow(wanted) : `You haven't begun “${wanted.name}” yet. It has ${wanted.lessons.length} lessons.` : ""; }
    if (what === "progress") {
      const going = Object.entries(courses).map(([id, kept]) => ({ course: courseOf(id), kept })).filter(each => each.course).sort((a, b) => b.kept.last.localeCompare(a.kept.last)), single = teacher.lessons.filter(each => !each.course && each.steps.length), over = single.filter(finished).length;
      goTo({ page: "welcome" }); return !going.length && !single.length ? "Nothing yet. Pick a subject, or tell me what you want to learn." : `${going.slice(0, 5).map(({ course, kept }) => `${course.name}: ${kept.done.length} of ${course.lessons.length} lessons.`).join(" ")}${single.length ? `${going.length ? " " : ""}${plural(single.length, "single lesson")}, ${over} finished.` : ""}`;
    }
    if (what === "stop") { if (talking) { stopTalk(); render(true); return "I stopped reading."; } root.close(); return "All right. Your place is kept. Say “continue my lesson” to go on."; }
    if (what === "up") { if (course && lesson && !all) { enterCourse(course); return courseNow(course); } goTo({ page: "welcome" }); return `Here are ${SUBJECTS.length} subjects. Press one, or say its name.`; }
    if (what === "open") { if (hit.subject) { const subject = SUBJECTS.find(each => each.id === hit.subject); goTo({ page: "subject", subject }); return `${subject.name}: ${subject.courses.map(each => each.name).join(", ")}. Which one?`; } if (hit.course) { const found = courseOf(hit.course); enterCourse(found); return `${courseNow(found)} Shall we?`; } return course ? enter(course, hit.i) : ""; }
    if (what === "pick") {
      if (page === "welcome") { const subject = SUBJECTS.at(n < 0 ? -1 : n - 1); return subject ? does({ do: "open", hit: { subject: subject.id } }) : ""; } if (page === "subject") { const found = place.subject.courses.at(n < 0 ? -1 : n - 1); return found ? does({ do: "open", hit: { course: found.id } }) : `There are ${plural(place.subject.courses.length, "course")} here.`; }
      if (lesson && (ofStep || !course)) { const to = n < 0 ? lesson.steps.length - 1 : n - 1; if (!lesson.steps[to]) return `This lesson has ${plural(lesson.steps.length, "step")}.`; go(to); return stepNow(); }
      if (!course) return ""; const to = n < 0 ? course.lessons.length - 1 : n - 1; return course.lessons[to] ? enter(course, to) : `This course has ${course.lessons.length} lessons.`;
    }
    if (what === "known") { const i = lesson?.course && course ? lesson.course.at : course ? Math.max(0, nextIn(course, courses[course.id])) : -1; if (i < 0) return lesson ? does({ do: "skip" }) : ""; if (!sure) return { say: `Shall I mark lesson ${i + 1}, ${nameOf(course, i)}, as done and go on to the next?`, offer: { on: "lessons", do: "known", sure: true } }; const kept = keepCourse(course); if (!kept.done.includes(i)) kept.done.push(i); teacher.keep(); host.changed(); enterCourse(course); return `Done. ${courseNow(course)}`; }
    if (what === "level") {
      if (!course) return lesson && page === "step" ? by < 0 ? asked("again") : does({ do: "ask", question: "Go deeper: explain this for somebody who knows the basics already." }) : ""; if (course.phrases) return "The phrases are the same for everybody. Say a lesson by its number to go further on.";
      const kept = keepCourse(course), now = LEVELS.findIndex(level => level.id === kept.level), to = LEVELS[now + by]; if (!to) return by > 0 ? "This is the deepest I go." : page === "step" ? asked("again") : "I already write for a beginner here."; kept.level = to.id; for (const one of teacher.lessons) if (one.course?.id === course.id) one.course.level = to.id; teacher.keep(); render(true); return `${{ new: "From now on I write for a beginner.", some: "From now on I write for somebody who knows the basics.", deep: "From now on I go deep, like a university course." }[to.id]} What is written already stays as it is.`;
    }
    if (what === "restart") { if (name) { const found = matchCourse(name, own()); return found ? enter(found, 0) : ""; } if (lesson) { go(0); return stepNow(); } return course ? enter(course, 0) : ""; }
    if (what === "quiz") { if (asks && !answered(asks.step)) return asksNow(asks); const some = course ? checksOf(course) : lesson ? lesson.steps.map((each, index) => ({ lesson, step: each, index })).filter(({ step: each }) => each.check && each.seen) : due(); if (!some.length) return course?.phrases ? "These phrases have no questions. Say “quiz me on my flash cards”, and learn them as cards." : "There are no questions yet. They come with the steps, one after each."; startReview(some); return asksNow(target()); }
    if (what === "remove") { const gone = course; if (!gone && !lesson) return "Which course? Open it first, and then say “delete this course”."; if (!gone || !courses[gone.id]) return lesson && !course ? "A single lesson is removed with the button under it." : "You haven't begun this course, so nothing of it is kept."; if (!sure) return { say: `Shall I remove “${gone.name}” and the lessons I wrote for it? They can't be brought back.`, offer: { on: "lessons", do: "remove", sure: true } }; delete courses[gone.id]; for (const each of teacher.lessons.filter(one => one.course?.id === gone.id)) teacher.remove(each); teacher.keep(); host.changed(); goTo({ page: "welcome" }); return `“${gone.name}” is removed.`; }
    if (what === "back") { if (review) return "In a review the questions only go forward."; if (lesson && at > 0) { go(at - 1); return stepNow(); } if (lesson?.course && course && lesson.course.at > 0) return enter(course, lesson.course.at - 1); if (course) { enterCourse(course); return courseNow(course); } return "This is the first step."; }
    if (what === "next" || what === "skip") {
      if (review) { const item = review.items[review.at]; if (!item) { review = null; show(findLesson(teacher.lessons)); return stepNow(); } if (item.step.picked === undefined) return `Your answer first. ${asksNow(asks)}`; ui.body.querySelector(".lessons-verdict .lessons-gold")?.click(); return review.items[review.at] ? asksNow(target()) : `You got ${review.right} of ${review.items.length} right.`; }
      if (lesson) {
        if (at < 0) return course ? nextIn(course, courses[course.id]) < 0 ? courseNow(course) : enter(course, nextIn(course, courses[course.id])) : `You finished “${titled(lesson)}”. Tell me what you want to learn next.`;
        if (!step()?.text.length) return lesson.problem ? "This step could not be written. Press “Try again” on the page." : "This step is still being written. Ask me again in a moment."; if (what === "skip") { if (at === lesson.steps.length - 1) return "This is the last step."; go(at + 1); return stepNow(); } if (again) return stepNow();
        if (asks && !answered(asks.step)) return `One question first. ${asksNow(asks)} Or say “skip this step”.`; advance(); return stepNow() + (at < 0 && course && nextIn(course, courses[course.id]) >= 0 ? " Say “next” for the next lesson." : "");
      }
      if (course) { const next = nextIn(course, courses[course.id]); return enter(course, Math.max(0, next)); } return place.page === "subject" ? `Which course? ${place.subject.courses.map(each => each.name).join(", ")}.` : "Which subject? Press one, or say its name.";
    }
    const now = openLesson() && at >= 0 ? step() : null; if (!now?.text.length) return now ? "This step is still being written. Ask me again in a moment." : "";
    if (what === "read") { const phrases = lesson.course?.kind === "tongue" ? now.text.map(phraseOf).filter(Boolean) : []; if (!phrases.length) return asked("read"); if (canSay()) { stopTalk(); void host.sayIn(phrases.map(each => each.words), lesson.course.lang).catch(() => say("Her voice stopped working, so read the words instead.", "error")); return { say: "Listen.", quiet: true }; } return `${phrases.map(each => `${each.words}: ${each.sound}, ${each.means}`).join(". ")}.`; }
    if (what === "again") return asked("again"); if (what === "ask") { if ((extras.get(now) ?? []).some(each => !each.text && !each.problem)) return "I'm still on your last question. It comes under the step."; void more(now, question.startsWith("Give") ? "Another example" : question.startsWith("Show") ? "Step by step" : question.startsWith("Go") ? "Deeper" : question, () => teacher.answer(lesson, lesson.steps.indexOf(now), question)); return "I'm writing it under the step."; }
    return "";
  }
  /* for every language */
  return Object.freeze({
    get stands() { return stands(); }, does,
    open(request) { const words = open(request); trail = request && request.action !== "open" ? 0 : 9; renderSide(); return words; },
    asked, close: () => { if (root.open) root.close(); },
    forget() { stopTalk(); review = null; lesson = null; at = 0; place = { page: "welcome" }; for (const id of Object.keys(courses)) delete courses[id]; teacher.forget(); if (root.open) render(true); },
    due: () => due().length, get lessons() { return teacher.lessons; }, get isOpen() { return root.open; },
  });
}
