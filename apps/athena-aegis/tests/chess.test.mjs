import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STRENGTHS, afterMine, balance, bookMove, captured, ending, hintWords, loose, moveWords, newGame, openingName, openings, parseChessRequest, readMove, readSaved, whoIsAhead } from "../ui/chess-source.mjs";
import { search } from "../ui/chess-worker.mjs";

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
  const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), html = read("../ui/index.html"), view = read("../ui/chess-view.mjs"); for (const name of view.match(/Object\.fromEntries\(\[([^\]]+)\]/)[1].match(/[a-z]+/g)) assert.ok(html.includes(`data-chess="${name}"`), name);
  assert.ok(html.includes('id="nav-chess"')); assert.ok(read("../ui/tool-library.mjs").includes('"nav-chess"')); assert.ok(read("../ui/olympus-entities.mjs").includes('"nav-chess": "chess"')); assert.ok(read("../ui/app.js").includes("parseChessRequest(content)")); assert.match(read("../ui/conversation-store.mjs"), /"chess"/);
  for (const [file, licence] of [["rules", /BSD-2-Clause/], ["engine", /MIT License/]]) { const code = read(`../ui/vendor/chess/${file}.min.js`); assert.match(code.split("\n")[0], licence); assert.doesNotMatch(code, /new Function|\beval\(/); }
});
