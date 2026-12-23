import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newGame } from "../ui/chess-source.mjs";
import { IDEAS, expected, isRight, parsePuzzleRequest, pickPuzzle, puzzleHint, readProgress, readPuzzles, scored, setPuzzle, solvedWords, task } from "../ui/chess-puzzles.mjs";
import { moveNote, parseChessAsk, parseReviewRequest, readGame, readMoves, tally, tallyWords, turningPoint, gameWords, curveOf } from "../ui/chess-review.mjs";
import { search } from "../ui/chess-worker.mjs";

const text = readFileSync(new URL("../ui/vendor/chess/puzzles.txt", import.meta.url), "utf8"), book = readPuzzles(text);

test("every puzzle can be played to its end, and a checkmate is one", () => {
  assert.equal(book.length, text.trim().split("\n").length); assert.ok(book.length > 1400); assert.equal(new Set(book.map(p => p.id)).size, book.length);
  for (const p of book) { const state = setPuzzle(p); assert.equal(p.moves.length % 2, 0, p.id); for (let move; move = expected(state); state.next++) { if (state.next % 2) assert.equal(state.game.turn(), state.you, p.id); state.game.move(move); } if (p.mate) assert.ok(state.game.isCheckmate(), p.id); assert.equal(Math.ceil((p.moves.length - 1) / 2), p.mate || Math.ceil((p.moves.length - 1) / 2), p.id); }
  for (const idea of Object.keys(IDEAS)) assert.ok(book.filter(p => p.idea === idea).length >= 60, idea); assert.ok(book[0].rating < 700 && book.at(-1).rating > 2200);
});
test("the next puzzle is near the owner's level, new, and of the kind asked for", () => {
  let p = readProgress(null); const first = pickPuzzle(book, p, { chance: () => 0 }); assert.ok(Math.abs(first.rating - 900) < 60); p = scored(p, first, true); assert.ok(p.at > 900); assert.deepEqual([p.tried, p.solved, p.run, p.done], [1, 1, 1, [first.id]]); assert.notEqual(pickPuzzle(book, p, { chance: () => 0 }).id, first.id);
  const missed = scored(p, first, false); assert.ok(missed.at < p.at); assert.deepEqual([missed.tried, missed.solved, missed.run, missed.done.length], [2, 1, 0, 1]);
  assert.equal(pickPuzzle(book, p, { idea: "fork" }).idea, "fork"); assert.equal(pickPuzzle(book, p, { mate: 2 }).mate, 2); assert.ok(pickPuzzle(book, p, { by: 300 }).rating > pickPuzzle(book, p, { by: -300 }).rating); assert.equal(pickPuzzle([], p), null);
  // Somebody who plays like 1500 is found to be near it.
  let seed = 5; const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647; let far = readProgress(null); for (let i = 0; i < 80; i++) { const z = pickPuzzle(book, far, { chance }); far = scored(far, z, chance() < 1 / (1 + 10 ** ((z.rating - 1500) / 400))); } assert.ok(far.at > 1300 && far.at < 1700, String(far.at));
  for (const bad of [null, "", "{}", '{"at":-5,"tried":0,"solved":0,"run":0,"done":[]}', '{"at":900,"tried":1,"solved":2,"run":0,"done":[]}']) assert.equal(readProgress(bad).at, 900); assert.deepEqual(readProgress(JSON.stringify(p)), p);
});
test("the right move, any checkmate and nothing else is right, and hints go step by step", () => {
  const two = setPuzzle(book.find(p => p.mate === 2)); two.game.move(expected(two)); two.next++; const want = expected(two), type = two.game.get(want.from).type; assert.ok(isRight(two, want)); assert.equal(two.game.moves({ verbose: true }).filter(m => isRight(two, m)).length, 1);
  assert.equal(puzzleHint(two).text, IDEAS[two.puzzle.idea].look); two.helped = 1; assert.match(puzzleHint(two).text, new RegExp(`on ${want.from}\\.$`)); two.helped = 2; assert.deepEqual([puzzleHint(two).from, puzzleHint(two).to], [want.from, want.to]); assert.ok(type); assert.equal(task(two.puzzle), "Find checkmate in two."); assert.ok(!solvedWords(two).startsWith("Well found"));
  // Two ways to mate: both count.
  const both = { puzzle: { moves: ["g8h8", "a1a8"], idea: "mateIn1", mate: 1 }, game: newGame(), next: 1 }; both.game.load("7k/8/6K1/8/8/8/1R6/R7 w - - 0 1"); assert.ok(isRight(both, { from: "b2", to: "b8" })); assert.ok(!isRight(both, { from: "b2", to: "b7" }));
});
test("asks for puzzles and look backs open the board, other talk does not", () => {
  for (const [said, want] of [["give me a chess puzzle", {}], ["Athena, can you give me an easy chess puzzle?", { by: -300 }], ["show me a mate in two", { mate: 2 }], ["a chess puzzle with a fork", { idea: "fork" }], ["chess tactics", {}]]) assert.deepEqual(parsePuzzleRequest(said), { idea: null, mate: 0, by: 0, ...want }, said);
  for (const said of ["puzzle", "crossword puzzle", "give me a problem", "jigsaw puzzles", "my chess problem at work is that nobody plays"]) assert.equal(parsePuzzleRequest(said), null, said); assert.ok(parsePuzzleRequest("another puzzle", true));
  for (const said of ["review my chess game", "look back over our game", "can you analyze my last game", "let's go over the chess game"]) assert.equal(parseReviewRequest(said), true, said); for (const said of ["review the document", "go over the plan", "the game last night"]) assert.equal(parseReviewRequest(said), false, said);
  assert.deepEqual(parseChessAsk("review my chess game"), { review: true }); assert.equal(parseChessAsk("play chess as black").side, "b"); assert.ok(parseChessAsk("chess puzzle").puzzle); assert.equal(parseChessAsk("what is chess"), null);
});
test("a look back finds the real mistakes and does not invent any", async () => {
  const look = async (moves, you = "w") => { const list = readGame(newGame(moves.split(" "))), told = []; assert.equal(await readMoves(list, async o => search(o), { tell: i => told.push(i) }), true); assert.deepEqual(told, list.map((_, i) => i)); return { list, you }; };
  const trap = await look("e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#"); assert.equal(trap.list[turningPoint(trap.list)].san, "Nxf7"); assert.match(moveNote(trap.list[8], "w"), /^A big slip\. Better was the bishop from c4 to f7\. It took my pawn\.$/); assert.equal(tallyWords("Athena", tally(trap.list, "b")), "Athena: no slips"); assert.match(gameWords(trap.list), /It turned at move 5, with Nxf7\./); assert.equal(curveOf(trap.list, "w").at(-1), -1); assert.equal(curveOf(trap.list, "b").at(-1), 1);
  const missed = await look("f3 e5 g4 a6 e4"); assert.match(moveNote(missed.list[3], "w"), /^There was a checkmate here\. Better was the queen from d8 to h4\. It was checkmate\.$/);
  // Morphy at the opera: his sacrifices are not slips.
  const opera = await look("e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#"); assert.equal(tally(opera.list, "w").big + tally(opera.list, "w").slips, 0);
  let going = true; const list = readGame(newGame(["e4", "e5", "Nf3"])); assert.equal(await readMoves(list, async o => { going = false; return search(o); }, { going: () => going }), false); assert.equal(list[0].kind, null);
});
