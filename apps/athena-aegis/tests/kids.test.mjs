import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { DRAWINGS } from "../ui/kids-drawings.mjs";
import { KIDS_KEY, createKidsStars, kidsAnswer, parseKidsRequest } from "../ui/kids-source.mjs";
import { SHAPES, boxOf, cleanName, createTrace, pointsOf, strokesOf, strokesOfAll } from "../ui/kids-strokes.mjs";
import { toyOf } from "../ui/kids-view.mjs";
import { CODES, kidsWords, plainName } from "../ui/kids-words.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";

const store = (kept = {}) => ({ getItem: key => kept[key] ?? null, setItem: (key, value) => { kept[key] = String(value); }, removeItem: key => { delete kept[key]; } });
const SIGNS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÑñÄäÖöÜüéèêçãÇ"];
/** A finger that follows the strokes, a little unsteady. */
const follow = (trace, strokes, { off = 0, gap = 7 } = {}) => { for (const stroke of strokes) { trace.lift(); for (const [at, { x, y }] of pointsOf(stroke, gap).entries()) if (!trace.done) trace.to({ x: x + off + (at % 2 ? 3 : -3), y: y + (at % 3 ? 2 : -3) }); } return trace.done; };

test("every letter, number and shape stands on its lines and can be traced", () => {
  for (const sign of SIGNS) {
    const strokes = strokesOf(sign), box = boxOf(strokes.map(stroke => pointsOf(stroke))); assert.ok(box.x >= 0 && box.x + box.w <= 100 && box.y >= -26 && box.y + box.h <= 140, `${sign} ${JSON.stringify(box)}`);
    for (const stroke of strokes) for (const { x, y } of pointsOf(stroke)) assert.ok(Number.isFinite(x) && Number.isFinite(y), sign);
    assert.ok(follow(createTrace(strokes), strokes), `${sign} is written by a finger that shakes`); assert.equal(follow(createTrace(strokes), strokes, { off: 60 }), false, `${sign} is not written beside it`);
  }
  for (const [name, strokes] of Object.entries(SHAPES)) assert.ok(follow(createTrace(strokes), strokes), name);
  for (let number = 0; number <= 20; number++) { const strokes = strokesOfAll(number); assert.ok(follow(createTrace(strokes), strokes), String(number)); }
});
test("the order counts: no jump to the end, no second stroke first, and lifting keeps what is there", () => {
  const strokes = strokesOf("L"), trace = createTrace(strokes); trace.to({ x: 78, y: 100 }); assert.equal(trace.at, 0); trace.to({ x: 26, y: 0 }); trace.lift(); trace.to({ x: 78, y: 100 }); assert.ok(trace.at < 12, "the corner is not cut");
  const tee = createTrace(strokesOf("T")); tee.to({ x: 14, y: 0 }); tee.to({ x: 40, y: 0 }); assert.equal(tee.line, 0);
  const half = createTrace(strokesOf("I")); half.to({ x: 50, y: 0 }); half.to({ x: 50, y: 50 }); const { at } = half; assert.ok(at > 8); half.lift(); half.to({ x: 50, y: 50 }); half.to({ x: 50, y: 100 }); assert.equal(half.line, 1);
  const keys = createTrace(strokesOf("i")); let presses = 0; while (!keys.done && presses < 60) { keys.push(3); presses++; } assert.ok(keys.done); keys.again(); assert.equal(keys.done, false);
});
test("names: what can be written stays, the rest goes", () => {
  assert.equal(cleanName(" Zoë 7 "), "Zoë"); assert.equal(cleanName("José!"), "José"); assert.equal(cleanName("Анна"), ""); assert.equal(cleanName("x".repeat(40)).length, 14); assert.equal(strokesOf("Ж"), null); assert.equal(strokesOf(""), null);
  assert.equal(strokesOf("í").length, 2, "the accent takes the place of the dot"); assert.equal(strokesOf("ñ").length, 3);
});
test("every language has all letters, words that hold them, and pictures that exist", () => {
  for (const code of CODES) {
    const words = kidsWords(code), letters = words.letters.map(each => each.letter); assert.deepEqual([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].filter(letter => !letters.includes(letter)), [], code); assert.equal(new Set(letters).size, letters.length); assert.equal(words.numbers.length, 21); assert.equal(new Set(words.numbers).size, 21);
    const has = name => existsSync(new URL(toyOf(name), new URL("../ui/", import.meta.url)));
    for (const { letter, word, picture } of words.letters) { assert.ok(word.toUpperCase().includes(letter), `${code}: ${letter} in ${word}`); assert.ok(has(picture), `${code}: ${picture}`); }
    assert.deepEqual(Object.keys(words.shapes), Object.keys(SHAPES)); for (const { name, fact } of Object.values(words.shapes)) { assert.ok(name && fact); assert.doesNotMatch(plainName(name), /^(?:The|El|La|Le|Les|Il|Der|Den|Das|Die|O|A|L') ?$|undefined/); }
    for (const [key, { paint, picture, mix, name, fact }] of Object.entries(words.colors)) { assert.match(paint, /^#[0-9a-f]{6}$/); assert.ok(has(picture), picture); assert.ok(has(`paint:${key}`), key); assert.ok(name && fact); if (mix) for (const part of mix) assert.ok(words.colors[part]); }
    for (const [id, steps] of Object.entries(DRAWINGS)) { assert.ok(words.pictures[id], `${code} ${id}`); for (const [part, strokes] of steps) { assert.ok(words.parts[part], `${code} ${part}`); const box = boxOf(strokes.map(stroke => pointsOf(stroke))); assert.ok(box.x >= -12 && box.y >= -14 && box.x + box.w <= 112 && box.y + box.h <= 108, `${id} ${part}`); } }
    assert.equal(words.praise.length, 4); assert.doesNotMatch(words.say("as", "A", "x"), /[{}]/);
  }
  assert.equal(kidsWords("en").say("as", "A", "apple"), "A, as in apple."); assert.equal(plainName("the circle"), "Circle"); assert.equal(plainName("l'étoile"), "Étoile"); assert.equal(plainName("Rot"), "Rot"); assert.equal(plainName("orange"), "Orange");
});
test("asked for in plain words, and nothing that belongs to others", () => {
  for (const [ask, wish] of [["teach my son the alphabet", { tab: "letters" }], ["Hey Athena, can you help my 4 year old learn numbers?", { tab: "numbers" }], ["help my daughter learn to write her name", { tab: "letters", name: true }], ["open the kids' corner", { tab: "letters", home: true }], ["something for my toddler", { tab: "letters", home: true }], ["let's learn the ABCs", { tab: "letters" }], ["shapes for kids", { tab: "shapes" }], ["teach the kids colors", { tab: "colors" }], ["teach my grandson to draw", { tab: "draw" }],
    ["how do you write the letter g", { tab: "letters", item: "G" }], ["how do you write a small letter g", { tab: "letters", item: "g" }], ["trace the letter a", { tab: "letters", item: "A" }], ["trace the number seven", { tab: "numbers", item: "7" }], ["show my son how to write the number 12", { tab: "numbers", item: "12" }], ["how do I draw a cat", { tab: "draw", item: "cat" }], ["teach my daughter how to draw a puppy", { tab: "draw", item: "dog" }], ["how do you draw a star", { tab: "shapes", item: "star" }]]) assert.deepEqual(parseKidsRequest(ask), wish, ask);
  for (const ask of ["", "teach me about volcanoes", "teach me shapes", "teach me spanish", "teach me the greek alphabet", "teach my child about volcanoes", "write a letter", "write a letter to my son", "write a", "draw a cat", "let's draw", "sketch the water cycle", "how do I draw blood", "help my son with his homework", "what is the alphabet", "write my name in Japanese", "a poem for my kids", "recipes for kids", "remind me to teach my son the alphabet at 5", "write the number down", "how do you write a number in words", "is my child's fever high", "how many letters are in the alphabet"]) assert.equal(parseKidsRequest(ask), null, ask);
});
test("the stars and the name are kept, and a broken store starts anew", () => {
  const kept = {}, stars = createKidsStars(store(kept)); assert.equal(stars.add("letters:A"), true); assert.equal(stars.add("letters:A"), false); stars.name = "Zoë"; stars.name = "Mia";
  const later = createKidsStars(store(kept)); assert.ok(later.has("letters:A")); assert.equal(later.name, "Mia"); const kind = KEPT.find(each => each.id === "kids"); assert.equal(countKept(kind, store(kept)), 2); later.forget(); assert.equal(kept[KIDS_KEY], undefined);
  for (const odd of ["{", "null", "[]", '{"done":5}', '{"done":[1,"x",{"a":1}]}']) { const each = createKidsStars(store({ [KIDS_KEY]: odd })); assert.equal(each.name, ""); assert.ok(each.add("draw:cat")); }
  assert.ok(createKidsStars(null).add("draw:cat")); assert.ok(CHILD_SCREENS.includes("nav-kids"));
});
test("it stays on the device, and its page is in every language", async () => {
  for (const file of ["drawings", "pad", "source", "strokes", "view", "words"]) assert.doesNotMatch(readFileSync(new URL(`../ui/kids-${file}.mjs`, import.meta.url), "utf8").replace("http://www.w3.org/2000/svg", ""), /https?:|localStorage|innerHTML|fetch\(/);
  const page = /<dialog id="kids"[\s\S]*?<\/dialog>/.exec(readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"))[0], texts = [...page.matchAll(/>([^<>\n]*[A-Za-z][^<>\n]*)<|(?:aria-label|placeholder)="([^"]+)"/g)].map(found => found[1] ?? found[2]);
  const answers = [...["letters", "numbers", "shapes", "colors", "draw"].map(tab => ({ tab })), { home: true }, { item: "A" }, { name: true }].map(kidsAnswer);
  for (const code of CODES.slice(1)) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of [...texts, ...answers, "Now the small one", "Another picture", "I'm done", "One step back", "Next letter", "Next step", "Write it again"]) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.doesNotMatch(told, /\b(?:the|with|press)\b/i, `${code}: ${told}`); } }
});
test("TOYS-3D-1: every toy is used, made by toys.py, and light", () => {
  const ui = new URL("../ui/", import.meta.url), view = readFileSync(new URL("kids-view.mjs", ui), "utf8"), made = readFileSync(new URL("../release/abilities/toys.py", import.meta.url), "utf8");
  const counted = JSON.parse(view.match(/const THINGS = (\[.+?\]);/)[1]), wanted = new Set([...counted, ...Object.keys(SHAPES).map(id => `shape:${id}`), ...CODES.flatMap(code => [...kidsWords(code).letters, ...Object.values(kidsWords(code).colors)].map(each => each.picture)), ...Object.keys(kidsWords("en").colors).map(id => `paint:${id}`)].map(toyOf));
  assert.deepEqual(readdirSync(new URL("assets/toys/", ui)).map(file => `./assets/toys/${file}`).sort(), [...wanted].sort());
  let whole = 0; for (const path of wanted) { const { size } = statSync(new URL(path, ui)), name = path.slice(14, -5); whole += size; assert.ok(size < 30_000, path); assert.ok(made.includes(`def ${name}(`) || made.includes(`def ${name}_(`) || /^(?:shape|paint)_/.test(name) && made.includes(`"${name.slice(6)}":`), name); }
  assert.ok(whole < 1_000_000, `${whole} bytes`);
});
