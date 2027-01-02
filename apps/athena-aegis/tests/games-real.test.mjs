// GAMES-REAL-1: chess, sudoku, solitaire, crosswords, the word game, jigsaws, coins, dice, picks and scores, talked to as people really do.
import test from "node:test";
import assert from "node:assert/strict";
import { newGame } from "../ui/chess-source.mjs";
import { chessFacts } from "../ui/games-facts.mjs";
import { boardSays } from "../ui/games-chess.mjs";
import { gameReal, luckNext, namesIn } from "../ui/games-real.mjs";
import { parseChance } from "../ui/chance.mjs";
import { createScores } from "../ui/scores-game.mjs";
import { answerScore, parseScoreRequest } from "../ui/scores-source.mjs";
import { createSudoku } from "../ui/sudoku-game.mjs";

const over = (on, more = {}) => words => gameReal(words, { on, near: true, ...more });
const wishes = (read, rows) => { for (const [words, want] of rows) assert.deepEqual(read(words), want, words); };

test("the rules of chess come from fixed text, in and out of a game", () => {
  for (const [words, want] of [["how does the knight move", /L: two squares/], ["what is castling", /king goes two squares toward a rook/], ["what is en passant", /one square|at once/], ["how many points is a rook", /five points/], ["which piece is worth the most", /queen nine/],
    ["what is a stalemate", /is a draw/], ["what's the difference between check and checkmate", /no way out/], ["how do the pieces set up", /queen goes on her own color/], ["who goes first in chess", /White always/], ["how do i win", /checkmate/], ["can pawns go backwards", /^No\./]]) assert.match(chessFacts(words, true) ?? "", want, words);
  for (const words of ["how does the king move", "how do i win", "what is a fork", "what's a good first move", "who goes first"]) assert.equal(chessFacts(words, false), null, `${words}: may be about anything`);
  // Over a board "where can my knight go" is about that very knight.
  assert.deepEqual(over("chess")("where can my knight go"), { ask: "moves", piece: "n", on: "chess" });
});

test("talk over a chess board is read", () => {
  wishes(over("chess"), [["you go first", { do: "side", side: "b", on: "chess" }], ["im a beginner", { do: "level", level: "gentle", on: "chess" }], ["take that back", { do: "back", on: "chess" }], ["can i take back two moves", { do: "back", times: 2, on: "chess" }], ["what should i do here", { do: "hint", on: "chess" }], ["should i take it", { do: "hint", on: "chess" }],
    ["is my queen in danger", { ask: "safe", piece: "q", yours: false, on: "chess" }], ["am i in check", { ask: "safe", piece: "k", on: "chess" }], ["who is winning", { ask: "ahead", on: "chess" }], ["why did you move that", { ask: "why", on: "chess" }], ["i give up", { do: "resign", on: "chess" }], ["can we start over", { do: "fresh", on: "chess" }]]);
  const puzzle = over("chess", { chess: { mode: "puzzle" } }); wishes(puzzle, [["i dont get it", { do: "hint", on: "chess" }], ["show me the answer", { do: "solution", on: "chess" }], ["give me an easier one", { do: "next", by: -250, on: "chess" }], ["another one", { do: "next", on: "chess" }]]);
  wishes(words => gameReal(words, { on: "", near: false }), [["i want to play chess with my son", { on: "chess", do: "side", side: "both" }], ["continue our chess game", { on: "chess", do: "play" }], ["can we play chess but easy", { on: "chess", do: "level", level: "gentle", fresh: true }]]);
  assert.match(gameReal("can i play against my wife on her phone", { on: "" }).say, /not on two devices/);
});

test("the board answers from the position", () => {
  const game = newGame(), say = (ask, more = {}) => boardSays({ ask, ...more }, { game, you: "w", level: "easy", mode: "game" }); assert.match(say("ahead"), /only begun/);
  game.move("e4"); game.move("d5"); assert.match(say("safe", { piece: "p" }), /e4/); assert.match(say("last"), /pawn from d7 to d5/);
  game.move("exd5"); game.move("Qxd5"); assert.match(say("taken"), /You have lost a pawn\. I have lost a pawn\./); assert.match(say("ahead"), /^It is even/); assert.match(say("safe", { piece: "q", yours: true }), /My queen on d5 is safe/);
  game.move("Nc3"); game.move("Qe5+"); assert.equal(say("safe", { piece: "k" }), "Your king is in check. That has to be answered right away."); assert.match(say("over"), /^Not over\. You are in check/); assert.match(say("moves", { piece: "n" }), /You are in check|can go to e2/); assert.match(say("castle"), /Not now: your king is in check/);
});

