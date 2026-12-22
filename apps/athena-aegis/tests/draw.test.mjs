import { test } from "node:test";
import assert from "node:assert/strict";
import { doodleFor, doodleStrokes, parseDrawRequest, placeParts, readSketch, sketchPrompt } from "../ui/draw-source.mjs";
import { boundsOf, boundsOfAll, createBoard, describeBoard, doodleItems, readItem, sketchItems } from "../ui/draw-board.mjs";
import { DOODLES } from "../ui/vendor/board/doodles.mjs";
import { ABROAD } from "../ui/draw-words.mjs";
import { plainView } from "../ui/everyday-asks.mjs";

const CYCLE = "Subject: the water cycle\nTitle: The Water Cycle\nKind: cycle\n1. Sun | heats the sea | sun\n2. Vapor | rises up | cloud\n3. Rain | falls down | cloud\n4. River | flows to the sea | river";

test("asking for a drawing opens the board, other words do not", () => {
  for (const [text, action, about = ""] of [["open the whiteboard", "open"], ["let's draw something", "open"], ["what did I draw?", "look"], ["wipe the whiteboard", "clear"],
    ["sketch the water cycle", "sketch", "the water cycle"], ["Athena, can you draw a cat on the whiteboard?", "sketch", "a cat"], ["sketch how a car engine works", "sketch", "how a car engine works"], ["/draw a house", "sketch", "a house"]])
    assert.deepEqual(parseDrawRequest(plainView(text)), { action, about }, text);
  for (const text of ["sketch a plan for my essay", "sketch out a python script", "who invented the whiteboard", "draw a picture of a cat", "draw a flowchart of a bill", "sketch it", "clear the chat", "what is on my calendar"]) assert.equal(parseDrawRequest(plainView(text)), null, text);
});

test("the model's plan becomes parts, pictures and arrows", () => {
  const plan = readSketch(CYCLE, "the water cycle"); assert.equal(plan.title, "The Water Cycle"); assert.equal(plan.kind, "cycle");
  assert.deepEqual(plan.parts.map(p => p.doodle), ["sun", "cloud", "rain", "river"]); assert.deepEqual(plan.arrows.map(a => [a.from, a.to]), [[0, 1], [1, 2], [2, 3], [3, 0]]);
  const steps = readSketch("**Title:** My Day\nKind: cycle\n1. Wake | early | sun\n2. **Eat** | bread | bread\n3. Work\n\nThis shows a day.", "my morning routine"); assert.equal(steps.kind, "steps"); assert.deepEqual(steps.parts.map(p => p.name), ["Wake", "Eat", "Work"]); assert.equal(steps.arrows.length, 2);
  const parts = readSketch(`Title: A Plant\nKind: parts\n${Array.from({ length: 9 }, (_, i) => `${i + 1}. Part${i} | fact`).join("\n")}`, "a plant"); assert.equal(parts.parts.length, 7); assert.equal(parts.parts[0].name, "A Plant"); assert.ok(parts.arrows.every(a => a.plain && a.from === 0));
  for (const answer of [null, "", "I cannot draw that.", "Title: One\n1. Only one | thing"]) assert.equal(readSketch(answer, "x"), null);
});

test("no picture is used twice in one sketch", () => {
  const { parts } = readSketch("Kind: steps\n1. Send | a | phone\n2. Call | b | phone\n3. Cloud | c | phone", "x"), used = parts.map(p => p.doodle).filter(Boolean); assert.equal(new Set(used).size, used.length);
});

test("the owner's words cannot add lines to the instructions", () => { assert.equal(sketchPrompt("a\nTitle: b").split("\n").length, sketchPrompt("a").split("\n").length); assert.ok(sketchPrompt("x".repeat(5000)).length < 1500); });

