/**
 * TEACHER-1: the words and the memory behind Lessons. Pure: no DOM, no
 * model, no clock of its own (callers pass `now`).
 *
 * "Teach me about black holes" becomes a few small steps, each one idea and
 * one question. A small model can mark its own question wrongly, so every
 * question is answered a second time without the key (`checkPrompt`), and one
 * where the two disagree is never shown. What the owner answers decides when
 * that question comes back (`mark`).
 */
import { RegExp } from "./kept-pattern.mjs";
import { parseQuiz } from "./body-source.mjs";
import { deviceStorage } from "./device-storage.mjs";
import { admitCourses, levelOf, placeInCourse, stepShape } from "./lesson-courses.mjs";
import { plain } from "./studio-source.mjs";

export const LESSONS_KEY = "athena.lessons.v1";
export const LIMITS = Object.freeze({ lessons: 120, steps: 9, brief: 300, title: 80, heading: 80, covers: 200, text: 2400, question: 300, option: 160, why: 400 });
export const DEFAULT_STEPS = 5;
/** Days until a question comes back, by how many times in a row it was right. */
export const GAPS = Object.freeze([1, 1, 3, 7, 16, 35, 90]);

const squeeze = text => String(text ?? "").replace(/\s+/g, " ").trim();
const clip = (text, limit) => { const words = plain(text); return words.length <= limit ? words : `${words.slice(0, limit - 1).replace(/\s+\S*$/, "")}…`; };
const quote = text => `"${squeeze(text).replace(/"/g, "'").slice(0, LIMITS.brief)}"`;
const NUMBERS = { three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };

// ── What was asked for ────────────────────────────────────────
const LEAD = "^(?:(?:hey |ok(?:ay)? )?athena[,:]? )?(?:(?:can|could|would|will) you (?:please )?|please |i(?:'d| would) like you to |i want you to )?";
const TEACH = new RegExp(LEAD + "(?:teach me(?: all| more| a (?:bit|little))?(?: about| on)? |(?:give|make|start|write)(?: me)? (?:a|an|another|the) (?:(?:short|quick|new|beginner'?s?|simple|full) )*(?:(three|four|five|six|seven|eight|nine|[3-9])[- ]step )?lesson (?:on|about|in|for) |(?:i want|i'd like|i would like|help me)(?: to)? (?:learn|study) (?:about |(?!(?:to|how|for)\\b))|help me (?:study|revise|prepare) for (?:my |the |a |an )?(?=.+ (?:test|exam|quiz|final)s?$)|(?:quiz|test) me (?:on|about) (?!(?:my|our|this|that|what|(?:the )?lessons?)\\b)|start teaching me(?: about)? |be my teacher (?:for|on) |tutor me (?:in|on|about) )(.+)$", "i");
const REVIEW = new RegExp(LEAD + "(?:(?:what (?:should|do) i (?:need to )?review(?: today| now)?|what(?:'s| is) due for review|review (?:my|the|our) lessons?|(?:quiz|test) me on (?:my|the|our) lessons?|(?:quiz|test) me on what (?:i(?:'ve| have)?|you(?:'ve| have)?|we(?:'ve| have)?) (?:learn(?:ed|t)|taught me)|start (?:my|a) review))$", "i");
// COURSES-1: a whole course, not one lesson.
const COURSE = new RegExp(LEAD + "(?:(?:(?:give|make|build|create|plan)(?: me)?|start|open|begin|take|continue|i(?:'d| would) like(?: to (?:take|start|do))?|i want(?: to (?:take|start|do))?) (?:a|an|the|my|another) (?:(?:full|whole|complete|short|new|beginner'?s?|free) )*course (?:on|in|about|for) (.+)|(?:start|open|begin|continue) (?:the|my) (.+) course|(?:teach me|i want to learn|i'd like to learn|help me learn) (?:everything (?:there is to know )?(?:about |on )(.+)|(.+) from (?:scratch|zero|the (?:beginning|start|ground up))))$", "i");
const SPEAK = new RegExp(LEAD + "(?:i want|i'd like|i would like|help me|teach me)(?: to)? (?:learn )?(?:how )?(to (?:speak \\p{L}+|code|program|play (?:the )?(?:piano|guitar)))$", "iu");
const SUBJECTS = new RegExp(LEAD + "(?:(?:open|show(?: me)?|list) (?:me )?(?:my |the |your |all (?:the |your )?)?(?:courses|subjects)|what (?:can|could) (?:you teach me|i learn(?: (?:from|with) you)?)|what (?:courses|subjects) (?:do you have|can you teach(?: me)?|are there))$", "i");
const RESUME = new RegExp(LEAD + "(?:continue|resume|go on with|carry on with|pick up|go back to) (?:my|our|the) (?:last )?lesson(?: (?:on|about) (.+))?$", "i");
const SHOW = new RegExp(LEAD + "(?:open|show(?: me)?|list) (?:my |the |our |your )?lessons$|^/lessons$|" + LEAD + "what (?:have|did) you (?:taught|teach) me$|" + LEAD + "what (?:have i|did i) learn(?:ed|t)?(?: from you)?$", "i");
// "Teach me a joke" wants one now, and "teach me something" names nothing.
const NOT_A_SUBJECT = /^(?:me|you|something|anything|everything|stuff|things|new things|a (?:joke|riddle|trick|poem|song|(?:new )?word|(?:new )?fact|lesson)|(?:some|a few) (?:jokes|words|facts)|one (?:thing|word|fact)|something (?:new|fun|cool|interesting|useful))(?: (?:today|now|please|in \w+))*$/i;

