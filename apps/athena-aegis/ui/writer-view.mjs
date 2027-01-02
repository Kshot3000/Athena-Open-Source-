/**
 * WRITER-1: the page for Word files. The engine (ui/vendor/docxedit) reads the
 * file, draws its pages, takes what is typed and writes the file again; what was
 * not touched stays in it as it was. Everything around the pages is here: opening,
 * the buttons, her suggestions for chosen words, saving, printing and keeping.
 */
import { openPicture, pictureWords } from "./document-source.mjs";
import { KEEP_BYTES, MOST_BYTES, MOST_SWAPS, MOST_WORDS, bareName, changePrompt, checkChange, chosenWords, countWords, firstZoom, isLocked, isZip, nextZoom, pictureSize, starter, stylesOf, writerKind } from "./writer-logic.mjs";
import { writerNext } from "./writer-talk.mjs";
import { phonePage } from "./writer-phone.mjs";
import { followCaret } from "./writer-follow.mjs";
import { atTheEdge, changeFor, findWish, findWords, foundSaid, lineAround, placeAfter, putAs, rangesOf, waysToSay, wordAround } from "./writer-find.mjs";

export const WRITER_KEY = "athena.writer.v1";
const INKS = [["000000", "Black"], ["1F4E9E", "Blue"], ["C00000", "Red"], ["2E7D32", "Green"], ["B45F06", "Brown"], ["6A3FA0", "Purple"], ["6B7280", "Gray"]];
const tobase = bytes => { let text = ""; for (let at = 0; at < bytes.length; at += 32768) text += String.fromCharCode(...bytes.subarray(at, at + 32768)); return btoa(text); }, frombase = text => Uint8Array.from(atob(text), sign => sign.charCodeAt(0));
const plainly = text => Object.assign(new Error(text), { plain: text });
let engine = null; const loadEngine = document => engine ??= (document.querySelector("link[data-docxedit]") || document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("./vendor/docxedit/docxedit.css", import.meta.url).href })), import("./vendor/docxedit/docxedit.js").catch(error => { engine = null; throw error; }));

/**
 * @param host.storage of the person  @param host.save(name, bytes) resolves to the file's name or null
 * @param host.ask(prompt, said) her editor's answer, or null when she is busy; `host.stop()` ends it
 * @param host.openPage(address) asks before a link is opened, null where that is closed  @param host.print(pages, size) or null
 */
