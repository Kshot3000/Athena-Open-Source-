/**
 * PDF-PAGES-1: the PDF page. First a place to choose files, then all pages as
 * they will be saved, then one page to write on or sign. PDF.js draws, pdf-pages.mjs
 * writes. Files are read into memory only: nothing is stored or sent, and what is
 * saved is always a new file.
 */
import { openPicture } from "./document-source.mjs";
import { answerPages, boxesOf, createBoxes, drawnAs } from "./pdf-form.mjs";
import { PDF_LIMITS, PICTURES, acrossPage, buildPdf, coverPages, isBlacked, markPage, movePages, newName, newPage, numberPages, numbersOf, openForWriting, photoPdf, pictureName, pictureScale, shiftPages, stampOf, stampPages, turnPages, withoutPages } from "./pdf-pages.mjs";
import { bare, covered, fewWords, findOn, lettersOf, lettersRead, mayHave, onOne, pictured, pictureParts, readable, unseen } from "./pdf-hide.mjs";
import { pagesIn } from "./paper-talk.mjs";
import { choicesOf, firstChoice, smallerPdfs } from "./pdf-smaller.mjs";
import { createTextReader, doubtful } from "./text-reader.mjs";
import { getStroke } from "./vendor/board/freehand.mjs";

const INK = "#0a1a52", LETTERS = '"Athena PDF",Arial,Helvetica,sans-serif', LINE = 1.2, HAND = "Caveat", MAY_CHANGE = 0x08, PHOTO_SIDE = 2600, SCAN_SIDE = 2200, SCAN_SHARE = .4, PART_SCALE = 3, PART_SIDE = 2700, PART_EDGE = 24, FEW = 8;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

let library;
const drawer = () => library ??= import("./vendor/pdfjs/pdf.min.mjs").then(pdfjs => {
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href; return pdfjs;
}, error => { library = undefined; throw error; });
/** PDF.js's AnnotationMode.ENABLE_STORAGE. */
const WITH_ANSWERS = 3;
const plain = text => Object.assign(new Error(text), { plain: true });

/** @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 *  @param host.saveMany {folder(), add(name, bytes)} for many files into one folder
 *  @param host.word(file) opens a PDF as a Word document
 *  @param host.locale for today's date */