const POINTING = /^(?:it|this|that|(?:this|that|the|my) (?:one|document|file|pdf|article|chapter|book|paper|answer|page|report|notes?))$/i;

/** {action:"course",brief} | "subjects" | {action:"teach",brief,count,pointing} | "review" | {action:"resume",about} | "show", else null. */
export function parseLessonRequest(content) {
  const said = squeeze(content).replace(/[’]/g, "'").replace(/[.!?]+$/, "").replace(/,? please$/i, "").trim();
  if (!said || said.length > LIMITS.brief) return null;
  if (SHOW.test(said)) return Object.freeze({ action: "show" });
  if (REVIEW.test(said)) return Object.freeze({ action: "review" });
  const again = RESUME.exec(said);
  if (again) return Object.freeze({ action: "resume", about: again[1] ?? "" });
  if (SUBJECTS.test(said)) return Object.freeze({ action: "subjects" });
  const whole = COURSE.exec(said), named = whole?.slice(1).find(Boolean)?.trim() ?? SPEAK.exec(said)?.[1];
  if (named && !POINTING.test(named) && !NOT_A_SUBJECT.test(named)) return Object.freeze({ action: "course", brief: named });
  const taught = TEACH.exec(said);
  if (!taught) return null;
  let brief = taught[2].trim(), count = Number(taught[1]) || NUMBERS[taught[1]?.toLowerCase()] || 0;
  const steps = /,? (?:in|with) (three|four|five|six|seven|eight|nine|[3-9]) (?:short |easy |quick |small )?steps$/i.exec(brief);
  if (steps) { brief = brief.slice(0, steps.index); count = Number(steps[1]) || NUMBERS[steps[1].toLowerCase()]; }
  if (!/[\p{L}\p{N}]{2}/u.test(brief) || NOT_A_SUBJECT.test(brief) || parseQuiz(said.toLowerCase().replace(/^.*?(?=\b(?:quiz|test) me )/, ""))) return null; // Bones, muscles and organs are asked for on the body itself.
  return Object.freeze({ action: "teach", brief, count, pointing: POINTING.test(brief) });
}

// ── Prompts ───────────────────────────────────────────────────
const HONEST = "Use only facts you are sure of. Do not make up figures, names, dates or sources.";
const from = source => source ? `\n\nTeach only from this material, and add no facts of your own:\n${source}` : "";
const OPTION_LINES = "A) an option\nB) an option\nC) an option";

export const planPrompt = ({ brief, count, source = "", course = null }) => `Plan a short lesson of ${count || DEFAULT_STEPS} steps for someone who asked: "teach me ${squeeze(brief).replace(/"/g, "'")}".
${course ? `${placeInCourse(course)}\n` : ""}${levelOf(course?.level).learner} Step 1 says what the subject is, in everyday words. Each later step teaches one new idea and builds on the step before.
Reply with only the plan, in exactly this layout:
Title: the plain name of the subject, under 7 words
1. step heading, under 7 words | the one idea it teaches, under 18 words
2. step heading, under 7 words | the one idea it teaches, under 18 words
${source ? "" : HONEST}${from(source)}`;

const place = (lesson, index) => `You are teaching a lesson called ${quote(lesson.title)} to someone who asked: "teach me ${squeeze(lesson.brief).replace(/"/g, "'")}".${lesson.course ? `\n${placeInCourse(lesson.course)}` : ""}
The steps:
${lesson.steps.map((step, i) => `${i + 1}. ${step.heading}`).join("\n")}`;
const words = step => step.text.join("\n\n");

