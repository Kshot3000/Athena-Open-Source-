/**
 * CROSSWORD-1: the page. The board is one thing for the keyboard: letters
 * write, the arrows move, Space turns between across and down, Enter goes to
 * the next clue. On a screen for fingers the page has its own letters, so the
 * phone's keyboard never covers the board.
 */
import { CROSSWORD_KEY, KINDS, createCrossword } from "./crossword-game.mjs";

const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"], ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

/** @param host.storage where crosswords are kept  @param host.tone(name) a soft sound  @param host.now() the date */
export function createCrosswordView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-cw]")].map(node => [node.dataset.cw, node])), tabs = [...root.querySelectorAll("[data-cw-kind]")];
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const flag = (node, name, on) => { if (on) node.dataset[name] = ""; else delete node.dataset[name]; };
  let play = null, drawn = null, cells = [], lines = new Map(), chosen = 0, word = null, asked = false, fresh = -1;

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
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.cwKind === play.kind));
    ui.fresh.hidden = play.kind === "today"; ui.letter.disabled = game.letters[chosen] === game.full[chosen] && game.shown.has(chosen); ui.word.disabled = word.cells.every(at => game.shown.has(at)); ui.check.disabled = !play.begun;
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
  function after() {
    const { done, full, game } = play; asked = false; if (done) { listing(false); for (const [at, cell] of cells.entries()) cell.style.setProperty("--far", Math.abs(Math.floor(at / game.cols) - Math.floor(chosen / game.cols)) + Math.abs(at % game.cols - chosen % game.cols)); host.tone?.("answer"); }
    draw(); fresh = -1; if (done) ui.another.focus({ preventScroll: true }); else if (full) say("The crossword is full, but something is not right yet. Check letters shows where.");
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
  function another() {
    if (!play.done && play.begun && !asked) { asked = true; return say("Your letters will be lost. Press New crossword again to start another."); }
    if (play.kind === "today") { play.choose("medium"); if (play.done) play.another(); } else play.another(); quiet(); draw(); ui.board.focus({ preventScroll: true });
  }

  // A press leaves the focus on the board, so the keys go on working.
  root.addEventListener("mousedown", event => { if (event.target.closest("button")) event.preventDefault(); });
  ui.board.addEventListener("click", event => { const cell = event.target.closest(".cw-cell"), at = Number(cell?.dataset.at); if (cell && !play.done) choose(at, at === chosen); });
  ui.keys.addEventListener("click", event => { const name = event.target.closest("[data-key]")?.dataset.key; if (name === "Backspace") back(); else if (name) write(name); });
  root.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || play.done) return; const { key } = event, button = event.target.closest?.("button");
    if (ARROWS[key]) { if (button) return; move(ARROWS[key]); } else if (/^[a-z]$/i.test(key)) write(key); else if (key === "Backspace" || key === "Delete") back();
    else if ((key === "Enter" || key === " ") && !button) { if (key === " ") choose(chosen, true); else step(event.shiftKey ? -1 : 1); } else return;
    event.preventDefault(); event.stopPropagation();
  });
  for (const tab of tabs) tab.addEventListener("click", () => { play.choose(tab.dataset.cwKind); listing(false); quiet(); draw(); });
  ui.before.addEventListener("click", () => step(-1)); ui.next.addEventListener("click", () => step(1)); // Where the clues stand beside the board there is no list to open, so the clue turns to the other word.
  ui.all.addEventListener("click", () => { if ("listing" in root.dataset) listing(false); else if (root.ownerDocument.defaultView.getComputedStyle(ui.lists).display === "none") listing(true); else choose(chosen, true); });
  ui.letter.addEventListener("click", () => show(false)); ui.word.addEventListener("click", () => show(true)); ui.check.addEventListener("click", check);
  ui.fresh.addEventListener("click", another); ui.another.addEventListener("click", another);
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { quiet(); listing(false); });

  return {
    get isOpen() { return root.open; }, get kind() { return play?.kind ?? "today"; },
    /** Privacy deleted the crosswords: the next opening starts from what is stored then. */
    forget() { play = null; host.storage?.removeItem(CROSSWORD_KEY); },
    /** @param wish {kind} from parseCrosswordRequest */
    open({ kind } = {}) {
      play ??= createCrossword({ storage: host.storage, random: host.random, now: host.now }); play.choose(kind);
      // Today's is done and nothing else was asked for: one of the others.
      if (play.done && !KINDS.includes(kind) && play.kind === "today") play.choose("medium"); if (play.done && play.kind !== "today") play.another();
      quiet(); listing(false); if (!root.open) root.showModal(); draw(); ui.board.focus({ preventScroll: true });
    },
  };
}
