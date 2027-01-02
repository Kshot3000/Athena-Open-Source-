/**
 * CHESS-2: the "Chess" view. Three things to do at one board: play Athena or
 * someone beside you, solve puzzles, and look back over a game. All of it
 * works offline; no language model picks a move or judges one.
 */
import { PIECES, STORE_KEY, STRENGTHS, afterMine, bookMove, captured, dangerWords, ending, hintWords, loose, newGame, openingName, otherStrength, readMove, readSaved, sideWords, strength, whoIsAhead } from "./chess-source.mjs";
import { IDEAS, PUZZLE_KEY, colourName, expected, isRight, parsePuzzleRequest, pickPuzzle, puzzleHint, readProgress, readPuzzles, scored, setPuzzle, solvedWords, task } from "./chess-puzzles.mjs";
import { curveOf, gameWords, moveNote, parseReviewRequest, readGame, readMoves, tally, tallyWords, turningPoint } from "./chess-review.mjs";
import { createChessScene } from "./chess-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { beneath, beside } from "./view-frame.mjs";

const PARTS = ["canvas", "form", "say", "modes", "status", "words", "facts", "moves", "strength", "side", "idea", "ask", "promote", "hint", "back", "fresh", "above", "danger", "close", "show", "next", "curve", "line", "area", "marks", "at", "first", "before", "after", "last", "turning", "from"];
const wait = ms => new Promise(done => setTimeout(done, ms));

