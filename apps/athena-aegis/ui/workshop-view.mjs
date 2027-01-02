/**
 * WORKSHOP-1: the "Workshop" view. The code appears as she writes it, then
 * the working app takes its place. Layout is jobs.css and workshop.css.
 */
import { KINDS, WORKSHOP_LIMITS, changedLines, draftOf, fileNameOf } from "./workshop.mjs";
import { createPreview, createSandbox, keepInSight } from "./workshop-sandbox.mjs";
import { paintCode } from "./answer-type.mjs";
import { seatForm, startPage } from "./start-page.mjs";
import { inLanguage } from "./language.mjs";
import { packAddon } from "./addons.mjs";
import { plainTrouble } from "./trouble.mjs";
import { ghostLines } from "./ghost-lines.mjs";
import { fileThing } from "./pc-work.mjs";

const STATE = { queued: "Waiting", writing: "Writing it", testing: "Trying it out", fixing: "Fixing a problem", ready: "Ready", unsure: "Has a problem", failed: "Not made", stopped: "Stopped" };
const IDEAS = [
  { title: "A tip calculator", line: "Splits the bill between friends", icon: "list", ask: "Make a tip calculator app that splits the bill" },
  { title: "A memory card game", line: "Flip the pairs, count the moves", icon: "chess", ask: "Make a memory card game" },
  { title: "A workout timer", line: "Work, rest and rounds, with a sound", icon: "reminders", ask: "Make a workout timer with work, rest and rounds" },
  { title: "A packing list", line: "Tick things off, kept for next time", icon: "lists", ask: "Make a packing list app that remembers what I ticked" },
  { title: "A quiz about the planets", line: "Ten questions and a score", icon: "solar", ask: "Make a quiz about the planets with ten questions and a score" },
  { title: "A Python script", line: "Lists the first 20 prime numbers", icon: "workshop", ask: "Write a Python script that lists the first 20 prime numbers", kind: "python" },
];
const STEPS = ["You say what you want", "She writes it in front of you", "She presses every button to test it", "You use it here or save it"];
const SIZES = { phone: "Phone", tablet: "Tablet", full: "Full width" };
const TRACK = { queued: 0, writing: 0, testing: 1, fixing: 1 };

