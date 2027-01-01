import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { doodleFor, doodleStrokes, parseDrawRequest, placeParts, readSketch, sketchPrompt } from "../ui/draw-source.mjs";
import { INKS, TOOLS, boundsOf, boundsOfAll, createBoard, describeBoard, doodleItems, isLink, moved, readItem, settle, sized, sketchItems, touches } from "../ui/draw-board.mjs";
import { BOARDS_KEY, FIRST_KEY, createShelf, nameOf } from "../ui/draw-boards.mjs";
import { STARTS, branchItems, branchPrompt, readBranches, startItems } from "../ui/draw-starts.mjs";
import { cleanShape } from "../ui/draw-shapes.mjs";
import { DOODLES } from "../ui/vendor/board/doodles.mjs";
import { ABROAD } from "../ui/draw-words.mjs";
import { plainView } from "../ui/everyday-asks.mjs";

const CYCLE = "Subject: the water cycle\nTitle: The Water Cycle\nKind: cycle\n1. Sun | heats the sea | sun\n2. Vapor | rises up | cloud\n3. Rain | falls down | cloud\n4. River | flows to the sea | river";
const box = (id, x, y, more = {}) => ({ kind: "box", ink: "gold", id, x, y, w: 100, h: 60, ...more });

test("asking for a drawing opens the board, other words do not", () => {
  for (const [text, action, about = ""] of [["open the whiteboard", "open"], ["let's draw something", "open"], ["what did I draw?", "look"], ["wipe the whiteboard", "clear"],
    ["sketch the water cycle", "sketch", "the water cycle"], ["Athena, can you draw a cat on the whiteboard?", "sketch", "a cat"], ["sketch how a car engine works", "sketch", "how a car engine works"], ["/draw a house", "sketch", "a house"],
    ["start a new whiteboard", "new"], ["give me a blank whiteboard", "new"], ["make a mind map on the whiteboard", "start", "mind"], ["put a family tree on the whiteboard", "start", "family"], ["open the whiteboard about Italy", "find", "Italy"],
    ["add a note to the whiteboard: call the plumber", "note", "call the plumber"], ["put a sticky note on the whiteboard that says buy milk", "note", "buy milk"], ["write \"dentist at 3\" on my whiteboard", "note", "dentist at 3"]])
    assert.deepEqual(parseDrawRequest(plainView(text)), { action, about }, text);
  for (const text of ["sketch a plan for my essay", "sketch out a python script", "who invented the whiteboard", "draw a picture of a cat", "draw a flowchart of a bill", "sketch it", "clear the chat", "what is on my calendar", "make a mind map about bees", "write a note to my landlord", "make a family tree", "start a new chat", "add milk to my list"]) assert.equal(parseDrawRequest(plainView(text)), null, text);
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

test("the owner's words cannot add lines to the instructions", () => {
  assert.equal(sketchPrompt("a\nTitle: b").split("\n").length, sketchPrompt("a").split("\n").length); assert.ok(sketchPrompt("x".repeat(5000)).length < 1500);
  assert.equal(branchPrompt("a\nBoard: b", "c\nd").split("\n").length, branchPrompt("a", "c").split("\n").length); assert.ok(branchPrompt("x".repeat(5000), "y".repeat(5000)).length < 1000);
});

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

test("a sketch is only things the board can hold, and its arrows hold on to the parts", () => {
  for (const tall of [false, true]) { const items = sketchItems(readSketch(CYCLE, "the water cycle"), { x: 0, y: 0 }, { tall }); assert.ok(items.every(readItem)); assert.equal(items.filter(i => i.kind === "arrow").length, 4); assert.equal(items[0].text, "The Water Cycle"); const groups = new Set(items.map(i => i.g).filter(Boolean)); assert.equal(groups.size, 4); assert.ok(items.filter(isLink).every(i => groups.has(i.a) && groups.has(i.b))); }
  assert.ok(doodleItems("cat", { x: 0, y: 0 }).every(readItem));
});

test("the board adds, takes back, brings back, finds and removes", () => {
  const board = createBoard([{ kind: "box", ink: "gold", x: 0, y: 0, w: 100, h: 50 }, { kind: "script", ink: "gold" }, { kind: "box", ink: "red", x: 0, y: 0, w: 1, h: 1 }, { kind: "box", ink: "gold", x: NaN, y: 0, w: 1, h: 1 }, { kind: "photo", ink: "gold", x: 0, y: 0, w: 9, h: 9, data: "https://example.com/a.png" }, { kind: "photo", ink: "gold", x: 0, y: 0, w: 9, h: 9, data: "data:image/svg+xml;base64,PHN2Zz4=" }, null]); assert.equal(board.items.length, 1); assert.equal(board.canUndo, false);
  board.add({ kind: "pen", ink: "chalk", size: 4, points: [[0, 200, .5], [100, 200, .5]] }, { kind: "note", ink: "gold", x: 300, y: 0, w: 80, h: 80, text: "Ask Sam" }); assert.equal(board.items.length, 3); board.undo(); assert.equal(board.items.length, 1); board.redo(); assert.equal(board.items.length, 3);
  assert.equal(board.under(50, 203, 8).kind, "pen"); assert.equal(board.under(50, 120, 8), null); board.remove([board.under(320, 40, 8)]); assert.equal(board.items.length, 2); board.clear(); assert.equal(board.items.length, 0); board.undo(); assert.equal(board.items.length, 2);
  assert.deepEqual(boundsOf({ kind: "arrow", x: 10, y: 10, w: -20, h: 5 }), { x: -10, y: 10, w: 20, h: 5 }); assert.equal(boundsOfAll([]), null); assert.match(describeBoard([{ kind: "note", ink: "gold", x: 0, y: 0, w: 9, h: 9, text: "Ask Sam" }]), /Ask Sam/); assert.equal(new Set(board.items.map(i => i.id)).size, 2);
});

test("an arrow goes along with what it holds on to, and lets go when that is gone", () => {
  const board = createBoard(); const [a, b] = board.add(box("a", 0, 0), box("b", 400, 0)), [arrow] = board.add({ kind: "arrow", ink: "chalk", x: 0, y: 0, w: 1, h: 1, a: "a", b: "b" }); assert.ok(arrow.x > 100 && arrow.x < 115 && arrow.x + arrow.w > 385 && arrow.x + arrow.w < 400 && Math.abs(arrow.h) < 1);
  board.change([moved(b, 0, 300)]); const later = board.items.at(-1); assert.ok(later.h > 150); board.undo(); assert.deepEqual(board.items.at(-1), arrow); board.remove([a]); assert.equal(board.items.at(-1).a, undefined); assert.equal(board.items.at(-1).b, "b"); assert.equal(board.items.at(-1).x, arrow.x);
  // Copies hold on to copies, not to the first ones.
  board.undo(); const copies = board.copy(board.items), ids = new Set(copies.map(i => i.id)); assert.equal(board.items.length, 6); assert.ok(ids.has(copies[2].a) && ids.has(copies[2].b) && copies[2].a !== "a"); const alone = board.copy([board.items[2]]); assert.equal(alone[0].a, undefined);
  // A bent one is found where it runs, not on the straight way.
  const bent = { kind: "arrow", ink: "chalk", x: 0, y: 0, w: 400, h: 0, bend: .5 }; assert.ok(touches(bent, 200, -100, 8)); assert.equal(touches(bent, 200, 0, 8), false);
});

test("things that belong together are picked together, and grow in proportion", () => {
  const board = createBoard([box("a", 0, 0, { g: "s1p0" }), box("b", 0, 100, { g: "s1p0" }), box("c", 300, 0)]); assert.equal(board.whole([board.items[0]]).length, 2); assert.equal(board.within({ x: -5, y: -5, w: 120, h: 200 }).length, 2); assert.match(board.fresh("s"), /^s\d+$/); assert.notEqual(board.fresh("s"), "s1");
  assert.deepEqual(boundsOf(sized(box("a", 0, 0), { x: 0, y: 0, w: 100, h: 60 }, { x: 10, y: 10, w: 200, h: 120 })), { x: 10, y: 10, w: 200, h: 120 }); const pen = sized({ kind: "pen", ink: "chalk", size: 4, points: [[0, 0, .5], [10, 10, .5]] }, { x: 0, y: 0, w: 10, h: 10 }, { x: 0, y: 0, w: 20, h: 20 }); assert.deepEqual(pen.points[1], [20, 20, .5]); assert.equal(pen.size, 8);
  const [last] = board.items.slice(-1); board.lift([last], false); assert.equal(board.items[0].id, "c");
});

test("a rough shape becomes the clean one it was meant to be, and writing stays writing", () => {
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647 - .5, rough = (points, n = 9) => points.map(([x, y]) => [x + r() * n, y + r() * n]), along = (corners, closed = true) => corners.slice(0, closed ? undefined : -1).flatMap((a, i) => { const b = corners[(i + 1) % corners.length]; return Array.from({ length: 22 }, (_, k) => [a[0] + (b[0] - a[0]) * k / 22, a[1] + (b[1] - a[1]) * k / 22]); }), ring = (a, b, turns = 1) => Array.from({ length: 70 }, (_, i) => [a * Math.cos(i / 69 * 6.283 * turns), b * Math.sin(i / 69 * 6.283 * turns)]);
  for (const [points, kind] of [[ring(100, 92), "oval"], [ring(160, 70), "oval"], [along([[0, 0], [220, 0], [220, 130], [0, 130]]), "box"], [along([[100, 0], [200, 90], [100, 180], [0, 90]]), "diamond"], [along([[100, 0], [200, 170], [0, 170]]), "triangle"], [along([[0, 0], [250, 6]], false), "line"]]) for (let n = 0; n < 6; n++) assert.equal(cleanShape(rough(points))?.kind, kind);
  const round = cleanShape(ring(100, 92)); assert.equal(round.w, round.h); assert.equal(cleanShape(rough(along([[0, 0], [250, 6]], false), 2)).h, 0);
  for (const points of [Array.from({ length: 90 }, (_, i) => [i * 4, 30 * Math.sin(i / 5)]), ring(90, 80, 2.6), along([[0, 0], [60, 150], [120, 0], [180, 150]], false), [[0, 0], [3, 3], [5, 5]], [[0, 0]]]) assert.equal(cleanShape(points), null);
});

const drawer = (first = {}) => { const kept = new Map(Object.entries(first)); return { kept, getItem: key => kept.get(key) ?? null, setItem(key, value) { if (this.shut) throw new Error("full"); kept.set(key, value); }, removeItem: key => kept.delete(key) }; };
test("several boards are kept, the first one from before among them", () => {
  let now = 100; const storage = drawer({ [FIRST_KEY]: JSON.stringify([{ kind: "text", ink: "gold", x: 0, y: 0, w: 90, h: 50, size: 46, text: "Holiday" }]) }), open = () => createShelf(() => storage, { clock: () => ++now }), shelf = open(); assert.equal(shelf.list.length, 1); assert.equal(nameOf(shelf.now), "Holiday"); assert.equal(shelf.save(), ""); assert.equal(storage.getItem(FIRST_KEY), null);
  const first = shelf.now.id; shelf.fresh("paper"); assert.equal(shelf.now.look, "paper"); assert.equal(shelf.list.length, 2); shelf.save(); assert.equal(JSON.parse(storage.getItem(BOARDS_KEY)).boards.length, 1, "an empty board is not kept"); shelf.keep([readItem(box("a", 0, 0, { text: "Budget" }))]); shelf.save();
  const again = open(); assert.deepEqual(again.list.map(nameOf), ["Budget", "Holiday"]); assert.equal(again.now.look, "paper"); assert.equal(again.find("holi").id, first); assert.equal(again.find("nothing"), null); again.rename(first, "  Summer   trip "); assert.equal(nameOf(again.open(first)), "Summer trip"); again.look("slate"); again.look("pink"); assert.equal(again.now.look, "slate"); again.remove(first); assert.equal(nameOf(again.now), "Budget"); again.remove(again.now.id); assert.equal(again.now.items.length, 0); again.save(); assert.equal(storage.getItem(BOARDS_KEY), null);
});
test("a full device and broken data are said, not lost silently", () => {
  const storage = drawer({ [BOARDS_KEY]: '{"now":"x","boards":[{"id":"../x","name":5,"look":"pink","items":[{"kind":"box","ink":"gold","x":0,"y":0,"w":5,"h":5}]},{"items":[]},7]}' }), shelf = createShelf(() => storage); assert.equal(shelf.list.length, 1); assert.match(shelf.now.id, /^[a-z0-9]+$/); assert.equal(shelf.now.look, "night"); storage.shut = true; assert.equal(shelf.save(), "room");
  assert.equal(createShelf(() => drawer({ [BOARDS_KEY]: "{broken" })).list.length, 1); assert.equal(createShelf(() => null).save(), ""); const data = `data:image/webp;base64,${"A".repeat(290_000)}`, big = createShelf(() => drawer()); big.keep(Array.from({ length: 10 }, () => readItem({ kind: "photo", ink: "chalk", x: 0, y: 0, w: 9, h: 9, data }))); assert.equal(big.save(), "full");
});

test("every ready-made board holds together, and its words can be another language", () => {
  assert.equal(STARTS.length, 6); for (const [id] of STARTS) { const items = settle(startItems(id, { t: words => `«${words}»`, mark: "s4" }).map(readItem)); assert.ok(items.length > 4 && items.every(Boolean), id); const names = new Set(items.map(i => i.id)); for (const i of items) { if (i.a) assert.ok(names.has(i.a) && names.has(i.b), id); if (i.text && !/day$/.test(i.text)) assert.match(i.text, /^«/, i.text); } assert.ok(items.some(i => i.text)); }
  assert.deepEqual(startItems("constructor"), []);
});

test("new ideas stand free, and hang on the thought they came from", () => {
  assert.deepEqual(readBranches("Here you go:\n1. **Book the train**\n2) Pack light clothes.\n- Rome\n3. rome\n4. A very long idea that goes on and on, far past what would ever fit into a box", ["Trip"]), ["Book the train", "Pack light clothes", "Rome"]); assert.deepEqual(readBranches("I cannot."), []); assert.deepEqual(readBranches("Her stories\nHer cooking.\nHer garden"), ["Her stories", "Her cooking", "Her garden"], "without numbers");
  const ideas = ["Book the train", "Pack light clothes", "Learn ten words", "Try the ice cream"], check = (items, id) => { const board = createBoard(items), one = board.items.find(i => i.id === id), made = branchItems(ideas, one, board.items), spots = made.filter(i => i.kind === "box").map(boundsOf), rest = board.items.filter(i => !isLink(i)).map(boundsOf); assert.equal(made.filter(i => i.a === id).length, 4); for (const [n, a] of spots.entries()) for (const b of [...rest, ...spots.slice(n + 1)]) assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h, id); return spots; };
  assert.ok(check([box("a", 0, 0)], "a").every(b => b.x > 100), "an empty board: all at the right"); check(startItems("mind"), "m0"); check(startItems("mind"), "m2"); check(startItems("family"), "p1");
  const chain = createBoard([box("a", 0, 0), box("b", -300, 0), { kind: "line", ink: "gold", x: 0, y: 0, w: 1, h: 1, a: "a", b: "b" }]); assert.ok(branchItems(ideas, chain.items[1], chain.items).filter(i => i.kind === "box").every(b => b.x < -300), "away from where it came");
});
test("every ink has a name the looks know", async () => { const { LOOKS } = await import("../ui/draw-ink.mjs"); for (const look of Object.values(LOOKS)) assert.deepEqual(Object.keys(look.inks), Object.keys(INKS)); });

test("Escape shuts an open list before the whiteboard", () => {
  // Seen on a real PC: with the list of boards open and the focus on its button, Escape closed the whole whiteboard.
  const view = readFileSync(new URL("../ui/draw-view.mjs", import.meta.url), "utf8");
  assert.match(view, /root\.addEventListener\("cancel", event => \{ const by = !ui\.shelf\.hidden \? ui\.name : !ui\.menu\.hidden \? ui\.more : null; if \(by\) \{ event\.preventDefault\(\); panel\(""\); by\.focus\(\); \} \}\);/);
});

test("DRAW-3D-1: every tool is a thing, each look has its frame, and all of it is light", () => {
  const at = path => new URL(`../${path}`, import.meta.url), panels = readFileSync(at("ui/draw-panels.mjs"), "utf8"), css = readFileSync(at("ui/draw.css"), "utf8"), made = readFileSync(at("release/abilities/pieces.py"), "utf8");
  const files = readdirSync(at("ui/assets/draw")).map(f => f.replace(/\.webp$/, "")).sort();
  assert.deepEqual(files, [...TOOLS.filter(tool => tool !== "photo"), "maple"].sort()); for (const file of files) assert.match(made, new RegExp(`def draw_${file}\\(`));
  assert.match(panels, /tool === "photo" \? "\.\/assets\/near\/picture\.webp"/); assert.ok(existsSync(at("ui/assets/near/picture.webp")));
  for (const frame of ["play/device", "learn/board", "draw/maple"]) assert.ok(css.includes(`./assets/${frame}.webp`) && existsSync(at(`ui/assets/${frame}.webp`)), frame);
  assert.match(css, /\.drawing-frame \{[^}]*pointer-events:none/); assert.ok(files.reduce((sum, file) => sum + statSync(at(`ui/assets/draw/${file}.webp`)).size, 0) < 45_000);
});
