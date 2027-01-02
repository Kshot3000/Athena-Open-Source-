/**
 * BOOKS-1: the page. A shelf of covers, and a book open on it one chapter at a
 * time. She reads aloud from the paragraph in sight, or from the one that is
 * pressed while she reads, and goes on into the next chapter by herself.
 */
import { lossWords } from "./now-reach.mjs";
import { AFTER, BEFORE, BOOK_ACCEPT, BOOK_BYTES, isBook, openBook, spokenHeading } from "./book-file.mjs";
import { chaptersOf } from "./book-real.mjs";
import { SIZES, howFar } from "./book-shelf.mjs";
import { inLanguage, LOCALE } from "./language.mjs";
import { drawCover } from "./library-covers.mjs";
import { GROUPS, KINDS, findBooks, languagesOf, readyToFind } from "./library-catalog.mjs";
import { plainTrouble } from "./trouble.mjs";

const AT_ONCE = 2600;      // letters she is given at a time: about three minutes
const hex = bytes => [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
const wordsIn = lines => lines.reduce((sum, line) => sum + (line.textContent.match(/\S+/g)?.length ?? 0), 0);
const SPOKEN = 14;         // letters she says in a second, about
/** Where the chapters of a part begin. Two names for one place: the first, which is the larger part. A place not found is the beginning. */
const beginsOf = (contents, part, found) => contents.filter(item => item.part === part).map(item => ({ item, line: Number(found.get(item.href)?.dataset.line ?? 0) })).filter(({ line }, each, all) => all.findIndex(other => other.line === line) === each).sort((a, b) => a.line - b.line);
const percent = done => `${Math.min(100, Math.round(done * 100))}%`;

/**
 * @param host.shelf          createShelf (book-shelf.mjs)
 * @param host.classic(id)    the file of a book that comes with Athena
 * @param host.speak(text, from)  reads aloud; resolves "done", "stopped" or "silent"
 * @param host.quiet()        resolves when she is not saying anything
 * @param host.ask(file)      takes a chapter to the chat; null when there is no asking
 * @param host.page(url)      opens a page on the internet; null where that is closed
 * @param host.own            whether books may be added
 * @param host.library        the free books: { all(), get(id, told), stop() }; null where that is closed
 */
export function createBooks(root, host) {
  const document = root.ownerDocument, window = document.defaultView, { shelf } = host, ui = Object.fromEntries([...root.querySelectorAll("[data-book]")].map(node => [node.dataset.book, node]));
  const make = (tag, className = "", words) => { const node = document.createElement(tag); if (className) node.className = className; if (words !== undefined) node.textContent = words; return node; };
  // Titles and chapters are the book's own words: they are never translated.
  const own = (tag, className, words) => { const node = make(tag, className, words); node.translate = false; return node; };
  let book = null, id = "", part = 0, lines = [], begins = [], named = "", turn = 0, reading = 0, timer = 0, voiced = null, spot = -1, head = 0, tail = Infinity, removing = "", all = null, kind = "", tongue = null, hits = [], shown = 0, asking = "", recent = null, coming = null, wider = "", chapters = null, limit = null, heard = false, cutOff = 0, asTold = null;
  const say = (words = "", tone = "") => { ui.status.textContent = words; ui.status.dataset.tone = tone; };
  const stage = name => { root.dataset.stage = name; for (const node of root.querySelectorAll("[data-book-for]")) node.hidden = !node.dataset.bookFor.split(" ").includes(name); ui.tabs.hidden ||= !host.library; ui.toshelf.setAttribute("aria-pressed", String(name === "shelf")); ui.tofind.setAttribute("aria-pressed", String(name === "find")); };

  // ---- The shelf ----
  function drawShelf() {
    stage("shelf"); ui.found.replaceChildren(); ui.title.textContent = inLanguage("Library"); ui.title.translate = true; removing = "";
    ui.shelf.replaceChildren(...shelf.all().map(item => {
      const row = make("li", "book-item"), pick = make("button", "book-pick"), cover = make("span", "book-cover"), words = make("span", "book-words"), name = own("strong", "", item.title);
      pick.type = "button"; pick.dataset.bookId = item.id; cover.append(own("b", "", item.title)); words.append(name); if (item.author) words.append(own("small", "", item.author));
      if (item.read) { const far = make("span", "book-far"); far.setAttribute("aria-hidden", "true"); far.style.setProperty("--read", item.done); far.append(make("i")); words.append(far, make("small", "book-done", item.done >= .995 ? "Finished" : inLanguage(`${percent(item.done)} read`))); }
      // The book that is being read lies open at the front.
      if (item.id === shelf.last()?.id) { row.dataset.now = ""; words.append(make("span", "book-on", "Go on reading")); }
      pick.append(cover, words); pick.addEventListener("click", () => void open({ id: item.id })); row.append(pick);
      const show = address => { if (!address) return; const picture = make("img"); picture.alt = ""; picture.addEventListener("load", () => cover.replaceChildren(picture)); picture.src = address; };
      if (!item.own) show(`./vendor/books/${item.id}.webp`);
      else {
        void shelf.file(item.id).then(kept => show(kept?.cover)).catch(() => {});
        const gone = make("button", "book-gone", "Remove"); gone.type = "button"; gone.setAttribute("aria-label", inLanguage(`Remove ${item.title}`));
        // A second press, because the file is deleted here.
        gone.addEventListener("click", async () => { if (removing !== item.id) { removing = item.id; gone.textContent = "Press again to remove"; return; } await shelf.remove(item.id); drawShelf(); ui.title.focus(); });
        row.append(gone);
      }
      return row;
    }));
  }

  // ---- The free books ----
  const PAGE = 36;
  // A book can be of many kinds. The one that says most about it is named: "Horror" before "Novels".
  const TELLING = "txkfmyvrupdsqajebgochlwn", nameOfKind = book => { const code = [...TELLING].find(each => book.kinds.includes(each)); return KINDS.find(each => each.code === code); };
  /** @param wanted.query, wanted.kind what to look for; left out, it stays as it was */
  async function drawFind(wanted = {}) {
    const mine = ++turn; stage("find"); ui.title.textContent = inLanguage("Library"); ui.title.translate = true;
    if (wanted.query !== undefined) ui.query.value = asking = wanted.query; if (wanted.kind !== undefined) kind = wanted.kind;
    if (!all) {
      say("Opening the library…"); try { all = await host.library.all(); } catch (error) { if (mine === turn) say(plainTrouble(error), "error"); return; }
      if (mine !== turn) return; say("");
      const own = String(LOCALE ?? "en").slice(0, 2), names = new Intl.DisplayNames([LOCALE ?? "en"], { type: "language" }), codes = languagesOf(all); tongue ??= codes.includes(own) ? own : "";
      const called = code => { try { return names.of(code); } catch { return code; } };
      ui.tongue.replaceChildren(...["", ...codes].map(code => { const option = own_("option", code ? called(code) : inLanguage("Every language")); option.value = code; return option; })); ui.tongue.value = tongue;
    }
    // Four large kinds first. The smaller ones come out when fiction or nonfiction is picked.
    const textbooks = KINDS.find(each => each.id === "textbooks"), group = kind === "textbooks" ? kind : KINDS.find(each => each.id === kind)?.group ?? kind;
    const picks = (into, list, on, off) => into.replaceChildren(...list.map(({ id, label }) => { const pick = make("button", "", label); pick.type = "button"; pick.setAttribute("aria-pressed", String(id === on)); pick.addEventListener("click", () => { void drawFind({ kind: id === on && off !== undefined ? off : id }); [...into.children].find(node => node.textContent === pick.textContent)?.focus({ preventScroll: true }); }); return pick; }));
    picks(ui.kinds, [{ id: "", label: "Everything" }, ...GROUPS, textbooks], group);
    ui.sorts.hidden = !GROUPS.some(each => each.id === group); picks(ui.sorts, KINDS.filter(each => each.group === group && each !== textbooks), kind, group);
    ui.sorts.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (asking) { ui.count.textContent = "Looking…"; await readyToFind(all, () => mine === turn); if (mine !== turn) return; }
    hits = findBooks(all, { query: asking, kind, language: tongue });
    // Better in another language, or of another kind, than nothing at all.
    wider = ""; if (!hits.length && asking) { if (kind && (hits = findBooks(all, { query: asking, language: tongue })).length) wider = "None of this kind. These are of other kinds."; else if (tongue && (hits = findBooks(all, { query: asking })).length) wider = "None in this language. These are in others."; }
    ui.count.textContent = wider || (hits.length ? inLanguage(`${hits.length.toLocaleString(LOCALE)} free ${hits.length === 1 ? "book" : "books"}`) : "I found no free book like that. New books are seldom free. Try another word, or the name of the writer.");
    ui.found.replaceChildren(); shown = 0; more(); ui.find.scrollTop = 0; return true;
  }
  const own_ = (tag, words) => own(tag, "", words);
  function more() {
    ui.found.append(...hits.slice(shown, shown + PAGE).map(item => {
      const row = make("li", "book-item"), pick = make("button", "book-pick"), cover = make("span", "book-cover book-drawn"), words = make("span", "book-words"), sort = nameOfKind(item), have = shelf.from(item.id);
      pick.type = "button"; pick.dataset.free = item.id; cover.style.setProperty("--long", Math.max(...item.title.split(/[:;]/)[0].split(/[\s-]+/).map(word => word.length))); const art = drawCover(document, item.id, sort?.code ?? "n", sort?.hue ?? 210); for (const each of ["--hue", "--deep"]) cover.style.setProperty(each, art.style.getPropertyValue(each)); cover.append(art, own("b", "", item.title.split(/[:;]/)[0].replace(/\s*\([^)]*$/, ""))); if (item.author) cover.append(own("i", "", item.author));
      words.append(own("strong", "", item.title)); if (item.author) words.append(own("small", "", item.author)); if (sort) words.append(make("small", "", sort.label));
      if (have) words.append(make("small", "book-done", "On your shelf")); else if (item.file === false) words.append(make("small", "book-done", "Opens as a web page"));
      pick.append(cover, words); pick.addEventListener("click", () => void get(item)); row.append(pick); return row;
    }));
    shown = Math.min(hits.length, shown + PAGE); ui.rest.hidden = shown >= hits.length;
  }
  /** Brings a free book to the shelf and opens it. @returns whether it is open */
  const get = item => { if (item.file !== false) recent = { title: item.title, hit: item }; return coming = bring(item); };
  async function bring(item) {
    const have = shelf.from(item.id); if (have) return open({ id: have.id });
    if (item.file === false) { host.page?.(item.page); return false; }
    hush(); const mine = ++turn, name = item.title.slice(0, 80); say(inLanguage(`Getting “${name}”…`)); root.dataset.getting = "";
    try {
      const buffer = await host.library.get(item.id, part => { if (mine === turn) say(inLanguage(`Getting “${name}”… ${part}`)); }); if (mine !== turn) return false;
      delete root.dataset.getting; const key = await keepFile(buffer, `${item.title}.epub`, item); return mine === turn && await open({ id: key });
    } catch (error) { if (mine === turn) say(lossWords(error), "error"); return false; } finally { if (mine === turn || !("getting" in root.dataset)) delete root.dataset.getting; }
  }
  const letItCome = () => { if ("getting" in root.dataset) { delete root.dataset.getting; host.library?.stop(); } };

  /** A small picture of the cover, for the shelf. */
  async function small(address) {
    if (!address) return "";
    try { const picture = make("img"); picture.src = address; await picture.decode(); const scale = Math.min(1, 300 / picture.naturalWidth, 450 / picture.naturalHeight), canvas = make("canvas"); canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale)); canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height); return canvas.toDataURL("image/webp", .8); } catch { return ""; }
  }
  /** Reads a file and puts it on the shelf. @returns the number it has there */
  async function keepFile(buffer, name, free = null) {
    const next = await openBook(buffer, name), key = hex(await window.crypto.subtle.digest("SHA-256", buffer)).slice(0, 24);
    await shelf.add({ id: key, title: free?.title ?? next.title, author: free?.author ?? next.author, file: buffer, cover: await small(await next.cover()), from: free?.id }); next.close(); return key;
  }
  /** Puts a file on the shelf and opens it. */
  async function take(file) {
    if (!file || !host.own) return;
    if (!root.open) { root.showModal(); drawShelf(); }
    const mine = ++turn; hush();
    try {
      if (!isBook(file.name)) throw new Error("I can open EPUB, MOBI and AZW3 books. PDF and Word files are read in the chat.");
      if (file.size > BOOK_BYTES) throw new Error("This book is over 150 MB, too large to keep here.");
      say("Opening the book…"); const key = await keepFile(await file.arrayBuffer(), file.name);
      if (mine === turn) await open({ id: key });
    } catch (error) { if (mine === turn) { drawShelf(); say(plainTrouble(error), "error"); } }
  }

  // ---- Reading ----
  const letGo = () => { keepPlace(); book?.close(); book = null; id = ""; lines = []; ui.words.replaceChildren(); };
  /** The first line that is not above the window. */
  function lineInSight() {
    const top = ui.paper.getBoundingClientRect().top + 4; let low = 0, high = lines.length - 1;
    while (low < high) { const middle = low + high >> 1; if (lines[middle].getBoundingClientRect().bottom > top) high = middle; else low = middle + 1; }
    return Math.max(0, low);
  }
  const atEnd = () => part >= book.sizes.length - 1 && ui.paper.scrollTop + ui.paper.clientHeight >= ui.paper.scrollHeight - 8;
  function keepPlace(line) {
    window.clearTimeout(timer); timer = 0; if (!book || !lines.length || !root.open) return;
    const at = line ?? lineInSight(), done = line === undefined && atEnd() ? 1 : howFar(book.sizes, part, at, lines.length);
    nameChapter(at); shelf.keep(id, { part, line: at, done }); root.style.setProperty("--read", done.toFixed(4)); ui.place.textContent = named ? `${named} · ${percent(done)}` : percent(done);
  }
  /** The chapter a line stands in, by the book's own contents. One part of a file may hold several. */
  function nameChapter(line) {
    const current = begins.findLast(each => each.line <= line)?.item ?? book.contents.findLast(item => item.part < part); named = current?.label ?? "";
    for (const [at, pick] of [...ui.list.querySelectorAll("button")].entries()) if (book.contents[at] === current) pick.setAttribute("aria-current", "true"); else pick.removeAttribute("aria-current");
  }
  function drawContents() {
    ui.contents.disabled = !book.contents.length;
    ui.list.replaceChildren(...book.contents.map(item => { const row = make("li"), pick = own("button", "", item.label); pick.type = "button"; pick.style.setProperty("--level", item.level); pick.dataset.part = item.part; pick.addEventListener("click", () => { browse(false); void go(item.part, { href: item.href }); }); row.append(pick); return row; }));
  }
  const browse = (on = !("browse" in root.dataset)) => { if (on) root.dataset.browse = ""; else delete root.dataset.browse; ui.side.hidden = !on; ui.contents.setAttribute("aria-expanded", String(on)); if (on) (ui.list.querySelector("[aria-current]") ?? ui.list.querySelector("button"))?.focus(); };

  async function draw(at) {
    const mine = turn, chapter = await book.chapter(at, document); if (mine !== turn) return null;
    if (!chapter.lines.length && !chapter.pictures.length) return chapter;
    part = at; spot = -1; ({ lines } = chapter); head = Number(chapter.found.get(BEFORE)?.dataset.line ?? 0); tail = Number(chapter.found.get(AFTER)?.dataset.line ?? Infinity); ui.words.replaceChildren(chapter.body); if (book.language) ui.words.lang = book.language;
    begins = beginsOf(book.contents, part, chapter.found);
    ui.before.disabled = part === 0; ui.next.disabled = ui.onward.disabled = part >= book.sizes.length - 1; ui.onward.hidden = ui.next.disabled;
    // Pictures come one after another, so the words stand there at once. Room for them is not known before.
    void (async () => { for (const { node, source } of chapter.pictures) { const address = await chapter.address(source); if (!node.isConnected) return; if (address) { node.src = address; await node.decode().catch(() => {}); if (!node.naturalWidth) { node.remove(); continue; } const line = held(); node.hidden = false; line?.(); } else node.remove(); } })();
    return chapter;
  }
  /** Keeps the line in sight where it is while something above it grows. */
  function held() { const line = lines[lineInSight()]; if (!line || ui.paper.scrollTop < 8) return null; const before = line.getBoundingClientRect().top; return () => { ui.paper.scrollTop += line.getBoundingClientRect().top - before; }; }
  const show = (line, smooth = false) => { const node = lines[line]; if (!node || line === 0) ui.paper.scrollTo({ top: 0 }); else ui.paper.scrollTo({ top: ui.paper.scrollTop + node.getBoundingClientRect().top - ui.paper.getBoundingClientRect().top - 12, behavior: smooth && host.motion() ? "smooth" : "auto" }); };
  /** Another chapter. One without anything in it is passed over, forward or back. */
  async function go(at, { line = 0, href = "", step = 1, listening = false } = {}) {
    if (!listening) hush(); if (!book) return false; const mine = ++turn; if (listening) reading = mine;
    try {
      let to = at, chapter = null;
      for (; to >= 0 && to < book.sizes.length; to += step) { chapter = await draw(to); if (!chapter) return false; if (chapter.lines.length || chapter.pictures.length) break; chapter = null; }
      if (!chapter) return false;
      const found = to === at ? chapter.found.has(href) ? Number(chapter.found.get(href).dataset.line) : Math.min(line || head, Math.max(0, lines.length - 1)) : head;
      show(found); say(""); keepPlace(found); return true;
    } catch (error) { console.warn("Book", error); if (mine === turn) say("I could not open this chapter. Try the next one.", "error"); part = at; return false; }
  }
  async function fileOf(item) { const buffer = item.own ? (await shelf.file(item.id))?.file : await host.classic(item.id); if (!buffer) throw new Error("The file of this book is gone from this device. Remove it here and add it again."); return buffer; }
  /** @returns whether the book is open */
  async function open({ id: wanted, fresh = false }) {
    letItCome(); hush(); if (book) letGo(); const mine = ++turn, item = shelf.find(wanted); if (!item) { drawShelf(); return false; }
    say("Opening the book…");
    try {
      const buffer = await fileOf(item), next = await openBook(buffer, item.title); if (mine !== turn) { next.close(); return false; }
      book = next; if (recent?.id !== wanted) heard = false; id = wanted; chapters = chaptersOf(next.contents, item.title); recent = { title: item.title, id }; stage("read"); browse(false); ui.title.textContent = item.title; ui.title.translate = false; drawContents(); size(shelf.size); light(shelf.light);
      const begun = item.read && !fresh && item.done < .995; if (!await go(begun ? Math.min(item.part, book.sizes.length - 1) : book.start, { line: begun ? item.line : 0 })) return false;
      ui.paper.focus({ preventScroll: true }); return true;
    } catch (error) { if (mine === turn) { drawShelf(); say(plainTrouble(error), "error"); } return false; }
  }
  function size(to) { const held = lines.length ? lineInSight() : 0; shelf.size = to; root.style.setProperty("--book-size", to); const at = SIZES.indexOf(to); ui.smaller.disabled = at <= 0; ui.larger.disabled = at >= SIZES.length - 1; if (lines.length) show(held); }

  function light(on) { shelf.light = on; root.dataset.page = on ? "light" : "dark"; ui.light.setAttribute("aria-pressed", String(on)); }
  // On a phone what she does with the book is under the thumb, beside the chapters.
  const narrow = window.matchMedia("(max-width:1000px)"), toolbar = ui.larger.parentElement, arrange = () => (narrow.matches ? ui.place : toolbar).after(ui.ask, ui.aloud);
  narrow.addEventListener("change", arrange); arrange();

  // ---- Her voice ----
  /** @param again she only stopped because somebody spoke: until when she was to read still holds */
  function hush(again = false) { if (!again) { limit = null; cutOff = 0; } if (!reading) return; if (again) cutOff = Date.now(); reading = 0; voiced = null; ui.aloud.textContent = "Read aloud"; ui.aloud.setAttribute("aria-pressed", "false"); delete root.dataset.reading; host.hush(); }
  /** Where she stopped, while that is still in sight; else the first line in sight. */
  function whereToRead() { const box = lines[spot]?.getBoundingClientRect(), frame = ui.paper.getBoundingClientRect(); return box && box.bottom > frame.top && box.top < frame.bottom ? spot : lineInSight(); }
  /** Whether a chapter begins at this line. What stands inside one, such as the parts of a story, does not count. */
  const chapterAt = line => chapters.list.length ? begins.some(each => each.line === line && chapters.list.some(item => item.level <= chapters.main[0].level && item.part === part && item.href === each.item.href)) : line === head;
  /** BOOK-TALK-1: here she was asked to stop. */
  function rest(at) { keepPlace(at); spot = at; hush(); say(/* asked in English only */ "She stopped here, as you asked. Press Read aloud and she goes on." /* for every language */); }
  async function aloud(from = whereToRead()) {
    if (!book) return; if (reading) { reading = 0; host.hush(); } if (limit?.until < Date.now()) limit = null; heard = true;
    let mine = reading = ++turn, at = from; root.dataset.reading = ""; ui.aloud.textContent = "Stop reading"; ui.aloud.setAttribute("aria-pressed", "true"); say("");
    while (mine === reading) {
      if (limit?.until && Date.now() > limit.until - 3000) return rest(at);
      if (at >= Math.min(lines.length, tail)) {
        if (part >= book.sizes.length - 1 || tail < Infinity) { keepPlace(lines.length); hush(); return; }
        if (!await go(part + 1, { listening: true })) { if (reading) hush(); return; } if (!reading) return;
        mine = reading; at = head; if (!lines.length) continue;
        if (limit?.chapters && chapterAt(at) && !--limit.chapters) return rest(at);
      } else if (limit?.chapters && at > from && chapterAt(at) && !--limit.chapters) return rest(at);
      // With a limit a passage ends where she may have to stop.
      const most = limit?.until ? Math.min(AT_ONCE, (limit.until - Date.now()) / 1000 * SPOKEN) : AT_ONCE, stop = limit?.chapters ? begins.find(each => each.line > at && chapterAt(each.line))?.line ?? Infinity : Infinity;
      let text = "", to = at;
      // A heading has no full stop, and would run into the first sentence.
      do { const plain = lines[to].innerText.replace(/\s+/g, " ").trim(), words = /^H/.test(lines[to].tagName) ? spokenHeading(plain, book.language) : plain; text += `${text ? "\n\n" : ""}${/[.!?…:;,—-]["”’')\]]*$/.test(words) ? words : `${words}.`}`; to++; } while (to < Math.min(lines.length, tail, stop) && text.length + lines[to].textContent.length < most);
      voiced = lines[at]; spot = at; keepPlace(at);
      const how = await host.speak(text); if (mine !== reading) return;
      if (how !== "done") { hush(true); if (how === "silent") say("Her voice is not available here.", "error"); return; }
      at = to; from = -1;
    }
  }

  // ---- What is said about a book (BOOK-TALK-1, book-does.mjs) ----
  /** The open chapter as a file for the chat. */
  const chapterFile = () => new window.File([lines.map(line => line.innerText.trim()).join("\n\n")], `${[ui.title.textContent, named].filter(Boolean).join(", ").replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ")}.txt`, { type: "text/plain" });
  /** What a book holds and where it lies open, also while its page is closed: its chapters, the one it is in, and how many words are left. */
  async function look(wanted) {
    const item = shelf.find(wanted); if (!item) return null; const live = !!book && id === wanted && root.open, from = live ? book : await openBook(await fileOf(item), item.title);
    try {
      const has = live ? chapters : chaptersOf(from.contents, item.title), at = live ? part : item.read ? Math.min(item.part, from.sizes.length - 1) : from.start, drawn = live ? null : await from.chapter(at, document), here = live ? lines : drawn.lines, first = live ? head : Number(drawn.found.get(BEFORE)?.dataset.line ?? 0), past = Math.min(here.length, live ? tail : Number(drawn.found.get(AFTER)?.dataset.line ?? Infinity));
      const line = Math.max(first, live ? whereToRead() : item.read ? item.line : 0), marks = live ? begins : beginsOf(from.contents, at, drawn.found), lineOf = each => each.part === at ? marks.find(mark => mark.item.href === each.href)?.line ?? 0 : 0;
      // The last one that begins at or before this place, and the next one behind it. Smaller pieces of a chapter are none.
      const level = has.main[0]?.level ?? 0, whole = has.list.filter(each => each.level <= level), before = each => each.part < at || each.part === at && lineOf(each) <= line, now = whole.findLast(before) ?? null, next = has.all.find(each => each.at > (now?.at ?? -1) && each.level <= level && !before(each)) ?? null;
      const close = has.all.find(each => each.at > (has.main.at(-1)?.at ?? Infinity) && !has.list.includes(each) && each.part > has.main.at(-1).part)?.part ?? from.sizes.length;
      let sample = wordsIn(here) / from.sizes[at]; if (wordsIn(here) < 300) { const big = from.sizes.indexOf(Math.max(...from.sizes)); sample = wordsIn((await from.chapter(big, document)).lines) / from.sizes[big]; }
      const parts = (a, b) => from.sizes.slice(a, Math.max(a, b)).reduce((sum, size) => sum + size, 0) * sample, rest = (line, to) => wordsIn(here.slice(line, Math.max(line, to))), ends = next?.part === at ? lineOf(next) : past;
      const chapterLeft = rest(line, ends) + (next?.part === at ? 0 : parts(at + 1, next?.part ?? close)), begun = now?.part === at ? rest(lineOf(now), line) : parts(now?.part ?? at, at) + rest(first, line);
      return { id: wanted, title: item.title, author: item.author, own: item.own, read: item.read, done: item.done, chapters: has, now, next, part: marks.findLast(mark => mark.line <= line)?.item ?? now,
        left: { chapter: chapterLeft, book: rest(line, past) + parts(at + 1, close), chapters: has.main.filter(each => !before(each)).length }, whole: { chapter: chapterLeft + begun, book: parts(0, close) } };
    } finally { if (!live) from.close(); }
  }
  const talk = {
    get now() { return { open: root.open, stage: root.dataset.stage, id: root.open ? id : "", coming: "getting" in root.dataset || !!recent?.hit, library: !!host.library, chat: !!host.ask }; },
    /** The book that is meant when none is named. */
    meant: () => shelf.find(root.open && id || recent?.id || shelf.last()?.id || "") ?? null, last: () => shelf.last(), all: () => shelf.all(), look,
    /** Opens a book at a place. @returns whether it is open there */
    async to(wanted, { item = null, start = false, back = null } = {}) {
      if (!root.open) root.showModal(); hush();
      if (!(book && id === wanted) && !await open({ id: wanted })) return false;
      if (start) return go(book.start); if (item) return go(item.part, { href: item.href });
      if (back !== null) { const to = Math.max(head, whereToRead() - back); show(to); keepPlace(to); spot = to; }
      return true;
    },
    /** Reads aloud from where the book lies open, when she has finished speaking. @param until { chapters } or { minutes }, or null */
    async read(until = null) { const mine = turn; await host.quiet(); if (mine !== turn || !book || !root.open) return; limit = until?.minutes ? { until: Date.now() + until.minutes * 60_000 } : until && { ...until }; void aloud(); },
    /** Until when she was to read, if somebody only spoke in between. */
    get limit() { return limit?.until < Date.now() ? null : limit; },
    stop() { hush(); },
    /** Whether this book was last read aloud, and whether she was reading until somebody spoke just now. */
    get heard() { return heard; }, get reads() { return !!reading || Date.now() - cutOff < 60_000; },
    larger: step => { const at = SIZES.indexOf(shelf.size) + step; if (!SIZES[at]) return false; size(SIZES[at]); return true; }, light: on => light(on ?? !shelf.light), get lit() { return shelf.light; },
    finish(wanted) { const item = shelf.find(wanted); if (book && id === wanted) { hush(); turn++; letGo(); } shelf.keep(wanted, { part: item.part ?? 0, line: item.line ?? 0, done: 1 }); if (root.open) { say(""); drawShelf(); } },
    async remove(wanted) { if (book && id === wanted) { hush(); turn++; letGo(); } if (recent?.id === wanted) recent = null; await shelf.remove(wanted); if (root.open && root.dataset.stage !== "find") { say(""); drawShelf(); } },
    /** What the last look through the library brought. */
    get found() { return { many: hits.length, wider, asking, hits: hits.slice(0, shown || PAGE) }; },
    async tongue(code) { asTold ??= { tongue }; tongue = code; if (!root.open) root.showModal(); return await drawFind() ? talk.found : null; }, get tongues() { return [...ui.tongue.options].map(option => option.value); },
    /** Brings one of the found books. */
    async pick(item) { if (!root.open) root.showModal(); return get(item); },
    chapterFile: () => { const file = chapterFile(); root.close(); return file; },
  };

  // ---- What is pressed ----
  ui.file.accept = BOOK_ACCEPT; ui.add.hidden = !host.own; ui.more.hidden = !host.own; ui.free.hidden = !host.library; ui.ask.hidden = !host.ask;
  if (!host.own) ui.add.removeAttribute("data-book-for"); if (!host.ask) ui.ask.removeAttribute("data-book-for");
  ui.add.addEventListener("click", () => ui.file.click()); ui.file.addEventListener("change", () => { const [file] = ui.file.files; ui.file.value = ""; void take(file); });
  ui.free.addEventListener("click", () => void drawFind()); ui.tofind.addEventListener("click", () => { letItCome(); say(""); void drawFind(); }); ui.toshelf.addEventListener("click", () => { letItCome(); turn++; say(""); drawShelf(); });
  ui.search.addEventListener("submit", event => { event.preventDefault(); letItCome(); say(""); void drawFind({ query: ui.query.value.trim() }); });
  // By the time the words are typed, the books are ready to be looked through.
  ui.query.addEventListener("focus", () => { if (all) void readyToFind(all, () => root.open); });
  ui.query.addEventListener("input", () => { if (!ui.query.value && asking) void drawFind({ query: "" }); });
  ui.tongue.addEventListener("change", () => { tongue = ui.tongue.value; asTold = null; void drawFind(); }); ui.rest.addEventListener("click", () => { const at = shown; more(); ui.found.children[at]?.querySelector("button").focus(); });
  ui.back.addEventListener("click", () => { hush(); turn++; letGo(); say(""); drawShelf(); ui.title.focus(); });
  ui.contents.addEventListener("click", () => browse()); ui.before.addEventListener("click", () => void go(part - 1, { step: -1 })); for (const next of [ui.next, ui.onward]) next.addEventListener("click", () => void go(part + 1).then(() => ui.paper.focus({ preventScroll: true })));
  ui.smaller.addEventListener("click", () => size(SIZES[Math.max(0, SIZES.indexOf(shelf.size) - 1)])); ui.larger.addEventListener("click", () => size(SIZES[Math.min(SIZES.length - 1, SIZES.indexOf(shelf.size) + 1)]));
  ui.light.addEventListener("click", () => light(!shelf.light));
  ui.aloud.addEventListener("click", () => { if (reading) hush(); else void aloud(); });
  ui.words.addEventListener("click", event => { const line = event.target.closest(".book-line"); if (reading && line && !String(window.getSelection())) void aloud(Number(line.dataset.line)); });
  ui.ask.addEventListener("click", () => { if (!lines.length) return; host.ask(talk.chapterFile()); });
  ui.paper.addEventListener("scroll", () => { if (!reading) { window.clearTimeout(timer); timer = window.setTimeout(() => keepPlace(), 300); } }, { passive: true });
  root.addEventListener("cancel", event => { if ("browse" in root.dataset) { event.preventDefault(); browse(false); ui.contents.focus(); } });
  ui.close.addEventListener("click", () => root.close());
  // The dialog is closed when this is heard, so the place was kept while scrolling and reading.
  root.addEventListener("close", () => { letItCome(); hush(); turn++; window.clearTimeout(timer); book?.close(); book = null; id = ""; lines = []; ui.words.replaceChildren(); say(""); });
  stage("shelf");

  return {
    get isOpen() { return root.open; }, take, talk,
    /** What is on the shelf, for the sentences that name a book. */
    titles: () => shelf.all(),
    last: () => shelf.last(),
    /** Where she reads, for the lit sentence (read-along.mjs), or null. */
    telling: () => reading && voiced?.isConnected ? { root: ui.words, begin: voiced } : null, scroller: ui.paper,
    /** The sentence that is lit now: the place in the book moves with her voice. */
    heard(range) { const line = range?.startContainer.parentElement?.closest(".book-line"); if (reading && line && ui.words.contains(line)) { spot = Number(line.dataset.line); keepPlace(spot); } },
    forget() { if (root.open) root.close(); shelf.forget(); },
    tidy: () => shelf.tidy(),
    /** @param request from parseLibraryRequest, or nothing for the button in the menu: the shelf once there is something read on it, else the free books */
    async library(request = null) {
      if (!root.open) root.showModal(); hush(); turn++; if (book) letGo(); say(""); letItCome();
      if (!host.library || !request && shelf.last()) { drawShelf(); return; }
      if (asTold) ({ tongue } = asTold, asTold = null);   // "only in French" was about the books before these
      if (request?.action !== "get") return await drawFind({ query: request?.query ?? "", kind: request?.kind ?? "" }) ? talk.found : null;
      await drawFind({ query: request.title, kind: "" }); const item = all?.find(each => each.id === request.id); if (!item || !root.open) return;
      if (!await get(item) || !request.aloud) return; const mine = turn; await host.quiet(); if (mine === turn && book && root.open) void aloud();
    },
    /**
     * VIEW-NEXT-1: "open the first one", "read it to me", "next chapter", said in the chat.
     * @returns the title it is about, or "" when there is no such book. What it does goes on behind it.
     */
    asked({ pick, aloud: heard, by, step, id: named }) {
      // A page closed before the book had come has not read in it yet, so the chat says which one it was.
      const item = pick ? hits[pick - 1] : recent ?? shelf.last() ?? (named ? shelf.find(named) : null); if (!item || pick && !host.library) return "";
      const read = async () => { const mine = turn; await host.quiet(); if (mine === turn && book && root.open) void aloud(); };
      if (!root.open) root.showModal();
      void (async () => {
        if (pick) { if (await get(item) && heard) await read(); return; }
        // "Next chapter" waits for a book that is on its way, and sends for it again when its page was closed too soon.
        if (item.hit ? !await ("getting" in root.dataset ? coming : get(item.hit)) : !book && !await open({ id: item.id })) return; if (heard) return read();
        if (by === "chapter") await go(Math.min(book.sizes.length - 1, Math.max(0, part + step)), step < 0 ? { step } : {}); else ui.paper.scrollBy({ top: step * ui.paper.clientHeight * .9, behavior: "instant" });
      })();
      return item.title;
    },
    /** @param request from parseBookRequest */
    async open(request = { action: "shelf" }) {
      if (!root.open) root.showModal(); const wanted = request.action === "read" ? request.id : request.action === "go on" ? shelf.last()?.id : "";
      if (!wanted) { hush(); turn++; if (book) letGo(); say(""); drawShelf(); return; }
      if (!await open({ id: wanted, fresh: request.fresh }) || !request.aloud) return;
      const mine = turn; await host.quiet(); if (mine === turn && book && root.open) void aloud();
    },
  };
}