export function createWorkshopView(root, host) {
  const $ = name => root.querySelector(`[data-shop="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  /** SHOP-THINGS-1: a file to press, with what it is in front of its name. */
  const fileButton = (text, name, act, className = "") => { const node = button(text, act, `shop-file ${className}`.trim()); node.prepend(fileThing(root.ownerDocument, name)); return node; };
  // NO-SLIP-1: a lot of work goes with this one, so it takes a second press, as in Long jobs.
  const sureButton = act => { let back = 0; const node = button("Delete", () => { if (back) { clearTimeout(back); act(); return; } node.textContent = "Yes, delete it"; back = setTimeout(() => { back = 0; if (node.isConnected) node.textContent = "Delete"; }, 6000); }); return node; };
  const ui = Object.fromEntries(["form", "topic", "kind", "status", "list", "body", "close", "new"].map(name => [name, $(name)]));
  let selected = null, drawn = "", box = null, fit = null, playing = "", showCode = false, sharing = false, wanted = "", bench = null, size = "full";
  const bar = root.querySelector(".pulse-bar"), narrow = root.ownerDocument.defaultView.matchMedia("(max-width:760px)");
  const shop = () => host.shop(), picked = () => shop().find(selected);
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };
  const save = async (name, bytes) => { try { const saved = await host.save(name, bytes); if (saved) say(`Saved ${saved}.`); } catch (error) { say(plainTrouble(error), "error"); } };
  const endPlay = () => { fit?.close(); box?.close(); box = fit = null; playing = ""; };

  function renderList() {
    ui.list.replaceChildren(...shop().projects.map(project => {
      const row = make("li"), pick = button("", () => select(project.id), "jobs-pick"), words = make("span"), busy = shop().busy(project);
      pick.dataset.state = busy ? "running" : project.state === "ready" ? "done" : "stopped"; pick.setAttribute("aria-pressed", String(project.id === selected));
      pick.style.setProperty("--done", { queued: .05, writing: .35, testing: .7, fixing: .8 }[project.state] ?? 1);
      words.append(make("strong", "", project.name), make("small", "", busy || project.state !== "ready" ? STATE[project.state] : KINDS[project.kind].name));
      pick.append(make("i", `jobs-dial shop-kind${project.kind === "app" ? "" : " shop-script"}`), words); row.append(pick);
      return row;
    }));
  }
  /** Her files, given to a script. They are read here and never kept. */
  function fileRow(project) {
    const row = make("div", "shop-files"), input = make("input"); input.type = "file"; input.multiple = true; input.hidden = true; input.accept = ".csv,.tsv,.txt,.json,.md,.log,.xml,.html,text/*";
    input.addEventListener("change", async () => {
      for (const file of [...input.files].slice(0, WORKSHOP_LIMITS.files)) {
        if (file.size > WORKSHOP_LIMITS.fileBytes) { say(`${file.name} is over 2 MB.`, "error"); continue; }
        project.files = [...project.files.filter(each => each.name !== file.name), { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }].slice(-WORKSHOP_LIMITS.files);
      }
      drawn = ""; render();
    });
    row.append(input, button("Add a file for it to read", () => input.click()));
    for (const file of project.files) { const drop = fileButton(`${file.name} ×`, file.name, () => { project.files = project.files.filter(each => each !== file); drawn = ""; render(); }); drop.setAttribute("aria-label", `Remove ${file.name}`); row.append(drop); }
    return row;
  }
  /** ADDON-1: the same app as a file other people can add. */
  function shareForm(project) {
    const form = make("form", "shop-share"), values = {}, problem = make("p", "jobs-problem"); problem.setAttribute("role", "alert");
    for (const [key, label, value, most] of [["name", "Name", project.name, 40], ["about", "What it does, in one line", "", 160], ["author", "Made by (everyone who adds it can see this)", "", 60]]) {
      const box = make("label", "sites-field"), input = make("input"); input.value = value; input.maxLength = most; input.required = true; values[key] = input; box.append(make("span", "", label), input); form.append(box);
    }
    const send = make("button", "jobs-main", "Save the add-on"), actions = make("div", "pulse-actions"); send.type = "submit"; actions.append(send, button("Cancel", () => { sharing = false; drawn = ""; render(); }));
    form.append(make("p", "pulse-note", "This saves one file with the MIT license. Send it to a friend, or offer it for the public list as docs/ADDONS.md on the project page explains. What you typed into the app is not in it."), problem, actions);
    form.addEventListener("submit", event => { event.preventDefault(); try { const file = packAddon(project.code, { name: values.name.value, about: values.about.value, author: values.author.value }); void save(`${/"id": "([^"]+)"/.exec(file)[1]}.html`, new TextEncoder().encode(file)); } catch (error) { problem.textContent = plainTrouble(error); } });
    return form;
  }
  const LANGUAGE = { app: "xml", python: "python", javascript: "javascript" };
  function outputBox(text, label) { const pre = make("pre", "shop-code shop-output"); pre.tabIndex = 0; pre.setAttribute("aria-label", label); pre.append(make("code", "", text)); return pre; }
  /** Code with its line numbers and colors. `write` may be called for every few words. */
  function codeBox(kind, label) {
    const pre = make("pre", "shop-code"), numbers = make("span", "shop-lines"), code = make("code"); let shown = "", painted = 0;
    pre.tabIndex = 0; pre.setAttribute("aria-label", label); numbers.setAttribute("aria-hidden", "true"); pre.append(numbers, code);
    return { root: pre, write(text) {
      if (text === shown) return;
      const low = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 60, now = performance.now();
      // Between two paintings the new words are simply put at the end.
      if (now - painted > 350 || !text.startsWith(shown)) { code.textContent = text; paintCode(code, text, LANGUAGE[kind]); painted = performance.now(); } else code.append(text.slice(shown.length));
      const lines = text.split("\n").length; if (numbers.dataset.last !== String(lines)) { numbers.dataset.last = String(lines); numbers.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n"); }
      shown = text; if (low) pre.scrollTop = pre.scrollHeight;
    },
    /** A change to it: what goes and what comes, marked at the edge. */
    change(rows) {
      shown = "\0"; numbers.dataset.last = ""; numbers.textContent = rows.map(({ sign }) => ({ "-": "−", "+": "+" })[sign] ?? " ").join("\n");
      code.replaceChildren(...rows.map(({ sign, line }) => make("span", sign === "-" ? "shop-out" : sign ? "shop-in" : "", `${line}\n`))); pre.scrollTop = pre.scrollHeight;
    } };
  }

  /** While she works: what she writes, and beside it the page as it takes shape. */
  function createBench(project) {
    const app = project.kind === "app", sheet = make("section", "jobs-sheet shop-sheet"), name = make("h3"), lead = make("p", "jobs-lead shop-busy"), track = make("ol", "start-steps shop-track"), grid = make("div", "shop-build"), log = make("ol", "sites-log"), actions = make("div", "pulse-actions");
    const code = codeBox(project.kind, "The code as she writes it"), output = outputBox("", "What it prints"), pane = make("div", "shop-shape"), stage = make("div", "shop-shape-stage");
    lead.setAttribute("role", "status"); track.append(...["Writing", "Trying it out", "Ready"].map(step => make("li", "", step)));
    pane.append(make("small", "", "Taking shape"), stage); stage.setAttribute("aria-hidden", "true"); stage.inert = true; pane.append(make("i", "shop-try")); pane.hidden = true;
    // SHOP-WAIT-1: before her first line comes, lines of light write themselves on the same screen. No words, so nothing is made up.
    const wait = make("div", "shop-code shop-wait"); wait.append(ghostLines(document, "code"));
    actions.append(button("Stop", () => shop().stop(project.id)));
    grid.append(code.root, wait); if (app) grid.append(pane);
    sheet.append(name, lead, track, grid, actions, log);
    const preview = app ? createPreview(stage, { address: host.address, seen: () => { pane.hidden = false; grid.dataset.shape = "true"; } }) : null;
    // A change starts from the page as it is.
    if (project.code) code.write(project.code);
    if (app && project.code) preview.show(draftOf(project.code));
    const own = { id: project.id, root: sheet, close: () => preview?.close(), type() {
      if (project.state === "testing" && !app) { output.firstChild.textContent = project.output; output.classList.toggle("shop-silent", !project.output); output.scrollTop = output.scrollHeight; return; }
      if (!project.live) return;
      const rows = project.code ? changedLines(project.live) : null;
      // The first words can come between two redraws of the screen.
      code.root.hidden = false; wait.hidden = true; if (rows) code.change(rows); else { code.write(project.live); preview?.show(draftOf(project.live)); }
    }, update() {
      name.textContent = project.name; lead.textContent = project.reason || STATE[project.state]; sheet.dataset.state = project.state;
      [...track.children].forEach((step, at) => { step.dataset.at = at < TRACK[project.state] ? "past" : at === TRACK[project.state] ? "now" : "next"; });
      const running = project.state === "testing" && !app; code.root.hidden = !project.live && !project.code; wait.hidden = !code.root.hidden || running; if (running !== output.isConnected) { if (running) code.root.after(output); else output.remove(); }
      log.replaceChildren(...project.log.slice(-6).map(line => make("li", "", line)));
      own.type();
    } };
    own.update();
    return own;
  }

  function tools(project) {
    const row = make("div", "shop-tools"), sizes = make("div", "shop-sizes"), stage = () => ui.body.querySelector(".shop-stage");
    sizes.setAttribute("role", "group"); sizes.setAttribute("aria-label", "How wide the app is");
    for (const [key, label] of Object.entries(SIZES)) { const pick = button(label, () => { size = key; stage().dataset.size = key; for (const each of sizes.children) each.setAttribute("aria-pressed", String(each === pick)); }); pick.setAttribute("aria-pressed", String(key === size)); sizes.append(pick); }
    const big = button("Make it bigger", () => fill(root.dataset.big !== "true"), "shop-big");
    row.append(sizes, make("span", "shop-title", project.name), button("Start over", () => { playing = ""; play(project, true); }), big);
    return row;
  }
  function fill(on) {
    root.dataset.big = String(on); const big = ui.body.querySelector(".shop-big"); if (big) big.textContent = on ? "Back to the workshop" : "Make it bigger";
    ui.body.scrollTop = 0; if (on) ui.body.querySelector(".workshop-frame")?.focus();
  }
  function renderWork(project) {
    const sheet = make("section", "jobs-sheet shop-sheet"), app = project.kind === "app", actions = make("div", "pulse-actions"), ready = project.state === "ready";
    sheet.append(make("h3", "", project.name), make("p", "jobs-lead", ready ? project.reason || (app ? "Tried out and ready. It runs here, with no internet and no access to your files." : "It ran to the end.") : STATE[project.state]));
    if (["unsure", "failed"].includes(project.state) && project.reason) sheet.append(make("pre", "jobs-flag shop-problem", project.reason));
    const again = ready ? null : button(project.code ? "Try to fix it" : "Try again", () => shop().retry(project.id), "jobs-main");
    if (project.code) {
      if (app) { const stage = make("div", "shop-stage"); stage.dataset.size = size; const device = make("div", "shop-device"); device.append(stage); sheet.append(tools(project), device); }
      else {
        if (project.output.trim()) { const print = make("div", "shop-print"); print.append(outputBox(project.output, "What it printed")); sheet.append(make("h4", "", "What it printed"), print); }
        if (project.made.length) { const row = make("div", "shop-files"); for (const file of project.made) row.append(fileButton(`Save ${file.name}`, file.name, () => save(file.name, file.bytes))); sheet.append(make("h4", "", "Files it made"), row); }
        sheet.append(fileRow(project));
      }
      const form = make("form", "sites-reply shop-change"), input = make("input"), send = make("button", app && ready ? "jobs-main" : "", "Change it"); send.type = "submit";
      input.maxLength = WORKSHOP_LIMITS.ask; input.placeholder = app ? "Make the buttons bigger, add a reset…" : "Sort by date, count the totals…"; input.setAttribute("aria-label", "What to change"); input.value = wanted;
      input.addEventListener("input", () => { wanted = input.value; });
      form.append(input, send);
      form.addEventListener("submit", event => { event.preventDefault(); const refused = shop().change(project.id, input.value); if (refused) say(refused, "error"); else { wanted = ""; say(""); } });
      sheet.append(form);
      if (!app) actions.append(button("Run it again", () => { void shop().run(project.id); }, ready ? "jobs-main" : ""));
      if (again) actions.prepend(again);
      actions.append(button(showCode ? "Hide the code" : "Show the code", () => { showCode = !showCode; drawn = ""; render(); }), button("Save as a file", () => save(fileNameOf(project), new TextEncoder().encode(project.code))));
      if (app && ready) actions.append(button("Share as an add-on", () => { sharing = !sharing; drawn = ""; render(); }));
      if (project.versions.length) actions.append(button("Undo the last change", () => shop().undo(project.id)));
    } else if (again) actions.append(again);
    actions.append(sureButton(() => { endPlay(); shop().remove(project.id); select(null); say("Deleted."); }));
    sheet.append(actions);
    if (showCode && project.code) { const box = codeBox(project.kind, "The code"); box.write(project.code); sheet.append(box.root); }
    if (sharing && app && project.code) sheet.append(shareForm(project));
    if (project.log.length) {
      const made = make("details", "shop-made"), log = make("ol", "sites-log"); made.open = !project.code;
      log.append(...project.log.map(line => make("li", "", line))); made.append(make("summary", "", "How she made it"), log); sheet.append(made);
    }
    return sheet;
  }
  /** The live app. It keeps running while the page around it is redrawn. */
  function play(project, again = false) {
    const stage = ui.body.querySelector(".shop-stage"); if (!stage) return endPlay();
    const key = `${project.id}:${project.code.length}:${project.versions.length}:${project.log.length}`;
    if (!again && box && key === playing) return;
    endPlay(); playing = key;
    box = createSandbox(stage, { address: host.address, on: event => {
      fit?.hear(event);
      // Escape inside the app: out of the big view, or out of the app and back to the page.
      if (event.is === "leave") { if (root.dataset.big === "true") { fill(false); ui.body.querySelector(".shop-big")?.focus(); } else ui.body.focus({ preventScroll: true }); return; }
      if (event.is === "data") shop().keep(project.id, event.data);
      else if (event.is === "file") { const offer = fileButton(`Save ${event.file.name}`, event.file.name, () => { offer.remove(); void save(event.file.name, event.file.bytes); }, "shop-offer"); ui.body.querySelector(".shop-offer")?.remove(); stage.parentElement.after(offer); }
      else if (event.is === "error" && project.state === "ready") { project.state = "unsure"; project.reason = event.text; for (const note of [ui.body.querySelector(".jobs-lead")]) note.textContent = `Something went wrong while it ran: ${event.text}`; say("Use “Try to fix it” below if it stopped working."); offerFix(project); }
    } });
    fit = keepInSight(box, stage); box.show(project.code, project.data);
  }
  function offerFix(project) { const actions = ui.body.querySelector(".pulse-actions"); if (actions && !actions.querySelector(".shop-fix")) actions.prepend(button("Try to fix it", () => shop().retry(project.id), "shop-fix")); renderList(); }
  function empty() {
    return startPage(root.ownerDocument, { picture: "workshop", title: "Have her build something", words: "A small app, a game or a script. She writes it and tries it out in a closed box, with no internet and no access to your files.",
      ideas: IDEAS.map(({ ask, kind = "app", ...idea }) => ({ ...idea, act: () => { ui.topic.value = inLanguage(ask); ui.kind.value = kind; ui.topic.focus(); } })), steps: STEPS });
  }
  function typed(project) { if (root.open && project.id === selected && bench?.id === project.id) bench.type(); }
  const endBench = () => { bench?.close(); bench = null; };
  function render() {
    if (!root.open) return;
    root.dataset.any = String(shop().projects.length > 0); ui.new.hidden = !selected;
    renderList();
    const project = picked(), busy = !!project && shop().busy(project);
    if (busy && bench?.id === project.id) return bench.update();
    // A frame moved in the page starts over, so nothing is redrawn without need.
    const key = project ? JSON.stringify([project.id, project.state, project.reason, project.code.length, project.versions.length, project.log, project.files.length, project.made.length, showCode, sharing]) : "none";
    if (key === drawn) return;
    drawn = key;
    const top = ui.body.scrollTop, held = ui.body.contains(document.activeElement);
    endPlay(); endBench(); if (busy || !project) fill(false);
    if (busy) bench = createBench(project);
    const page = busy ? bench.root : project ? renderWork(project) : empty();
    ui.body.replaceChildren(page); seatForm(ui.form, bar, project || narrow.matches && shop().projects.length ? null : page);
    if (project && project.kind === "app" && !busy) play(project);
    ui.body.scrollTop = top;
    if (held) ui.body.focus({ preventScroll: true });
  }
  function select(id) { if (id !== selected) { wanted = ""; showCode = false; sharing = false; ui.body.scrollTop = 0; } selected = id; drawn = ""; root.dataset.picked = String(!!id); render(); }
  function open(id) {
    if (!root.open) root.showModal();
    say(host.available() ? "" : "Her brain has to be loaded before she can write something new.");
    select(id ?? shop().current?.id ?? selected ?? shop().projects[0]?.id ?? null);
    if (!selected) ui.topic.focus(); else ui.body.focus({ preventScroll: true });
  }
  function begin(kind, ask) { const project = shop().make(kind, ask); if (project) { ui.topic.value = ""; open(project.id); } return project; }
  /** SHOP-TALK-1: what was asked for in words, as if its button was pressed. */
  function does(what, project) {
    if (what === "save") return void save(fileNameOf(project), new TextEncoder().encode(project.code)); open(project.id);
    if (what === "code") { showCode = true; drawn = ""; render(); ui.body.querySelector("[aria-label=\"The code\"]")?.scrollIntoView({ block: "nearest" }); } if (what === "big") fill(true);
  }
  const close = () => { if (root.open) root.close(); };
  // "close" arrives late: when the view was opened again meanwhile, what runs now stays.
  root.addEventListener("close", () => { if (root.open) return; endPlay(); endBench(); fill(false); drawn = ""; });
  root.addEventListener("cancel", event => { if (root.dataset.big !== "true") return; event.preventDefault(); event.stopImmediatePropagation(); fill(false); }, true);
  narrow.addEventListener("change", () => { drawn = ""; render(); });
  ui.new.addEventListener("click", () => { select(null); ui.topic.focus(); });
  ui.form.addEventListener("submit", event => { event.preventDefault(); try { begin(ui.kind.value, ui.topic.value); } catch (error) { say(plainTrouble(error), "error"); } });
  ui.close.addEventListener("click", close);
  $("back").addEventListener("click", () => select(null));
  return Object.freeze({ open, close, begin, does, render, typed, get shown() { return root.open ? selected : null; }, get isOpen() { return root.open; } });
}