const PLAIN = 'Write two short paragraphs. Then write one line that starts with "Example:" and gives one concrete example.';
/** What a step looks like. A lesson that belongs to no course keeps the plain words it always had. */
const shape = ({ course }, source) => !course ? `Write two short paragraphs the way a friendly teacher explains something to a beginner: full sentences, everyday words, and why it works that way${source ? ", where the material says why" : ""}. Explain any new word the first time you use it. Then write one line that starts with "Example:" and gives one concrete example. Under 150 words in all. No headings, no lists, no question at the end.`
  : `Write the way a friendly teacher ${levelOf(course.level).voice}. Explain any new word the first time you use it. ${stepShape(course) || PLAIN}${course.kind === "tongue" ? "\nNo headings" : " Under 170 words in all. No headings"}, no lists, no question at the end.`;

export const stepPrompt = (lesson, index, { source = "" } = {}) => `${place(lesson, index)}
Teach step ${index + 1} now, ${quote(lesson.steps[index].heading)}. Its one idea: ${lesson.steps[index].covers || lesson.steps[index].heading}.
${shape(lesson, source)} ${source ? "" : HONEST}${from(source)}`;

export const againPrompt = (lesson, index) => `${place(lesson, index)}
The learner did not follow step ${index + 1}, ${quote(lesson.steps[index].heading)}, which said:
${words(lesson.steps[index])}
Explain the same idea in a different way, with an everyday comparison and easier words. Write one or two short paragraphs, under 110 words. No headings, no lists, no question at the end. ${HONEST}`;

export const askPrompt = (lesson, index, question, source = "") => `${place(lesson, index)}
They are on step ${index + 1}, which said:
${words(lesson.steps[index])}
The learner asks: ${quote(question)}
Answer that question in under 100 words, in plain words. If you are not sure, say so. No headings, no lists.${source ? `\n\nWhat is known about it:\n${source}` : ""}`;

export const questionPrompt = (lesson, index, avoid = "") => `Here is one step of a lesson on ${quote(lesson.title)}:
${words(lesson.steps[index])}
Write one question that checks whether the learner understood its main idea. The text above must answer it. Give three options: one is right, and two are clearly wrong but believable. The options must be about the same length. Do not say "the text" or "the lesson".${avoid ? ` Ask something different from ${quote(avoid)}.` : ""}
Reply in exactly this layout and nothing else:
Question: the question
${OPTION_LINES}
Answer: the letter of the right option
Why: one sentence that says why it is right`;

/** The same question without its key. The letter that comes back must match. */
export const checkPrompt = (step, check, order) => `Read this, then pick the one right option. Reply with a single letter and no explanation.
${words(step)}

${check.question}
${order.map((option, i) => `${"ABC"[i]}) ${check.options[option]}`).join("\n")}

Your whole reply must be one letter: A, B or C. If more than one is right, or none is, reply with only: none`;

// ── Reading what came back ────────────────────────────────────
const lines = text => String(text ?? "").replace(/\r/g, "").split("\n").map(line => line.trim()).filter(Boolean);
const labelled = (text, label) => plain(new RegExp(`^[*_#\\s]*${label}[*_]*\\s*:[*_]*\\s*(.+)$`, "im").exec(String(text ?? ""))?.[1] ?? "");

