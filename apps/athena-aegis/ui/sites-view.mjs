/**
 * SITE-USE-1: the "Websites" view. What she will do, every step as she does
 * it, and the card when a step needs the owner. Layout is jobs.css.
 */
import { SITE_LIMITS, siteAddress } from "./site-rules.mjs";
import { renderMarkdown } from "./markdown.mjs";
import { seatForm, startPage } from "./start-page.mjs";
import { inLanguage } from "./language.mjs";
import { searchGoesTo } from "./search-service.mjs";
import { plainTrouble } from "./trouble.mjs";

const STATE = { plan: "Waiting for you to start", finding: "Looking for shops", running: "Working", asking: "Needs you", stopped: "Stopped", done: "Finished" };
const IDEAS = [
  { title: "Compare prices for a cast iron pan", line: "Two shops side by side, shipping included", icon: "search" },
  { title: "Find a table for two on Friday at 7", line: "She asks you before she books it", icon: "calendar" },
  { title: "Find out when the library is open", line: "She looks it up and tells you", icon: "read" },
];
const STEPS = ["You say what you need", "She works in a window you can watch", "She asks before anything is sent or bought", "You get the answer"];
/** A small picture for each kind of step, by the words the runner uses for it. */
const STEP_ICONS = [[/^(?:Opened|Went|Searched|Scrolled|Turned)/, "web"], [/^(?:Typed|Chose)/, "write"], [/^(?:Ticked|Pressed)/, "checker"], [/^(?:Asked you|You )/, "voice"]];
export const stepIcon = line => /, with your yes$/.test(line) ? "aegis" : STEP_ICONS.find(([words]) => words.test(line))?.[1] ?? "float";
const LEG = { waiting: "Next", running: "Working here", done: "Done", stuck: "Not finished" };

