/**
 * SUDOKU-1: the page. The board is one thing for the keyboard: the arrows move
 * in it, 1 to 9 write, N switches the small notes. A hint first lights up where
 * to look; pressed again, it does the step and says why.
 */
import { createSudoku, SUDOKU_KEY } from "./sudoku-game.mjs";
import { HOUSES, LEVELS, PEERS, colOf, numbersIn, rowOf } from "./sudoku-logic.mjs";
import { whereToLook, why } from "./sudoku-words.mjs";
import { winRain } from "./win.mjs";

const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

/** @param host.storage where games are kept  @param host.tone(name) a soft sound */
export function createSudokuView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-sudoku]")].map(node => [node.dataset.sudoku, node])), tabs = [...root.querySelectorAll("[data-sudoku-level]")];
  let play = null, chosen = 40, noting = false, hint = null, asked = false, fresh = -1;

  const cells = Array.from({ length: 81 }, (_, at) => {
    const cell = document.createElement("div"); cell.className = "sudoku-cell"; cell.id = `sudoku-${at}`; cell.dataset.at = at; cell.setAttribute("role", "gridcell"); return cell;
  });
  for (let row = 0; row < 9; row++) { const line = document.createElement("div"); line.className = "sudoku-row"; line.setAttribute("role", "row"); line.append(...cells.slice(row * 9, row * 9 + 9)); ui.board.append(line); }
  const pad = Array.from({ length: 9 }, (_, at) => {
    const key = document.createElement("button"), left = document.createElement("small"); left.setAttribute("aria-hidden", "true"); key.type = "button"; key.className = "sudoku-key"; key.dataset.number = at + 1; key.append(String(at + 1), left); return key;
  });
  ui.pad.prepend(...pad);

  const say = (text = "") => { ui.said.textContent = text; ui.rule.hidden = !!text; };
  const flag = (node, name, on) => { if (on) node.dataset[name] = ""; else delete node.dataset[name]; };
  function draw() {
    const { game, clashes, done } = play, value = game.values[chosen], lit = new Set(hint && hint.house !== undefined ? HOUSES[hint.house] : hint ? [hint.at] : []), peers = new Set(PEERS[chosen]);
    for (const [at, cell] of cells.entries()) {
      const number = game.values[at], notes = number ? [] : numbersIn(game.notes[at]), shown = number ? String(number) : notes.join(" ");
      if (cell.dataset.shown !== shown) {
        cell.dataset.shown = shown;
        if (number) { const mark = document.createElement("b"); mark.textContent = shown; cell.replaceChildren(mark); flag(cell, "new", !game.start[at] && fresh === at); } else if (!notes.length) cell.textContent = "";
        else { const small = document.createElement("span"); small.className = "sudoku-notes"; small.append(...notes.map(note => { const each = document.createElement("i"); each.textContent = note; each.style.gridArea = `${Math.ceil(note / 3)} / ${(note - 1) % 3 + 1}`; return each; })); cell.replaceChildren(small); }
      }
      flag(cell, "given", game.start[at]); flag(cell, "clash", clashes.has(at)); flag(cell, "lit", lit.has(at) && !done);
      flag(cell, "same", !done && number && number === value); flag(cell, "peer", !done && !hint && peers.has(at)); flag(cell, "chosen", !done && at === chosen);
      const name = `Row ${rowOf(at) + 1}, column ${colOf(at) + 1}: ${number || "empty"}`; if (cell.dataset.name !== name) { cell.dataset.name = name; cell.setAttribute("aria-label", name); }
      cell.setAttribute("aria-selected", String(at === chosen)); cell.setAttribute("aria-readonly", String(!!game.start[at]));
    }
    ui.board.setAttribute("aria-activedescendant", cells[chosen].id);
    for (const [at, key] of pad.entries()) { const left = 9 - game.values.filter(number => number === at + 1).length; key.lastChild.dataset.left = left > 0 ? left : ""; flag(key, "now", !done && value === at + 1); key.disabled = left <= 0 && !noting && value !== at + 1; key.setAttribute("aria-label", left > 0 ? `Number ${at + 1}: ${left} to place` : `Number ${at + 1}: all placed`); }
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.sudokuLevel === play.level));
    ui.notes.setAttribute("aria-pressed", String(noting)); flag(root, "noting", noting); ui.undo.disabled = !game.back.length; ui.clear.disabled = !!game.start[chosen] || !value && !game.notes[chosen];
    ui.hint.lastElementChild.textContent = !hint ? "Hint" : hint.kind === "wrong" ? "Take it out" : "Show me why";
    ui.keys.hidden = ui.far.hidden = done; ui.far.style.setProperty("--far-part", ((81 - game.values.filter(number => !number).length) / 81).toFixed(3)); ui.end.hidden = !done; ui.rule.hidden = done || !!ui.said.textContent; flag(root, "done", done);
    if (done) { const { solved } = play, { hints } = game; ui.stats.textContent = [hints === 1 ? "You used one hint." : hints ? `You used ${hints} hints.` : "You did it without a hint.", solved > 1 ? `You have solved ${solved} puzzles.` : ""].filter(Boolean).join(" "); }
  }
  /** Something was written: what a hint lit up is over, and the last number ends the game. */
  function after(given = false) {
    hint = null; asked = false; const { done, full } = play;
    if (done) { say(""); for (const [at, cell] of cells.entries()) cell.style.setProperty("--far", Math.max(Math.abs(rowOf(at) - rowOf(chosen)), Math.abs(colOf(at) - colOf(chosen)))); host.tone?.("answer"); }
    draw(); if (done) { ui.another.focus({ preventScroll: true }); if (!given) winRain(root, ui.end); }
    return { done, full };
  }
  /** A row, column or box that this square filled, with no number twice, sends a light out from it. */
  function shine() {
    const { game, clashes, done } = play, full = done ? [] : HOUSES.filter(house => house.includes(chosen) && house.every(at => game.values[at] && !clashes.has(at))), lit = new Set(full.flat());
    for (const [at, cell] of cells.entries()) { flag(cell, "full", false); if (lit.has(at)) cell.style.setProperty("--far", Math.max(Math.abs(rowOf(at) - rowOf(chosen)), Math.abs(colOf(at) - colOf(chosen)))); }
    if (lit.size) requestAnimationFrame(() => { for (const at of lit) flag(cells[at], "full", true); });
  }
  function choose(at) { chosen = at; if (asked) { asked = false; say(""); } draw(); }
  function write(number) {
    if (play.game.start[chosen]) return say("That number was there from the start. Choose an empty square.");
    if (noting && play.game.values[chosen]) return say("Erase the number first, then make notes.");
    fresh = chosen; if (!play.write(chosen, number, noting)) return;
    say(""); const { done, full } = after(); fresh = -1; if (!noting) shine(); if (full && !done) say("The board is full, but something does not fit yet. A hint shows where.");
  }
  const clear = () => { if (play.clear(chosen)) { say(""); after(); } }, undo = () => { if (play.undo()) { say(""); after(); } };
  function help() {
    if (play.done) return;
    if (!hint) { hint = play.hint(); if (hint.house === undefined) chosen = hint.at; say(whereToLook(hint)); return draw(); }
    const told = hint; chosen = fresh = told.at; play.follow(told); say(why(told)); const words = ui.said.textContent; const { done } = after(); fresh = -1; if (!done) { say(words); draw(); shine(); }
  }
  // The next puzzle of each level is made while this one is looked at.
  let coming = 0; const soon = () => { clearTimeout(coming); coming = setTimeout(() => { const mine = play; void mine?.prepare(() => root.open && play === mine); }, 900); };
  function another() {
    // A game that was begun is thrown away only on a second press.
    if (!play.done && play.begun && !asked) { asked = true; hint = null; draw(); return say("Your game will be lost. Press New puzzle again to start another."); }
    asked = false; hint = null; play.another(); chosen = 40; say(""); draw(); soon(); ui.board.focus({ preventScroll: true });
  }

  // A press leaves the focus on the board, so the keys go on working.
  root.addEventListener("mousedown", event => { if (event.target.closest("button")) event.preventDefault(); });
  ui.board.addEventListener("pointerdown", event => { const cell = event.target.closest(".sudoku-cell"); if (cell && !play.done) choose(Number(cell.dataset.at)); });
  ui.pad.addEventListener("click", event => { const key = event.target.closest("[data-number]"); if (key) write(Number(key.dataset.number)); });
  root.addEventListener("keydown", event => {
    if (event.altKey || event.isComposing || play.done) return; const { key } = event;
    if (event.ctrlKey || event.metaKey) { if (key.toLowerCase() === "z") { event.preventDefault(); event.stopPropagation(); undo(); } return; }
    const button = event.target.closest?.("button");
    if (ARROWS[key]) { if (button) return; const [down, right] = ARROWS[key]; choose((rowOf(chosen) + down + 9) % 9 * 9 + (colOf(chosen) + right + 9) % 9); }
    else if (/^[1-9]$/.test(key)) write(Number(key)); else if (["Backspace", "Delete", "0"].includes(key)) clear();
    else if (/^n$/i.test(key)) { noting = !noting; draw(); } else return;
    event.preventDefault(); event.stopPropagation();
  });
  for (const tab of tabs) tab.addEventListener("click", () => { play.choose(tab.dataset.sudokuLevel); hint = null; asked = false; chosen = 40; say(""); draw(); });
  ui.notes.addEventListener("click", () => { noting = !noting; draw(); });
  ui.undo.addEventListener("click", undo); ui.clear.addEventListener("click", clear); ui.hint.addEventListener("click", help);
  ui.fresh.addEventListener("click", another); ui.another.addEventListener("click", another);
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { hint = null; asked = false; say(""); });

  return {
    get isOpen() { return root.open; },
    get level() { return play?.level; },
    /** VIEW-NEXT-1: a hint, a step back or a new puzzle, asked for in the chat. @returns what the page says to it */
    asked({ do: what }) { if (!root.open) this.open(); if (what === "undo") { undo(); return "Taken back."; } if (what === "another") another(); else help(); return ui.said.textContent; },
    /* asked in English only */
    /** GAMES-REAL-1: what was said about the puzzle in the chat. @returns {string} what she says to it */
    does({ do: what, at, number, show }) {
      if (!root.open) this.open(); const { game } = play, place = spot => `row ${rowOf(spot) + 1}, column ${colOf(spot) + 1}`, left = game.values.filter(value => !value).length, go = spot => { chosen = spot; asked = false; };
      if (play.done && what === "restart") { another(); return "Here is a new one."; }
      if (play.done && what !== "won") return "This one is solved. Say “another one” for the next.";
      if (what === "check") { const { wrong } = play; if (!play.begun) return "You haven't written anything yet. Say “hint” and I show you where to begin."; return wrong ? `${wrong === 1 ? "One number is" : `${wrong} numbers are`} not right yet. Say “hint” and I show you ${wrong === 1 ? "which" : "one of them"}.` : `Everything is right so far. ${left === 1 ? "One square is" : `${left} squares are`} still empty.`; }
      if (what === "left") { if (!number) return `${left === 1 ? "One square is" : `${left} squares are`} still empty.`; const more = 9 - game.values.filter(value => value === number).length; return more > 0 ? `${more === 1 ? "One" : more} more ${number}${more === 1 ? "" : "s"} to place.` : `All the ${number}s are placed.`; }
      if (what === "won") { const { solved } = play; return `${solved ? `You have solved ${solved === 1 ? "one puzzle" : `${solved} puzzles`}.` : "None yet. This could be the first."}`; }
      if (what === "fix") { const off = game.values.flatMap((value, spot) => value && !game.start[spot] && value !== game.full[spot] ? [spot] : []); if (!off.length) return play.begun ? "There is nothing to fix. Everything is right so far." : "You haven't written anything yet."; for (const spot of off) play.clear(spot); say(""); after(); return off.length === 1 ? "One number was wrong. I took it out." : `${off.length} numbers were wrong. I took them out.`; }
      if (what === "restart") { if (!play.begun) return "Nothing of yours is on it yet."; play.restart(); say(""); after(); return "All your numbers are out. Say “undo” if you want them back."; }
      if (what === "reveal") { play.reveal(); say(""); after(true); return "I filled in the rest. Say “another one” when you want to try the next."; }
      if (what === "notes") { noting = show ?? !noting; draw(); return noting ? "Notes are on. What you type now stands small in the square." : "Notes are off. What you type now counts."; }
      if (what === "erase") { const spot = at ?? chosen; if (game.start[spot]) return at === undefined ? "Press the square with your number first, then say that again." : `The number in ${place(spot)} was there from the start.`; go(spot); if (!play.clear(spot)) { draw(); return "That square is empty already."; } say(""); after(); return `It is out of ${place(spot)}.`; }
      if (what === "put") { if (game.start[at]) return `${place(at).replace("r", "R")} had its number from the start: it is a ${game.values[at]}.`; go(at); if (game.values[at] !== number) { const was = noting; noting = false; write(number); noting = was; draw(); } return ui.said.textContent || `The ${number} is in ${place(at)}.`; }
      if (what === "tell") { if (game.values[at] === game.full[at]) return `A ${game.full[at]} is there already.`; go(at); draw(); return `A ${game.full[at]} goes into ${place(at)}. Say “put it in” and I write it there.`; }
      return null;
    },
    /* for every language */
    /** Privacy deleted the games: the next opening starts from what is stored then. */
    forget() { play = null; host.storage?.removeItem(SUDOKU_KEY); },
    /** @param wish {level} from parseSudokuRequest */
    open({ level } = {}) {
      play ??= createSudoku({ storage: host.storage, random: host.random });
      if (LEVELS.includes(level)) play.choose(level); if (play.done) play.another();
      hint = null; asked = false; say(""); if (!root.open) root.showModal(); draw(); ui.board.focus({ preventScroll: true }); soon();
    },
  };
}