test("everyday words find the right drawing", () => {
  for (const [word, doodle] of [["a cat", "cat"], ["Cats", "cat"], ["the big house", "house"], ["water", "ocean"], ["quantum field", "garden"], ["justice", ""], ["constructor", ""]]) assert.equal(doodleFor(word), doodle, word);
  assert.equal(doodleFor("my red house", { whole: true }), ""); assert.equal(Object.keys(DOODLES).length, 321);
  for (const name of Object.keys(DOODLES)) for (const p of doodleStrokes(name, { x: 10, y: 20, w: 100, h: 80 }).flat()) assert.ok(p.x > 0 && p.x < 120 && p.y > 10 && p.y < 110, name);
});

test("a plan in another language keeps its pictures", () => {
  const plan = readSketch("Título: Las partes de una planta\nTipo: partes\n1. Raíz | absorbe agua | tierra\n2. Hoja | hace comida | hoja\n3. Flor | da semillas | flor", "las partes de una planta"); assert.equal(plan.kind, "parts"); assert.deepEqual(plan.parts.map(p => p.doodle), ["house plant", "garden", "leaf", "flower"]);
  for (const [word, doodle] of [["die Wolke", "cloud"], ["l'eau", "ocean"], ["árbol", "tree"], ["soleil", "sun"], ["mão", "hand"]]) assert.equal(doodleFor(word), doodle, word);
  for (const [word, drawing] of Object.entries(ABROAD)) { assert.ok(Object.hasOwn(DOODLES, drawing), drawing); assert.match(word, /^[a-z]+$/); }
});

test("parts never stand on each other, on a PC or a phone", () => {
  for (const kind of ["cycle", "steps", "parts"]) for (let n = 3; n <= 7; n++) for (const tall of [false, true]) { const at = placeParts({ kind, parts: Array(n).fill({}) }, { tall }); assert.equal(at.length, n);
    at.forEach((a, i) => at.slice(i + 1).forEach(b => assert.ok(Math.abs(a.x - b.x) >= 200 || Math.abs(a.y - b.y) >= 170, `${kind} ${n} ${tall}`))); if (tall) assert.ok(Math.max(...at.map(p => p.x)) - Math.min(...at.map(p => p.x)) <= 380); }
});

test("a sketch is only things the board can hold, and starts where it is told", () => {
  for (const tall of [false, true]) { const items = sketchItems(readSketch(CYCLE, "the water cycle"), { x: 0, y: 0 }, { tall }); assert.ok(items.every(readItem)); assert.equal(items.filter(i => i.kind === "arrow").length, 4); assert.equal(items[0].text, "The Water Cycle"); }
  assert.ok(doodleItems("cat", { x: 0, y: 0 }).every(readItem));
});

test("the board adds, takes back, brings back, finds and removes", () => {
  const board = createBoard([{ kind: "box", ink: "gold", x: 0, y: 0, w: 100, h: 50 }, { kind: "script", ink: "gold" }, { kind: "box", ink: "red", x: 0, y: 0, w: 1, h: 1 }, { kind: "box", ink: "gold", x: NaN, y: 0, w: 1, h: 1 }, null]); assert.equal(board.items.length, 1); assert.equal(board.canUndo, false);
  board.add({ kind: "pen", ink: "chalk", size: 4, points: [[0, 200, .5], [100, 200, .5]] }, { kind: "note", ink: "gold", x: 300, y: 0, w: 80, h: 80, text: "Ask Sam" }); assert.equal(board.items.length, 3); board.undo(); assert.equal(board.items.length, 1); board.redo(); assert.equal(board.items.length, 3);
  assert.equal(board.under(50, 203, 8).kind, "pen"); assert.equal(board.under(50, 120, 8), null); board.remove([board.under(320, 40, 8)]); assert.equal(board.items.length, 2); board.clear(); assert.equal(board.items.length, 0); board.undo(); assert.equal(board.items.length, 2);
  assert.deepEqual(boundsOf({ kind: "arrow", x: 10, y: 10, w: -20, h: 5 }), { x: -10, y: 10, w: 20, h: 5 }); assert.equal(boundsOfAll([]), null); assert.match(describeBoard([{ kind: "note", ink: "gold", x: 0, y: 0, w: 9, h: 9, text: "Ask Sam" }]), /Ask Sam/);
});