test("sudoku, solitaire, crossword, the word game and the jigsaw understand what is said over them", () => {
  wishes(over("sudoku"), [["whats wrong", { do: "check", on: "sudoku" }], ["fill in the rest", { do: "reveal", on: "sudoku" }], ["put a 5 in the top left corner", { do: "put", at: 0, number: 5, on: "sudoku" }], ["put 3 in the top middle", { do: "put", at: 4, number: 3, on: "sudoku" }], ["i think the middle one is a 7", { do: "put", at: 40, number: 7, on: "sudoku" }], ["whats in row 2 column 3", { do: "tell", at: 11, on: "sudoku" }], ["show me where the 5s go", { do: "left", number: 5, on: "sudoku" }], ["fix my mistakes", { do: "fix", on: "sudoku" }], ["notes on", { do: "notes", show: true, on: "sudoku" }], ["too hard give me an easier one", { old: "make it easier", on: "sudoku" }], ["why is it a 1", { asked: "hint", on: "sudoku" }]]);
  wishes(over("solitaire"), [["draw three cards", { do: "turn", turn: 3, on: "solitaire" }], ["change it to three cards", { do: "turn", turn: 3, on: "solitaire" }], ["turn over a card", { do: "draw", on: "solitaire" }], ["where can i put the 7", { do: "where", rank: 6, suit: undefined, on: "solitaire" }], ["can i move the queen of hearts", { do: "where", rank: 11, suit: "hearts", on: "solitaire" }], ["how many cards are left in the pack", { do: "pack", on: "solitaire" }], ["finish it for me", { do: "finish", on: "solitaire" }]]);
  assert.match(over("solitaire")("can i put a red on a red").say, /^No\./); assert.match(over("solitaire")("can i put a red 6 on a black 7")?.say ?? "Yes", /Yes/); assert.match(over("solitaire")("whats an empty column for").say, /Only a king/);
  wishes(over("crossword"), [["whats 5 across", { do: "read", number: 5, down: false, on: "crossword" }], ["show me the answer to 3 down", { do: "tell", number: 3, down: true, on: "crossword" }], ["i think 1 across is tiger", { do: "fill", text: "tiger", number: 1, down: false, on: "crossword" }], ["is it apple", { do: "fill", text: "apple", on: "crossword" }], ["another clue", { do: "read", next: true, on: "crossword" }], ["whats the first letter of 1 across", { do: "letter", number: 1, down: false, on: "crossword" }], ["a hard one", { kind: "large", on: "crossword" }]]);
  assert.match(over("crossword", { crossword: { busy: true } })("print it").say, /still writing/);
  wishes(over("guess", { guess: { letters: 5 } }), [["crane", { do: "try", word: "crane", on: "guess" }], ["what letters are left", { do: "letters", on: "guess" }], ["is there an e", { do: "has", letter: "e", on: "guess" }], ["just tell me the word", { old: "i give up", on: "guess" }]]);
  // "Hint" has four letters, and is still a cry for help.
  assert.deepEqual(over("guess", { guess: { letters: 4 } })("hint"), { press: "give me a letter", on: "guess" }); assert.match(over("guess", { guess: { letters: 4 } })("house").say, /five letters/); assert.match(over("guess")("what do the colors mean").say, /^Gold:/);
  wishes(over("jigsaw"), [["make it 24", { do: "count", count: 24, on: "jigsaw" }], ["a flower one", { do: "picture", picture: "flowers", on: "jigsaw" }], ["where does this piece go", { press: "give me a hint", on: "jigsaw" }]]); assert.match(over("jigsaw")("a picture of a cat").say, /no picture of that/);
});

test("what is about something else goes its own way, also with a game open", () => {
  for (const on of ["chess", "sudoku", "solitaire", "crossword", "guess", "jigsaw"]) for (const words of ["why do cats purr", "no milk", "it's raining", "is it cold", "is my shopping list on my phone", "can i work from home", "should i take the car", "make a picture of a dog", "take a photo", "do you love me", "start the timer", "what can you do", "i'm good", "turn it off", "add milk to my list", "what's the weather like"])
    assert.equal(gameReal(words, { on, near: false, guess: { letters: 5 } }), null, `${on}: ${words}`);
  assert.match(over("sudoku")("well done").say, /^Thank you/);
});

