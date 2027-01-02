/**
 * LONG-JOBS-1: the "Long jobs" view. The plan the owner approves, the work
 * as it happens, and the finished report with its sources. It shows what the
 * runner says is true and nothing else.
 */
import { JOB_LIMITS, cameBackEmpty, gapWords, gaps, jobProgress, jobStatus, ownWords, plansSeen, reportDocument, reportFileName, reportMarkdown, searchFor, stillOpen } from "./jobs.mjs";
import { CHECKER, helperName } from "./job-team.mjs";
import { createJobStage, medalOf } from "./job-stage.mjs";
import { seatForm, startPage } from "./start-page.mjs";
import { inLanguage } from "./language.mjs";
import { renderMarkdown } from "./markdown.mjs";
import { REFUSED, ownSearchUrl, searchGoesTo } from "./search-service.mjs";
import { plainTrouble } from "./trouble.mjs";

const PART_WORDS = { waiting: "Waiting", searching: "Searching", reading: "Reading", ready: "Waiting to write", writing: "Writing", checking: `${CHECKER} is checking`, fixing: "Rewriting", done: "Done", failed: "Not answered" };
const IDEAS = [
  { title: "The best e-bikes for steep hills", line: "Tests, prices and what owners say", icon: "search" },
  { title: "What a heat pump really costs to run", line: "Numbers from several places, side by side", icon: "graphs" },
  { title: "Five days in Lisbon with kids", line: "What to see, where to eat, what it costs", icon: "map" },
];
const STEPS = ["She splits it into questions", "You approve the searches", "Her helpers read and write", "You get a report with sources"];

