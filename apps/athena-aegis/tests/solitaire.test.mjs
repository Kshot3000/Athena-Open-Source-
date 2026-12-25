// SOLITAIRE-1: the rules hold, every deal can be won both ways, a hint lies on
// a way that wins or says how far to go back to one, and an old or broken store
// never stops the game.
import assert from "node:assert/strict";
import test from "node:test";
import { DEALS } from "../ui/solitaire-deals.mjs";
import { SOLITAIRE_KEY, createSolitaire, faceOf } from "../ui/solitaire-game.mjs";
import { HOME, PACK, allowed, bestPlace, deal, findWay, isRed, isWon, lifted, moved, playsItself, rankOf, suitOf, turned } from "../ui/solitaire-logic.mjs";
import { parseSolitaireRequest, solitaireAnswer } from "../ui/solitaire-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { KEPT } from "../ui/privacy.mjs";
import { routeOf } from "./everyday/route.mjs";

/** The same chances every time. */
const chance = seed => () => { seed = seed * 1664525 + 1013904223 >>> 0; return seed / 2 ** 32; };
const store = (value = null) => { const map = new Map(value === null ? [] : [[SOLITAIRE_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key), saved: () => JSON.parse(map.get(SOLITAIRE_KEY)) }; };
const pause = async () => {}, all = table => [...table.deck, ...table.piles.flatMap(({ down, up }) => [...down, ...up]), ...table.homes.flatMap((count, suit) => Array.from({ length: count }, (_, rank) => suit * 13 + rank))].sort((a, b) => a - b);
const open = (piles, homes = [0, 0, 0, 0], deck = [], at = 0) => ({ deck, at, homes, piles: Array.from({ length: 7 }, (_, place) => ({ down: piles[place]?.down ?? [], up: piles[place]?.up ?? [] })) });
/** Plays a way by the rules alone, written here a second time. */
function follow(table, way, turn) {
  for (const move of way) {
    if (move === "turn") { table = turned(table, turn); continue; } const cards = lifted(table, move.from, move.count); assert.ok(cards);
    if (move.to >= HOME) { assert.equal(cards.length, 1); assert.equal(suitOf(cards[0]), move.to - HOME); assert.equal(rankOf(cards[0]), table.homes[move.to - HOME]); }
    else { const under = table.piles[move.to].up.at(-1); if (under === undefined) assert.equal(rankOf(cards[0]), 12); else { assert.equal(rankOf(under), rankOf(cards[0]) + 1); assert.notEqual(isRed(under), isRed(cards[0])); } }
    table = moved(table, move);
  }
  return table;
}

const DEAL_TWO = [36, 3, 51, 46, 1, 41];
test("a deal: 52 cards, seven columns with one card open, and the same for the same number", () => {
  const table = deal(2); assert.deepEqual(all(table), Array.from({ length: 52 }, (_, card) => card)); assert.deepEqual(table.piles.map(({ down, up }) => [down.length, up.length]), [0, 1, 2, 3, 4, 5, 6].map(down => [down, 1])); assert.equal(table.deck.length, 24);
  assert.deepEqual(deal(2), table); assert.notDeepEqual(deal(3), table); assert.deepEqual(table.deck.slice(0, 6), DEAL_TWO, "a kept game is dealt the same in every version");
});
test("the moves: other colour and one lower, kings to empty columns, homes from the ace", () => {
  const table = open([{ down: [20], up: [7] }, { up: [21] }, { up: [6 + 13, 5] }, {}, { up: [12, 24] }], [2, 0, 0, 0], [0, 40], 1);
  assert.ok(allowed(table, { from: 0, to: 1 })); assert.ok(!allowed(table, { from: 1, to: 0 })); assert.ok(allowed(table, { from: 2, to: 0, count: 2 })); assert.ok(!allowed(table, { from: 2, to: 0, count: 1 })); assert.ok(!allowed(table, { from: 0, to: 3 })); assert.ok(allowed(table, { from: 4, to: 3, count: 2 })); assert.ok(!allowed(table, { from: 4, to: 3, count: 3 })); assert.ok(!allowed(table, { from: 3, to: 1 })); assert.ok(!allowed(table, { from: 0, to: 0 }));
  const next = moved(table, { from: 0, to: 1, count: 1 }); assert.deepEqual(next.piles[0], { down: [], up: [20] }); assert.deepEqual(next.piles[1].up, [21, 7]); assert.deepEqual(table.piles[0], { down: [20], up: [7] }, "the table before stays as it was");
  assert.equal(bestPlace(table, 4, 2), null, "a king at the foot of its column stays"); assert.equal(bestPlace(table, 0, 1), 1); assert.equal(bestPlace(open([{ up: [2] }, { up: [16] }], [2, 0, 0, 0]), 0, 1), HOME, "home comes first"); assert.equal(bestPlace(table, PACK, 1), null);
});
test("the pack turns one or three at a time, and comes round again", () => {
  let table = open([], [0, 0, 0, 0], [1, 2, 3, 4, 5]); const seen = []; for (let round = 0; round < 4; round++) { table = turned(table, 3); seen.push(table.at); } assert.deepEqual(seen, [3, 5, 0, 3]); assert.deepEqual(lifted(table, PACK), [3]); assert.deepEqual(moved({ ...table, homes: [0, 0, 0, 0], piles: open([{ up: [17] }]).piles }, { from: PACK, to: 0 }).deck, [1, 2, 4, 5]);
});
test("every deal in the list can be won by the rules, one card at a time and three", () => {
  assert.equal(new Set(DEALS).size, 500); assert.ok(DEALS.every(Number.isSafeInteger));
  // Every fourth here, all of them when the list was made (docs/SOLITAIRE.md).
  for (const number of DEALS.filter((_, at) => at % 4 === 0)) for (const turn of [1, 3]) { const way = findWay(deal(number), turn); assert.ok(way, `deal ${number}, turning ${turn}`); assert.ok(isWon(follow(deal(number), way, turn))); }
});
test("a table that cannot be won is given up, and not called won", () => {
  // Two aces under kings that have no empty column to go to.
  const stuck = { deck: [], at: 0, homes: [0, 0, 0, 0], piles: [[0, 12], [13, 25], [26, 38], [39, 51], [1, 11], [14, 24], [27, 37]].map(([low, high]) => ({ down: [low], up: [high] })) }; assert.equal(findWay(stuck, 1), null);
});
test("the suits are exchanged in eight ways, and black stays apart from red", () => {
  const seen = new Set(); for (let twist = 0; twist < 8; twist++) { const faces = Array.from({ length: 52 }, (_, card) => faceOf(card, twist)); assert.equal(new Set(faces.map(({ suit, rank }) => suit * 13 + rank)).size, 52); faces.forEach((face, card) => { assert.equal(face.rank, rankOf(card)); assert.equal(face.red, face.suit % 2 === 1); assert.equal(face.red === isRed(card), twist < 4); }); seen.add([0, 13, 26, 39].map(card => faces[card].suit).join()); } assert.equal(seen.size, 8);
});
test("hints alone win a game, one way and the other, counted once", async () => {
  for (const turn of [1, 3]) {
    const storage = store(), play = createSolitaire({ storage, random: chance(turn), pause }); play.choose(turn); let steps = 0;
    while (!play.done) { const hint = await play.hint(); assert.ok(hint.move); const before = play.table.piles; assert.ok(play.play(hint.move)); if (hint.opens) assert.equal(play.table.piles[hint.move.from].down.length, before[hint.move.from].down.length - 1); assert.ok(++steps < 1000); }
    assert.equal(play.won, 1); assert.equal(play.hints, steps); assert.equal(await play.hint(), null); assert.equal(play.undo(), false); assert.equal(play.play("turn"), false);
    const later = createSolitaire({ storage, random: chance(5), pause }); assert.ok(later.done); assert.equal(later.turn, turn); later.another(); assert.ok(!later.done); assert.equal(later.moves, 0); assert.equal(later.won, 1);
  }
});
test("a stuck game says how far to go back, and from there it is won", async () => {
  let stuck = 0;
  for (let seed = 1; seed < 40 && stuck < 3; seed++) {
    const play = createSolitaire({ storage: store(), random: chance(seed), pause }), random = chance(seed + 100); play.choose(3);
    // Plays anything that fits, as somebody in a hurry would.
    for (let round = 0; round < 90 && !play.done; round++) { const moves = [0, 1, 2, 3, 4, 5, 6, PACK].map(from => ({ from, to: bestPlace(play.table, from, from === PACK ? 1 : Math.max(1, play.table.piles[from].up.length)), count: from === PACK ? 1 : Math.max(1, play.table.piles[from].up.length) })).filter(({ to }) => to !== null); play.play(moves.length && random() < .8 ? moves[Math.floor(random() * moves.length)] : "turn"); }
    const { moves } = play, hint = await play.hint(); if (!hint?.back) continue; stuck++; assert.ok(hint.back <= moves); assert.ok(play.undo(hint.back)); assert.equal(play.moves, moves - hint.back); assert.ok((await play.hint()).move); assert.ok(findWay(play.table, 3));
  }
  assert.equal(stuck, 3);
});
test("a hint that is looked for while the game goes on says nothing", async () => {
  const play = createSolitaire({ storage: store(), random: chance(4) }), asked = play.hint(); play.play("turn"); assert.equal(await asked, null);
});
test("when every card is open, the rest goes home by itself", () => {
  const up = suits => suits.map(([suit, rank]) => suit * 13 + rank), table = open([{ up: up([[0, 12], [1, 11]]) }, { up: up([[1, 12], [0, 11]]) }, { up: up([[2, 12]]) }], [11, 11, 12, 12], [51], 0);
  assert.ok(playsItself(table, 1)); assert.ok(!playsItself(table, 3), "three at a time may hide a card for good"); assert.ok(!playsItself({ ...table, piles: [{ down: [3], up: [4] }, ...table.piles.slice(1)] }, 1));
});
test("finishing plays only what is allowed, to the end", async () => {
  const play = createSolitaire({ storage: store(), random: chance(8), pause }); while (!play.playsItself && !play.done) { assert.equal(play.finish(), false); play.play((await play.hint()).move); } let steps = 0; while (play.finish()) assert.ok(++steps < 500); assert.ok(play.done); assert.equal(play.won, 1);
});
test("each way of turning keeps its own game between visits, with all of its moves", () => {
  const storage = store(), play = createSolitaire({ storage, random: chance(11), pause }); play.play("turn"); play.play("turn"); const { table } = play; play.choose(3); play.play("turn"); assert.equal(play.table.at, 3);
  const later = createSolitaire({ storage, pause }); assert.equal(later.turn, 3); assert.equal(later.table.at, 3); later.choose(1); assert.deepEqual(later.table, table); assert.ok(later.undo()); assert.equal(later.table.at, 1); later.choose(2); assert.equal(later.turn, 1);
});
test("a broken or odd store starts anew, and moves that are none end the game where they stand", () => {
  for (const kept of ["{", "null", "[]", { turn: 9, games: 5, won: { 1: -3 } }, { games: { 1: { deal: "2" } } }, { games: { 1: { deal: -1, moves: "." } } }]) { const play = createSolitaire({ storage: store(kept), random: chance(2), pause }); assert.equal(play.turn, 1); assert.equal(play.won, 0); assert.equal(play.moves, 0); assert.deepEqual(all(play.table).length, 52); assert.ok(!play.done); }
  for (const [moves, left] of [["..", 2], [".fff.", 1], [".?..", 1], [7, 0], [".00", 1], [".".repeat(30000), 0]]) assert.equal(createSolitaire({ storage: store({ games: { 1: { deal: 2, twist: 99, moves } } }), pause }).moves, left);
  for (const storage of [null, { getItem: () => null, setItem: () => { throw new Error("full"); } }]) assert.ok(createSolitaire({ storage, random: chance(2), pause }).play("turn"));
});
test("asked for in plain words", () => {
  for (const ask of ["play solitaire", "Solitaire", "Hey Athena, let's play solitaire!", "deal me a game of solitaire", "klondike solitaire", "let's play cards", "play a card game", "play patience", "vamos a jugar al solitario", "joue au solitaire avec moi", "Lass uns Solitär spielen", "giochiamo a solitario", "quero jogar paciência"]) assert.deepEqual(parseSolitaireRequest(ask), {}, ask);
  for (const [ask, turn] of [["play solitaire three cards at a time", 3], ["draw 3 solitaire", 3], ["three card solitaire", 3], ["solitaire, draw one", 1], ["solitaire turning one card at a time", 1]]) assert.deepEqual(parseSolitaireRequest(ask), { turn }, ask);
  for (const ask of ["how do I play solitaire", "a solitaire diamond ring", "patience", "I have no patience", "have patience with me", "who invented solitaire", "make me a birthday card", "don't play solitaire", "thank you for the cards", "do you like playing cards", "remind me to play solitaire at 5", "play a game", "make flash cards", "what card games are there", "", "solitaire ".repeat(20)]) assert.equal(parseSolitaireRequest(ask), null, ask);
  assert.equal(routeOf("play solitaire"), "solitaire"); assert.equal(routeOf("open solitaire"), "solitaire"); assert.equal(routeOf("play sudoku"), "sudoku");
});
test("what she says and what a card is called has its words in every language", async () => {
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const turn of [undefined, 1, 3]) assert.ok(translate(solitaireAnswer({ turn })), code);
    for (const text of ["Queen of hearts", "10 of spades", "I see no way to win from here. Go back 7 moves and there is one.", "This card can go home. That turns over a hidden card.", "Your game will be lost. Press New game again to deal another.", "It took 120 moves. You did it without a hint. You have won 4 games."]) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.doesNotMatch(told, /\b(?:of|hearts|Queen|moves|card|the)\b/); }
  }
});
test("a child may play it, and privacy names it", () => { assert.ok(CHILD_SCREENS.includes("nav-solitaire")); assert.ok(KEPT.find(({ id }) => id === "solitaire").keys.includes(SOLITAIRE_KEY)); });
