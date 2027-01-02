/**
 * CARDS-1: the page that makes a greeting card. What it says on the left, the
 * card on the right, painted again with every letter; press it and it opens.
 * A card that is being made stays on the device (KEEP-WORK-1), so nobody loses
 * one by closing the page or the app; nothing of it is sent.
 */
import { openPicture, pictureWords } from "./document-source.mjs";
import { DESIGNS, FONTS, PAPERS, PICTURE_SIZE, WIDE, heightOf, openArt, paintArt, paintFront, paintInside, paintPicture, paintSheet } from "./cards-art.mjs";
import { KINDS, frontOf, kindOfDay, tonesOf, wordsFor, pictureOf } from "./cards-words.mjs";
import { pdfLibrary } from "./pdf-library.mjs";
import { paperFor } from "./paper-size.mjs";

export { paperFor };

const PHOTO_SIDE = 2000, PRINT = 1.28; // 2560 points across a sheet of paper is about 300 to the inch.
/** "Card for Mom", without anything a file name may not hold. */
export function fileName(name, translate = text => text) { const plain = String(name ?? "").replace(/[<>:"/\\|?*\p{C}]/gu, " ").replace(/\s+/g, " ").replace(/^[\s.]+|[\s.]+$/g, "").slice(0, 40).trim(); return translate(plain ? `Card for ${plain}` : "Greeting card").replace(/[<>:"/\\|?*]/g, " ").trim(); }

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.work createKeptWork: where the card stays when the app is closed
 * @param host.language of the words, `host.translate` for a file's name, `host.paper` "letter" or "a4"
 */