export function createWriterView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-wr]")].map(node => [node.dataset.wr, node])), make = (tag, name, text) => { const node = document.createElement(tag); if (name) node.className = name; if (text) node.textContent = text; return node; };
  let spoken = null, editor = null, paper = null, name = "", opened = false, changed = false, tooBig = false, before = null, waiting = 0, keeping = 0, frame = 0, saying = 0, saving = false, chosenZoom = false, panel = "", asking = 0, goal = null, styled = "", link = "", counted = 0, reading = true, phone = null, letters = 1;
  let hits = [], hit = -1, sought = "", spot = {}, marked = false, looking = 0, wanted = false;
  const seen = () => editor?.snapshot(), on = command => { try { return !!editor?.isActive(command); } catch { return false; } };

  function say(text = "", tone = "", { stays = false, open = "" } = {}) { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; link = open; ui.follow.hidden = !open; if (text && !stays) saying = setTimeout(() => say(""), open ? 15000 : 9000); }

  /* The pages. */
  const small = () => ui.stage.clientWidth < 700, textScale = () => (Number.parseFloat(view.getComputedStyle(ui.stage).getPropertyValue("--a-u")) || 16) / 16;
  /** On a phone the words are as large as anywhere and wrap at its edge (writer-phone.mjs). Off for the page as it is on paper. */
  function wrap(width, beside = 0) {
    const same = width ? phone && Math.abs(phone.width - width) < 1 && phone.beside >= beside : !phone; if (same) return false;
    phone = width ? phonePage(width, beside) : null; if (phone) view.athenaPhonePage = phone; else delete view.athenaPhonePage;
    // The engine has no order to lay out again. Choosing which marked changes are shown is one, and every one stays shown.
    if (editor) { editor.setTrackedChangesFilter(() => true); editor.setTrackedChangesFilter(null); } return true;
  }
  /** A table whose words need more gets paper beside the text, to be pushed aside with a finger. */
  const widen = () => { if (phone && phone.wide > phone.beside) wrap(phone.width, phone.wide); };
  function fit() {
    if (!editor || !ui.stage.clientWidth) return; root.dataset.words = small() && reading ? "large" : "page";
    if (small() && reading) { const zoom = letters * textScale(); wrap(ui.stage.clientWidth * .75 / zoom, phone?.beside); widen(); if (Math.abs(zoom - editor.getZoom()) > .004) editor.setZoom(zoom); return; }
    wrap(null); if (chosenZoom) return; const setup = editor.getPageSetup(); if (!setup) return;
    const page = setup.pageWidthTwips / 15, left = setup.marginsTwips.left / 15, content = page - left - setup.marginsTwips.right / 15, narrow = small(), zoom = firstZoom({ room: ui.stage.clientWidth, page, content, narrow, scale: textScale() });
    if (Math.abs(zoom - editor.getZoom()) > .004) editor.setZoom(zoom); if (narrow) view.requestAnimationFrame(() => { ui.stage.scrollLeft = Math.max(0, left * zoom - 12); });
  }
  /** The real page is shown whole across on a phone, and comes closer once somebody writes. */
  function closer() {
    if (!editor || phone || chosenZoom || !small() || editor.getZoom() >= .8) return; chosenZoom = true; editor.setZoom(.85); let tries = 0;
    const bring = () => { const caret = editor?.getCaretRect(), box = ui.stage.getBoundingClientRect(); if (!caret) { if (tries++ < 10) view.requestAnimationFrame(bring); return; } const x = caret.left ?? caret.x, y = caret.top ?? caret.y; ui.stage.scrollBy(x - box.left - Math.min(box.width * .4, x - paper.getBoundingClientRect().left - (editor.getPageSetup()?.marginsTwips.left ?? 1440) / 15 * .85 + 12), y - box.top - box.height * .35); }; view.requestAnimationFrame(bring);
  }
  function around() {
    frame = 0; if (!editor || !opened) return; widen(); const now = seen(), formatting = editor.getSelectionFormatting() ?? {};
    ui.undo.disabled = !now.canUndo; ui.redo.disabled = !now.canRedo;
    for (const mark of ["bold", "italic", "underline"]) ui[mark].setAttribute("aria-pressed", String(formatting[mark] ?? on({ type: "toggleMark", mark })));
    for (const align of ["left", "center", "right"]) ui[align].setAttribute("aria-pressed", String((formatting.alignment ?? "left") === align)); ui.bullet.setAttribute("aria-pressed", String(on({ type: "toggleList", kind: "bullet" }))); ui.numbers.setAttribute("aria-pressed", String(on({ type: "toggleList", kind: "ordered" })));
    const list = stylesOf(editor.getDocumentStyles()), key = JSON.stringify(list); if (key !== styled) { styled = key; ui.style.replaceChildren(...list.map(({ id, label, own }) => { const one = make("option", "", own ? label : host.translate(label)); one.value = id; if (own) one.translate = false; return one; })); }
    const at = formatting.styleId ?? list[0]?.id ?? ""; if (at && ![...ui.style.options].some(({ value }) => value === at)) { const own = editor.getDocumentStyles().find(({ styleId }) => styleId === at); const one = make("option", "", own?.name ?? at); one.value = at; one.translate = false; ui.style.append(one); styled = ""; } if (document.activeElement !== ui.style) ui.style.value = at;
    ui.size.textContent = formatting.fontSizeHalfPoints ? String(formatting.fontSizeHalfPoints / 2) : "–";
    const picture = editor.getSelectedImage(), table = !picture && editor.getSelectedTable(); ui.inTable.hidden = !table; ui.inPicture.hidden = !picture;
    for (const [node, name] of [[ui.colors, "inks"], [ui.more, "parts"], [ui.ask, "asking"], [ui.seek, "finds"]]) { node.setAttribute("aria-expanded", String(panel === name)); ui[name].hidden = panel !== name; } if (marked && panel !== "finds") unmark();
    ui.title.textContent = name; ui.zoom.textContent = `${Math.round(now.zoom * 100)}%`; const pages = editor.getTotalPages(), page = Math.min(pages, editor.getCurrentPage("viewport") || 1); ui.pages.textContent = host.translate(`Page ${page} of ${pages}`); ui.pages.hidden = !!phone; ui.count.hidden = small() && !phone; ui.asPage.hidden = !small(); ui.asPage.textContent = phone ? "Show the page" : "Large words";
    clearTimeout(counted); counted = setTimeout(() => { if (editor) ui.count.textContent = `${countWords(editor.getParagraphs().map(({ acceptedText }) => acceptedText)).toLocaleString(host.locale)} ${host.translate("words")}`; }, 250);
  }
  /** The end of what is chosen, where there is no cursor. */
  function caretAt() { const caret = editor?.getCaretRect(); if (caret) return caret; const chosen = view.getSelection(); if (!chosen?.focusNode || !paper?.contains(chosen.focusNode)) return null; const end = document.createRange(); end.setStart(chosen.focusNode, chosen.focusOffset); end.collapse(true); const one = end.getBoundingClientRect(); return one.height ? one : null; }
  const follow = followCaret(ui.stage, caretAt, { view });
  const later = () => { frame ||= view.requestAnimationFrame(around); };
  /** One order to the engine. A press leaves the caret where it is. */
  function act(command) {
    if (!editor) return false; let done; try { done = editor.exec(command); } catch (error) { console.warn("writer:", error); done = { ok: false }; }
    if (!done?.ok) say(seen()?.documentProtection || /lock|protect/i.test(done?.code ?? "") ? "This part of the document is locked by the one who made it." : "That does not work at this place."); editor.focus(); later(); if (/^(un|re)do$/.test(command.type)) follow.bring(); return !!done?.ok;
  }
  const show = () => { ui.start.hidden = opened; ui.work.hidden = !opened; root.dataset.page = opened ? "work" : "start"; ui.goon.hidden = !editor || opened; ui.back.hidden = !before; if (editor) ui.goon.textContent = `${host.translate("Go on with")} ${name}`; if (before) ui.back.textContent = `${host.translate("Bring back")} ${before.name}`; if (opened) { fit(); later(); } };

  /* Kept on this device, so that closing Athena loses nothing. */
  const touched = () => { changed = true; clearTimeout(keeping); keeping = setTimeout(keep, 1200); later(); if (panel === "finds") { clearTimeout(looking); looking = setTimeout(() => look({ from: hits[hit], go: false }), 250); } };
  async function keep() {
    clearTimeout(keeping); keeping = 0; if (!editor || !changed || tooBig) return; const mine = editor, title = name; let bytes; changed = false; try { bytes = new Uint8Array(await mine.save()); } catch (error) { console.warn("writer:", error); return; } if (editor !== mine) return;
    let done = bytes.length <= KEEP_BYTES; if (done) try { host.storage.setItem(WRITER_KEY, JSON.stringify({ name: title, data: tobase(bytes) })); } catch { done = false; }
    if (!done) { tooBig = true; try { host.storage.removeItem(WRITER_KEY); } catch { /* nothing there */ } if (root.open && opened) say("This document is too large to keep here. Save it before you close Athena.", "", { stays: true }); }
  }
  async function bringBack() {
    if (editor) return; let kept = null; try { kept = JSON.parse(host.storage.getItem(WRITER_KEY) ?? "null"); } catch { /* unreadable */ } if (typeof kept?.data !== "string") return;
    const mine = ++waiting; try { const made = await build(frombase(kept.data)); if (mine !== waiting || editor) { made.editor.destroy(); made.sheet.remove(); return; } take(made, String(kept.name ?? "").slice(0, 80) || host.translate("Document"), true); } catch (error) { console.warn("writer:", error); }
  }

  /* Opening. */
  async function build(bytes) {
    const { createDocxEditor } = await loadEngine(document), sheet = make("div", "wr-sheet docx-editor"); sheet.hidden = false; ui.stage.append(sheet); let made = null;
    try {
      // The app has no typefaces of Microsoft to give. The engine measures with what this device has.
      made = createDocxEditor({ container: sheet, document: bytes, fonts: [], mode: "edit", zoom: 1, locale: host.locale });
      for (let go = 0; go < 400 && (made.snapshot().isLoading || made.snapshot().isOpening); go++) await new Promise(done => setTimeout(done, 25));
      const now = made.snapshot(); if (now.openFailure || now.parseError || now.isLoading) throw now.openFailure?.reason === "too-large" ? plainly("There is too much in this file for this page.") : new Error(now.parseError ?? now.openFailure?.code ?? "not opened"); return { editor: made, sheet };
    } catch (error) { made?.destroy(); sheet.remove(); throw error; }
  }
  function take(made, title, quiet = false) {
    stopAsking(); editor?.destroy(); paper?.remove(); ({ editor, sheet: paper } = made); name = title; phone = null; delete view.athenaPhonePage; changed = false; tooBig = false; panel = ""; styled = ""; hits = []; hit = -1; marked = false; chosenZoom = false; opened = !quiet; ui.stage.scrollTo(0, 0); ui.count.textContent = "";
    editor.on("change", () => { touched(); follow.moved(); }); editor.on("selectionChange", () => { later(); follow.moved(); }); editor.on("error", error => console.warn("writer:", error)); editor.setHyperlinkChrome({ onPopover: ({ link: one }) => { if (one.kind === "external" && one.href && host.openPage) say(one.href.replace(/^mailto:/, "").slice(0, 120), "", { open: one.href }); } });
  }
  async function begin(how) {
    const mine = ++waiting, alive = () => mine === waiting; root.dataset.busy = "true"; say("Opening…", "", { stays: true });
    try {
      const { bytes, title, said = "", stays = false, caret = false } = await how(alive); if (mine !== waiting) return false; const made = await build(bytes); if (mine !== waiting) { made.editor.destroy(); made.sheet.remove(); return false; }
      if (editor) before = await editor.save().then(old => ({ name, bytes: new Uint8Array(old) }), () => before); take(made, title); show(); say(said, "", { stays }); touched(); if (wanted) openFind(); else if (caret) editor.focus(); else ui.title.focus({ preventScroll: true }); return true;
    } catch (error) { if (mine === waiting) { console.warn("writer:", error); show(); say(error?.plain ?? "This file could not be opened. It may be damaged.", "error", { stays: true }); } return false; }
    finally { if (mine === waiting) delete root.dataset.busy; }
  }
  const openFile = file => begin(async alive => {
    const kind = writerKind(file.name); if (!kind) throw plainly("That is not a Word file. I open files that end in .docx, and PDFs."); if (kind === "old") throw plainly("I open Word files that end in .docx. Save this one as .docx first, then open it here."); if (file.size > MOST_BYTES) throw plainly("This file is over 25 MB, which is too much for this page.");
    if (kind === "pdf") {
      const { pdfToWord, wordSaid } = await import("./pdf-word.mjs"), title = bareName(file.name) || host.translate("Document"), told = ({ page, total, scan }) => { if (alive()) say(host.translate(`${scan ? "Reading the picture on" : "Reading"} page ${page} of ${total}…`), "", { stays: true }); };
      const made = await pdfToWord(new Uint8Array(await file.arrayBuffer()), { title, scans: host.scans, told, alive }); return { bytes: made.bytes, title, said: wordSaid(made), stays: true };
    }
    const bytes = new Uint8Array(await file.arrayBuffer()); if (isLocked(bytes)) throw plainly("This file is locked with a password, or from an old Word. Open it there, save it as .docx without a password, then open it here."); if (!isZip(bytes)) throw new Error("no zip"); return { bytes, title: bareName(file.name) || host.translate("Document") };
  });
  const openReady = kind => begin(async () => ({ bytes: await starter(kind, { paper: host.paper, words: host.translate, date: new Date().toLocaleDateString(host.locale, { year: "numeric", month: "long", day: "numeric" }) }), title: host.translate(kind === "letter" ? "A letter" : "Document"), caret: kind !== "letter" }));

  /* Her wording for chosen words: shown first, and only put in when the owner takes it. */
  function stopAsking() { if (asking) { asking = 0; host.stop?.(); } goal = null; ui.offer.hidden = true; ui.ways.hidden = false; ui.halt.hidden = true; }
  function aim() { const range = editor.getSelectionRange(), id = range?.head.blockId; return id ? { range, words: chosenWords(range, editor.getParagraphText(id)) } : null; }
  function quote() {
    if (panel !== "asking" || asking || goal || !editor) return; const got = aim(), words = got?.words;
    ui.quoted.textContent = !got ? "Click into the words you want changed." : !words ? "Choose words in one paragraph at a time." : !words.text ? "There are no words here yet. Click into a paragraph." : words.text.length > 140 ? `“${words.text.slice(0, 137)}…”` : `“${words.text}”`; ui.quoted.translate = !words?.text;
    for (const node of ui.ways.querySelectorAll("button")) node.disabled = !words?.text;
  }
  async function change(way) {
    const words = aim()?.words; if (!words?.text || asking) return; if (words.text.includes("\ufffc")) return say("There is a picture or a note among these words. Choose the words beside it."); if (words.text.length > MOST_WORDS) return say("That is a long part. Choose a smaller one.");
    const mine = asking = Date.now(), from = editor; ui.ways.hidden = true; ui.halt.hidden = false; ui.quoted.textContent = "She is writing…"; ui.quoted.translate = true; let got = null, failed = "";
    try { got = await host.ask(changePrompt(words.text, way), words.text); if (got === null) failed = "She is busy, or still waking up. Try again in a moment."; } catch { failed = "She could not finish this. Your own words are as they were."; }
    if (asking !== mine || editor !== from) return; asking = 0; ui.halt.hidden = true; const text = failed ? null : checkChange(got, words.text);
    if (!text) { ui.ways.hidden = false; quote(); return say(failed || "She would leave these words as they are."); }
    goal = { ...words, now: text }; ui.quoted.textContent = "Read it first: is every word true?"; ui.fresh.textContent = text; ui.offer.hidden = false; ui.use.focus({ preventScroll: true });
  }
  function useIt() {
    if (!goal || !editor) return; const { blockId, start, length, text, now } = goal, done = editor.exec({ type: "replaceAcceptedText", match: { blockId, start, length, expectedText: text }, text: now }); stopAsking();
    if (!done.ok) say("The words have changed in the meantime. Choose them again."); else say("Changed. Undo brings your own words back."); quote(); later();
  }

  /* WRITER-FIND-1: finding words, and putting others in their place. Found words are marked on the pages, the mark is never in the file. */
  const unmark = () => { marked = false; try { editor?.clearHighlights("search"); } catch { /* the document is gone */ } };
  function mark() {
    // A letter stands in a long document fifty thousand times. Marked are the places around the one in sight.
    const first = Math.max(0, hit - 200), all = hits.slice(first, first + 400).map(rangesOf), before = all.slice(0, Math.max(0, hit - first)).reduce((sum, one) => sum + one.length, 0); editor.setHighlights("search", all.flat(), { activeIndex: hit < 0 ? -1 : before, color: "rgba(255,214,64,.45)", activeColor: "rgba(255,140,0,.6)" }); marked = true;
    ui.found.textContent = !sought ? "" : hits.length ? `${(hit + 1).toLocaleString(host.locale)} / ${hits.length.toLocaleString(host.locale)}` : host.translate("Not in it"); for (const part of ["seekup", "seekdown"]) ui[part].disabled = hits.length < 2; for (const part of ["swapOne", "swapAll"]) ui[part].disabled = !hits.length;
  }
  /** The mark that stands for the place found, the nearest one where a line at the top is on every page. */
  const shownMark = () => { const box = ui.stage.getBoundingClientRect(), far = node => { const own = node.getBoundingClientRect(); return Math.max(box.top - own.top, own.bottom - box.bottom, 0); }; return [...paper.querySelectorAll("[data-highlight-set=search] .docx-text-highlight--active")].sort((a, b) => far(a) - far(b))[0]; };
  function bring() {
    const mine = editor, nr = hit; let tries = 0; const go = () => { if (editor !== mine || hit !== nr || hit < 0) return; const node = shownMark(); if (!node) { if (tries++ < 20) view.requestAnimationFrame(go); return; }
      const own = node.getBoundingClientRect(), box = ui.stage.getBoundingClientRect(), edge = Math.min(40, box.height * .15); if (own.top < box.top + edge || own.bottom > box.bottom - edge) ui.stage.scrollBy(0, own.top - box.top - box.height * .35); if (own.left < box.left + 8 || own.right > box.right - 8) ui.stage.scrollBy(own.left - box.left - box.width * .3, 0); }; go();
  }
  /** @param from where to begin: a place, or the top  @param go whether the page moves there */
  function look({ from = spot, go = true } = {}) { clearTimeout(looking); if (!editor) return; sought = ui.seekbox.value.trim(); hits = findWords(editor.getParagraphs(), sought, { whole: ui.whole.getAttribute("aria-pressed") === "true" }).hits; hit = placeAfter(hits, from ?? {}); mark(); if (go) bring(); }
  function step(way) { if (ui.seekbox.value.trim() !== sought) return look(); if (!hits.length) return; hit = (hit + way + hits.length) % hits.length; spot = hits[hit]; mark(); bring(); }
  function openFind(part = "seekbox") {
    if (!editor) return; wanted = false; stopAsking(); const got = aim(), list = editor.getParagraphs(), block = got ? list.findIndex(({ blockId }) => blockId === got.range.head.blockId) : 0; spot = { block: Math.max(0, block), start: got ? Math.min(got.range.anchor.offset, got.range.head.offset) : 0 };
    if (got?.words && !got.words.whole && got.words.text && got.words.text.length <= 80 && !got.words.text.includes("\ufffc")) ui.seekbox.value = got.words.text; panel = "finds"; around(); look(); ui[part].focus({ preventScroll: true }); ui[part].select();
  }
  /** The caret goes to the place found, so that writing goes on there. A finger has not asked for the keyboard. */
  function closeFind() {
    const place = hits[hit]; panel = ""; clearTimeout(looking); around(); if (place) { const [first] = rangesOf(place), last = rangesOf(place).at(-1), { blockId } = first ?? {}; if (first) editor.exec({ type: "setSelection", range: { anchor: { blockId, offset: first.start }, head: { blockId, offset: last.start + last.length } } }); } if (view.matchMedia("(pointer:coarse)").matches) document.activeElement?.blur?.(); else editor.focus(); later();
  }
  /** One undo takes all of it back. Each spelling goes in one step where the engine finds the same places, and place by place where not. @returns {number} how many were changed */
  function swap(places, put) {
    const list = places.map(place => ({ place, text: putAs(place.text, put, sought) })).filter(({ place, text }) => text !== place.text), group = editor.beginHistoryGroup(), options = { historyGroup: group }, kinds = new Map(); let done = 0; for (const one of list) kinds.set(one.place.text, [...kinds.get(one.place.text) ?? [], one]);
    const run = command => { try { return editor.exec(command, options); } catch (error) { console.warn("writer:", error); return { ok: false }; } }, apart = ![...kinds.values()].some(([{ text }]) => [...kinds.keys()].some(was => text.includes(was)));
    // Asked before anything moves. Place by place goes from the end to the beginning, so that no place shifts.
    const whole = new Map([...kinds].flatMap(([was, same]) => { const how = put && apart && same.length > 20 && [{ matchCase: true }, { matchCase: true, wholeWord: true }].find(how => editor.findMatches(was, how).length === same.length); return how ? [[was, { type: "replaceAllMatches", query: was, text: same[0].text, ...how }]] : []; }));
    for (const { place, text } of list.toReversed()) { if (whole.has(place.text)) continue; const now = editor.getParagraphText(place.paragraph.blockId); if (now && run({ type: "replaceAcceptedText", match: changeFor({ ...place, paragraph: now }, text), text }).ok) done++; }
    for (const command of whole.values()) { const all = run(command); if (all.ok) done += all.replacements?.replaced ?? 0;
    } group.end?.(); return done;
  }
  function swapOne() {
    if (ui.seekbox.value.trim() !== sought) return look(); const place = hits[hit]; if (!place) return; const put = ui.swap.value, text = putAs(place.text, put, sought); if (text !== place.text && !swap([place], put)) { say("This part cannot be changed."); return step(1); }
    const more = hits.length > 1; say(""); look({ from: { block: place.block, start: place.start + text.length } }); spot = hits[hit] ?? spot; if (!more && !hits.length) say("Changed. Undo brings the old words back.");
  }
  /** Whole words first. What stands inside a longer one ("Ann" in "Annual") needs a second press. */
  function swapAll() {
    if (ui.seekbox.value.trim() !== sought) return look(); if (!hits.length) return; const put = ui.swap.value, own = hits.filter(({ inside }) => !inside), list = own.length ? own : hits, kept = hits.length - list.length, sample = kept ? wordAround(hits.find(({ inside }) => inside)) : ""; if (list.length > MOST_SWAPS) return say("That is in too many places to change at once. Type more of it."); const done = swap(list, put);
    look({ from: {}, go: false }); if (!done) return say(list.some(({ text }) => putAs(text, put, sought) !== text) ? "This part cannot be changed." : "That is written there already."); const again = kept && !findWords([{ acceptedText: put }], sought).hits.length;
    say([done === 1 ? "Changed in one place." : `Changed in ${done} places.`, kept ? `Words like “${sample}” stayed as they are.` : "Undo brings the old words back.", again ? "Press Replace all again to change those too." : ""].filter(Boolean).map(each => host.translate(each)).join(" "), "", { stays: !!kept });
  }

  /* A picture, saving and the paper. */
  async function addPicture(file) {
    if (!editor || !file) return; try {
      let mime = file.type, data = new Uint8Array(await file.arrayBuffer()); const bitmap = await openPicture(file, view), setup = editor.getPageSetup(), room = setup ? (setup.pageWidthTwips - setup.marginsTwips.left - setup.marginsTwips.right) / 20 : 450; let { width, height } = bitmap;
      // Large photos, and kinds Word does not know, are drawn once more: a page needs no more than 2000 pixels.
      if (Math.max(width, height) > 2000 || !["image/png", "image/jpeg"].includes(mime)) { const by = Math.min(1, 2000 / Math.max(width, height)), canvas = make("canvas"); canvas.width = Math.round(width * by); canvas.height = Math.round(height * by); canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height); mime = mime === "image/jpeg" ? mime : "image/png"; const blob = await new Promise(done => canvas.toBlob(done, mime, .9)); data = new Uint8Array(await blob.arrayBuffer()); ({ width, height } = canvas); } bitmap.close?.();
      const done = await editor.executeImageCommand({ type: "insertImage", data, mime, ...pictureSize(width, height, room) }); if (!done.ok) throw new Error(done.reason); say(""); editor.focus(); later();
    } catch (error) { console.warn("writer:", error); say(error?.plain ? pictureWords(error) : "This picture could not be put in. PNG and JPEG work best.", "error"); }
  }
  function resize(by) { const picture = editor?.getSelectedImage(); if (!picture) return; act({ type: "setImageProperties", widthEmu: Math.round(picture.widthEmu * by), heightEmu: Math.round(picture.heightEmu * by) }); }
  async function save() {
    if (!editor || saving) return; saving = true; ui.save.disabled = true; const mine = editor;
    try { const bytes = new Uint8Array(await mine.save()), got = await host.save(`${name.replace(/[<>:"/\\|?*\p{C}]/gu, " ").trim() || "Document"}.docx`, bytes); if (got) { say("Saved as a Word file."); if (editor === mine && typeof got === "string") { name = bareName(got) || name; later(); touched(); } } }
    catch (error) { console.warn("writer:", error); say("That could not be saved.", "error"); } finally { saving = false; ui.save.disabled = false; }
  }
  /** Every page as it is drawn. Only those near the screen are, so the paper walks past all of them. */
  async function print() {
    if (!editor || !host.print || root.dataset.busy) return; const setup = editor.getPageSetup(), was = editor.getZoom(), { scrollLeft, scrollTop } = ui.stage, pages = [], large = phone, rest = () => new Promise(done => view.requestAnimationFrame(() => view.requestAnimationFrame(done)));
    root.dataset.busy = "true"; say("Getting the pages ready…", "", { stays: true });
    let total = 0; try { wrap(null); editor.setZoom(1); await rest(); total = editor.getTotalPages(); for (let at = 0; at < total; at++) { let node = null; for (let go = 0; go < 20; go++) { node = paper.querySelector(`.docx-page[data-page-index="${at}"]`); if (node?.dataset.materialized === "true") break; node = null; editor.scrollToPage(at + 1); await rest(); } if (node) pages.push(node.cloneNode(true)); } }
    finally { if (large) wrap(large.width, large.beside); editor.setZoom(was); await rest(); ui.stage.scrollTo(scrollLeft, scrollTop); delete root.dataset.busy; say(""); }
    if (pages.length === total) host.print(pages, { title: name, width: setup.pageWidthTwips / 1440, height: setup.pageHeightTwips / 1440 }); else say("The pages could not be made ready. Save it as a Word file and print that.", "error");
  }

  /* What is pressed. */
  const press = (part, does) => { ui[part].addEventListener("pointerdown", event => { if (event.pointerType === "mouse") event.preventDefault(); }); ui[part].addEventListener("click", does); };
  const orders = { undo: { type: "undo" }, redo: { type: "redo" }, bold: { type: "toggleMark", mark: "bold" }, italic: { type: "toggleMark", mark: "italic" }, underline: { type: "toggleMark", mark: "underline" }, strike: { type: "toggleMark", mark: "strike" }, larger: { type: "increaseFontSize" }, smaller: { type: "decreaseFontSize" }, bullet: { type: "toggleList", kind: "bullet" }, numbers: { type: "toggleList", kind: "ordered" },
    left: { type: "setAlignment", align: "left" }, center: { type: "setAlignment", align: "center" }, right: { type: "setAlignment", align: "right" }, table: { type: "insertTable", rows: 3, cols: 3 }, breakpage: { type: "insertBreak", kind: "page" }, plain: { type: "clearFormatting" },
    rowAbove: { type: "insertRow", where: "above" }, rowBelow: { type: "insertRow", where: "below" }, columnLeft: { type: "insertColumn", where: "left" }, columnRight: { type: "insertColumn", where: "right" }, dropRow: { type: "deleteRow" }, dropColumn: { type: "deleteColumn" }, dropTable: { type: "deleteTable" }, dropPicture: { type: "deleteImage" } };
  for (const [part, command] of Object.entries(orders)) press(part, () => act(command));
  for (const [part, name] of [["colors", "inks"], ["more", "parts"], ["ask", "asking"]]) press(part, () => { panel = panel === name ? "" : name; if (name !== "asking" || !panel) stopAsking(); around(); quote(); });
  press("seek", () => panel === "finds" ? closeFind() : openFind()); press("seekup", () => step(-1)); press("seekdown", () => step(1)); press("seekend", closeFind); press("swapOne", swapOne); press("swapAll", swapAll); press("whole", () => { ui.whole.setAttribute("aria-pressed", String(ui.whole.getAttribute("aria-pressed") !== "true")); look(); });
  ui.seekbox.addEventListener("input", () => { clearTimeout(looking); looking = setTimeout(look, 140); }); ui.seekbox.addEventListener("keydown", event => { if (event.key !== "Enter" || event.isComposing) return; event.preventDefault(); step(event.shiftKey ? -1 : 1); }); ui.swap.addEventListener("keydown", event => { if (event.key !== "Enter" || event.isComposing) return; event.preventDefault(); swapOne(); });
  for (const [value, label] of INKS) { const node = make("button"); node.type = "button"; node.dataset.ink = value; node.setAttribute("aria-label", label); node.title = label; node.style.setProperty("--ink", `#${value}`); node.addEventListener("pointerdown", event => { if (event.pointerType === "mouse") event.preventDefault(); }); node.addEventListener("click", () => act({ type: "setMarkAttr", mark: "color", attr: "val", value })); ui.inks.append(node); }
  ui.style.addEventListener("change", () => act({ type: "setParagraphStyle", styleId: ui.style.value }));
  press("bigger", () => resize(1.2)); press("tinier", () => resize(1 / 1.2));
  for (const [part, way] of [["nearer", 1], ["farther", -1]]) press(part, () => { if (!editor) return; if (phone) { letters = Math.min(2, Math.max(.75, nextZoom(letters, way))); fit(); later(); return; } chosenZoom = true; editor.setZoom(nextZoom(editor.getZoom(), way)); later(); });
  press("asPage", () => { const at = ui.stage.scrollTop / (ui.stage.scrollHeight || 1); reading = !reading; chosenZoom = false; fit(); around(); view.requestAnimationFrame(() => { ui.stage.scrollTop = at * ui.stage.scrollHeight; }); });
  ui.ways.addEventListener("click", event => { const way = event.target.closest("[data-way]")?.dataset.way; if (way) void change(way); });
  ui.wishes.addEventListener("submit", event => { event.preventDefault(); const wish = ui.wish.value.trim(); if (wish) void change(wish); else ui.wish.focus(); });
  ui.halt.addEventListener("click", () => { stopAsking(); quote(); }); ui.use.addEventListener("click", useIt); ui.mine.addEventListener("click", () => { stopAsking(); quote(); });
  ui.choose.addEventListener("click", () => ui.file.click()); ui.file.addEventListener("change", () => { const [file] = ui.file.files; ui.file.value = ""; if (file) void openFile(file); });
  ui.picture.addEventListener("click", () => ui.pictureFile.click()); ui.pictureFile.addEventListener("change", () => { const [file] = ui.pictureFile.files; ui.pictureFile.value = ""; void addPicture(file); });
  ui.blank.addEventListener("click", () => void openReady("blank")); ui.letter.addEventListener("click", () => void openReady("letter")); ui.goon.addEventListener("click", () => { opened = true; show(); if (wanted) openFind(); else editor.focus(); }); ui.back.addEventListener("click", () => { const old = before; if (old) void begin(async () => ({ bytes: old.bytes, title: old.name })); });
  ui.other.addEventListener("click", () => { void keep(); opened = false; panel = ""; stopAsking(); show(); say(""); ui.choose.focus(); }); ui.save.addEventListener("click", () => void save()); if (host.print) ui.print.addEventListener("click", () => void print()); ui.print.hidden = !host.print;
  ui.follow.addEventListener("click", () => { if (link && host.openPage) host.openPage(link); }); view.addEventListener("athena:doc-link", event => { if (root.open && host.openPage) host.openPage(event.detail); });
  ui.stage.addEventListener("beforeinput", closer);
  ui.stage.addEventListener("scroll", later, { passive: true }); view.document.addEventListener("selectionchange", () => { if (root.open && panel === "asking") quote(); });
  root.addEventListener("keydown", event => { if (event.key === "Escape" && panel === "finds" && !event.isComposing) { event.preventDefault(); event.stopPropagation(); closeFind(); } });
  root.addEventListener("keydown", event => { if (!(event.ctrlKey || event.metaKey) || event.altKey || !opened) return; const key = event.key.toLowerCase(); if (key === "s") { event.preventDefault(); event.stopPropagation(); void save(); } else if (key === "p" && host.print) { event.preventDefault(); event.stopPropagation(); void print(); } else if (key === "f" || key === "h") { event.preventDefault(); event.stopPropagation(); openFind(key === "h" ? "swap" : "seekbox"); } });
  let tall = 0;
  // A phone's keyboard takes half the page: the line with the cursor stays in sight.
  new view.ResizeObserver(() => { const was = tall; tall = ui.stage.clientHeight; if (!root.open || !opened) return; const at = tall < was && paper?.contains(document.activeElement) && caretAt(), top = at && (at.top ?? at.y) - ui.stage.getBoundingClientRect().top; fit(); if (at && top >= 0 && top < was) follow.bring(); }).observe(ui.stage);
  ui.close.addEventListener("click", () => root.close()); root.addEventListener("close", () => { stopAsking(); panel = ""; wanted = false; if (marked) unmark(); say(); void keep(); }); view.addEventListener("pagehide", () => void keep());

  const writer = {
    get isOpen() { return root.open; }, get busy() { return !!editor; },
    forget() { waiting++; clearTimeout(keeping); stopAsking(); editor?.destroy(); paper?.remove(); editor = paper = before = null; opened = false; changed = false; panel = ""; hits = []; hit = -1; marked = false; sought = ui.seekbox.value = ui.swap.value = ""; try { host.storage.removeItem(WRITER_KEY); } catch { /* nothing there */ } if (root.open) show(); },
    /** @param wish {fresh, letter, find} from writer-source.mjs */
    async open(wish = {}) {
      wanted = !!wish.find;
      if (!root.open) root.showModal(); if (!opened) root.querySelector("h2").focus({ preventScroll: true }); if (wish.fresh || wish.letter) return openReady(wish.letter ? "letter" : "blank"); if (wish.pdf) { void keep(); opened = false; panel = ""; stopAsking(); say(""); } show(); if (wish.pdf) ui.choose.focus({ preventScroll: true }); if (!editor) { await bringBack(); if (root.open) show(); } if (wanted && editor && root.open) { opened = true; show(); openFind(); }
    },
    /** WRITER-TALK-1: what was said about the document. @param wish from writerNext  @returns what she says */
    async said({ do: what, text = "", to = "", of = "" }) {
      if (!root.open) root.showModal(); for (let n = 0; n < 150 && root.dataset.busy; n++) await new Promise(done => setTimeout(done, 60)); if (!editor) await bringBack(); if (!editor) { show(); return "There is no document here yet. Say “start a blank document”, or choose one."; } if (!opened) { opened = true; show(); }
      if (root.dataset.busy) return "One moment, the page is still working."; if (what === "save") { void save(); return "I'm saving it as a Word file."; } if (what === "print") { if (!host.print) return "I can't print from the phone. Save it as a Word file and print that."; void print(); return "The print window opens. To keep it as a PDF, choose that there."; }
      const list = () => editor.getParagraphs(), texts = () => list().map(each => each.acceptedText).join("\n"), run = command => { let done; try { done = editor.exec(command); } catch (error) { console.warn("writer:", error); } if (done?.ok) steps++; return !!done?.ok; }; let steps = 0;
      if (what === "undo") { if (!seen().canUndo) return "There is nothing to take back yet."; const mine = spoken && spoken.after === texts() ? spoken : { steps: 1 }; spoken = null; for (let n = 0; n < mine.steps && seen().canUndo; n++) { editor.exec({ type: "undo" }); if (mine.before !== undefined && mine.before !== mine.after && texts() === mine.before) break; } later(); return "Taken back."; }
      if (what === "redo") { if (!seen().canRedo) return "There is nothing to bring back."; editor.exec({ type: "redo" }); later(); return "It is back."; } if (what === "count") return `${countWords(list().map(each => each.acceptedText)).toLocaleString("en-US")} words on ${editor.getTotalPages() === 1 ? "one page" : `${editor.getTotalPages()} pages`}.`;
      if (what === "name") { name = bareName(text) || text; touched(); return `It is called “${name}” now.`; } if (what === "picture") { ui.picture?.click(); return "Choose the picture. If nothing opens, press Picture."; }
      const before = texts(), caret = (blockId, offset) => run({ type: "setSelection", range: { anchor: { blockId, offset }, head: { blockId, offset } } }) && steps--, end = () => { const was = steps; run({ type: "selectAll" }); const head = editor.getSelectionRange()?.head; if (head) caret(head.blockId, head.offset); steps = was; return editor.getSelectionRange()?.head.blockId; };
      const whole = id => { const was = steps, size = editor.getParagraphText(id)?.text.length ?? 0; run({ type: "setSelection", range: { anchor: { blockId: id, offset: 0 }, head: { blockId: id, offset: size } } }); steps = was; return size > 0; }, all = () => { const was = steps; run({ type: "selectAll" }); steps = was; return !!before.trim(); };
      const styleOf = kind => stylesOf(editor.getDocumentStyles()).find(({ id, label }) => kind.test(id) || kind.test(label))?.id, finish = words => { spoken = { steps, before, after: texts() }; const id = editor.getSelectionRange()?.head.blockId; if (id) { const was = steps; caret(id, editor.getParagraphText(id)?.text.length ?? 0); steps = was; } touched(); later(); return words; }, no = "That does not work at this place.";
      /** A new paragraph at the end, without the looks of the one before. */
      const fresh = kind => { const id = end(), plainStyle = styleOf(/^normal$/i); if (id && editor.getParagraphText(id)?.text.length) { run({ type: "splitParagraph" }); for (const kindOf of ["bullet", "ordered"]) if (on({ type: "toggleList", kind: kindOf })) run({ type: "toggleList", kind: kindOf }); } const style = kind ?? plainStyle; if (style) run({ type: "setParagraphStyle", styleId: style }); const was = steps; run({ type: "applyFormatting", marks: { bold: kind ? undefined : false, italic: false, underline: false } }) || run({ type: "clearFormatting" }); steps = was; };
      if (what === "write") { fresh(); return run({ type: "insertText", text }) ? finish("I wrote it at the end.") : no; } if (what === "heading") { const style = styleOf(/^heading ?1$/i); fresh(style); return run({ type: "insertText", text }) ? finish(`The heading “${text}” is at the end now. Say “write”, and then what belongs under it.`) : no; }
      if (what === "title") { const first = list()[0], style = styleOf(/^title$/i) ?? styleOf(/^heading ?1$/i); if (!first) return no; const empty = !first.text?.length; caret(first.blockId, 0); if (!empty) { if (!run({ type: "splitParagraph" })) return no; caret(list()[0].blockId, 0); } if (style) run({ type: "setParagraphStyle", styleId: style }); return run({ type: "insertText", text }) ? finish(`The title is “${text}” now.`) : no; }
      if (what === "list") { const items = text.split(/\s*(?:\n|;|,(?: and)?| and (?=[^,]+$))\s*/).filter(Boolean).map(each => each.replace(/^./u, one => one.toUpperCase())); fresh(); if (!run({ type: "toggleList", kind: of }) || !run({ type: "insertText", text: items.join("\n") })) return no; return finish(`I added a list of ${items.length}.`); }
      if (what === "page") { end(); return run({ type: "insertBreak", kind: "page" }) ? finish("A new page begins there.") : no; } if (what === "table") { fresh(); return run({ type: "insertTable", rows: 3, cols: 3 }) ? finish("There is a table of three by three now. Click into it to write.") : no; }
      if (what === "clear") return all() && run({ type: "replaceText", text: "" }) ? finish("The page is empty. Say “undo that” to bring it back.") : "The page is empty already."; if (what === "drop") { const last = list().filter(each => each.acceptedText.trim()).at(-1); if (!last) return "There is nothing on the page yet."; whole(last.blockId); return run({ type: "replaceText", text: "" }) ? finish("The last paragraph is out. Say “undo that” to bring it back.") : no; }
      if (what === "replace") {
        const { hits: all, loose } = findWords(list(), of), own = all.filter(({ inside }) => !inside); if (loose) return `I can't find “${of}” in the document, only “${all[0].text}”.`; if (!all.length) return `I can't find “${of}” in the document.`; if (!own.length) return `“${of}” is only a part of longer words, such as “${wordAround(all[0])}”. I changed nothing.`;
        if (own.length > MOST_SWAPS) return `“${of}” is in it ${own.length.toLocaleString("en-US")} times, which is too many to change at once. Say more of the words around it.`;
        sought = of; const many = swap(own, text); if (!many) return own.some(each => putAs(each.text, text, of) !== each.text) ? no : "That is written there already."; steps = 1; const times = many === 1 ? "once" : `${many} times`; return finish(text ? `I changed it ${times}.` : `I took it out ${times}. Say “undo that” to bring it back.`);
      }
      // How it looks: what is chosen on the page, else what was said, else the last words she wrote.
      const range = editor.getSelectionRange(), chosen = range && (range.anchor.blockId !== range.head.blockId || range.anchor.offset !== range.head.offset), last = list().filter(each => each.acceptedText.trim()).at(-1);
      if (!before.trim()) return "There is nothing on the page yet."; if (of === "title") whole(list().find(each => each.acceptedText.trim()).blockId); else if (of === "last") whole(last.blockId); else if (of === "all" || of === "it" && !chosen && !(spoken && spoken.before !== spoken.after) && what !== "mark") all(); else if (!chosen) { if (spoken) whole(last.blockId); else return "Choose the words on the page first, then say it again."; }
      if (what === "mark") return run({ type: "applyFormatting", marks: { [to]: true } }) ? finish(`It is ${to === "underline" ? "underlined" : `in ${to}`.replace("in bold", "bold")} now.`) : no; if (what === "align") return run({ type: "setAlignment", align: to }) ? finish(to === "center" ? "It stands in the middle now." : `It stands on the ${to} now.`) : no;
      return run({ type: what === "larger" ? "increaseFontSize" : "decreaseFontSize" }) ? finish(what === "larger" ? "The words are larger now." : "The words are smaller now.") : no;
    },
    /** The next sentence: an order of writer-talk.mjs, or "find the deposit", "where does it say pets", "next". @returns {Promise<string | null>} what she says, or null when it is not about this document */
    async asked(content) {
      const order = writerNext(content); if (order) return writer.said(order);
      const wish = findWish(content); if (!wish) return null; for (let n = 0; n < 150 && root.dataset.busy; n++) await new Promise(done => setTimeout(done, 60)); if (!editor) await bringBack(); if (!editor) return wish.sure ? "There is no document here yet. Say “start a blank document”, or choose one." : null;
      const there = () => { if (!root.open) root.showModal(); opened = true; show(); }, settled = () => new Promise(done => view.requestAnimationFrame(() => view.requestAnimationFrame(done)));
      if (wish.go !== undefined) { there(); if (phone && typeof wish.go === "number") { reading = false; fit(); await settled(); } const total = editor.getTotalPages(), page = wish.go === "top" ? 1 : wish.go === "end" ? total : Math.min(total, Math.max(1, wish.go)); if (wish.go === "end") ui.stage.scrollTop = ui.stage.scrollHeight; else editor.scrollToPage(page); later(); return wish.go === "top" ? "Here is the beginning." : wish.go === "end" ? "Here is the end." : wish.go > total ? `It has only ${total === 1 ? "one page" : `${total} pages`}. Here is the last one.` : `Here is page ${page}.`; }
      if (wish.step) { if (!sought || !ui.seekbox.value.trim()) return null; if (!findWords(editor.getParagraphs(), sought).hits.length) return `“${sought}” is not in the document any more.`; there(); if (panel !== "finds") { stopAsking(); panel = "finds"; around(); look({ from: spot }); } if (!hits.length) { ui.whole.setAttribute("aria-pressed", "false"); look(); } if (hits.length === 1) { bring(); return "That is the only place."; } step(wish.step); }
      else {
        const list = editor.getParagraphs(), words = waysToSay(wish.words).find(each => findWords(list, each).hits.length); if (!words) return wish.sure ? foundSaid({ words: wish.words }) : null; const found = findWords(list, words).hits; there(); stopAsking(); panel = "finds"; around();
        ui.seekbox.value = words; ui.whole.setAttribute("aria-pressed", String(found.some(({ inside }) => !inside) && found.some(({ inside }) => inside))); look({ from: {} }); spot = hits[hit];
      }
      await settled(); const place = hits[hit], node = shownMark(), middle = node && node.getBoundingClientRect().top + 2, page = phone || !node ? null : [...paper.querySelectorAll(".docx-page[data-page-index]")].find(each => { const box = each.getBoundingClientRect(); return box.top <= middle && box.bottom >= middle; }); return foundSaid({ words: place.text, line: lineAround(place), page: page ? Number(page.dataset.pageIndex) + 1 : null, edge: atTheEdge(place), nr: hit + 1, many: hits.length, count: wish.count });
    },
    take(file) { if (!root.open) root.showModal(); return openFile(file); },
    /** A document made elsewhere in the app. */
    bytes(title, bytes) { if (!root.open) root.showModal(); return begin(async () => ({ bytes, title: bareName(title) || String(title) })); },
  };
  return writer;
}