test("games that are not here, and games at the table", () => {
  const say = words => gameReal(words, { on: "", near: false });
  assert.match(say("do you have uno").say, /keep the score/); assert.match(say("lets play tic tac toe").say, /I don't have that game/); assert.match(say("any card games").say, /Solitaire/); assert.match(say("im bored lets play something").say, /Just say which one/); assert.match(say("what can i play with my kids").say, /jigsaw/);
  // Told in passing: she offers, and keeps nothing by herself.
  assert.deepEqual(say("we're playing uno with mom and dad"), { on: "", say: "Have fun. Shall I keep the score?", offer: "keep score for mom and dad and me" }); assert.equal(say("the lakers are playing the bulls"), null);
});

test("coins, dice and picks go on", () => {
  const first = () => 0, next = (words, last, names, picked, left) => { const got = luckNext(words, last, names, picked, left); return got?.ask ?? got?.say(first) ?? null; };
  assert.equal(next("heads i win", "Heads."), "Heads. You win."); assert.equal(next("flip again", "Tails. I win."), "flip a coin"); assert.equal(next("best of three", "Heads."), "flip a coin three times"); assert.equal(next("who won", "Heads, tails, heads. That is 2 heads and 1 tail."), "Heads, 2 to 1.");
  assert.equal(next("whats the total", "You rolled 5 and 4. That is 9 in all."), "9."); assert.equal(next("who won", "You: 4. Me: 1. You win."), "You did, 4 to 1."); assert.equal(next("two dice", "You rolled 1."), "roll two dice");
  const names = ["Anna", "Ben", "Cara", "Dan"], said = "Ben. Picked at random from 4 choices.";
  assert.equal(next("another one", said, names, ["Ben"]), "pick one: Anna, Cara, Dan"); assert.equal(next("not ben", said, names, ["Ben"]), "pick one: Anna, Cara, Dan"); assert.equal(luckNext("not ben", said, names, ["Ben"]).gone, "Ben"); assert.equal(next("again", said, names, ["Ben"], ["Cara"]), "pick one: Anna, Ben, Cara, Dan"); assert.equal(next("make two teams", said, names, ["Ben"]), "split Anna, Ben, Cara and Dan into two teams"); assert.equal(next("who got picked", said, names, ["Ben"]), said);
  for (const words of ["pick a name from this list Anna, Ben, Cara and Dan", "split Anna, Ben, Cara and Dan into two teams", "shuffle these names: Anna, Ben, Cara, Dan", "draw a name out of a hat: Anna, Ben, Cara, Dan"]) assert.deepEqual(namesIn(words), names, words);
  assert.equal(parseChance("who picks first me or my wife", "", first), "You. Picked at random from 2 choices."); assert.equal(parseChance("we need to decide whos doing dishes me tom or anna", "", () => 1), "Tom. Picked at random from 3 choices."); assert.equal(parseChance("who plays Lakers or Celtics", "", first), null);
});

test("the score keeper hears how people say it", () => {
  const scores = createScores({ storage: null }); let more = { lately: false };
  const say = words => { const wish = parseScoreRequest(words, scores, more); if (!wish) return null; const told = answerScore(wish, scores); more = { lately: true, asked: !!wish.anew && wish.do === "open" || wish.do === "begin" && !!wish.count, young: !!wish.young, offer: told.offer ?? null }; return told.text; };
  say("keep score for me"); say("its me and sarah"); assert.equal(say("i got 10 points"), "You have 10 now and lead."); assert.equal(say("sarah won that round with 15"), "Sarah has 15 now and leads."); assert.equal(say("take 5 off mine"), "You have 5 now. Sarah leads with 15."); assert.equal(say("what's the difference"), "Sarah is 10 ahead of you."); assert.match(say("how many rounds have we played"), /^2 rounds/);
  assert.match(say("keep score for scrabble"), /the score from before/); assert.equal(say("mom 24"), "I am keeping score. The score: Mom 24."); assert.equal(say("dad 31"), "The score: Dad 31, Mom 24."); assert.match(say("rename lisa to ann"), /^Lisa is not in this game yet/);
  say("keep score for 3 players"); assert.match(say("john, mike and lisa"), /^I am keeping score/); assert.equal(say("Zoe got 9"), "Zoe is not in this game yet. Shall I add Zoe with 9?"); assert.match(say("yes"), /Zoe 9/);
  assert.equal(say("timer 10"), null); assert.equal(say("chapter 5"), null);
});

test("a sudoku is started over, filled in, and knows what is wrong", () => {
  const play = createSudoku({ storage: null, random: () => .3 }), free = play.game.values.findIndex(value => !value), right = play.game.full[free]; play.write(free, right % 9 + 1); assert.equal(play.wrong, 1); play.restart(); assert.equal(play.game.values[free], 0); play.reveal(); assert.deepEqual([...play.game.values], [...play.game.full]); assert.equal(play.done, true); assert.equal(play.solved, 0, "what she filled in is no win of the owner's");
});
