// SCORE-TALK-1: the rest of what people say over a game, and what must stay out of it.
import assert from "node:assert/strict";
import test from "node:test";
import { SCORES_KEY, createScores } from "../ui/scores-game.mjs";
import { answerScore, parseScoreRequest } from "../ui/scores-source.mjs";
import { requests } from "./everyday/route.mjs";
import { makeTranslator } from "../ui/language.mjs";

const table = (names = ["Anna", "Ben", "Me"], more = {}) => { const scores = createScores(more); scores.begin(names, { me: names.indexOf("Me"), to: more.to }); return scores; }, all = scores => scores.players.map((_, who) => scores.total(who)), names = scores => scores.players.map(player => player.name);
/** Said one after the other, right after a word about the score. @returns her last answer */
const talk = (scores, ...said) => said.map(each => { const wish = parseScoreRequest(each, scores, { lately: true }); assert.ok(wish, each); return answerScore(wish, scores).text; }).at(-1);

test("points for several at once", () => {
  for (const [said, want] of [["everyone gets 5", [5, 5, 5]], ["Everybody else gets 5", null], ["Anna gets 12 and everybody else gets 3", [12, 3, 3]], ["everyone but Ben gets 10 points", [10, 0, 10]], ["Anna and Ben both got 5 points", [5, 5, 0]], ["give Anna and me 7 each", [7, 0, 7]], ["anna just got 12 points", [12, 0, 0]], ["12 points Anna", [12, 0, 0]], ["add ten to Anna's score", [10, 0, 0]], ["take 5 off Ben's score", [0, -5, 0]], ["put 10 on Ben", [0, 10, 0]],
    ["Anna gets minus 5", [-5, 0, 0]], ["Ben got 1,500", [0, 1500, 0]], ["Ben gets nothing, Anna gets 5", [5, 0, 0]], ["me 20", [0, 0, 20]]]) {
    const scores = table(), wish = parseScoreRequest(said, scores, { lately: true }); if (!want) { assert.equal(wish, null, said); continue; } assert.equal(wish?.do, "add", said); answerScore(wish, scores); assert.deepEqual(all(scores), want, said);
  }
  const scores = table(); assert.equal(talk(scores, "Anna gets 4", "Ben gets 0"), "The score of Ben: 0."); assert.equal(scores.marks.length, 1); assert.equal(talk(scores, "Anna gets 7.5"), "The sheet takes whole points only. Say “Anna got 7” or “Anna got 8”.", "no half of it is written"); assert.equal(scores.marks.length, 1);
});
test("what was wrong is put right", () => {
  const after = (first, second) => { const scores = table(); const text = talk(scores, ...[first].flat(), second); return [all(scores), text]; };
  for (const [first, second, want] of [["Anna gets 12", "no, 15", [15, 0, 0]], ["Anna gets 12", "make it 15 instead of 12", [15, 0, 0]], ["Anna gets 12", "I meant 15", [15, 0, 0]], ["Anna gets 12", "no, that was for Ben", [0, 12, 0]], ["Anna gets 12", "that was Ben, not Anna", [0, 12, 0]], ["Anna gets 12", "I meant Ben", [0, 12, 0]], ["Anna gets 12", "no, Ben got 15", [0, 15, 0]], ["Ben loses 5", "make it 7", [0, -7, 0]],
    ["Anna 12, Ben 5", "no, Anna got 15", [15, 5, 0]], ["Anna 12, Ben 5", "undo that", [0, 0, 0]], [["Ben gets 3", "Anna 12, Ben 5"], "take that back", [0, 3, 0]], [["Anna gets 1", "Ben gets 2", "Anna gets 3"], "undo the last two scores", [1, 0, 0]], [["Anna gets 10", "Anna is at 30"], "no, 35", [35, 0, 0]]]) assert.deepEqual(after(first, second)[0], want, `${first} / ${second}`);
  assert.deepEqual(after("Anna gets 12", "no, 15")[1], "Changed. The score: Anna 15, Ben 0, Me 0."); const [sums, text] = after("Anna 12, Ben 5", "no, 15"); assert.deepEqual(sums, [12, 5, 0]); assert.match(text, /^I am not sure which one/);
  const scores = table(); talk(scores, "Anna gets 40", "set Ben's score to 30", "Anna is at 25", "I'm at 7"); assert.deepEqual(all(scores), [25, 30, 7]); talk(scores, "undo", "my score should be 7"); assert.deepEqual(all(scores), [25, 30, 7]); talk(scores, "undo"); assert.deepEqual(all(scores), [25, 30, 0]);
});
test("words that fit anything count only right after the score", () => {
  const scores = table(); scores.add(0, 5);
  for (const said of ["undo that", "undo", "take that back", "no, 15", "make it 15", "I meant Ben", "Ben 10", "new game", "start over", "Carl joined", "Ben left", "remove Ben", "add milk", "again", "add enemies to the game", "the limit is 50", "make me 5", "how much do I need", "forget that"]) assert.equal(parseScoreRequest(said, scores), null, said);
  for (const said of ["add milk to the list", "make it shorter", "no, thanks", "I meant the other one", "Ben gets married in June", "what's the weather", "it is raining", "music is playing", "Who is playing?", "remind me at 5", "that was fun", "Anna is 12 years old", "Anna is funny", "call Ben", "call Anna at 5", "call Anna tomorrow", "add milk", "dinner is ready", "Ben has 3 kids", "set a timer for 10 minutes", "set an alarm for 7", "make it 15 minutes", "delete that", "tell me a joke", "forget it", "I'll take 5", "Ben is leaving at 5", "Anna is playing the piano", "is Ben coming too", "how much does a car need", "she left"]) assert.ok(!parseScoreRequest(said, scores, { lately: true }) || said === "delete that", said);
  // Nothing on the list of everyday requests is taken by a game on the table.
  const taken = requests.filter(({ want, ask }) => !want.includes("score") && parseScoreRequest(ask, table(["Anna", "Ben", "Sarah", "Me"]), { lately: true })).map(({ ask }) => ask); assert.deepEqual(taken, ["what's the score", "show me the scores"], "these two mean the game, as before");
  const old = createScores({ now: () => 0 }); assert.equal(parseScoreRequest("undo that", old, { lately: true }), null);
});
test("a game to a number of points", () => {
  for (const [said, wish] of [["keep score for Anna and Ben, first to 100", { names: ["Anna", "Ben"], low: false, to: 100 }], ["keep score for Anna and Ben to 500", { names: ["Anna", "Ben"], low: false, to: 500 }], ["keep score between me and Ben, playing to 50, lowest score wins", { names: ["me", "Ben"], low: true, to: 50 }]]) { const got = parseScoreRequest(said); assert.deepEqual([got.names, got.low, got.to], [wish.names, wish.low, wish.to], said); }
  const scores = createScores(); assert.equal(answerScore(parseScoreRequest("keep score for Anna, Ben and me, first to 100 wins"), scores).text, "I am keeping score. First to 100 wins. Say it like this: Anna gets 5."); assert.equal(scores.to, 100);
  assert.equal(talk(scores, "Anna gets 80", "how much does Anna need to win"), "Anna needs 20 more to reach 100."); assert.equal(talk(scores, "Anna gets 25"), "Anna has 105 now and leads. Anna has reached 100. Say “game over” when you are done."); assert.equal(talk(scores, "Anna gets 5"), "Anna has 110 now and leads.", "said once"); assert.equal(talk(scores, "play to 200"), "First to 200 wins."); talk(scores, "game over", "play again"); assert.equal(scores.to, 200);
  assert.equal(parseScoreRequest("to 50", scores, { lately: true }), null);
});
test("players come, go and get their names, and one step brings them back", () => {
  const scores = table(["Player 1", "Player 2"]); talk(scores, "player one gets 5", "player 1 is Anna", "call player 2 Ben"); assert.deepEqual(names(scores), ["Anna", "Ben"]); assert.deepEqual(all(scores), [5, 0]);
  assert.equal(talk(scores, "Ben gets 3", "Carl is playing too"), "The score: Anna 5, Ben 3, Carl 0."); talk(scores, "Dora and Eve want to play too", "add another player"); assert.deepEqual(names(scores), ["Anna", "Ben", "Carl", "Dora", "Eve", "Player 6"]); talk(scores, "Anna is playing too"); assert.equal(scores.players.length, 6);
  assert.equal(talk(scores, "Ben left"), "Ben is out of the game. The score: Anna 5, Carl 0, Dora 0, Eve 0 and Player 6 0.".replace(" and Player", ", Player")); assert.match(talk(scores, "undo that"), /^Taken back\. The score: Anna 5, Ben 3/); assert.deepEqual(all(scores).slice(0, 2), [5, 3]); talk(scores, "undo"); assert.deepEqual(all(scores).slice(0, 2), [5, 0], "then the entries go on");
  assert.equal(talk(scores, "Zoe gets 5"), "Zoe is not in this game yet. Shall I add Zoe with 5?"); assert.equal(parseScoreRequest("she gets 5", scores, { lately: true }), null);
  const two = table(["Anna", "Ben"]); two.change([{ name: "Anna", from: 0 }, { name: "Ben", from: 1 }]); assert.equal(two.canUndo, false, "nothing was changed"); const ten = table(Array.from({ length: 10 }, (_, at) => `P${at}`)); assert.equal(talk(ten, "Carl joined"), "No more than ten can play.");
});
test("names as speech writes them", () => {
  const scores = table(["Sarah", "Jon", "Carl"]); talk(scores, "Sara gets 5", "John gets 7", "Karl got 3"); assert.deepEqual(all(scores), [5, 7, 3]); assert.equal(parseScoreRequest("Joan gets 5", scores), null);
  const both = table(["Anna", "Ana"]); talk(both, "Ana gets 5"); assert.deepEqual(all(both), [0, 5]); const al = table(["Al", "Ben"]); talk(al, "All of us got 5"); assert.deepEqual(all(al), [5, 5]);
});
test("us and them, games begun in other words, and the next one", () => {
  const scores = createScores(); answerScore(parseScoreRequest("keep score us versus them"), scores); talk(scores, "we got 20", "they get 5"); assert.deepEqual(all(scores), [20, 5]);
  for (const said of ["we're playing Uno, keep score", "start a score for Uno"]) assert.equal(parseScoreRequest(said)?.do, "open", said);
  for (const [said, who] of [["keep score, Anna, Ben and me", ["Anna", "Ben", "me"]], ["Anna and Ben are playing, keep score", ["Anna", "Ben"]], ["let's play Uno, keep score for Anna and Ben", ["Anna", "Ben"]], ["keep score for Scrabble with Anna and Ben", ["Anna", "Ben"]], ["keep score with Anna", ["me", "Anna"]]]) assert.deepEqual(parseScoreRequest(said)?.names, who, said);
  for (const said of ["keep score of the game between the Lakers and the Celtics", "how do I keep score", "what's the score for the Lakers", "do they keep score in golf", "keep points in mind"]) assert.equal(parseScoreRequest(said), null, said);
  talk(scores, "start a new game with Anna and Ben"); assert.deepEqual(names(scores), ["Anna", "Ben"]); talk(scores, "Ben gets 9", "Ben won"); assert.ok(scores.done); assert.equal(talk(scores, "Anna gets 5"), "That game is over. Say “play again” for a new one."); talk(scores, "new game"); assert.deepEqual(all(scores), [0, 0]); assert.equal(talk(scores, "how many games has Ben won"), "Games won: Anna 0 and Ben 1."); assert.equal(talk(scores, "Ben gets 9", "Anna gets 4", "Anna won"), "Ben leads with 9. The score: Ben 9, Anna 4.", "the points decide");
});
test("how far behind", () => {
  const scores = table(); talk(scores, "Anna 10, Ben 4"); assert.equal(talk(scores, "how far behind am I"), "You are 10 behind Anna."); assert.equal(talk(scores, "how far ahead is Anna"), "Anna is 6 ahead of Ben."); assert.equal(talk(scores, "I got 30", "how much does Ben need to catch up"), "Ben is 26 behind you."); assert.equal(talk(scores, "what was the last score"), "The last one: Me 30.");
});
test("a game kept by an older Athena is read, and the goal is kept", () => {
  const map = new Map([[SCORES_KEY, JSON.stringify({ players: [{ name: "Anna", wins: 1 }, { name: "Ben", wins: 0 }], marks: [[0, 5]], low: false, done: false, at: Date.now() })]]), storage = { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) };
  const scores = createScores({ storage }); assert.deepEqual([scores.to, all(scores)], [0, [5, 0]]); talk(scores, "first to 50", "Ben gets 9"); assert.deepEqual([createScores({ storage }).to, all(createScores({ storage }))], [50, [5, 9]]);
  for (const to of ["50", -5, 1.5, 1e9, null]) { map.set(SCORES_KEY, JSON.stringify({ players: [{ name: "A" }], marks: [], to })); assert.equal(createScores({ storage }).to, 0); }
});
test("all of it is known in every language", async () => {
  const said = [], keep = scores => (...lines) => { for (const line of lines) said.push(talk(scores, line)); };
  const one = keep(table()); one("first to 20", "Anna gets 5", "no, 6", "how much does Ben need to win", "how much do I need to win", "how far behind is Ben", "how far behind am I", "how far ahead is Anna", "I got 30", "how far ahead am I", "how far behind is Anna", "Zoe gets 5", "Carl joined", "Carl left", "undo that", "everyone gets 14", "what was the last score", "how many games has Anna won", "Anna 2, Ben 3", "no, 9", "play to 90, lowest score wins", "game over", "Anna gets 5");
  const two = keep(table()); two("Anna 3, me 9", "how far ahead am I", "I get 3"); const three = keep(table(["Anna", "Ben"])); three("play to 5", "Anna gets 5"); said.push(answerScore({ do: "join", names: Array(10).fill("P").map((name, at) => name + at) }, table()).text);
  for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of said) { const told = translate(text); assert.ok(told && told !== text, `${code}: ${text}`); assert.deepEqual(told.match(/\d+/g) ?? [], text.match(/\d+/g) ?? [], `${code}: ${text}: ${told}`); } }
});

test("SCORE-HAS-1: right after a word about the score, \"Ben has 12\" is his score, and the same people play again", () => {
  const scores = table(); assert.match(talk(scores, "Ben has 12"), /^Ben has 12 now/); assert.match(talk(scores, "I have 25"), /^You have 25 now/); assert.deepEqual(all(scores), [0, 12, 25]);
  for (const said of ["Ben has 12 cats", "I have 2 kids"]) assert.equal(parseScoreRequest(said, scores, { lately: true }), null, said); assert.equal(parseScoreRequest("I have 25", scores), null);
  assert.match(talk(scores, "what does Ben need to win"), /^Ben is 13 behind/); talk(scores, "start over with the same people"); assert.deepEqual(all(scores), [0, 0, 0]);
});
