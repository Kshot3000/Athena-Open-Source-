/**
 * GUESS-WORD-1: the page of the game. Each letter is a small orb: gold in its
 * place, a blue ring when it belongs elsewhere, dark when it is not in the
 * word. Typed on the keys of the page or of the computer.
 */
import { GUESS_KEY, KINDS, TRIES, createGuess, known, marks, meaningOf, over, shareText, solved } from "./guess-game.mjs";
import { winRain } from "./win.mjs";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const TELLS = { right: "in its place", near: "in the word, elsewhere", no: "not in the word" };

/**
 * @param host.book the dictionary of the app
 * @param host.copy(text) resolves to whether it is on the clipboard
 * @param host.look(word) opens the dictionary at it; null where there is none
 */
export function createGuessView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-guess]")].map(node => [node.dataset.guess, node])), tabs = [...root.querySelectorAll("[data-guess-kind]")];
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  let play = null, typed = "", busy = false, turn = 0, saying = 0, shown = "";

  function say(text, tone = "") { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; ui.key.hidden = !!text; if (text && tone !== "stay") saying = setTimeout(() => say(""), 5000); }
  const key = (name, text, label) => { const node = make("button", "guess-key", text); node.type = "button"; node.dataset.key = name; if (label) node.setAttribute("aria-label", label); return node; };
  for (const [at, letters] of ROWS.entries()) {
    const row = make("div", "guess-row"); row.append(...[...letters].map(letter => key(letter, letter.toUpperCase())));
    if (at === 2) { row.prepend(key("Enter", "Enter")); row.append(key("Backspace", "⌫", "Take back a letter")); }
    ui.keys.append(row);
  }
  const keys = new Map([...ui.keys.querySelectorAll("[data-key]")].map(node => [node.dataset.key, node]));

  /** @param fresh the row whose marks turn up now */
  function draw(fresh = -1) {
    const { game } = play, letters = game.word.length, ended = over(game), rows = [];
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.guessKind === play.kind));
    root.style.setProperty("--letters", letters);
    for (let at = 0; at < TRIES; at++) {
      const row = make("div", "guess-line"), tried = game.tries[at], now = at === game.tries.length && !ended, told = tried ? marks(game.word, tried) : []; row.setAttribute("role", "listitem");
      row.dataset.won = String(tried === game.word); row.dataset.now = String(now); if (at === fresh) row.dataset.fresh = "";
      const line = tried ?? (now ? typed : ""); row.setAttribute("aria-label", line ? line.toUpperCase().split("").join(" ") : `${at + 1} / ${TRIES}`);
      for (let place = 0; place < letters; place++) {
        const orb = make("span", "guess-orb"), letter = line[place] ?? ""; orb.style.setProperty("--at", place); orb.setAttribute("aria-hidden", "true"); if (told[place]) orb.dataset.mark = told[place];
        // The letter of the hint stands there, pale, until one is typed over it.
        if (!letter && now && game.hint === place) { orb.textContent = game.word[place].toUpperCase(); orb.dataset.hint = ""; } else { orb.textContent = letter.toUpperCase(); if (letter && now) orb.dataset.typed = ""; }
        row.append(orb);
      }
      rows.push(row);
    }
    ui.board.replaceChildren(...rows); ui.board.translate = false;
    const best = known(game); for (const [name, node] of keys) if (name.length === 1) { node.dataset.mark = best[name] ?? ""; node.setAttribute("aria-label", best[name] ? `${name.toUpperCase()}, ${TELLS[best[name]]}` : name.toUpperCase()); }
    ui.keys.hidden = ended; ui.end.hidden = !ended; ui.hint.hidden = ended; ui.hint.disabled = game.hint !== null; root.dataset.ended = String(ended); shown = game.word + (game.date ?? "");
    if (ended) void end(game);
  }
  async function end(game) {
    const mine = ++turn, { played, found, days } = play.stats, won = solved(game), tries = game.tries.length;
    ui.title.textContent = !won ? "The word was" : tries === 1 ? "You found it at the first try" : `You found it in ${tries} tries`;
    ui.word.textContent = game.word.toUpperCase(); ui.means.textContent = "";
    ui.stats.textContent = [play.kind === "day" && won && days > 1 ? `That is ${days} days in a row.` : "", played === 1 ? "" : `You have found ${found} of ${played} words.`, play.kind === "day" ? "A new word comes tomorrow." : ""].filter(Boolean).join(" ");
    const book = await host.book.find(game.word).catch(() => null); if (mine === turn && root.open) ui.means.textContent = meaningOf(book);
  }
  function spoken(game) { const tried = game.tries.at(-1), told = marks(game.word, tried); ui.told.textContent = [...tried].map((letter, at) => `${letter.toUpperCase()} ${TELLS[told[at]]}`).join(", "); }
  function nudge() { const row = ui.board.children[play.game.tries.length]; if (!row) return; delete row.dataset.shake; void row.offsetWidth; row.dataset.shake = ""; }

  async function enter() {
    if (busy) return; busy = true; const { kind } = play, held = typed; let how;
    try { how = await play.guess(held); } catch { how = "broken"; } finally { busy = false; }
    // Another word was chosen, or the page closed, while the dictionary was read.
    if (!root.open || play.kind !== kind) return;
    if (how === "taken") { const { game } = play; typed = ""; say(""); draw(game.tries.length - 1); spoken(game); if (over(game)) ui.another.focus({ preventScroll: true }); if (solved(game)) setTimeout(() => { if (root.open && play.game === game) winRain(root, ui.board); }, 1300); return; }
    if (how === "over") return draw();
    say({ short: "Not enough letters.", again: "You tried that one already.", unknown: "That is not in my dictionary. Try another word.", broken: "The dictionary did not load. Close this page and open it again." }[how], how === "broken" ? "error" : ""); nudge();
  }
  function press(name) {
    const { game } = play; if (over(game) || busy) return;
    // Midnight went by on the open page.
    if (shown !== game.word + (game.date ?? "")) { typed = ""; draw(); }
    if (name === "Enter") return void enter();
    if (name === "Backspace") typed = typed.slice(0, -1); else if (typed.length < game.word.length) typed += name;
    say(""); draw();
  }

  // A press leaves the focus where it was, so Enter on the computer's keys is never a second press.
  root.addEventListener("mousedown", event => { if (event.target.closest("button")) event.preventDefault(); });
  ui.keys.addEventListener("click", event => { const name = event.target.closest("[data-key]")?.dataset.key; if (name) press(name); });
  root.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return; const button = event.target.closest?.("button");
    const name = /^[a-z]$/i.test(event.key) ? event.key.toLowerCase() : ["Enter", "Backspace"].includes(event.key) ? event.key : ""; if (!name || name === "Enter" && button) return;
    event.preventDefault(); event.stopPropagation(); press(name);
  });
  for (const tab of tabs) tab.addEventListener("click", () => { play.choose(tab.dataset.guessKind); typed = ""; say(""); ui.told.textContent = ""; draw(); });
  ui.hint.addEventListener("click", () => { const hint = play.hint(); if (!hint) return; typed = ""; draw(); say(`Letter ${hint.at + 1} is ${hint.letter.toUpperCase()}.`); });
  ui.another.addEventListener("click", () => { play.another(); typed = ""; say(""); ui.told.textContent = ""; draw(); ui.board.focus({ preventScroll: true }); });
  ui.copy.addEventListener("click", async () => {
    const { game } = play, done = await host.copy(`Athena, ${game.date ?? "Guess the word"}: ${solved(game) ? game.tries.length : "X"}/${TRIES}\n${shareText(game)}`);
    say(done ? "Copied, without the word. Paste it to a friend." : "This device did not allow copying.", done ? "" : "error");
  });
  ui.look.hidden = !host.look; ui.look.addEventListener("click", () => { const { word } = play.game; root.close(); host.look(word); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { turn++; typed = ""; ui.told.textContent = ""; say(""); });

  return {
    get isOpen() { return root.open; },
    /** Privacy deleted the games: the next opening starts from what is stored then. */
    forget() { play = null; host.storage?.removeItem(GUESS_KEY); },
    get letters() { return play?.game.word.length ?? 5; }, get word() { return play?.game.word ?? ""; },
    /** @param wish {kind} from parseGuessRequest, {word} somebody said as a guess, or {skip} for another word */
    open({ kind, word, skip } = {}) {
      play ??= createGuess({ storage: host.storage, book: host.book, now: host.now });
      if (KINDS.includes(kind)) play.choose(kind); if (skip) play.skip();
      typed = ""; if (!root.open) root.showModal(); draw(); ui.board.focus({ preventScroll: true });
      if (word && !over(play.game)) { typed = word.slice(0, play.game.word.length); draw(); void enter(); }
    },
  };
}
