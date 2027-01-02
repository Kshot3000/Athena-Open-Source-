/**
 * CROSSWORD-1: the page. The board is one thing for the keyboard: letters
 * write, the arrows move, Space turns between across and down, Enter goes to
 * the next clue. On a screen for fingers the page has its own letters, so the
 * phone's keyboard never covers the board.
 */
import { CROSSWORD_KEY, KINDS, OWN, createCrossword } from "./crossword-game.mjs";
import { FEWEST, LAID, asLines, clueFor, cluesPrompt, readClues, readWordList, wordsPrompt } from "./crossword-own.mjs";
import { onPaper } from "./crossword-paper.mjs";
import { readWords } from "./crossword-source.mjs";
import { createTrial } from "./crossword-trial.mjs";
import { winRain } from "./win.mjs";
import { ghostLines } from "./ghost-lines.mjs";

const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"], ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

const BUSY = "She is busy, or still waking up. Try again in a moment.", FAILED = "She could not finish it. Try again.", NOTHING = "That did not become a crossword. Say the subject in other words, or write words of your own.", TOO_FEW = "These words hardly share a letter, so they can't cross. Add a few more.";
/**
 * @param host.storage where crosswords are kept  @param host.tone(name) a soft sound  @param host.now() the date
 * @param host.ask(prompt, said) her model's answer, or null when she is busy; `host.stop()` ends it
 * @param host.about(topic) what an encyclopedia says about it, {title, text} or null
 * @param host.look(word) the dictionary on this device; null for a child  @param host.own the language of the app
 * @param host.print(title, node) the print window, or null where there is none  @param host.translate(text)
 */
