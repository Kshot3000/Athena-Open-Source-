/**
 * LONG-JOBS-1: the "Long jobs" view. The plan the owner approves, the work
 * as it happens, and the finished report with its sources. It shows what the
 * runner says is true and nothing else.
 */
import { JOB_LIMITS, cameBackEmpty, jobProgress, jobStatus, reportDocument, reportFileName, reportMarkdown } from "./jobs.mjs";
import { CHECKER, helperName } from "./job-team.mjs";
import { renderMarkdown } from "./markdown.mjs";

const PART_WORDS = { waiting: "Waiting", searching: "Searching", reading: "Reading", ready: "Waiting to write", writing: "Writing", checking: `${CHECKER} is checking`, fixing: "Rewriting", done: "Done", failed: "Not answered" };

export function createJobsView(root, host) {
  const $ = name => root.querySelector(`[data-jobs="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["form", "topic", "go", "status", "list", "body", "close"].map(name => [name, $(name)]));
  let selected = null, drawn = "", rows = [], confirming = "", check = true;
  const runner = () => host.runner();
  const job = () => runner().jobs.find(each => each.id === selected);
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };

  function renderList() {
    ui.list.replaceChildren(...runner().jobs.map(each => {
      const row = make("li"), pick = button("", () => select(each.id), "jobs-pick");
      pick.dataset.job = each.id; pick.dataset.state = each.state;
      pick.setAttribute("aria-pressed", String(each.id === selected));
      pick.style.setProperty("--done", jobProgress(each).toFixed(3));
      const words = make("span");
      words.append(make("strong", "", each.topic), make("small", "", jobStatus(each)));
      pick.append(make("i", "jobs-dial"), words);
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
    for (const node of nodes) node.replaceWith(...node.data.split(/(\[\d+(?:, \d+)*\])/).flatMap(bit => /^\[\d/.test(bit)
      ? bit.match(/\d+/g).map(n => {
        const cite = button(n, () => { const row = root.querySelector(`[data-source="${n}"]`); row?.scrollIntoView({ block: "center", behavior: host.motion() ? "smooth" : "auto" }); row?.focus({ preventScroll: true }); }, "pulse-cite");
        cite.setAttribute("aria-label", `Go to source ${n}`);
        return cite;
      }) : [bit]));
    return box;
  }

  function renderPlan(each) {
    const box = make("section", "jobs-sheet"), list = make("ol", "jobs-plan");
    if (!rows.length || rows.job !== each.id) { rows = each.parts.map(({ question, search }) => ({ question, search })); rows.job = each.id; }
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
        item.append(fields, drop);
        return item;
      }));
      add.hidden = rows.length >= JOB_LIMITS.parts;
      if (focusAt >= 0) list.children[focusAt]?.querySelector("input").focus();
    };
    const add = button("Add a question", () => { rows.push({ question: "", search: "" }); draw(rows.length - 1); });
    const start = web => { const refused = runner().approve(each.id, rows, { web, check }); if (refused) problem.textContent = refused; else { rows = []; render(); ui.body.focus(); } };
    const second = make("label", "jobs-check"), tick = make("input");
    tick.type = "checkbox"; tick.checked = check;
    tick.addEventListener("change", () => { check = tick.checked; });
    second.append(tick, make("span", "", `${CHECKER} checks every answer against the pages it came from. It takes longer and catches more mistakes.`));
    const actions = make("div", "pulse-actions");
    actions.append(button("Start", () => start(true), "jobs-main"), button("Start without the web", () => start(false)), add, button("Discard", () => { runner().remove(each.id); select(null); }));
    box.append(make("h3", "", each.topic), make("p", "jobs-lead", "One helper for each question. Change anything you like, then send them out."), list, second, problem, actions,
      make("p", "pulse-note", `Starting sends exactly these searches to DuckDuckGo, or to Wikipedia if it does not answer. Each helper then opens up to ${JOB_LIMITS.pagesPerPart + 1} of the pages their search returned. Nothing else about you is sent.`));
    draw(-1);
    return box;
  }

  function renderWork(each) {
    const box = make("section", "jobs-sheet"), done = each.state === "done";
    box.append(make("h3", "", each.topic));
    const line = make("p", "jobs-lead", jobStatus(each) + (done && each.finished ? `. Finished ${host.when(new Date(each.finished))}` : "")); line.dataset.jobs = "line";
    box.append(line);
    if (!done && each.parts.length) { const bar = make("div", "jobs-bar"); bar.style.setProperty("--done", jobProgress(each).toFixed(3)); box.append(bar); }
    if (each.state === "running" || each.state === "planning") box.append(make("p", "pulse-note", each.state === "planning" ? "Nothing is sent anywhere until you approve the plan."
      : "The helpers read side by side and take turns to write, because they share her one model. Keep chatting if you like: they stop for you and pick this up again. They work while the app is open, and go on from the last finished answer next time."));
    if (each.summary) { const short = make("div", "jobs-short"); short.append(make("h4", "", "The short answer"), written(each.summary)); box.append(short); }
    const parts = make("ol", "jobs-parts");
    for (const part of each.parts) {
      const item = make("li"); item.dataset.state = part.state;
      const head = make("h4", "", part.question), helper = make("p", "jobs-helper");
      helper.append(make("strong", "", helperName(each.parts.indexOf(part))), make("small", "", part.state === "reading" && part.at ? `Reading ${part.at}` : PART_WORDS[part.state]));
      item.append(helper, head);
      if (part.text) item.append(written(part.text));
      if (part.unmatched.length) item.append(make("p", "jobs-flag", `Not found in the pages she read: ${part.unmatched.join(", ")}. Check ${part.unmatched.length === 1 ? "this figure" : "these figures"}.`));
      if (part.doubts.length) item.append(make("p", "jobs-flag", `${CHECKER} found no support in the sources for: ${part.doubts.map(words => `“${words.replace(/\s*\[[\d,\s]+\]/g, "")}”`).join(" ")}`));
      else if (part.sent.length) item.append(make("p", "pulse-note", `${CHECKER} sent this back once. ${part.sent.length === 1 ? "One statement" : `${part.sent.length} statements`} had no support in the sources and ${part.sent.length === 1 ? "was" : "were"} corrected or taken out.`));
      if (part.note) item.append(make("p", "pulse-note", part.note));
      parts.append(item);
    }
    box.append(parts);
    if (each.sources.length) {
      const list = make("ol", "jobs-sources");
      for (const source of each.sources) {
        const item = make("li"); item.dataset.source = String(source.n); item.tabIndex = -1; item.value = source.n;
        const page = button("Open the page", () => host.page(source.url)); page.setAttribute("aria-label", `Open the page: ${source.title}`);
        const words = make("div"); words.append(make("strong", "", source.title), make("small", "", `${new URL(source.url).hostname}${source.opened ? "" : ", search preview only"}`));
        item.append(words, page); list.append(item);
      }
      box.append(make("h4", "", "Sources"), list);
    }
    const actions = make("div", "pulse-actions"), failed = each.parts.some(part => part.state === "failed");
    if (["running", "planning"].includes(each.state)) actions.append(button("Stop", () => { runner().stop(each.id); if (!job()) select(null); }));
    else {
      if (cameBackEmpty(each)) actions.append(button("Try again", () => runner().retry(each.id), "jobs-main"), button("Answer without the web", () => runner().retry(each.id, { web: false })));
      else if (done) {
        const copy = button("Copy", () => host.copy(reportMarkdown(each), copy));
        actions.append(button("Ask about this", () => { close(); host.attach(reportDocument(each)); }, "jobs-main"), copy,
          button("Save as a file", async () => { const said = await host.saveFile(reportFileName(each), reportMarkdown(each)); say(said.text, said.ok ? "" : "error"); }));
        if (failed) actions.append(button("Try the missing ones again", () => runner().retry(each.id)));
      } else actions.append(button("Continue", () => runner().resume(each.id), "jobs-main"));
      actions.append(button(confirming === each.id ? "Yes, delete it" : "Delete", () => {
        if (confirming !== each.id) { confirming = each.id; drawn = ""; render(); return; }
        confirming = ""; runner().remove(each.id); select(null); say("Deleted.");
      }));
    }
    (box.querySelector(":scope > .pulse-note") ?? line).after(actions);
    return box;
  }

  function render() {
    if (!root.open) return;
    renderList();
    const each = job();
    // Typing in the plan must survive a redraw, and so must the reader's place.
    const key = each ? JSON.stringify([each, confirming]) : "none";
    if (key === drawn) return;
    drawn = key;
    const top = ui.body.scrollTop, held = ui.body.contains(document.activeElement);
    ui.body.replaceChildren(each ? each.state === "plan" ? renderPlan(each) : renderWork(each) : empty());
    ui.body.scrollTop = top;
    if (held) ui.body.focus({ preventScroll: true });
  }
  function empty() {
    const box = make("section", "jobs-sheet jobs-empty");
    box.append(make("h3", "", "Give her something big"), make("p", "jobs-lead", "Name a topic. She splits it between helpers, you approve the searches, and they read, write and check each other until the report is done."));
    const ideas = make("div", "pulse-actions");
    for (const idea of ["The best e-bikes for steep hills", "What a heat pump really costs to run", "Five days in Lisbon with kids"]) ideas.append(button(idea, () => { ui.topic.value = idea; ui.topic.focus(); }));
    box.append(ideas);
    return box;
  }
  function select(id) { if (id !== selected) { rows = []; confirming = ""; ui.body.scrollTop = 0; } selected = id; drawn = ""; root.dataset.picked = String(!!id); render(); }

  function begin(topic) {
    const made = runner().plan(topic, { quick: !host.modelReady() });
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
  $("back").addEventListener("click", () => select(null));
  return Object.freeze({ open, close, begin, render, get isOpen() { return root.open; } });
}