export function createPdfView(root, host) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-pdf]")].map(node => [node.dataset.pdf, node]));
  const sources = new Map(), images = new Map(), thumbs = new Map();
  let pages = [], chosen = new Set(), past = [], task = "", one = null, mark = null, zoom = 1, busy = false, round = 0, strokes = [], signs = 0, saying = 0, under = 0, wish = {}, kept = null, making = 0, made = null, covering = false, kind = "", topic = "", touched = "", saved = "", places = null, looking = 0, reader = null;

  function say(text, tone = "") { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text && !tone) saying = setTimeout(() => say(""), 7000); }
  const pageOf = id => pages.find(page => page.id === id), sizeOf = page => sources.get(page.source).sheets[page.index];
  const standing = page => (sizeOf(page).rotate + page.turn) % 360;
  const viewOf = (page, scale) => sizeOf(page).getViewport({ scale, rotation: standing(page) });
  /** Page numbers and a watermark follow when pages are moved, turned, added or removed. */
  function settled(next, before = pages) {
    if (next.length === before.length && next.every((page, at) => page.id === before[at].id && page.turn === before[at].turn)) return next;
    const style = numbersOf(before) ?? numbersOf(next), across = stampOf(before) ?? stampOf(next); if (style) next = numberPages(next, style, numberPlace);
    return across ? stampPages(next, across, stampPlace) : next;
  }
  /** Every change goes through here, so every change can be taken back. */
  function set(next, keep = true) { if (keep) { past.push(pages); if (past.length > 60) past.shift(); } pages = settled(next); chosen = new Set([...chosen].filter(id => pageOf(id))); }

  /** A small window in the page: what is behind it waits. */
  function card(node, shown) { node.hidden = !shown; for (const part of root.querySelectorAll(".pdf-first,.pdf-all,.pdf-one")) part.inert = shown; }

  // ── Files in ───────────────────────────────────────────────
  function askPassword(name, wrong, changes) {
    ui.why.textContent = wrong ? "That password does not fit. Try it again." : changes ? `The maker of ${name} locked it against changes. The password for changes opens it.` : `${name} needs its password.`;
    ui.password.value = ""; card(ui.lock, true); ui.password.focus();
    return new Promise(done => {
      const end = value => { card(ui.lock, false); ui.password.value = ""; ui.lock.removeEventListener("submit", yes); ui.skip.removeEventListener("click", no); root.removeEventListener("close", no); done(value); };
      const yes = event => { event.preventDefault(); end(ui.password.value); }, no = () => end(null);
      ui.lock.addEventListener("submit", yes); ui.skip.addEventListener("click", no); root.addEventListener("close", no);
    });
  }
  async function readPdf(name, bytes) {
    const pdfjs = await drawer(), assets = new URL("./vendor/pdfjs/", import.meta.url).href;
    let password = "", asked = false, changes = false;
    for (;;) {
      const loading = pdfjs.getDocument({ data: bytes.slice(), password, verbosity: 0, enableXfa: false, disableFontFace: true, useSystemFonts: false,
        cMapUrl: `${assets}cmaps/`, cMapPacked: true, standardFontDataUrl: `${assets}standard_fonts/`, wasmUrl: `${assets}wasm/` });
      let shown;
      try { shown = await loading.promise; }
      catch (error) {
        void loading.destroy().catch(() => {}); if (error?.name !== "PasswordException") throw plain(`${name} is damaged and could not be opened.`);
      }
      // A file that opens without a password but not for changes: a password that then fits is its maker's.
      const rights = shown && await shown.getPermissions(), mayChange = !rights || rights.has(MAY_CHANGE) || changes;
      if (shown && !mayChange && password) { void loading.destroy(); throw plain(`${name} is locked against changes by its maker.`); }
      if (shown && mayChange) {
        try { await openForWriting(bytes, password); } catch { void loading.destroy(); throw plain(`${name} is damaged and could not be opened.`); }
        if (pages.length + shown.numPages > PDF_LIMITS.pages) { void loading.destroy(); throw plain("That is more than 500 pages. Save this one first, then start another."); }
        const sheets = []; for (let at = 1; at <= shown.numPages; at++) sheets.push(await shown.getPage(at));
        return { name, bytes, password, loading, sheets, filled: shown.annotationStorage };
      }
      if (shown) { changes = true; void loading.destroy(); }
      const given = await askPassword(name, asked && !shown, changes); asked = true; if (given === null) return null; password = given;
    }
  }
  async function readPhoto(file) {
    let picture; try { picture = await openPicture(file, window); } catch (error) { throw plain(/^This is (?:not )?a/.test(error.message) ? `${file.name} could not be opened. Choose PDF, JPEG, PNG or WebP files.` : error.message); }
    const less = Math.min(1, PHOTO_SIDE / Math.max(picture.width, picture.height)), canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(picture.width * less)); canvas.height = Math.max(1, Math.round(picture.height * less));
    const pen = canvas.getContext("2d"); pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height); pen.imageSmoothingQuality = "high"; pen.drawImage(picture, 0, 0, canvas.width, canvas.height); picture.close();
    return photoPdf(await bytesOf(canvas, "image/jpeg", .88));
  }
  const bytesOf = async (canvas, type, quality) => { const blob = await new Promise(done => canvas.toBlob(done, type, quality)); if (!blob) throw Error("no picture"); return new Uint8Array(await blob.arrayBuffer()); };
  async function add(files) {
    if (busy || !files.length) return; busy = true; say("Opening…", "wait"); refresh();
    const before = pages, mine = round; let trouble = "", added = 0;
    for (const file of files) {
      try {
        const held = [...sources.values()].reduce((sum, { bytes }) => sum + bytes.length, 0); if (held + file.size > PDF_LIMITS.bytes) throw plain("Together these files are over 80 MB. Choose fewer or smaller ones.");
        const bytes = new Uint8Array(await file.arrayBuffer()), isPdf = new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-");
        const read = await readPdf(file.name, isPdf ? bytes : await readPhoto(file)); if (mine !== round) { void read?.loading.destroy(); return; }
        if (!read) continue;
        const id = `file${sources.size + 1}`; sources.set(id, { ...read, file, texts: [], letters: [], seen: [], shown: [], boxes: [] }); pages = settled([...pages, ...read.sheets.map((_, at) => newPage(id, at))]); added += read.sheets.length;
      } catch (error) { trouble = error?.plain ? error.message : `${file.name} could not be opened. Choose PDF, JPEG, PNG or WebP files.`; }
    }
    busy = false; if (added && before.length) past.push(before);
    say(trouble, trouble ? "error" : "");
    if (added && !before.length && (task === "sign" || task === "fill")) { openPage(task === "sign" ? pages.at(-1).id : pages[0].id, task !== "sign"); if (!trouble) say(task === "sign" ? "Go to the page that needs your name, then press Sign." : "Press Write, Today's date or Tick, then drag it to its place."); }
    else render();
    if (added && !before.length) { chooseAsked(); CARDS[task]?.(); }
    if (added) task = "";
  }

  // ── Drawing. One page at a time, the nearest first. ────────
  const imageOf = url => { if (!images.has(url)) images.set(url, new Promise((done, fail) => { const image = new window.Image(); image.onload = () => done(image); image.onerror = fail; image.src = url; })); return images.get(url); };
  const jobs = []; let drawing = false;
  async function work() {
    if (drawing) return; drawing = true;
    while (jobs.length) { const job = jobs.shift(); try { await job(); } catch { /* a page that will not draw stays white */ } }
    drawing = false;
  }
  /** PDF-FORM-1: the boxes of a form on this page. */
  const boxesOn = page => sources.get(page.source).boxes[page.index] ??= sizeOf(page).getAnnotations().then(boxesOf, () => []);
  /** How PDF.js is asked for a page: with what was filled in, once something was. */
  const asFilled = (page, boxes) => {
    const { filled } = sources.get(page.source); for (const [id] of [...filled]) filled.remove(id); if (!page.answers) return {};
    for (const [id, value] of drawnAs(boxes, page.answers)) filled.setValue(id, value); return { annotationMode: WITH_ANSWERS };
  };
  async function paint(canvas, page, scale, marks = true) {
    const view = viewOf(page, scale), fresh = document.createElement("canvas"), boxes = page.answers ? await boxesOn(page) : []; fresh.width = Math.max(1, Math.round(view.width)); fresh.height = Math.max(1, Math.round(view.height));
    await sizeOf(page).render({ canvas: fresh, viewport: view, background: "#fff", ...asFilled(page, boxes) }).promise;
    const pen = canvas.getContext("2d"); canvas.width = fresh.width; canvas.height = fresh.height; pen.drawImage(fresh, 0, 0);
    for (const each of [...page.stamp ? [page.stamp] : [], ...marks ? page.marks : [], ...page.number ? [page.number] : []]) {
      const [x, y] = view.convertToViewportPoint(each.x, each.y); pen.save(); pen.globalAlpha = each.clear ?? 1; pen.translate(x, y); pen.rotate((standing(page) - each.up) * Math.PI / 180);
      if (each.kind === "cover") { pen.fillStyle = "#000"; pen.fillRect(-each.w * scale / 2, -each.h * scale / 2, each.w * scale, each.h * scale); }
      else if (each.kind === "text") { pen.font = `${each.size * scale}px ${LETTERS}`; pen.fillStyle = each.ink ?? INK; pen.textBaseline = "alphabetic"; pen.fillText(each.text, -each.w * scale / 2, each.h * scale * .29); }
      else pen.drawImage(await imageOf(each.url), -each.w * scale / 2, -each.h * scale / 2, each.w * scale, each.h * scale);
      pen.restore();
    }
  }
  const seen = new window.IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) { seen.unobserve(target); drawThumb(target.dataset.id); }
  }, { root: ui.list, rootMargin: "300px" });
  const thumbSide = () => pages.length <= FEW ? 300 : 210;
  function drawThumb(id) {
    jobs.push(async () => { const page = pageOf(id), thumb = thumbs.get(id); if (!page || !thumb || thumb.drawn === page && thumb.side >= thumbSide()) return; const { width, height } = viewOf(page, 1), side = thumbSide(); await paint(thumb.canvas, page, side * Math.min(2, window.devicePixelRatio || 1) / Math.max(width, height)); thumb.drawn = page; thumb.side = side; });
    void work();
  }

  // ── All pages ──────────────────────────────────────────────
  function thumbFor(page) {
    const item = document.createElement("li"), button = document.createElement("button"), canvas = document.createElement("canvas"), words = document.createElement("span");
    item.dataset.id = page.id; button.type = "button"; button.className = "pdf-thumb"; canvas.width = 8; canvas.height = 11; button.append(canvas, words); item.append(button);
    button.addEventListener("click", () => { if (dragged) return; if (chosen.has(page.id)) chosen.delete(page.id); else chosen.add(page.id); more(false); refresh(); item.scrollIntoView({ block: "nearest" }); });
    button.addEventListener("dblclick", () => openPage(page.id)); button.addEventListener("pointerdown", event => startDrag(event, page.id));
    return { item, button, canvas, words, drawn: null };
  }
  /** On a phone, the tools for the whole file wait behind one button. */
  function more(open) { root.toggleAttribute("data-more", open); ui.more.setAttribute("aria-expanded", String(open)); }
  function refresh() {
    const only = pages.length === 1, some = chosen.size > 0 || only;
    root.dataset.state = !pages.length ? "none" : one ? "one" : "all"; root.toggleAttribute("aria-busy", busy); root.toggleAttribute("data-picked", chosen.size > 0);
    // Only what can be done now is there to be pressed.
    ui.turn.hidden = !some; ui.earlier.hidden = ui.later.hidden = ui.remove.hidden = !chosen.size || only; root.toggleAttribute("data-few", pages.length <= FEW); ui.undo.hidden = !past.length; ui.turn.disabled = ui.remove.disabled = busy;
    if (document.activeElement?.hidden && ui.undo.closest(".pdf-all").contains(document.activeElement)) ui.list.focus({ preventScroll: true });
    ui.earlier.disabled = busy || !chosen.size || shiftPages(pages, chosen, -1).every((page, at) => page === pages[at]); ui.later.disabled = busy || !chosen.size || shiftPages(pages, chosen, 1).every((page, at) => page === pages[at]);
    for (const name of ["choose", "add", "write", "shrink", "number", "stamp", "blackout", "pictures", "protect", "save", "part", "over"]) ui[name].disabled = busy; ui.undo.disabled = busy;
    ui.part.hidden = !chosen.size || chosen.size === pages.length;
    ui.count.textContent = chosen.size ? `${chosen.size} of ${pages.length} chosen` : pages.length === 1 ? "1 page" : `${pages.length} pages. Press one to choose it.`;
    pages.forEach((page, at) => { const thumb = thumbs.get(page.id); if (!thumb) return; const words = `Page ${at + 1}`; if (thumb.words.textContent !== words) thumb.words.textContent = words; thumb.button.setAttribute("aria-pressed", String(chosen.has(page.id))); });
  }
  function render() {
    for (const [id, thumb] of thumbs) if (!pageOf(id)) { seen.unobserve(thumb.item); thumb.item.remove(); thumbs.delete(id); }
    pages.forEach((page, at) => {
      if (!thumbs.has(page.id)) thumbs.set(page.id, thumbFor(page)); const thumb = thumbs.get(page.id);
      if (ui.list.children[at] !== thumb.item) ui.list.insertBefore(thumb.item, ui.list.children[at] ?? null);
      if (thumb.drawn !== page || thumb.side < thumbSide()) seen.observe(thumb.item);
    });
    refresh();
  }
  const acted = () => pages.length === 1 ? new Set([pages[0].id]) : chosen;
  // Dragging with a mouse. A finger scrolls the list, and has Move earlier and Move later.
  let dragged = false;
  function startDrag(event, id) {
    dragged = false; if (event.pointerType === "touch" || event.button !== 0 || busy || pages.length < 2) return;
    const ids = chosen.has(id) ? new Set(chosen) : new Set([id]), from = [event.clientX, event.clientY]; let before;
    const clear = () => { for (const { item } of thumbs.values()) delete item.dataset.drop; };
    const move = now => {
      if (!dragged && Math.hypot(now.clientX - from[0], now.clientY - from[1]) < 7) return;
      if (!dragged) { dragged = true; ui.list.dataset.dragging = ""; for (const each of ids) thumbs.get(each).item.dataset.moving = ""; }
      const box = ui.list.getBoundingClientRect(); if (now.clientY < box.top + 40) ui.list.scrollTop -= 14; else if (now.clientY > box.bottom - 40) ui.list.scrollTop += 14;
      clear(); before = undefined; const item = document.elementFromPoint(now.clientX, now.clientY)?.closest?.(".pdf-list li"); if (!item) return;
      const side = item.getBoundingClientRect(), after = now.clientX > side.left + side.width / 2, at = pages.findIndex(page => page.id === item.dataset.id);
      item.dataset.drop = after ? "after" : "before"; let to = after ? at + 1 : at; while (pages[to] && ids.has(pages[to].id)) to++; before = pages[to]?.id ?? null;
    };
    const end = done => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", drop); window.removeEventListener("pointercancel", stop); clear(); delete ui.list.dataset.dragging; for (const { item } of thumbs.values()) delete item.dataset.moving;
      if (done && dragged && before !== undefined) { const next = movePages(pages, ids, before); if (next.some((page, at) => page !== pages[at])) { set(next); render(); } }
      setTimeout(() => { dragged = false; });
    };
    const drop = () => end(true), stop = () => end(false);
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", drop); window.addEventListener("pointercancel", stop);
  }

  // ── One page ───────────────────────────────────────────────
  const measuring = document.createElement("canvas").getContext("2d");
  /** The room words take, in the page's own measure. */
  const roomFor = (text, size) => { measuring.font = `100px ${LETTERS}`; return { w: Math.max(size * .5, measuring.measureText(text || "Your words").width * size / 100), h: size * LINE }; };
  const markOf = () => pageOf(one)?.marks[mark] ?? null;
  let scale = 1, whole = 1, painted = null, near = false, signAt = null;
  function openPage(id, tell = true) { one = id; mark = null; painted = null; refresh(); void showPage(); if (tell) void tellBoxes(); }
  function closePage() { dropEmpty(); say(""); cover(false); one = null; mark = null; if (near) { near = false; zoom = 1; } render(); }
  /** The boxes of a form. One that is too small to write in comes closer first, and stays so until the page is left. */
  const boxes = createBoxes(ui.boxes, {
    answer(box, value) { const page = pageOf(one); if (!page || (page.answers?.[box.name] ?? box.value) === value) { boxes.settle(); return; } set(answerPages(pages, page.source, box.name, value)); say(""); void showPage(false); },
    near(node, box) {
      if (box.long) return; const coarse = window.matchMedia("(pointer:coarse)").matches, high = node.getBoundingClientRect().height; if (high >= (coarse ? 22 : 15)) return;
      zoom = Math.min(4, zoom * (coarse ? 27 : 19) / high); near = true; void showPage(false); node.scrollIntoView({ block: "center", inline: "nearest" }); ui.stage.scrollLeft = Math.max(0, node.offsetLeft - ui.stage.clientWidth * .25);
    },
    sign(box) { signAt = box; cover(false); void openPad(); },
  });
  async function tellBoxes() { const page = pageOf(one); if (!page) return; const list = await boxesOn(page); if (page.id === one && list.length && !page.answers && !ui.said.dataset.tone) say("Press a box on the page to fill it in."); }
  function dropEmpty() { boxes.flush(); const page = pageOf(one); if (page?.marks.some(each => each.kind === "text" && !each.text.trim())) { set(markPage(pages, one, page.marks.filter(each => each.kind !== "text" || each.text.trim())), false); mark = null; } }
  /** @param fit the page is measured against its room again. Not while somebody writes: a phone's keyboard takes room for a moment. */
  async function showPage(fit = true) {
    const page = pageOf(one); if (!page) return; const at = pages.indexOf(page), full = viewOf(page, 1), box = ui.stage.getBoundingClientRect(), rim = parseFloat(window.getComputedStyle(ui.stage).scrollPaddingTop) || 0; // the writing mat about it (MAT-1)
    ui.where.textContent = `${at + 1} of ${pages.length}`; ui.before.disabled = at === 0; ui.after.disabled = at === pages.length - 1; ui.closer.setAttribute("aria-pressed", String(zoom > 1));
    if (fit) whole = Math.max(.05, Math.min((box.width - 4 - 2 * rim) / full.width, (box.height - 4 - 2 * rim) / full.height)); scale = whole * zoom;
    ui.sheet.style.width = `${full.width * scale}px`; ui.sheet.style.height = `${full.height * scale}px`; showMarks(); void showBoxes(page);
    const want = `${page.id} ${page.turn} ${scale} ${JSON.stringify([page.number, page.stamp, page.answers])}`; if (painted === want) return; painted = want;
    const sharp = Math.min(window.devicePixelRatio || 1, 4000 / (Math.max(full.width, full.height) * scale));
    if (!ui.paper.dataset.page || ui.paper.dataset.page !== page.id) { ui.paper.width = 1; ui.paper.dataset.page = page.id; }
    jobs.unshift(async () => { if (painted === want) { await paint(ui.paper, page, scale * sharp, false); if (painted === want) boxes.settle(); } }); void work();
  }
  async function showBoxes(page) { const list = await boxesOn(page), now = pageOf(one); if (now?.id !== page.id) return; boxes.show(now.id, list, viewOf(now, scale), scale, now.answers); }
  function showMarks() {
    const page = pageOf(one); if (!page) return; const view = viewOf(page, scale), nodes = [...ui.sheet.querySelectorAll(".pdf-mark")];
    page.marks.forEach((each, at) => {
      let node = nodes[at];
      if (!node || node.dataset.kind !== each.kind) { const made = document.createElement("div"); made.className = "pdf-mark"; made.dataset.kind = each.kind; made.tabIndex = 0; made.setAttribute("role", "button"); if (each.kind === "cover") made.setAttribute("aria-label", "Black box"); made.append(document.createElement(each.kind === "text" || each.kind === "cover" ? "span" : "img"), document.createElement("i")); if (node) node.replaceWith(made); else ui.sheet.append(made); node = made; }
      node.dataset.at = at; node.toggleAttribute("data-on", at === mark); node.toggleAttribute("data-empty", each.kind === "text" && !each.text);
      if (each.kind === "text") { const words = each.text || "Your words"; if (node.firstChild.textContent !== words) node.firstChild.textContent = words; node.style.fontSize = `calc(${each.size * scale}px/var(--words,1))`; } else if (each.kind !== "cover" && node.firstChild.src !== each.url) { node.firstChild.src = each.url; node.firstChild.alt = each.kind === "sign" ? "Your signature" : "Tick"; }
      const [x, y] = view.convertToViewportPoint(each.x, each.y), w = each.w * scale, h = each.h * scale;
      node.style.width = `${w}px`; node.style.height = `${h}px`; node.style.transform = `translate(${x - w / 2}px,${y - h / 2}px) rotate(${standing(page) - each.up}deg)`;
    });
    for (const node of nodes.slice(page.marks.length)) node.remove();
    const now = markOf(); ui.change.hidden = !now; ui.words.hidden = now?.kind !== "text"; if (now?.kind === "text" && ui.words.value !== now.text) ui.words.value = now.text;
  }
  /** Changes the mark that is held. `keep` false while it is still moving. */
  function hold(what, keep = true) { const page = pageOf(one), marks = [...page.marks]; marks[mark] = Object.freeze({ ...marks[mark], ...what }); set(markPage(pages, one, marks), keep); showMarks(); }
  function pick(at) { mark = at; showMarks(); }
  /** A new mark stands in the middle of what is in sight, a little lower than one that is already there. */
  function put(made) {
    dropEmpty(); const page = pageOf(one), view = viewOf(page, scale), sheet = ui.sheet.getBoundingClientRect(), stage = ui.stage.getBoundingClientRect();
    const middle = (a, b, c, d) => (Math.max(a, b) + Math.min(c, d)) / 2; const x = middle(sheet.left, stage.left, sheet.right, stage.right) - sheet.left; let y = middle(sheet.top, stage.top, sheet.bottom, stage.bottom) - sheet.top;
    while (page.marks.some(each => { const [ax, ay] = view.convertToViewportPoint(each.x, each.y); return Math.hypot(ax - x, ay - y) < 12; }) && y < view.height - 40) y += 30;
    const [px, py] = view.convertToPdfPoint(x, y); set(markPage(pages, one, [...page.marks, Object.freeze({ ...made, x: px, y: py, up: standing(page) })])); pick(page.marks.length); ui.sheet.querySelector(".pdf-mark[data-on]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  /** A signature goes straight into the box that was pressed for it. */
  function inBox(made, { rect: [ax, ay, bx, by] }) {
    const page = pageOf(one), flat = standing(page) % 180 === 0, less = Math.min(Math.abs(bx - ax) / (flat ? made.w : made.h), Math.abs(by - ay) / (flat ? made.h : made.w)) * .94; signAt = null;
    set(markPage(pages, one, [...page.marks, Object.freeze({ ...made, w: made.w * less, h: made.h * less, x: (ax + bx) / 2, y: (ay + by) / 2, up: standing(page) })])); pick(page.marks.length);
  }
  async function putText(text) { await document.fonts?.load(`20px "Athena PDF"`).catch(() => {}); const full = viewOf(pageOf(one), 1), size = clamp(Math.min(full.width, full.height) / 48, 8, 40); put({ kind: "text", text, size, ...roomFor(text, size) }); if (!text) { ui.words.value = ""; ui.words.focus(); } }
  function resize(by) {
    const now = markOf(); if (!now) return; const full = viewOf(pageOf(one), 1), factor = clamp(by, 6 / now.h, Math.max(full.width, full.height) / Math.max(now.w, now.h));
    if (now.kind === "text") { const size = now.size * factor; return { size, ...roomFor(now.text, size) }; } return { w: now.w * factor, h: now.h * factor };
  }
  // ── Black boxes (PDF-BLACKOUT-1) ───────────────────────────
  /** While it is on, a box is drawn over what should go. */
  function cover(on) { covering = on; root.toggleAttribute("data-covering", on); ui.cover.setAttribute("aria-pressed", String(on)); }
  /** A box between two corners, as the page is seen now. */
  function boxOver([ax, ay], [bx, by]) { const [x, y] = viewOf(pageOf(one), scale).convertToPdfPoint((ax + bx) / 2, (ay + by) / 2); return { kind: "cover", x, y, w: Math.abs(ax - bx) / scale, h: Math.abs(ay - by) / scale, up: standing(pageOf(one)) }; }
  function drawCover(event) {
    event.preventDefault(); ui.stage.focus({ preventScroll: true }); const first = pages, page = pageOf(one), sheet = ui.sheet.getBoundingClientRect(), at = now => [clamp(now.clientX - sheet.left, 0, sheet.width), clamp(now.clientY - sheet.top, 0, sheet.height)], from = at(event); let drawn = false;
    const move = now => {
      if (now.pointerId !== event.pointerId) return; const to = at(now); if (!drawn && Math.hypot(to[0] - from[0], to[1] - from[1]) < 5) return; drawn = true;
      set(markPage(pages, one, [...page.marks, Object.freeze(boxOver(from, to))]), false); pick(page.marks.length);
    };
    const end = now => {
      if (now.pointerId !== event.pointerId) return; window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); if (!drawn) { mark = null; showMarks(); return; }
      const { w, h } = markOf(); if (Math.min(w, h) * scale < 4) { pages = first; mark = null; showMarks(); return; } past.push(first); refresh();
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  }
  /** The dot of a black box moves its corner, wider or higher alone too. The corner across from it stays. */
  function stretch(held, x, y) {
    const page = pageOf(one), view = viewOf(page, scale), [cx, cy] = view.convertToViewportPoint(held.x, held.y), at = (standing(page) - held.up) * Math.PI / 180, cos = Math.cos(at), sin = Math.sin(at), w = held.w * scale, h = held.h * scale;
    const left = cx - (cos * w - sin * h) / 2, top = cy - (sin * w + cos * h) / 2, wide = Math.max(6, (x - left) * cos + (y - top) * sin), high = Math.max(6, (y - top) * cos - (x - left) * sin), [px, py] = view.convertToPdfPoint(left + (cos * wide - sin * high) / 2, top + (sin * wide + cos * high) / 2);
    return { x: px, y: py, w: wide / scale, h: high / scale };
  }
  function moveTo(x, y) { const view = viewOf(pageOf(one), scale), [px, py] = view.convertToPdfPoint(clamp(x, 4, view.width - 4), clamp(y, 4, view.height - 4)); return { x: px, y: py }; }
  ui.sheet.addEventListener("pointerdown", event => {
    const node = event.target.closest(".pdf-mark"); if (!node && boxes.holds(event.target)) { mark = null; showMarks(); return; } if (!node) { dropEmpty(); mark = null; showMarks(); if (covering && event.button === 0) drawCover(event); return; }
    event.preventDefault(); node.focus({ preventScroll: true }); if (+node.dataset.at !== mark) pick(+node.dataset.at);
    const first = pages, held = markOf(), [cx, cy] = viewOf(pageOf(one), scale).convertToViewportPoint(held.x, held.y), sheet = ui.sheet.getBoundingClientRect(), larger = event.target.tagName === "I", reach = Math.hypot(event.clientX - sheet.left - cx, event.clientY - sheet.top - cy) || 1; let moved = false;
    const move = now => {
      if (now.pointerId !== event.pointerId) return; if (!moved && Math.hypot(now.clientX - event.clientX, now.clientY - event.clientY) < 3) return; moved = true;
      if (larger && held.kind === "cover") hold(stretch(held, now.clientX - sheet.left, now.clientY - sheet.top), false);
      else if (larger) { pages = first; hold(resize(Math.hypot(now.clientX - sheet.left - cx, now.clientY - sheet.top - cy) / reach), false); }
      else hold(moveTo(cx + now.clientX - event.clientX, cy + now.clientY - event.clientY), false);
    };
    const end = now => { if (now.pointerId !== event.pointerId) return; window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); if (moved) { past.push(first); refresh(); } };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  });
  ui.sheet.addEventListener("focusin", event => { const node = event.target.closest(".pdf-mark"); if (node && +node.dataset.at !== mark) pick(+node.dataset.at); else if (!node && mark !== null && boxes.holds(event.target)) { mark = null; showMarks(); } });
  ui.sheet.addEventListener("keydown", event => {
    if (!markOf() || boxes.holds(event.target)) return; const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (step) { event.preventDefault(); const [x, y] = viewOf(pageOf(one), scale).convertToViewportPoint(markOf().x, markOf().y), far = event.shiftKey ? 20 : 3; hold(moveTo(x + step[0] * far, y + step[1] * far)); }
    else if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); takeAway(); }
  });
  function takeAway() { const page = pageOf(one); if (!markOf()) return; const marks = page.marks.filter((_, at) => at !== mark); mark = null; set(markPage(pages, one, marks)); showMarks(); ui.stage.focus({ preventScroll: true }); }

  // ── Pictures that are put on a page ────────────────────────
  /** Cuts the empty edge off, so a signature is as large as it looks. */
  async function cut(canvas, kind, tall) {
    const pen = canvas.getContext("2d"), { width, height } = canvas, data = pen.getImageData(0, 0, width, height).data; let left = width, top = height, right = -1, bottom = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 8) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; bottom = y; }
    if (right < 0) return null; const out = document.createElement("canvas"); out.width = right - left + 1; out.height = bottom - top + 1; out.getContext("2d").drawImage(canvas, -left, -top);
    const full = viewOf(pageOf(one), 1), page = Math.min(full.width, full.height), grow = Math.min(page * tall / out.height, page * .34 / out.width);
    return { kind, png: await bytesOf(out, "image/png"), url: out.toDataURL("image/png"), w: out.width * grow, h: out.height * grow };
  }
  function inkOn(pen, size) {
    pen.fillStyle = INK; for (const stroke of strokes) { const edge = getStroke(stroke.points, { size: size * .022, thinning: .6, smoothing: .6, streamline: .45, simulatePressure: !stroke.pen }); if (edge.length < 2) continue; pen.beginPath(); edge.forEach(([x, y], at) => at ? pen.lineTo(x, y) : pen.moveTo(x, y)); pen.closePath(); pen.fill(); }
  }
  function drawInk() {
    const box = ui.ink.getBoundingClientRect(), sharp = window.devicePixelRatio || 1; ui.ink.width = Math.max(1, box.width * sharp); ui.ink.height = Math.max(1, box.height * sharp); const pen = ui.ink.getContext("2d"); pen.scale(sharp, sharp);
    if (strokes.length) inkOn(pen, box.height); else if (ui.name.value.trim()) nameOn(pen, box.width, box.height); ui.here.hidden = !!(strokes.length || ui.name.value.trim()); ui.place.disabled = !strokes.length && !ui.name.value.trim();
  }
  function nameOn(pen, width, height) { const name = ui.name.value.trim(); pen.font = `600 100px ${HAND},cursive`; const size = Math.min(height * .55, 100 * width * .86 / pen.measureText(name).width); pen.font = `600 ${size}px ${HAND},cursive`; pen.fillStyle = INK; pen.textAlign = "center"; pen.textBaseline = "alphabetic"; pen.fillText(name, width / 2, height * .7); }
  async function openPad() { card(ui.pad, true); await document.fonts?.load(`600 40px ${HAND}`).catch(() => {}); drawInk(); (window.matchMedia("(pointer:coarse)").matches ? ui.leave : ui.name).focus({ preventScroll: true }); }
  const closePad = () => card(ui.pad, false);
  ui.ink.addEventListener("pointerdown", event => {
    event.preventDefault(); ui.ink.setPointerCapture(event.pointerId); const box = ui.ink.getBoundingClientRect(), at = now => [now.clientX - box.left, now.clientY - box.top, now.pressure || .5], stroke = { pen: event.pointerType === "pen", points: [at(event)] };
    ui.name.value = ""; strokes.push(stroke); drawInk();
    const move = now => { if (now.pointerId !== event.pointerId) return; for (const each of now.getCoalescedEvents?.() ?? [now]) stroke.points.push(at(each)); drawInk(); }, end = () => { ui.ink.removeEventListener("pointermove", move); };
    ui.ink.addEventListener("pointermove", move); ui.ink.addEventListener("pointerup", end, { once: true }); ui.ink.addEventListener("pointercancel", end, { once: true });
  });
  ui.name.addEventListener("input", () => { if (ui.name.value) strokes = []; drawInk(); });
  ui.name.addEventListener("keydown", event => { if (event.key === "Enter" && !ui.place.disabled) { event.preventDefault(); ui.place.click(); } });
  ui.clear.addEventListener("click", () => { strokes = []; ui.name.value = ""; drawInk(); });
  ui.leave.addEventListener("click", () => { closePad(); ui.sign.focus({ preventScroll: true }); });
  ui.place.addEventListener("click", async () => {
    const box = ui.ink.getBoundingClientRect(), canvas = document.createElement("canvas"), sharp = 4; canvas.width = box.width * sharp; canvas.height = box.height * sharp; const pen = canvas.getContext("2d"); pen.scale(sharp, sharp);
    if (strokes.length) inkOn(pen, box.height); else nameOn(pen, box.width, box.height);
    const made = await cut(canvas, "sign", .07); if (!made) return; closePad(); if (signAt) { inBox(made, signAt); return; } put(made); if (!signs++) say("Drag it to its place. The blue dot makes it larger or smaller.");
  });
  async function putTick() { const canvas = document.createElement("canvas"); canvas.width = canvas.height = 160; const pen = canvas.getContext("2d"); pen.strokeStyle = INK; pen.lineWidth = 20; pen.lineCap = pen.lineJoin = "round"; pen.beginPath(); pen.moveTo(24, 88); pen.lineTo(62, 126); pen.lineTo(136, 34); pen.stroke(); put(await cut(canvas, "tick", .024)); }
  /** Words with letters outside the PDF's own font (Greek, Chinese) go in as a picture of themselves. */
  async function wordsAsPicture(each) {
    const sharp = 4, canvas = document.createElement("canvas"); canvas.width = Math.ceil(each.w * sharp); canvas.height = Math.ceil(each.h * sharp); const pen = canvas.getContext("2d"); pen.font = `${each.size * sharp}px ${LETTERS}`; pen.fillStyle = each.ink ?? INK; pen.fillText(each.text, 0, each.h * sharp * .79); return bytesOf(canvas, "image/png");
  }

  // ── The new file ───────────────────────────────────────────
  /** A page with black boxes as it is seen, so that nothing is left under them. */
  async function flat(page) { const { width, height } = viewOf(page, 1), canvas = document.createElement("canvas"); await paint(canvas, page, pictureScale(width, height, "jpg")); const jpeg = await bytesOf(canvas, "image/jpeg", PICTURES.jpg.quality); canvas.width = canvas.height = 0; return { jpeg, width, height }; }
  const build = (list, more = {}) => buildPdf(list, sources, wordsAsPicture, { flat, ...more });
  async function save(list, how) {
    if (busy || !list.length) return; busy = true; refresh(); say("Making your PDF…", "wait");
    try { const black = list.some(isBlacked), bytes = await build(list), name = await host.save(newName(sources.get(list[0].source).name, black && how === "new" ? "blacked out" : how), bytes); if (name) saved = name; if (name && list === pages) kept = pages; say(!name ? "" : black ? "Saved. What is under the black boxes is not in the new file. Your own file still has it." : "Saved. The files you chose are as they were."); }
    catch (error) { say(typeof error === "string" ? error : "That could not be saved.", "error"); } finally { busy = false; refresh(); }
  }

  /** PDF-WORD-1: the words of a PDF are changed in Writer, in a Word document made of these pages. */
  async function toWord() {
    if (busy || !pages.length) return; busy = true; refresh(); say("Making your PDF…", "wait"); const list = pages, name = sources.get(list[0].source).name.replace(/\.[a-z\d]{2,4}$/i, ""); let bytes = null;
    try { bytes = await build(stampPages(list, null)); say(""); } catch (error) { console.warn("pdf:", error); say("That could not be saved.", "error"); } finally { busy = false; refresh(); }
    if (bytes) { root.close(); host.word(new window.File([bytes], `${name}.pdf`, { type: "application/pdf" })); }
  }

  // ── What is said of the pages (PAPER-REAL-1) ───────────────
  const nr = page => pages.indexOf(page) + 1, isSigned = text => /\bsignature\b|\bsign (?:here|below)\b|\bsigned(?: by)?\s*[:_]|\binitials?\s*[:_]/i.test(text);
  const isOpenCard = () => root.open ? root.querySelector(".pdf-card:not([hidden])") : null;
  /** The mark that is meant: the one that is held, or the last one that was put on a page. */
  function lastMark(sign) { const fits = each => !sign || each.kind === "sign", has = page => page?.marks.some(fits), page = has(pageOf(one)) ? pageOf(one) : pages.findLast(has); if (!page) return false; const at = page.id === one && mark !== null && fits(page.marks[mark]) ? mark : page.marks.findLastIndex(fits); if (page.id !== one) openPage(page.id); pick(at); return true; }
  /** Almost no ink on it: a small picture of the page is looked at. */
  async function isBlank(page) {
    if (page.marks.length) return false; const canvas = document.createElement("canvas"), { width, height } = viewOf(page, 1); await paint(canvas, { ...page, stamp: null, number: null }, 300 / Math.max(width, height));
    const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height); let ink = 0; for (let at = 0; at < data.length; at += 4) if (data[at] + data[at + 1] + data[at + 2] < 690) ink++; canvas.width = canvas.height = 0; return ink < data.length / 4 * .0004;
  }
  /** Every page a PDF of its own, all in one folder. */
  async function saveSingle() {
    busy = true; refresh(); const list = pages; let where = "", done = 0, trouble = "";
    try {
      where = await host.saveMany.folder(); if (!where) return;
      for (const page of list) { say(`Page ${done + 1} of ${list.length}…`, "wait"); await host.saveMany.add(pictureName(sources.get(page.source).name, done + 1, list.length, "pdf"), await build([page])); done++; }
      saved = where; kept = list;
    } catch (error) { trouble = typeof error === "string" ? error : "That could not be saved."; }
    finally { busy = false; say(trouble || (done ? `${done} pages saved in ${where}, one PDF each.` : ""), trouble ? "error" : ""); refresh(); }
  }
  /** @returns what she says to a wish from pagesReal */
  async function done(wish) {
    const many = pages.length, whole = pages, at = wish.page ? /^this page$/.test(wish.page) ? [pages.findIndex(page => page.id === (one ?? touched))] : pagesIn(wish.page, many) : null, page = at ? pages[at[0]] : null;
    if (at && !page) return many === 1 ? "There is only one page." : `There are ${many} pages, and that one is not among them.`;
    if (wish.do === "yes") { const gold = isOpenCard()?.querySelector(".pdf-gold"); if (!gold) return "Done already."; if (gold.disabled) return "Something is still missing there. Look at the small window on the page."; const saves = /smaller|picture|locked/i.test(gold.textContent); gold.click(); return saves ? "I'm saving it as a new file. Yours stays as it is." : "Done. Say “save it” when it looks right."; }
    if (wish.do === "word") { void toWord(); return "I'm making a Word document of it. It opens in Writer, where you can change the words."; }
    if (wish.do === "saved") return pages === kept ? "Yes, it is saved." : "Not yet. Say “save it”, and it becomes a new PDF. Your own file stays as it is.";
    if (wish.do === "place") return saved ? `It went where you chose in the window, as “${saved}”.` : "It is not saved yet. Say “save it”, and you choose the place for it.";
    if (wish.do === "print" || wish.do === "send" || wish.do === "save") { const had = pages === kept; if (!had || wish.do === "save") ui.save.click(); return wish.do === "save" ? "I'm saving it. Type the name you want in the window that opens." : wish.do === "print" ? had ? "It is saved. Open the file and print it from there." : "I'm saving it first. Then open the file and print it from there." : had ? "It is saved. I can't send the file itself: attach it in your mail. I can write the letter for it." : "I'm saving it first. I can't send the file itself: attach it in your mail. I can write the letter for it."; }
    if (wish.do === "size") { const used = [...new Set(pages.map(each => each.source))], all = pages.length === used.reduce((sum, id) => sum + sources.get(id).sheets.length, 0); if (all) return `It is ${sizeText(used.reduce((sum, id) => sum + sources.get(id).bytes.length, 0))} now. Say “make it smaller” to see how small it gets.`; say("Working out how small it can get…", "wait"); const bytes = await build(pages); say(""); return `It is ${sizeText(bytes.length)} now. Say “make it smaller” to see how small it gets.`; }
    if (wish.do === "read") {
      const words = (await plainOf(page)).text.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim(), n = nr(page); if (!bare(words)) return `Page ${n} is a picture, such as a scan, so I can't read it here. Say “copy the text from my photo”, and choose a photo of the page.`;
      // It is the paper's own text, so nothing in it is a link, a heading or a picture here.
      const shown = (words.length > 1500 ? words.slice(0, 1500).replace(/\s+\S*$/, "") + " …" : words).replace(/`/g, "'").replace(/\]\(/g, "] (").split("\n").map(line => `> ${line.replace(/^[#>*+|-]+\s*/, "")}`).join("  \n"); return [`Page ${n} says:`, shown].join("\n\n");
    }
    if (wish.do === "where") {
      const found = []; let blind = 0; for (const each of pages) { const { text } = await plainOf(each); if (pages !== whole) return "The pages have changed. Ask me once more."; if (isSigned(text)) found.push(each); else if (!bare(text)) blind++; }
      const go = found[0] ?? pages.at(-1); openPage(go.id); if (!found.length) return blind ? "I can't read all of the pages, because some are pictures, such as a scan. Look through them yourself. The last one is open now, where most papers are signed." : "I found no line for a signature. Most papers are signed on the last page, and that one is open now.";
      return found.length === 1 ? many === 1 ? "There is a line for it on this page. Press Sign, then drag your name to it." : `Page ${nr(go)} has a line for it, and it is open now. Press Sign, then drag your name to it.` : `Pages ${found.slice(0, 8).map(nr).join(", ").replace(/, (\d+)$/, " and $1")} speak of a signature. Page ${nr(go)} is open now: press Sign, then drag your name to its place.`;
    }
    if (wish.do === "first") { if (!past.length) return "Nothing has been changed yet."; const old = past[0]; past.push(pages); pages = old; one = null; chosen.clear(); render(); return "It is as it was when you opened it. “Undo that” brings your changes back."; }
    if (wish.do === "mark") {
      if (!lastMark(wish.sign)) return wish.sign ? "There is no signature on it yet. Say “sign it”." : "There is nothing on the pages yet. Say “sign it”, “put the date on it” or “write my name on page 1”."; if (wish.by === "away") { takeAway(); return "It is gone from the page."; }
      if (wish.by === "move") return "Drag it to where you want it. The arrow keys move it too."; hold(resize(wish.by === "larger" ? 1.3 : 1 / 1.3)); return wish.by === "larger" ? "It is bigger now." : "It is smaller now.";
    }
    if (/^(?:sign|date|tick|write)$/.test(wish.do)) {
      const signed = pages.findLast(each => each.marks.some(every => every.kind === "sign")), to = page ?? pageOf(one) ?? (wish.do === "date" ? signed : null) ?? pageOf(touched) ?? (wish.do === "sign" || wish.do === "date" ? pages.at(-1) : pages[0]); if (one !== to.id) openPage(to.id); cover(false);
      if (wish.do === "sign") { void openPad(); return "Draw your signature or type your name, and put it on the page. Then drag it to its place."; }
      if (wish.do === "tick") { await putTick(); return "Here is a tick. Drag it to its box."; } if (wish.do === "write") { await putText(wish.words); return wish.words ? "It stands on the page now. Drag it to its place." : "Write it beside the page, then drag it to its place."; }
      await putText(new Date().toLocaleDateString(host.locale)); const held = to.marks.findLast(each => each.kind === "sign"); if (held && markOf()) { const view = viewOf(pageOf(one), scale), [x, y] = view.convertToViewportPoint(held.x, held.y); if (x + (held.w / 2 + markOf().w) * scale + 14 < view.width) hold(moveTo(x + (held.w / 2 + markOf().w / 2) * scale + 12, y), false); return "Today's date stands beside your signature."; }
      return "Today's date is on the page. Drag it to its place.";
    }
    if (wish.do === "number") {
      const now = numbersOf(pages); if (wish.off) { if (!now) return "There are no page numbers on it that I put there."; openNumbers(); ui.unnumber.click(); return "The page numbers are gone."; }
      openNumbers(); if (wish.place) spots.find(row => row.dataset.spot === wish.place).querySelector("input").checked = true; if (wish.skip) ui.skipfirst.checked = true; if (wish.of) ui.of.checked = true; topic = "number"; ui.numbered.click();
      return wish.skip ? "The first page has no number now." : wish.of ? "Each page says how many there are." : wish.place === "top" ? "The numbers stand at the top right now." : wish.place === "right" ? "The numbers stand at the bottom right now." : "The numbers stand at the bottom now.";
    }
    if (wish.do === "stamp") { if (!stampOf(pages)) return "There is no watermark on it that I put there."; openStamp(); ui.nostamp.click(); return "The watermark is gone."; }
    if (wish.do === "single") { if (many === 1) return "It has only one page."; void saveSingle(); return "Choose a folder, and I save every page as a PDF of its own."; }
    if (wish.do === "half") { if (many < 2) return "It has only one page."; const first = Math.ceil(many / 2); chosen = new Set(pages.slice(0, first).map(each => each.id)); render(); ui.part.click(); return many - first === 1 ? "I'm saving the first half as a PDF of its own. Then say “save the last page” for the rest." : `I'm saving the first half as a PDF of its own. Then say “save the last ${many - first} pages” for the rest.`; }
    if (wish.do === "blank") {
      say("Looking for blank pages…", "wait"); const empty = new Set(), at = []; for (const [n, each] of pages.entries()) { if (await isBlank(each)) { empty.add(each.id); at.push(n + 1); } if (pages !== whole) { say(""); return "The pages have changed. Ask me once more."; } } say("");
      if (!at.length) return "I found no blank page."; if (at.length === many) return "Every page looks blank to me, so I left them all."; set(withoutPages(pages, empty)); render(); return at.length === 1 ? `Page ${at[0]} was blank, and it is out now. Say “undo that” to bring it back.` : `I took out ${at.length} blank pages: ${at.join(", ")}. Say “undo that” to bring them back.`;
    }
    return "";
  }

  // ── The same file, smaller ─────────────────────────────────
  const rows = [...root.querySelectorAll("[data-size]")];
  /** Rounded up, so "5 MB" is never a little more than that. */
  const sizeText = bytes => { const large = bytes >= 1e6; return new Intl.NumberFormat(host.locale, { style: "unit", unit: large ? "megabyte" : "kilobyte", maximumFractionDigits: large ? 1 : 0 }).format(large ? Math.ceil(bytes / 1e5) / 10 : Math.ceil(bytes / 1e3)); };
  /** One picture of the file, opened once and drawn at each size. */
  async function drawSmaller({ width, height, jpeg, dots }, sizes) {
    const picture = jpeg ? await window.createImageBitmap(new window.Blob([jpeg], { type: "image/jpeg" }), { colorSpaceConversion: "none" }) : await window.createImageBitmap(new window.ImageData(dots, width, height)), out = [];
    try {
      for (const { side, quality } of sizes) {
        const less = Math.min(1, side / Math.max(picture.width, picture.height)), canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(picture.width * less)); canvas.height = Math.max(1, Math.round(picture.height * less));
        const pen = canvas.getContext("2d"); pen.imageSmoothingQuality = "high"; pen.drawImage(picture, 0, 0, canvas.width, canvas.height); out.push({ bytes: await bytesOf(canvas, "image/jpeg", quality), width: canvas.width, height: canvas.height });
        canvas.width = canvas.height = 0;
      }
    } finally { picture.close(); }
    return out;
  }
  async function openLess() {
    if (busy || !pages.length) return; const mine = ++making, list = pages; made = null;
    for (const row of rows) row.hidden = true; ui.fits.textContent = ""; ui.least.hidden = false; ui.least.disabled = true; ui.now.textContent = "Working out how small it can get…"; card(ui.less, true); ui.keep.focus({ preventScroll: true });
    try {
      const whole = await build(list); if (mine !== making) return;
      // A file nothing was taken out of is measured as it was chosen.
      const used = new Set(list.map(page => page.source)), all = list.length === [...used].reduce((sum, id) => sum + sources.get(id).sheets.length, 0), now = all ? [...used].reduce((sum, id) => sum + sources.get(id).bytes.length, 0) : whole.length;
      const files = await smallerPdfs(whole, drawSmaller, (at, of) => { if (mine !== making) return false; if (of > 1) ui.now.textContent = `Picture ${at} of ${of}…`; return true; }); if (!files || mine !== making) return;
      const sizes = files.map(file => file.length), choices = choicesOf(now, sizes), first = firstChoice(choices, sizes, under); made = { files, now };
      ui.now.textContent = choices.length ? `This PDF is ${sizeText(now)} now.` : `This PDF is ${sizeText(now)}, and that is about as small as I can make it.`;
      if (under) ui.fits.textContent = now <= under ? `That is already under ${sizeText(under)}.` : sizes[first] <= under ? "" : choices.length ? `It does not get under ${sizeText(under)}. Saving fewer pages at a time helps.` : "";
      rows.forEach((row, at) => { row.hidden = !choices.includes(at); row.querySelector("input").checked = at === first; row.querySelector("output").textContent = sizeText(sizes[at]); });
      ui.least.hidden = !choices.length; ui.least.disabled = !choices.length; if (choices.length) rows[first].querySelector("input").focus({ preventScroll: true });
    } catch { if (mine === making) { closeLess(); say("That could not be made smaller.", "error"); } }
  }
  function closeLess() { making++; made = null; under = 0; ui.now.textContent = ui.fits.textContent = ""; card(ui.less, false); }
  async function saveLess() {
    const at = rows.findIndex(row => !row.hidden && row.querySelector("input").checked); if (!made || at < 0 || busy) return;
    const { files, now } = made, list = pages; busy = true; ui.least.disabled = true;
    try { const name = await host.save(newName(sources.get(list[0].source).name, "smaller"), files[at]); if (name) { kept = list; closeLess(); say(`Saved. It is ${sizeText(files[at].length)} instead of ${sizeText(now)}. Your own file is as it was.`); } }
    catch (error) { closeLess(); say(typeof error === "string" ? error : "That could not be saved.", "error"); } finally { busy = false; ui.least.disabled = false; refresh(); }
  }

  // ── Page numbers, and a password (PDF-LOCK-1) ──────────────
  const spots = [...root.querySelectorAll("[data-spot]")];
  /** Where a number stands, on the page as it is seen. */
  function numberPlace(page, text, { place }) {
    const view = viewOf(page, 1), size = clamp(Math.min(view.width, view.height) / 55, 7, 40), room = roomFor(text, size), edge = size * 2.8;
    const [x, y] = view.convertToPdfPoint(place === "middle" ? view.width / 2 : view.width - edge - room.w / 2, place === "top" ? edge : view.height - edge);
    return { x, y, size, ...room, up: standing(page) };
  }
  function openNumbers() {
    if (busy || !pages.length) return; const now = numbersOf(pages);
    for (const row of spots) row.querySelector("input").checked = row.dataset.spot === (now?.place ?? "middle");
    ui.of.checked = !!now?.of; ui.skipfirst.checked = !!now?.skip; ui.skipfirst.closest("label").hidden = pages.length < 2; ui.unnumber.hidden = !now;
    card(ui.numbers, true); spots.find(row => row.querySelector("input").checked).querySelector("input").focus({ preventScroll: true });
  }
  function closeNumbers() { card(ui.numbers, false); ui.number.focus({ preventScroll: true }); }
  async function putNumbers(style) {
    // Measured with the letters they are drawn in, so that they stand in the middle.
    if (style) await document.fonts?.load(`20px "Athena PDF"`).catch(() => {}); if (ui.numbers.hidden) return;
    const next = numberPages(pages, style, numberPlace); closeNumbers(); if (next.some((page, at) => page !== pages[at])) { past.push(pages); pages = next; render(); }
    say(style ? "The pages have their numbers. They follow when you move or remove pages." : "The numbers are gone.");
  }
  // ── A watermark, and pages as pictures (PDF-PICTURES-1) ────
  /** Words from corner to corner, on the page as it is seen. */
  function stampPlace(page, text) {
    const view = viewOf(page, 1), { size, tilt } = acrossPage(view.width, view.height, roomFor(text, 100).w / 100), [x, y] = view.convertToPdfPoint(view.width / 2, view.height / 2);
    return { x, y, size, ...roomFor(text, size), up: standing(page) + tilt };
  }
  function openStamp() {
    if (busy || !pages.length) return; const now = stampOf(pages); ui.across.value = wish.words ?? now?.text ?? ""; wish = {}; ui.nostamp.hidden = !now; matchStamp();
    card(ui.stamping, true); ui.across.focus({ preventScroll: true });
  }
  function closeStamp() { card(ui.stamping, false); ui.stamp.focus({ preventScroll: true }); }
  function matchStamp() { ui.stamped.disabled = !ui.across.value.trim(); }
  async function putStamp(text) {
    if (text) await document.fonts?.load(`20px "Athena PDF"`).catch(() => {}); if (ui.stamping.hidden) return;
    const next = stampPages(pages, text ? Object.freeze({ text }) : null, stampPlace); closeStamp(); if (next.some((page, at) => page !== pages[at])) { past.push(pages); pages = next; render(); }
    say(text ? "Every page has it now. Save PDF makes the new file." : "The watermark is gone.");
  }
  // ── Words that should go (PDF-BLACKOUT-1) ──────────────────
  const kinds = [...root.querySelectorAll("[data-kind-of]")];
  /** The page's own words, and whether there is more on it that can be read, such as a filled form. */
  async function plainOf(page) { const { texts } = sources.get(page.source), sheet = sizeOf(page); return texts[page.index] ??= { text: (await sheet.getTextContent()).items.map(item => item.str + (item.hasEOL ? "\n" : "")).join(""), notes: (await sheet.getAnnotations()).length > 0 }; }
  /** The typed letters of the page, and how much of it is covered by pictures. */
  async function lettersOn(page) {
    const { letters } = sources.get(page.source), sheet = sizeOf(page), had = letters[page.index]; if (had && had.answers === page.answers) return had;
    const { OPS } = await drawer(), fields = page.answers ? await boxesOn(page) : [], list = await sheet.getOperatorList(asFilled(page, fields)), { width, height } = sheet.getViewport({ scale: 1 }); return letters[page.index] = { answers: page.answers, typed: lettersOf(list, OPS, name => { try { return sheet.commonObjs.get(name); } catch { return null; } }), share: pictured(list, OPS, width * height), parts: pictureParts(list, OPS, sheet.view), hidden: unseen(list, OPS) > .5 };
  }
  /** BLACKOUT-SCAN-1: the words in a picture of the page, read once by the text reader and then kept. */
  function seenOn(page) {
    const { seen } = sources.get(page.source), { index } = page, sheet = sizeOf(page);
    return seen[index] ??= new Promise((done, fail) => {
      jobs.unshift(async () => {
        try {
          const whole = sheet.getViewport({ scale: 1 }), view = sheet.getViewport({ scale: Math.min(4, SCAN_SIDE / Math.max(whole.width, whole.height)) }), canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(view.width)); canvas.height = Math.max(1, Math.round(view.height));
          await sheet.render({ canvas, viewport: view, background: "#fff" }).promise; const picture = await window.createImageBitmap(canvas), at = [canvas.width, canvas.height]; canvas.width = canvas.height = 0; if (ui.hiding.hidden) { picture.close(); throw Error("closed"); }
          reader ??= createTextReader(); reader.read(picture).then(({ lines }) => done({ letters: lettersRead(lines, (x, y) => view.convertToPdfPoint(x * at[0], y * at[1])), hard: doubtful(lines) }), fail);
        } catch (error) { fail(error); }
      });
      void work();
    }).catch(error => { delete seen[index]; throw error; });
  }
  const few = pages => `${[...pages].sort((a, b) => a - b).slice(0, 6).join(", ")}${pages.length > 6 ? " …" : ""}`, hardSaid = hard => `Hard to read: page ${few(hard)}. Words there can be missed, so look at it yourself.`;
  /** The same picture on many pages, such as a firm's head, is read once: its dots => a promise of its lines. */
  const glimpses = new Map();
  const dotsOf = ({ data, width, height }) => { const all = new Uint32Array(data.buffer); let a = 0x811c9dc5, b = 0x1b873593; for (const dot of all) { a = Math.imul(a ^ dot, 0x01000193); b = Math.imul(b ^ dot, 0x5bd1e995) ^ b >>> 13; } return [width, height, a, b].join(" "); };
  /** BLACKOUT-PICTURES-1: the words in the pictures of a typed page. Only those parts are read, each on white of its own. */
  function glimpsed(page, parts) {
    const { shown } = sources.get(page.source), { index } = page, sheet = sizeOf(page);
    return shown[index] ??= new Promise((done, fail) => {
      jobs.unshift(async () => {
        const reading = [];
        try {
          const plain = sheet.getViewport({ scale: 1 }), onScreen = parts.map(([left, low, right, high]) => { const [ax, ay] = plain.convertToViewportPoint(left, low), [bx, by] = plain.convertToViewportPoint(right, high); return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)]; });
          const left = Math.floor(Math.min(...onScreen.map(part => part[0]))), top = Math.floor(Math.min(...onScreen.map(part => part[1]))), wide = Math.max(...onScreen.map(part => part[2])) - left, high = Math.max(...onScreen.map(part => part[3])) - top, scale = Math.min(PART_SCALE, PART_SIDE / Math.max(wide, high));
          const view = sheet.getViewport({ scale, offsetX: -left * scale, offsetY: -top * scale }), canvas = document.createElement("canvas"); canvas.width = Math.ceil(wide * scale); canvas.height = Math.ceil(high * scale);
          await sheet.render({ canvas, viewport: view, background: "#fff" }).promise;
          for (const part of onScreen) {
            if (ui.hiding.hidden) throw Error("closed");
            const x = Math.round((part[0] - left) * scale), y = Math.round((part[1] - top) * scale), width = Math.max(1, Math.round((part[2] - part[0]) * scale)), height = Math.max(1, Math.round((part[3] - part[1]) * scale)), cut = document.createElement("canvas"); cut.width = width + 2 * PART_EDGE; cut.height = height + 2 * PART_EDGE;
            const pen = cut.getContext("2d", { willReadFrequently: true }); pen.fillStyle = "#fff"; pen.fillRect(0, 0, cut.width, cut.height); pen.drawImage(canvas, x, y, width, height, PART_EDGE, PART_EDGE, width, height);
            const at = [cut.width, cut.height], key = dotsOf(pen.getImageData(0, 0, ...at)); let lines = glimpses.get(key);
            if (!lines) { const picture = await window.createImageBitmap(cut); if (ui.hiding.hidden) { picture.close(); throw Error("closed"); } reader ??= createTextReader(); lines = reader.read(picture).then(got => got.lines); glimpses.set(key, lines); lines.catch(() => glimpses.delete(key)); }
            cut.width = cut.height = 0; reading.push(lines.then(lines => ({ letters: lettersRead(lines, (sx, sy) => view.convertToPdfPoint(sx * at[0] - PART_EDGE + x, sy * at[1] - PART_EDGE + y)), hard: doubtful(lines) })));
          }
          canvas.width = canvas.height = 0; Promise.all(reading).then(done, fail);
        } catch (error) { void Promise.allSettled(reading); fail(error); }
      });
      void work();
    }).catch(error => { delete shown[index]; throw error; });
  }
  async function look() {
    const mine = ++looking, wanted = { words: ui.gone.value.trim(), kind }, some = !!(kind || wanted.words), list = pages, found = new Map(), scans = [], pictures = [], hard = [], unread = []; let count = 0, all = 0, blind = 0, failed = 0; places = null; ui.hide.disabled = true; ui.found.textContent = some ? "Looking…" : ""; ui.rough.textContent = ui.unread.textContent = "";
    /** @param typed what the page's own letters found there already */
    const take = (page, letters, typed = []) => {
      const covers = page.marks.filter(each => each.kind === "cover"), at = findOn(letters, wanted).filter(boxes => !boxes.every(box => onOne(box, typed))), open = at.filter(boxes => !boxes.every(box => covered(box, covers)));
      all += at.length; count += open.length; if (open.length) found.set(page.id, [...found.get(page.id) ?? [], ...open.flat()]); return at.flat();
    };
    try {
      for (const page of list) {
        const { text, notes } = await plainOf(page); if (mine !== looking) return; let scan = !bare(text), typed = [], own = false, parts = [];
        if (notes || bare(text) && (some || fewWords(text))) {
          const on = await lettersOn(page); if (mine !== looking) return; if (some && (notes || fewWords(text) || mayHave(text, wanted))) typed = take(page, on.typed);
          // Few words on a large picture, and words that can be read but not placed: what is seen there counts.
          if (fewWords(text) && on.share >= SCAN_SHARE || bare(text) && !bare(on.typed.map(each => each.text).join(""))) scan = true;
          // SCAN-WORDS-1: the words a scanner laid under its picture can be misread, so the picture is read as well.
          else if (on.hidden && on.share >= SCAN_SHARE && (kind || readable(wanted.words))) scan = own = true;
          parts = on.parts;
        }
        if (scan) scans.push([page, typed, own]); else if (some && parts.length) pictures.push([page, typed, parts]);
      }
      if (some && scans.length && wanted.words && !kind && !readable(wanted.words)) blind = scans.length;
      else if (some) for (const [at, [page, typed, own]] of scans.entries()) {
        if (failed > 1) { blind += own ? 0 : 1; continue; } ui.found.textContent = scans.length === 1 ? "Reading the scanned page…" : `Reading scanned page ${at + 1} of ${scans.length}…`;
        try { const seen = await seenOn(page); if (mine !== looking) return; take(page, seen.letters, typed); if (seen.hard) hard.push(list.indexOf(page) + 1); } catch (error) { if (mine !== looking) return; console.warn("pdf:", error); failed++; blind += own ? 0 : 1; }
      }
      const deaf = wanted.words && !kind && !readable(wanted.words);
      for (const [at, [page, typed, parts]] of pictures.entries()) {
        if (deaf || failed > 1) { unread.push(list.indexOf(page) + 1); continue; } ui.found.textContent = pictures.length === 1 ? "Reading the pictures on a page…" : `Reading the pictures: ${at + 1} of ${pictures.length} pages…`;
        try { const shown = await glimpsed(page, parts); if (mine !== looking) return; for (const { letters } of shown) take(page, letters, typed); if (shown.some(each => each.hard)) hard.push(list.indexOf(page) + 1); } catch (error) { if (mine !== looking) return; console.warn("pdf:", error); failed++; unread.push(list.indexOf(page) + 1); }
      }
    } catch (error) { console.warn("pdf:", error); if (mine === looking) ui.found.textContent = "That could not be searched. Draw over it by hand."; return; }
    ui.blind.textContent = !blind ? "" : blind === list.length ? "I can't search here: the pages are pictures, such as a scan. Draw over the words by hand." : `I can't search ${blind} of the ${list.length} pages: they are pictures, such as a scan. Look at those yourself.`;
    if (scans.length > blind) ui.rough.textContent = !some ? "Scanned pages are pictures. I read them here on your device first, a few seconds for each." : hard.length ? hardSaid(hard) : "Words in a scan can be misread or missed, handwriting above all. Look at every page before you send it.";
    else if (pictures.length > unread.length) ui.rough.textContent = hard.length ? hardSaid(hard) : "Words in a picture can be misread or missed, handwriting above all. Look at every page before you send it.";
    ui.unread.textContent = unread.length ? `I can't read the pictures on these pages: ${few(unread)}. Look at them yourself.` : "";
    if (!some || blind === list.length) { ui.found.textContent = ""; return; } ui.hide.disabled = !count; if (count) places = { found, count };
    ui.found.textContent = count === 1 ? "Found in one place." : count ? found.size === 1 ? `Found in ${count} places on one page.` : `Found in ${count} places on ${found.size} pages.` : all ? "That is covered already." : "I did not find that. Check how it is written, or draw over it by hand.";
  }
  function pickKind(next) { kind = next; for (const button of kinds) button.setAttribute("aria-pressed", String(button.dataset.kindOf === kind)); }
  let waiting = 0; const soon = () => { clearTimeout(waiting); looking++; ui.hide.disabled = true; waiting = setTimeout(() => void look(), 250); };
  /** @param asked by a sentence: "black out part of page 2" goes straight to that page */
  function openHide(asked = false) {
    if (busy || !pages.length) return; const { words = "", find = "" } = wish; wish = {}; if (asked && chosen.size && !words && !find) { byHand(); return; }
    ui.gone.value = words; ui.found.textContent = ui.blind.textContent = ui.rough.textContent = ui.unread.textContent = ""; pickKind(find); card(ui.hiding, true); ui.gone.focus({ preventScroll: true }); void look();
  }
  function closeHide() { clearTimeout(waiting); looking++; places = null; card(ui.hiding, false); reader?.end(); reader = null; }
  function hideFound() {
    if (!places || busy) return; const { found, count } = places; closeHide(); past.push(pages); pages = coverPages(pages, found); render(); thumbs.get(pages.find(page => found.has(page.id)).id)?.item.scrollIntoView({ block: "nearest" }); ui.save.focus({ preventScroll: true });
    say(count === 1 ? "One place is black now. Look through the pages before you save." : `${count} places are black now. Look through the pages before you save.`, "note");
  }
  function byHand() { if (!ui.hiding.hidden) closeHide(); openPage(pages.find(page => chosen.has(page.id))?.id ?? pages[0].id); cover(true); ui.stage.focus({ preventScroll: true }); say("Drag over what nobody should read. A page with a black box is saved as a picture.", "note"); }
  /** "Rotate page 3": the pages that were named are chosen already. -1 is the last one. */
  function chooseAsked() {
    const named = wish.pages ?? []; if (!named.length || !pages.length) return; const all = named.map(at => at < 0 ? pages.length + at : at - 1), there = [...new Set(all.filter(at => pages[at]))]; wish = { ...wish, pages: null };
    chosen = new Set(there.map(at => pages[at].id)); render();
    if (!there.length) say(pages.length === 1 ? "The PDF has only one page." : `The PDF has only ${pages.length} pages.`, "error");
    else { thumbs.get(pages[Math.min(...there)].id)?.item.scrollIntoView({ block: "nearest" }); if (!CARDS[task] && pages.length > 1) say(there.length === 1 ? `Page ${there[0] + 1} is chosen. Turn it, move it, remove it or save it.` : "The pages you named are chosen. Turn, move, remove or save them."); }
  }
  const shots = [...root.querySelectorAll("[data-shot]")], shotPages = () => chosen.size && ui.onlychosen.checked ? pages.filter(page => chosen.has(page.id)) : pages;
  function tellShots() { const count = shotPages().length; ui.which.textContent = count === 1 ? "The page becomes one picture." : `The ${count} pages become ${count} pictures.`; }
  function openShots() {
    if (busy || !pages.length) return; const kind = wish.kind ?? "jpg"; wish = {};
    for (const row of shots) row.querySelector("input").checked = row.dataset.shot === kind; ui.onlychosen.checked = true; ui.onlychosen.closest("label").hidden = !chosen.size || chosen.size === pages.length; ui.unshoot.textContent = "Cancel"; ui.shoot.disabled = false; tellShots();
    card(ui.shots, true); shots.find(row => row.dataset.shot === kind).querySelector("input").focus({ preventScroll: true });
  }
  function closeShots() { making++; card(ui.shots, false); }
  async function saveShots() {
    if (busy || !pages.length) return; const mine = ++making, list = shotPages(), all = pages, kind = shots.find(row => row.querySelector("input").checked).dataset.shot, { mime, quality } = PICTURES[kind], count = list.length, going = () => mine === making; let where = "", saved = 0, trouble = "";
    busy = true; ui.shoot.disabled = true; refresh();
    try {
      if (count > 1) { where = await host.saveMany.folder(); if (!where) return; ui.unshoot.textContent = "Stop"; }
      for (const page of list) {
        if (!going()) break; if (count > 1) ui.which.textContent = `Picture ${saved + 1} of ${count}…`;
        const canvas = document.createElement("canvas"), { width, height } = viewOf(page, 1), name = pictureName(sources.get(page.source).name, all.indexOf(page) + 1, all.length, kind);
        await paint(canvas, page, pictureScale(width, height, kind)); const bytes = await bytesOf(canvas, mime, quality); canvas.width = canvas.height = 0; if (!going()) break;
        if (count === 1) { if (!await host.save(name, bytes)) return; } else await host.saveMany.add(name, bytes);
        saved++;
      }
    } catch (error) { trouble = typeof error === "string" && !saved ? error : "That could not be saved."; }
    finally {
      busy = false; const open = going();
      // Nothing was saved because the window was closed: the card stays for another try.
      if (open && !saved && !trouble) { ui.shoot.disabled = false; ui.unshoot.textContent = "Cancel"; tellShots(); }
      else { if (open) closeShots(); if (saved === count) { if (list === pages) kept = pages; say(count === 1 ? "Saved as a picture." : `${count} pages saved in ${where}, one picture each.`); }
        else if (saved) say(trouble ? `${saved} of ${count} pages saved in ${where}. The rest could not be saved there.` : `${saved} of ${count} pages saved in ${where}. You stopped the rest.`, trouble ? "error" : ""); else if (trouble) say(trouble, "error"); }
      refresh();
    }
  }
  function openGuard() { if (busy || !pages.length) return; clearGuard(); card(ui.guard, true); ui.secret.focus({ preventScroll: true }); }
  function clearGuard() { ui.secret.value = ui.again.value = ""; ui.see.checked = false; showSecret(); matchSecret(); }
  function closeGuard() { clearGuard(); card(ui.guard, false); }
  function showSecret() { ui.secret.type = ui.again.type = ui.see.checked ? "text" : "password"; }
  function matchSecret() { const both = ui.secret.value && ui.again.value, same = ui.secret.value === ui.again.value; ui.match.textContent = both && !same ? "The two are not the same yet." : ""; ui.guarded.disabled = busy || !both || !same; }
  async function saveGuarded() {
    if (busy || ui.guarded.disabled) return; const list = pages, password = ui.secret.value.normalize("NFC"); busy = true; matchSecret(); ui.match.textContent = "Making your PDF…";
    try {
      const bytes = await build(list, { password }), name = await host.save(newName(sources.get(list[0].source).name, "locked"), bytes);
      if (name) { if (list === pages) kept = pages; closeGuard(); say("Saved. That copy opens only with your password. Your own file is as it was."); }
    } catch (error) { closeGuard(); say(typeof error === "string" ? error : "That could not be saved.", "error"); } finally { busy = false; if (!ui.guard.hidden) matchSecret(); refresh(); }
  }
  const CARDS = { smaller: () => void openLess(), number: openNumbers, stamp: openStamp, pictures: openShots, guard: openGuard, hide: () => openHide(true) };

  let askedOver = -Infinity;
  function startOver() {
    more(false);
    round++; kept = null; closeLess(); card(ui.numbers, false); card(ui.stamping, false); card(ui.shots, false); closeHide(); cover(false); closeGuard(); for (const { loading } of sources.values()) void loading.destroy().catch(() => {}); sources.clear(); images.clear(); glimpses.clear(); jobs.length = 0;
    pages = []; past = []; chosen.clear(); one = null; mark = null; zoom = 1; near = false; painted = null; boxes.clear(); strokes = []; signs = 0; ui.name.value = ""; ui.paper.width = 1; closePad(); say(""); render();
  }

  const on = (name, act) => ui[name].addEventListener("click", act);
  for (const name of ["choose", "add"]) on(name, () => ui.files.click());
  ui.files.addEventListener("change", () => { const files = [...ui.files.files]; ui.files.value = ""; void add(files); });
  on("write", () => openPage(pages.find(page => chosen.has(page.id))?.id ?? pages[0].id));
  on("turn", () => { set(turnPages(pages, acted())); render(); }); on("remove", () => { const gone = acted(); if (gone.size === pages.length) { say("One page has to stay. Start over takes everything away."); return; } set(withoutPages(pages, gone)); render(); say("Taken out. Undo brings it back."); });
  on("earlier", () => { set(shiftPages(pages, chosen, -1)); render(); }); on("later", () => { set(shiftPages(pages, chosen, 1)); render(); });
  on("undo", () => { if (!past.length) return; pages = past.pop(); chosen = new Set([...chosen].filter(id => pageOf(id))); render(); }); on("over", () => {
    // NO-SLIP-1: a file that was worked on, or several, take a second press.
    const time = performance.now(); if (pages !== kept && (past.length || sources.size > 1) && time - askedOver > 6000) { more(false); askedOver = time; say("Press Start over once more to remove all pages.", "note"); return; }
    askedOver = -Infinity; startOver();
  });
  on("more", () => more(!root.hasAttribute("data-more")));
  on("save", () => void save(pages, "new")); on("part", () => void save(pages.filter(page => chosen.has(page.id)), "part"));
  on("word", () => void toWord()); on("shrink", () => { under = 0; void openLess(); }); on("keep", () => { closeLess(); ui.shrink.focus({ preventScroll: true }); }); on("least", () => void saveLess());
  on("number", openNumbers); on("unmake", closeNumbers); on("unnumber", () => void putNumbers(null)); on("numbered", () => void putNumbers(Object.freeze({ place: spots.find(row => row.querySelector("input").checked).dataset.spot, of: ui.of.checked, skip: ui.skipfirst.checked && pages.length > 1 })));
  on("stamp", openStamp); on("unstamp", closeStamp); on("nostamp", () => void putStamp("")); ui.across.addEventListener("input", matchStamp); ui.stamping.addEventListener("submit", event => { event.preventDefault(); if (ui.across.value.trim()) void putStamp(ui.across.value.trim()); });
  for (const quick of ui.stamping.querySelectorAll(".pdf-quick button")) quick.addEventListener("click", () => { ui.across.value = quick.textContent; matchStamp(); ui.stamped.focus({ preventScroll: true }); });
  on("blackout", () => openHide()); on("unhide", () => { closeHide(); ui.blackout.focus({ preventScroll: true }); }); on("byhand", byHand); ui.hiding.addEventListener("submit", event => { event.preventDefault(); hideFound(); });
  ui.gone.addEventListener("input", () => { pickKind(""); soon(); }); for (const button of kinds) button.addEventListener("click", () => { ui.gone.value = ""; pickKind(kind === button.dataset.kindOf ? "" : button.dataset.kindOf); void look(); });
  // With the keyboard there is no dragging: a box comes to the middle, and the arrow keys move it.
  on("cover", event => { dropEmpty(); if (covering) { cover(false); say(""); return; } cover(true); mark = null; showMarks(); if (event.detail === 0) { const view = viewOf(pageOf(one), 1); put({ kind: "cover", w: view.width * .3, h: view.height * .03 }); ui.sheet.querySelector(".pdf-mark[data-on]")?.focus({ preventScroll: true }); } say("Drag over what nobody should read. A page with a black box is saved as a picture.", "note"); });
  on("pictures", openShots); on("shoot", () => void saveShots()); on("unshoot", () => { closeShots(); if (!busy) ui.pictures.focus({ preventScroll: true }); }); ui.onlychosen.addEventListener("change", tellShots);
  on("protect", openGuard); on("unguard", () => { closeGuard(); ui.protect.focus({ preventScroll: true }); }); ui.see.addEventListener("change", showSecret);
  for (const input of [ui.secret, ui.again]) input.addEventListener("input", matchSecret); ui.guard.addEventListener("submit", event => { event.preventDefault(); void saveGuarded(); });
  on("done", closePage); on("sign", () => { signAt = null; cover(false); void openPad(); }); on("text", () => { cover(false); void putText(""); }); on("date", () => { cover(false); void putText(new Date().toLocaleDateString(host.locale)); }); on("tick", () => { cover(false); void putTick(); }); on("away", takeAway);
  on("smaller", () => hold(resize(1 / 1.15))); on("larger", () => hold(resize(1.15)));
  ui.words.addEventListener("input", () => { const now = markOf(); if (now) hold({ text: ui.words.value, ...roomFor(ui.words.value, now.size) }, false); }); ui.words.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); ui.words.blur(); } });
  const step = way => { dropEmpty(); const next = pages[pages.findIndex(page => page.id === one) + way]; if (next) openPage(next.id); }; on("before", () => step(-1)); on("after", () => step(1));
  on("closer", () => {
    zoom = zoom > 1 ? 1 : 2; near = false; void showPage(); const held = ui.sheet.querySelector(".pdf-mark[data-on]");
    // Closer to what is held, or else to the middle of the page.
    if (held) held.scrollIntoView({ block: "center", inline: "center" }); else ui.stage.scrollTo((ui.stage.scrollWidth - ui.stage.clientWidth) / 2, (ui.stage.scrollHeight - ui.stage.clientHeight) / 2);
  });
  on("close", () => root.close());
  // Escape goes one step back, not out of the page.
  root.addEventListener("cancel", event => { if (!ui.lock.hidden) { event.preventDefault(); ui.skip.click(); } else if (!ui.less.hidden) { event.preventDefault(); ui.keep.click(); } else if (!ui.numbers.hidden) { event.preventDefault(); closeNumbers(); } else if (!ui.stamping.hidden) { event.preventDefault(); closeStamp(); } else if (!ui.hiding.hidden) { event.preventDefault(); ui.unhide.click(); } else if (!ui.shots.hidden) { event.preventDefault(); ui.unshoot.click(); } else if (!ui.guard.hidden) { event.preventDefault(); ui.unguard.click(); } else if (!ui.pad.hidden) { event.preventDefault(); ui.leave.click(); } else if (one) { event.preventDefault(); closePage(); } });
  root.addEventListener("close", () => { closePad(); if (!ui.less.hidden) closeLess(); if (!ui.shots.hidden) closeShots(); card(ui.numbers, false); card(ui.stamping, false); closeHide(); closeGuard(); dropEmpty(); });
  // The keyboard of a phone makes the window low for a moment: the page keeps its size then.
  let wide = 0; new window.ResizeObserver(() => { if (!one || !root.open || (document.activeElement === ui.words || boxes.holds(document.activeElement)) && ui.stage.clientWidth === wide) return; wide = ui.stage.clientWidth; void showPage(); }).observe(ui.stage);

  const same = file => sources.size === 1 && [...sources.values()].every(each => each.file.name === file.name && each.file.size === file.size && each.file.lastModified === file.lastModified);
  return {
    get isOpen() { return root.open; }, get pages() { return pages; }, add,
    /** PAPER-REAL-1: the page "it" means, from 0, or -1; and what the next sentence may be about. */
    get at() { return pages.length === 1 ? 0 : pages.findIndex(page => page.id === (one ?? touched)); }, get state() { return { numbered: topic === "number" || !!numbersOf(pages), stamped: topic === "stamp" || !!stampOf(pages), card: !!isOpenCard(), held: topic === "mark" && pages.some(page => page.marks.length) }; },
    async real(wish) { if (!root.open) this.open(); if (busy) return "One moment, the page is still working."; if (/^(?:sign|date|tick|write|mark)$/.test(wish.do)) topic = "mark"; else if (topic === "mark") topic = ""; if (wish.do !== "yes") for (const each of [ui.numbers, ui.stamping, ui.pad]) if (!each.hidden) card(each, false); return done(wish); },
    /** PAPER-TALK-1: what was said about the pages. @param wish from pagesNext  @returns what she says */
    said(wish) {
      if (!root.open) this.open(); if (wish.do === "add") { ui.files.click(); return "Choose the files that come in. If nothing opens, press Add files."; } if (busy) return "One moment, the page is still working."; if (one) closePage();
      const ids = new Set((wish.pages ?? []).map(at => pages[at]?.id)), many = pages.length, named = list => list.length > 6 ? list.length + " pages" : (list.length > 1 ? "pages " : "page ") + list.map(at => at + 1).join(", ").replace(/, (\d+)$/, " and $1");
      if (wish.do === "save") { ui.save.click(); return "I'm saving it as a new PDF. Your own file stays as it is."; } if (wish.do === "count") return many === 1 ? "It has one page." : `It has ${many} pages.`; if (wish.do === "over") { startOver(); return "The page is empty again. Choose the next PDF."; }
      if (wish.do === "undo") { if (!past.length) return "There is nothing to take back yet."; ui.undo.click(); return "Taken back."; }
      if (wish.pages && !ids.size || wish.to === -1 || ids.has(undefined)) return many === 1 ? "There is only one page." : `There are ${many} pages, and that one is not among them.`; if (wish.pages?.[0] === -1) return "Which page? Say its number, such as “page 2”.";
      if (topic === "mark") topic = ""; const done = (next, words) => { touched = ids.size === 1 && wish.do !== "remove" ? [...ids][0] : ""; set(next); chosen.clear(); more(false); say(""); render(); thumbs.get([...ids][0])?.item?.scrollIntoView?.({ block: "nearest" }); return words; };
      if (wish.do === "turn") return done(turnPages(pages, ids, wish.by), ids.size === many ? many === 1 ? "I turned the page." : "I turned every page." : `I turned ${named(wish.pages)}.`);
      if (wish.do === "remove") return ids.size === many ? "One page has to stay. Say “start over” to take everything away." : done(withoutPages(pages, ids), `I took out ${named(wish.pages)}. Say “undo that” to bring ${ids.size > 1 ? "them" : "it"} back.`);
      if (wish.do === "part") { chosen = new Set(ids); render(); ui.part.click(); return `I'm saving ${named(wish.pages)} as a PDF of ${ids.size > 1 ? "their" : "its"} own.`; }
      if (wish.do === "move") { const held = pages.filter(page => ids.has(page.id)), rest = pages.filter(page => !ids.has(page.id)), before = pages.slice(0, wish.to).filter(page => !ids.has(page.id)).length, next = [...rest.slice(0, before), ...held, ...rest.slice(before)]; return next.every((page, at) => page === pages[at]) ? "It stands there already." : done(next, `I moved ${named(wish.pages)}.`); }
      if (wish.do === "swap") { const next = [...pages], [a, b] = wish.pages; [next[a], next[b]] = [next[b], next[a]]; return done(next, `Pages ${a + 1} and ${b + 1} changed places.`); }
      return done([...pages].reverse(), "The pages stand the other way round now.");
    },
    /** Can this file be put on the page without losing work that was not saved yet? */
    takes: file => !busy && (!pages.length || pages === kept || same(file)),
    /** What was begun is still there when the page opens again. `file` comes from the chat. */
    open(request = {}) {
      if (request.file && pages.length && !same(request.file)) startOver();
      task = topic = request.task ?? ""; under = request.under ?? 0; wish = { pages: request.pages, words: request.words, kind: request.kind, find: request.find }; if (!root.open) root.showModal();
      if (!pages.length) { say(""); refresh(); ui.choose.focus({ preventScroll: true }); if (request.file) void add([request.file]); }
      else if (CARDS[task] || wish.pages?.length) { if (one) closePage(); else render(); chooseAsked(); CARDS[task]?.(); } else if (one) void showPage(); else render();
      // "Sign it", said of pages that lie here already, goes straight to one.
      if (pages.length && !one && !busy && request.on) { openPage(task === "sign" ? pages.at(-1).id : pages[0].id, task !== "sign"); say(task === "sign" ? "Go to the page that needs your name, then press Sign." : "Press Write, Today's date or Tick, then drag it to its place."); }
    },
  };
}
