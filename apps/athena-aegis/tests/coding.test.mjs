// CODE-BLOCKS-1: every puzzle can be solved, a wrong program ends the right way,
// nothing unknown survives in the store, and the words are there in six languages.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { blockWords } from "../ui/coding-blocks.mjs";
import { CODING_KEY, DRAW_BLOCKS, PICTURES, PUZZLES, STEPS, cleanProgram, countSteps, createCodingStore, fromBlocks, readBoard, runDrawing, runPuzzle, toBlocks, withoutIds } from "../ui/coding-run.mjs";
import { codingAnswer, parseCodingRequest } from "../ui/coding-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { routeOf } from "./everyday/route.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), F = { do: "forward" }, L = { do: "turn", way: "left" }, R = { do: "turn", way: "right" };
const store = (value = null) => { const map = new Map(value === null ? [] : [[CODING_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
const kinds = steps => steps.flatMap(step => [step.do, ...kinds(step.body ?? []), ...kinds(step.other ?? [])]);

test("the way each puzzle shows solves it, with the blocks it has and no more than fit", () => {
  assert.equal(new Set(PUZZLES.map(({ id }) => id)).size, PUZZLES.length);
  for (const puzzle of PUZZLES) {
    assert.deepEqual(cleanProgram(puzzle.way), puzzle.way, puzzle.id); assert.equal(runPuzzle(puzzle.way, readBoard(puzzle)).end, "won", puzzle.id); assert.ok(countSteps(puzzle.way) <= puzzle.most, puzzle.id);
    for (const kind of kinds(puzzle.way)) assert.ok(puzzle.blocks.includes(kind), `${puzzle.id}: ${kind}`);
    const board = readBoard(puzzle); assert.ok(board.start && board.gate); assert.ok(puzzle.rows.every(row => row.length === board.width), puzzle.id);
  }
});
test("a program that is wrong ends in the way that is told", () => {
  const board = readBoard(PUZZLES[0]), end = (steps, on = board) => runPuzzle(steps, on).end; assert.equal(end([]), "empty"); assert.equal(end([F]), "short"); assert.equal(end([L, F]), "off"); assert.equal(end([F, F, F]), "won", "the light stays at the gate");
  assert.equal(end([{ do: "until", body: [] }]), "long"); assert.equal(end([{ do: "until", body: [L] }]), "long"); let deep = [L]; for (let at = 0; at < 7; at++) deep = [{ do: "repeat", times: 10, body: deep }]; assert.equal(end(deep), "long");
  assert.equal(end([F, { do: "if", side: "left", body: [L] }, { do: "ifelse", side: "ahead", body: [F], other: [R] }]), "won");
  const star = readBoard({ rows: ["*..", "S#G"], face: 1 }); assert.equal(end([F, F], star), "stars"); assert.deepEqual(runPuzzle([L, F], star).moves.at(-1), { id: undefined, kind: "go", x: 0, y: 0, face: 0, star: "0,0" }); assert.equal(runPuzzle([L, L, F], board).moves.at(-1).kind, "fall");
});
test("the light draws what the blocks say", () => {
  for (const { id, way } of PICTURES) { assert.deepEqual(cleanProgram(way, "draw"), way, id); const { moves, cut } = runDrawing(way); assert.equal(cut, false); assert.ok(moves.some(move => move.line), id); for (const kind of kinds(way)) assert.ok(DRAW_BLOCKS.includes(kind)); }
  for (const id of ["square", "star", "flower", "snow"]) { const last = runDrawing(PICTURES.find(each => each.id === id).way).moves.at(-1); assert.ok(Math.hypot(last.x, last.y) < 1e-6, `${id} closes`); }
  const [, , up] = runDrawing([{ do: "line", length: 50 }, { do: "grow", by: 10 }, { do: "line", length: 50 }]).moves; assert.equal(up.y, -110);
  let deep = [{ do: "line", length: 10 }]; for (let at = 0; at < 6; at++) deep = [{ do: "repeat", times: 60, body: deep }]; const big = runDrawing(deep); assert.ok(big.cut && big.moves.length <= 3000); let bare = []; for (let at = 0; at < 7; at++) bare = [{ do: "repeat", times: 60, body: bare }]; assert.ok(runDrawing(bare).cut, "loops with nothing in them end too");
});
test("blocks and plain steps are the same program", () => {
  for (const [list, set] of [[PUZZLES, "puzzle"], [PICTURES, "draw"]]) for (const { way } of list) assert.deepEqual(withoutIds(fromBlocks(toBlocks(way), set)), way);
  assert.deepEqual(fromBlocks({ blocks: { blocks: [{ type: "cd_forward", id: "loose" }, { type: "cd_start" }] } }), []); assert.deepEqual(fromBlocks(null), []);
  const defined = blockWords(text => text); assert.deepEqual(defined.map(({ type }) => type.slice(3)).filter(type => type !== "start").sort(), Object.keys(STEPS).sort());
  for (const { type, ...block } of defined) for (const field of Object.entries(block).filter(([key]) => key.startsWith("args")).flatMap(([, args]) => args).filter(arg => arg.options)) { const allowed = STEPS[type.slice(3)].values[field.name].map(String); for (const [, value] of field.options) assert.ok(allowed.includes(value), `${type} ${value}`); }
});
test("only known steps come out of the store, and a broken store is a fresh page", () => {
  const storage = store(), mine = createCodingStore(storage); mine.build("steps", [{ ...F, id: "x" }]); assert.ok(mine.solve("steps")); assert.equal(mine.solve("steps"), false); mine.go("maze"); mine.go("nowhere"); mine.draw(PICTURES[1].way);
  const later = createCodingStore(storage); assert.deepEqual([later.done, later.at, later.built("steps"), later.drawing], [["steps"], "maze", [F], PICTURES[1].way]); assert.equal(countKept(KEPT.find(kind => kind.id === "coding"), storage), 1); later.forget(); assert.equal(storage.getItem(CODING_KEY), null);
  for (const kept of ["{", "null", "[]", "7", { done: "x", at: 4, built: { nowhere: [F], steps: [{ do: "constructor" }, { do: "turn", way: "up" }, { do: "repeat", times: 1e9, body: [F] }, null, F] }, drawing: { a: 1 } }]) { const one = createCodingStore(store(kept)); assert.deepEqual([one.done, one.at, one.drawing], [[], "steps", null]); for (const step of one.built("steps")) assert.deepEqual(step, F); }
  assert.equal(countSteps(cleanProgram(Array(500).fill(F))), 80); assert.deepEqual(cleanProgram([{ do: "line", length: 50 }]), []);
  const full = createCodingStore({ getItem: () => null, setItem: () => { throw new Error("full"); } }); assert.ok(full.solve("steps"));
});
test("it opens by plain words, and leaves the rest to others", () => {
  for (const ask of ["Coding for kids", "coding with my daughter", "Hey Athena, teach my kids to code please", "how do I teach my 8-year-old to code?", "help my son learn programming", "my daughter wants to learn to code", "coding blocks", "open block coding", "programming with blocks", "kids coding games", "teach me to code with blocks", "coding puzzles", "programación para niños", "programmation pour enfants", "Programmieren für Kinder", "programmazione a blocchi", "programação para crianças"]) assert.deepEqual(parseCodingRequest(ask), {}, ask);
  for (const ask of ["let me draw with code", "draw patterns with blocks", "turtle graphics", "how do I draw with code"]) assert.deepEqual(parseCodingRequest(ask), { draw: true }, ask);
  for (const ask of ["teach me to code", "learn python", "build me a coding game", "write code for a website", "what is the dress code for kids", "area code for Boston", "coding interview questions", "my son broke his code", "teach my kids to cook", "kids", "draw a cat", "building blocks for kids", "", "coding for kids ".repeat(20)]) assert.equal(parseCodingRequest(ask), null, ask);
  assert.equal(routeOf("open the coding blocks"), "coding"); assert.equal(routeOf("teach me to code"), "lesson");
});
test("what the page says is known in every language", async () => {
  const view = read("../ui/coding-view.mjs"), page = read("../ui/index.html"), start = page.indexOf('<dialog id="coding"'), dialog = page.slice(start, page.indexOf("</dialog>", start));
  const said = [...dialog.matchAll(/>([^<>\s×‹›][^<>]*)</g), ...dialog.matchAll(/aria-label="([^"]+)"/g)].map(hit => hit[1]); said.push(...[...view.matchAll(/"([A-Z][^"]*(?: [^"]*)?)"/g)].map(hit => hit[1]).filter(text => / /.test(text)), "You did it with 4 blocks!", "3 more blocks fit", "Puzzle 3 of 15", ...PUZZLES.flatMap(({ task, hint }) => [task, hint]), ...PICTURES.map(({ name }) => name), codingAnswer(), codingAnswer({ draw: true }));
  blockWords(text => { if (/\p{L}/u.test(text)) said.push(text); return text; });
  for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of said) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.deepEqual((told.match(/%?\d+/g) ?? []).sort(), (text.match(/%?\d+/g) ?? []).sort(), `${code}: ${text}`); } }
});
test("Blockly is the pinned one, asks no server, and is no script of the first page", () => {
  const folder = "../ui/vendor/blockly/", { project, files } = JSON.parse(read(`${folder}manifest.json`)); assert.equal(project, "Blockly 13.5.1");
  for (const [name, hash] of Object.entries(files)) assert.equal(createHash("sha256").update(readFileSync(new URL(folder + name, import.meta.url))).digest("hex"), hash, name);
  assert.match(read(`${folder}LICENSE`), /Apache License/); assert.match(read("../../../THIRD_PARTY_NOTICES.md"), /## Blockly/); assert.doesNotMatch(read(`${folder}blockly_compressed.js`), /\beval\(|new Function|XMLHttpRequest|sendBeacon/);
  const view = read("../ui/coding-view.mjs"); assert.match(view, /media: "\.\/vendor\/blockly\/media\/"/); assert.match(view, /sounds: false/); assert.doesNotMatch(read("../ui/index.html"), /vendor\/blockly/);
  for (const file of ["run", "source", "blocks", "board", "view"]) assert.doesNotMatch(read(`../ui/coding-${file}.mjs`), /https?:|localStorage|innerHTML|fetch\(|\beval\b/); assert.ok(CHILD_SCREENS.includes("nav-coding"));
});

test("AETHER-1: the path hangs over clouds, drawings lie on plain night", async () => {
  const { readFileSync, statSync } = await import("node:fs"), at = path => new URL(`../${path}`, import.meta.url), css = readFileSync(at("ui/coding.css"), "utf8");
  assert.match(css, /\.cd-board \{[^}]*assets\/path\/aether\.webp/); assert.match(css, /\.coding\[data-sheet\] \.cd-board \{background:linear-gradient/); assert.match(readFileSync(at("ui/coding-view.mjs"), "utf8"), /toggleAttribute\("data-sheet", draws\(\)\)/);
  assert.ok(statSync(at("ui/assets/path/aether.webp")).size < 24_000);
});