export function createCrosswordView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-cw]")].map(node => [node.dataset.cw, node])), tabs = [...root.querySelectorAll("[data-cw-kind]")];
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const flag = (node, name, on) => { if (on) node.dataset[name] = ""; else delete node.dataset[name]; };
  let play = null, drawn = null, cells = [], lines = new Map(), chosen = 0, word = null, asked = false, fresh = -1, forming = false, turn = 0;
  const translate = text => host.translate?.(text) ?? text, listed = names => new Intl.ListFormat(host.own ?? "en", { type: "conjunction" }).format(names);

  for (const [at, letters] of ROWS.entries()) {
    const row = make("div", "cw-keyrow"); for (const letter of letters) { const key = make("button", "cw-key", letter); key.type = "button"; key.dataset.key = letter; row.append(key); }
    if (at === 2) { const back = make("button", "cw-key", "⌫"); back.type = "button"; back.dataset.key = "Backspace"; back.setAttribute("aria-label", "Take back a letter"); row.append(back); }
    ui.keys.append(row);
  }

  const say = (text = "") => { ui.said.textContent = text; ui.rule.hidden = !!text; };
  const wordsAt = at => play.game.words.filter(each => each.cells.includes(at)), isFull = each => each.cells.every(at => play.game.letters[at]);
  /** A new crossword: its squares and its clues are built once. */
  function build() {
    const { game } = play; drawn = game; const numbers = new Map(game.words.map(each => [each.cells[0], each.number])); ui.board.style.setProperty("--cols", game.cols); ui.stage.style.setProperty("--cols", game.cols); ui.stage.style.setProperty("--rows", game.rows);
    cells = game.full.map((letter, at) => {
      const cell = make("div", letter ? "cw-cell" : "cw-gap"); if (!letter) { cell.setAttribute("aria-hidden", "true"); return cell; }
      cell.id = `cw-${at}`; cell.dataset.at = at; cell.setAttribute("role", "gridcell"); const mark = make("b"); mark.translate = false; if (numbers.has(at)) { const small = make("small"); small.setAttribute("aria-hidden", "true"); small.dataset.number = numbers.get(at); cell.append(small); } cell.append(mark); return cell;
    });
    ui.board.replaceChildren(...Array.from({ length: game.rows }, (_, row) => { const line = make("div", "cw-row"); line.setAttribute("role", "row"); line.append(...cells.slice(row * game.cols, (row + 1) * game.cols)); return line; }));
    lines = new Map(game.words.map(each => { const line = make("button", "cw-line"), clue = make("span", "", each.clue); line.type = "button"; clue.lang = "en"; clue.translate = false; line.append(make("b", "", String(each.number)), clue); line.addEventListener("click", () => { listing(false); pick(each); ui.board.focus({ preventScroll: true }); }); return [each, line]; }));
    ui.across.replaceChildren(...game.words.filter(each => !each.down).map(each => lines.get(each))); ui.down.replaceChildren(...game.words.filter(each => each.down).map(each => lines.get(each)));
    word = game.words.find(each => !isFull(each)) ?? game.words[0]; chosen = word.cells.find(at => !game.letters[at]) ?? word.cells[0]; ui.lists.scrollTop = 0;
  }
  function draw() {
    const { game, done } = play; if (drawn !== game) build(); const inWord = new Set(word.cells);
    for (const [at, cell] of cells.entries()) {
      if (!game.full[at]) continue; const letter = game.letters[at], mark = cell.lastChild; if (mark.textContent !== letter) mark.textContent = letter;
      flag(cell, "new", letter && fresh === at); flag(cell, "word", !done && inWord.has(at)); flag(cell, "chosen", !done && at === chosen); flag(cell, "shown", game.shown.has(at)); flag(cell, "wrong", game.wrong.has(at));
      const name = `Row ${Math.floor(at / game.cols) + 1}, column ${at % game.cols + 1}: ${letter || "empty"}`; if (cell.dataset.name !== name) { cell.dataset.name = name; cell.setAttribute("aria-label", name); }
      cell.setAttribute("aria-selected", String(at === chosen)); cell.setAttribute("aria-readonly", String(game.shown.has(at)));
    }
    ui.board.setAttribute("aria-activedescendant", `cw-${chosen}`);
    for (const [each, line] of lines) { flag(line, "full", isFull(each)); if (each === word) line.setAttribute("aria-current", "true"); else line.removeAttribute("aria-current"); }
    const where = `${word.number} ${word.down ? "down" : "across"}, ${word.cells.length} letters`; if (ui.where.dataset.said !== where + word.clue) { ui.where.dataset.said = where + word.clue; ui.where.textContent = where; ui.clue.textContent = word.clue; }
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.cwKind === (forming ? OWN : play.kind)));
    const mine = play.kind === OWN; ui.fresh.hidden = play.kind === "today" || mine; ui.change.hidden = !mine; ui.print.hidden = !host.print; flag(root, "mine", mine); ui.letter.disabled = game.letters[chosen] === game.full[chosen] && game.shown.has(chosen); ui.word.disabled = word.cells.every(at => game.shown.has(at)); ui.check.disabled = !play.begun;
    ui.now.hidden = ui.tools.hidden = ui.keys.hidden = done; ui.end.hidden = !done; flag(root, "done", done);
    if (done) { const { solved } = play, given = game.shown.size; ui.stats.textContent = [given === 1 ? "I showed you one letter." : given ? `I showed you ${given} letters.` : "You did it all by yourself.", solved > 1 ? `You have solved ${solved} crosswords.` : "", play.kind === "today" ? "A new one comes tomorrow." : ""].filter(Boolean).join(" "); }
  }
  /** On a narrow screen the clues take the place of the board while one is looked for. */
  function listing(on) { flag(root, "listing", on); ui.all.setAttribute("aria-expanded", String(on)); if (on) lines.get(word)?.scrollIntoView({ block: "center" }); }
  function pick(each) { const { letters } = play.game; word = each; chosen = each.cells.find(at => !letters[at]) ?? each.cells[0]; quiet(); draw(); lines.get(each).scrollIntoView({ block: "nearest" }); }
  function quiet() { asked = false; say(""); }
  /** A square was pressed; the chosen one again turns to the other word through it. */
  function choose(at, turn = false) {
    const through = wordsAt(at); if (!through.length) return; const same = through.find(each => each === word) ?? through.find(each => each.down === word.down) ?? through[0];
    word = turn ? through.find(each => each !== word) ?? same : same; chosen = at; quiet(); draw(); lines.get(word).scrollIntoView({ block: "nearest" });
  }
  function step(by) { const { words } = play.game, from = words.indexOf(word), open = words.filter(each => !isFull(each)), all = open.length ? open : words; for (let far = 1; far <= words.length; far++) { const each = words[(from + by * far + words.length * far) % words.length]; if (all.includes(each)) return pick(each); } }
  function move([down, right]) {
    const { cols, rows, full } = play.game, turned = wordsAt(chosen).find(each => each.down === !!down); let row = Math.floor(chosen / cols), col = chosen % cols;
    // The first press of a sideways arrow only turns, as in every crossword on a screen.
    if (turned && turned !== word) { word = turned; quiet(); return draw(); }
    for (;;) { row += down; col += right; if (row < 0 || col < 0 || row >= rows || col >= cols) return; if (full[row * cols + col]) break; }
    chosen = row * cols + col; const through = wordsAt(chosen); word = through.find(each => each === word) ?? through.find(each => each.down === !!down) ?? through[0]; quiet(); draw(); lines.get(word).scrollIntoView({ block: "nearest" });
  }
  /** The last letter ends it; a full board with a mistake says so. */
  function after(given = false) {
    const { done, full, game } = play; asked = false; if (done) { listing(false); for (const [at, cell] of cells.entries()) cell.style.setProperty("--far", Math.abs(Math.floor(at / game.cols) - Math.floor(chosen / game.cols)) + Math.abs(at % game.cols - chosen % game.cols)); host.tone?.("answer"); }
    draw(); fresh = -1; if (done) { ui.another.focus({ preventScroll: true }); if (!given) winRain(root, ui.end); } else if (full) say("The crossword is full, but something is not right yet. Check letters shows where.");
  }
  function write(letter) {
    const { game } = play, at = chosen, spot = word.cells.indexOf(at), had = !!game.letters[at]; quiet();
    if (play.write(at, letter)) fresh = at; else if (!game.shown.has(at)) return;
    // On to the next empty square of the word, or over a letter that was typed anew.
    const { cells: own } = word, next = had ? own[spot + 1] : own.slice(spot + 1).find(each => !game.letters[each]) ?? own.find(each => !game.letters[each]); if (next !== undefined) chosen = next; after();
  }
  function back() {
    quiet(); const spot = word.cells.indexOf(chosen); if (!play.clear(chosen) && spot > 0) { chosen = word.cells[spot - 1]; play.clear(chosen); } draw();
  }
  function show(all) {
    const { game } = play, { cells: own } = word, at = game.letters[chosen] !== game.full[chosen] ? chosen : own.find(each => game.letters[each] !== game.full[each]); quiet();
    if (all ? !play.show(own) : at === undefined || !play.show([at])) { say("This word is right."); return; }
    if (!all) { fresh = at; chosen = own.find(each => !game.letters[each]) ?? at; } after();
  }
  function check() { const wrong = play.check(); asked = false; draw(); say(wrong === 1 ? "One letter is not right yet." : wrong ? `${wrong} letters are not right yet.` : "All of it is right so far."); }
  // ---- CROSS-OWN-1: a subject, or words of one's own ----
  const tell = (text = "", tone) => { ui.told.textContent = text; if (tone) ui.told.dataset.tone = tone; else delete ui.told.dataset.tone; };
  function working(on) { flag(root, "busy", on); ui.own.querySelector(".ghost")?.remove(); if (on) ui.own.append(ghostLines(document, "board")); ui.write.textContent = on ? "Stop" : "Write it"; ui.subject.readOnly = ui.list.readOnly = on; ui.lay.disabled = on; }
  /** Nothing she is still writing comes in any more. */
  function halt() { turn++; if ("busy" in root.dataset) host.stop?.(); working(false); }
  function form(on, { subject, list } = {}) {
    forming = on; flag(root, "forming", on); ui.own.hidden = !on; if (!on) return;
    listing(false); quiet(); tell(); if (subject !== undefined) ui.subject.value = subject; if (list !== undefined) ui.list.value = list; draw(); tryOut();
  }
  /** On a phone a field is not entered by itself: its keyboard would cover the other half. */
  const at = field => { if (root.ownerDocument.defaultView.matchMedia("(pointer:fine)").matches) field.focus({ preventScroll: true }); };
  /** The form with what the crossword was made from, to change it. */
  function change() { const { own } = play; halt(); form(true, { subject: own?.about ?? "", list: own ? asLines(own.pool) : "" }); at(own && !own.about ? ui.list : ui.subject); }
  function reveal(note, paper) { form(false); draw(); ui.lists.scrollTop = 0; say(note); ui.board.focus({ preventScroll: true }); if (paper) print(); }
  function print() { const own = play.kind === OWN ? play.own : null, title = own?.about ? `${translate("Crossword")}: ${own.about}` : translate("Crossword"); host.print?.(title, onPaper(document, play.game, translate, title)); }
  /** @param words {said, word, clue}[], with a clue or without  @param out what can't stand in a crossword  @returns whether it was made */
  async function lay({ words, out = [], about = "", paper = false }) {
    const mine = ++turn, english = (host.own ?? "en") === "en", pool = []; if (words.length < 3) { tell("Write at least three words.", "error"); return false; }
    for (const each of words) pool.push({ ...each, clue: each.clue || await clueFor(each, { look: english ? host.look : null, english, random: host.random, mix: letters => `${translate("Mixed up")}: ${letters}` }) });
    if (mine !== turn) return false; const left = play.make(pool, { about }); if (!left) { tell(TOO_FEW, "error"); return false; }
    const gone = [...out, ...left]; reveal(gone.length ? `${translate("No place was found for")} ${listed(gone)}.` : "", paper); return true;
  }
  /** Her model names the words first and then writes their clues, with an article in front of her where she may read one. */
  async function compose({ topic, size = "", paper = false }) {
    const mine = ++turn, have = play.own?.about.toLowerCase() === topic.toLowerCase() ? play.own.pool.map(each => each.word) : [], most = LAID[size] ?? LAID.usual, lost = () => mine !== turn;
    working(true); ui.write.focus({ preventScroll: true }); tell("She is choosing the words. This can take a minute.");
    const article = await host.about?.(topic).catch(() => null) ?? null; if (lost()) return; const source = article && { text: article.text.length > 1600 ? article.text.slice(0, article.text.lastIndexOf(". ", 1600) + 1) || article.text.slice(0, 1600) : article.text };
    let found = [], failed = ""; try {
      const first = await host.ask(wordsPrompt({ topic, source, have }), topic); if (lost()) return;
      if (first === null) failed = BUSY; else {
        const words = readWordList(first, { topic, have }); tell("She is writing the clues.");
        const second = words.length < FEWEST ? "" : await host.ask(cluesPrompt({ topic, words, source }), topic); if (lost()) return; if (second === null) failed = BUSY; else found = readClues(second, words);
      }
    } catch { if (lost()) return; failed = FAILED; }
    working(false); if (failed) return tell(failed, "error");
    const words = found.map(({ word, clue }) => ({ word, clue, said: word.charAt(0) + word.slice(1).toLowerCase() })); if (words.length < FEWEST || !play.make(words, { about: topic, most })) return tell(NOTHING, "error");
    reveal(article ? `${translate("Her model wrote the clues, with this article to read")}: ${article.title}.` : "Her model wrote the clues and can be wrong. You can change them.", paper);
  }
  function another() {
    if (!play.done && play.begun && !asked) { asked = true; return say("Your letters will be lost. Press New crossword again to start another."); }
    if (play.kind === "today") { play.choose("medium"); if (play.done) play.another(); } else play.another(); quiet(); draw(); ui.board.focus({ preventScroll: true });
  }

  const german = host.own === "de", bring = () => { const { words, out } = readWords(ui.list.value, { german }), { own } = play; void lay({ words, out, about: own && ui.list.value === asLines(own.pool) ? own.about : "" }); };
  ui.own.addEventListener("submit", event => {
    event.preventDefault(); if ("busy" in root.dataset) { halt(); return tell("Stopped."); } const topic = ui.subject.value.replace(/\s+/g, " ").trim(); if (!/\p{L}{2}/u.test(topic)) { tell("What should it be about?"); return ui.subject.focus(); } void compose({ topic });
  });
  ui.lay.addEventListener("click", bring); ui.change.addEventListener("click", change); ui.print.addEventListener("click", print);
  // CROSS-LIVE-1: the words cross while they are written, a moment after the last key.
  const trial = createTrial(ui.trial), clock = root.ownerDocument.defaultView; let soon = 0;
  function tryOut() { const mine = readWords(ui.list.value, { german }).words; trial((mine.length ? mine : readWords(ui.list.placeholder, { german }).words).map(each => each.word), !mine.length); }
  ui.list.addEventListener("input", () => { clock.clearTimeout(soon); soon = clock.setTimeout(tryOut, 350); });
  // A press leaves the focus on the board, so the keys go on working.
  root.addEventListener("mousedown", event => { if (!forming && event.target.closest("button")) event.preventDefault(); });
  ui.board.addEventListener("click", event => { const cell = event.target.closest(".cw-cell"), at = Number(cell?.dataset.at); if (cell && !play.done) choose(at, at === chosen); });
  ui.keys.addEventListener("click", event => { const name = event.target.closest("[data-key]")?.dataset.key; if (name === "Backspace") back(); else if (name) write(name); });
  root.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || forming || play.done) return; const { key } = event, button = event.target.closest?.("button");
    if (ARROWS[key]) { if (button) return; move(ARROWS[key]); } else if (/^[a-z]$/i.test(key)) write(key); else if (key === "Backspace" || key === "Delete") back();
    else if ((key === "Enter" || key === " ") && !button) { if (key === " ") choose(chosen, true); else step(event.shiftKey ? -1 : 1); } else return;
    event.preventDefault(); event.stopPropagation();
  });
  for (const tab of tabs) tab.addEventListener("click", () => { const kind = tab.dataset.cwKind; if (kind === OWN && forming) return; halt(); if (kind === OWN && !play.own) return change(); form(false); play.choose(kind); listing(false); quiet(); draw(); });
  ui.before.addEventListener("click", () => step(-1)); ui.next.addEventListener("click", () => step(1)); // Where the clues stand beside the board there is no list to open, so the clue turns to the other word.
  ui.all.addEventListener("click", () => { if ("listing" in root.dataset) listing(false); else if (root.ownerDocument.defaultView.getComputedStyle(ui.lists).display === "none") listing(true); else choose(chosen, true); });
  ui.letter.addEventListener("click", () => show(false)); ui.word.addEventListener("click", () => show(true)); ui.check.addEventListener("click", check);
  ui.fresh.addEventListener("click", another); ui.another.addEventListener("click", another);
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { halt(); quiet(); tell(); listing(false); });

  return {
    get isOpen() { return root.open; }, get kind() { return play?.kind ?? "today"; },
    /** What the crossword on the page is about, when it is about something. */
    get about() { return play?.kind === OWN ? play.own.about : ""; },
    /** Privacy deleted the crosswords: the next opening starts from what is stored then. */
    forget() { play = null; host.storage?.removeItem(CROSSWORD_KEY); },
    /* asked in English only */
    /** GAMES-REAL-1: what was said about the puzzle in the chat: {do, number, down, text}. @returns {string} what she says to it */
    does({ do: what, number, down, text = "", next = false }) {
      if (!root.open) this.open(); if (forming) return ui.told.textContent || "The crossword isn't made yet. Press Write it first.";
      const { game, done } = play, { words, letters } = game, open = words.filter(each => !isFull(each)), named = each => `${each.number} ${each.down ? "down" : "across"}`, clue = each => `${named(each)}, ${each.cells.length} letters: ${each.clue}`, gaps = letters.filter((letter, at) => game.full[at] && !letter).length;
      if (what === "won") return `${play.solved ? `You have solved ${play.solved === 1 ? "one crossword" : `${play.solved} crosswords`}.` : "None yet. This could be the first."}`;
      if (done && !/^(?:read|tell)$/.test(what)) return "This one is solved. Say “another one” for the next.";
      let meant = word; if (number) { const at = words.filter(each => each.number === number), one = down === undefined ? at : at.filter(each => each.down === down); if (!one.length) return at.length ? `There is no ${number} ${down ? "down" : "across"}, only ${named(at[0])}: ${at[0].clue}` : `There is no number ${number} in this one.`; if (one.length > 1 && what !== "read") return `Which one, ${number} across or ${number} down?`; if (one.length > 1) return one.map(clue).join("\n\n"); [meant] = one; if (!done) pick(meant); }
      if (what === "read") { if (next && !done) { step(1); meant = word; } return clue(meant); }
      if (what === "letter") { show(false); return `${clue(meant)}\n\nSo far: ${meant.cells.map(at => letters[at] || "_").join(" ")}`; }
      if (what === "tell") { if (!done) show(true); return `${named(meant)} is ${meant.word}.`; }
      if (what === "fill") {
        const said = text.toUpperCase().replace(/[^A-Z]/g, ""); if (said.length !== meant.word.length) return `${said} has ${said.length} letters, and ${named(meant)} needs ${meant.cells.length}.`;
        for (const [at, cell] of meant.cells.entries()) play.write(cell, said[at]); quiet(); after(); return play.done ? `That was the last one. You solved it.` : `I put ${said} in ${named(meant)}.`;
      }
      if (what === "check") { if (!play.begun) return "You haven't written anything yet. Say “give me a letter” and I help you start."; check(); return ui.said.textContent; }
      if (what === "left") return open.length ? `${open.length === 1 ? "One word is" : `${open.length} of the ${words.length} words are`} still open, ${gaps} ${gaps === 1 ? "letter" : "letters"} in all.` : "No square is empty, but something is not right yet. Say “check it” and I mark it.";
      if (what === "clear") { if (!play.begun) return "Nothing of yours is in it yet."; play.empty(); quiet(); draw(); return "All your letters are out."; }
      if (what === "reveal") { play.reveal(); quiet(); after(true); return "That is the whole solution. Say “another one” when you want to try the next."; }
      return null;
    },
    /* for every language */
    /** "Undo", said after a change or a new one of their own. @returns what she says */
    back() { if (!play) return ""; halt(); const done = play.back(); if (done) { form(false); if (root.open) { quiet(); draw(); } } return done ? "Your crossword from before is back." : "There is no other crossword to bring back."; },
    /** @param wish {kind, print}, {topic, size}, {words, out} or {own} from parseCrosswordRequest; {add} or {drop} of crosswordNext */
    open({ kind, topic, size, words, out, own, add, drop, again, print: paper } = {}) {
      play ??= createCrossword({ storage: host.storage, random: host.random, now: host.now }); halt(); form(false);
      if (topic || words || own || add || drop) {
        const mine = play.kind === OWN ? play.own : null, list = add ? [...mine?.pool ?? [], ...add] : drop ? (mine?.pool ?? []).filter(({ word: each }) => !drop.some(other => other.word === each)) : words;
        play.choose(play.kind); if (!root.open) root.showModal(); form(true, { subject: topic ?? "", list: own ? mine ? asLines(mine.pool) : "" : list ? list.map(each => each.clue ? `${each.said} - ${each.clue}` : each.said).join("\n") : "" });
        if (topic) void compose({ topic, size, paper }); else if (own) at(ui.list); else void lay({ words: list, out, about: add || drop ? mine?.about : "", paper }); return;
      }
      play.choose(kind); if (again) play.another();
      // Today's is done and nothing else was asked for: one of the others.
      if (play.done && !KINDS.includes(kind) && play.kind === "today") play.choose("medium"); if (play.done && play.kind !== "today") play.another();
      quiet(); listing(false); if (!root.open) root.showModal(); draw(); ui.board.focus({ preventScroll: true }); if (paper) print();
    },
  };
}