export function createCardsView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-gc]")].map(node => [node.dataset.gc, node])), tones = [...root.querySelectorAll("[data-gc-tone]")];
  const H = heightOf(host.paper), language = host.language ?? "en";
  const fresh = (wish = {}) => { const kind = wish.kind ?? kindOfDay(); return { kind, tone: "warm", age: 0, polite: false, teacher: false, couple: false, mine: false, name: "", from: "", design: pictureOf(wish) ?? KINDS[kind][2], turn: 0, ...wish, title: frontOf({ kind, age: wish.age }, language), titled: false, own: null, words: "" }; };
  let card = null, photo = null, open = false, ready = false, saying = 0, wanted = 0, painted = {}, busy = false, coming = null;
  const arts = new Map();

  function say(text, tone = "") { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text) saying = setTimeout(() => say(""), 9000); }
  const texts = () => { const all = wordsFor(card, language); return all[card.turn % all.length]; };
  /** The words of the list again, unless the owner has written their own. */
  function choose({ tone = card.tone, turn = 0 } = {}) { const has = tonesOf(card.kind, language); card.tone = has.length && !has.includes(tone) ? has[0] : tone; card.turn = turn; card.words = texts(); }
  function begin(wish) { card = fresh(wish); choose(); if (wish?.says) { if (wish.says.length <= 40) { card.title = wish.says; card.titled = true; } else card.own = card.words = wish.says; } photo?.close?.(); photo = null; }

  /** The picture of the front, or null until it is there; then the card is painted again. */
  function artAt(design) { if (!arts.has(design)) { arts.set(design, null); openArt(document, design).then(art => { arts.set(design, art); if (root.open) later(); }, () => arts.delete(design)); } return arts.get(design); }
  function onto(canvas, paint) { const width = Math.min(1100, Math.max(300, Math.round(ui.card.clientWidth * Math.min(2, view.devicePixelRatio || 1)))); canvas.width = width; canvas.height = Math.round(width * H / WIDE); const c = canvas.getContext("2d"); c.scale(width / WIDE, width / WIDE); paint(c, width); }
  function paint() {
    wanted = 0; if (!root.open || !ready) return;
    const art = artAt(card.design), front = JSON.stringify([card.design, !!art, card.title, card.name, ui.card.clientWidth, !!photo && photo.width]), inside = JSON.stringify([card.design, !!art, card.words, card.from, ui.card.clientWidth]);
    if (painted.front !== front || painted.photo !== photo) onto(ui.front, c => paintFront(c, card.design, H, { title: card.title, name: card.name, photo, art }));
    if (painted.inside !== inside) onto(ui.inside, c => paintInside(c, card.design, H, { ...card, art }));
    painted = { front, inside, photo };
    ui.front.setAttribute("aria-label", [card.title, card.name].filter(Boolean).join(", ") || DESIGNS[card.design].name); ui.inside.setAttribute("aria-label", [card.words, card.from].filter(Boolean).join("\n"));
  }
  /** The card she proposes by herself is nothing to keep: another day brings another one. */
  const worth = () => card && (card.name || card.from || card.titled || card.own !== null || photo) ? { card, photo: photo?.kept ?? coming } : null;
  const later = () => { host.work?.changed(worth); wanted ||= view.requestAnimationFrame(paint); };
  function turn(on) { open = on; ui.card.dataset.open = String(on); ui.turn.setAttribute("aria-pressed", String(on)); ui.turnWords.textContent = on ? "Close the card" : "Open the card"; }
  function render({ fields = true } = {}) {
    if (fields) { ui.kind.value = card.kind; ui.name.value = card.name; ui.title.value = card.title; ui.words.value = card.words; ui.from.value = card.from; }
    const has = tonesOf(card.kind, language), edited = card.own !== null, all = wordsFor(card, language);
    for (const button of tones) { button.hidden = !has.includes(button.dataset.gcTone); button.setAttribute("aria-pressed", String(card.own !== card.words && button.dataset.gcTone === card.tone)); }
    ui.own.hidden = !edited; ui.own.setAttribute("aria-pressed", String(edited && card.words === card.own)); ui.another.hidden = all.length < 2;
    for (const button of ui.designs.children) button.setAttribute("aria-pressed", String(button.dataset.design === card.design));
    ui.photoWords.textContent = photo ? "Another photo" : "Your photo"; ui.noPhoto.hidden = !photo; later();
  }
  function drawList() {
    for (const [id, { name }] of Object.entries(DESIGNS)) {
      const button = document.createElement("button"), canvas = document.createElement("canvas"); button.type = "button"; button.dataset.design = id; button.setAttribute("aria-label", name); button.title = name; canvas.width = 168; canvas.height = Math.round(168 * H / WIDE); button.append(canvas); ui.designs.append(button);
      button.addEventListener("click", () => { card.design = id; turn(false); render(); });
    }
  }
  /** The small pictures, one in each frame, so the page opens at once. */
  async function paintList() {
    const next = [...ui.designs.children].find(button => !button.dataset.painted); if (!next || !root.open) return; next.dataset.painted = "true"; const c = next.firstChild.getContext("2d"), { design } = next.dataset; c.scale(.168, .168);
    paintArt(c, design, H, await openArt(document, design).catch(() => null)); view.requestAnimationFrame(() => void paintList());
  }

  for (const [id, [name]] of Object.entries(KINDS)) { const option = document.createElement("option"); option.value = id; option.textContent = name; ui.kind.append(option); }
  ui.kind.addEventListener("change", () => { const was = card.words === card.own; card.kind = ui.kind.value; card.age = 0; card.design = KINDS[card.kind][2]; if (!card.titled) card.title = frontOf(card, language); if (!was) choose(); turn(false); render(); });
  ui.name.addEventListener("input", () => { card.name = ui.name.value; if (card.words !== card.own) card.words = ui.words.value = texts(); turn(false); render({ fields: false }); });
  ui.title.addEventListener("input", () => { card.title = ui.title.value; card.titled = true; turn(false); render({ fields: false }); });
  ui.words.addEventListener("input", () => { card.own = card.words = ui.words.value; turn(true); render({ fields: false }); });
  ui.from.addEventListener("input", () => { card.from = ui.from.value; turn(true); render({ fields: false }); });
  for (const button of tones) button.addEventListener("click", () => { choose({ tone: button.dataset.gcTone }); turn(true); render(); });
  ui.another.addEventListener("click", () => { choose({ turn: card.words === card.own ? card.turn : card.turn + 1 }); turn(true); render(); });
  ui.own.addEventListener("click", () => { card.words = card.own; turn(true); render(); });
  async function opened(file) {
    const found = await openPicture(file, view), long = Math.max(found.width, found.height); if (long <= PHOTO_SIDE) return found;
    const small = await view.createImageBitmap(found, { resizeWidth: Math.round(found.width * PHOTO_SIDE / long), resizeHeight: Math.round(found.height * PHOTO_SIDE / long), resizeQuality: "high" }); found.close(); return small;
  }
  /** KEEP-WORK-1: the card from before the app was closed. Its words are there at once, its photo a moment later. */
  function restore() {
    const was = host.work?.read(({ photo }) => photo ? [photo] : []), kept = was?.card; if (!KINDS[kept?.kind] || !DESIGNS[kept.design]) return;
    const base = fresh({ kind: kept.kind }), mine = card = { ...base, ...Object.fromEntries(Object.entries(kept).filter(([name, value]) => name in base && (base[name] === null ? typeof value === "string" || value === null : typeof value === typeof base[name]))) };
    coming = was.photo ?? null; if (coming) void host.work.file(was.photo).then(async file => { const found = file && await opened(file); if (!found) return; if (card !== mine || photo) return found.close(); found.kept = was.photo; photo = found; if (root.open) render(); }).catch(() => {}).finally(() => { coming = null; });
  }
  ui.photo.addEventListener("click", () => ui.file.click());
  ui.file.addEventListener("change", async () => {
    const file = ui.file.files?.[0]; ui.file.value = ""; if (!file) return;
    try { const found = await opened(file); found.kept = `p${Date.now().toString(36)}`; void host.work?.photo(found.kept, file); photo?.close?.(); photo = found; say(""); turn(false); render(); }
    catch (error) { say(pictureWords(error), "error"); }
  });
  ui.noPhoto.addEventListener("click", () => { photo?.close?.(); photo = null; turn(false); render(); ui.photo.focus(); });
  for (const node of [ui.card, ui.turn]) node.addEventListener("click", () => turn(!open));
  ui.form.addEventListener("submit", event => { event.preventDefault(); document.activeElement?.blur(); });

  async function bytes(width, height, scale, paint, type) {
    const canvas = document.createElement("canvas"); canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale); const c = canvas.getContext("2d"); c.scale(scale, scale); paint(c);
    const blob = await new Promise(done => canvas.toBlob(done, type, .94)); canvas.width = canvas.height = 0; if (!blob) throw Error("no picture"); return new Uint8Array(await blob.arrayBuffer());
  }
  async function keep(make, done) {
    if (busy) return; busy = true; ui.save.disabled = ui.print.disabled = true;
    try { await ready; await openArt(document, card.design).then(art => arts.set(card.design, art), () => {}); const [name, data] = await make(); if (await host.save(name, data)) say(done); } catch { say("That could not be saved.", "error"); } finally { busy = false; ui.save.disabled = ui.print.disabled = false; }
  }
  const now = () => ({ ...card, photo, art: arts.get(card.design) ?? null });
  ui.save.addEventListener("click", () => keep(async () => [`${fileName(card.name, host.translate)}.png`, await bytes(...PICTURE_SIZE(H), 1, c => paintPicture(c, card.design, H, now()), "image/png")], "Saved as a picture. You can send it now."));
  ui.print.addEventListener("click", () => keep(async () => {
    const picture = await bytes(WIDE * 2, H * 2, PRINT, c => paintSheet(c, card.design, H, now()), "image/jpeg"), { PDFDocument } = await pdfLibrary(), made = await PDFDocument.create(), [width, height] = PAPERS[host.paper];
    made.addPage([width, height]).drawImage(await made.embedJpg(picture), { x: 0, y: 0, width, height }); made.setProducer("Athena"); made.setCreator("Athena");
    return [`${fileName(card.name, host.translate)}.pdf`, await made.save()];
  }, "Saved. Print it on one page, fold the top half back, then fold it like a book."));
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { say(""); host.work?.save(); });
  new view.ResizeObserver(() => { if (root.open) later(); }).observe(ui.card);
  root.style.setProperty("--card-shape", String(WIDE / H)); drawList();

  /**
   * PAGE-NEXT-1: what was said about this card in the chat. @returns her words, or null when there is no card
   */
  /* asked in English only */
  function change(wish) {
    if (!card) return null; let told = ""; if (wish.turn !== undefined) { api.open(); turn(wish.turn); return wish.turn ? "It is open now." : "This is the front."; }
    if (wish.add) { const said = `${ui.words?.value ?? card.words}`.trim(); card.own = card.words = [said, wish.add].filter(Boolean).join("\n\n"); told = `Inside it says now: “${card.words}”`; }
    if (wish.words !== undefined) { card.own = card.words = wish.words; told = `Inside it says now: “${wish.words}”`; }
    else if (wish.title !== undefined) { card.title = wish.title; card.titled = true; told = `The front says now: “${wish.title}”`; }
    else if (wish.name !== undefined) { card.name = wish.name; if (wish.mine) card.mine = true; if (card.words !== card.own) card.words = texts(); told = `It is for ${wish.name} now.`; }
    else if (wish.age) { if (card.kind !== "birthday") return null; card.age = wish.age; if (!card.titled) card.title = frontOf(card, language); if (card.words !== card.own) card.words = texts(); told = `The front says now: “${card.title}”`; }
    else if (wish.from !== undefined) { card.from = wish.from; told = `It is signed: ${wish.from}.`; }
    else if (wish.tone) { const has = tonesOf(card.kind, language); if (!has.includes(wish.tone)) return "I have no other words of that kind for this card. You can write your own inside."; choose({ tone: wish.tone }); told = `It says now: “${card.words}”`; }
    else if (wish.more) { if (wordsFor(card, language).length < 2) return "I have no other words for this card. You can write your own inside."; choose({ turn: card.words === card.own ? card.turn : card.turn + 1 }); told = `It says now: “${card.words}”`; }
    else if (wish.design) { const all = Object.keys(DESIGNS); card.design = wish.design === "next" ? all[(all.indexOf(card.design) + 1) % all.length] : wish.design; told = `The front shows this now: ${DESIGNS[card.design].name}.`; }
    else if (wish.photo === true) { api.open(); ui.file.click(); return "Choose the photo. If nothing opens, press “Your photo” on the page."; }
    else if (wish.photo === false) { if (!photo) return "There is no photo on it."; ui.noPhoto.click(); return "The photo is off the card."; }
    else if (wish.save || wish.print) { api.open(); (wish.save ? ui.save : ui.print).click(); return wish.save ? "Saving it as a picture." : "I'm making a page of it to print. Fold it twice, and it is a card."; }
    api.open(); if (wish.add || wish.words !== undefined || wish.from !== undefined || wish.tone || wish.more) turn(true); return told;
  }
  /* for every language */
  const api = {
    change, get isOpen() { return root.open; },
    /** MAKE-REAL-1: what stands on it, for what is said about it. */
    get stands() { return card ? { kind: card.kind, title: card.title, name: card.name, from: card.from, words: card.words, design: card.design, tone: card.tone, photo: !!photo } : null; },
    /** Deleted on the Privacy page. */
    forget() { host.work?.forget(); photo?.close?.(); photo = null; card = null; if (root.open) api.open(); },
    /** UNDO-1: the card as it is, and as it was. */
    get now() { return card ? JSON.stringify(card) : ""; },
    /** START-OVER-1: an empty card of the same kind. @returns what puts the old one back, or null when there is none */
    again() {
      if (!card) return null; const was = api.now, picture = photo; photo = null; begin({ kind: card.kind }); api.open();
      return () => { photo?.close?.(); photo = picture; return api.back(was); };
    },
    back(was) { const next = JSON.parse(was), inside = ["words", "from"].some(part => next[part] !== card?.[part]); card = next; api.open(); if (inside) turn(true); return "Your card is as it was before."; },
    /** @param wish what parseCardRequest found: a new card. With nothing, the card that was begun goes on. */
    open(wish = {}) {
      if (!card || wish.kind) begin(wish);
      say(""); turn(false); render(); if (!root.open) root.showModal(); root.scrollTop = 0;
      const start = () => { ready = true; painted = {}; paint(); view.requestAnimationFrame(paintList); };
      // The card waits for its letters, but not for ever.
      if (ready) start(); else Promise.race([Promise.all(FONTS.map(font => document.fonts.load(font))), new Promise(done => setTimeout(done, 2500))]).then(start, start);
    },
  };
  restore();
  return api;
}
