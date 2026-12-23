/**
 * TEACHER-1: the Lessons view. Every lesson is a small constellation: a step
 * is a star, it lights when the owner has worked through it, and it turns
 * gold when they got its question right. Questions come back on later days.
 */
import { LIMITS, dayWords, dueNow, findLesson, finished, loadLessons, mark, nextDue, parseLessonRequest, resumeAt, saveLessons, shuffled } from "./lessons-source.mjs";
import { createTeacher } from "./lessons-teacher.mjs";
import { seatForm } from "./start-page.mjs";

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
  let lesson = null, at = 0, review = null, drawn = "", talk = 0, talking = false, confirming = false, unsaved = false;

  const teacher = createTeacher({ ...host.model, save: lessons => { unsaved = !saveLessons(lessons, host.storage()); }, changed: () => { render(); host.changed(); } }, loadLessons(host.storage()));
  const due = () => dueNow(teacher.lessons, host.now());
  const step = () => lesson?.steps[at];
  function say(text, tone = "") { ui.status.textContent = text; ui.status.dataset.tone = tone; }
  function stopTalk() { talk++; if (talking) { talking = false; host.hush(); } }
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
      pick.append(make("strong", "", each.title), make("small", "", !each.steps.length ? each.problem ? "Not planned" : "Being planned" : finished(each) ? "Finished" : `${seen} of ${plural(each.steps.length, "step")}`));
      row.append(pick); return row;
    }));
    const next = nextDue(teacher.lessons);
    ui.none.textContent = !teacher.lessons.length ? "What you learn is kept here, on this device, until you delete it." : !waiting.length && next ? `The next question comes back ${dayWords(next, host.now())}.` : "";
  }

  // ── The constellation ─────────────────────────────────────────
  function renderSky() {
    const steps = lesson?.steps ?? [], points = figure(lesson?.id ?? "", steps.length), ns = "http://www.w3.org/2000/svg", lines = document.createElementNS(ns, "svg");
    lines.setAttribute("aria-hidden", "true");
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
    box.append(make("h4", "", check.question));
    let order = orders.get(target); if (!order) orders.set(target, order = shuffled(3));
    const list = make("div", "lessons-options");
    for (const [i, option] of order.entries()) {
      const pick = button("", () => choose(owner, target, option)), right = option === check.answer;
      pick.append(make("b", "", "ABC"[i]), make("span", "", check.options[option])); pick.disabled = done;
      if (done && right) { pick.dataset.mark = "right"; pick.append(make("small", "", "Right answer")); }
      else if (done && target.picked === option) { pick.dataset.mark = "wrong"; pick.append(make("small", "", "Your answer")); }
      list.append(pick);
    }
    box.append(list);
    if (done) {
      const right = target.picked === undefined ? target.last === "right" : target.picked === check.answer, back = target.due && dayWords(new Date(target.due), host.now()), verdict = make("div", "lessons-verdict");
      verdict.dataset.mark = right ? "right" : "wrong"; verdict.setAttribute("role", "status");
      verdict.append(make("strong", "", right ? "That is right." : "Not this time."));
      if (check.why) verdict.append(make("p", "", check.why));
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
  const paragraph = text => {
    const example = /^example\s*:\s*/i.exec(text);
    if (!example) return make("p", "", text);
    const node = make("p", "lessons-example"); node.append(make("b", "", "Example:"), document.createTextNode(` ${text.slice(example[0].length)}`)); return node;
  };
  const wait = text => { const node = make("p", "lessons-wait"); node.append(make("i"), make("span", "", text)); return node; };
  const problem = act => { const box = make("div", "lessons-problem"); box.append(make("p", "", lesson.problem), button("Try again", act)); return box; };
  function stepPage() {
    const page = make("article", "lessons-page"), now = step(), last = at === lesson.steps.length - 1;
    page.append(make("p", "lessons-where", `Step ${at + 1} of ${lesson.steps.length}`), make("h3", "", now.heading));
    if (now.state === "failed") { const box = make("div", "lessons-problem"); box.append(make("p", "", "I could not write this step."), button("Write it again", () => teacher.retry(lesson, now))); page.append(box); return page; }
    if (!now.text.length) { page.append(lesson.problem ? problem(() => teacher.resume(lesson)) : wait(lesson.reason || (now.state === "writing" ? "Writing this step" : "This step is next in line"))); return page; }
    const words = make("div", "lessons-words"); words.append(...now.text.map(paragraph)); page.append(words);
    for (const extra of extras.get(now) ?? []) {
      const box = make("section", "lessons-extra"); box.append(make("h4", "", extra.title));
      if (extra.text) box.append(...extra.text.map(paragraph)); else if (extra.problem) box.append(make("p", "", extra.problem)); else box.append(wait("Thinking about it"));
      page.append(box);
    }
    const asking = (extras.get(now) ?? []).some(e => !e.text && !e.problem), tools = make("div", "pulse-actions"), again = button("Explain it another way", () => void more(now, "Another way to see it", () => teacher.again(lesson, lesson.steps.indexOf(now))));
    again.disabled = asking; tools.append(button(talking ? "Stop reading" : "Read it to me", () => void read(now.text.join("\n\n"))), again); page.append(tools);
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
    page.append(make("p", "pulse-note", lesson.source ? `Written by the model on this device from ${lesson.source}. Check it against the original.` : NOTE));
    return page;
  }
  async function more(target, title, act) {
    const extra = { title }, list = extras.get(target) ?? []; extras.set(target, [...list, extra].slice(-4)); render(true);
    try { extra.text = await act(); } catch (error) { extra.problem = String(error?.message ?? error); }
    render(true); ui.body.querySelector(".lessons-extra:last-of-type")?.scrollIntoView({ block: "nearest", behavior: host.motion() ? "smooth" : "auto" });
  }
  function advance() {
    const now = step(); stopTalk();
    if (!now.seen) { now.seen = true; teacher.keep(); host.changed(); }
    const next = lesson.steps.findIndex((s, i) => i > at && !s.seen), any = next < 0 ? lesson.steps.findIndex(s => !s.seen) : next;
    if (any < 0) { at = -1; render(true); ui.body.scrollTop = 0; return; }
    go(any);
  }
  function donePage() {
    const page = make("article", "lessons-page lessons-done"), asked = lesson.steps.filter(s => s.check && s.due), right = asked.filter(s => s.last === "right").length, next = nextDue([lesson]);
    page.append(make("h3", "", `You finished ${lesson.title}`));
    if (asked.length) page.append(make("p", "", `${right} of ${plural(asked.length, "question")} right.${next ? ` I will ask you again ${dayWords(next, host.now())}, so it stays with you.` : ""}`));
    const row = make("div", "pulse-actions"); row.append(button("Teach me the next thing", () => { void begin({ brief: `what comes after "${lesson.title}"`.slice(0, LIMITS.brief) }); }, "lessons-gold"), button("Go through it again", () => go(0))); page.append(row);
    return page;
  }

  // ── Review ────────────────────────────────────────────────────
  function startReview() {
    stopTalk(); const items = due();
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
    page.append(make("p", "lessons-where", `Review, ${review.at + 1} of ${review.items.length}`), make("h3", "", item.lesson.title));
    page.append(questionCard(item.lesson, item.step, { after: () => [
      button("Show me the step", () => { review = null; delete item.step.picked; show(item.lesson, item.index); }),
      button(review.at === review.items.length - 1 ? "Finish" : "Next question", () => { if (item.step.picked === item.step.check.answer) review.right++; delete item.step.picked; review.at++; render(true); ui.body.scrollTop = 0; }, "lessons-gold")] }));
    return page;
  }

  // ── Drawing ───────────────────────────────────────────────────
  function render(force = false) {
    if (!root.open) return;
    renderSide();
    if (lesson && !teacher.lessons.includes(lesson)) { lesson = null; at = 0; }
    if (review) review.items = review.items.filter((item, i) => i < review.at || teacher.lessons.includes(item.lesson));
    const page = review ? "review" : lesson ? "lesson" : "welcome"; root.dataset.page = page; root.dataset.any = String(teacher.lessons.length > 0);
    // Redraw the page only when it changed: the owner may be typing in it.
    const stamp = JSON.stringify([page, lesson?.id, at, lesson?.title, lesson?.problem, lesson?.reason, lesson?.steps.map(s => [s.state, s.seen, s.last]), talking, confirming]);
    if (!force && stamp === drawn) return;
    drawn = stamp;
    if (unsaved) { unsaved = false; say("This device would not keep your lessons. They last until the app closes.", "error"); }
    ui.welcome.hidden = page !== "welcome"; seatForm(ui.form, bar, page === "welcome" ? ui.welcome : null); ui.body.hidden = page === "welcome"; ui.sky.hidden = page !== "lesson" || !lesson.steps.length; ui.head.hidden = page !== "lesson";
    if (page === "welcome") return;
    if (page === "lesson") {
      ui.title.textContent = lesson.title;
      const drop = button(confirming ? "Delete for good?" : "Delete", () => { if (confirming) { stopTalk(); confirming = false; const gone = lesson; lesson = null; teacher.remove(gone); render(true); } else { confirming = true; render(true); ui.tools.querySelector("button")?.focus(); setTimeout(() => { if (confirming) { confirming = false; render(true); } }, 4000); } });
      const held = ui.tools.contains(document.activeElement); ui.tools.replaceChildren(drop); if (held) drop.focus();
      renderSky();
    }
    const field = ui.body.querySelector("[data-keep=ask]"), typed = field && { step: field.dataset.step, words: field.value, on: field === document.activeElement, from: field.selectionStart }, top = ui.body.scrollTop;
    let shown;
    if (page === "review") shown = reviewPage();
    else if (!lesson.steps.length) { shown = make("article", "lessons-page"); shown.append(lesson.problem ? problem(() => teacher.resume(lesson)) : wait(lesson.reason || (lesson.source ? `Reading ${lesson.source} and planning your lesson` : "Planning your lesson"))); }
    else shown = at < 0 ? donePage() : stepPage();
    ui.body.replaceChildren(shown); ui.body.scrollTop = top;
    const again = ui.body.querySelector("[data-keep=ask]");
    if (again && typed?.step === again.dataset.step) { again.value = typed.words; if (typed.on) { again.focus({ preventScroll: true }); again.setSelectionRange(typed.from, typed.from); } }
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
  }
  function begin(request) { const made = teacher.begin(request); show(made); return made; }

  /** Open the view. Returns the true words for the chat. */
  function open(request = null) {
    if (!root.open) root.showModal();
    const now = host.now(), count = due().length;
    if (request?.action === "teach") { const made = begin(request); return made.source ? `I'm making a lesson from ${made.source}. It opens step by step, with a question after each one.` : "I'm making your lesson now. It opens step by step, with a question after each one, and I will remember how you did."; }
    if (request?.action === "review") {
      if (startReview()) return `${plural(count, "question")} from your lessons ${count === 1 ? "is" : "are"} ready to go over.`;
      const next = nextDue(teacher.lessons); show(lesson ?? findLesson(teacher.lessons));
      return next ? `Nothing to review today. The next question comes back ${dayWords(next, now)}.` : "There is nothing to review yet. Ask me to teach you something first.";
    }
    if (request?.action === "resume") {
      const found = findLesson(teacher.lessons, request.about);
      if (!found) { show(null); return request.about ? `I have no lesson on ${request.about} yet. Say “teach me about ${request.about}” and I will make one.` : "You have no lessons yet. Say “teach me about” and a subject."; }
      show(found); return finished(found) ? `You finished “${found.title}”. It is open so you can go through it again.` : `We are at step ${at + 1} of “${found.title}”.`;
    }
    if (!lesson && !review) show(teacher.lessons[0]); else { if (lesson && !review && !lesson.problem) teacher.resume(lesson); render(true); }
    if (!teacher.lessons.length) ui.field.focus();
    return teacher.lessons.length ? `You have ${plural(teacher.lessons.length, "lesson")} with me${count ? `, and ${plural(count, "question")} to review` : ""}.` : "You have no lessons yet. Tell me there what you would like to learn.";
  }

  ui.form.addEventListener("submit", e => {
    e.preventDefault(); const words = ui.field.value.trim(); if (!words) return;
    if (host.screen(words)) { say("Aegis stopped that request. Say it another way.", "aegis"); return; }
    ui.field.value = ""; ui.field.blur(); const asked = parseLessonRequest(words);
    if (asked && asked.action !== "teach") { say(open(asked)); return; }
    begin(asked ?? { brief: words.slice(0, LIMITS.brief) });
  });
  for (const node of root.querySelectorAll("[data-example]")) node.addEventListener("click", () => begin({ brief: node.dataset.example }));
  ui.due.addEventListener("click", () => { root.removeAttribute("data-browse"); startReview(); });
  ui.browse.addEventListener("click", () => { const on = root.toggleAttribute("data-browse"); ui.browse.setAttribute("aria-pressed", String(on)); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { stopTalk(); if (review && !review.items[review.at]) review = null; });
  return Object.freeze({
    open, close: () => { if (root.open) root.close(); },
    forget() { stopTalk(); review = null; lesson = null; at = 0; teacher.forget(); if (root.open) render(true); },
    due: () => due().length, get lessons() { return teacher.lessons; }, get isOpen() { return root.open; },
  });
}
