/**
 * SCAN-PAPER-1: the paper scanner. The camera or photos go in, each page is
 * found, straightened and cleaned (scan-worker.mjs), and one PDF comes out.
 * The pages are in memory only, until the owner starts over or closes Athena.
 */
import { openPicture } from "./document-source.mjs";
import { INSIDE, LOOKS, MOST_PAGES, SURE, WHOLE, apart, moveCorner, scanName, scansToPdf, shiftPage } from "./scan-pages.mjs";
import { createTextReader } from "./text-reader.mjs";
import { TROUBLE } from "./room-source.mjs";
import { plainTrouble } from "./trouble.mjs";

const KEPT = 3200, FRAME = 900, SETTLED = 900, REST = 140, THUMB = 150, LOUPE = 132, CLOSER = 2.6;
const plain = text => Object.assign(new Error(text), { plain: true });

/** One worker for one stay on the page. */
export function createScanner(make = () => new Worker(new URL("./scan-worker.mjs", import.meta.url), { type: "module" })) {
  const waiting = new Map(); let worker = null, last = 0;
  function fail(error) { for (const { reject } of waiting.values()) reject(error); waiting.clear(); worker?.terminate(); worker = null; }
  function ask(what) {
    if (!worker) {
      worker = make();
      worker.onmessage = ({ data }) => { const each = waiting.get(data.id); waiting.delete(data.id); if (data.failed) each?.reject(Error(data.failed)); else each?.resolve(data.got); };
      worker.onerror = event => { event.preventDefault?.(); fail(Error("The scanner could not start.")); };
    }
    const id = ++last; return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); worker.postMessage({ ...what, id }, [what.picture]); });
  }
  return {
    /** @param picture an ImageBitmap; it is handed over and gone afterwards  @returns {Promise<{corners: number[][] | null, sure: number}>} */
    find: picture => ask({ picture }),
    /** The sheet inside the corners, straight and clean.  @returns {Promise<{blob: Blob, width: number, height: number}>} */
    flatten: (picture, corners, look, turned) => ask({ picture, corners, look, turned }),
    end() { fail(Error("closed")); },
  };
}

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.ask(file) hands the finished PDF to the chat, as if it had been attached there
 * @param host.phone whether the camera comes first, as it does in the hand
 * @param host.work createKeptWork: where pages that are not saved yet stay when the app is closed
 * @param host.claimCamera() lets go of the camera elsewhere
 * @param read makes a reader of pictures, for the words in the PDF
 */
