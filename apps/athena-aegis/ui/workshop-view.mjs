/**
 * WORKSHOP-1: the "Workshop" view. The code appears as she writes it, then
 * the working app takes its place. Layout is jobs.css and workshop.css.
 */
import { KINDS, WORKSHOP_LIMITS, fileNameOf } from "./workshop.mjs";
import { createSandbox } from "./workshop-sandbox.mjs";
import { packAddon } from "./addons.mjs";

const STATE = { queued: "Waiting", writing: "Writing it", testing: "Trying it out", fixing: "Fixing a problem", ready: "Ready", unsure: "Has a problem", failed: "Not made", stopped: "Stopped" };
const IDEAS = ["Make a tip calculator app", "Make a memory card game", "Write a Python script that lists the first 20 prime numbers"];

export function createWorkshopView(root, host) {
  const $ = name => root.querySelector(`[data-shop="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["form", "topic", "kind", "status", "list", "body", "close"].map(name => [name, $(name)]));
  let selected = null, drawn = "", box = null, playing = "", showCode = false, sharing = false, wanted = "";
  const shop = () => host.shop(), picked = () => shop().find(selected);
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };
  const save = async (name, bytes) => { try { const saved = await host.save(name, bytes); if (saved) say(`Saved ${saved}.`); } catch (error) { say(String(error?.message ?? error), "error"); } };
  const endPlay = () => { box?.close(); box = null; playing = ""; };

  function renderList() {
    ui.list.replaceChildren(...shop().projects.map(project => {
      const row = make("li"), pick = button("", () => select(project.id), "jobs-pick"), words = make("span"), busy = shop().busy(project);
      pick.dataset.state = busy ? "running" : project.state === "ready" ? "done" : "stopped"; pick.setAttribute("aria-pressed", String(project.id === selected));
      pick.style.setProperty("--done", { queued: .05, writing: .35, testing: .7, fixing: .8 }[project.state] ?? 1);
      words.append(make("strong", "", project.name), make("small", "", busy || project.state !== "ready" ? STATE[project.state] : KINDS[project.kind].name));
      pick.append(make("i", "jobs-dial"), words); row.append(pick);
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
    for (const file of project.files) { const drop = button(`${file.name} ×`, () => { project.files = project.files.filter(each => each !== file); drawn = ""; render(); }); drop.setAttribute("aria-label", `Remove ${file.name}`); row.append(drop); }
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
    form.addEventListener("submit", event => { event.preventDefault(); try { const file = packAddon(project.code, { name: values.name.value, about: values.about.value, author: values.author.value }); void save(`${/"id": "([^"]+)"/.exec(file)[1]}.html`, new TextEncoder().encode(file)); } catch (error) { problem.textContent = error.message; } });
    return form;
  }
  function codeBox(text, label) { const pre = make("pre", "shop-code"), code = make("code", "", text); pre.tabIndex = 0; pre.setAttribute("aria-label", label); pre.append(code); return pre; }
  function renderWork(project) {
    const sheet = make("section", "jobs-sheet shop-sheet"), busy = shop().busy(project), app = project.kind === "app", head = make("div", "shop-head"), actions = make("div", "pulse-actions");
    head.append(make("h3", "", project.name), make("p", "jobs-lead", busy ? project.reason || STATE[project.state] : project.state === "ready" ? project.reason || (app ? "Tried out and ready. It runs here, with no internet and no access to your files." : "It ran to the end.") : STATE[project.state]));
    if (busy) head.firstChild.nextSibling.classList.add("shop-busy");
    sheet.append(head);
    if (["unsure", "failed"].includes(project.state) && project.reason) { const flag = make("pre", "jobs-flag shop-problem", project.reason); sheet.append(flag); }
    if (busy) actions.append(button("Stop", () => shop().stop(project.id)));
    else {
      if (project.code && !app) actions.append(button("Run it again", () => { void shop().run(project.id); }, "jobs-main"));
      if (project.state !== "ready") actions.append(button(project.code ? "Try to fix it" : "Try again", () => shop().retry(project.id), project.code ? "" : "jobs-main"));
      if (project.code) {
        const file = fileNameOf(project);
        if (app) actions.append(button("Start over", () => { playing = ""; play(project, true); }));
        actions.append(button(showCode ? "Hide the code" : "Show the code", () => { showCode = !showCode; drawn = ""; render(); }), button("Save as a file", () => save(file, new TextEncoder().encode(project.code))));
        if (app && project.state === "ready") actions.append(button("Share as an add-on", () => { sharing = !sharing; drawn = ""; render(); }));
        if (project.versions.length) actions.append(button("Undo the last change", () => shop().undo(project.id)));
      }
      actions.append(button("Delete", () => { endPlay(); shop().remove(project.id); select(null); }));
    }
    if (busy) {
      if (["writing", "fixing"].includes(project.state)) sheet.append(codeBox(project.live, "The code as she writes it"));
      else if (!app) sheet.append(codeBox(project.output, "What it prints"));
      else if (project.state === "testing") sheet.append(make("div", "shop-try"));
    } else if (project.code) {
      if (app) sheet.append(make("div", "shop-stage"));
      else {
        if (project.output.trim()) sheet.append(make("h4", "", "What it printed"), codeBox(project.output, "What it printed"));
        if (project.made.length) { const row = make("div", "shop-files"); for (const file of project.made) row.append(button(`Save ${file.name}`, () => save(file.name, file.bytes))); sheet.append(make("h4", "", "Files it made"), row); }
        sheet.append(fileRow(project));
      }
      const form = make("form", "sites-reply shop-change"), input = make("input"), send = make("button", "", "Change it"); send.type = "submit";
      input.maxLength = WORKSHOP_LIMITS.ask; input.placeholder = app ? "Make the buttons bigger, add a reset…" : "Sort by date, count the totals…"; input.setAttribute("aria-label", "What to change"); input.value = wanted;
      input.addEventListener("input", () => { wanted = input.value; });
      form.append(input, send);
      form.addEventListener("submit", event => { event.preventDefault(); const refused = shop().change(project.id, input.value); if (refused) say(refused, "error"); else { wanted = ""; say(""); } });
      sheet.append(form);
      if (showCode) sheet.append(codeBox(project.code, "The code"));
    }
    sheet.append(actions);
    if (sharing && app && !busy && project.code) sheet.append(shareForm(project));
    if (project.log.length) { const log = make("ol", "sites-log"); log.append(...project.log.map(line => make("li", "", line))); sheet.append(log); }
    return sheet;
  }
  /** The live app. It keeps running while the page around it is redrawn. */
  function play(project, again = false) {
    const stage = ui.body.querySelector(".shop-stage"); if (!stage) return endPlay();
    const key = `${project.id}:${project.code.length}:${project.versions.length}:${project.log.length}`;
    if (!again && box && key === playing) return;
    endPlay(); playing = key;
    box = createSandbox(stage, { address: host.address, on: event => {
      if (event.is === "data") shop().keep(project.id, event.data);
      else if (event.is === "file") { const offer = button(`Save ${event.file.name}`, () => { offer.remove(); void save(event.file.name, event.file.bytes); }, "shop-offer"); ui.body.querySelector(".shop-offer")?.remove(); stage.after(offer); }
      else if (event.is === "error" && project.state === "ready") { project.state = "unsure"; project.reason = event.text; for (const note of [ui.body.querySelector(".jobs-lead")]) note.textContent = `Something went wrong while it ran: ${event.text}`; say("Use “Try to fix it” below if it stopped working."); offerFix(project); }
    } });
    box.show(project.code, project.data);
  }
  function offerFix(project) { const actions = ui.body.querySelector(".pulse-actions"); if (actions && !actions.querySelector(".shop-fix")) actions.prepend(button("Try to fix it", () => shop().retry(project.id), "shop-fix")); renderList(); }
  function empty() {
    const sheet = make("section", "jobs-sheet jobs-empty"), ideas = make("div", "pulse-actions");
    sheet.append(make("h3", "", "Have her build something"), make("p", "jobs-lead", "Describe a small app, a game or a script. She writes it, tries it out in a closed box with no internet and no access to your files, and fixes what breaks."));
    for (const idea of IDEAS) ideas.append(button(idea, () => { ui.topic.value = idea; if (/python/i.test(idea)) ui.kind.value = "python"; ui.topic.focus(); }));
    sheet.append(ideas);
    return sheet;
  }
  function typed(project) {
    if (!root.open || project.id !== selected || !shop().busy(project)) return;
    const pre = ui.body.querySelector(".shop-code"), code = pre?.firstChild; if (!code) return;
    const low = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 60;
    code.textContent = project.state === "testing" ? project.output : project.live;
    if (low) pre.scrollTop = pre.scrollHeight;
  }
  function render() {
    if (!root.open) return;
    renderList();
    const project = picked();
    // A frame moved in the page starts over, so nothing is redrawn without need.
    const key = project ? JSON.stringify([project.id, project.state, project.reason, project.code.length, project.versions.length, project.log, project.files.length, project.made.length, showCode, sharing]) : "none";
    if (key === drawn) return;
    drawn = key;
    const top = ui.body.scrollTop, held = ui.body.contains(document.activeElement);
    endPlay();
    ui.body.replaceChildren(project ? renderWork(project) : empty());
    if (project && project.kind === "app" && !shop().busy(project)) play(project);
    ui.body.scrollTop = top; if (project) typed(project);
    // Opened while she writes: start at the line she is on, and follow it.
    const pre = project && shop().busy(project) ? ui.body.querySelector(".shop-code") : null; if (pre) pre.scrollTop = pre.scrollHeight;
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
  const close = () => { if (root.open) root.close(); };
  root.addEventListener("close", () => { endPlay(); drawn = ""; });
  ui.form.addEventListener("submit", event => { event.preventDefault(); try { begin(ui.kind.value, ui.topic.value); } catch (error) { say(String(error?.message ?? error), "error"); } });
  ui.close.addEventListener("click", close);
  $("back").addEventListener("click", () => select(null));
  return Object.freeze({ open, close, begin, render, typed, get isOpen() { return root.open; } });
}
