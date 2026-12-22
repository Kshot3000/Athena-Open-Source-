/**
 * CHESS-1: the "Chess" view. The board, the moves so far, and Athena
 * across the table. Works offline; no language model picks her moves.
 */
import { PIECES, STORE_KEY, STRENGTHS, afterMine, bookMove, captured, ending, hintWords, moveWords, newGame, openingName, readMove, readSaved, strength, whoIsAhead } from "./chess-source.mjs";
import { createChessScene } from "./chess-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";

export function createChess(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "form", "say", "status", "words", "facts", "moves", "strength", "side", "ask", "promote", "hint", "back", "fresh", "above", "close"].map(name => [name, root.querySelector(`[data-chess="${name}"]`)]));
  let game = newGame(), you = "w", level = "easy", scene = null, pending = null, chosen = null, turnId = 0, thinking = false, above = false, helper = null, asks = 0, hinted = null, waiting = null;

  ui.strength.replaceChildren(...STRENGTHS.map(s => { const o = make("option", "", s.name); o.value = s.id; return o; }));
  try { const saved = readSaved(host.storage?.getItem(STORE_KEY)); if (saved) ({ game, you, strength: level } = saved); } catch { /* Storage can be off. */ }
  const save = () => { try { host.storage?.setItem(STORE_KEY, JSON.stringify({ moves: game.history(), you, strength: level })); } catch { /* The game still plays. */ } };
  const position = () => game.board().flat().filter(Boolean), last = () => game.history({ verbose: true }).at(-1), yours = () => game.turn() === you && !game.isGameOver();

  // --- Finding her move, off the main thread where that is possible.
  function ask(options) {
    const direct = () => import("./chess-worker.mjs").then(m => m.search(options)); if (helper === false) return direct();
    try { helper ??= new Worker(new URL("./chess-worker.mjs", import.meta.url), { type: "module" }); } catch { helper = false; return direct(); }
    const id = ++asks, worker = helper; return new Promise((done, fail) => { const over = () => { worker.removeEventListener("message", heard); worker.removeEventListener("error", broke); }, heard = ({ data }) => { if (data.id !== id) return; over(); data.error ? fail(new Error(data.error)) : done(data.move); }, broke = () => { over(); if (helper === worker) helper = false; worker.terminate(); direct().then(done, fail); }; worker.addEventListener("message", heard); worker.addEventListener("error", broke); worker.postMessage({ id, ...options }); });
  }

  function openScene() { pending ??= takeBack(ui.canvas).then(() => createChessScene(ui.canvas, { phone: host.phone, onSquare: tap })).then(made => { scene = made; panels(); lay(); if (above) scene.look(true); wake(); }).catch(() => { root.dataset.scene = "off"; }); }
  function wake() { if (scene && root.open) scene.start({ motion: host.motion, voice: host.voiceLevel }); }
  function panels() { const wide = root.clientWidth > 760; scene?.setPanels(wide ? { left: 20, right: root.querySelector(".pulse-info").offsetWidth + 30, top: 84, bottom: 84 } : { left: 0, right: 0, top: 4, bottom: 4 }); }
  function lay() { scene?.sit(you); scene?.set(position(), captured(game)); lights(); }
  function lights() {
    const list = [], was = last(); if (was) list.push(["last", was.from], ["last", was.to]); if (game.isCheck()) list.push(["check", position().find(p => p.type === "k" && p.color === game.turn()).square]);
    if (chosen) { list.push(["chosen", chosen]); for (const m of new Map(game.moves({ square: chosen, verbose: true }).map(m => [m.to, m])).values()) list.push([m.captured ? "take" : "to", m.to]); } else if (hinted) list.push(["hint", hinted.from], ["hint", hinted.to]); scene?.light(list);
  }

  /** Her words stay beside her picture until she says something else. */
  function say(text, { aloud = host.autoSpeak() } = {}) { ui.words.textContent = text; if (aloud) void host.speak(text); }
  function render() {
    const end = ending(game, you), history = game.history(), name = openingName(history); ui.status.textContent = end ? { won: "You win", lost: "Athena wins", drawn: "A draw" }[end.result] : thinking ? "Athena is thinking" : game.isCheck() ? "You are in check" : "Your move";
    ui.facts.replaceChildren(...[whoIsAhead(game, you), name].filter(Boolean).map(text => make("li", "", text))); const rows = []; for (let i = 0; i < history.length; i += 2) { const row = make("li"); row.append(make("span", "", history[i]), make("span", "", history[i + 1] ?? "")); rows.push(row); } ui.moves.replaceChildren(...rows); ui.moves.scrollTop = ui.moves.scrollHeight;
    ui.strength.value = level; for (const node of ui.side.querySelectorAll("button")) node.setAttribute("aria-pressed", String(node.dataset.side === you)); ui.hint.disabled = !yours() || thinking; ui.back.disabled = !history.some((_, i) => i % 2 === (you === "w" ? 0 : 1)); ui.above.setAttribute("aria-pressed", String(above));
  }

  async function play(move) {
    const mover = move.color; chosen = hinted = null; const before = openingName(game.history()); const made = game.move({ from: move.from, to: move.to, promotion: move.promotion }); save(); ui.promote.hidden = true; scene?.light([]);
    const rook = made.san.startsWith("O-O") ? made.san.startsWith("O-O-O") ? { from: `a${made.from[1]}`, to: `d${made.from[1]}` } : { from: `h${made.from[1]}`, to: `f${made.from[1]}` } : null, taken = made.captured ? made.isEnPassant() ? made.to[0] + made.from[1] : made.to : null; thinking = mover === you && !game.isGameOver(); render(); lights();
    const settled = scene ? scene.move({ from: made.from, to: made.to, piece: made.piece, color: made.color, taken, rook, promotion: made.promotion }) : Promise.resolve(); const name = openingName(game.history()), fresh = name && name !== before ? name : null;
    if (mover !== you) { thinking = false; scene?.think(false); render(); say(afterMine(game, made, you, { newOpening: fresh })); return; } if (game.isGameOver()) { say(ending(game, you).text); return; } await reply(settled);
  }
  async function reply(settled = Promise.resolve()) {
    const mine = turnId, { level: depth, randomness } = strength(level); thinking = true; scene?.think(true); render();
    try { const book = level === "gentle" ? null : bookMove(game), [found] = await Promise.all([book ?? ask({ fen: game.fen(), level: depth, randomness }), settled]); if (mine !== turnId || !root.open) return; const legal = game.moves({ verbose: true }).filter(m => m.from === found.from && m.to === found.to); const move = legal.find(m => !m.promotion || m.promotion === "q"); if (!move) throw new Error("no such move"); await play(move); }
    catch { if (mine !== turnId) return; thinking = false; scene?.think(false); render(); say("Something went wrong while I was working out my move. Take back your move and try again.", { aloud: false }); }
  }
  /** A tap on the board: pick a piece up, or put it down. */
  function tap({ ground, piece }) {
    if (!yours() || thinking || scene.busy) return; const targets = chosen ? game.moves({ square: chosen, verbose: true }) : [], hit = [piece, ground].find(s => s && targets.some(m => m.to === s));
    if (hit) { const fits = targets.filter(m => m.to === hit); if (fits.length > 1) return choose(fits); void play(fits[0]); return; } // A stuck piece in front of one that can move is probably not the one meant.
    const own = [piece, ground].filter(s => s && game.get(s)?.color === you), mine = own.find(s => game.moves({ square: s }).length) ?? own[0]; ui.promote.hidden = true; hinted = null; chosen = mine && mine !== chosen ? mine : null;
    if (chosen && !game.moves({ square: chosen }).length) { say(game.isCheck() ? `Your ${PIECES[game.get(chosen).type]} can't get you out of check.` : `Your ${PIECES[game.get(chosen).type]} on ${chosen} has nowhere to go just now.`, { aloud: false }); chosen = null; } lights();
  }
  function choose(fits) { waiting = fits; ui.promote.replaceChildren(make("span", "", "Make it a"), ...["q", "r", "b", "n"].map(p => button(PIECES[p], () => { const move = waiting?.find(m => m.promotion === p); waiting = null; ui.promote.hidden = true; if (move) void play(move); }))); ui.promote.hidden = false; ui.promote.querySelector("button").focus(); }
  function stopThinking() { turnId++; thinking = false; scene?.think(false); chosen = hinted = waiting = null; ui.promote.hidden = true; }
  function fresh({ side = you, tell = true } = {}) { stopThinking(); you = side; game = newGame(); save(); lay(); render(); const words = firstWords(); if (tell) say(words); if (!yours()) void reply(); return words; }
  const firstWords = () => you === "w" ? "The board is set. You have the white pieces, so you move first." : "The board is set. You have the black pieces, so I move first.";
  function back() { stopThinking(); if (game.turn() !== you || game.isGameOver() && last()?.color === you) game.undo(); else { game.undo(); game.undo(); } if (game.turn() !== you && game.history().length) game.undo(); save(); lay(); render(); say("Your move is back. Try something else.", { aloud: false }); if (!yours() && !game.isGameOver()) void reply(); }
  async function hint() { if (!yours() || thinking) return; const mine = turnId; ui.hint.disabled = true; try { const found = await ask({ fen: game.fen(), level: 4, randomness: 0 }); if (mine !== turnId || !yours() || thinking) return; chosen = null; hinted = found; lights(); say(hintWords(game, found)); } catch { say("I could not work out a hint just now.", { aloud: false }); } finally { render(); } }

  /** Open on a request from parseChessRequest; returns the words that stay
   * in the conversation. */
  function open(request = {}) {
    if (!root.open) root.showModal(); openScene(); if (request.strength) level = request.strength; const started = game.history().length > 0, over = game.isGameOver(); let words;
    if (request.fresh || over || request.side && request.side !== you || !started) words = fresh({ side: request.side ?? you, tell: false }); else { words = `Here is our game, just as we left it. ${yours() ? "It is your move." : "It is my move."}`; lay(); render(); if (!yours()) void reply(); } save(); panels(); wake(); if (yours()) say(words); return words;
  }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => { e.preventDefault(); const words = ui.say.value; if (!words.trim()) return; if (!yours() || thinking || scene?.busy) { say(game.isGameOver() ? "This game is over. Start a new one to play on." : "One moment, it is my move.", { aloud: false }); return; } const read = readMove(game, words); if (read?.move) { ui.say.value = ""; if (host.phone) ui.say.blur(); void play(read.move); } else say(read?.problem ?? "I did not catch a move in that. Try e4, or knight to f3.", { aloud: false }); });
  ui.strength.addEventListener("change", () => { level = strength(ui.strength.value).id; save(); }); ui.side.replaceChildren(...[["w", "White"], ["b", "Black"]].map(([id, name]) => { const node = button(name, () => { if (id !== you) fresh({ side: id }); }); node.dataset.side = id; return node; }));
  ui.hint.addEventListener("click", () => void hint()); ui.back.addEventListener("click", back); ui.fresh.addEventListener("click", () => fresh()); ui.above.addEventListener("click", () => { above = !above; scene?.look(above); render(); }); ui.close.addEventListener("click", close);
  ui.ask.addEventListener("click", () => { const moves = game.pgn({ maxWidth: 0 }).replace(/^\[.*\]\s*/gm, "").replace(/\s*\*\s*$/, "").trim(); close(); host.draft(moves ? `Here is our chess game. I have ${you === "w" ? "white" : "black"}. What do you think of it?\n${moves}` : "How should I start a game of chess?"); });
  root.addEventListener("cancel", e => { if (chosen || !ui.promote.hidden) { e.preventDefault(); chosen = waiting = null; ui.promote.hidden = true; lights(); } });
  root.addEventListener("keydown", e => { if (/^(?:INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || !scene) return; const by = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key]; if (by) { scene.swing(...by); e.preventDefault(); } });
  root.addEventListener("close", () => { stopThinking(); if (helper) helper.terminate(); helper = helper === false ? false : null; host.hush(); scene?.stop(); });
  addEventListener("resize", panels);
  /** Put the pieces back, before the kept game is deleted. */
  function forget() { stopThinking(); game = newGame(); lay(); render(); }
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = null; return true; });
  return Object.freeze({ open, close, tap, forget, get isOpen() { return root.open; }, get game() { return game; }, get scene() { return scene; }, get thinking() { return thinking; } });
}
