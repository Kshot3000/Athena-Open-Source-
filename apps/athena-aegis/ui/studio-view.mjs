/**
 * MAKE-1: the Studio. Athena plans a deck, a document or a spreadsheet, then
 * writes it one piece at a time in front of the owner, who can edit any
 * words, have a piece rewritten, present it and save a real file.
 */
import { hasShape, leaveBlank, sheetShape } from "./sheet-shapes.mjs";
import { KINDS, LAYOUTS, LIMITS, fileName, givenSheet, loadWorks, moneySigns, newPiece, onlyGiven, painted, parseStudioRequest, piecePrompt, pieceText, planPrompt, readPlan, readSection, readSheet, readSlide, saveWorks, sheetCells, sheetPrompt, workMarkdown } from "./studio-source.mjs";
import { SHAPES, PICTURE_LIMITS, PICTURE_REFUSED, picturePrompt, pictureRefused, pictureTitle, pngUrl, progressWords, readDescription, shapeIn, slideWish, tookWords, videoPrompt } from "./picture-source.mjs";
import { LOOKS_3D, SCENE_LIMITS, declined, lookIn, parseSceneRequest, plainChange, plainScene, readScene, sceneLines, sceneProblem, sceneProgress, scenePrompt, sceneTitle } from "./scene-source.mjs";
import { FONTS, PAGE, THEMES, canHoldPicture, fitsLayout, pieceSlide, setWords, titleSlide } from "./studio-layout.mjs";
import { makeFile, ready } from "./studio-files.mjs";
import { seatForm } from "./start-page.mjs";
import { WIKI, guessed, isFactual, subjectOf, withoutGuesses } from "./topic-source.mjs";
import { WHOLE, drawWords, readMarks, sourceLine } from "./studio-text.mjs";
import { undoBeside } from "./undo-line.mjs";
import { ghostLines } from "./ghost-lines.mjs";
import { plainTrouble, troubleNext } from "./trouble.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330);
const USUAL_SHARES = "These are the usual shares of US households. Press any figure to make it yours.";
const LAYOUT_NAMES = { points: "Points", steps: "Steps", compare: "Two sides", table: "Table", idea: "One idea" };

/** Is this still the budget with the usual shares, and not one her model wrote anew? */
const plannedHere = work => { const rows = work.kind === "sheet" && work.pieces[0]?.sheet?.rows, plan = rows && givenSheet(work.brief); return !!plan?.usual && plan.rows.every(([name]) => rows.some(row => row[0] === name)); };