export function createSitesView(root, host) {
  const $ = name => root.querySelector(`[data-sites="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  // NO-SLIP-1: a lot of work goes with this one, so it takes a second press, as in Long jobs.
  const sureButton = act => { let back = 0; const node = button("Delete", () => { if (back) { clearTimeout(back); act(); return; } node.textContent = "Yes, delete it"; back = setTimeout(() => { back = 0; if (node.isConnected) node.textContent = "Delete"; }, 6000); }); return node; };
  const ui = Object.fromEntries(["form", "topic", "status", "list", "body", "close", "new"].map(name => [name, $(name)]));
  let selected = null, drawn = "", draft = null;
  const bar = root.querySelector(".pulse-bar"), narrow = root.ownerDocument.defaultView.matchMedia("(max-width:760px)");
  const runner = () => host.runner(), picked = () => runner().tasks.find(each => each.id === selected);
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };

  function renderList() {
    ui.list.replaceChildren(...runner().tasks.map(task => {
      const row = make("li"), pick = button("", () => select(task.id), "jobs-pick"), words = make("span");
      pick.dataset.state = task.state === "asking" ? "running" : task.state; pick.setAttribute("aria-pressed", String(task.id === selected));
      const over = task.legs.filter(leg => ["done", "stuck"].includes(leg.state)).length;
      pick.style.setProperty("--done", task.state === "done" ? 1 : (over / Math.max(1, task.legs.length)).toFixed(3));
      words.append(make("strong", "", task.task || "A website task"), make("small", "", `${STATE[task.state]}${task.legs.length ? `. ${task.legs.map(leg => leg.site).join(", ")}` : ""}`));
      pick.append(make("i", "jobs-dial shop-site"), words); row.append(pick);
      return row;
    }));
  }

  function field(label, node, note) {
    const box = make("label", "sites-field"); box.append(make("span", "", label), node);
    if (note) box.append(make("small", "", note));
    return box;
  }
  function renderPlan(task) {
    if (draft?.id !== task.id) draft = { id: task.id, task: task.task, details: "", sites: task.legs.map(leg => leg.address), given: task.legs.length };
    // Sites she looked up arrive after the form was drawn.
    if (task.legs.length !== draft.given) { draft.sites = task.legs.map(leg => leg.address); draft.given = task.legs.length; }
    const box = make("section", "jobs-sheet"), problem = make("p", "jobs-problem"); problem.setAttribute("role", "alert");
    const what = make("textarea"), details = make("textarea"), where = make("textarea");
    what.value = draft.task; what.maxLength = SITE_LIMITS.task; what.rows = 2;
    details.value = draft.details; details.maxLength = SITE_LIMITS.details; details.rows = 2; details.placeholder = "Dates, sizes, names, a phone number for the booking";
    where.value = draft.sites.join("\n"); where.rows = Math.max(1, Math.min(4, draft.sites.length || 1)); where.placeholder = "example.com"; where.spellcheck = false; where.autocapitalize = "off";
    what.addEventListener("input", () => { draft.task = what.value; }); details.addEventListener("input", () => { draft.details = details.value; });
    where.addEventListener("input", () => { draft.sites = where.value.split(/[\n,\s]+/).filter(Boolean); });
    const actions = make("div", "pulse-actions");
    const start = button("Start", () => { const refused = runner().start(task.id, draft); if (refused) problem.textContent = refused; else { draft = null; host.show(); render(); ui.body.focus(); } }, "jobs-main");
    const find = button("Find websites for me", async () => {
      find.disabled = true; problem.textContent = "";
      try { if (!await runner().suggest(task.id, draft.task.slice(0, 100))) problem.textContent = "Nothing came back for that search. Name a website yourself."; }
      catch (error) { problem.textContent = plainTrouble(error); }
      find.disabled = false;
    });
    actions.append(start, find, button("Discard", () => { runner().remove(task.id); select(null); }));
    const sheet = make("div", "sites-plan");
    sheet.append(field("What should she do?", what), field("Websites, one per line", where), field("Anything she needs to know (optional)", details, "She types only what is written here or in the task. This is not kept afterwards."));
    box.append(make("h3", "", "Use a website"), make("p", "jobs-lead", "She works in a window of her own, so you can watch every step. She stops for your yes before anything is sent, booked or bought."),
      sheet, problem, actions, make("p", "pulse-note", `Passwords, card numbers and codes are always yours to type, in the website window. “Find websites for me” sends the task as a search to ${searchGoesTo()}.`));
    return box;
  }

  function renderCard(task) {
    const card = task.card, box = make("section", "sites-card"), reply = what => runner().answer(task.id, what), actions = make("div", "pulse-actions");
    box.dataset.kind = card.kind; box.setAttribute("role", "alertdialog"); box.setAttribute("aria-label", card.title);
    box.append(make("h4", "", card.title), make("p", "", card.reason));
    if (card.address) box.append(make("p", "sites-address", card.address));
    if (card.fields?.length) {
      const list = make("dl", "sites-filled");
      for (const each of card.fields) list.append(make("dt", "", each.label || "No name"), make("dd", "", each.value));
      box.append(make("p", "sites-caption", "What the form says now"), list);
    }
    if (card.kind === "question") {
      const form = make("form", "sites-reply"), input = make("input"); input.maxLength = 300; input.setAttribute("aria-label", card.title);
      const send = make("button", "jobs-main", "Tell her"); send.type = "submit";
      form.append(input, send, button("Skip", () => reply("skip")), button("Show the window", () => host.show()));
      form.addEventListener("submit", event => { event.preventDefault(); if (input.value.trim()) reply(input.value.trim()); });
      box.append(form);
    } else if (card.kind === "hand") actions.append(button("Show the window", () => host.show(), "jobs-main"), button("I did it, go on", () => reply("done")), button("Skip this", () => reply("skip")));
    else actions.append(button(card.yes, () => reply("yes"), "jobs-main"), button(card.no, () => reply("no")), button("Show the window", () => host.show()));
    if (actions.children.length) box.append(actions);
    return box;
  }
  function renderWork(task) {
    const box = make("section", "jobs-sheet sites-work"), busy = ["running", "asking"].includes(task.state);
    box.append(make("h3", "", task.task), make("p", "jobs-lead", busy ? (task.reason || STATE[task.state]) : `${STATE[task.state]}${task.reason ? `. ${task.reason}` : ""}`));
    if (task.card) box.append(renderCard(task));
    const actions = make("div", "pulse-actions");
    if (busy) actions.append(button("Stop", () => runner().stop(task.id)), ...(task.card ? [] : [button("Show the window", () => host.show())]));
    else {
      if (task.answer) { const copy = button("Copy", () => host.copy(task.answer, copy)); actions.append(copy); }
      actions.append(button("Do it again", () => { const again = runner().plan(task.task, task.legs.map(leg => leg.address)); select(again.id); }), sureButton(() => { runner().remove(task.id); select(null); say("Deleted."); }));
    }
    if (task.answer) {
      const short = make("div", "jobs-short"), words = make("div", "jobs-words md"); words.append(renderMarkdown(document, task.answer)); short.append(make("h4", "", task.legs.length > 1 ? "Side by side" : "What she found"), words);
      if (task.unmatched.length) short.append(make("p", "jobs-flag", `Not on the pages she saw: ${task.unmatched.join(", ")}. Check ${task.unmatched.length === 1 ? "this figure" : "these figures"}.`));
      box.append(short);
    }
    box.append(actions);
    const legs = make("ol", "sites-legs");
    for (const leg of task.legs) {
      const item = make("li", "sites-leg"), top = make("header"), working = leg.state === "running" && busy, halted = task.state === "stopped" && ["running", "waiting"].includes(leg.state), log = make("ol", working ? "sites-steps at-work" : "sites-steps");
      item.dataset.state = working ? "running" : halted ? "halted" : leg.state;
      const badge = make("i", "sites-badge", leg.site.replace(/^www\./, "").slice(0, 1)); badge.setAttribute("aria-hidden", "true");
      top.append(badge, make("strong", "", leg.site), make("small", "", LEG[halted ? "stuck" : leg.state] ?? "")); item.append(top);
      if (task.legs.length > 1 && leg.answer) { const words = make("div", "jobs-words md"); words.append(renderMarkdown(document, leg.answer)); item.append(words); }
      if (leg.state === "stuck" && leg.reason) item.append(make("p", "jobs-flag", leg.reason));
      log.append(...leg.log.map(line => { const step = make("li"), glyph = make("span", "start-glyph"), icon = stepIcon(line); glyph.style.setProperty("--icon", `url(./assets/olympus/${icon === "aegis" ? "aegis" : `app-${icon}`}.svg)`); if (icon === "aegis") step.dataset.yes = "true"; step.append(glyph, make("span", "", line)); return step; }));
      if (leg.log.length && busy) item.append(log);
      else if (leg.log.length) { const fold = make("details", "shop-made"); fold.open = task.legs.length === 1; fold.append(make("summary", "", leg.log.length === 1 ? "What she did: 1 step" : `What she did: ${leg.log.length} steps`), log); item.append(fold); }
      legs.append(item);
    }
    box.append(legs);
    return box;
  }
  const empty = () => startPage(root.ownerDocument, { picture: "sites", title: "Send her to a website", words: "She looks things up, compares prices and fills in forms, one step at a time where you can see it.",
    ideas: IDEAS.map(idea => ({ ...idea, act: () => { ui.topic.value = inLanguage(idea.title); ui.topic.focus(); } })), steps: STEPS });
  function render() {
    if (!root.open) return;
    renderList(); root.dataset.any = String(runner().tasks.length > 0); ui.new.hidden = !selected;
    const task = picked(), key = task ? JSON.stringify(task) : "none";
    if (key === drawn) return;
    const asking = task?.card && !JSON.parse(drawn.startsWith("{") ? drawn : "{}").card;
    drawn = key;
    const top = ui.body.scrollTop, held = ui.body.contains(document.activeElement);
    const page = task ? task.state === "plan" ? renderPlan(task) : renderWork(task) : empty();
    ui.body.replaceChildren(page); seatForm(ui.form, bar, task || narrow.matches && runner().tasks.length ? null : page);
    ui.body.scrollTop = asking ? 0 : top;
    if (asking) (ui.body.querySelector(".sites-reply input") ?? ui.body).focus({ preventScroll: true });
    else if (held) ui.body.focus({ preventScroll: true });
  }
  function select(id) { if (id !== selected) { draft = null; ui.body.scrollTop = 0; } selected = id; drawn = ""; root.dataset.picked = String(!!id); render(); }
  function open(id) {
    if (!root.open) root.showModal();
    say(host.available() ? "" : "Using websites works in the Windows app.");
    select(id ?? runner().current?.id ?? selected ?? runner().tasks[0]?.id ?? null);
    if (!selected) ui.topic.focus(); else ui.body.focus({ preventScroll: true });
  }
  function begin(task, sites) { const made = runner().plan(task, sites); ui.topic.value = ""; open(made.id); return made; }
  /** SHOP-TALK-1: "start", said in the chat: what stands in the plan now, as if Start was pressed. @returns what is wrong, or "" */
  function start(task) { open(task.id); const refused = runner().start(task.id, draft?.id === task.id ? draft : { task: task.task, details: "", sites: task.legs.map(leg => leg.address) }); if (!refused) { draft = null; host.show(); render(); } return refused; }
  const close = () => { if (root.open) root.close(); };
  ui.form.addEventListener("submit", event => {
    event.preventDefault();
    const said = ui.topic.value.trim();
    if (said) begin(said, [...new Set(said.split(/\s+/).map(word => word.replace(/[,;.?!]+$/, "")).filter(word => /\.[a-z]{2,}/i.test(word)).map(siteAddress).filter(Boolean))].slice(0, SITE_LIMITS.sites));
  });
  ui.close.addEventListener("click", close);
  $("back").addEventListener("click", () => select(null));
  ui.new.addEventListener("click", () => { select(null); ui.topic.focus(); });
  narrow.addEventListener("change", () => { drawn = ""; render(); });
  $("forget").addEventListener("click", async () => { try { await host.forget(); say("Its cookies and sign-ins are cleared."); } catch (error) { say(plainTrouble(error), "error"); } });
  return Object.freeze({ open, close, begin, start, render, get isOpen() { return root.open; } });
}
