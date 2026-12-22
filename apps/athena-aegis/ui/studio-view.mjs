/**
 * MAKE-1: the Studio. Athena plans a deck, a document or a spreadsheet, then
 * writes it one piece at a time in front of the owner, who can edit any
 * words, have a piece rewritten, present it and save a real file.
 */
import { KINDS, LAYOUTS, LIMITS, fileName, loadWorks, newPiece, parseStudioRequest, piecePrompt, pieceText, planPrompt, readPlan, readSection, readSheet, readSlide, saveWorks, sheetCells, sheetPrompt, workMarkdown } from "./studio-source.mjs";
import { FONTS, PAGE, THEMES, pieceSlide, setWords, titleSlide } from "./studio-layout.mjs";
import { makeFile, ready } from "./studio-files.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330);
const LAYOUT_NAMES = { points: "Points", steps: "Steps", compare: "Two sides", table: "Table", idea: "One idea" };

export function createStudio(root, host) {
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries([...root.querySelectorAll("[data-studio]")].map(node => [node.dataset.studio, node]));
  const sources = new Map();
  let works = loadWorks(host.storage()), work = null, at = 0, job = 0, busy = false, status = "", showing = false, talk = 0, talking = false, saving = false;

  const keep = () => { if (!saveWorks(works, host.storage())) say("This device would not keep your work. Save it as a file before closing.", "error"); };
  function say(text, kind = "") { status = text; ui.status.textContent = text; ui.status.dataset.tone = kind; }
  /** Drop every work. False while she is writing one. */
  function forget() { if (busy) return false; works = []; work = null; at = 0; if (root.open) render(); return true; }
  const pieces = () => work?.kind === "slides" ? work.pieces.length + 1 : work?.pieces.length ?? 0;
  const current = () => work && (work.kind === "slides" ? work.pieces[at - 1] : work.pieces[at]);

  // ── Drawing ─────────────────────────────────────────────────
  const inch = n => `${(n / PAGE.w * 100).toFixed(3)}%`, tall = n => `${(n / PAGE.h * 100).toFixed(3)}%`, unit = n => `${(n / PAGE.w * 100).toFixed(4)}cqw`;
  function editable(node, target, path, label) {
    node.contentEditable = "plaintext-only"; if (node.contentEditable !== "plaintext-only") node.contentEditable = "true";
    node.spellcheck = true; node.setAttribute("role", "textbox"); node.setAttribute("aria-label", label);
    const before = node.textContent;
    node.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing || e.key === "Escape") { e.preventDefault(); if (e.key === "Escape") node.textContent = before; node.blur(); } });
    node.addEventListener("blur", () => { if (node.textContent === before) return; setWords(target, path, node.textContent.slice(0, LIMITS.paragraph)); keep(); render(); });
  }
  function drawSlide(index, { edit = false } = {}) {
    const piece = index ? work.pieces[index - 1] : null, { bg, boxes } = index ? pieceSlide(work, index - 1) : titleSlide(work);
    const slide = make("div", "studio-slide"); slide.style.background = `#${bg}`;
    for (const b of boxes) {
      const node = make("div", `studio-${b.t}`);
      Object.assign(node.style, { left: inch(b.x), top: tall(b.y), width: inch(b.w), height: tall(b.h) });
      if (b.t === "text") {
        const words = make("span", "", b.text);
        Object.assign(node.style, { color: `#${b.color}`, fontFamily: `${FONTS[b.font]}, ${b.font === "head" ? "serif" : "Carlito, \"Segoe UI\", sans-serif"}`, fontSize: unit(b.size / 72), fontWeight: b.bold ? 700 : 400, textAlign: b.align, lineHeight: b.font === "head" ? 1.12 : 1.22,
          alignItems: { top: "flex-start", middle: "center", bottom: "flex-end" }[b.valign] });
        if (edit && b.path && (!piece || piece.state === "done")) editable(words, piece ?? work, b.path, b.label);
        node.append(words);
      } else {
        if (b.fill) node.style.background = `#${b.fill}`;
        if (b.line) node.style.border = `${unit(b.width / 72)} solid #${b.line}${Math.round((1 - (b.alpha ?? 0) / 100) * 255).toString(16).padStart(2, "0")}`;
        if (b.radius) node.style.borderRadius = unit(b.radius);
      }
      slide.append(node);
    }
    if (piece && piece.state !== "done") slide.append(waiting(piece));
    return slide;
  }
  const WAITING = { waiting: "Waiting its turn", writing: "Athena is writing this", failed: "She could not write this one. Press Write it again." };
  function waiting(piece) { const node = make("div", "studio-wait"); node.dataset.state = piece.state; node.append(make("i"), make("span", "", WAITING[piece.state] ?? "")); return node; }

  function drawPaper() {
    const paper = make("div", "studio-paper"), line = (tag, words, target, path, label) => { const node = make(tag, "", words); if (!busy) editable(node, target, path, label); return node; };
    paper.append(line("h3", work.title, work, ["title"], "Title"));
    if (work.subtitle) paper.append(line("p", work.subtitle, work, ["subtitle"], "Subtitle")); paper.lastChild.classList.add("studio-under");
    work.pieces.forEach((piece, i) => {
      const part = make("section"); part.dataset.at = i; part.toggleAttribute("data-on", i === at);
      part.append(line("h4", piece.heading, piece, ["heading"], `Heading ${i + 1}`));
      let list = null;
      if (piece.state === "done") piece.blocks.forEach((block, b) => {
        if (block.type !== "ul" && block.type !== "ol") list = null;
        if (block.type === "table") { part.append(table(block.rows, (r, c) => ["blocks", b, "rows", r, c], piece)); return; }
        if (block.type === "p" || block.type === "h") { part.append(line(block.type === "h" ? "h5" : "p", block.text, piece, ["blocks", b, "text"], "Paragraph")); return; }
        if (list?.localName !== block.type) { list = make(block.type); part.append(list); }
        list.append(line("li", block.text, piece, ["blocks", b, "text"], "List item"));
      }); else part.append(waiting(piece));
      part.addEventListener("focusin", () => pick(i, false)); part.addEventListener("click", () => pick(i, false));
      paper.append(part);
    });
    return paper;
  }
  function table(rows, path, target) {
    const node = make("table"), body = make("tbody");
    rows.forEach((row, r) => { const tr = make("tr"); row.forEach((cell, c) => { const td = make(r ? "td" : "th", "", cell); if (!busy) editable(td, target, path(r, c), `Row ${r + 1}, column ${c + 1}`); tr.append(td); }); body.append(tr); });
    node.append(body); return node;
  }
  const shown = value => typeof value === "number" ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : value;
  function drawSheet() {
    const paper = make("div", "studio-paper studio-sheet"), piece = work.pieces[0], title = make("h3", "", work.title);
    if (!busy) editable(title, work, ["title"], "Title");
    paper.append(title);
    if (piece.state !== "done") { paper.append(waiting(piece)); return paper; }
    const { head, cells, total } = sheetCells(piece.sheet), node = make("table"), wrap = make("div", "studio-grid"), thead = make("thead"), body = make("tbody"), top = make("tr");
    head.forEach((name, c) => { const th = make("th", "", name); th.scope = "col"; if (!busy) editable(th, piece.sheet, ["rows", 0, c], `Name of column ${c + 1}`); top.append(th); });
    thead.append(top); node.append(thead);
    cells.forEach((row, r) => { const tr = make("tr"); row.forEach((cell, c) => {
      const td = make("td", typeof cell.value === "number" ? "studio-number" : "", shown(cell.value));
      if (cell.formula) { td.classList.add("studio-worked"); td.title = "Worked out from the other columns"; }
      else if (!busy) { td.textContent = piece.sheet.rows[r + 1][c]; editable(td, piece.sheet, ["rows", r + 1, c], `${head[c] || `Column ${c + 1}`}, row ${r + 1}`); }
      tr.append(td); }); body.append(tr); });
    node.append(body);
    if (total) { const foot = make("tfoot"), tr = make("tr"); total.forEach(cell => tr.append(make("td", cell.formula ? "studio-number studio-worked" : "", shown(cell.value)))); foot.append(tr); node.append(foot); }
    wrap.append(node); paper.append(wrap);
    if (!busy) { const row = make("div", "pulse-actions"); row.append(button("Add a row", () => { if (piece.sheet.rows.length > LIMITS.rows) return; piece.sheet.rows.push(head.map(() => "")); keep(); render(); }), button("Remove last row", () => { if (piece.sheet.rows.length > 2) { piece.sheet.rows.pop(); keep(); render(); } })); paper.append(row); }
    return paper;
  }

  function render() {
    root.dataset.kind = work?.kind ?? "none"; root.toggleAttribute("data-show", showing); root.toggleAttribute("data-busy", busy);
    ui.list.replaceChildren(...works.map(w => {
      const row = make("li"), open = button("", () => { if (busy) { say("Let her finish this one, or press Stop.", "error"); return; } stopTalk(); work = w; at = 0; root.removeAttribute("data-browse"); say(""); render(); }, "pulse-story");
      open.setAttribute("aria-pressed", String(w === work)); open.append(make("strong", "", w.title || w.brief), make("small", "", KINDS[w.kind].name)); row.append(open); return row;
    }));
    ui.none.hidden = works.length > 0;
    const scroll = ui.stage.querySelector(".studio-paper")?.scrollTop ?? 0;
    ui.welcome.hidden = !!work; ui.stage.hidden = !work; ui.side.hidden = !work || showing;
    ui.stop.hidden = !busy; ui.make.disabled = busy;
    if (!work) { ui.foot.hidden = true; return; }
    ui.foot.hidden = false;
    at = Math.min(at, Math.max(0, pieces() - 1));
    if (work.kind === "slides") {
      const strip = make("div", "studio-strip"); strip.setAttribute("role", "group"); strip.setAttribute("aria-label", "Slides");
      if (!showing) for (let i = 0; i < pieces(); i++) { const thumb = button("", () => pick(i)); thumb.setAttribute("aria-label", `Slide ${i + 1}, ${i ? work.pieces[i - 1].heading : work.title}`); thumb.setAttribute("aria-pressed", String(i === at)); const face = drawSlide(i); face.setAttribute("aria-hidden", "true"); thumb.append(face); strip.append(thumb); }
      const main = make("div", "studio-main"); main.append(drawSlide(at, { edit: !busy && !showing }));
      ui.stage.replaceChildren(main, ...(showing ? [] : [strip]));
      strip.children[at]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    } else { ui.stage.replaceChildren(work.kind === "sheet" ? drawSheet() : drawPaper()); ui.stage.firstChild.scrollTop = scroll; }
    renderSide(); renderFoot();
  }
  function pick(i, whole = true) {
    if (i < 0 || i >= pieces()) return;
    if (i === at && !whole) return;
    at = i;
    if (whole) render(); else { for (const part of ui.stage.querySelectorAll("section")) part.toggleAttribute("data-on", Number(part.dataset.at) === i); renderSide(); }
  }
  function renderSide() {
    const piece = current(), one = KINDS[work.kind].one, parts = [];
    if (work.kind === "slides") {
      const looks = make("div", "studio-themes"); looks.setAttribute("role", "group"); looks.setAttribute("aria-label", "Look");
      for (const [id, t] of Object.entries(THEMES)) { const node = button(t.name, () => { work.theme = id; keep(); render(); }); node.setAttribute("aria-pressed", String((work.theme || "olympus") === id)); node.style.setProperty("--bg", `#${t.bg}`); node.style.setProperty("--ink", `#${t.accent}`); looks.append(node); }
      parts.push(make("h3", "", "Look"), looks);
    }
    if (piece) {
      parts.push(make("h3", "", work.kind === "sheet" ? "Change it" : `Change this ${one}`));
      const form = make("form", "studio-change"), ask = make("textarea"); ask.rows = 2; ask.maxLength = 300; ask.dataset.keep = "change";
      ask.placeholder = work.kind === "sheet" ? "Add a column for due dates" : "Shorter, simpler, add an example…"; ask.setAttribute("aria-label", `How to change this ${one}`);
      const go = make("button", "studio-gold", piece.state === "done" ? "Rewrite it" : "Write it again"); go.type = "submit"; go.disabled = busy;
      form.append(ask, go); form.addEventListener("submit", e => { e.preventDefault(); void rewrite(piece, ask.value.trim()); });
      ask.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
      parts.push(form);
      if (work.kind === "slides") {
        const layout = make("select"); layout.setAttribute("aria-label", "Layout"); layout.disabled = busy;
        for (const id of LAYOUTS) { const o = make("option", "", LAYOUT_NAMES[id]); o.value = id; layout.append(o); } layout.value = piece.layout;
        layout.addEventListener("change", () => { const old = piece.layout; piece.layout = layout.value; void rewrite(piece, `Use the new layout. Keep the same facts.`, old); });
        const row = make("label", "studio-row", "Layout"); row.append(layout); parts.push(row);
        const notes = make("textarea"); notes.rows = 5; notes.maxLength = LIMITS.notes; notes.value = piece.notes ?? ""; notes.disabled = busy; notes.setAttribute("aria-label", "What to say on this slide");
        notes.addEventListener("keydown", e => e.stopPropagation()); notes.addEventListener("change", () => { piece.notes = notes.value.trim(); keep(); });
        parts.push(make("h3", "", "What to say"), notes);
      }
      if (work.kind !== "sheet") {
        const i = work.pieces.indexOf(piece), row = make("div", "pulse-actions"), swap = by => { [work.pieces[i], work.pieces[i + by]] = [work.pieces[i + by], work.pieces[i]]; at += by; keep(); render(); };
        const up = button("Earlier", () => swap(-1)), down = button("Later", () => swap(1)), out = button("Remove", () => { work.pieces.splice(i, 1); keep(); render(); });
        up.disabled = busy || i === 0; down.disabled = busy || i === work.pieces.length - 1; out.disabled = busy || work.pieces.length < 2; row.append(up, down, out); parts.push(row);
      }
    }
    if (work.kind !== "sheet") {
      const form = make("form", "studio-change"), about = make("input"); about.maxLength = 120; about.placeholder = `Add a ${one} about…`; about.setAttribute("aria-label", `Add a ${one} about`);
      const go = make("button", "", "Add"); go.type = "submit"; go.disabled = busy || work.pieces.length >= KINDS[work.kind].max;
      about.addEventListener("keydown", e => e.stopPropagation());
      form.className = "studio-change studio-add"; form.append(about, go); form.addEventListener("submit", e => { e.preventDefault(); if (about.value.trim()) void add(about.value.trim()); }); parts.push(form);
    }
    parts.push(make("p", "pulse-note", work.source ? `Written by Athena from ${work.source}. Check it before you share it.` : "Written by the model on this device, from what it knows. It can be wrong, so check facts before you share it."));
    ui.side.replaceChildren(...parts);
  }
  function renderFoot() {
    const done = ready(work).length, unfinished = work.pieces.some(p => p.state !== "done"), kind = KINDS[work.kind], out = [];
    if (showing) { out.push(button("Back", () => step(-1)), button(talking ? "Stop talking" : "Athena presents", () => talking ? stopTalk() : void present()), button("Next", () => step(1)), button("End", () => { stopTalk(); showing = false; render(); })); }
    else {
      if (unfinished && !busy) out.push(button("Keep writing", () => void run()));
      if (work.kind === "slides") out.push(button("Present", () => { showing = true; at = 0; render(); root.focus(); }));
      const save = button(saving ? "Saving…" : `Save as ${kind.file}`, () => void store(kind.ext), "studio-gold"); save.disabled = !done || busy || saving; out.push(save);
      const more = button("Copy text", () => { host.copy(workMarkdown(work)); say("Copied."); }); more.disabled = !done; out.push(more);
      const drop = button("Delete", () => { if (drop.dataset.sure) { works = works.filter(w => w !== work); work = null; keep(); say("Deleted."); render(); } else { drop.dataset.sure = "1"; drop.textContent = "Delete for good?"; setTimeout(() => { if (drop.isConnected) { delete drop.dataset.sure; drop.textContent = "Delete"; } }, 4000); } }); drop.disabled = busy; out.push(drop);
    }
    ui.tools.replaceChildren(...out);
  }

  // ── Making ──────────────────────────────────────────────────
  /** One question to the model. Waits its turn behind the chat. */
  async function ask(prompt, mine) {
    while (mine === job) {
      const reply = await host.ask(prompt);
      if (reply !== null) return reply;
      if (!host.modelLoaded()) throw new Error("Her model is not loaded. Load it from the menu, then press Keep writing.");
      await host.wait(600);
    }
    return null;
  }
  /** The parts of the owner's document that fit this piece. */
  const material = question => sources.get(work.id)?.(question) ?? "";
  async function working(mine, act) {
    busy = true; render();
    try { await act(); }
    catch (error) { if (mine === job) say(/cancel/i.test(String(error)) ? "Stopped. Press Keep writing to go on." : String(error?.message ?? error), "error"); }
    if (mine !== job) return;
    busy = false; for (const p of work?.pieces ?? []) if (p.state === "writing") p.state = "waiting";
    keep(); render();
  }
  const read = (piece, reply) => work.kind === "slides" ? readSlide(piece.layout, reply) : work.kind === "document" ? readSection(piece.heading, reply) : null;
  async function writePiece(piece, mine, change = "") {
    const i = work.pieces.indexOf(piece), old = { ...piece }, had = piece.state === "done";
    if (work.kind === "sheet") {
      const before = had ? pieceText(piece) : ""; piece.state = "writing"; render();
      for (let go = 0; go < 2; go++) {
        const reply = await ask(sheetPrompt({ brief: work.brief, change, before, source: material(work.brief) }), mine); if (reply === null) return;
        const sheet = readSheet(reply); if (!sheet) continue;
        if (!had && sheet.title) work.title = sheet.title;
        Object.assign(piece, { state: "done", sheet: { rows: sheet.rows, formulas: sheet.formulas } }); return;
      }
    } else {
      const prompt = piecePrompt(work, i, { change: had ? change : "", source: material(`${piece.heading} ${piece.covers}`) });
      piece.state = "writing"; render();
      for (let go = 0; go < 2; go++) {
        const reply = await ask(prompt, mine); if (reply === null) return;
        const got = read(piece, reply); if (!got) continue;
        if (work.kind === "slides") got.notes ||= old.notes ?? "";
        for (const key of ["points", "line", "left", "right", "rows", "blocks", "notes"]) delete piece[key];
        Object.assign(piece, got, { state: "done" }); return;
      }
    }
    if (had) { Object.assign(piece, old); throw new Error("Her new version could not be read, so the old one is kept. Try other words."); }
    piece.state = "failed";
  }
  async function run() {
    if (busy || !work) return;
    const mine = ++job, started = work, kind = KINDS[work.kind];
    await working(mine, async () => {
      for (const p of work.pieces) if (p.state === "failed") p.state = "waiting";
      for (let i = 0; i < work.pieces.length; i++) {
        const piece = work.pieces[i];
        if (piece.state === "done") continue;
        say(work.kind === "sheet" ? "Building the table…" : `Writing ${kind.one} ${i + 1} of ${work.pieces.length}: ${piece.heading}`);
        at = work.kind === "slides" ? i + 1 : i;
        await writePiece(piece, mine);
        if (mine !== job) return;
        keep(); render();
      }
      const failed = work.pieces.filter(p => p.state === "failed").length;
      say(failed ? `${failed} of ${work.pieces.length} could not be written. Press Keep writing to try again.` : work.kind === "sheet" ? "Done. Click any cell to change it." : "Done. Click any words to change them.", failed ? "error" : "");
      if (work.kind === "slides") at = 0;
    });
    return started.pieces.every(p => p.state === "done");
  }
  /** Start something new. Resolves true when every piece was written. */
  async function begin({ kind, brief, count = 0 }) {
    stopTalk(); showing = false;
    const mine = ++job, from = host.source(brief), source = from?.name ?? "";
    work = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind, brief: brief.slice(0, LIMITS.brief), title: "", subtitle: "", theme: "olympus", source, at: Date.now(), pieces: [newPiece({ heading: "" })] };
    if (kind === "slides") work.pieces = [];
    const made = work; if (from) sources.set(work.id, from.pick); works = [work, ...works].slice(0, LIMITS.works); at = 0;
    if (kind !== "sheet") {
      let plan = null; work.pieces = []; say(source ? `Reading ${source} and planning…` : "Planning it…");
      await working(mine, async () => {
        const prompt = planPrompt({ kind, brief: work.brief, count, source: material(work.brief) });
        for (let go = 0; go < 2 && !plan; go++) { const reply = await ask(prompt, mine); if (reply === null) return; plan = readPlan(kind, reply, { count }); }
        if (!plan) throw new Error("She could not make a plan from that. Say a little more about what you want.");
        Object.assign(work, plan);
      });
      if (!plan || mine !== job) { if (!plan) { works = works.filter(w => w !== made); if (work === made) work = null; render(); } return false; }
    }
    return run();
  }
  async function rewrite(piece, change, oldLayout) {
    if (busy) return;
    const mine = ++job; say("Rewriting…");
    await working(mine, async () => { try { await writePiece(piece, mine, change || "Write it better."); say("Rewritten."); } catch (error) { if (oldLayout) piece.layout = oldLayout; throw error; } });
    if (oldLayout && piece.state !== "done") render();
  }
  async function add(about) {
    if (busy) return;
    const piece = newPiece({ heading: about.replace(/^./, c => c.toUpperCase()).slice(0, LIMITS.heading), covers: about, ...(work.kind === "slides" ? { layout: "points" } : {}) });
    work.pieces.splice(work.kind === "slides" ? at : at + 1, 0, piece); at++; await run();
  }
  function stop() { if (!busy) return; job++; busy = false; host.stopAsking(); for (const p of work?.pieces ?? []) if (p.state === "writing") p.state = "waiting"; const kept = work?.pieces.length; if (work && !kept) { works = works.filter(w => w !== work); work = null; } say(kept ? "Stopped. Press Keep writing to go on." : "Stopped."); keep(); render(); }
  async function store(ext) {
    saving = true; renderFoot(); say("Making the file…");
    try { const saved = await host.save(fileName(work, ext), await makeFile(work, ext)); say(saved ? `Saved ${saved}.` : "Not saved."); }
    catch (error) { say(`The file could not be saved. ${String(error?.message ?? error)}`, "error"); }
    saving = false; renderFoot();
  }

  // ── Presenting ──────────────────────────────────────────────
  function step(by) { stopTalk(); pick(Math.max(0, Math.min(pieces() - 1, at + by))); }
  function stopTalk() { talk++; if (talking) { talking = false; host.hush(); } if (showing) renderFoot(); }
  async function present() {
    const mine = ++talk; talking = true; renderFoot(); let aloud = true;
    for (; at < pieces(); at++) {
      render(); const words = at ? current().notes || pieceText({ ...current(), notes: "" }) : `${work.title}. ${work.subtitle}`;
      ui.stage.querySelector(".studio-main")?.setAttribute("aria-label", words);
      const spoken = aloud && words.trim() ? await host.speak(words) : "silent";
      if (mine !== talk) return;
      if (spoken === "stopped") break;
      if (spoken === "silent") { aloud = false; await host.wait(readingTime(words)); if (mine !== talk) return; }
      if (at === pieces() - 1) break;
    }
    talking = false; render();
  }

  function open(request = null) {
    if (!root.open) root.showModal();
    render();
    if (!request?.brief) { if (request?.kind) ui.kind.value = request.kind; ui.ask.focus(); return null; }
    if (busy) { say("She is still writing the last one. Press Stop first, or wait.", "error"); return null; }
    return begin(request);
  }
  function close() { stopTalk(); showing = false; if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => {
    e.preventDefault(); const words = ui.ask.value.trim(); if (!words || busy) return;
    if (host.screen(words)) { say("Aegis stopped that request. Say it another way.", "aegis"); return; }
    const parsed = parseStudioRequest(words); ui.ask.value = ""; ui.ask.blur();
    void begin({ kind: parsed?.kind ?? ui.kind.value, brief: parsed?.brief || words, count: parsed?.count ?? 0 });
  });
  for (const node of root.querySelectorAll("[data-example]")) node.addEventListener("click", () => { ui.kind.value = node.dataset.kind; ui.ask.value = node.dataset.example; ui.ask.focus(); });
  ui.stop.addEventListener("click", stop);
  ui.browse.addEventListener("click", () => { const on = root.toggleAttribute("data-browse"); ui.browse.setAttribute("aria-pressed", String(on)); });
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (showing) { e.preventDefault(); stopTalk(); showing = false; render(); } });
  root.addEventListener("close", () => { stopTalk(); showing = false; });
  root.addEventListener("keydown", e => {
    if (work?.kind !== "slides" || /^(?:INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const by = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, ...(showing ? { " ": 1 } : {}) }[e.key];
    if (by && !(e.key === " " && e.target.localName === "button")) { e.preventDefault(); showing ? step(by) : pick(at + by); }
  });
  render();
  return Object.freeze({ open, close, stop, forget, get isOpen() { return root.open; }, get busy() { return busy; }, get work() { return work; }, get status() { return status; } });
}
