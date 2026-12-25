// JIGSAW-1: every cut fits, a puzzle is kept as it lies and a broken store
// never stops it, and it is asked for in plain words.
import assert from "node:assert/strict";
import test from "node:test";
import { JIGSAW_KEY, JIGSAW_PHOTO_KEY, createJigsaw } from "../ui/jigsaw-game.mjs";
import { COUNTS, KNOB, atRim, besides, cutPieces, gridFor, trace } from "../ui/jigsaw-logic.mjs";
import { jigsawAnswer, nearestCount, parseJigsawRequest } from "../ui/jigsaw-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { routeOf } from "./everyday/route.mjs";

const store = (start = {}, room = Infinity) => { const map = new Map(Object.entries(start)); return { map, getItem: key => map.get(key) ?? null, setItem(key, value) { if (value.length > room) throw new Error("full"); map.set(key, value); }, removeItem: key => map.delete(key) }; };
const PHOTO = "data:image/jpeg;base64,AAAA";

test("a picture of any shape is cut into exactly the pieces asked for", () => {
  for (const count of COUNTS) for (const tall of [1 / 2.4, .56, .75, 1, 1.33, 1.78, 2.4]) { const { cols, rows } = gridFor(count, tall); assert.equal(cols * rows, count); const shape = tall / rows * cols; assert.ok(shape > .45 && shape < 2.2, `${count} of ${tall}: ${shape}`); }
  assert.deepEqual(gridFor(48, .75), { cols: 8, rows: 6 }); assert.deepEqual(gridFor(48, 1.33), { cols: 6, rows: 8 });
});
test("neighbours share their edge, knobs stay in their room and the rim is straight", () => {
  for (const seed of [1, 7, 4e9]) {
    const cols = 8, rows = 6, tall = .75, pieces = cutPieces({ cols, rows, tall, seed }), w = 1 / cols, h = tall / rows, room = KNOB * Math.min(w, h), places = (id, side) => pieces[id][side].map(([x, y]) => [x + id % cols * w, y + Math.floor(id / cols) * h]);
    const same = (a, b) => { assert.equal(a.length, b.length); a.forEach(([x, y], at) => { assert.ok(Math.abs(x - b[at][0]) < 1e-9 && Math.abs(y - b[at][1]) < 1e-9); }); };
    for (let id = 0; id < cols * rows; id++) {
      if (id % cols < cols - 1) same(places(id, 1), places(id + 1, 3).reverse()); if (id + cols < cols * rows) same(places(id, 2).reverse(), places(id + cols, 0));
      const sides = [id < cols, id % cols === cols - 1, id >= cols * (rows - 1), id % cols === 0]; sides.forEach((rim, side) => assert.equal(pieces[id][side].length, rim ? 2 : 10));
      // The curves themselves, not only their handles, stay in the room a piece is given.
      const path = { at: null, moveTo(...to) { this.at = to; }, lineTo(...to) { this.at = to; }, closePath() {}, bezierCurveTo(ax, ay, bx, by, x, y) { for (let part = 0; part <= 1; part += .1) { const rest = 1 - part, mix = (p, a, b, q) => rest ** 3 * p + 3 * rest * rest * part * a + 3 * rest * part * part * b + part ** 3 * q, px = mix(this.at[0], ax, bx, x), py = mix(this.at[1], ay, by, y); assert.ok(px >= -room && px <= w + room && py >= -room && py <= h + room, `${id}`); } this.at = [x, y]; } };
      trace(path, pieces[id]);
    }
  }
  assert.deepEqual(besides(0, 4, 3), [1, 4]); assert.ok(atRim(0, 4, 3)); assert.ok(!atRim(5, 4, 3));
});
test("pieces join on the table, move as one and go home together", () => {
  const play = createJigsaw({ storage: store(), random: () => .3 }); play.start({ picture: "sea", count: 12, tall: .75 }); assert.equal(play.left, 12); assert.equal(play.begun, false);
  play.take(5, .3, .2); assert.equal(play.drop(5, .03), null); play.take(6, .31, .21); assert.equal(play.drop(6, .03), "joined"); assert.equal(play.held(6).length, 2); assert.equal(play.game.pieces[5].x, .31);
  play.take(8, .31, .21); assert.equal(play.drop(8, .03), null, "only neighbours join"); assert.ok(play.putBack(8, 0)); assert.equal(play.game.tray[0], 8); assert.equal(play.putBack(5), false, "two that hang together stay out");
  play.move(6, -.3, -.2); assert.equal(play.drop(6, .03), "home"); assert.equal(play.left, 10); assert.ok(play.begun);
});
test("hints finish any puzzle, and it counts once", () => {
  for (const count of COUNTS) { const storage = store(), play = createJigsaw({ storage }); play.start({ picture: "own", count, tall: 1, src: PHOTO }); assert.ok(storage.map.has(JIGSAW_PHOTO_KEY)); for (let turn = 0; turn < count; turn++) { const id = play.next(); assert.deepEqual(play.solve(id), [id]); play.save(); } assert.ok(play.done); assert.equal(play.next(), null); assert.equal(play.won, 1); assert.equal(play.game.hints, count); assert.ok(!storage.map.has(JIGSAW_PHOTO_KEY), "the photo goes with its puzzle"); const later = createJigsaw({ storage }); assert.equal(later.won, 1); assert.equal(later.game, null); }
});
test("it is there again as it lay, photo and all", () => {
  const storage = store(), play = createJigsaw({ storage }); play.start({ picture: "own", count: 24, tall: 1.5, src: PHOTO }); const [a, b, d] = play.game.tray; play.take(a, .1, -.2); play.take(b, .25, .125); play.solve(d); assert.ok(play.save());
  const later = createJigsaw({ storage }); assert.deepEqual(later.game, play.game); assert.equal(later.photo, PHOTO); assert.ok(later.begun);
  const kind = KEPT.find(({ id }) => id === "jigsaw"); assert.deepEqual(kind.keys, [JIGSAW_KEY, JIGSAW_PHOTO_KEY]); assert.equal(countKept(kind, storage), 1); later.forget(); assert.equal(storage.map.size, 0); assert.equal(countKept(kind, storage), 0);
});
test("a broken store starts anew, a full one still lets you play", () => {
  const good = (() => { const storage = store(), play = createJigsaw({ storage }); play.start({ picture: "sea", count: 12, tall: 1 }); return JSON.parse(storage.map.get(JIGSAW_KEY)); })(), odd = change => JSON.stringify({ ...good, won: 3, games: [{ ...good.games[0], ...change }] });
  for (const kept of ["{", "null", "[]", '{"games":5}', odd({ tray: [0, 0] }), odd({ tray: [99] }), odd({ table: [[1, "x", 0, 1]] }), odd({ tray: [], table: [5] }), odd({ cols: 5 }), odd({ tall: 9 }), odd({ seed: -1 }), odd({ picture: "own" })]) assert.equal(createJigsaw({ storage: store({ [JIGSAW_KEY]: kept }) }).game, null, kept);
  assert.equal(createJigsaw({ storage: store({ [JIGSAW_KEY]: odd({}) }) }).won, 3); assert.equal(createJigsaw({ storage: store({ [JIGSAW_KEY]: odd({ picture: "own" }), [JIGSAW_PHOTO_KEY]: '{"src":"https://example.com/x.jpg"}' }) }).game, null, "a kept photo is never an address");
  const small = store({}, 100), play = createJigsaw({ storage: small }); play.start({ picture: "own", count: 12, tall: 1, src: PHOTO + "A".repeat(200) }); assert.equal(play.kept, false); assert.equal(play.game.pieces.length, 12); assert.ok(!small.map.has(JIGSAW_PHOTO_KEY)); assert.equal(play.save(), false); assert.ok(createJigsaw({ storage: null }).left === 0);
});
test("asked for in plain words", () => {
  for (const ask of ["jigsaw puzzle", "play a jigsaw puzzle", "Hey Athena, let's do a jigsaw puzzle together!", "I want to do a jigsaw", "can you make me a jigsaw puzzle please", "open the jigsaw", "vamos a hacer un rompecabezas", "faisons un puzzle", "Lass uns ein Puzzle machen", "facciamo un puzzle", "vamos montar um quebra-cabeça"]) assert.deepEqual(parseJigsawRequest(ask), {}, ask);
  for (const ask of ["make a jigsaw puzzle of my photo", "turn my photo into a jigsaw puzzle", "make a puzzle out of my picture", "turn a picture of my dog into a puzzle", "make a jigsaw from one of my photos", "Mach ein Puzzle aus meinem Foto", "fais-moi un puzzle avec ma photo"]) assert.deepEqual(parseJigsawRequest(ask), { own: true }, ask);
  for (const [ask, count] of [["a 48 piece jigsaw puzzle", 48], ["give me a 100-piece puzzle", 100], ["jigsaw puzzle with 24 pieces", 24], ["make a 500 piece jigsaw", 500], ["ein 100-teiliges Puzzle", 100]]) assert.deepEqual(parseJigsawRequest(ask), { count, asked: true }, ask);
  assert.deepEqual(parseJigsawRequest("an easy jigsaw puzzle"), { count: 12 }); assert.deepEqual(parseJigsawRequest("a hard jigsaw"), { count: 150 });
  assert.deepEqual(parseJigsawRequest("jigsaw puzzle of the ocean"), { picture: "sea" }); assert.deepEqual(parseJigsawRequest("make me a christmas jigsaw puzzle"), null); assert.deepEqual(parseJigsawRequest("make a jigsaw puzzle of a tiger"), { unknown: true });
  for (const ask of ["turn this into a puzzle", "make a jigsaw out of it", "make a jigsaw puzzle", "turn my photo into a puzzle"]) assert.equal(parseJigsawRequest(ask, { photo: true })?.here, true, ask);
  for (const ask of ["turn this into a puzzle", "what is a jigsaw", "which jigsaw blade for plywood", "how do I use a jigsaw", "I need a jigsaw", "buy a new jigsaw", "who invented the jigsaw puzzle", "give me a puzzle", "puzzle", "a picture puzzle", "chess puzzle", "help me with this puzzle", "make a jigsaw of wood", "remind me to finish the jigsaw", "", "jigsaw ".repeat(30)]) assert.equal(parseJigsawRequest(ask), null, ask);
  for (const ask of ["play a jigsaw puzzle", "make a jigsaw puzzle of my photo", "open the jigsaw", "do a jigsaw puzzle"]) assert.equal(routeOf(ask), "jigsaw", ask); assert.notEqual(routeOf("give me a chess puzzle"), "jigsaw");
});
test("what she says is true, and has its words in every language", async () => {
  assert.equal(nearestCount(100, 150), 96); assert.equal(nearestCount(1000, 48), 48); assert.match(jigsawAnswer({ asked: true, count: 500 }), /The most I cut here is 150 pieces\.$/); assert.doesNotMatch(jigsawAnswer({ count: 150 }, { most: 48 }), /most/); assert.match(jigsawAnswer({}, { begun: true }), /you began/); assert.match(jigsawAnswer({ here: true }, { begun: true }), /not finished/);
  for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const wish of [{}, { here: true }, { own: true }, { picture: "sea" }, { unknown: true }, { asked: true, count: 900 }]) for (const begun of [false, true]) { const told = translate(jigsawAnswer(wish, { begun })); assert.ok(told, `${code}: ${JSON.stringify(wish)}`); assert.doesNotMatch(told, /\b(?:the|your|pieces|puzzle you|photo of)\b/); } assert.ok(translate("All 48 pieces are home. You used 3 hints. You have finished 4 puzzles."), code); }
});
test("a child may play it", () => assert.ok(CHILD_SCREENS.includes("nav-jigsaw")));