export function createScanView(root, host, scanner = createScanner(), read = createTextReader) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-scan]")].map(node => [node.dataset.scan, node]));
  const looks = [...root.querySelectorAll("[data-scan-look]")], corners = [...root.querySelectorAll("[data-scan-corner]")];
  const tools = ui.undo.parentNode;
  let pages = [], at = 0, look = "clean", busy = 0, gone = null, saying = 0, names = 0, stay = 0, asked = -Infinity;
  let stream = null, timer = 0, live = 0, seen = null, taking = false, edge = null;

  function say(text, tone = "") { window.clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text && !tone) saying = window.setTimeout(() => say(""), 9000); }
  const outline = (shape, list) => shape.setAttribute("points", (list ?? []).map(([x, y]) => `${x * 100},${y * 100}`).join(" "));
  const now = () => pages[at];
  /**
   * KEEP-WORK-1: pages that are not saved yet stay on the device. A phone closes an app it has put away, and
   * somebody had photographed ten pages. Once they are saved as a PDF nothing more is kept here.
   */
  const put = new Set(), plainly = () => pages.length ? { look, pages: pages.map(({ id, photo: { width, height }, corners, sure, turn, look: own }) => ({ id, width, height, corners, sure, turn, look: own })) } : null;
  let saved = "", coming = false;
  function keepIt() {
    if (!host.work || coming || pages.length && JSON.stringify(plainly()) === saved) return; saved = "";
    for (const { id, photo } of pages) if (!put.has(id)) { put.add(id); void host.work.photo(id, photo.blob); }
    host.work.changed(plainly);
  }
  function letGo() { saved = JSON.stringify(plainly()); put.clear(); host.work?.forget(); }
  async function restore() {
    const fine = page => Number.isSafeInteger(page?.id) && page.id > 0 && page.width > 0 && page.height > 0 && [0, 1, 2, 3].includes(page.turn) && LOOKS.includes(page.look) && Array.isArray(page.corners) && page.corners.length === 4 && page.corners.every(corner => Array.isArray(corner) && corner.length === 2 && corner.every(part => part >= 0 && part <= 1));
    const was = host.work?.read(({ pages }) => pages.map(({ id }) => String(id))), all = (was?.pages ?? []).filter(fine).slice(0, MOST_PAGES); if (!all.length) return;
    if (LOOKS.includes(was.look)) look = was.look; names = Math.max(names, ...all.map(({ id }) => id)); coming = true; busy++; if (root.open) say("Bringing back your pages…", "wait");
    for (const { id, width, height, corners, sure, turn, look: own } of all) {
      const blob = await host.work.file(id); if (!blob || !coming) continue; const page = { id, photo: { blob, width, height }, corners, sure: sure === true, turn, look: own, made: null, thumb: null };
      try { await develop(page); } catch { continue; } if (!coming) break; put.add(id); pages.push(page); if (root.open && !stream && !edge) show("pages");
    }
    busy--; coming = false; if (root.open) { say(""); if (!stream && !edge) home(); }
  }
  /** The four parts of the page: the start, the camera, the pages, and the edges of one. */
  function show(state) {
    keepIt(); root.dataset.state = state; root.toggleAttribute("aria-busy", busy > 0); rest(false);
    // The last page can be brought back too, from the start.
    const place = pages.length ? tools : ui.start; if (ui.undo.parentNode !== place) place.append(ui.undo); ui.undo.hidden = !gone;
    if (state === "pages") render();
  }
  /** On a phone, what is needed now and then waits behind the dots. */
  function rest(open) { root.toggleAttribute("data-rest", open); ui.dots.setAttribute("aria-expanded", String(open)); }
  const home = () => show(pages.length ? "pages" : "none");

  // ── Pages in ───────────────────────────────────────────────
  /** A copy of the picture, no larger than a page needs, that no longer hangs on the file. */
  async function keep(picture) {
    const less = Math.min(1, KEPT / Math.max(picture.width, picture.height)), canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(picture.width * less)); canvas.height = Math.max(1, Math.round(picture.height * less));
    const pen = canvas.getContext("2d"); pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height); pen.imageSmoothingQuality = "high"; pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", .92)), { width, height } = canvas; canvas.width = canvas.height = 0; if (!blob) throw plain("This picture is too large for this device."); return { blob, width, height };
  }
  /** Straightens a page again after a change. The newest change wins. */
  async function develop(page) {
    const round = page.round = (page.round ?? 0) + 1, place = JSON.stringify([page.corners, page.turn]), made = await scanner.flatten(await window.createImageBitmap(page.photo.blob), page.corners, page.look, page.turn);
    if (page.round !== round) return; page.made = Object.assign(made, { place });
    const picture = await window.createImageBitmap(made.blob); if (page.round !== round) { picture.close(); return; }
    page.thumb ??= document.createElement("canvas"); const less = Math.min(1, THUMB * 2 / Math.max(picture.width, picture.height)); page.thumb.width = Math.max(1, Math.round(picture.width * less)); page.thumb.height = Math.max(1, Math.round(picture.height * less));
    const pen = page.thumb.getContext("2d"); pen.imageSmoothingQuality = "high"; pen.drawImage(picture, 0, 0, page.thumb.width, page.thumb.height); picture.close();
  }
  /** @param hint corners the camera saw a moment ago */
  async function take(picture, hint = null) {
    const photo = await keep(picture), found = await scanner.find(await window.createImageBitmap(photo.blob)), sure = !!found.corners && found.sure >= SURE;
    const page = { id: ++names, photo, corners: sure ? found.corners : hint ?? INSIDE, sure: sure || !!hint, turn: 0, look, made: null, thumb: null };
    await develop(page); return page;
  }
  async function add(files) {
    await back; if (busy || !files.length) return; busy++; const mine = stay, first = pages.length; let trouble = "", unsure = [];
    stopCamera(); home(); say("Looking for the edges…", "wait");
    try {
      for (const file of files) {
        if (pages.length >= MOST_PAGES) { trouble = "That is 60 pages. Save these first, then start another."; break; }
        let picture; try { picture = await openPicture(file, window); } catch (error) { trouble = plainTrouble(error); continue; }
        let page; try { page = await take(picture); } catch (error) { trouble = error?.plain ? error.message : "Scanning does not work on this device."; continue; } finally { picture.close(); }
        if (mine !== stay) return;
        pages.push(page); if (!page.sure) unsure.push(pages.length); if (pages.length === first + 1) { at = first; gone = null; } show("pages");
      }
    } finally { busy--; }
    home(); say(trouble, trouble ? "error" : "");
    if (!trouble && unsure.length) doubt(unsure);
  }
  function doubt([number, ...more]) {
    at = number - 1;
    if (pages.length === 1) { openEdges(); return; }
    render(); say(more.length ? "I am not sure about the edges of some pages. Look at them and press Edges." : "I am not sure about the edges of this page. Press Edges to set them.", "note");
  }

  // ── The camera ─────────────────────────────────────────────
  function stopCamera() { live++; window.clearTimeout(timer); for (const track of stream?.getTracks() ?? []) track.stop(); stream = null; ui.video.srcObject = null; seen = null; taking = false; outline(ui.live, null); }
  async function camera() {
    await back; if (stream || busy) return; stopCamera(); stopReading(); const mine = live; say("Starting the camera…", "wait"); host.claimCamera();
    try {
      if (!window.navigator.mediaDevices?.getUserMedia) throw new window.DOMException("", "NotFoundError");
      // Small print needs every dot the camera has.
      const got = await window.navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
      if (mine !== live) { for (const track of got.getTracks()) track.stop(); return; }
      stream = got; ui.video.srcObject = got; for (const track of got.getVideoTracks()) track.onended = () => { if (mine === live) { stopCamera(); home(); say("The camera was disconnected.", "error"); } };
      await ui.video.play(); if (mine !== live) return;
    } catch (error) { if (mine === live) { stopCamera(); home(); say(TROUBLE[error?.name] ?? "The camera could not start on this device.", "error"); } return; }
    say(""); fitVideo(); counted(); show("camera"); ui.shoot.focus({ preventScroll: true }); void watch(mine);
  }
  const fitVideo = () => ui.view.style.setProperty("--wide", String((ui.video.videoWidth || 4) / (ui.video.videoHeight || 3)));
  const counted = () => { ui.finish.textContent = pages.length ? "Done" : "Back"; ui.taken.textContent = pages.length ? String(pages.length) : ""; ui.taken.hidden = !pages.length; };
  const frameOf = async side => { const { videoWidth: width, videoHeight: height } = ui.video, less = Math.min(1, side / Math.max(width, height)); return width ? window.createImageBitmap(ui.video, { resizeWidth: Math.round(width * less), resizeHeight: Math.round(height * less), resizeQuality: "medium" }) : null; };
  /** The line round the sheet, while the camera runs. */
  async function watch(mine) {
    if (mine !== live) return;
    if (!taking) try {
      const frame = await frameOf(FRAME), got = frame && await scanner.find(frame); if (mine !== live) return;
      const good = got?.corners && got.sure >= SURE; seen = good ? { corners: got.corners, steady: seen && apart(seen.corners, got.corners) < .02 ? seen.steady + 1 : 0, time: window.performance.now() } : seen && window.performance.now() - seen.time < 500 ? seen : null;
      outline(ui.live, seen?.corners); ui.view.dataset.seen = seen ? seen.steady > 2 ? "steady" : "yes" : "";
      ui.aim.textContent = seen ? "I see the page. Hold still and press the button." : "Lay the page flat on something darker, with all four corners in view.";
    } catch { if (mine === live) { stopCamera(); home(); say("Scanning does not work on this device.", "error"); } return; }
    if (mine === live) timer = window.setTimeout(() => void watch(mine), REST);
  }
  async function shoot() {
    if (!stream || taking) return; if (pages.length >= MOST_PAGES) { ui.aim.textContent = "That is 60 pages. Save these first, then start another."; return; }
    const mine = live; taking = true; ui.shoot.disabled = true; ui.view.dataset.flash = "";
    try {
      const picture = await window.createImageBitmap(ui.video), page = await take(picture, seen?.corners ?? null).finally(() => picture.close()); if (mine !== live && !root.open) return;
      pages.push(page); at = pages.length - 1; gone = null; keepIt(); counted(); if (mine !== live) home();
      if (!page.sure) ui.aim.textContent = "Taken, but I am not sure about its edges. You can set them afterwards.";
    } catch { if (mine === live) ui.aim.textContent = "That did not work. Try once more."; }
    finally { ui.shoot.disabled = false; delete ui.view.dataset.flash; window.setTimeout(() => { taking = false; }, 900); }
  }
  function finish() { stopCamera(); home(); const unsure = pages.flatMap((page, index) => page.sure ? [] : [index + 1]); if (unsure.length) doubt(unsure); else say(""); }

  // ── The pages ──────────────────────────────────────────────
  let drawnOf = null;
  async function drawPage() {
    const made = now()?.made; if (!made || drawnOf === made) return; const picture = await window.createImageBitmap(made.blob); if (now()?.made !== made) { picture.close(); return; }
    ui.sheet.width = picture.width; ui.sheet.height = picture.height; ui.sheet.getContext("2d").drawImage(picture, 0, 0); picture.close(); drawnOf = made; ui.sheet.style.setProperty("--wide", String(made.width / made.height));
  }
  function render() {
    keepIt(); at = Math.max(0, Math.min(pages.length - 1, at)); const page = now(), many = pages.length > 1; root.toggleAttribute("aria-busy", busy > 0);
    ui.strip.hidden = !many; ui.earlier.hidden = ui.later.hidden = !many; ui.earlier.disabled = at === 0; ui.later.disabled = at === pages.length - 1; ui.undo.hidden = !gone;
    for (const each of looks) each.setAttribute("aria-pressed", String(each.dataset.scanLook === page?.look));
    ui.count.textContent = many ? "Page {} of {}".replace("{}", at + 1).replace("{}", pages.length) : "One page"; ui.ask.disabled = busy > 0 || !pages.length; ui.save.disabled = ui.ask.disabled && !hurry; ui.save.textContent = hurry ? "Save without waiting" : "Save as PDF"; if (!busy) readSoon();
    ui.strip.replaceChildren(...pages.map((each, index) => {
      const button = document.createElement("button"), number = document.createElement("span"); button.type = "button"; button.className = "scan-small"; number.textContent = String(index + 1); if (each.thumb) button.append(each.thumb); button.append(number);
      button.setAttribute("aria-label", "Page {}".replace("{}", index + 1)); if (index === at) button.setAttribute("aria-current", "true"); if (!each.sure) button.dataset.unsure = "";
      button.addEventListener("click", () => { at = index; render(); ui.strip.children[index].focus({ preventScroll: true }); }); return button;
    }));
    const here = ui.strip.children[at]; if (here && many) ui.strip.scrollTo({ left: here.offsetLeft - (ui.strip.clientWidth - here.offsetWidth) / 2, top: here.offsetTop - (ui.strip.clientHeight - here.offsetHeight) / 2 });
    void drawPage();
  }
  async function change(page, what) {
    Object.assign(page, what); render(); try { await (page.work = develop(page)); } catch { say("That did not work. Try once more.", "error"); return; }
    if (root.dataset.state === "pages") render();
  }
  function remove() { if (busy || !pages.length) return; gone = { page: pages[at], at }; pages = pages.filter((_, index) => index !== at); home(); if (!pages.length) { at = 0; drawnOf = null; ui.undo.focus({ preventScroll: true }); } }
  /** Many pages are a lot of work to lose to one slip, so that takes a second press. */
  function startOver() {
    if (busy) return; const time = window.performance.now(); if (pages.length > 1 && time - asked > 6000) { asked = time; say("Press Start over once more to remove all pages.", "note"); return; }
    asked = -Infinity; pages = []; gone = null; at = 0; drawnOf = null; ui.sheet.width = ui.sheet.height = 0; say(""); show("none");
  }

  // ── The words on them ──────────────────────────────────────
  /**
   * SCAN-WORDS-1: the pages are read one after the other while somebody still looks at them, so that saving rarely
   * waits. The reader takes much memory, so it goes as soon as all are read, and while the camera is on. Another look
   * leaves the words where they are; other edges or a turn do not.
   */
  let reader = null, reading = null, settled = 0, hurry = null, waits = 0;
  const unread = () => pages.filter(({ made, words }) => made && words?.of !== made.place);
  function readSoon() { window.clearTimeout(settled); if (unread().length) settled = window.setTimeout(() => void readPages(), SETTLED); }
  function readPages() {
    return reading ??= (async () => {
      const mine = reader = read();
      for (let page; (page = unread()[0]) && root.open && !stream;) {
        const made = page.made; let lines = []; if (hurry) tellReading();
        try { ({ lines } = await mine.read(await window.createImageBitmap(made.blob))); } catch { /* A page that cannot be read is a picture, as it was. */ }
        if (reader !== mine) return; page.words = { of: made.place, lines };
      }
    })().finally(() => { stopReading(); reading = null; });
  }
  function stopReading() { window.clearTimeout(settled); reader?.end(); reader = null; }
  const tellReading = () => say("Reading page {} of {}…".replace("{}", pages.length - unread().length + 1).replace("{}", pages.length), "wait");
  /** Waits for the words, or until somebody does not want to wait any longer. */
  async function wordsReady() {
    if (!unread().length) return; const now = new Promise(done => { hurry = done; }); waits = window.performance.now(); tellReading(); render();
    try { await Promise.race([now, (async () => { while (hurry && unread().length && root.open) await readPages(); })()]); } finally { hurry = null; stopReading(); }
  }

  async function pdf(words) { return scansToPdf(await Promise.all(pages.map(async ({ made, words: seen }) => ({ bytes: new Uint8Array(await made.blob.arrayBuffer()), width: made.width, height: made.height, lines: words && seen?.of === made.place ? seen.lines : [] })))); }
  /** @param words whether the words are laid over the pages too */
  async function hand(over, words) {
    // The second press of a double click is no wish to go without the words.
    if (hurry) { if (window.performance.now() - waits > 500) hurry(); return; } if (busy || !pages.length) return; busy++; render(); say("Writing the PDF…", "wait");
    try {
      await Promise.all(pages.map(({ work }) => work)); if (words) { await wordsReady(); render(); say("Writing the PDF…", "wait"); }
      const found = words && !unread().length && pages.some(page => page.words.lines.length), done = await over(scanName(), await pdf(words)); if (done) letGo();
      say(!done ? "" : found ? "Saved as a PDF. Its words can be searched and copied." : "Saved as a PDF.");
    } catch { say("That could not be saved.", "error"); } finally { busy--; if (root.dataset.state === "pages") render(); }
  }

  /** One page on or back. */
  function leaf(step) { const next = at + step; if (next < 0 || next >= pages.length) return false; at = next; render(); return true; }
  ui.strip.addEventListener("keydown", event => { const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]; if (!step) return; event.preventDefault(); if (leaf(step)) ui.strip.children[at].focus({ preventScroll: true }); });
  // A finger that wipes over the page leafs through them.
  let wipe = null;
  ui.sheet.addEventListener("pointerdown", event => { wipe = event.pointerType === "touch" && event.isPrimary ? [event.clientX, event.clientY] : null; });
  ui.sheet.addEventListener("pointerup", event => { if (!wipe) return; const x = event.clientX - wipe[0], y = event.clientY - wipe[1]; wipe = null; if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.5) leaf(x < 0 ? 1 : -1); });
  ui.sheet.addEventListener("pointercancel", () => { wipe = null; });

  // ── The edges of one page ──────────────────────────────────
  function openEdges() {
    const page = now(); if (!page) return; edge = { page, corners: page.corners, picture: null }; const mine = edge; ui.photo.width = ui.photo.height = 0;
    ui.around.style.setProperty("--wide", String(page.photo.width / page.photo.height)); drawEdges(); show("edges"); say("");
    void window.createImageBitmap(page.photo.blob).then(picture => { if (edge !== mine) { picture.close(); return; } mine.picture = picture; ui.photo.width = picture.width; ui.photo.height = picture.height; ui.photo.getContext("2d").drawImage(picture, 0, 0); });
    corners[0].focus({ preventScroll: true });
  }
  function drawEdges() { outline(ui.shape, edge.corners); ui.shade.setAttribute("d", `M0 0H100V100H0ZM${edge.corners.map(([x, y]) => `${x * 100} ${y * 100}`).join("L")}Z`); corners.forEach((corner, index) => { corner.style.left = `${edge.corners[index][0] * 100}%`; corner.style.top = `${edge.corners[index][1] * 100}%`; }); }
  /** A finger hides the corner it moves, so that spot is shown larger beside it. */
  function closer(index) {
    const picture = edge?.picture, box = ui.around.getBoundingClientRect(); ui.loupe.hidden = index < 0 || !picture; if (ui.loupe.hidden) return;
    const [x, y] = edge.corners[index], dots = Math.min(2, window.devicePixelRatio || 1), pen = ui.loupe.getContext("2d"), side = LOUPE * dots, part = LOUPE / CLOSER / box.width * picture.width; ui.loupe.width = ui.loupe.height = side;
    ui.loupe.dataset.side = x > .5 ? "left" : "right"; pen.fillStyle = "#061029"; pen.fillRect(0, 0, side, side); pen.drawImage(picture, x * picture.width - part / 2, y * picture.height - part / 2, part, part, 0, 0, side, side);
    const spot = ([cx, cy]) => [((cx - x) * picture.width / part + .5) * side, ((cy - y) * picture.height / part + .5) * side]; pen.lineWidth = 2 * dots; pen.strokeStyle = "#ffd27a"; pen.beginPath(); edge.corners.forEach((corner, each) => pen[each ? "lineTo" : "moveTo"](...spot(corner))); pen.closePath(); pen.stroke();
  }
  function closeEdges(keepThem) { const { page, corners: set } = edge; edge.picture?.close(); edge = null; ui.photo.width = ui.photo.height = 0; ui.loupe.hidden = true; show("pages"); ui.edges.focus({ preventScroll: true }); if (keepThem) void change(page, { corners: set, sure: true }); }
  corners.forEach((corner, index) => {
    let from = null;
    corner.addEventListener("pointerdown", event => { if (!edge || event.button) return; const box = ui.around.getBoundingClientRect(), [x, y] = edge.corners[index]; from = { x: event.clientX - x * box.width, y: event.clientY - y * box.height }; corner.setPointerCapture(event.pointerId); closer(index); });
    corner.addEventListener("pointermove", event => { if (!from || !edge) return; const box = ui.around.getBoundingClientRect(); edge.corners = moveCorner(edge.corners, index, (event.clientX - from.x) / box.width, (event.clientY - from.y) / box.height); drawEdges(); closer(index); });
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) corner.addEventListener(end, () => { from = null; if (edge) closer(-1); });
    // Without this the end of a drag is taken for a flick, and the next press is lost (solitaire.md).
    corner.addEventListener("touchmove", event => event.preventDefault(), { passive: false });
    corner.addEventListener("keydown", event => { const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]; if (!step || !edge) return; event.preventDefault(); const far = event.shiftKey ? .03 : .004, [x, y] = edge.corners[index]; edge.corners = moveCorner(edge.corners, index, x + step[0] * far, y + step[1] * far); drawEdges(); closer(index); });
    corner.addEventListener("blur", () => { if (edge) closer(-1); });
  });

  // ── What can be pressed ────────────────────────────────────
  const press = (name, act) => ui[name].addEventListener("click", act);
  for (const name of ["choose", "more"]) press(name, () => ui.files.click());
  for (const name of ["camera", "another"]) press(name, () => void camera());
  ui.files.addEventListener("change", () => { const files = [...ui.files.files]; ui.files.value = ""; void add(files); });
  press("dots", () => { const open = !root.hasAttribute("data-rest"); rest(open); if (open) ui.more.focus({ preventScroll: true }); });
  // Another press anywhere puts the small list away; "Start over" asks once more, so it stays for that.
  root.addEventListener("click", event => { if (!event.target.closest("[data-scan=dots],[data-scan=over]")) rest(false); });
  press("shoot", () => void shoot()); press("finish", finish); press("edges", openEdges);
  press("turn", () => { const page = now(); if (page) void change(page, { turn: (page.turn + 1) % 4 }); });
  press("earlier", () => { pages = shiftPage(pages, at, -1); at--; render(); }); press("later", () => { pages = shiftPage(pages, at, 1); at++; render(); });
  press("remove", remove); press("undo", () => { if (!gone) return; pages.splice(gone.at, 0, gone.page); at = gone.at; gone = null; home(); ui.remove.focus({ preventScroll: true }); }); press("over", startOver);
  // The look that was chosen last is the one new pages get.
  for (const each of looks) each.addEventListener("click", () => { const page = now(); look = each.dataset.scanLook; if (page && LOOKS.includes(look) && page.look !== look) void change(page, { look }); });
  press("save", () => void hand((name, bytes) => host.save(name, bytes), true));
  ui.ask.hidden = !host.ask; press("ask", () => void hand(async (name, bytes) => { const file = new window.File([bytes], name, { type: "application/pdf" }); root.close(); host.ask(file); return false; }));
  press("whole", () => { edge.corners = WHOLE; drawEdges(); }); press("back", () => closeEdges(false)); press("set", () => closeEdges(true));
  press("close", () => root.close());
  if (host.phone) { ui.choose.before(ui.camera); ui.camera.classList.add("scan-gold"); ui.choose.classList.remove("scan-gold"); }
  root.addEventListener("cancel", event => { if (event.target !== root) return; if (root.hasAttribute("data-rest")) { event.preventDefault(); rest(false); ui.dots.focus({ preventScroll: true }); } else if (edge) { event.preventDefault(); closeEdges(false); } else if (stream) { event.preventDefault(); finish(); } });
  root.addEventListener("close", () => { stay++; stopCamera(); stopReading(); if (edge) { edge.picture?.close(); edge = null; } ui.loupe.hidden = true; say(""); show(pages.length ? "pages" : "none"); host.work?.save(); if (!busy && !pages.length) scanner.end(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && stream) { stopCamera(); home(); say("The camera stopped because the app was hidden.", "note"); } });
  const pictures = list => [...list ?? []].filter(({ type }) => type.startsWith("image/")), takes = () => root.open && !stream && !edge;
  root.addEventListener("paste", event => { const files = takes() ? pictures(event.clipboardData?.files) : []; if (files.length) { event.preventDefault(); void add(files); } });
  root.addEventListener("dragover", event => { if ([...event.dataTransfer?.types ?? []].includes("Files")) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = takes() ? "copy" : "none"; } });
  root.addEventListener("drop", event => { event.preventDefault(); event.stopPropagation(); if (!takes()) return; const files = pictures(event.dataTransfer?.files); if (files.length) void add(files); else say("That is not a picture.", "error"); });
  show("none"); const back = restore();

  return {
    get isOpen() { return root.open; }, get count() { return pages.length; }, get at() { return at; },
    /** Deleted on the Privacy page. */
    forget() { coming = false; letGo(); pages = []; saved = ""; gone = null; at = 0; drawnOf = null; if (root.open) show("none"); },
    /** SCAN-TALK-1: how the pages to come shall look. */
    toLook(next) { look = next; },
    /** PAPER-TALK-1: what was said about the scans. @param wish from pagesNext, or { look } or { do: "edges" }  @returns what she says */
    said(wish) {
      if (!root.open) this.open(); if (wish.do === "add") { const more = pages.length ? ui.more : ui.choose; (host.phone ? pages.length ? ui.another : ui.camera : more).click(); return host.phone ? "Hold the phone over the next page." : "Choose the photo of the next page. If nothing opens, press Add photos."; }
      if (wish.do === "undo" && gone) { ui.undo.click(); return "It is back."; }
      if (!pages.length && busy) return "One moment, the page is still working."; if (!pages.length) return "There is no page yet. Photograph one, or choose a photo of it."; if (wish.look) { look = wish.look; for (const page of pages) if (page.look !== look) void change(page, { look }); return look === "gray" ? "It is black and white now." : look === "clean" ? "The paper is clean now." : "It looks as in the photo now."; }
      if (wish.do === "save") { ui.save.click(); return "I'm saving it as a PDF."; } if (wish.do === "count") return pages.length === 1 ? "One page." : `${pages.length} pages.`; if (wish.do === "over") { ui.over.click(); return pages.length ? "Press Start over once more to remove all pages." : "The page is empty again."; }
      if (wish.do === "undo") return "There is nothing to take back."; if (wish.do === "edges") { ui.edges.click(); return "Pull the corners to the corners of the paper, then press Done."; }
      if (wish.pages && !wish.pages.length || wish.to === -1) return pages.length === 1 ? "There is only one page." : `There are ${pages.length} pages, and that one is not among them.`; if (busy) return "One moment, the page is still working.";
      if (wish.do === "turn") { for (const nr of wish.pages) void change(pages[nr], { turn: (pages[nr].turn + wish.by / 90) % 4 }); at = wish.pages[0]; render(); return "Turned."; }
      if (wish.do === "remove" && wish.pages.length === 1) { at = wish.pages[0]; remove(); return "I took it out. Say “undo that” to bring it back."; }
      if (wish.do === "move" && wish.pages.length === 1) { const [from] = wish.pages, held = pages[from], rest = pages.filter(page => page !== held), to = wish.to > from ? wish.to - 1 : wish.to; rest.splice(to, 0, held); pages = rest; at = to; render(); return "I moved it."; }
      return "I do that one page at a time. Say it for one page.";
    },
    /** @param file a photo to begin with, such as the one in the chat */
    open(file = null) { if (!root.open) root.showModal(); home(); if (file) void add([file]); },
  };
}
