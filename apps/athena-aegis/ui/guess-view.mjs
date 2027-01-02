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
    /* asked in English only */
    /** GAMES-REAL-1: what was said about the word in the chat: {do, letter}. @returns {string} what she says to it; the word itself only once it is over */
    async does({ do: what, letter = "", word: tries = "" }) {
      if (!root.open) this.open();
      if (what === "try") {
        if (over(play.game)) return `This one is over. The word was ${play.game.word.toUpperCase()}. Say “another one” for the next.`; const before = play.game.tries.length; typed = tries.slice(0, play.game.word.length); draw(); await enter(); const { game } = play; if (game.tries.length === before) { const { said } = ui; return said.textContent || "I could not try that one."; }
        if (solved(game)) return `Yes! ${game.word.toUpperCase()} is the word. You found it ${before ? `in ${before + 1} tries` : "at the first try"}.`; if (over(game)) return `${tries.toUpperCase()} isn't it, and that was the last try. The word was ${game.word.toUpperCase()}.`;
        const told = marks(game.word, tries), of = mark => [...new Set([...tries].filter((_, at) => told[at] === mark))].map(each => each.toUpperCase()), list = all => all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`, [right, near] = [of("right"), of("near")];
        return `${tries.toUpperCase()}: ${[right.length && `${list(right)} ${right.length > 1 ? "are in their places" : "is in its place"}.`, near.length && `${list(near)} ${near.length > 1 ? "are" : "is"} in the word, but elsewhere.`].filter(Boolean).join(" ") || "none of these letters is in it."} ${TRIES - before - 1 === 1 ? "One try" : `${TRIES - before - 1} tries`} left.`;
      }
      const { game } = play, best = known(game), all = [..."abcdefghijklmnopqrstuvwxyz"], of = mark => all.filter(each => best[each] === mark).map(each => each.toUpperCase()).join(", "), left = TRIES - game.tries.length, ended = over(game), word = game.word.toUpperCase();
      if (what === "won") { const { played, found, days } = play.stats; return played ? `You have found ${found} of ${played} words.${days > 1 ? ` The word of the day ${days} days in a row.` : ""}` : "This is your first word."; }
      if (ended) return what === "has" ? `The word was ${word}.` : `This one is over. The word was ${word}. Say “another one” for the next.`;
      if (what === "has") { const mark = best[letter], big = letter.toUpperCase(); return mark ? mark === "no" ? `No, there is no ${big} in it.` : mark === "near" ? `Yes, ${big} is in it, but not where you tried it.` : `Yes, ${big} is in it, and you have its place.` : `I can't tell you that before you try it. Say a word of ${game.word.length} letters with ${/^[aefhilmnorsx]$/.test(letter) ? "an" : "a"} ${big} in it.`; }
      if (what === "left") return `${left === 1 ? "One try" : `${left} tries`} left.`;
      if (!game.tries.length) return what === "letters" ? "You haven't tried a word yet, so every letter is still open." : `You have all six tries. Say any word of ${game.word.length} letters to begin.`;
      const placed = [...game.word].map((each, at) => game.tries.some(tried => tried[at] === each) || game.hint === at ? each.toUpperCase() : "_").join(" "), tell = [`So far: ${placed}`, of("near") && `In the word, but elsewhere: ${of("near")}`, of("no") && `Not in it: ${of("no")}`].filter(Boolean);
      return what === "letters" ? `Not tried yet: ${all.filter(each => !best[each]).map(each => each.toUpperCase()).join(", ")}.\n\n${tell.join("\n\n")}` : `${tell.join("\n\n")}\n\n${left === 1 ? "One try" : `${left} tries`} left.`;
    },
    /* for every language */
    /** @param wish {kind} from parseGuessRequest, {word} somebody said as a guess, or {skip} for another word */
    open({ kind, word, skip } = {}) {
      play ??= createGuess({ storage: host.storage, book: host.book, now: host.now });
      if (KINDS.includes(kind)) play.choose(kind); if (skip) play.skip();
      typed = ""; if (!root.open) root.showModal(); draw(); ui.board.focus({ preventScroll: true });
      if (word && !over(play.game)) { typed = word.slice(0, play.game.word.length); draw(); void enter(); }
    },
  };
}
