// GRAPH-TALK-1, BREATHE-TALK-1, BOARD-TALK-1: graphs, guided breathing and the whiteboard, talked to as people do.
import assert from "node:assert/strict";
import test from "node:test";
import { createBoard, boundsOfAll, moved, refOf } from "../ui/draw-board.mjs";
import { boardDoes } from "../ui/draw-does.mjs";
import { boardStart, boardTalk } from "../ui/draw-talk.mjs";
import { graphAnswered, graphStart, graphTalk, numbersTalk } from "../ui/graph-talk.mjs";
import { readNumbers } from "../ui/graph-numbers.mjs";
import { countsIn, paced, patternOf, waterStart, waterTalk } from "../ui/water-talk.mjs";
import { patternById } from "../ui/water-source.mjs";

test("a graph is asked for in everyday words", () => {
  const formula = said => graphStart(said)?.formula;
  assert.equal(formula("draw y = x squared"), "y = x squared"); assert.equal(formula("y equals two x plus one"), "y equals 2 x plus 1"); assert.equal(formula("make a graph of half x plus 3"), "0.5 x plus 3"); assert.equal(formula("can you graph two x minus 4"), "2 x minus 4");
  assert.equal(formula("graph a line with slope 2 that goes through 0 3"), "y = 2x + 3"); assert.equal(formula("draw a line with slope -1/2 and y intercept 4"), "y = -0.5x + 4"); assert.equal(formula("graph the line through (1,2) and (3,8)"), "y = 3x - 1"); assert.equal(formula("graph a line through 2,1 and 2,5"), "x = 2");
  assert.deepEqual(graphStart("make a graph of my weight 180 178 177 175"), { numbers: "180, 178, 177, 175" }); assert.deepEqual(graphStart("i weighed 180 178 177 and 175, graph it"), { numbers: "180, 178, 177, 175" });
  assert.deepEqual(graphStart("make a bar graph of 5 apples 3 oranges and 7 bananas"), { numbers: "apples: 5\noranges: 3\nbananas: 7", lines: true, look: "bars" }); assert.ok(graphStart("make me a graph").asked); assert.ok(graphAnswered("rent 1200 food 500 gas 150").numbers); assert.equal(graphAnswered("never mind"), null);
  for (const said of ["graph my weight", "draw a red square", "draw 3 stars", "draw a line", "plot a course", "show me the 3 best phones", "what is x if x + 2 = 5", "solve 2x + 1 = 7", "make a chart of the presidents", "add milk", "x marks the spot", "show me my sales", "what is 2 times 3", "make a plan for 3 days", "draw a card"]) assert.equal(graphStart(said), null, said);
});

test("the next sentence changes the graph, or is answered from it", () => {
  const last = { formula: "y = x squared" }, opens = said => graphTalk(said, last)?.open?.formula, says = (said, formula = last.formula) => graphTalk(said, { formula })?.answer;
  assert.equal(opens("make it steeper"), "y = 2x^2"); assert.equal(opens("make it a bit wider"), "y = 0.5x^2"); assert.equal(opens("move it up 3"), "y = x^2 + 3"); assert.equal(opens("move it 2 to the right"), "y = x^2 - 4x + 4"); assert.equal(opens("flip it upside down"), "y = -x^2"); assert.equal(opens("down two"), "y = x^2 - 2");
  assert.match(says("where does it cross zero"), /^It touches zero at x = 0/); assert.match(says("where does it cross zero", "y = x^2 - 4"), /at x = −2 and x = 2/); assert.match(says("what are the roots", "x^2 + 1"), /never crosses zero/); assert.match(says("what is the slope", "y = -2x + 1"), /^The slope is −2\. .* down 2/); assert.match(says("slope at 3"), /At x = 3 the slope is 6/);
  assert.match(says("highest point"), /no highest point.*lowest is \(0, 0\)/); assert.match(says("where's the vertex", "y = -(x-1)^2 + 5"), /highest point is \(1, 5\)/); assert.match(says("when is it 9"), /x = −3 and x = 3/); assert.match(says("area under it from 0 to 3"), /about 9\./); assert.match(says("what's the y intercept", "y = 3x - 4"), /at −4/); assert.match(says("make a table"), /\| 3 \| 9 \|/);
  const wave = { formula: "y = sin(x)" }; assert.match(graphTalk("make it taller", wave).say, /twice as tall.*2·sin\(x\)/); assert.match(graphTalk("make it wider", wave).say, /twice as wide.*sin\(0\.5·x\)/); assert.match(graphTalk("move it left 2", wave).say, /sin\(x \+ 2\)/); assert.match(says("where does it cross zero", wave.formula), /nearest the middle/);
  const two = { formula: "y = x^2, y = 2x + 1" }; for (const said of ["take off the second one", "remove the line", "just the first one", "get rid of y = 2x + 1"]) assert.equal(graphTalk(said, two).open.formula, "y = x^2", said); assert.equal(graphTalk("make it steeper", two).open.formula, "y = x^2, y = 4x + 1", "the newest one is meant");
  assert.deepEqual(graphTalk("show it from -3 to 3", last).window, [-3, 3]); assert.deepEqual({ ...graphTalk("what if a is 3", { formula: "y = a*x" }), say: 0 }, { letter: "a", value: 3, say: 0 }); assert.ok(graphTalk("start over", last).clear); assert.match(says("make it green"), /own color/);
  for (const said of ["what time is it", "thanks", "tell me a joke", "add milk", "turn it off", "who invented this", "how high is mount everest", "set a timer for 3 minutes"]) assert.equal(graphTalk(said, last), null, said);
});