export function readPlan(text, { count = 0 } = {}) {
  const steps = [];
  for (const line of lines(text)) {
    const row = /^(?:\*\*)?(\d{1,2})[.)]\s*(.+)$/.exec(line);
    if (!row) continue;
    const [heading = "", ...covers] = row[2].split("|").map(plain);
    if (heading) steps.push(newStep({ heading: clip(heading, LIMITS.heading), covers: clip(covers.filter(Boolean).join(". "), LIMITS.covers) }));
  }
  const title = clip(labelled(text, "Title").replace(/^(?:an? )?(?:(?:short|quick|brief|beginner'?s?) )*(?:lesson|introduction|guide) (?:on|about|to|in) (?=\S)/i, "").replace(/^\p{Ll}/u, c => c.toUpperCase()), LIMITS.title);
  return title && steps.length >= 2 ? { title, steps: steps.slice(0, count || LIMITS.steps) } : null;
}
/** waiting → writing → asking (its words are ready, its question is not) → done, or failed. */
export const newStep = ({ heading = "", covers = "" } = {}) => ({ heading, covers, state: "waiting", text: [], check: null, right: 0, due: null, seen: false });

/** Paragraphs of one explanation, or null when nothing usable came back. */
export function readText(text, { rich = false } = {}) {
  const out = [];
  // COURSES-1: a block of code stays one piece, with its own lines. One she did not close ends with her words.
  if (rich) text = String(text ?? "").replace(/\r/g, "").replace(/^[ \t]*```([\w+#-]*)[^\n]*\n([\s\S]*?)(?:\n[ \t]*```[^\n]*$|$(?![\s\S]))/gm, (_, lang, code) => { out.push(`\`\`\`${lang}\n${code.replace(/\s+$/, "").slice(0, LIMITS.text)}\n\`\`\``); return `\n\u0001${out.length - 1}\n`; });
  const blocks = out.splice(0);
  for (const line of lines(text)) {
    if (/^\u0001\d+$/.test(line)) { out.push(blocks[Number(line.slice(1))]); continue; }
    if (/^#{1,6}\s|^[-*_]{3,}$|^[*_]*note[*_]*:/i.test(line)) continue; // A note is to the app, not the learner.
    const own = line.replace(/^(?:[-*•]|\d{1,2}[.)])\s+/, ""), words = rich ? own.replace(/\s+/g, " ") : plain(own);
    if (/[\p{L}]/u.test(words) || rich && /\d/.test(words)) out.push(words);
  }
  let left = LIMITS.text; const kept = [];
  for (const words of out) { if (left <= 0) break; kept.push(rich ? words.slice(0, left) : clip(words, left)); left -= words.length; }
  return kept.join(" ").length >= 40 ? kept : null;
}

/** {question, options, answer, why} with exactly three different options, or null. */
export function readQuestion(text) {
  const question = clip(labelled(text, "Question"), LIMITS.question), options = [];
  for (const line of lines(text)) {
    const row = /^[*_\s-]*([A-C])[*_]*[).:][*_]*\s*(.+)$/.exec(line);
    if (row && "ABC".indexOf(row[1]) === options.length) options.push(clip(row[2], LIMITS.option));
  }
  const key = /^[*_\s]*answer[*_]*\s*:[*_\s]*\(?([A-C])\b/im.exec(String(text ?? ""))?.[1];
  if (!question || !key || options.length !== 3 || new Set(options.map(o => o.toLowerCase())).size !== 3) return null;
  // The options are shown in a new order each time, so a "why" may not name a letter.
  const why = clip(labelled(text, "Why").replace(/^the (?:provided |given )?(?:text|lesson|passage|step) (?:\w+ly )?(?:states|says|explains|mentions|notes) (?:that )?/i, "").replace(/^\p{Ll}/u, c => c.toUpperCase()), LIMITS.why);
  return { question: question.replace(/,? (?:according to|based on|in) the (?:text|lesson|passage)(?=\?$)/i, ""), options, answer: "ABC".indexOf(key), why: /\b(?:[Oo]ption|[Aa]nswer|[Cc]hoice)s? \(?[A-C]\b|^\(?[A-C]\)? (?:is|was|because)\b/.test(why) ? "" : why };
}
/** The option the second reading picked: an index into `check.options`, or -1. */
export function readLetter(text, order) {
  // She was asked for one letter. When she explains anyway, only a letter
  // that stands alone on the first or last line is her answer.
  const all = lines(text), alone = line => /^[^\p{L}]*(?:(?:the )?(?:right |correct )?(?:answer|option)(?: is)?[:\s*]*)?\(?([A-C])(?:[).:*\s]*$|[).:]\s)/iu.exec(plain(line ?? ""))?.[1]?.toUpperCase();
  const said = alone(all[0]) ?? alone(all.at(-1));
  return said ? order["ABC".indexOf(said)] : -1;
}
export function shuffled(count, random = Math.random) {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}

// ── Remembering ───────────────────────────────────────────────
/** Local midnight, so "tomorrow" means the owner's next day. */
const day = (now, ahead) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
/** Record an answer. A wrong one starts that question over, back tomorrow. */
export function mark(step, right, now) {
  step.right = right ? Math.min(step.right + 1, GAPS.length - 1) : 0;
  step.due = day(now, GAPS[step.right]).toISOString();
  step.last = right ? "right" : "wrong"; step.seen = true;
}
export const answered = step => !!step.due;
export const finished = lesson => lesson.steps.length > 0 && lesson.steps.every(step => step.seen);
/** Every question due by now, the longest waiting first. */
export function dueNow(lessons, now) {
  return lessons.flatMap(lesson => lesson.steps.map((step, index) => ({ lesson, step, index })))
    .filter(({ step }) => step.check && step.due && new Date(step.due) <= now)
    .sort((a, b) => new Date(a.step.due) - new Date(b.step.due));
}
/** The next day any question comes back, or null. */
export function nextDue(lessons) {
  const times = lessons.flatMap(l => l.steps).filter(s => s.check && s.due).map(s => new Date(s.due).getTime());
  return times.length ? new Date(Math.min(...times)) : null;
}
export function dayWords(date, now) {
  const days = Math.round((day(date, 0) - day(now, 0)) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "tomorrow" : days < 7 ? `on ${new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(date)}` : `in ${days} days`;
}
const SMALL = new Set(["the", "a", "an", "and", "of", "in", "on", "to", "about", "how", "my", "for", "with"]);
const tokens = text => squeeze(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word && !SMALL.has(word)).map(word => word.replace(/s$/, ""));
/** The kept lesson the owner means, newest first. With no words, the newest unfinished one. */
export function findLesson(lessons, about = "") {
  const wanted = tokens(about);
  if (!wanted.length) return lessons.find(lesson => !finished(lesson)) ?? lessons[0] ?? null;
  return lessons.find(lesson => { const has = new Set(tokens(`${lesson.title} ${lesson.brief}`)); return wanted.every(word => has.has(word)); }) ?? null;
}
/** Where to go on: the first step not finished yet. */
export const resumeAt = lesson => Math.max(0, lesson.steps.findIndex(step => !step.seen));

/** What is written to storage: nothing about work in progress. */
const pack = ({ id, title, brief, source, made, steps, course }) => ({ id, title, brief, source, made, steps, ...(course && { course: { id: course.id, at: course.at } }) });
const str = (value, limit) => typeof value === "string" ? value.slice(0, limit) : "";
const date = value => typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null;
function admitCheck(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.options) || raw.options.length !== 3 || !raw.options.every(o => typeof o === "string" && o) || ![0, 1, 2].includes(raw.answer) || !str(raw.question, 1)) return null;
  return { question: str(raw.question, LIMITS.question), options: raw.options.map(o => o.slice(0, LIMITS.option)), answer: raw.answer, why: str(raw.why, LIMITS.why) };
}
function admitLesson(raw) {
  if (!raw || typeof raw !== "object" || !str(raw.id, 40) || !str(raw.title, 1) || !Array.isArray(raw.steps) || !raw.steps.length) return null;
  const steps = raw.steps.slice(0, LIMITS.steps).map(s => {
    const text = (Array.isArray(s?.text) ? s.text : []).filter(t => typeof t === "string").map(t => t.slice(0, LIMITS.text)), check = admitCheck(s?.check), due = check && date(s.due);
    return { heading: str(s?.heading, LIMITS.heading), covers: str(s?.covers, LIMITS.covers), text, check, due, state: !text.length ? "waiting" : s.state === "done" ? "done" : "asking",
      right: Number.isInteger(s?.right) && s.right >= 0 ? Math.min(s.right, GAPS.length - 1) : 0, seen: s?.seen === true, ...(due && /^(?:right|wrong)$/.test(s.last) ? { last: s.last } : {}) };
  });
  return steps.every(s => s.heading) ? { id: str(raw.id, 40), title: str(raw.title, LIMITS.title), brief: str(raw.brief, LIMITS.brief), source: str(raw.source, 120), made: date(raw.made), steps, ...(raw.course && str(raw.course.id, 60) && Number.isInteger(raw.course.at) && raw.course.at >= 0 && { course: { id: raw.course.id, at: raw.course.at } }) } : null;
}
export function loadLessons(storage = deviceStorage()) {
  try {
    const kept = JSON.parse(storage?.getItem(LESSONS_KEY) ?? "null");
    return kept?.v === 1 && Array.isArray(kept.lessons) ? kept.lessons.map(admitLesson).filter(Boolean).slice(0, LIMITS.lessons) : [];
  } catch { return []; }
}
/** How far the owner is in each course. Kept beside the lessons, so an older Athena still reads those. */
export function loadCourses(storage = deviceStorage()) {
  try { const kept = JSON.parse(storage?.getItem(LESSONS_KEY) ?? "null"); return kept?.v === 1 ? admitCourses(kept.courses) : {}; } catch { return {}; }
}
export function saveLessons(lessons, storage = deviceStorage(), courses = {}) {
  try {
    const begun = Object.keys(courses).length > 0;
    if (!lessons.length && !begun) storage.removeItem(LESSONS_KEY);
    else storage.setItem(LESSONS_KEY, JSON.stringify({ v: 1, lessons: lessons.filter(l => l.steps.length).slice(0, LIMITS.lessons).map(pack), ...(begun && { courses }) }));
    return true;
  } catch { return false; }
}
