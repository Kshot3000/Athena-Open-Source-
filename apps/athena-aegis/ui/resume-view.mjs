/**
 * RESUME-1: the page that makes a resume. The fields on the left, the finished
 * paper on the right (on a phone one after the other), drawn again with every
 * letter from the same plan as the PDF.
 */
import { LOOKS, PAPERS, layoutResume, withHints } from "./resume-layout.mjs";
import { createPageCloser } from "./page-closer.mjs";
import { pagePicture, smallPage } from "./paper-draw.mjs";
import { makePdf, makeWord, rulerFor, settledResume, unknownLetters } from "./resume-files.mjs";
import { LIMITS, isEmpty, newJob, newSchool } from "./resume-store.mjs";
import { betterPrompt, checkBetter } from "./resume-source.mjs";

/** What stands on the paper, faintly, while nothing is written. */
const EXAMPLE = Object.freeze({
  name: "Alex Morgan", title: "Café manager", email: "alex@example.com", phone: "555 0100", place: "Springfield", web: "",
  about: "Friendly café manager who keeps a busy team calm and guests coming back.",
  jobs: [{ role: "Shift manager", at: "Corner Café", when: "2022 – 2026", did: "Lead a team of six on weekends\nOrder supplies and plan the shifts" }, { role: "Barista", at: "Station Coffee", when: "2019 – 2022", did: "Served up to 200 guests a day\nTrained new colleagues" }],
  schools: [{ what: "Hospitality course", at: "Springfield College", when: "2019" }], skills: "Teamwork, Cash register, Planning", languages: "", more: "",
});
/** "Alex Morgan, Resume", without anything a file name may not hold. */
export const fileName = (name, word = "Resume") => [String(name ?? "").replace(/[<>:"/\\|?*\p{C}]/gu, " ").replace(/\s+/g, " ").replace(/^[\s.]+|[\s.]+$/g, "").slice(0, 60).trim(), word].filter(Boolean).join(", ");

/**
 * @param host.resume the store, `host.save(name, bytes)` resolves to the file's name or null when the owner changed their mind
 * @param host.ask(prompt, said) her editor's answer, or null when she is busy; `host.stop()` ends it
 * @param host.translate the app's language, `host.paper` "letter" or "a4", `host.ownerName()` as she knows it
 */
export function createResumeView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-rs]")].map(node => [node.dataset.rs, node])), translate = host.translate ?? (text => text);
  const fields = [...root.querySelectorAll("[data-rs-field]")], looks = [...root.querySelectorAll("[data-rs-look]")], ways = [...root.querySelectorAll("[data-rs-way]")];
  let ruler = null, many = 0, wanted = 0, small = 0, waiting = 0, before = null, busy = false, asking = 0, kept = true, nameless = false;
  const oneEach = () => ({ jobs: [newJob()], schools: [newSchool()] }), now = () => host.resume.now, make = (tag, name, text) => { const node = document.createElement(tag); if (name) node.className = name; if (text) node.textContent = text; return node; };
  const button = (text, name, act) => { const node = make("button", name, text); node.type = "button"; node.addEventListener("click", act); return node; };

  function say(text = "", { tone = "", back = null } = {}) { ui.said.textContent = text; ui.said.parentElement.dataset.tone = tone; ui.said.parentElement.dataset.empty = String(!text); before = back; ui.back.hidden = !back; }
  /** Every change goes through here: kept at once, and the paper is drawn again. */
  function write(change) {
    const could = host.resume.keep({ ...now(), ...change }); later(); ui.fresh.hidden = isEmpty(now());
    if (!could && kept) say("There is no room left to keep this. Save it as a file before you close Athena.", { tone: "error" }); kept = could;
  }
  const writeIn = (list, at, field, value) => write({ [list]: now()[list].map((one, n) => n === at ? { ...one, [field]: value } : one) });

  // ── The paper ──
  function drawPaper() {
    wanted = 0; if (!root.open || !ruler) return;
    const empty = isEmpty(now()), look = now().look, hinted = empty ? { resume: { ...sample(), look }, pale: [] } : withHints(now(), translate), resume = settledResume(hinted.resume), style = LOOKS[look];
    const pages = layoutResume(resume, { paper: host.paper, measure: ruler, words: translate, pale: hinted.pale }); many = pages.length;
    const changed = ui.paper.dataset.template && ui.paper.dataset.template !== look;
    ui.paper.dataset.template = look;
    if (changed && document.documentElement.dataset.motion === "running" && !view.matchMedia("(prefers-reduced-motion:reduce)").matches)
      ui.paper.animate([{ opacity: .62, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "ease-out" });
    ui.paper.replaceChildren(...pages.map((ops, at) => pagePicture(document, ops, { family: style.family, size: PAPERS[host.paper], label: empty ? "An example of a finished page" : pages.length > 1 ? `Page ${at + 1} of ${pages.length}` : "Your resume" })));
    if (empty) ui.paper.append(make("p", "rs-example", "An example. Yours appears here as you write.")); ui.paper.dataset.empty = String(empty);
    // The three small ones follow when the fingers rest.
    view.clearTimeout(waiting); waiting = view.setTimeout(() => { if (root.open) void drawSmall(); }, looks[0].querySelector(".rs-mini") ? 300 : 0);
  }
  const sample = () => Object.fromEntries(Object.entries(EXAMPLE).map(([field, value]) => [field, Array.isArray(value) ? value.map(one => Object.fromEntries(Object.entries(one).map(([key, text]) => [key, text.split("\n").map(line => translate(line)).join("\n")]))) : translate(value)]));
  const later = () => { wanted ||= view.requestAnimationFrame(drawPaper); };
  async function measureFor(look) { const got = await rulerFor(look).catch(() => null); if (look !== now().look) return; ruler = got; if (got) later(); else say("The page could not be drawn. Close it and open it again.", { tone: "error" }); }
  /** DESK-3D-1: each look shows the top of this very resume in it. */
  async function drawSmall() {
    if (root.dataset.way !== "see" && view.matchMedia("(max-width:820px)").matches) return; const wish = ++small, { resume, pale } = isEmpty(now()) ? { resume: sample(), pale: [] } : withHints(now(), translate);
    for (const one of looks) { const look = one.dataset.rsLook, measure = await rulerFor(look).catch(() => null); if (wish !== small || !measure) return; const page = smallPage(document, layoutResume(settledResume({ ...resume, look }), { paper: host.paper, measure, words: translate, pale })[0], { family: LOOKS[look].family, size: PAPERS[host.paper], part: 1, name: "rs-mini" }); one.querySelector(".rs-mini")?.remove(); one.prepend(page); }
  }
  function drawLook() { for (const one of looks) one.setAttribute("aria-pressed", String(one.dataset.rsLook === now().look)); }

  // ── The fields ──
  function field(label, value, most, on, { rows = 0, ...more } = {}) {
    const line = make("label", "rs-line"), input = document.createElement(rows ? "textarea" : "input"); if (rows) input.rows = rows; input.maxLength = most; input.value = value; Object.assign(input, more); input.addEventListener("input", () => on(input.value)); line.append(make("span", "", label), input); return line;
  }
  function card(list, at) {
    const one = now()[list][at], job = list === "jobs", box = make("fieldset", "rs-card"), on = name => value => writeIn(list, at, name, value), two = make("div", "rs-two");
    box.append(make("legend", "rs-sr", job ? `Job ${at + 1}` : `School ${at + 1}`));
    two.append(field(job ? "Your job there" : "What you learned", one[job ? "role" : "what"], LIMITS.line, on(job ? "role" : "what")), field(job ? "Company" : "Where", one.at, LIMITS.line, on("at")), field("From when to when", one.when, LIMITS.line, on("when"), { placeholder: job ? "2022 – 2026" : "2019" }));
    const out = button("Remove", "rs-quiet", () => { const was = now(); write({ [list]: was[list].filter((_, n) => n !== at) }); drawList(list); say(job ? "The job is gone." : "The school is gone.", { back: was }); (ui[list].querySelectorAll("input")[0] ?? ui[job ? "addJob" : "addSchool"]).focus({ preventScroll: true }); });
    out.setAttribute("aria-label", job ? `Remove job ${at + 1}` : `Remove school ${at + 1}`); two.append(out); box.append(two);
    if (job) { const did = field("What you did there: one thing on each line", one.did, LIMITS.did, on("did"), { rows: 4 }); box.append(did, better("did", did.querySelector("textarea"), () => now().jobs[at])); }
    return box;
  }
  function drawList(list) { ui[list].replaceChildren(...now()[list].map((_, at) => card(list, at))); ui.addJob.disabled = now().jobs.length >= LIMITS.jobs; ui.addSchool.disabled = now().schools.length >= LIMITS.schools; }
  function fill() { for (const input of fields) input.value = now()[input.dataset.rsField]; drawList("jobs"); drawList("schools"); drawLook(); ui.fresh.hidden = isEmpty(now()); later(); }
  function add(list, fresh) { write({ [list]: [...now()[list], fresh] }); drawList(list); ui[list].lastElementChild.querySelector("input").focus(); }

  // ── "Word it better": her wording is shown first, and only goes in when the owner takes it. ──
  function better(kind, area, job = () => ({})) {
    const box = make("div", "rs-better"), ask = button("Word it better", "rs-quiet", run), offer = make("div", "rs-offer"), note = make("p", "rs-note"); note.setAttribute("role", "status"); offer.hidden = true; box.append(ask, note, offer);
    const reset = () => { offer.hidden = true; offer.replaceChildren(); ask.hidden = false; ask.textContent = "Word it better"; }, tell = text => { note.textContent = text; };
    async function run() {
      if (asking) { host.stop?.(); return; }
      const from = area.value.trim(); if (from.split(/\s+/).filter(Boolean).length < 2) { tell("Write a few words first, as they come to you."); area.focus(); return; }
      const mine = asking = Date.now(); tell("She is writing…"); ask.textContent = "Stop"; let got = null, failed = "";
      try { got = await host.ask(betterPrompt(kind, from, job()), from); if (got === null) failed = "She is busy, or still waking up. Try again in a moment."; } catch { failed = "She could not finish this. Your own words are as they were."; }
      if (asking === mine) asking = 0; reset(); if (failed) return tell(failed);
      const text = checkBetter(kind, got, from); if (!text) return tell("That came out wrong, so she left your words as they are. Try again.");
      tell("Read it first: is every word true?"); const words = make("p", "rs-new", text); words.translate = false; ask.hidden = true; offer.hidden = false;
      offer.append(words, button("Use this", "", () => { area.value = text.slice(0, area.maxLength); area.dispatchEvent(new view.Event("input", { bubbles: true })); reset(); tell(""); area.focus({ preventScroll: true }); }), button("Keep mine", "", () => { reset(); tell(""); area.focus({ preventScroll: true }); }));
      if (area.value.trim() !== from) { reset(); tell(""); }
    }
    area.addEventListener("input", () => { if (!offer.hidden) reset(); if (!asking) tell(""); });
    return box;
  }

  function show(way) { if (way !== root.dataset.way) closer.whole(); root.dataset.way = way; for (const one of ways) one.setAttribute("aria-pressed", String(one.dataset.rsWay === way)); if (way === "see") later(); }
  async function save(kind) {
    if (busy) return; if (isEmpty(now()) || !now().name.trim()) { show("write"); say("Write your name first."); nameless = true; const name = fields.find(input => input.dataset.rsField === "name"); name.focus(); return; }
    const strange = kind === "pdf" ? unknownLetters(now()) : []; if (strange.length) return say(`A PDF from here cannot hold these letters: ${strange.slice(0, 8).join(" ")} Save it as Word, which holds them all.`, { tone: "error" });
    busy = true; ui.pdf.disabled = ui.word.disabled = true; const title = fileName(now().name, translate("Resume"));
    try { const bytes = await (kind === "pdf" ? makePdf : makeWord)(now(), { paper: host.paper, words: translate, title }), name = await host.save(`${title}.${kind === "pdf" ? "pdf" : "docx"}`, bytes); if (name) say(kind === "pdf" ? "Saved. This is the file to send." : "Saved. You can change it in Word."); }
    catch { say("That could not be saved.", { tone: "error" }); } finally { busy = false; ui.pdf.disabled = ui.word.disabled = false; }
  }

  const closer = createPageCloser(root, ui.paper, { button: ui.closer, width: () => PAPERS[host.paper][0], moves: () => document.documentElement.dataset.motion === "running" && !view.matchMedia("(prefers-reduced-motion:reduce)").matches });
  for (const input of fields) input.addEventListener("input", () => { if (nameless && input.dataset.rsField === "name") { nameless = false; say(); } write({ [input.dataset.rsField]: input.value }); });
  const about = fields.find(input => input.dataset.rsField === "about"); about.closest("label").after(better("about", about));
  for (const one of looks) one.addEventListener("click", () => { write({ look: one.dataset.rsLook }); drawLook(); void measureFor(one.dataset.rsLook); });
  for (const one of ways) one.addEventListener("click", () => show(one.dataset.rsWay));
  ui.addJob.addEventListener("click", () => add("jobs", newJob())); ui.addSchool.addEventListener("click", () => add("schools", newSchool()));
  ui.fresh.addEventListener("click", () => { const was = now(); host.resume.keep({ look: was.look, ...oneEach() }); fill(); say("Everything is empty again.", { back: was }); fields[0].focus(); });
  ui.back.addEventListener("click", () => { if (!before) return; host.resume.keep(before); fill(); say("It is back."); });
  ui.pdf.addEventListener("click", () => save("pdf")); ui.word.addEventListener("click", () => save("word"));
  ui.form.addEventListener("submit", event => event.preventDefault());
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { if (asking) host.stop?.(); say(); });

  return {
    get isOpen() { return root.open; }, save,
    /** How many pages it takes as it was drawn last. */
    get pages() { return many; },
    /** "Word it better", pressed for the owner: under that job, or under the lines about them. */
    better(job) { show("write"); const box = (job >= 0 ? ui.jobs.children[job] : about.closest("section"))?.querySelector(".rs-better"); box?.scrollIntoView({ block: "center" }); box?.querySelector("button")?.click(); },
    /** After something was told in the chat. */
    refresh() { if (!root.open) return; fill(); void measureFor(now().look); },
    forget() { host.resume.forget(); if (root.open) fill(); },
    /** @param wish {title} the work it is for, where that was said. Only an empty resume takes it. */
    open(wish = {}) {
      // One empty job and school stand ready, so nobody has to look for where they go.
      if (isEmpty(now())) host.resume.keep({ ...now(), name: host.ownerName?.() ?? "", title: wish.title ?? "", ...oneEach() });
      say(); show("write"); if (!root.open) root.showModal(); fill(); ui.form.scrollTop = 0; root.querySelector("h2").focus({ preventScroll: true }); void measureFor(now().look);
    },
  };
}