test("numbers on a chart are changed and told about", () => {
  const typed = "180\n178\n177\n175", now = said => numbersTalk(said, { typed }), values = said => readNumbers(now(said).typed).values;
  assert.deepEqual(values("add 174"), [180, 178, 177, 175, 174]); assert.deepEqual(values("and 173 and 172"), [180, 178, 177, 175, 173, 172]); assert.deepEqual(values("remove the last one"), [180, 178, 177]); assert.deepEqual(values("change the second one to 179"), [180, 179, 177, 175]); assert.deepEqual(values("the first one was 181"), [181, 178, 177, 175]);
  assert.equal(now("label them mon tue wed thu").typed, "Mon: 180\nTue: 178\nWed: 177\nThu: 175"); assert.match(now("label them mon tue").say, /4 names.*heard 2/); assert.match(now("how much did i lose").say, /down by 5, from 180 to 175/); assert.match(now("is it going down").say, /going down, by about 1\.6/); assert.match(now("how many are under 178").say, /^2 of 4/); assert.match(now("whats next".replace("whats", "what's")).say, /about 173\.5\. That is only a straight line/);
  for (const said of ["add milk to the list", "what time is it", "thanks", "is it going to rain", "remind me at 5"]) assert.equal(now(said), null, said);
});

test("breathing starts in everyday words, and never for someone who cannot breathe", () => {
  assert.equal(waterStart("box breathing").breathe, "box"); assert.equal(waterStart("do the 4 7 8 one").breathe, "long"); assert.equal(waterStart("im stressed can we do some breathing").breathe, "slow"); assert.equal(waterStart("let's breathe").breathe, "slow"); assert.equal(waterStart("can we breathe together for 2 minutes").minutes, 2); assert.deepEqual(waterStart("breathe in for 4 and out for 8").steps, [["in", 4], ["out", 8]]);
  for (const said of ["help me breathe", "i can't breathe", "can you help me breathe", "my baby is breathing fast", "it hurts when i take deep breaths", "breathe", "breathing", "box", "slow", "4", "what is breathing", "i have asthma can we do breathing", "call 478"]) assert.equal(waterStart(said), null, said);
});

test("the breathing follows what is said", () => {
  const slow = patternById("slow"), box = patternById("box"); assert.equal(paced(slow, 1).about, "In for five, out for seven."); assert.equal(paced(paced(slow, 1), -1), slow, "back again it is the old one"); assert.equal(paced(box, -1).about, "In for three, hold for three, out for three, hold for three."); assert.equal(paced(paced(box, -1), -1).steps[0][1], 2); assert.equal(paced(paced(paced(box, -1), -1), -1), null);
  assert.equal(patternOf([["in", 4], ["hold", 7], ["out", 8]]), patternById("long")); assert.deepEqual(countsIn("in for 4 hold 2 out 6"), [["in", 4], ["hold", 2], ["out", 6]]); assert.equal(countsIn("out 4 in 2 minutes"), null);
  assert.deepEqual(waterTalk("slower"), { pace: 1 }); assert.deepEqual(waterTalk("that's too fast"), { pace: 1 }); assert.equal(waterTalk("i can't hold it that long").held, true); assert.deepEqual(waterTalk("how long is this"), { ask: "time" }); assert.deepEqual(waterTalk("make it 5 minutes"), { minutes: 5 }); assert.equal(waterTalk("20 minutes").cut, true); assert.deepEqual(waterTalk("one more minute"), { more: 1 }); assert.deepEqual(waterTalk("turn on the ocean sounds"), { sea: true }); assert.deepEqual(waterTalk("can i close my eyes"), { every: true });
  const dizzy = waterTalk("i feel dizzy"); assert.equal(dizzy.do, "stop"); assert.match(dizzy.say, /get medical help/);
  for (const said of ["i can't breathe", "my chest hurts", "what time is it", "write me a poem", "thanks that helped", "play some music", "set a timer for 5 minutes"]) assert.equal(waterTalk(said), null, said);
});

