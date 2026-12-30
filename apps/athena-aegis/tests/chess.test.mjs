import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STRENGTHS, afterMine, balance, bookMove, captured, dangerWords, ending, hintWords, loose, moveWords, newGame, openingName, openings, parseChessRequest, readMove, readSaved, sideWords, whoIsAhead } from "../ui/chess-source.mjs";
import { search } from "../ui/chess-worker.mjs";
import { framed, outline, shelfAt, steepness, upright } from "../ui/chess-scene.mjs";

const after = text => newGame(text.split(" "));
const step = (text, san) => { const game = after(text), move = game.move(san); return { game, move }; };

test("the engine only plays legal moves, at every strength", () => {
  for (const s of STRENGTHS.slice(0, 4)) for (const start of ["e4", "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 O-O", "d4 d5 c4 dxc4 e4 b5"]) {
    const game = after(start); for (let i = 0; i < 14 && !game.isGameOver(); i++) { const move = search({ fen: game.fen(), level: s.level, randomness: s.randomness }); assert.ok(game.move(move), `${s.id} ${game.fen()}`); }
  }
});
test("the engine finds a mate and takes a free queen", () => {
  assert.deepEqual([search({ fen: after("f3 e5 g4").fen(), level: 3, randomness: 0 })].map(m => m.from + m.to), ["d8h4"]);
  const free = search({ fen: after("e4 e5 Qh5 Nf6 Qg4").fen(), level: 3, randomness: 0 }); assert.equal(free.to, "g4");
});
test("openings are legal, named by the longest match, and give her a first move", () => {
  for (const o of openings()) assert.deepEqual(newGame(o.moves).history(), o.moves, o.name);
  assert.equal(openingName(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4"]), "Ruy Lopez, Morphy Defence"); assert.equal(openingName(["a3"]), null); assert.equal(openingName([]), null);
  for (const pick of [0, 0.5, 0.99]) { const game = after("e4"); assert.ok(game.move(bookMove(game, () => pick))); } assert.equal(bookMove(after("a3")), null);
});
test("what she says is true of the board", () => {
  const take = step("e4 d5", "exd5"); assert.equal(moveWords(take.move, false), "You take my pawn on d5 with your pawn."); assert.equal(moveWords(take.move, true), "I take your pawn on d5 with my pawn.");
  assert.equal(moveWords(step("e4 e5 Nf3 Nc6 Bc4 Bc5", "O-O").move, true), "I castle on the king's side."); assert.match(moveWords(step("e4 a6 e5 d5", "exd6").move, false), /in passing/); assert.match(moveWords(step("e4 d5 exd5 c6 dxc6 Nf6 cxb7 Qd7", "bxa8=N").move, false), /becomes a knight/);
  const threat = step("e4 e5 Nf3 Nc6 Bc4 a6 Nc3", "b5"); assert.deepEqual(loose(threat.game, "w").map(p => p.square), ["c4"], "a pawn attacks the bishop"); assert.match(afterMine(threat.game, threat.move, "w"), /Your bishop on c4 is under attack/);
  assert.deepEqual(loose(newGame(), "w"), []); assert.match(afterMine(...Object.values(step("f3 e5 g4", "Qh4#")), "w"), /Checkmate\. I win/); assert.match(afterMine(...Object.values(step("e4 d5 Bb5", "c6")), "w"), /bishop on b5/); assert.match(afterMine(...Object.values(step("f4 e5 a3", "Qh4+")), "w"), /Check\.$/);
  assert.match(hintWords(after("f3 e5 g4"), { from: "d8", to: "h4" }), /from d8 to h4\. It is checkmate/); assert.match(hintWords(after("e4 e5 Nf3 Nc6 Bc4 Bc5"), { from: "e1", to: "g1" }), /castling on the king's side/);
});
test("results, material and taken pieces are counted", () => {
  assert.equal(ending(newGame(), "w"), null); assert.equal(ending(after("f3 e5 g4 Qh4#"), "w").result, "lost"); assert.equal(ending(after("f3 e5 g4 Qh4#"), "b").result, "won"); assert.match(ending(after("Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8"), "w").text, /three times/);
  const stale = newGame(); stale.load("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"); assert.match(ending(stale, "w").text, /I have no legal move/); const bare = newGame(); bare.load("7k/8/6K1/8/8/8/8/8 b - - 0 1"); assert.match(ending(bare, "w").text, /enough left/);
  const g = after("e4 d5 exd5 Qxd5 Nc3 Qxg2 Bxg2"); assert.equal(balance(g), 8); assert.equal(whoIsAhead(g, "w"), "You are ahead by 8 points"); assert.equal(whoIsAhead(g, "b"), "Athena is ahead by 8 points"); assert.deepEqual(captured(g), { w: ["p", "p"], b: ["p", "q"] });
});
test("typed and spoken moves are read, or refused with a reason", () => {
  const game = after("e4 e5 Nf3 Nc6 Bc4 Nf6"); for (const [text, san] of [["O-O", "O-O"], ["castle", "O-O"], ["knight to g5", "Ng5"], ["Ng5", "Ng5"], ["bishop takes f7", "Bxf7+"], ["d4", "d4"], ["b1c3", "Nc3"], ["b1 to c3", "Nc3"], ["move my king to e2", "Ke2"]]) assert.equal(readMove(game, text)?.move?.san, san, text);
  for (const text of ["castle queenside", "rook to e1", "queen to h5", "e4"]) assert.ok(readMove(game, text).problem, text); for (const text of ["hello", "", "what about e4 and d4 and c4?"]) assert.equal(readMove(game, text), null, text);
  const two = after("Nf3 a6 d3 b6"); assert.match(readMove(two, "knight to d2").problem, /More than one/); const crown = after("e4 d5 exd5 c6 dxc6 Nf6 cxb7 Qd7"); assert.equal(readMove(crown, "b7 to a8").move.san, "bxa8=Q"); assert.equal(readMove(crown, "pawn takes a8 becomes a knight").move.san, "bxa8=N");
});
test("chat asks open the board and other talk does not", () => {
  for (const text of ["let's play chess", "Play chess with me", "Athena, do you want to play chess?", "chess", "/chess", "open the chess board", "can you play chess"]) assert.deepEqual(parseChessRequest(text), { side: null, strength: null, fresh: false }, text);
  assert.deepEqual(parseChessRequest("play chess as black on hard"), { side: "b", strength: "strong", fresh: false }); assert.equal(parseChessRequest("start a new game of chess").fresh, true); for (const text of ["what is chess", "play some music", "who is the world chess champion", "write a chess program", "I played chess yesterday", ""]) assert.equal(parseChessRequest(text), null, text);
});
test("a saved game comes back, and a damaged one does not", () => {
  const saved = readSaved(JSON.stringify({ moves: ["e4", "e5"], you: "b", strength: "strong" })); assert.deepEqual(saved.game.history(), ["e4", "e5"]); assert.equal(saved.you, "b"); for (const bad of [null, "", "{}", "{", JSON.stringify({ moves: ["e4", "Ke4"], you: "w" }), JSON.stringify({ moves: [], you: "x" })]) assert.equal(readSaved(bad), null);
});
test("the view is wired in and its libraries are clean", () => {
  const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), html = read("../ui/index.html"), view = read("../ui/chess-view.mjs"); for (const name of view.match(/const PARTS = \[([^\]]+)\]/)[1].match(/[a-z]+/g)) assert.ok(html.includes(`data-chess="${name}"`), name);
  assert.ok(html.includes('id="nav-chess"')); assert.ok(read("../ui/tool-library.mjs").includes('"nav-chess"')); assert.ok(read("../ui/olympus-entities.mjs").includes('"nav-chess": "chess"')); assert.ok(read("../ui/app.js").includes("parseChessAsk(asked)")); assert.match(read("../ui/conversation-store.mjs"), /"chess"/);
  for (const [file, licence] of [["rules", /BSD-2-Clause/], ["engine", /MIT License/]]) { const code = read(`../ui/vendor/chess/${file}.min.js`); assert.match(code.split("\n")[0], licence); assert.doesNotMatch(code, /new Function|\beval\(/); }
});

test("two people can share the board, and she speaks of white and black", () => {
  assert.deepEqual(parseChessRequest("play chess with my daughter"), { side: "both", strength: null, fresh: false }); assert.equal(parseChessRequest("let's play two player chess").side, "both"); assert.equal(parseChessRequest("play chess with you").side, null);
  const take = step("e4 d5", "exd5"); assert.equal(sideWords(take.move), "White takes the pawn on d5 with the pawn."); assert.equal(sideWords(step("e4", "Nf6").move), "Black moves the knight to f6."); assert.equal(sideWords(step("e4 e5 Nf3 Nc6 Bc4 Bc5", "O-O").move), "White castles.");
  assert.equal(whoIsAhead(take.game, "both"), "White is ahead by 1 point"); assert.equal(whoIsAhead(newGame(), "both"), "Even on pieces"); assert.equal(ending(after("f3 e5 g4 Qh4#"), "both").text, "Checkmate. Black wins.");
});
test("danger is what the board shows", () => {
  const game = after("e4 e5 Nf3 Nc6 Bc4 a6 Nc3 b5"); assert.equal(dangerWords(game, "w"), "Your bishop on c4 is in danger."); assert.equal(dangerWords(newGame(), "w"), "Nothing of yours is in danger."); assert.equal(dangerWords(after("e4 e5 Nf3 a6"), "w"), "Nothing of yours is in danger. You could take my pawn on e5."); assert.equal(dangerWords(after("e4 Nf6 e5"), "both"), "The knight on f6 is in danger.");
});
test("moves are read in the languages of her menus, and hers can be named", () => {
  const game = after("e4 d5 Nc3 Nf6"); for (const [said, san] of [["Springer nach f3", "Nf3"], ["mi caballo a f3", "Nf3"], ["cavalier en f3", "Nf3"], ["Dame nach h5", "Qh5"], ["Läufer nach b5", "Bb5+"], ["alfil a c4", "Bc4"]]) assert.equal(readMove(game, said)?.move?.san, san, said);
  assert.equal(readMove(after("e4 e5 Nf3 d6 Nxe5"), "take the knight on e5").move.san, "dxe5"); assert.match(readMove(game, "take the pawn on d5").problem, /More than one/); assert.match(readMove(game, "take a7").problem, /Nothing of yours can take on a7/); assert.equal(readMove(game, "tell me about the knight on d5"), null);
});
test("the game before stays for a look back", () => {
  const kept = readSaved(JSON.stringify({ moves: [], you: "w", strength: "easy", past: { moves: ["e4", "e5"], you: "both" } })); assert.deepEqual(kept.past.game.history(), ["e4", "e5"]); assert.equal(kept.past.you, "both"); assert.equal(readSaved(JSON.stringify({ moves: ["e4"], you: "w", past: { moves: ["Ke9"], you: "w" } })).past, null);
});
test("the board fills the free part of any window, whichever way it is turned", () => {
  const points = [[-5.7, -0.46, 5.1], [5.7, -0.46, 5.1], [-5.7, -0.46, -5.1], [5.7, -0.46, -5.1], [-4, 1.55, -3.7], [4, 1.55, 3.7]], half = Math.tan(28 * Math.PI / 360);
  for (const [wide, tall, free] of [[1148, 889, { left: 24, right: 370, top: 78, bottom: 84 }], [2246, 1369, { left: 30, right: 470, top: 100, bottom: 108 }], [412, 440, { left: 0, right: 0, top: 4, bottom: 4 }]]) for (const yaw of [0, 0.6, Math.PI]) for (const pitch of [0.2, steepness(wide - free.left - free.right, tall - free.top - free.bottom), 1.54]) {
    const { far, x, y, back } = framed({ points, yaw, pitch, fov: 28, wide, tall, free }), right = [Math.cos(yaw), 0, -Math.sin(yaw)], up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)], dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
    const on = points.map(p => { const d = [p[0], p[1] - 0.2, p[2]], deep = far - dot(d, back), size = tall / 2 / half / deep; return [wide / 2 + dot(d, right) * size - x, tall / 2 - dot(d, up) * size + y]; }), xs = on.map(p => p[0]), ys = on.map(p => p[1]), room = [free.left, wide - free.right, free.top, tall - free.bottom];
    assert.ok(Math.min(...xs) >= room[0] - 1 && Math.max(...xs) <= room[1] + 1 && Math.min(...ys) >= room[2] - 1 && Math.max(...ys) <= room[3] + 1, `${wide} ${yaw} ${pitch} ${[Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(Math.round)}`);
    assert.ok(Math.max(...xs) - Math.min(...xs) > (room[1] - room[0]) * 0.985 || Math.max(...ys) - Math.min(...ys) > (room[3] - room[2]) * 0.985, "it touches one pair of edges");
  }
});
test("where the room is tall the taken pieces make way, and the squares are bigger", () => {
  const none = { left: 0, right: 0, top: 4, bottom: 4 }, far = (tallStep, phone, wide, tall, free) => framed({ points: outline(tallStep, phone), yaw: 0, pitch: steepness(wide - free.left - free.right, tall - free.top - free.bottom), fov: 28, wide, tall, free }).far;
  assert.ok(upright(390, 402) && upright(754, 727) && !upright(360, 277) && !upright(1746, 1161));
  // The nearer the camera may stand, the bigger every square: at least a tenth on a PC window, a sixth on a phone.
  assert.ok(far(false, true, 390, 410, none) / far(true, true, 390, 410, none) > 1.16); const pc = { left: 24, right: 370, top: 78, bottom: 84 }; assert.ok(far(false, false, 1148, 889, pc) / far(true, false, 1148, 889, pc) > 1.1);
  for (const tallStep of [true, false]) for (const color of ["w", "b"]) {
    const all = Array.from({ length: 15 }, (_, i) => shelfAt(color, i, tallStep)), edge = Math.max(...outline(tallStep, true).map(p => p[0])), end = Math.max(...outline(tallStep, true).map(p => p[2]));
    for (const { x, z } of all) { assert.ok(Math.max(Math.abs(x), Math.abs(z)) > 4.75, "beside the board, not on it"); assert.ok(Math.abs(x) + 0.2 <= edge && Math.abs(z) + 0.2 <= end, "in the picture"); }
    assert.equal(new Set(all.map(({ x, z }) => `${x.toFixed(2)} ${z.toFixed(2)}`)).size, 15);
  }
});