export function createStudio(root, host) {
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries([...root.querySelectorAll("[data-studio]")].map(node => [node.dataset.studio, node])), taken = undoBeside(ui.status), bar = root.querySelector(".pulse-bar");
  const sources = new Map();
  let works = loadWorks(host.storage()), work = null, at = 0, job = 0, busy = false, status = "", showing = false, talk = 0, talking = false, saving = false, large = false;
  /** Prices the model made up were taken out of the sheet. */
  let leftBlank = false, usual = false;

  const keep = () => { if (!saveWorks(works, host.storage())) say("This device would not keep your work. Save it as a file before closing.", "error"); };
  function say(text, kind = "") { taken.off(); status = text; ui.status.textContent = text; ui.status.dataset.tone = kind; }
  /** Drop every work. False while she is writing one. */
  function forget() { if (busy) return false; works = []; work = null; at = 0; if (root.open) render(); return true; }
  const pieces = () => work?.kind === "slides" ? work.pieces.length + 1 : work?.pieces.length ?? 0;
  const current = () => work && (work.kind === "slides" ? work.pieces[at - 1] : work.pieces[at]);

  // ── Pictures ────────────────────────────────────────────────
  const seen = new Map();
  /** An image element that fills in once this device has read the picture. */
  function pictureNode(id, words = "", read = () => host.pictures.read(id)) {
    const node = make("img", "studio-picture"); node.alt = words; node.draggable = false;
    if (!seen.has(id)) seen.set(id, read().then(pngUrl));
    seen.get(id).then(url => { node.src = url; }, () => { seen.delete(id); node.replaceWith(make("p", "studio-lost", "This picture is no longer on this device.")); });
    return node;
  }
  /** The same for a video. A still one is the small one in the strip. */
  function videoNode(id, words = "", still = false, read = () => host.pictures.read(id, true)) {
    const node = make("video", "studio-picture"); node.setAttribute("aria-label", words); node.muted = true; node.loop = true; node.playsInline = true;
    if (still) node.preload = "metadata"; else { void import("./film-bar.mjs").then(({ filmBar }) => filmBar(node, { sound: false })); node.autoplay = !matchMedia("(prefers-reduced-motion: reduce)").matches; }
    if (!seen.has(id)) seen.set(id, read().then(bytes => URL.createObjectURL(new Blob([bytes], { type: "video/webm" }))));
    seen.get(id).then(url => { node.src = url; }, () => { seen.delete(id); node.replaceWith(make("p", "studio-lost", "This video is no longer on this device.")); });
    return node;
  }
  /** What a finished version looks like: a picture, a video, or either of them from Blender. */
  function faceNode(piece, words = "", still = false) {
    if (work.kind !== "scene") return work.kind === "video" ? videoNode(piece.id, words, still) : pictureNode(piece.id, words);
    return piece.film ? videoNode(piece.id, words, still, () => host.scenes.read(piece.id, "webm")) : pictureNode(piece.id, words, () => host.scenes.read(piece.id, "png"));
  }
  /** Files nothing shows any more are deleted with the last thing that used them. */
  function letGo(ids) {
    const used = new Set(works.flatMap(idsOf));
    for (const id of ids) if (id && !used.has(id)) { seen.get(id)?.then(url => { if (url.startsWith("blob:")) URL.revokeObjectURL(url); }, () => {}); seen.delete(id); void (built.has(id) ? host.scenes : host.pictures).remove(id).catch(() => {}); }
  }
  /** NO-SLIP-1: a part that was taken out comes back with one press. Its picture is deleted once that offer is over. */
  function takeOut(list, where) {
    const to = work, was = at, [gone] = list.splice(where, 1), ids = [gone.id, gone.picture]; keep(); say("Taken out."); render();
    taken.offer(() => { if (!works.includes(to)) return letGo(ids); list.splice(where, 0, gone); if (work === to) at = was; keep(); say(""); render(); }, () => letGo(ids));
  }
  function pictureOff(piece) {
    const to = work, id = piece.picture; delete piece.picture; keep(); say("Taken out."); render();
    taken.offer(() => { if (!works.includes(to) || piece.picture) return letGo([id]); piece.picture = id; keep(); say(""); render(); }, () => letGo([id]));
  }
  /** Every id that came from Blender, so its files are asked of the right place. */
  const built = new Set();
  const idsOf = w => w.pieces.flatMap(p => { if (w.kind === "scene" && p.id) built.add(p.id); return [p.id, p.picture]; });
  let watching = 0;
  /** Has Blender build one scene. Null when it was stopped. */
  async function construct(piece, mine) {
    const plan = readScene(piece.words);
    if (!plan) throw new Error(sceneProblem(piece.words) || "She could not read that list. Try other words.");
    say(sceneProgress());
    const made = await host.scenes.make({ ...plan, shape: piece.shape, large, film: !!piece.film }, event => { if (mine === job) say(sceneProgress(event, piece.film)); });
    built.add(made.id);
    if (mine !== job) { letGo([made.id]); return null; }
    return made;
  }
  /** The list a scene is built from: known at once for simple wishes, else planned by her. */
  async function plot(piece, mine) {
    const wish = piece.change || work.brief, before = piece.change ? piece.words : "";
    if (pictureRefused(wish)) throw new Error(PICTURE_REFUSED);
    const known = before ? plainChange(before, wish) : plainScene(wish);
    if (known) return known;
    if (!host.modelLoaded()) throw new Error("She is not awake. Once she is, press Build it. If she stays asleep, wake her up on the Chat page.");
    say(before ? "Changing the plan…" : "Planning the scene…");
    for (let go = 0; go < 2; go++) {
      const reply = await ask(scenePrompt(wish, before), mine); if (reply === null) return null;
      if (declined(reply)) throw new Error(PICTURE_REFUSED);
      const list = sceneLines(reply); if (!readScene(list)) continue;
      return before || lookIn(wish) === "studio" ? list : list.replace(/^Look: .*$/m, `Look: ${lookIn(wish)}`);
    }
    throw new Error("She could not make a plan from that. Try it in other words, or name fewer things.");
  }
  /** Paints one picture and shows it taking shape. Null when it was stopped. */
  async function paint(request, mine, video = false) {
    say(progressWords({}, video));
    const made = await host.pictures.make({ large, seed: crypto.getRandomValues(new Uint32Array(1))[0], ...request }, event => {
      if (mine !== job) return;
      say(progressWords(event, video));
      if (!event.step) return;
      const turn = ++watching;
      host.pictures.read(null, video).then(bytes => createImageBitmap(new Blob([bytes])).then(image => {
        const face = ui.stage.querySelector("canvas.studio-forming");
        if (turn === watching && mine === job && face) { face.width = image.width; face.height = image.height; face.getContext("2d").drawImage(image, 0, 0); face.dataset.on = ""; }
      })).catch(() => {}); // A half-written preview is simply skipped.
    }, video);
    if (mine !== job) { letGo([made.id]); return null; }
    return made;
  }
  const fresh = new Set();
  function drawPicture() {
    const main = make("div", "studio-canvas"), piece = work.pieces[at];
    // STAGE-3D-1: a picture hangs in a frame, a film runs between two curtains. They draw back once, when it is new.
    const film = work.kind === "video" || !!piece.film; main.dataset.on = film ? "film" : "wall";
    if (piece.state === "done") { main.append(faceNode(piece, work.kind === "scene" ? work.title : piece.words)); if (film && fresh.delete(piece.id)) main.dataset.fresh = ""; return main; }
    const face = make("canvas", "studio-forming"); face.setAttribute("aria-hidden", "true"); main.dataset.shape = piece.shape;
    // PAINT-1: colors bloom on her canvas and the brush goes over it until the picture itself shows.
    const frame = make("div", "studio-hung"), paint = make("div", "studio-paint"); paint.append(face); frame.append(paint); main.append(frame); if (piece.state !== "writing") main.append(waiting(piece)); else frame.append(make("i", "studio-brush"));
    return main;
  }

  // ── Drawing ─────────────────────────────────────────────────
  const inch = n => `${(n / PAGE.w * 100).toFixed(3)}%`, tall = n => `${(n / PAGE.h * 100).toFixed(3)}%`, unit = n => `${(n / PAGE.w * 100).toFixed(4)}cqw`;
  /** `block` is there for words with bold and links in them: what is left of those after a change is kept. */
  function editable(node, target, path, label, block = null) {
    node.contentEditable = "plaintext-only"; if (node.contentEditable !== "plaintext-only") node.contentEditable = "true";
    node.spellcheck = true; node.setAttribute("role", "textbox"); node.setAttribute("aria-label", label);
    const before = node.textContent;
    node.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing && node.localName !== "pre" || e.key === "Escape") { e.preventDefault(); if (e.key === "Escape") { if (block) drawWords(node, block); else node.textContent = before; } node.blur(); } });
    node.addEventListener("blur", () => { if (node.textContent === before) return; if (block) { block.marks = readMarks(node); setWords(target, path, node.textContent.slice(0, WHOLE.text)); } else setWords(target, path, node.textContent.slice(0, LIMITS.paragraph)); keep(); render(); });
  }
  function drawSlide(index, { edit = false } = {}) {
    const piece = index ? work.pieces[index - 1] : null, { bg, place, boxes } = index ? pieceSlide(work, index - 1) : titleSlide(work);
    const slide = make("div", "studio-slide"); slide.style.background = place ? `#${bg} url("./assets/slides/${place}.jpg") center/cover` : `#${bg}`;
    for (const b of boxes) {
      if (b.t === "image") {
        const frame = make("div", "studio-frame"); frame.append(pictureNode(b.id, `Picture for ${piece.heading}`));
        Object.assign(frame.style, { left: inch(b.x), top: tall(b.y), width: inch(b.w), height: tall(b.h) }); slide.append(frame); continue;
      }
      const node = make("div", `studio-${b.t}`);
      Object.assign(node.style, { left: inch(b.x), top: tall(b.y), width: inch(b.w), height: tall(b.h) });
      if (b.t === "text") {
        const words = make("span", "", b.text);
        Object.assign(node.style, { color: `#${b.color}`, fontFamily: `${FONTS[b.font]}, ${b.font === "head" ? "serif" : "Carlito, \"Segoe UI\", sans-serif"}`, fontSize: `calc(${unit(b.size / 72)}/var(--words,1))`, fontWeight: b.bold ? 700 : 400, textAlign: b.align, lineHeight: b.font === "head" ? 1.12 : 1.22,
          alignItems: { top: "flex-start", middle: "center", bottom: "flex-end" }[b.valign] });
        if (edit && b.path && (!piece || piece.state === "done")) editable(words, piece ?? work, b.path, b.label);
        node.append(words);
      } else {
        if (b.fill) node.style.background = `#${b.fill}${Math.round((1 - (b.see ?? 0) / 100) * 255).toString(16).padStart(2, "0")}`;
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

  /** GHOST-LINES-1: where the title will stand, in its color. */
  function waitingTitle() { const ghost = ghostLines(root.ownerDocument, "slide"), { x, y, w, h, color } = titleSlide(work).boxes.find(({ t }) => t === "text"); Object.assign(ghost.style, { left: inch(x), top: tall(y), width: inch(w), height: tall(h) }); ghost.style.setProperty("--ghost-ink", `#${color}`); return ghost; }
  function drawPaper() {
    const paper = make("div", "studio-paper"), line = (tag, words, target, path, label) => { const node = make(tag, "", words); if (!busy) editable(node, target, path, label); return node; };
    paper.append(line("h3", work.title, work, ["title"], "Title"));
    if (work.subtitle) paper.append(line("p", work.subtitle, work, ["subtitle"], "Subtitle")); paper.lastChild.classList.add("studio-under");
    work.pieces.forEach((piece, i) => {
      const part = make("section"); part.dataset.at = i; part.toggleAttribute("data-on", i === at);
      if (piece.heading || piece.state !== "done") part.append(line("h4", piece.heading, piece, ["heading"], `Heading ${i + 1}`));
      let list = null;
      if (piece.state === "done") piece.blocks.forEach((block, b) => {
        if (block.type === "table") { list = null; part.append(table(block.rows, (r, c) => ["blocks", b, "rows", r, c], piece, block.aligns)); return; }
        const item = block.type === "ul" || block.type === "ol", node = make({ h: "h5", code: "pre", p: "p" }[block.type] ?? "li"); drawWords(node, block);
        if (!busy) editable(node, piece, ["blocks", b, "text"], item ? "List item" : "Paragraph", block);
        if (block.level) node.dataset.level = block.level;
        if (!item) { list = null; part.append(node); return; }
        if (list?.localName !== block.type) { const deep = String(block.level ?? 0); if (list && list.dataset.deep !== deep) list.classList.add("studio-goes-on"); list = make(block.type); list.dataset.deep = deep; part.append(list);
          // Its points are fields to write in, and a list of fields is a group to a screen reader.
          if (!busy) list.setAttribute("role", "group"); }
        if (typeof block.box === "boolean") node.dataset.box = block.box; if (block.n !== undefined) node.value = block.n;
        list.append(node);
      }); else part.append(waiting(piece));
      part.addEventListener("focusin", () => pick(i, false)); part.addEventListener("click", () => pick(i, false));
      paper.append(part);
    });
    if (busy && !work.pieces.length) paper.append(ghostLines(root.ownerDocument, "paper"));
    if (sourceLine(work)) paper.append(make("p", "studio-from", sourceLine(work)));
    return paper;
  }
  function table(rows, path, target, aligns = []) {
    const node = make("table"), body = make("tbody");
    rows.forEach((row, r) => { const tr = make("tr"); row.forEach((cell, c) => { const td = make(r ? "td" : "th", "", cell); if (aligns[c]) td.style.textAlign = aligns[c]; if (!busy) editable(td, target, path(r, c), `Row ${r + 1}, column ${c + 1}`); tr.append(td); }); body.append(tr); });
    node.append(body); return node;
  }
  const shown = value => typeof value === "number" ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : value;
  function drawSheet() {
    const paper = make("div", "studio-paper studio-sheet"), piece = work.pieces[0], title = make("h3", "", work.title);
    if (!busy) editable(title, work, ["title"], "Title");
    paper.append(title);
    if (piece.state !== "done") { paper.append(busy ? ghostLines(root.ownerDocument, "table") : waiting(piece)); return paper; }
    const { head, cells, total } = sheetCells(piece.sheet), signs = moneySigns(piece.sheet), money = (value, c) => typeof value === "number" && signs[c] ? `${value < 0 ? "-" : ""}${signs[c]}${shown(Math.abs(value))}` : shown(value), node = make("table"), wrap = make("div", "studio-grid"), thead = make("thead"), body = make("tbody"), top = make("tr");
    head.forEach((name, c) => { const th = make("th", "", name); th.scope = "col"; if (cells.some(row => typeof row[c].value === "number" || row[c].formula)) th.className = "studio-number"; if (!busy) editable(th, piece.sheet, ["rows", 0, c], `Name of column ${c + 1}`); top.append(th); });
    thead.append(top); node.append(thead);
    cells.forEach((row, r) => { const tr = make("tr"); row.forEach((cell, c) => {
      const td = make("td", typeof cell.value === "number" ? "studio-number" : "", money(cell.value, c));
      if (cell.formula) { td.classList.add("studio-worked"); td.title = "Worked out from the other columns"; }
      else if (!busy) { td.textContent = piece.sheet.rows[r + 1][c]; editable(td, piece.sheet, ["rows", r + 1, c], `${head[c] || `Column ${c + 1}`}, row ${r + 1}`); }
      tr.append(td); }); body.append(tr); });
    node.append(body);
    if (total) { const foot = make("tfoot"), tr = make("tr"); total.forEach((cell, c) => tr.append(make("td", cell.formula ? "studio-number studio-worked" : "", money(cell.value, c)))); foot.append(tr); node.append(foot); }
    wrap.append(node); paper.append(wrap);
    if (!busy) { const row = make("div", "pulse-actions"); row.append(button("Add a row", () => { if (piece.sheet.rows.length > LIMITS.rows) return; piece.sheet.rows.push(head.map(() => "")); keep(); render(); }), button("Remove last row", () => { const { rows } = piece.sheet; if (rows.length > 2) takeOut(rows, rows.length - 1); })); paper.append(row); }
    return paper;
  }

  function render() {
    root.dataset.kind = work?.kind ?? "none"; root.dataset.any = String(works.length > 0); root.toggleAttribute("data-show", showing); root.toggleAttribute("data-busy", busy);
    ui.list.replaceChildren(...works.map(w => {
      const row = make("li"), open = button("", () => { if (busy) { say("Let her finish this one, or press Stop.", "error"); return; } stopTalk(); work = w; at = 0; root.removeAttribute("data-browse"); say(""); render(); }, "pulse-story");
      open.setAttribute("aria-pressed", String(w === work)); open.dataset.kind = w.kind; open.append(make("strong", "", w.title || w.brief), make("small", "", KINDS[w.kind].name)); row.append(open); return row;
    }));
    ui.none.hidden = works.length > 0;
    const scroll = ui.stage.querySelector(".studio-paper")?.scrollTop ?? 0;
    ui.welcome.hidden = !!work; seatForm(ui.form, bar, work ? null : ui.welcome); ui.stage.hidden = !work; ui.side.hidden = !work || showing;
    ui.stop.hidden = !busy; ui.make.disabled = busy;
    if (!work) { ui.foot.hidden = true; return; }
    ui.foot.hidden = false;
    at = Math.min(at, Math.max(0, pieces() - 1));
    if (painted(work.kind)) {
      const strip = make("div", "studio-strip"); strip.setAttribute("role", "group"); strip.setAttribute("aria-label", "Versions");
      if (work.pieces.length > 1) work.pieces.forEach((p, i) => { const thumb = button("", () => pick(i)); thumb.setAttribute("aria-label", `Version ${i + 1}`); thumb.setAttribute("aria-pressed", String(i === at)); thumb.append(p.state === "done" ? faceNode(p, "", true) : make("span", "studio-soon")); strip.append(thumb); });
      ui.stage.replaceChildren(drawPicture(), strip); strip.children[at]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    } else if (work.kind === "slides") {
      const strip = make("div", "studio-strip"); strip.setAttribute("role", "group"); strip.setAttribute("aria-label", "Slides");
      if (!showing) for (let i = 0; i < pieces(); i++) { const thumb = button("", () => pick(i)); thumb.setAttribute("aria-label", `Slide ${i + 1}, ${i ? work.pieces[i - 1].heading : work.title}`); thumb.setAttribute("aria-pressed", String(i === at)); const face = drawSlide(i); face.setAttribute("aria-hidden", "true"); thumb.append(face); strip.append(thumb); }
      const main = make("div", "studio-main"); main.append(drawSlide(at, { edit: !busy && !showing })); if (busy && !work.pieces.length) main.firstChild.append(waitingTitle());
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
  function sceneSide(piece) {
    const parts = [], done = piece.state === "done", full = work.pieces.length >= PICTURE_LIMITS.versions && done;
    const field = (label, value, rows, more) => { const box = make("textarea"); box.rows = rows; box.value = value; box.setAttribute("aria-label", label); box.disabled = busy; box.addEventListener("keydown", e => e.stopPropagation()); Object.assign(box, more); return box; };
    const list = field("What it is built from", piece.words ?? "", 8, { maxLength: SCENE_LIMITS.words, placeholder: work.brief, spellcheck: false, className: "studio-list" });
    const pickOne = (label, all, value) => { const box = make("select"); box.setAttribute("aria-label", label); box.disabled = busy; for (const [id, name] of Object.entries(all)) { const o = make("option", "", name); o.value = id; box.append(o); } box.value = value; const r = make("label", "studio-row", label); r.append(box); return [box, r]; };
    const lines = () => list.value.trim() ? list.value.replace(/^\s*look\s*:.*\n?/im, "").replace(/^/, `Look: ${look.value}\n`) : "";
    const [look, lookRow] = pickOne("Lighting", LOOKS_3D, Object.keys(LOOKS_3D).find(id => new RegExp(`^look: ${id}`, "im").test(piece.words ?? "")) ?? "studio");
    const [shape, shapeRow] = pickOne("Shape", SHAPES, piece.shape), [size, sizeRow] = pickOne("Size", { quick: "Quick", large: "Large, slower" }, large ? "large" : "quick");
    size.addEventListener("change", () => { large = size.value === "large"; });
    const go = film => void version({ words: lines(), shape: shape.value, film });
    if (done) {
      const change = field("How to change this scene", "", 2, { maxLength: 300, placeholder: "Make it blue, add a tree…" });
      const turn = button("Change it", () => { const words = change.value.trim(); if (words) void version({ change: words, words: lines(), shape: shape.value, film: piece.film }); }, "studio-gold"); turn.disabled = busy || full;
      change.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); turn.click(); } });
      parts.push(make("h3", "", "Change this scene"), wrapped("studio-change", change, turn));
    }
    const again = button(done && !piece.film ? "Draw it again" : done ? "Make a picture of it" : "Build it", () => done || piece.words ? go(done ? false : piece.film) : void run()), film = button(piece.film && done ? "Film it again" : "Make a film of it", () => go(true)), row = wrapped("pulse-actions", again);
    again.disabled = film.disabled = busy || full; if (done) row.append(film);
    if (work.pieces.length > 1 && !busy) row.append(button("Remove this one", () => takeOut(work.pieces, at)));
    parts.push(make("h3", "", "What it is built from"), list, lookRow, shapeRow, sizeRow, row);
    if (done) {
      const save = (label, ext) => { const b = button(label, () => void store(ext)); b.disabled = busy || saving; return b; }, open = button("Open in Blender", () => { say("Opening Blender…"); void host.scenes.open(piece.id, event => say(sceneProgress(event))).then(() => say("Blender is opening with a copy of this scene. Save your own version there."), error => say(plainTrouble(error), "error")); }); open.disabled = busy;
      parts.push(make("h3", "", "Go on with it"), wrapped("pulse-actions", open, save("Save the Blender file", "blend"), save("Save the 3D model", "glb")));
    }
    parts.push(make("p", "pulse-note", `${piece.seconds ? `Built in Blender on this device in ${tookWords(piece.seconds)}. ` : ""}Each line is one thing: name, what it is, size, place, color and finish. You can change any of them. She builds from simple shapes, so people and detailed animals are beyond her.`));
    return parts;
  }
  function pictureSide(piece) {
    const film = work.kind === "video", parts = [], field = (label, value, rows, more) => { const box = make("textarea"); box.rows = rows; box.value = value; box.setAttribute("aria-label", label); box.disabled = busy; box.addEventListener("keydown", e => e.stopPropagation()); Object.assign(box, more); return box; };
    if (piece.state === "done" && !film) {
      const change = field("How to change this picture", "", 2, { maxLength: 300, placeholder: "Make it night, add a boat…" });
      const go = button("Change it", () => { const words = change.value.trim(); if (words) void version({ change: words, from: piece.id, shape: piece.shape, words: `${piece.words} ${words}`.slice(0, PICTURE_LIMITS.words) }); }, "studio-gold"); go.disabled = busy;
      change.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); go.click(); } });
      parts.push(make("h3", "", "Change this picture"), wrapped("studio-change", change, go));
      if (host.pictures.offered(true)) {
        const how = field("What should move", "", 2, { maxLength: 300, placeholder: "The waves roll in, the light turns…" }), move = button("Film this scene", () => void animate(piece, how.value.trim()), "studio-gold"); move.disabled = busy;
        how.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); move.click(); } });
        parts.push(make("h3", "", "Make a video of this scene"), wrapped("studio-change", how, move), make("p", "pulse-note", "A new video from the same words. It will not look exactly like this picture."));
      }
    }
    const words = field(film ? "What happens in it" : "What the painter was told", piece.words ?? "", 7, { maxLength: PICTURE_LIMITS.words, placeholder: work.brief });
    const shape = make("select"); shape.setAttribute("aria-label", "Shape"); shape.disabled = busy; for (const [id, name] of Object.entries(SHAPES)) { const o = make("option", "", name); o.value = id; shape.append(o); } shape.value = piece.shape;
    const size = make("select"); size.setAttribute("aria-label", "Size"); size.disabled = busy; for (const [id, name] of [["", "Quick"], ["1", "Large, slower"]]) { const o = make("option", "", name); o.value = id; size.append(o); } size.value = large ? "1" : ""; size.addEventListener("change", () => { large = !!size.value; });
    const again = button(film ? piece.state === "done" ? "Make a new one" : "Make it" : piece.state === "done" ? "Paint a new one" : "Paint it", () => void version({ words: words.value.trim(), shape: shape.value })); again.disabled = busy || work.pieces.length >= PICTURE_LIMITS.versions && piece.state === "done";
    const row = (label, node) => { const r = make("label", "studio-row", label); r.append(node); return r; };
    parts.push(make("h3", "", "What it shows"), words, row("Shape", shape), row("Size", size), wrapped("pulse-actions", again));
    if (work.pieces.length > 1 && !busy) again.after(button("Remove this one", () => takeOut(work.pieces, at)));
    if (film) parts.push(make("p", "pulse-note", `${piece.seconds ? `Made on this device in ${tookWords(piece.seconds)}. ` : ""}Five seconds, without sound. Hands, faces and fast movement often come out wrong. The saved file keeps a note of these words and that a program made it.`));
    else parts.push(make("p", "pulse-note", `${piece.seconds ? `Painted on this device in ${tookWords(piece.seconds)}. ` : ""}Hands, faces and lettering often come out wrong. The saved file keeps a note of these words and that a program painted it.`));
    return parts;
  }
  const wrapped = (className, ...nodes) => { const box = make("div", className); box.append(...nodes); return box; };
  function renderSide() {
    if (painted(work.kind)) { ui.side.replaceChildren(...(work.kind === "scene" ? sceneSide : pictureSide)(work.pieces[at])); return; }
    const piece = current(), one = KINDS[work.kind].one, parts = [];
    if (work.kind === "slides") {
      const looks = make("div", "studio-themes"); looks.setAttribute("role", "group"); looks.setAttribute("aria-label", "Look");
      for (const [id, t] of Object.entries(THEMES)) { const node = button(t.name, () => { work.theme = id; keep(); render(); }); node.setAttribute("aria-pressed", String((work.theme || "olympus") === id)); node.style.setProperty("--bg", `#${t.bg}`); node.style.setProperty("--ink", `#${t.accent}`); if (t.place) node.style.setProperty("--place", `url("./assets/slides/${t.place}.jpg")`); looks.append(node); }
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
        if (piece.state === "done" && canHoldPicture(piece) && host.pictures.offered()) {
          const line = make("div", "pulse-actions"), paintIt = button(piece.picture ? "New picture" : "Add a picture", () => void illustrate(piece)); paintIt.disabled = busy; line.append(paintIt);
          if (piece.picture) { const off = button("Take it off", () => pictureOff(piece)); off.disabled = busy; line.append(off); }
          parts.push(line);
        }
        const notes = make("textarea"); notes.rows = 5; notes.maxLength = LIMITS.notes; notes.value = piece.notes ?? ""; notes.disabled = busy; notes.setAttribute("aria-label", "What to say on this slide");
        notes.addEventListener("keydown", e => e.stopPropagation()); notes.addEventListener("change", () => { piece.notes = notes.value.trim(); keep(); });
        parts.push(make("h3", "", "What to say"), notes);
      }
      if (work.kind !== "sheet") {
        const i = work.pieces.indexOf(piece), row = make("div", "pulse-actions"), swap = by => { [work.pieces[i], work.pieces[i + by]] = [work.pieces[i + by], work.pieces[i]]; at += by; keep(); render(); };
        const up = button("Earlier", () => swap(-1)), down = button("Later", () => swap(1)), out = button("Remove", () => takeOut(work.pieces, i));
        up.disabled = busy || i === 0; down.disabled = busy || i === work.pieces.length - 1; out.disabled = busy || work.pieces.length < 2; row.append(up, down, out); parts.push(row);
      }
    }
    if (work.kind !== "sheet") {
      const form = make("form", "studio-change"), about = make("input"); about.maxLength = 120; about.placeholder = `Add a ${one} about…`; about.setAttribute("aria-label", `Add a ${one} about`);
      const go = make("button", "", "Add"); go.type = "submit"; go.disabled = busy || work.pieces.length >= KINDS[work.kind].max;
      about.addEventListener("keydown", e => e.stopPropagation());
      form.className = "studio-change studio-add"; form.append(about, go); form.addEventListener("submit", e => { e.preventDefault(); if (about.value.trim()) void add(about.value.trim()); }); parts.push(form);
    }
    // An empty sheet to fill in by hand says nothing that could be wrong.
    if (!work.pieces.every(piece => piece.sheet?.rows.slice(1).every(row => row.every(cell => !cell)))) parts.push(make("p", "pulse-note", work.source ? `Written by Athena from ${work.source}. Check it before you share it.` : plannedHere(work) ? "From the yearly US survey of household spending, released in October 2026 (Bureau of Labor Statistics). Only a start: your own bills count." : "Written by the model on this device, from what it knows. It can be wrong, so check facts before you share it."));
    ui.side.replaceChildren(...parts);
  }
  function renderFoot() {
    const film = work.kind === "scene" && current().film, done = ready(work).length, unfinished = work.pieces.some(p => p.state !== "done"), kind = KINDS[work.kind], out = [];
    if (showing) { out.push(button("Back", () => step(-1)), button(talking ? "Stop talking" : "Athena presents", () => talking ? stopTalk() : void present()), button("Next", () => step(1)), button("End", () => { stopTalk(); showing = false; render(); })); }
    else {
      if (unfinished && !busy) out.push(button(work.kind === "scene" ? "Build it" : work.kind === "video" ? "Make it" : work.kind === "picture" ? "Paint it" : "Keep writing", () => void run()));
      if (work.kind === "slides") out.push(button("Present", () => { showing = true; at = 0; render(); root.focus(); }));
      const save = button(saving ? "Saving…" : `Save as ${film ? "a video" : kind.file}`, () => void store(film ? "webm" : kind.ext), "studio-gold"); save.disabled = !done || busy || saving || painted(work.kind) && current().state !== "done"; out.push(save);
      if (!painted(work.kind)) { const more = button("Copy text", () => { void Promise.resolve(host.copy(workMarkdown(work))).then(() => say("Copied."), () => say("Copying did not work here.", "error")); }); more.disabled = !done; out.push(more); }
      if (work.kind === "document" && host.writer) { const go = button("Go on in Writer", () => void makeFile(work, kind.ext).then(bytes => host.writer(work.title, bytes)).catch(error => say(`The file could not be made. ${troubleNext(error)}`, "error"))); go.disabled = !done || busy; out.push(go); }
      if (work.kind === "sheet" && host.sheet) { const go = button("Go on in Spreadsheets", () => void makeFile(work, kind.ext).then(bytes => host.sheet(work.title, bytes)).catch(error => say(`The file could not be made. ${troubleNext(error)}`, "error"))); go.disabled = !done || busy; out.push(go); }
      if (host.edit && host.pictures.offered() && (film || work.kind === "video")) { const go = button("Cut it, add music", () => host.edit({ id: current().id, scene: work.kind === "scene", name: work.title.slice(0, 60) })); go.disabled = busy || current().state !== "done"; out.push(go); }
      const drop = button("Delete", () => { if (drop.dataset.sure) { const gone = idsOf(work); works = works.filter(w => w !== work); work = null; keep(); letGo(gone); say("Deleted."); render(); } else { drop.dataset.sure = "1"; drop.textContent = "Delete for good?"; setTimeout(() => { if (drop.isConnected) { delete drop.dataset.sure; drop.textContent = "Delete"; } }, 4000); } }); drop.disabled = busy; out.push(drop);
    }
    ui.tools.replaceChildren(...out);
  }

  // ── Making ──────────────────────────────────────────────────
  /** One question to the model. Waits its turn behind the chat. */
  async function ask(prompt, mine) {
    while (mine === job) {
      // From an article she writes with less imagination.
      const reply = await host.ask(prompt, "off", undefined, !!fromArticle());
      if (reply !== null) return reply;
      if (!host.modelLoaded()) throw new Error("She is not awake. Once she is, press Keep writing. If she stays asleep, wake her up on the Chat page.");
      await host.wait(600);
    }
    return null;
  }
  /** The parts of the owner's document that fit this piece. */
  const material = question => sources.get(work.id)?.(question) ?? "";
  const fromArticle = () => work?.source?.startsWith(WIKI) && sources.has(work.id);
  /** The app was closed in between: the article is opened again. Without internet she goes on from what she knows. */
  async function reopen() {
    const made = work; if (!made.source?.startsWith(WIKI) || sources.has(made.id)) return;
    const read = await host.about?.("", made.source.slice(WIKI.length)).catch(() => null); sources.set(made.id, read?.pick ?? (() => ""));
  }
  async function working(mine, act) {
    busy = true; render();
    try { await act(); }
    catch (error) { if (mine === job) say(/cancel/i.test(String(error)) ? painted(work?.kind) ? "Stopped." : "Stopped. Press Keep writing to go on." : plainTrouble(error), "error"); }
    if (mine !== job) return;
    busy = false; for (const p of work?.pieces ?? []) if (p.state === "writing") p.state = "waiting";
    keep(); render();
  }
  const read = (piece, reply) => work.kind === "slides" ? readSlide(piece.layout, reply) : work.kind === "document" ? readSection(piece.heading, reply) : null;
  async function writePiece(piece, mine, change = "") {
    const i = work.pieces.indexOf(piece), old = { ...piece }, had = piece.state === "done";
    if (work.kind === "scene") {
      piece.state = "writing"; render();
      if (!piece.words || piece.change && !piece.planned) { const list = await plot(piece, mine); if (mine !== job || list === null) return; piece.words = list; piece.planned = true; renderSide(); }
      const made = await construct(piece, mine); if (!made) return;
      delete piece.planned; fresh.add(made.id); Object.assign(piece, { state: "done", id: made.id, seconds: made.seconds }); return;
    }
    if (painted(work.kind)) {
      const film = work.kind === "video"; piece.state = "writing"; render();
      if (!piece.words) { say("Imagining it…"); piece.words = await describe(piece.scene ? `${piece.scene} ${work.brief}`.slice(0, PICTURE_LIMITS.words) : work.brief, mine, film ? videoPrompt(work.brief, piece.scene) : undefined); if (mine !== job) return; renderSide(); }
      // A change is told to the painter alone, beside the picture it is made from.
      const made = await paint({ words: piece.from ? piece.change : piece.words, shape: piece.shape, ...(piece.from ? { from: piece.from } : {}) }, mine, film); if (!made) return;
      delete piece.from; delete piece.scene; fresh.add(made.id); Object.assign(piece, { state: "done", id: made.id, seconds: made.seconds }); return;
    } else if (work.kind === "sheet") {
      const before = had ? pieceText(piece) : ""; piece.state = "writing"; leftBlank = usual = false; render();
      const given = had || change || sources.get(work.id) ? null : givenSheet(work.brief);
      if (given) { work.title = given.title; Object.assign(piece, { state: "done", sheet: { rows: given.rows, formulas: given.formulas } }); usual = !!given.usual; return; }
      for (let go = 0; go < 2; go++) {
        const reply = await ask(sheetPrompt({ brief: work.brief, change, before, source: material(work.brief) }), mine); if (reply === null) return;
        const shape = had || change || material(work.brief) ? null : sheetShape(work.brief), read = readSheet(shape?.formula ? `${reply}\nFormula: ${shape.formula}` : reply); if (!read || !go && !hasShape(read, shape)) continue;
        const sheet = leaveBlank(onlyGiven(read, `${work.brief} ${change} ${before} ${material(work.brief)}`), shape, work.brief);
        if (!had && sheet.title) work.title = sheet.title;
        Object.assign(piece, { state: "done", sheet: { rows: sheet.rows, formulas: sheet.formulas } });
        leftBlank = JSON.stringify(sheet.rows) !== JSON.stringify(read.rows); return;
      }
    } else {
      piece.state = "writing"; render(); await reopen(); if (mine !== job) return;
      const source = material(`${piece.heading} ${piece.covers}`), prompt = piecePrompt(work, i, { change: had ? change : "", source }), known = source && fromArticle() ? `${source} ${work.brief} ${change} ${piece.heading} ${piece.covers} ${had ? pieceText(piece) : ""}` : "";
      for (let go = 0; go < 2; go++) {
        const reply = await ask(prompt, mine); if (reply === null) return;
        let got = read(piece, reply); if (!got) continue;
        // A year or a size that the article does not give is written once more, and then left out.
        if (known && guessed(JSON.stringify(got), known)) { if (!go) continue; got = withoutGuesses(got, known); if (!got) continue; }
        if (work.kind === "slides") got.notes ||= old.notes ?? "";
        for (const key of ["points", "line", "left", "right", "rows", "blocks", "notes"]) delete piece[key];
        Object.assign(piece, got, { state: "done" }); return;
      }
    }
    if (had) { Object.assign(piece, old); throw new Error("Her new version could not be read, so the old one is kept. Try other words."); }
    piece.state = "failed";
  }
  /** Her own description of the picture. The plain wish is used when she is not loaded. */
  async function describe(wish, mine, prompt = picturePrompt(wish)) {
    if (pictureRefused(wish)) throw new Error(PICTURE_REFUSED);
    if (!host.modelLoaded()) return wish;
    const reply = await ask(prompt, mine); if (reply === null) return "";
    const words = readDescription(reply);
    if (words === null || pictureRefused(words)) throw new Error(PICTURE_REFUSED);
    return words || wish;
  }
  /** Another version of this picture: changed, or painted again. */
  async function version({ words, shape, change = "", from, film }) {
    if (busy || !work) return;
    if (pictureRefused(`${words} ${change}`) || host.screen(words) || change && host.screen(change)) { say(PICTURE_REFUSED, "aegis"); return; }
    if (work.kind === "scene" && words && sceneProblem(words)) { say(sceneProblem(words), "error"); return; }
    if (!paintable(work.kind)) return;
    const open = work.pieces[at].state === "done" ? null : work.pieces[at], piece = open ?? newPiece({ heading: change });
    Object.assign(piece, { words, change, shape, large, ...(from ? { from } : {}), ...(work.kind === "scene" ? { film: !!film } : {}) }); delete piece.planned; if (!open) { work.pieces.push(piece); at = work.pieces.length - 1; }
    const shown = work, ended = await run();
    // A version that never came is taken back out; the first one stays to be tried again.
    if (!ended && !open && work === shown && !busy) { const why = status; work.pieces = work.pieces.filter(p => p !== piece); render(); say(why, "error"); }
  }
  /** VIDEO-1: a new video of the scene in the open picture. Its words are used, not the picture: the model changes a picture it is given within a few frames. */
  function animate(piece, how = "") {
    if (busy || !work) return Promise.resolve(false);
    if (pictureRefused(how) || host.screen(how)) { say(PICTURE_REFUSED, "aegis"); return Promise.resolve(false); }
    return begin({ kind: "video", brief: how || "Bring this scene to life with gentle, natural movement.", shape: piece.shape, title: work.title, scene: piece.words });
  }
  let wanted = "picture";
  function paintable(kind = "picture") { wanted = kind; const why = kind === "scene" ? host.scenes.missing() : host.pictures.missing(kind === "video"); ui.get.hidden = !why || !host.pictures.offered(); if (why) say(why, "error"); return !why; }
  async function illustrate(piece) {
    if (busy || !paintable()) return;
    const mine = ++job;
    await working(mine, async () => {
      say("Imagining it…"); const words = await describe(slideWish(work, piece), mine); if (mine !== job) return;
      const made = await paint({ words, shape: "tall" }, mine); if (!made) return;
      const old = piece.picture; piece.picture = made.id; keep(); letGo([old]); say("Done.");
    });
  }
  async function run() {
    if (busy || !work) return;
    const mine = ++job, started = work, kind = KINDS[work.kind];
    await working(mine, async () => {
      for (const p of work.pieces) if (p.state === "failed") p.state = "waiting";
      for (let i = 0; i < work.pieces.length; i++) {
        const piece = work.pieces[i];
        if (piece.state === "done") continue;
        if (!painted(work.kind)) say(work.kind === "sheet" ? "Building the table…" : `Writing ${kind.one} ${i + 1} of ${work.pieces.length}: ${piece.heading}`);
        at = work.kind === "slides" ? i + 1 : i;
        await writePiece(piece, mine);
        if (mine !== job) return;
        keep(); render();
      }
      const failed = work.pieces.filter(p => p.state === "failed").length;
      say(failed ? `${failed} of ${work.pieces.length} could not be written. Press Keep writing to try again.` : painted(work.kind) ? "Done." : work.kind === "sheet" ? usual ? USUAL_SHARES : leftBlank ? "Done. I left the prices for you to fill in. Press any cell to change it." : "Done. Press any cell to change it." : "Done. Press any words to change them.", failed ? "error" : "");
      if (work.kind === "slides") at = 0;
    });
    return started.pieces.every(p => p.state === "done");
  }
  function dropOld(all) { works = all.slice(0, LIMITS.works); letGo(all.slice(LIMITS.works).flatMap(idsOf)); }
  /** Start something new. Resolves true when every piece was written. */
  async function begin({ kind, brief, count = 0, shape = "wide", title = "", scene = "", film = false, from: given = null }) {
    // "Five slides" are five with the title slide, which the deck always has.
    if (kind === "slides" && count > 2) count--;
    stopTalk(); showing = usual = false; ui.get.hidden = true;
    if (painted(kind)) {
      if (pictureRefused(brief)) { say(PICTURE_REFUSED, "aegis"); return false; }
      if (!paintable(kind)) { if (!scene) { ui.kind.value = kind; ui.ask.value = brief; } render(); if (scene) say(host.pictures.missing(true), "error"); return false; }
      work = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind, brief: brief.slice(0, LIMITS.brief), title: title || (kind === "scene" ? sceneTitle(brief) : pictureTitle(brief)), subtitle: "", theme: "", source: "", at: Date.now(), pieces: [newPiece({ heading: "", shape, large, ...(scene ? { scene } : {}), ...(kind === "scene" ? { film } : {}) })] };
      dropOld([work, ...works]); at = 0; const made = work, ended = await run();
      if (!ended && status === PICTURE_REFUSED && !busy) { works = works.filter(w => w !== made); if (work === made) work = null; render(); }
      return ended;
    }
    const mine = ++job, from = given ?? host.source(brief), source = from?.name ?? "";
    work = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind, brief: brief.slice(0, LIMITS.brief), title: "", subtitle: "", theme: "olympus", source, at: Date.now(), pieces: [newPiece({ heading: "" })] };
    if (kind === "slides") work.pieces = [];
    const made = work; if (from) sources.set(work.id, from.pick); dropOld([work, ...works]); at = 0;
    if (kind !== "sheet") {
      let plan = null; work.pieces = []; say(source ? `Reading ${source} and planning…` : "Planning it…");
      await working(mine, async () => {
        const read = from || !isFactual(work.brief) ? null : await host.about?.(subjectOf(work.brief)).catch(() => null) ?? null; if (mine !== job) return;
        if (read) { sources.set(made.id, read.pick); made.source = `${WIKI}${read.title}`.slice(0, 120); say(`Reading ${made.source} and planning…`); }
        const prompt = planPrompt({ kind, brief: work.brief, count, source: read?.plan ?? material(work.brief) });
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
  async function add(about, { heading = "", first = false, place = null, layout = "points" } = {}) {
    if (busy) return;
    if (heading) { const piece = newPiece({ heading, covers: about, ...(work.kind === "slides" ? { layout } : {}) }); if (place !== null) { work.pieces.splice(place, 0, piece); at = place + (work.kind === "slides" ? 1 : 0); } else if (first) { work.pieces.unshift(piece); at = work.kind === "slides" ? 1 : 0; } else { work.pieces.push(piece); at = pieces() - 1; } await run(); return; }
    const piece = newPiece({ heading: about.replace(/^./, c => c.toUpperCase()).slice(0, LIMITS.heading), covers: about, ...(work.kind === "slides" ? { layout: "points" } : {}) });
    work.pieces.splice(work.kind === "slides" ? at : at + 1, 0, piece); at++; await run();
  }
  function stop() { if (!busy) return; job++; busy = false; host.stopAsking(); host.pictures.stop(); host.scenes.stop(); for (const p of work?.pieces ?? []) if (p.state === "writing") p.state = "waiting"; const kept = work?.pieces.length; if (work && !kept) { works = works.filter(w => w !== work); work = null; } say(kept && !painted(work.kind) ? "Stopped. Press Keep writing to go on." : "Stopped."); keep(); render(); }
  async function store(ext) {
    saving = true; renderFoot(); say("Making the file…");
    try { const saved = await host.save(fileName(work, ext), await (work.kind === "scene" ? host.scenes.read(current().id, ext) : makeFile(painted(work.kind) ? { ...work, pieces: [current()] } : work, ext, host.pictures.read))); if (saved) lastFile = { work, name: saved }; say(saved ? `Saved ${saved}.` : "Not saved."); }
    catch (error) { say(`The file could not be saved. ${troubleNext(error)}`, "error"); }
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
  /** ANSWER-DOC-1: something she already wrote, as it stands. False while she is writing another. */
  function take({ title, pieces: parts, kind = "document", source = "" }, brief = "") {
    if (busy) return false;
    stopTalk(); showing = false;
    work = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind, brief: (brief || title).slice(0, LIMITS.brief), title, subtitle: "", theme: "olympus", source, at: Date.now(), pieces: parts };
    dropOld([work, ...works]); at = 0; keep();
    if (!root.open) root.showModal();
    root.removeAttribute("data-browse"); say(kind === "sheet" ? "Press any cell to change it, then save it." : "Change any words here, then save it."); render();
    // What comes next is saving it, not another new one.
    ui.tools.querySelector(".studio-gold")?.focus({ preventScroll: true }); return true;
  }
  /** One more slide or section at the end of what is open. Null when there is nothing to add to. */
  function extend(about, more) {
    if (busy || !work || !["slides", "document"].includes(work.kind) || !work.pieces.length || work.pieces.length >= KINDS[work.kind].max) return null;
    stopTalk(); showing = false; at = work.kind === "slides" ? work.pieces.length : work.pieces.length - 1;
    if (!root.open) root.showModal();
    root.removeAttribute("data-browse"); held(); const to = work, spot = more?.first ? 0 : Math.min(more?.place ?? work.pieces.length, work.pieces.length), last = spot + (work.kind === "slides" ? 1 : 0);
    return add(about, more).then(() => { if (work === to && !busy) { at = last; render(); } return to.pieces.at(spot).state === "done"; });
  }
  // STUDIO-TALK-1: what the owner says about it in the chat. The last change can be taken back.
  let earlier = null, later = null, lastFile = null;
  const standing = () => ({ work, title: work.title, subtitle: work.subtitle, theme: work.theme, pieces: structuredClone(work.pieces), at }), held = () => { earlier = standing(); later = null; };
  const stands = then => { const { work: _, at: place, ...rest } = then; Object.assign(work, rest); at = Math.max(0, Math.min(place, pieces() - 1)); };
  function shows(line) { stopTalk(); showing = false; if (!root.open) root.showModal(); root.removeAttribute("data-browse"); say(line); keep(); render(); }
  /** A new sheet, a new name, or one slide or section less. False while she is writing. */
  function revise({ sheet, title, drop, pieces: parts, subtitle, theme, at: place }, line = "Changed.") {
    if (busy || !work) return false; held();
    if (sheet) work.pieces[0].sheet = sheet; if (title) work.title = title.slice(0, LIMITS.heading); if (subtitle !== undefined) work.subtitle = subtitle; if (theme) work.theme = theme;
    if (parts) work.pieces = parts; if (place !== undefined) at = Math.max(0, Math.min(pieces() - 1, place + (work.kind === "slides" ? 1 : 0)));
    if (drop !== undefined) { work.pieces.splice(drop, 1); at = Math.max(0, Math.min(at, pieces() - 1)); }
    shows(line); return true;
  }
  /** One piece, or all of them, written again the way it was asked. Null when there is nothing to change. */
  function change(words, only = null, layout = "") {
    const list = work && !busy && !painted(work.kind) ? (only === null ? work.pieces : [work.pieces[only]]).filter(piece => piece?.state === "done") : []; if (!list.length) return null;
    held(); const shapes = list.map(piece => piece.layout); if (layout) for (const piece of list) piece.layout = layout; shows("Rewriting…"); const mine = ++job, to = work; let failed = 0;
    return working(mine, async () => { for (const piece of list) { at = work.kind === "slides" ? work.pieces.indexOf(piece) + 1 : work.pieces.indexOf(piece); await writePiece(piece, mine, words); if (mine !== job) return; if (piece.state !== "done") failed++; keep(); } say(failed ? "Not all of it could be changed." : "Changed."); }).then(() => { if (layout && (mine !== job || status !== "Changed.")) { list.forEach((piece, i) => { if (!fitsLayout(piece)) piece.layout = shapes[i]; }); render(); } }).then(() => work === to && !busy && !failed && mine === job);
  }
  function undo() {
    if (busy || !earlier || earlier.work !== work) return false;
    const then = earlier; later = standing(); stands(then); earlier = null; shows("Taken back."); return true;
  }
  function redo() {
    if (busy || !later || later.work !== work) return false;
    const then = later; earlier = standing(); stands(then); later = null; shows("Changed again."); return true;
  }
  /** STUDIO-REAL-1: the page does what was said in the chat. Nothing of it is written by her model. */
  function real(wish) {
    if (!work) return false;
    const slides = work.kind === "slides", front = () => { if (!root.open) root.showModal(); root.removeAttribute("data-browse"); };
    if (wish.do === "open") { front(); render(); return true; }
    if (wish.do === "present" || wish.do === "aloud" && slides) { front(); stopTalk(); showing = true; at = 0; render(); root.focus(); if (wish.do === "aloud") void present(); return true; }
    if (wish.do === "aloud") { const words = workMarkdown(work).replace(/^#+ /gm, "").replace(/^\|(?:---\|)+$\n?/gm, "").replace(/^\| ?(.*?) ?\|$/gm, (_, row) => `${row.split(" | ").filter(cell => cell.trim()).join(", ")}.`); void host.speak(words); return true; }
    if (wish.do === "end") { stopTalk(); showing = false; render(); return true; }
    if (wish.do === "step" || wish.do === "go") { const to = wish.do === "go" ? wish.at + (slides ? 1 : 0) : at + wish.by; if (to < 0 || to >= pieces()) return false; front(); stopTalk(); pick(to); return true; }
    if (wish.do === "twin") { const twin = { ...structuredClone(work), id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, title: `${work.title.slice(0, LIMITS.heading - 4)} (2)`, at: Date.now() }; for (const piece of twin.pieces) delete piece.picture; const from = sources.get(work.id); if (from) sources.set(twin.id, from); work = twin; dropOld([work, ...works]); keep(); return true; }
    if (wish.do === "nopicture") { const piece = work.pieces[wish.at]; if (!piece?.picture) return false; front(); pictureOff(piece); return true; }
    return false;
  }
  /** A picture for one slide. Null when it cannot be painted; `status` says why. */
  function illustrated(i) {
    const piece = work?.kind === "slides" && !busy ? work.pieces[i] : null, had = piece?.picture; if (piece?.state !== "done" || !canHoldPicture(piece)) return null;
    if (!root.open) root.showModal(); root.removeAttribute("data-browse"); at = i + 1; render(); if (!paintable()) return null;
    return illustrate(piece).then(() => piece.picture && piece.picture !== had);
  }
  /** VIDEO-1: "make it move". Null when no finished picture is open. */
  function move() {
    const piece = work?.kind === "picture" && !busy ? work.pieces[at] : null;
    if (piece?.state !== "done") return null;
    if (!root.open) root.showModal();
    root.removeAttribute("data-browse"); return animate(piece);
  }
  /** STUDIO-TALK-1: the picture on the page painted once more, the way it was said. Null when that is not possible; `status` says why. */
  function repaint({ change: words = "", shape, again }) {
    const piece = work?.kind === "picture" && !busy ? current() : null; if (piece?.state !== "done" || work.pieces.length >= PICTURE_LIMITS.versions || !paintable()) return null;
    if (!root.open) root.showModal(); root.removeAttribute("data-browse"); const many = work.pieces.length, to = work;
    return version(words ? { change: words, from: piece.id, shape: piece.shape, words: `${piece.words} ${words}`.slice(0, PICTURE_LIMITS.words) } : { words: piece.words, shape: again ? piece.shape : shape }).then(() => work === to && work.pieces.length > many && work.pieces.at(-1).state === "done");
  }
  /** "Save it": the same as the gold button. @returns "" when it goes well, else why not */
  function file() {
    if (!work || busy || saving || !(painted(work.kind) ? current()?.state === "done" : work.pieces.some(piece => piece.state === "done"))) return busy ? "I'm still working on it. Say it again when it is done." : "There is nothing finished in the Studio to save yet.";
    if (!root.open) root.showModal(); root.removeAttribute("data-browse"); void store(work.kind === "video" || work.kind === "scene" && current().film ? work.kind === "scene" ? "webm" : KINDS[work.kind].ext : KINDS[work.kind].ext); return "";
  }
  function close() { stopTalk(); showing = false; if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => {
    e.preventDefault(); const words = ui.ask.value.trim(); if (!words || busy) return;
    if (host.screen(words)) { say("Aegis stopped that request. Say it another way.", "aegis"); return; }
    if (ui.kind.value === "scene") { ui.ask.value = ""; ui.ask.blur(); void begin({ kind: "scene", shape: shapeIn(words), ...(parseSceneRequest(words)?.brief ? parseSceneRequest(words) : { brief: words, film: /\b(?:animat\w*|spinning|bouncing)\b/i.test(words) }) }); return; }
    if (painted(ui.kind.value) && !/^(?:make|create|write|build) .*\b(?:slides?|document|report|spreadsheet)\b/i.test(words)) { ui.ask.value = ""; ui.ask.blur(); void begin({ kind: ui.kind.value, brief: words, shape: ui.kind.value === "video" ? parseStudioRequest(`make a video of ${words}`)?.shape : shapeIn(words) }); return; }
    const parsed = parseStudioRequest(words); ui.ask.value = ""; ui.ask.blur();
    void begin({ kind: parsed?.kind ?? ui.kind.value, brief: parsed?.brief || words, count: parsed?.count ?? 0 });
  });
  for (const node of root.querySelectorAll("[data-example]")) node.addEventListener("click", () => { ui.kind.value = node.dataset.kind; ui.ask.value = node.dataset.example; ui.ask.focus(); });
  ui.stop.addEventListener("click", stop);
  ui.get.addEventListener("click", () => { close(); (wanted === "scene" ? host.scenes : host.pictures).get(wanted === "video"); });
  ui.browse.addEventListener("click", () => { const on = root.toggleAttribute("data-browse"); ui.browse.setAttribute("aria-pressed", String(on)); });
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (showing) { e.preventDefault(); stopTalk(); showing = false; render(); } });
  root.addEventListener("close", () => { stopTalk(); showing = false; if (taken.on) say(""); });
  root.addEventListener("keydown", e => {
    if (work?.kind !== "slides" || /^(?:INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const by = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, ...(showing ? { " ": 1 } : {}) }[e.key];
    if (by && !(e.key === " " && e.target.localName === "button")) { e.preventDefault(); showing ? step(by) : pick(at + by); }
  });
  render();
  return Object.freeze({ open, take, extend, move, repaint, file, revise, change, undo, redo, real, illustrated, run,
    /** What a sentence about the work is read with (studio-real.mjs). */
    get here() { return { at: work?.kind === "slides" ? at - 1 : at, open: root.open, showing, undoable: !busy && !!earlier && earlier.work === work, redoable: !busy && !!later && later.work === work, before: earlier?.work === work ? earlier?.pieces[0]?.sheet : undefined, saved: lastFile?.work === work ? lastFile?.name : "", paints: host.pictures.offered() && !host.pictures.missing(false) }; }, close, stop, forget, get isOpen() { return root.open; }, get busy() { return busy; }, get usual() { return usual; }, get work() { return work; }, get status() { return status; } });
}