/** The whiteboard without a page: what draw-does.mjs borrows from it. */
function hand() {
  const board = createBoard(); let lately = []; const put = items => { const made = board.add(...items); lately = made; return made; };
  return { get board() { return board; }, get lately() { return board.now(lately); }, ink: "chalk", look() {}, show() {}, clean() {}, async open() {}, replay: () => board.items.length > 0, fresh: () => board.fresh("s"), fitted: item => item.kind === "text" ? { ...item, w: item.text.length * item.size * .4, h: item.size * 1.2 } : item,
    beside(items) { const own = boundsOfAll(items), all = boundsOfAll(board.items), dx = all ? all.x + all.w + 160 - own.x : 0; return items.map(i => moved(i, dx, 0)); }, async reveal(items) { return put(items); }, change(next) { board.change(next); lately = next; }, remove(items) { board.remove(items); lately = []; } };
}

test("the whiteboard does what is said", async () => {
  const own = hand(), does = boardDoes(own), say = async said => { const wish = boardTalk(said); assert.ok(wish, `${said} is understood`); return does(wish); }, kinds = () => own.board.items.map(({ kind }) => kind), named = kind => own.board.items.find(item => item.kind === kind), mid = item => item.x + item.w / 2;
  assert.equal(await say("draw a big red circle"), "I drew a red circle on the whiteboard."); assert.equal(named("oval").ink, "coral"); assert.equal(await say("write hello under it"), "I wrote “hello” under the circle."); assert.ok(named("text").y > named("oval").y + named("oval").h); assert.ok(Math.abs(mid(named("text")) - mid(named("oval"))) < 1);
  await say("draw a square next to the circle"); assert.ok(named("box").x > named("oval").x + named("oval").w); assert.equal(await say("draw an arrow from the circle to the square"), "An arrow goes from the circle to the square now."); assert.equal(named("arrow").a, refOf(named("oval"))); assert.equal(named("arrow").b, refOf(named("box")));
  assert.equal(await say("make the square blue"), "The square is blue now."); assert.equal(named("box").ink, "light"); const wide = named("box").w; assert.equal(await say("bigger"), "The square is larger now."); assert.ok(named("box").w > wide); assert.equal(await say("put start in the square"), "I wrote “start” in the square."); assert.equal(named("box").text, "start");
  assert.equal(await say("turn it into a triangle"), "It is a triangle now."); assert.ok(named("triangle")); assert.equal(await say("make the circle brown"), "There is no brown pen here, so I took yellow."); assert.match(await say("what's on it"), /^On the board are a circle, “hello”, a triangle and an arrow\.$/);
  assert.equal(await say("delete the circle"), "I took the circle off. Say “undo” and it is back."); assert.deepEqual(kinds(), ["text", "triangle", "arrow"]); assert.equal(await say("make the elephant red"), "I see no elephant on the whiteboard."); await say("draw two small houses"); assert.equal(new Set(own.board.items.filter(i => i.kind === "pen").map(refOf)).size, 2);
  await say("make everything green"); assert.ok(own.board.items.every(({ ink }) => ink === "leaf")); own.board.undo(); await say("draw a heart"); assert.equal(await say("color it in"), "The heart is filled now."); assert.ok(own.board.items.some(({ look }) => look === "marker")); assert.equal(await say("another one"), "Here is another one.");
  const clean = boardDoes(hand()); assert.equal(await clean(boardTalk("make it red")), "There is nothing on the whiteboard yet. Tell me what to draw."); assert.equal(await clean(boardTalk("connect them")), "I need two things to join. Draw another one first.");
});

test("drawing words stay with the tool they belong to", () => {
  for (const said of ["write a poem", "write me a letter to my boss", "draw a conclusion", "make a list", "add milk", "add eggs to the shopping list", "make me a sandwich", "put it on my calendar", "draw how a volcano works", "add a note", "undo", "save it", "clear it", "turn it off", "what is the weather", "is it red", "draw a map of france", "remind me to draw", "what time is it", "tell me about the circle line"]) assert.equal(boardTalk(said), null, said);
  assert.ok(boardStart("draw a red square")); assert.ok(boardStart("draw a red square", { paints: true }), "a shape needs no paints"); assert.ok(boardStart("draw me a cat").paint); assert.equal(boardStart("draw me a cat", { paints: true }), null, "with her paints a cat is painted"); for (const said of ["draw a unicorn", "draw a graph", "draw a card", "draw a realistic cat", "add a circle", "draw a floor plan", "draw blood"]) assert.equal(boardStart(said), null, said);
});