export function createChess(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(PARTS.map(name => [name, root.querySelector(`[data-chess="${name}"]`)]));
  // `game` is the one that is kept. A puzzle and a look back have their own.
  let mode = "game", game = newGame(), you = "w", level = "easy", past = null, puzzle = null, review = null, book = null, progress = readProgress(null);
  let scene = null, pending = null, chosen = null, turnId = 0, thinking = false, above = false, turned = false, inChat = false, danger = false, helper = null, asks = 0, hinted = null, waiting = null, flash = null, line = [];

  const option = (value, text) => { const o = make("option", "", text); o.value = value; return o; };
  ui.strength.replaceChildren(...STRENGTHS.map(s => option(s.id, s.name))); ui.idea.replaceChildren(option("", "A mix of everything"), ...Object.entries(IDEAS).map(([id, { name }]) => option(id, name)));
  const read = key => { try { return host.storage?.getItem(key) ?? null; } catch { return null; } }, write = (key, value) => { try { host.storage?.setItem(key, JSON.stringify(value)); } catch { /* It still plays. */ } };
  { const saved = readSaved(read(STORE_KEY)); if (saved) ({ game, you, strength: level, past } = saved); progress = readProgress(read(PUZZLE_KEY)); }
  const save = () => write(STORE_KEY, { moves: game.history(), you, strength: level, ...(past ? { past: { moves: past.game.history(), you: past.you } } : {}) });
  /** What a look back is about: this game, or the one before while this one has hardly begun. */
  const latest = () => game.history().length > 3 || !past ? { game, you } : past;
  /** The game on the board now, and who may move in it. */
  const board = () => mode === "puzzle" && puzzle ? puzzle.game : mode === "review" && review ? review.game : game, position = () => board().board().flat().filter(Boolean), who = () => mode === "review" && review ? review.you : you, near = () => mode === "puzzle" && puzzle ? puzzle.you : who() === "both" ? "w" : who(), seat = () => turned ? near() === "w" ? "b" : "w" : near();
  const yours = () => mode === "review" ? false : mode === "puzzle" ? Boolean(puzzle) && !puzzle.over && puzzle.game.turn() === puzzle.you : (you === "both" || game.turn() === you) && !game.isGameOver(), ready = () => yours() && !thinking;
  /** Goes to the end of a chain that belongs to what was on the board before. */
  const still = mine => mine === turnId && root.open;

  // --- The engine, off the main thread where that is possible.
  function ask(options) {
    const direct = () => import("./chess-worker.mjs").then(m => m.search(options)); if (helper === false) return direct();
    try { helper ??= new Worker(new URL("./chess-worker.mjs", import.meta.url), { type: "module" }); } catch { helper = false; return direct(); }
    const id = ++asks, worker = helper; return new Promise((done, fail) => { const over = () => { worker.removeEventListener("message", heard); worker.removeEventListener("error", broke); }, heard = ({ data }) => { if (data.id !== id) return; over(); data.error ? fail(new Error(data.error)) : done(data.move); }, broke = () => { over(); if (helper === worker) helper = false; worker.terminate(); direct().then(done, fail); }; worker.addEventListener("message", heard); worker.addEventListener("error", broke); worker.postMessage({ id, ...options, played: options.played && { from: options.played.from, to: options.played.to } }); });
  }

  // --- The board.
  function openScene() { pending ??= takeBack(ui.canvas).then(() => createChessScene(ui.canvas, { phone: host.phone, onSquare: tap, mayLift, onLift, onDrop, onLand: name => host.tone?.(name) })).then(made => { scene = made; panels(); lay(); if (above) scene.look(true); wake(); }).catch(() => { root.dataset.scene = "off"; }); }
  function wake() { if (scene && root.open) scene.start({ motion: host.motion, voice: host.voiceLevel }); }
  function panels() { const wide = root.clientWidth > 760, px = parseFloat(getComputedStyle(root).getPropertyValue("--a-u")) / 16 || 1; const card = root.querySelector(".pulse-info"), under = beneath(root, card); scene?.setPanels(under ? { left: 24 * px, right: 24 * px, top: 78 * px, bottom: under } : wide ? { left: 24 * px, right: beside(root, card) + 40 * px, top: 78 * px, bottom: ("full" in root.dataset ? 104 : 84) * px } : { left: 0, right: 0, top: 4, bottom: 4 }); }
  function lay() { scene?.sit(seat()); scene?.set(position(), mode === "puzzle" ? { w: [], b: [] } : captured(board())); lights(); }
  function lights() {
    if (!scene) return; const at = board(), list = [], was = at.history({ verbose: true }).at(-1), add = (look, square) => list.push([look, square]); if (was) { add("last", was.from); add("last", was.to); } if (at.isCheck()) add("check", position().find(p => p.type === "k" && p.color === at.turn()).square);
    if (flash) add(flash.look, flash.square); if (danger && mode === "game" && ready() && !chosen) { const side = game.turn(); for (const { square } of loose(game, side)) add("danger", square); for (const { square } of loose(game, side === "w" ? "b" : "w")) add("take", square); }
    if (chosen) { add("chosen", chosen); for (const m of new Map(at.moves({ square: chosen, verbose: true }).map(m => [m.to, m])).values()) add(m.captured ? "take" : "to", m.to); } else if (hinted) { add("hint", hinted.from); if (hinted.to) add("hint", hinted.to); } scene.light(list);
    const better = mode === "review" && review?.at > 0 && review.list[review.at - 1].kind !== "good" ? review.list[review.at - 1].better : null; scene.point(...(hinted?.to && !chosen ? [hinted.from, hinted.to] : better ? [better.from, better.to] : []));
  }
  /** What a move does on the board, besides the piece itself. */
  const played = made => scene ? scene.move({ from: made.from, to: made.to, piece: made.piece, color: made.color, promotion: made.promotion, taken: made.captured ? made.isEnPassant() ? made.to[0] + made.from[1] : made.to : null, rook: made.san.startsWith("O-O-O") ? { from: `a${made.from[1]}`, to: `d${made.from[1]}` } : made.san.startsWith("O-O") ? { from: `h${made.from[1]}`, to: `f${made.from[1]}` } : null }) : Promise.resolve();
  const fallen = at => { if (at.isCheckmate()) scene?.topple(at.board().flat().find(p => p?.type === "k" && p.color === at.turn()).square); };

  /** Her words stay beside her picture until she says something else. */
  function say(text, { aloud = host.autoSpeak() && !inChat } = {}) { ui.words.textContent = text; if (aloud) void host.speak(text); }
  const quietly = text => say(text, { aloud: false });

  // --- What stands in the panel.
  function render() {
    root.dataset.mode = mode; root.dataset.over = String(mode === "puzzle" && Boolean(puzzle?.over)); for (const node of ui.modes.children) node.setAttribute("aria-pressed", String(node.dataset.mode === mode)); ui.above.setAttribute("aria-pressed", String(above)); ({ game: renderGame, puzzle: renderPuzzle, review: renderReview })[mode]();
  }
  const facts = list => ui.facts.replaceChildren(...list.filter(Boolean).map(text => make("li", "", text)));
  /** The moves in pairs; in a look back each one can be pressed. */
  function moves(history, reviewed = null) {
    const one = i => { if (!history[i]) return make("span"); if (!reviewed) return make("span", "", history[i]); const node = button(history[i], () => step(i + 1)), kind = reviewed.list[i].kind; if (kind && kind !== "good") { node.dataset.kind = kind; node.append(make("i", "", kind === "big" ? "??" : "?")); } if (i + 1 === reviewed.at) node.setAttribute("aria-current", "true"); return node; };
    const rows = []; for (let i = 0; i < history.length; i += 2) { const row = make("li"); row.append(one(i), one(i + 1)); rows.push(row); } ui.moves.replaceChildren(...rows); const now = ui.moves.querySelector("[aria-current]"); if (now) { const row = now.parentElement; if (row.offsetTop < ui.moves.scrollTop || row.offsetTop + row.offsetHeight > ui.moves.scrollTop + ui.moves.clientHeight) ui.moves.scrollTop = row.offsetTop - ui.moves.clientHeight / 2; } else if (!reviewed) ui.moves.scrollTop = ui.moves.scrollHeight;
  }
  function renderGame() {
    const end = ending(game, you), history = game.history(), side = game.turn() === "w" ? "White" : "Black"; ui.status.textContent = end ? end.result === "drawn" ? "A draw" : you === "both" ? `${side === "White" ? "Black" : "White"} wins` : end.result === "won" ? "You win" : "Athena wins" : thinking ? "Athena is thinking" : you === "both" ? game.isCheck() ? `${side} is in check` : `${side} to move` : game.isCheck() ? "You are in check" : "Your move";
    facts([whoIsAhead(game, you), openingName(history)]); moves(history); ui.strength.value = level; ui.strength.disabled = you === "both"; for (const node of ui.side.children) node.setAttribute("aria-pressed", String(node.dataset.side === you)); ui.danger.setAttribute("aria-pressed", String(danger));
    ui.hint.disabled = !ready(); ui.back.disabled = !history.some((_, i) => you === "both" || i % 2 === (you === "w" ? 0 : 1));
  }
  function renderPuzzle() {
    ui.status.textContent = !puzzle ? "Setting up a puzzle" : puzzle.over ? puzzle.helped || puzzle.slips ? "There it is" : "Solved" : puzzle.puzzle.mate ? `Checkmate in ${puzzle.puzzle.mate}` : "Find the best move";
    facts([puzzle?.over && IDEAS[puzzle.puzzle.idea].name, `Your puzzle rating: ${progress.at}`, progress.tried > 0 && `${progress.solved} of ${progress.tried} solved without help`, progress.run > 1 && `${progress.run} in a row`]); ui.moves.replaceChildren(); ui.hint.disabled = !ready(); ui.show.disabled = !puzzle || puzzle.over || thinking;
  }
  function renderReview() {
    const { list, at, read, you } = review, now = list[at - 1]; ui.status.textContent = !list.length ? "No game yet" : at === 0 ? "The start" : `Move ${Math.ceil(at / 2)}, ${now.color === "w" ? "White" : "Black"}: ${now.san}`;
    facts(!list.length ? [] : read < list.length ? [`Reading move ${read + 1} of ${list.length}`] : you === "both" ? [tallyWords("White", tally(list, "w")), tallyWords("Black", tally(list, "b"))] : [tallyWords("You", tally(list, you)), tallyWords("Athena", tally(list, you === "w" ? "b" : "w"))]);
    moves(list.map(m => m.san), review); drawCurve(); const turn = turningPoint(list); ui.turning.hidden = turn === null || read < list.length || at === turn + 1; ui.first.disabled = ui.before.disabled = at === 0; ui.after.disabled = ui.last.disabled = at === list.length; ui.from.disabled = !list.length || at === list.length;
  }
  /** Who stood better after each move: up is you, down is her. */
  function drawCurve() {
    const { list, at, you } = review, curve = curveOf(list, seat()), known = curve.filter(n => n !== null).length; ui.curve.hidden = list.length < 2; if (ui.curve.hidden) return; const x = i => i / list.length * 300, y = n => 40 - n * 36, points = [[0, 40], ...curve.slice(0, known).map((n, i) => [x(i + 1), y(n)])], path = points.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join("L");
    ui.line.setAttribute("d", `M${path}`); ui.area.setAttribute("d", `M0 40L${path}L${points.at(-1)[0].toFixed(1)} 40Z`); ui.marks.replaceChildren(...list.flatMap((m, i) => { if (!m.kind || m.kind === "good") return []; const dot = make("i"); dot.style.left = `${(i + 1) / list.length * 100}%`; dot.style.top = `${y(curve[i]) / 80 * 100}%`; dot.dataset.kind = m.kind; return [dot]; }));
    ui.at.max = String(list.length); ui.at.value = String(at); ui.at.setAttribute("aria-valuetext", ui.status.textContent); ui.curve.style.setProperty("--at", `${at / list.length * 100}%`); const [up, down] = ui.curve.querySelectorAll("small"); up.textContent = you === "both" ? "White ahead" : "You ahead"; down.textContent = you === "both" ? "Black ahead" : "Athena ahead";
  }

  // --- One mode at a time.
  function stopThinking() { turnId++; thinking = false; scene?.think(false); chosen = hinted = waiting = flash = null; line = []; ui.promote.hidden = true; }
  function enter(next) { stopThinking(); mode = next; if (next !== "review") review = null; if (next !== "puzzle") puzzle = null; }
  function toGame({ tell = true } = {}) { enter("game"); lay(); render(); if (!yours() && !game.isGameOver()) void reply(); if (tell) quietly(game.history().length ? `Here is our game, just as we left it. ${game.isGameOver() ? ending(game, you).text : yours() ? "It is your move." : "It is my move."}` : firstWords()); }
  const toggle = () => { danger = !danger; lights(); render(); if (danger && ready()) quietly(dangerWords(game, you)); };

  // --- A game against her, or between two people.
  async function play(move) {
    const before = openingName(game.history()); chosen = hinted = flash = null; const made = game.move({ from: move.from, to: move.to, promotion: move.promotion }), hers = you !== "both" && made.color !== you; save(); ui.promote.hidden = true; scene?.light([]); scene?.point(); thinking = !hers && you !== "both" && !game.isGameOver(); render(); lights();
    const mine = turnId, settled = played(made).then(() => { if (mine === turnId) fallen(game); }), name = openingName(game.history()), newOpening = name && name !== before ? name : null;
    if (hers) { thinking = false; scene?.think(false); render(); lights(); say(afterMine(game, made, you, { newOpening })); return; }
    if (you === "both") { const end = ending(game, you); say([sideWords(made), end?.text, !end && newOpening ? `This is the ${newOpening}.` : "", !end && game.isCheck() ? "Check." : ""].filter(Boolean).join(" ")); return; }
    if (game.isGameOver()) { say(ending(game, you).text); return; } await reply(settled);
  }
  async function reply(settled = Promise.resolve()) {
    const mine = turnId, { level: depth, randomness } = strength(level); thinking = true; scene?.think(true); render();
    try { const known = level === "gentle" ? null : bookMove(game), [found] = await Promise.all([known ?? ask({ fen: game.fen(), level: depth, randomness }), settled]); if (!still(mine)) return; const legal = game.moves({ verbose: true }).filter(m => m.from === found.from && m.to === found.to), move = legal.find(m => !m.promotion || m.promotion === "q"); if (!move) throw new Error("no such move"); await play(move); }
    catch { if (mine !== turnId) return; thinking = false; scene?.think(false); render(); quietly("Something went wrong while I was working out my move. Take back your move and try again."); }
  }
  const firstWords = () => you === "both" ? "The board is set for two people. White moves first." : you === "w" ? "The board is set. You have the white pieces, so you move first." : "The board is set. You have the black pieces, so I move first.";
  function fresh({ side = you, tell = true } = {}) { enter("game"); if (game.history().length > 3) past = { game, you }; you = side; game = newGame(); save(); lay(); render(); const words = firstWords(); if (tell) say(words); if (!yours()) void reply(); return words; }
  function back() { stopThinking(); if (you === "both") game.undo(); else if (game.turn() !== you || game.isGameOver() && game.history({ verbose: true }).at(-1)?.color === you) game.undo(); else { game.undo(); game.undo(); } if (you !== "both" && game.turn() !== you && game.history().length) game.undo(); save(); lay(); render(); quietly(you === "both" ? "The last move is back." : "Your move is back. Try something else."); if (!yours() && !game.isGameOver()) void reply(); }

  // --- Puzzles.
  const loadBook = async () => { book ??= readPuzzles(await (await fetch(new URL("./vendor/chess/puzzles.txt", import.meta.url))).text()); return book; };
  async function nextPuzzle({ idea = ui.idea.value || null, mate = 0, by = 0, aloud = host.autoSpeak() } = {}) {
    enter("puzzle"); const mine = turnId; render(); quietly("Here comes one from a real game."); let found; try { found = pickPuzzle(await loadBook(), progress, { idea, mate, by }); } catch { found = null; } if (!still(mine)) return; if (!found) { quietly("I can't find the puzzles just now. Close the board and try again."); return; }
    ui.idea.value = idea ?? ""; puzzle = setPuzzle(found); thinking = true; lay(); render(); await wait(host.motion() ? 650 : 0); if (!still(mine)) return; await advance(expected(puzzle)); if (!still(mine)) return; thinking = false; render(); say(`You have the ${colourName(puzzle.you)} pieces. ${task(found)}`, { aloud });
  }
  /** Plays one move of the solution. */
  async function advance(move) { chosen = hinted = null; const made = puzzle.game.move({ from: move.from, to: move.to, promotion: move.promotion }); puzzle.next++; lights(); await played(made); return made; }
  async function tryMove(move) {
    const mine = turnId; chosen = hinted = flash = null; ui.promote.hidden = true;
    if (!isRight(puzzle, move)) { puzzle.slips++; await wrong(move, mine); return; }
    thinking = true; const made = await advance(move); if (!still(mine)) return; flash = { look: "right", square: made.to };
    if (puzzle.game.isCheckmate() || !expected(puzzle)) { finish(); return; } lights(); quietly("Right. Go on."); await wait(host.motion() ? 420 : 0); if (!still(mine)) return; flash = null; await advance(expected(puzzle)); if (!still(mine)) return; thinking = false; render();
  }
  /** A wrong move is shown, with what would answer it, and taken back. */
  async function wrong(move, mine) {
    thinking = true; render(); const at = puzzle.game, made = at.move({ from: move.from, to: move.to, promotion: move.promotion }); flash = { look: "wrong", square: made.to }; lights(); const [answer] = await Promise.all([at.isGameOver() ? null : ask({ fen: at.fen(), level: 3, randomness: 0 }).catch(() => null), played(made)]); if (!still(mine)) return;
    let words = "Not that one. Try again."; if (answer) { const reply = at.move(answer), hit = reply.captured ? `takes your ${PIECES[reply.captured]}` : at.isCheckmate() ? "is checkmate" : null; at.undo(); if (hit) words = `Not that one: my ${PIECES[reply.piece]} to ${reply.to} ${hit}. Try again.`; }
    quietly(words); await wait(host.motion() ? 900 : 0); if (!still(mine)) return; at.undo(); flash = null; thinking = false; lay(); render();
  }
  function finish() { puzzle.over = true; thinking = false; const clean = !puzzle.slips && !puzzle.helped; progress = scored(progress, puzzle.puzzle, clean); write(PUZZLE_KEY, progress); fallen(puzzle.game); lights(); render(); say(solvedWords(puzzle)); root.querySelector('[data-chess="next"]')?.focus({ preventScroll: true }); }
  async function showSolution() { if (!puzzle || puzzle.over || thinking) return; const mine = turnId; puzzle.helped = 3; thinking = true; render(); while (expected(puzzle)) { const made = await advance(expected(puzzle)); if (!still(mine)) return; flash = made.color === puzzle.you ? { look: "right", square: made.to } : null; lights(); await wait(host.motion() ? 450 : 0); if (!still(mine)) return; } finish(); }

  // --- Looking back.
  function lookBack({ aloud = host.autoSpeak() } = {}) {
    const about = latest(), list = readGame(about.game); enter("review"); const mine = turnId, seen = review = { list, you: about.you, at: list.length, game: newGame(about.game.history()), read: 0 }; lay(); render(); if (!list.length) { say("There is no game to look back on yet. Play a few moves first.", { aloud }); return; }
    say("I am reading our game, move by move. You can step through it meanwhile.", { aloud }); const going = () => still(mine) && review === seen;
    readMoves(list, ask, { going, tell: i => { seen.read = i + 1; render(); if (seen.at === i + 1) lights(); } }).then(done => { if (!done || !going()) return; render(); say(gameWords(list), { aloud }); }).catch(() => { if (going()) quietly("I could not read this game to the end."); });
  }
  /** Shows the board after this many moves. One step forward is played out. */
  function step(to) {
    if (mode !== "review" || !review.list.length) return; const { list } = review, next = Math.max(0, Math.min(list.length, to)); if (next === review.at) return; const forward = next === review.at + 1; review.at = next; let made = null;
    if (forward && !scene?.busy) made = review.game.move(list[next - 1].san); else review.game = newGame(list.slice(0, next).map(m => m.san)); render(); if (made) { lights(); const mine = turnId; void played(made).then(() => { if (still(mine) && review?.at === list.length) fallen(review.game); }); } else lay(); if (next) quietly(moveNote(list[next - 1], review.you)); else quietly("This is where the game began.");
  }
  function playFrom() { const kept = review.list.slice(0, review.at).map(m => m.san); if (review.you !== you || latest().game !== game) past = latest(); you = review.you; game = newGame(kept); save(); toGame({ tell: false }); say(yours() ? "We go on from here. It is your move." : "We go on from here. It is my move.", { aloud: false }); }

  // --- The hand.
  const act = move => mode === "puzzle" ? tryMove(move) : play(move), mayLift = square => ready() && !scene?.busy && board().get(square)?.color === board().turn() && board().moves({ square }).length > 0;
  const onLift = square => { chosen = square; hinted = flash = null; ui.promote.hidden = true; lights(); };
  /** A piece was dropped here; true when that is a move. */
  function onDrop(from, to) { if (!ready()) return false; const fits = board().moves({ square: from, verbose: true }).filter(m => m.to === to); if (fits.length > 1) { choose(fits); return false; } if (!fits.length) { chosen = null; lights(); return false; } void act(fits[0]); return true; }
  /** A tap on the board: pick a piece up, or put it down. */
  function tap({ ground, piece }) {
    if (!ready() || !scene || scene.busy) return; const at = board(), side = at.turn(), targets = chosen ? at.moves({ square: chosen, verbose: true }) : [], hit = [piece, ground].find(s => s && targets.some(m => m.to === s));
    if (hit) { const fits = targets.filter(m => m.to === hit); if (fits.length > 1) return choose(fits); void act(fits[0]); return; } // A stuck piece in front of one that can move is probably not the one meant.
    const own = [piece, ground].filter(s => s && at.get(s)?.color === side), mine = own.find(s => at.moves({ square: s }).length) ?? own[0]; ui.promote.hidden = true; hinted = flash = null; chosen = mine && mine !== chosen ? mine : null;
    if (chosen && !at.moves({ square: chosen }).length) { quietly(at.isCheck() ? `Your ${PIECES[at.get(chosen).type]} can't get you out of check.` : `Your ${PIECES[at.get(chosen).type]} on ${chosen} has nowhere to go just now.`); chosen = null; } lights();
  }
  function choose(fits) { waiting = fits; ui.promote.replaceChildren(make("span", "", "Make it a"), ...["q", "r", "b", "n"].map(p => button(PIECES[p], () => { const move = waiting?.find(m => m.promotion === p); waiting = null; ui.promote.hidden = true; if (move) void act(move); }))); ui.promote.hidden = false; ui.promote.querySelector("button").focus(); }
  async function hint() {
    if (!ready()) return ""; if (mode === "puzzle") { const { text, from, to } = puzzleHint(puzzle); puzzle.helped = Math.min(3, puzzle.helped + 1); chosen = null; hinted = from ? { from, to } : null; lights(); say(text); return text; }
    const mine = turnId; ui.hint.disabled = true; try { const found = await ask({ fen: game.fen(), level: 4, randomness: 0 }); if (mine !== turnId || !ready()) return ""; chosen = null; hinted = found; lights(); const text = hintWords(game, found); say(text); return text; } catch { quietly("I could not work out a hint just now."); return "I could not work out a hint just now."; } finally { render(); }
  }

  // --- What is typed here: a move, or one of the buttons in words.
  const SAID = [[/^(?:a )?hint|^help(?: me)?$|^what (?:should|would|can) (?:i|you)\b/, () => void hint()], [/^(?:take (?:it |that )?back|undo)/, () => { if (mode === "game" && !ui.back.disabled) back(); }], [/^(?:new game|start (?:again|over)|play again)/, () => fresh()], [/^(?:from above|above|top)/, () => ui.above.click()], [/^(?:show (?:me )?)?(?:the )?(?:solution|answer)$|^show me$/, () => void showSolution()], [/^(?:what(?:'s| is) )?(?:in danger|under attack)|^(?:show )?danger/, toggle], [/^(?:back|previous)$/, () => step((review?.at ?? 0) - 1)], [/^(?:next|forward)$/, () => mode === "puzzle" ? void nextPuzzle() : step((review?.at ?? 0) + 1)], [/^(?:back to )?(?:the |our )?game$|^play$/, () => toGame()], [/^(?:look back|review)/, () => lookBack()], [/^two (?:players|people)/, () => fresh({ side: "both" })]];
  /** "Make it easier": one step along the strengths. */
  function stronger(words) {
    const next = otherStrength(words, level); if (next === undefined) return null; const before = level; if (next) { level = next.id; save(); render(); }
    return next ? `I play at ${next.name} now.` : before === STRENGTHS[0].id ? "I am at Gentle already, the easiest there is. Ask for a hint, or take a move back, whenever you like." : "This is my full strength already.";
  }
  function typed(words) {
    const eased = stronger(words); if (eased) { ui.say.value = ""; quietly(eased); return; }
    const puzzleAsk = parsePuzzleRequest(words, true); if (puzzleAsk) { ui.say.value = ""; void nextPuzzle(puzzleAsk); return; } if (parseReviewRequest(words)) { ui.say.value = ""; lookBack(); return; } const text = words.trim().toLowerCase().replace(/[’]/g, "'").replace(/[?!.\s]+$/, ""), said = SAID.find(([pattern]) => pattern.test(text)); if (said) { ui.say.value = ""; said[1](); return; }
    if (mode === "review") { quietly("Step through the game, or press Play from here to go on with it."); return; } if (ready() && (scene?.busy || line.length)) { line.push(words); ui.say.value = ""; if (line.length === 1) setTimeout(follow, 60, turnId, line); return; }
    enterMove(words);
  }
  /** Moves typed while a piece is still on its way wait their turn, in the order they were typed. */
  function follow(mine, moves) {
    if (!still(mine)) { moves.length = 0; return; } if (scene?.busy) { setTimeout(follow, 60, mine, moves); return; }
    const words = moves.shift(); if (!enterMove(words)) { moves.length = 0; ui.say.value ||= words; } else if (moves.length) setTimeout(follow, 60, mine, moves);
  }
  /** Plays a move said in words. False, with a word about why, when it is none. */
  function enterMove(words) {
    if (!ready()) { quietly(mode === "puzzle" ? "This one is done. Press Next puzzle." : game.isGameOver() ? "This game is over. Start a new one to play on." : "One moment, it is my move."); return false; }
    const found = readMove(board(), words); if (!found?.move) { quietly(found?.problem ?? "I did not catch a move in that. Try e4, or knight to f3."); return false; }
    if (ui.say.value === words) ui.say.value = ""; if (host.phone) ui.say.blur(); void act(found.move); return true;
  }

  /** Open on a request from parseChessRequest, parsePuzzleRequest or
   * parseReviewRequest; returns the words that stay in the conversation. */
  function open(request = {}) {
    if (!root.open) root.showModal(); openScene();
    if (request.said) return told(request.said);
    if (request.puzzle) { void nextPuzzle(request.puzzle).then(panels); panels(); wake(); return "Here is a puzzle from a real game. Take your time."; }
    if (request.review) { lookBack(); panels(); wake(); return latest().game.history().length ? "Here is our game again. I am reading it move by move." : "There is no game to look back on yet. Play a few moves first."; }
    if (mode !== "game") enter("game"); if (request.strength) level = request.strength; const started = game.history().length > 0, over = game.isGameOver(); let words;
    if (request.fresh || over || request.side && request.side !== you || !started) words = fresh({ side: request.side ?? you, tell: false }); else { words = `Here is our game, just as we left it. ${yours() ? "It is your move." : "It is my move."}`; lay(); render(); if (!yours()) void reply(); } save(); panels(); wake(); if (yours()) say(words); return words;
  }
  /** A move, "undo that" or "make it easier" from the conversation, done on the real board. */
  function told(words) {
    if (mode !== "game") enter("game"); panels(); wake(); render(); let reply = stronger(words);
    if (!reply) {
      const found = readMove(game, words);
      if (!found && /^undo|\bback\b/i.test(words.trim())) { if (!game.history().length) reply = "There is no move to take back yet."; else { back(); return "I took it back. The board shows where we are."; } }
      else if (game.isGameOver()) reply = "This game is over. Say “new game of chess” to play on.";
      else if (!ready() || scene?.busy) reply = "One moment, a piece is still moving. Say that again when it is your turn.";
      else if (found?.move) { const { san } = found.move; void act(found.move); return `${san} is on the board. My answer comes there too.`; }
      else reply = found?.problem ?? "I did not catch a move in that. Try e4, or knight to f3.";
    }
    quietly(reply); return reply;
  }
  /* asked in English only */
  /** GAMES-REAL-1: what was said about the board in the conversation, done here. Resolves to the words that stay there. */
  async function does(wish) { inChat = true; try { return await doing(wish); } finally { inChat = false; } }
  async function doing({ do: what, side, level: wanted, down, by = 0, times = 1, fresh: again = false }) {
    if (what === "close") { close(); return game.history().length ? "All right. Our game stays just as it is. Say “go on with our chess game” when you want it back." : "All right."; }
    const was = root.open; if (!was) { root.showModal(); openScene(); panels(); wake(); if (mode !== "game") enter("game"); lay(); render(); }
    if (what === "side") { const next = side === "other" ? you === "both" ? "both" : you === "w" ? "b" : "w" : side; turned = false; if (next === you && !game.history().length) { toGame({ tell: false }); return you === "both" ? firstWords() : `You have the ${colourName(you)} pieces already. ${you === "w" ? "You move first." : "I move first."}`; } const kept = game.history().length > 3; return `${kept ? "A new game. " : ""}${fresh({ side: next })}`; }
    if (what === "level") { if (mode !== "game") toGame({ tell: false }); level = wanted; save(); render(); const words = wanted === "gentle" ? "I play gently now. Say “hint” whenever you like, and take back any move you regret." : `I play at ${strength(level).name.toLowerCase()} now.`; if (again && (game.isGameOver() || !game.history().length)) return `${words} ${fresh({ side: you === "both" ? "w" : you, tell: false })}`; say(words); return words; }
    if (what === "step") { if (mode !== "game") toGame({ tell: false }); const words = stronger(down ? "easier" : "harder"); say(words); return words; }
    if (what === "fresh") return fresh(); if (what === "play") { const over = game.isGameOver(); if (over || !game.history().length) return `${over ? "That game is over, so here is a new one. " : ""}${fresh({ tell: false })}`; toGame({ tell: false }); return `Here is our game, just as we left it. ${yours() ? "It is your move." : "It is my move."}`; }
    if (what === "flip") { turned = !turned; lay(); return "I turned the board around."; }
    if (what === "above") { above = !above; scene?.look(above); render(); return above ? "Now you see it from above." : "Back to your seat at the board."; }
    if (what === "danger") { if (mode !== "game") return "In a puzzle, look for the one move that wins something."; if (!danger) { danger = true; lights(); render(); } return dangerWords(game, you); }
    if (what === "review") { if (!latest().game.history().length) return "There is no game to look back on yet. Play a few moves first."; lookBack(); return "I am reading our game, move by move. Step through it with the arrows, and I say where it turned."; }
    if (what === "next") { void nextPuzzle({ by }); return by < 0 ? "Here is an easier one." : by > 0 ? "Here is a harder one." : "Here is another puzzle from a real game."; }
    if (what === "solution") { for (let n = 0; n < 40 && thinking; n++) await wait(50); if (!puzzle || puzzle.over) return "This one is solved already. Say “another one” for the next."; void showSolution(); return "Watch the board. I play it for you."; }
    if (what === "hint") { if (mode === "review") return "We are looking back at the game. Say “back to the game” to play on."; if (game.isGameOver() && mode === "game") return "This game is over. Say “new game” to play again."; for (let n = 0; n < 80 && !ready(); n++) await wait(50); return await hint() || "One moment, it is my move. Ask me again when it is your turn."; }
    if (what === "back") { if (mode === "puzzle") return "In a puzzle a wrong move comes back by itself. Just try another."; if (mode === "review") step(review.at - 1); else if (!game.history().length) return "There is no move to take back yet."; else for (let n = 0; n < times && game.history().length; n++) back(); return mode === "review" ? "One move back." : times > 1 ? "I took them back. The board shows where we are." : "I took it back. The board shows where we are."; }
    return null;
  }
  /* for every language */
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => { e.preventDefault(); if (ui.say.value.trim()) typed(ui.say.value); });
  ui.modes.replaceChildren(...[["game", "Play"], ["puzzle", "Puzzles"], ["review", "Look back"]].map(([id, name]) => { const node = button(name, () => { if (id === mode) return; if (id === "game") toGame(); else if (id === "puzzle") void nextPuzzle(); else lookBack(); }); node.dataset.mode = id; return node; }));
  ui.strength.addEventListener("change", () => { level = strength(ui.strength.value).id; save(); }); ui.side.replaceChildren(...[["w", "White"], ["b", "Black"], ["both", "Both"]].map(([id, name]) => { const node = button(name, () => { if (id !== you) fresh({ side: id }); }); node.dataset.side = id; return node; }));
  ui.hint.addEventListener("click", () => void hint()); ui.back.addEventListener("click", back); ui.fresh.addEventListener("click", () => fresh()); ui.above.addEventListener("click", () => { above = !above; scene?.look(above); render(); }); ui.danger.addEventListener("click", toggle); ui.close.addEventListener("click", close);
  ui.show.addEventListener("click", () => void showSolution()); ui.next.addEventListener("click", () => void nextPuzzle()); ui.idea.addEventListener("change", () => void nextPuzzle()); ui.first.addEventListener("click", () => step(0)); ui.before.addEventListener("click", () => step(review.at - 1)); ui.after.addEventListener("click", () => step(review.at + 1)); ui.last.addEventListener("click", () => step(review.list.length)); ui.at.addEventListener("input", () => step(Number(ui.at.value))); ui.turning.addEventListener("click", () => { const at = turningPoint(review.list); if (at !== null) step(at + 1); }); ui.from.addEventListener("click", playFrom);
  ui.ask.addEventListener("click", () => { const { game, you } = mode === "review" ? latest() : { game: board(), you: who() }, moves = game.pgn({ maxWidth: 0 }).replace(/^\[.*\]\s*/gm, "").replace(/\s*\*\s*$/, "").trim(), sides = you === "both" ? "Two of us played it." : `I have ${colourName(you)}.`; close(); host.draft(moves ? `Here is our chess game. ${sides} What do you think of it?\n${moves}` : "How should I start a game of chess?"); });
  root.addEventListener("cancel", e => { if (chosen || !ui.promote.hidden) { e.preventDefault(); chosen = waiting = null; ui.promote.hidden = true; lights(); } });
  root.addEventListener("keydown", e => { if (/^(?:INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || !scene) return; if (mode === "review" && /^(?:ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) { step({ ArrowLeft: review.at - 1, ArrowRight: review.at + 1, Home: 0, End: review.list.length }[e.key]); e.preventDefault(); return; } const by = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key]; if (by) { scene.swing(...by); e.preventDefault(); } });
  root.addEventListener("close", () => { stopThinking(); if (helper) helper.terminate(); helper = helper === false ? false : null; host.hush(); scene?.stop(); });
  addEventListener("resize", panels);
  /** Put the pieces back, before the kept game is deleted. */
  function forget() { enter("game"); game = newGame(); past = null; lay(); render(); }
  function forgetPuzzles() { progress = readProgress(null); render(); }
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = null; return true; });
  return Object.freeze({ open, close, tap, does, forget, forgetPuzzles, get isOpen() { return root.open; }, get stands() { return { game: board(), you: who(), level, mode, progress, thinking }; }, get game() { return board(); }, get playing() { return { game, level }; }, get mode() { return mode; }, get puzzle() { return puzzle; }, get review() { return review; }, get scene() { return scene; }, get thinking() { return thinking; } });
}