/** "It is old [1][2]. Then" becomes its plain parts and { word, numbers, after } for each place with sources. */
export function citedParts(text) {
  const parts = []; let last = 0;
  for (const found of text.matchAll(/([^\s\[\]]{0,24})(\s?)((?:\[\d+(?:, \d+)*\]\s?(?=\[\d|))+)([.,;:!?)”"’]*)/g)) {
    const numbers = found[3].match(/\[[^\]]+\]/g), rest = found[3].match(/\s$/) && !found[4] ? " " : "";
    if (found.index > last) parts.push(text.slice(last, found.index)); parts.push({ word: found[1] + found[2], numbers, after: found[4] }); if (rest) parts.push(rest); last = found.index + found[0].length;
  }
  if (last < text.length) parts.push(text.slice(last)); return parts;
}

export function createJobsView(root, host) {
  const $ = name => root.querySelector(`[data-jobs="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["form", "topic", "go", "status", "list", "body", "close", "new"].map(name => [name, $(name)]));
  let selected = null, drawn = "", rows = [], confirming = "", check = true, wanted = { question: "", search: "", own: false }, reading = 0, shown = "";
  const bar = root.querySelector(".pulse-bar"), narrow = root.ownerDocument.defaultView.matchMedia("(max-width:760px)");
  const show = i => { const part = root.querySelector(`.jobs-parts [data-part="${i}"]`); part?.scrollIntoView({ block: "start", behavior: host.motion() ? "smooth" : "auto" }); part?.focus({ preventScroll: true }); };
  const stage = createJobStage(root.ownerDocument, { go: show });
  const runner = () => host.runner();
  const job = () => runner().jobs.find(each => each.id === selected);
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };

  function renderList() {
    ui.list.replaceChildren(...runner().jobs.map(each => {
      const row = make("li"), pick = button("", () => select(each.id), "jobs-pick");
      pick.dataset.job = each.id; pick.dataset.state = each.state === "done" && gaps(each).missing ? "part" : each.state;
      pick.setAttribute("aria-pressed", String(each.id === selected));
      pick.style.setProperty("--done", jobProgress(each).toFixed(3));
      const words = make("span");
      words.append(make("strong", "", each.topic), make("small", "", jobStatus(each)));
      pick.append(make("i", "jobs-dial shop-report"), words);
      row.append(pick);
      return row;
    }));
  }

  /** Her words with each [2] turned into a link to that source. */
  function written(text) {
    const box = make("div", "jobs-words md");
    box.append(renderMarkdown(document, text, { onLink: host.page }));
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) if (/\[\d/.test(walk.currentNode.data) && !walk.currentNode.parentElement.closest("code")) nodes.push(walk.currentNode);
    const cites = bit => bit.match(/\d+/g).map(n => {
      const cite = button(n, () => { const row = root.querySelector(`[data-source="${n}"]`); row?.scrollIntoView({ block: "center", behavior: host.motion() ? "smooth" : "auto" }); row?.focus({ preventScroll: true }); }, "pulse-cite");
      cite.setAttribute("aria-label", `Go to source ${n}`); return cite;
    });
    // CITE-KEPT-1: the word before the numbers and the period after them stay on one line with them.
    for (const node of nodes) node.replaceWith(...citedParts(node.data).map(part => { if (typeof part === "string") return part; const kept = make("span", "jobs-kept"); kept.append(part.word, ...part.numbers.flatMap(cites), part.after); return kept; }));
    return box;
  }

  function renderPlan(each) {
    const box = make("section", "jobs-sheet"), list = make("ol", "jobs-plan");
    if (!rows.length || rows.job !== each.id) { rows = each.parts.map(({ question, search }) => ({ question, search })); rows.job = each.id; }
    plansSeen.add(each.id);
    const problem = make("p", "jobs-problem"); problem.setAttribute("role", "alert");
    const draw = focusAt => {
      list.replaceChildren(...rows.map((row, i) => {
        const item = make("li"), fields = make("div");
        for (const [key, label, max] of [["question", "Question", JOB_LIMITS.question], ["search", "Web search", JOB_LIMITS.search]]) {
          const field = make("label", `jobs-${key}`), input = make("input");
          input.value = row[key]; input.maxLength = max; input.spellcheck = false; input.autocomplete = "off";
          if (key === "search") input.placeholder = "None: she uses what she already knows";
          input.addEventListener("input", () => { row[key] = input.value; problem.textContent = ""; });
          field.append(make("span", "", key === "question" ? helperName(i) : label), input); if (key === "question") input.setAttribute("aria-label", `Question for ${helperName(i)}`); fields.append(field);
        }
        const drop = button("×", () => { rows.splice(i, 1); draw(Math.min(i, rows.length - 1)); }, "jobs-drop");
        drop.setAttribute("aria-label", `Remove question ${i + 1}`);
        item.append(medalOf(root.ownerDocument, helperName(i)), fields, drop);
        return item;
      }));
      add.hidden = rows.length >= JOB_LIMITS.parts;
      if (focusAt >= 0) list.children[focusAt]?.querySelector("input").focus();
    };
    const add = button("Add a question", () => { rows.push({ question: "", search: "" }); draw(rows.length - 1); });
    const start = web => { const refused = runner().approve(each.id, rows, { web, check, deeper: each.deeper }); if (refused) problem.textContent = refused; else { rows = []; render(); ui.body.focus(); } };
    const second = make("label", "jobs-check"), tick = make("input");
    tick.type = "checkbox"; tick.checked = check;
    tick.addEventListener("change", () => { check = tick.checked; });
    second.append(tick, medalOf(root.ownerDocument, CHECKER), make("span", "", `${CHECKER} checks every answer against the pages it came from. It takes longer and catches more mistakes.`));
    const third = make("label", "jobs-check"), dig = make("input");
    dig.type = "checkbox"; dig.checked = each.deeper; dig.dataset.jobs = "deeper";
    dig.addEventListener("change", () => { each.deeper = dig.checked; sent(); });
    third.append(dig, make("span", "", `Dig deeper. When the answers are in, she looks for what is missing and sends up to ${JOB_LIMITS.followUps} more searches of her own.`));
    const later = make("p", "pulse-note", "After that she sends her own searches, written from the answers. The report shows each one."), sent = () => { later.hidden = !each.deeper; };
    sent();
    const actions = make("div", "pulse-actions");
    actions.append(button("Start", () => start(true), "jobs-main"), button("Start without the web", () => start(false)), add, button("Discard", () => { runner().remove(each.id); select(null); }));
    box.append(make("h3", "", each.topic), make("p", "jobs-lead", "One helper for each question. Change anything you like, then send them out."), list, second, third, problem, actions,
      make("p", "pulse-note", `Starting sends exactly these searches to ${searchGoesTo()}. Each helper then opens up to ${JOB_LIMITS.pagesPerPart + 1} of the pages their search returned. Nothing else about you is sent.`), later);
    draw(-1);
    return box;
  }

  /** Her short answer aloud. A second press stops her. */
  function listenButton(each) {
    const hear = button("Listen", async () => {
      if (reading) { host.hush(); return; }
      const mine = ++reading; hear.textContent = "Stop reading";
      const how = await host.speak(`${each.topic}. ${each.summary}`.replace(/\s*\[[\d,\s]+\]/g, ""));
      if (mine === reading) reading = 0; hear.textContent = "Listen"; if (how === "silent") say("She has no voice right now. It is in Settings, under Voice.", "error");
    });
    return hear;
  }
  function answers(each) {
    const parts = make("ol", "jobs-parts"), running = each.state === "running";
    // What has an answer comes first in a report that lacks some.
    const order = each.parts.map((part, i) => [part, i]).sort(([a], [b]) => running ? 0 : (a.state === "failed") - (b.state === "failed"));
    order.forEach(([part, i]) => {
      // While they work the picture above says who is on what; here stands what is written.
      if (running && !part.text && !part.note) return;
      const item = make("li"), helper = make("p", "jobs-helper"); item.dataset.state = part.state; item.dataset.part = String(i); item.tabIndex = -1;
      helper.append(medalOf(root.ownerDocument, helperName(i)), make("strong", "", helperName(i)), make("small", "", part.state === "done" ? "" : PART_WORDS[part.state]));
      item.append(make("h4", "", part.question), helper);
      if (part.own) item.append(make("p", "pulse-note", ownWords(part)));
      if (part.text) item.append(written(part.text));
      if (part.unmatched.length) item.append(make("p", "jobs-flag", `Not found in the pages she read: ${part.unmatched.join(", ")}. Check ${part.unmatched.length === 1 ? "this figure" : "these figures"}.`));
      if (part.doubts.length) item.append(make("p", "jobs-flag", `${CHECKER} found no support in the sources for: ${part.doubts.map(words => `“${words.replace(/\s*\[[\d,\s]+\]/g, "")}”`).join(" ")}`));
      else if (part.sent.length) item.append(make("p", "pulse-note", `${CHECKER} sent this back once. ${part.sent.length === 1 ? "One statement" : `${part.sent.length} statements`} had no support in the sources and ${part.sent.length === 1 ? "was" : "were"} corrected or taken out.`));
      if (part.note && !part.note.includes(REFUSED)) item.append(make("p", "pulse-note", part.note));
      if (part.state === "failed" && each.state === "done" && !/turned off|reach the internet/.test(part.note)) item.append(ownPage(each, part, i));
      parts.append(item);
    });
    return parts;
  }
  /** The owner may search as the person they are, and give her a page they found. */
  function ownPage(each, part, at) {
    const form = make("form", "jobs-find"), address = make("input"), send = make("button", "", "Read it"), problem = make("p", "jobs-problem"); send.type = "submit"; problem.setAttribute("role", "alert");
    address.type = "url"; address.inputMode = "url"; address.autocomplete = "off"; address.spellcheck = false; address.placeholder = "Address of a page you found"; address.setAttribute("aria-label", `A page for: ${part.question}`);
    address.addEventListener("input", () => { problem.textContent = ""; }); form.noValidate = true;
    form.addEventListener("submit", event => { event.preventDefault(); problem.textContent = runner().read(each.id, at, address.value); });
    if (part.search) form.append(button("Open this search", () => host.page(ownSearchUrl(part.search))));
    form.append(address, send, problem); return form;
  }
  /** At the top of a report that lacks something: what, why, and what can be done. */
  function gapBox(each) {
    const lacks = gaps(each), empty = cameBackEmpty(each), box = make("section", "jobs-gap"), row = make("div", "pulse-actions"), why = gapWords(lacks) || each.parts[0].note.replace(/^Not answered\. /, "");
    box.append(make("h4", "", empty ? "Nothing could be answered" : "This report is not complete"), make("p", "", why));
    if (each.again) { box.append(make("p", "jobs-gap-later", `She tries the missing ones again: ${host.when(new Date(each.again))}. Keep the app open until then.`)); row.append(button("Leave it as it is", () => runner().later(each.id, false))); }
    else {
      row.append(lacks.refused ? button("Try the missing ones later", () => runner().later(each.id), "jobs-main") : button("Try the missing ones again", () => runner().retry(each.id), "jobs-main"));
      if (lacks.refused) box.append(make("p", "", "You can also open a search yourself, and give her a page you found."));
    }
    row.append(button("Answer without the web", () => runner().retry(each.id, { web: false }))); box.append(row);
    return box;
  }
  function sources(each) {
    const box = make("aside", "jobs-rail"), list = make("ol", "jobs-sources");
    for (const source of each.sources) {
      const item = make("li"); item.dataset.source = String(source.n); item.tabIndex = -1; item.value = source.n;
      const page = button("", () => host.page(source.url)), words = make("span"); page.setAttribute("aria-label", `Open the page: ${source.title}`);
      words.append(make("strong", "", source.title), make("small", "", `${new URL(source.url).hostname}${source.opened ? "" : ", search preview only"}`)); page.append(make("b", "", String(source.n)), words);
      item.append(page); list.append(item);
    }
    box.append(make("h4", "", "Sources"), list); return box;
  }
  /** One more question for the same report. The owner sees the search before it leaves. */
  function askMore(each) {
    const form = make("form", "jobs-more"), question = make("input"), search = make("input"), send = make("button", "", "Send a helper"), problem = make("p", "jobs-problem"), open = stillOpen(each); send.type = "submit"; problem.setAttribute("role", "alert");
    question.maxLength = JOB_LIMITS.question; question.placeholder = "Something it leaves open"; question.value = wanted.question; search.maxLength = JOB_LIMITS.search; search.spellcheck = false; search.placeholder = "None: she uses what she already knows"; search.value = wanted.search;
    const guess = () => { if (!wanted.own) search.value = wanted.search = each.web ? searchFor(each.topic, question.value) : ""; };
    question.addEventListener("input", () => { wanted.question = question.value; problem.textContent = ""; guess(); }); search.addEventListener("input", () => { wanted.search = search.value; wanted.own = !!search.value; problem.textContent = ""; });
    form.addEventListener("submit", event => { event.preventDefault(); const refused = runner().more(each.id, { question: question.value, search: search.value }); if (refused) problem.textContent = refused; else { wanted = { question: "", search: "", own: false }; render(); ui.body.scrollTop = 0; ui.body.focus(); } });
    form.append(make("h4", "", "Ask one more thing"));
    if (open) { const take = button("", () => { question.value = wanted.question = open; guess(); question.focus(); }, "jobs-open"); take.append(make("small", "", "Still open"), make("span", "", open)); form.append(take); }
    for (const [label, node] of [["Question", question], ["Web search", search]]) { const field = make("label"); field.append(make("span", "", label), node); form.append(field); }
    form.append(problem, send); return form;
  }
  function renderWork(each) {
    const done = each.state === "done", busy = each.state === "running", missing = done && gaps(each).missing > 0, box = make("section", `jobs-sheet jobs-work${done ? " jobs-report" : ""}`), main = make("div", "jobs-main-side"), head = make("header");
    head.append(make("h3", "", each.topic));
    const line = make("p", "jobs-lead", jobStatus(each) + (done && each.finished ? `. ${missing ? "Last worked on" : "Finished"} ${host.when(new Date(each.finished))}` : "")); line.dataset.jobs = "line"; line.setAttribute("role", "status");
    head.append(line); main.append(head);
    if (!done && each.parts.length) { const bar = make("div", "jobs-bar"); bar.style.setProperty("--done", jobProgress(each).toFixed(3)); head.append(bar); }
    if (each.state === "planning") main.append(make("div", "jobs-planning"), make("p", "pulse-note", "Nothing is sent anywhere until you approve the plan."));
    const actions = make("div", "pulse-actions");
    if (busy || each.state === "planning") actions.append(button("Stop", () => { runner().stop(each.id); if (!job()) select(null); }));
    else {
      if (done && !cameBackEmpty(each)) {
        const copy = button("Copy", () => host.copy(reportMarkdown(each), copy)), word = button("Save as Word", async () => { word.disabled = true; try { const name = await host.saveWord(reportFileName(each), reportMarkdown(each)); if (name) say(`Saved ${name}.`); } catch (error) { say(plainTrouble(error), "error"); } word.disabled = false; });
        actions.append(button("Ask about this", () => { close(); host.attach(reportDocument(each)); }, missing ? "" : "jobs-main"));
        if (each.summary && host.canSpeak()) actions.append(listenButton(each));
        actions.append(word, copy);
      } else if (!done) actions.append(button("Continue", () => runner().resume(each.id), "jobs-main"));
      actions.append(button(confirming === each.id ? "Yes, delete it" : "Delete", () => {
        if (confirming !== each.id) { confirming = each.id; drawn = ""; render(); return; }
        confirming = ""; runner().remove(each.id); select(null); say("Deleted.");
      }));
    }
    if (!done) { if (each.parts.length) { stage.update(each); main.append(stage.root); } if (busy) main.append(make("p", "pulse-note", "The helpers read side by side and take turns to write, because they share her one model. Keep chatting if you like: they stop for you and pick this up again. They work while the app is open, and go on from the last finished answer next time.")); main.append(actions); }
    if (missing) main.append(gapBox(each));
    if (each.summary) { const short = make("div", "jobs-short"); short.append(make("h4", "", missing || busy ? "What she has so far" : "The short answer"), written(each.summary)); main.append(short); }
    if (done) main.append(actions);
    main.append(answers(each)); box.append(main);
    if (done && !cameBackEmpty(each) && each.parts.length < JOB_LIMITS.parts) main.append(askMore(each));
    if (each.sources.length && !busy) box.append(sources(each));
    return box;
  }

  function render() {
    if (!root.open) return;
    renderList(); root.dataset.any = String(runner().jobs.length > 0);
    const each = job();
    // Typing in the plan must survive a redraw, and so must the reader's place.
    const key = each ? JSON.stringify([each, confirming]) : "none", work = each?.state === "running" ? `${each.id}|${each.parts.map(part => `${part.text}${part.note}${part.state === "done"}`).join("|")}|${each.reason}|${each.summary}` : "";
    if (key === drawn) return;
    drawn = key;
    // Only the state of a helper changed: the picture is brought up to date in place, so its light runs on.
    if (work && work === shown) { stage.update(each); const line = ui.body.querySelector("[data-jobs=line]"), how = ui.body.querySelector(".jobs-bar"); if (line) line.textContent = jobStatus(each); how?.style.setProperty("--done", jobProgress(each).toFixed(3)); return; }
    shown = work;
    const top = ui.body.scrollTop, held = ui.body.contains(document.activeElement);
    const page = each ? each.state === "plan" ? renderPlan(each) : renderWork(each) : empty();
    ui.body.replaceChildren(page); seatForm(ui.form, bar, each || narrow.matches && runner().jobs.length ? null : page); stage.place();
    ui.body.scrollTop = top;
    if (held) ui.body.focus({ preventScroll: true });
  }
  const empty = () => startPage(root.ownerDocument, { picture: "jobs", title: "Give her something big", words: "Name a topic and go on with your day. Her helpers read the web side by side, check each other, and write you a report.", steps: STEPS,
    ideas: IDEAS.map(idea => ({ ...idea, act: () => { ui.topic.value = inLanguage(idea.title); ui.topic.focus(); } })) });
  function select(id) { if (id !== selected) { rows = []; confirming = ""; wanted = { question: "", search: "", own: false }; if (reading) host.hush(); ui.body.scrollTop = 0; } selected = id; drawn = ""; root.dataset.picked = String(!!id); render(); }

  function begin(topic, { deeper = false } = {}) {
    const made = runner().plan(topic, { quick: !host.modelReady(), deeper });
    if (!made.ok) { say(made.reason, /Aegis/.test(made.reason) ? "aegis" : "error"); return made; }
    ui.topic.value = ""; say(""); select(made.job.id);
    return made;
  }
  function open(id) {
    if (!root.open) root.showModal();
    say(host.problem());
    select(id ?? selected ?? runner().jobs[0]?.id ?? null);
    if (!selected) ui.topic.focus(); else ui.body.focus({ preventScroll: true });
  }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", event => { event.preventDefault(); if (begin(ui.topic.value).ok) ui.body.focus(); });
  ui.close.addEventListener("click", close);
  $("back").addEventListener("click", () => select(null)); ui.new.addEventListener("click", () => { select(null); ui.topic.focus(); });
  root.addEventListener("close", () => { if (reading) host.hush(); }); narrow.addEventListener("change", () => { drawn = ""; render(); });
  return Object.freeze({ open, close, begin, render,
    /** What the owner changed on the plan and did not send yet, or null. */
    edited: id => rows.length && rows.job === id ? { rows: rows.map(row => ({ ...row })), check } : null,
    /** The plan was changed in the chat: it is drawn anew. */
    redraw() { rows = []; drawn = ""; render(); }, get isOpen() { return root.open; } });
}
