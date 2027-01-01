// SCORES-1: sums, steps back, who leads, and which sentences belong to the game.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LARGEST, SCORES_KEY, createScores } from "../ui/scores-game.mjs";
import { answerScore, parseScoreRequest } from "../ui/scores-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { routeOf } from "./everyday/route.mjs";

const store = (value = null) => { const map = new Map(value === null ? [] : [[SCORES_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
const table = (names = ["Anna", "Ben", "Carl"], more) => { const scores = createScores(more); scores.begin(names); return scores; }, all = scores => scores.players.map((_, who) => scores.total(who));

test("points add up, and every step can be taken back", () => {
  const scores = table(); for (const [who, points] of [[0, 12], [1, 7], [0, -5], [2, 7]]) assert.ok(scores.add(who, points)); assert.deepEqual(all(scores), [7, 7, 7]); assert.deepEqual(scores.best(), [0, 1, 2]);
  for (const [who, points] of [[3, 5], [-1, 5], [0, 0], [0, 1.5], [0, NaN], [0, LARGEST + 1]]) assert.equal(scores.add(who, points), false);
  assert.deepEqual(scores.undo(), { kind: "points", who: 2, points: 7 }); assert.deepEqual(all(scores), [7, 7, 0]); scores.lowest(true); assert.deepEqual(scores.best(), [2]); assert.deepEqual(scores.order, [2, 0, 1]);
});
test("an end counts as a win, and stops counting when it is taken back", () => {
  const scores = table(); assert.equal(scores.finish(), false); scores.add(1, 9); assert.ok(scores.finish()); assert.equal(scores.finish(), false); assert.equal(scores.add(0, 3), false); assert.equal(scores.players[1].wins, 1);
  assert.equal(scores.undo().kind, "end"); assert.equal(scores.players[1].wins, 0); scores.finish(); scores.again(); assert.deepEqual(all(scores), [0, 0, 0]); assert.equal(scores.players[1].wins, 1); assert.equal(scores.undo().kind, "game"); assert.equal(scores.total(1), 9); assert.ok(scores.done);
});
test("a new game sets the old one aside, not away", () => {
  const scores = table(); scores.add(0, 4); scores.begin(["Dan", "Eve"]); assert.equal(scores.undo().kind, "game"); assert.deepEqual(scores.players.map(({ name }) => name), ["Anna", "Ben", "Carl"]); assert.equal(scores.total(0), 4); assert.equal(scores.undo().kind, "points"); assert.equal(scores.undo(), null);
});
test("players come and go, and the others keep their points", () => {
  const scores = table(); scores.add(0, 4); scores.add(1, 5); scores.add(2, 6); assert.ok(scores.change([{ name: "Carl", from: 2 }, { name: "dora", from: -1 }, { name: "Annie", from: 0 }])); assert.deepEqual(scores.players.map(({ name }) => name), ["Carl", "Dora", "Annie"]); assert.deepEqual(all(scores), [6, 0, 4]); assert.equal(scores.change([{ name: " ", from: 0 }]), false);
  assert.deepEqual(table(["Sam", "sam", "  Sam ", "", "x".repeat(50)]).players.map(({ name }) => name), ["Sam", "Sam 2", "Sam 3", `X${"x".repeat(27)}`]); assert.equal(table(Array(14).fill("P")).players.length, 10);
});
test("kept between visits, and a broken store is no game", () => {
  const storage = store(), scores = table(["Anna", "Ben"], { storage }); scores.add(0, 3); scores.again(); scores.add(1, 8); const later = createScores({ storage }); assert.deepEqual(all(later), [0, 8]); later.undo(); assert.equal(later.undo().kind, "game"); assert.deepEqual(all(later), [3, 0]);
  for (const kept of ["{", "null", "[]", { players: [] }, { players: [{ name: "" }] }, { players: "x" }]) assert.equal(createScores({ storage: store(kept) }).players.length, 0);
  const odd = createScores({ storage: store({ players: [{ name: "A", wins: "x" }], marks: [[0, 5], [4, 5], [0, "9"], null], done: 1, at: "x" }) }); assert.deepEqual(all(odd), [5]); assert.equal(odd.done, false); assert.equal(odd.fresh, false);
  const full = table(["A", "B"], { storage: { getItem: () => null, setItem: () => { throw new Error("full"); } } }); assert.ok(full.add(0, 1));
});
test("a game is begun in plain words", () => {
  for (const ask of ["keep score", "Hey Athena, keep score please", "Can you keep score for us?", "keep track of our points", "open the scoreboard", "I need a score keeper", "keep score for our game of Uno", "keep score while we play cards", "lleva el marcador", "compte les points", "Zähl die Punkte", "tieni il punteggio", "marque os pontos"]) assert.equal(parseScoreRequest(ask)?.do, "open", ask);
  for (const [ask, names, low = false] of [["Keep score for Anna, Ben and Carl", ["Anna", "Ben", "Carl"]], ["start a scoreboard with Mom and Dad", ["Mom", "Dad"]], ["keep score between me and Uncle Joe, lowest score wins", ["me", "Uncle Joe"], true]]) { const wish = parseScoreRequest(ask); assert.deepEqual([wish.do, wish.names, wish.low], ["begin", names, low], ask); }
  assert.equal(parseScoreRequest("keep score for four players").count, 4);
  for (const ask of ["keep score of the Lakers game", "what's the score", "Anna gets 12", "who's winning", "build me a scoreboard app", "how do you keep score in bowling", "my credit score", "remind me to keep score at 5", "", "keep score ".repeat(30)]) assert.equal(parseScoreRequest(ask), null, ask);
  assert.equal(routeOf("keep score for Anna and Ben"), "score"); assert.equal(routeOf("open the score keeper"), "score"); assert.equal(routeOf("show me the scores"), "now");
});
test("points count only for the names at the table, and only while the game is fresh", () => {
  let clock = 0; const scores = createScores({ now: () => clock }); scores.begin(["Anna Miller", "Ben", "Mom and Dad", "Me"], { me: 3 });
  for (const [ask, entries] of [["Anna gets 12", [[0, 12]]], ["add twelve to ben", [[1, 12]]], ["take 5 points from Ben", [[1, -5]]], ["Ben lost 3", [[1, -3]]], ["give Mom and Dad a hundred and five points", [[2, 105]]], ["I got 20", [[3, 20]]], ["12 points for me", [[3, 12]]], ["Anna 12, Ben 7 and Mom and Dad 0", [[0, 12], [1, 7]]], ["Ben -4, me 3", [[1, -4], [3, 3]]], ["Ben 10 points", [[1, 10]]], ["Anna gets twenty-one and Ben loses 2", [[0, 21], [1, -2]]]]) assert.deepEqual(parseScoreRequest(ask, scores), { do: "add", entries }, ask);
  for (const ask of ["Ben 10", "Anna got 3 tickets", "Dora gets 5", "Anna has 12 now", "I got 20 emails", "Bennet gets 5", "tell Ben I get 5", "what's the score of the Lakers game"]) assert.equal(parseScoreRequest(ask, scores), null, ask);
  for (const ask of ["who's winning?", "what's the score", "who won"]) assert.deepEqual(parseScoreRequest(ask, scores), { do: "tell" }, ask); assert.deepEqual(parseScoreRequest("what's Anna's score", scores), { do: "tell", who: 0 }); assert.deepEqual(parseScoreRequest("how many points do I have", scores), { do: "tell", who: 3 });
  assert.equal(parseScoreRequest("undo the last score", scores).do, "undo"); assert.equal(parseScoreRequest("reset the scores", scores).do, "again"); assert.equal(parseScoreRequest("game over", scores), null, "nothing was played"); scores.add(0, 1); assert.equal(parseScoreRequest("game over", scores).do, "finish"); assert.equal(parseScoreRequest("play again", scores), null);
  clock = 13 * 3_600_000; for (const ask of ["Anna gets 12", "who's winning?", "reset the scores"]) assert.equal(parseScoreRequest(ask, scores), null, ask);
});
test("what she and the page say is known in every language", async () => {
  const said = [], run = names => { const scores = createScores(); for (const ask of [`keep score for ${names}, lowest score wins`, "who's winning", "highest score wins", "Ben gets 5", "me 5, Ben 0", "who's winning", "I get 12", "what's my score", "what's Ben's score", "undo that score", "Ben gets 1", "game over", "undo that score", "me 3, Ben 1", "game over", "play again", "undo that score"]) { const wish = parseScoreRequest(ask, scores); assert.ok(wish, ask); said.push(answerScore(wish, scores, { owner: () => names.startsWith("Kim") ? "Kim" : "", listed: names => names.join(", ") }).text); } }; run("me and Ben"); run("Ben and me");
  const scores = createScores(); said.push(answerScore({ do: "open" }, scores).text, answerScore({ do: "undo" }, scores).text); scores.begin(["Ben"]); said.push(answerScore({ do: "open" }, scores).text, answerScore({ do: "add", entries: [[0, LARGEST + 1]] }, scores).text);
  const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), start = page.indexOf('<dialog id="scores"'), dialog = page.slice(start, page.indexOf("</dialog>", start)); said.push(...[...dialog.matchAll(/>([^<>\s×+][^<>]*)</g), ...dialog.matchAll(/aria-label="([^"]+)"/g)].map(hit => hit[1]), "Player 3", "Name of player 3", "Remove player 3", "You win!", "Anna wins!", "A tie: Anna, Ben", "1 game won", "4 games won", "Everybody starts at zero. Undo brings the last game back.", "No more fits into this game. Finish it and start a new one.", "Take points away", "Take back a digit", "Back to the game");
  for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of said) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.deepEqual((told.match(/\d+/g) ?? []).filter(n => !text.includes("gets 5") || n !== "5"), (text.match(/\d+/g) ?? []).filter(n => !text.includes("gets 5") || n !== "5"), `${code}: ${text}`); } }
});
test("it stays on the device, a child may use it, and Privacy names it", () => {
  for (const file of ["game", "source", "view"]) assert.doesNotMatch(readFileSync(new URL(`../ui/scores-${file}.mjs`, import.meta.url), "utf8").replace("http://www.w3.org/2000/svg", ""), /https:|localStorage|innerHTML|fetch\(/);
  assert.ok(CHILD_SCREENS.includes("nav-scores")); const kept = KEPT.find(kind => kind.id === "scores"), storage = store(); table(["Anna", "Ben"], { storage }); assert.equal(countKept(kept, storage), 2);
});

test("PLAYER-3D-1: everyone has an animal, and keeps it when somebody else leaves", async () => {
  const { existsSync } = await import("node:fs"), { facesOf, MOST, createScores } = await import("../ui/scores-game.mjs"), { FACES } = await import("../ui/scores-view.mjs");
  assert.equal(FACES.length, MOST); for (const face of FACES) assert.ok(existsSync(new URL(`../ui/assets/toys/${face}.webp`, import.meta.url)), face);
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) };
  const scores = createScores({ storage }); scores.begin(["Anna", "Ben", "Cara"]); assert.deepEqual(facesOf(scores.players), [0, 1, 2]);
  scores.change([{ name: "Anna", from: 0 }, { name: "Cara", from: 2 }]); assert.deepEqual(facesOf(scores.players), [0, 2]);
  scores.change([{ name: "Anna", from: 0 }, { name: "Cara", from: 1 }, { name: "Dan", from: -1 }]); assert.deepEqual(facesOf(scores.players), [0, 2, 1]);
  assert.deepEqual(facesOf(createScores({ storage }).players), [0, 2, 1], "after a start too");
});
