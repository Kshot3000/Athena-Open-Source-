// FLASH-CARDS-1: which sentences ask for flash cards, how they are read from her
// answer and from a list, the day each comes back, and what is kept.
import { existsSync } from "node:fs";
import { deckThing, deckThings } from "../ui/flash-things.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CAPITALS, readyFor, readySet, tonguesFor } from "../ui/flash-ready.mjs";
import { cardsPrompt, flashAnswer, parseFlashRequest, readCards, readList } from "../ui/flash-source.mjs";
import { FLASH_KEY, LIMITS, NEW_A_DAY, cleaned, createFlash, daysUntil, graded, loadPlanner, nextDay, todays } from "../ui/flash-store.mjs";
import { dayWords, handOf } from "../ui/flash-view.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";

const read = path => readFileSync(new URL(path, import.meta.url)), store = (value = null) => { const map = new Map(value === null ? [] : [[FLASH_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { map, getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
const day = (n, hour = 9) => new Date(2026, 5, 1 + n, hour), cards = count => Array.from({ length: count }, (_, at) => ({ front: `front ${at}`, back: `back ${at}` }));

test("DECK-3D-1: every set has a picture of what it is about, and every picture is there", () => {
  for (const thing of [...deckThings(), "deck/book"]) assert.ok(existsSync(new URL(`../ui/assets/${thing}.webp`, import.meta.url)), thing);
  for (const [name, thing] of [["Times tables", "times"], ["US state capitals", "capitol"], ["Capitals of Europe", "globe"], ["US presidents", "hat"], ["The planets", "saturn"], ["Chemical elements", "flask"], ["Bones of the body", "bone"], ["Morse code", "key"], ["Greek alphabet", "omega"], ["Roman numerals", "roman"], ["Spanische Sätze", "talk"], ["Frases en inglés", "talk"], ["My own", "book"], ["", "book"]]) assert.equal(deckThing(name), `./assets/deck/${thing}.webp`, name);
  assert.equal(deckThing("German animals"), "./assets/toys/cat.webp"); assert.equal(deckThing("Coffee"), "./assets/food/coffee.webp");
});

test("flash cards are asked for in plain words", () => {
  const make = (topic, count = 12) => ({ action: "make", topic, count });
  for (const [ask, want] of [["make me flash cards about photosynthesis", make("photosynthesis")], ["Hey Athena, can you make 20 flashcards on the French Revolution please?", make("the French Revolution", 20)], ["I need flashcards for my biology test", make("biology")], ["make me French verbs flash cards", make("French verbs")], ["create a deck of 15 flash cards about world capitals", { action: "ready", ready: "world" }], ["create a deck of 15 flash cards about world rivers", make("world rivers", 15)], ["make flash cards to learn the bones of the hand", make("the bones of the hand")], ["ten flash cards about Rome", make("Rome", 10)], ["make 500 flash cards about Rome", make("Rome", 30)],
    ["mach mir Karteikarten über Photosynthese", make("Photosynthese")], ["hazme 10 tarjetas sobre volcanes", make("volcanes", 10)], ["fais-moi des flashcards sur les volcans", make("les volcans")], ["fammi delle flashcard sui pianeti", make("pianeti")], ["faça flashcards sobre os planetas", make("os planetas")]]) assert.deepEqual(parseFlashRequest(ask), want, ask);
  for (const [ask, ready] of [["flash cards for Spanish", "es"], ["Spanish flashcards", "es"], ["times tables flash cards", "tables"], ["make multiplication flash cards for my daughter", "tables"], ["make flash cards of the state capitals", "capitals"]]) assert.deepEqual(parseFlashRequest(ask), { action: "ready", ready }, ask);
  assert.deepEqual(parseFlashRequest("Karteikarten für Spanisch", "de"), null); assert.deepEqual(parseFlashRequest("mach mir Karteikarten für Spanisch", "de"), { action: "ready", ready: "es" });
  for (const ask of ["can you make flash cards from this", "turn this into flash cards", "turn my notes into flashcards", "make flash cards from the document"]) assert.equal(parseFlashRequest(ask)?.action, "from", ask);
  for (const [ask, want] of [["study my flash cards", { action: "study", name: "" }], ["quiz me on my Spanish flashcards", { action: "study", name: "Spanish" }], ["open flash cards", { action: "open" }], ["my flashcards", { action: "open" }], ["zeig mir meine Karteikarten", { action: "open" }], ["what flash cards are due today?", { action: "due" }], ["how many flash cards do I have to review today", { action: "due" }], ["make flash cards", { action: "new", count: 12 }], ["make flash cards for my kids", { action: "new", count: 12 }]]) assert.deepEqual(parseFlashRequest(ask), want, ask);
  for (const ask of ["", "what is a flash card", "my camera flash card is full", "make a birthday card", "make cards about Rome", "buy a memory flash card", "how do flash cards work", "turn this into a poem", "teach me Spanish", "make flash cards ".repeat(30)]) assert.equal(parseFlashRequest(ask), null, ask);
});
test("her answer becomes cards, whatever she puts around them", () => {
  assert.deepEqual(readCards("Here you go:\n| Question | Answer |\n|---|---|\n1. What is it? | That\n- **Q** | A | B\nWhat is it | again\nsame | Same\nno bar here"), [{ front: "What is it?", back: "That" }, { front: "Q", back: "A" }]);
  assert.deepEqual(readCards("old | a\nnew | b", { have: ["Old"] }), [{ front: "new", back: "b" }]); assert.equal(readCards(cards(50).map(one => `${one.front} | ${one.back}`).join("\n"), { most: 12 }).length, 12); assert.deepEqual(readCards(null), []);
  assert.deepEqual(readCards("5 × 3 | 15\n5 + 3 | 8\n你好 | hello\n−3 | minus three\n3 | three").length, 5);
  const asked = cardsPrompt({ topic: 'the "red" planet', count: 7, have: ["Mars?\nmore"] }); assert.match(asked, /^Write 7 flash cards for someone who wants to learn this: "the 'red' planet"/); assert.match(asked, /different ones:\nMars\?$/); assert.match(cardsPrompt({ source: { text: "Rome fell in 476." } }), /Use only what the material says[\s\S]*Material:\nRome fell in 476\.$/);
});
test("a pasted list is read by the mark that parts it", () => {
  const list = (text, want) => assert.deepEqual(readList(text).map(one => [one.front, one.back]), want, text);
  list("a\tb\nc\td, e", [["a", "b"], ["c", "d, e"]]); list("der Hund, the dog\ndie Katze, the cat\nnichts", [["der Hund", "the dog"], ["die Katze", "the cat"]]); list("1. Paris - capital of France\n2. Rome - capital of Italy", [["Paris", "capital of France"], ["Rome", "capital of Italy"]]);
  list('"Hello, you",hallo\nbye,"tschüss, ciao"', [["Hello, you", "hallo"], ["bye", "tschüss, ciao"]]); list("#separator:tab\n#html:true\n<b>x</b>\ty&amp;z\ttag", [["x", "y&z"]]); list("well-known; bekannt\nup-to-date; aktuell", [["well-known", "bekannt"], ["up-to-date", "aktuell"]]); list("one word\nanother", []); list("", []);
  assert.equal(readList(cards(900).map(one => `${one.front}\t${one.back}`).join("\n")).length, LIMITS.cards);
});
test("the sets that are ready are whole, and nobody is given the language they read", () => {
  assert.equal(CAPITALS.length, 50); assert.equal(new Set(CAPITALS.flat()).size, 100); const tables = readySet("tables").cards; assert.equal(tables.length, 66); for (const { front, back } of tables) { const [a, b] = front.split(" × ").map(Number); assert.equal(a * b, Number(back)); }
  for (const own of ["en", "de", "pt"]) for (const code of tonguesFor(own)) { const set = readySet(code, own); assert.equal(set.cards.length, 72); assert.ok(set.cards.every(one => one.front && one.back && one.back !== "undefined")); assert.equal(cleaned({ sets: [{ id: "a", ...set }] })[0].cards.length, 72); }
  assert.deepEqual(readySet("es").cards[0], { front: "Hola", back: "Hello\nOH-lah" }); assert.equal(readySet("en", "de").cards[0].back, "Hallo"); assert.equal(readySet("de", "de"), null); assert.equal(readySet("en"), null); assert.equal(readyFor("Spanish verbs"), null); assert.equal(readyFor("constructor"), null);
});
test("a card comes back later each time it is known, and in the same sitting when it is not", async () => {
  const planner = await loadPlanner(); let card = { front: "a", back: "b", plan: null }, at = day(0); const gaps = [];
  for (let n = 0; n < 5; n++) { card = graded(planner, card, "knew", at); card = cleaned({ sets: [JSON.parse(JSON.stringify({ id: "x", name: "x", cards: [card] }))] })[0].cards[0]; assert.ok(card.plan, "it can be read again"); const days = daysUntil(card, at); gaps.push(days); at = day(gaps.reduce((a, b) => a + b, 0)); }
  assert.ok(gaps.every((days, n) => !n || days > gaps[n - 1] || days >= 364), gaps.join()); assert.ok(gaps[0] >= 3 && gaps.at(-1) <= 366, gaps.join());
  const missed = graded(planner, card, "again", at); assert.equal(daysUntil(missed, at), 0); assert.ok(missed.plan[0] - at < 3 * 36e5); let again = missed, tries = 0; while (daysUntil(again, at) === 0) { assert.ok(++tries < 5); at = new Date(at.getTime() + 60_000); again = graded(planner, again, "knew", at); } assert.ok(daysUntil(again, at) < gaps.at(-1));
  // Asked again in this sitting, or on another day, whatever the hour is.
  for (let hour = 0; hour < 24; hour++) for (const grade of ["hard", "knew"]) assert.ok(daysUntil(graded(planner, { front: "a", back: "b", plan: null }, grade, day(0, hour)), day(0, hour)) >= 1, `${grade} at ${hour}`);
  for (const from of [card, { front: "a", back: "b", plan: null }]) assert.equal(daysUntil(graded(planner, from, "again", new Date(2028, 0, 1, 23, 59)), new Date(2028, 0, 1, 23, 59)), 0);
  // A clock that was set back breaks nothing.
  assert.ok(graded(planner, card, "knew", day(-400)).plan[0] > 0);
});
test("a day brings what is due and a few new ones of each set", async () => {
  const planner = await loadPlanner(), flash = createFlash({ storage: store() }), one = flash.add({ name: "One", cards: cards(25) }), two = flash.add({ name: "Two", cards: cards(4) }); assert.deepEqual(flash.sets.map(set => set.name), ["Two", "One"]);
  let plan = todays(flash.sets, day(0)); assert.deepEqual([plan.due.length, plan.fresh.length, plan.waiting], [0, NEW_A_DAY + 4, 29]);
  for (const { set, at } of todays([one], day(0)).fresh) flash.card(set, at, graded(planner, flash.get(set).cards[at], "hard", day(0)));
  plan = todays([flash.get(one.id)], day(0)); assert.deepEqual([plan.due.length, plan.fresh.length, plan.waiting], [0, 0, 15]); assert.equal(todays([flash.get(one.id)], day(0), { more: 10 }).fresh.length, 10); assert.equal(nextDay([flash.get(one.id)], day(0)), 1); assert.equal(nextDay([two], day(0)), null);
  plan = todays([flash.get(one.id)], day(1, 0)); assert.deepEqual([plan.due.length, plan.fresh.length], [NEW_A_DAY, NEW_A_DAY]); flash.change(two.id, { cards: [{ front: "half", back: "", plan: null }] }); assert.equal(todays([flash.get(two.id)], day(0)).fresh.length, 0);
  assert.deepEqual([0, 1, 5, 59, 90, 365].map(dayWords), ["again today", "tomorrow", "in 5 days", "in 59 days", "in 3 months", "in 12 months"]);
});
test("the hand on the last page holds nine at most, and every kind of answer there was", () => {
  assert.deepEqual([[3, 0, 1], [0, 0, 0], [9, 0, 0], [7, 2, 1], [58, 1, 1], [1, 1, 200], [20, 20, 20], [33, 33, 1]].map(handOf), [[3, 0, 1], [0, 0, 0], [9, 0, 0], [6, 2, 1], [7, 1, 1], [1, 1, 7], [3, 3, 3], [4, 4, 1]]);
});
test("kept between visits, and a broken store is no sets", () => {
  const storage = store(), flash = createFlash({ storage }), set = flash.add({ name: " A\n set ", cards: [...cards(2), { front: "", back: "" }] }); assert.equal(set.name, "A set"); assert.equal(set.cards.length, 2); assert.equal(createFlash({ storage }).get(set.id).cards[1].front, "front 1"); const back = flash.remove(set.id); assert.equal(storage.map.size, 0); back(); assert.equal(createFlash({ storage }).sets.length, 1); assert.equal(countKept(KEPT.find(kind => kind.id === "flash"), storage), 1); flash.forget(); assert.equal(storage.map.size, 0);
  for (const kept of ["{", "null", "[]", { sets: 5 }, { sets: [null, { id: 3, name: "x" }, { id: "a" }] }]) assert.deepEqual(createFlash({ storage: store(kept) }).sets, []);
  for (const plan of [[1, 2], "x", Array(11).fill(null), [NaN, ...Array(10).fill(1)], [1, 1, 0, 0, 5, 2, 0, 1, 0, 1, 1], [1, 1, 1, 1, 50, 2, 0, 1, 0, 1, 1]]) assert.equal(cleaned({ sets: [{ id: "a", name: "a", cards: [{ front: "a", back: "b", plan }] }] })[0].cards[0].plan, null);
  for (let n = 0; n < 50; n++) flash.add({ name: `${n}`, cards: cards(200) }); assert.ok(flash.full); assert.equal(flash.sets.reduce((sum, set) => sum + set.cards.length, 0), LIMITS.all); assert.equal(flash.add({ name: "x" }), null);
  const tight = createFlash({ storage: { getItem: () => null, setItem: () => { throw new Error("full"); }, removeItem() {} } }); assert.equal(tight.add({ name: "x", cards: cards(1) }), null); assert.deepEqual(tight.sets, []);
});
test("what she and the page say is known in every language", async () => {
  const page = read("../ui/index.html").toString(), start = page.indexOf('<dialog id="flash"'), dialog = page.slice(start, page.indexOf("</dialog>", start)), view = read("../ui/flash-view.mjs").toString();
  const said = [...[...dialog.matchAll(/>([^<>\s×][^<>]*)</g), ...dialog.matchAll(/(?:aria-label|placeholder)="([^"]+)"/g), ...view.matchAll(/(?:say|tell)\("([^"]+)"|failed = "([^"]+)"|\? "([A-Z][^"]+)" : "([A-Z][^"]+)"/g)].flatMap(hit => hit.slice(1).filter(Boolean)), "again today", "tomorrow", "in 5 days", "in 3 months", "The next ones come back tomorrow.", "The next ones come back in 5 days.", "The next ones come back in 3 months.", "card", "cards", "1 card left", "7 cards left", "1 card found", "7 cards found", "To learn today: 7", "You went over one card.", "You went over 7 cards.", "You knew all 7 cards.", "Took a second try", "It was hard", "I knew it", "Learn 7 new ones now", "Remove card 7", "Question or word", "Answer", "Still empty", "All your sets", "My cards", "A language", ...["en", "de"].flatMap(own => tonguesFor(own).map(code => readySet(code, own).name)), "No cards found yet. Put a comma or a tab between the two sides.",
    ...["make", "from", "ready", "new", "due"].flatMap(action => [{}, { full: true }, { from: "your chat", name: "X", sets: 2 }, { due: 1, sets: 1 }, { due: 7, sets: 1 }].map(state => flashAnswer({ action }, { from: "your chat", name: "X", ...state }))), flashAnswer({ action: "from" })];
  assert.ok(said.length > 80); for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of said) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.doesNotMatch(told, /\b(?:your|the (?!dog)|from|what|cards?)\b/i, `${code}: ${told}`); } }
});
test("it stays on the device, may be used by a child, and the planner is the pinned one", () => {
  for (const file of ["store", "ready", "source", "view"]) assert.doesNotMatch(read(`../ui/flash-${file}.mjs`).toString(), /https?:|localStorage|innerHTML|fetch\(/); assert.ok(CHILD_SCREENS.includes("nav-flash"));
  const { files } = JSON.parse(read("../ui/vendor/fsrs/manifest.json")); for (const [name, hash] of Object.entries(files)) assert.equal(createHash("sha256").update(read(`../ui/vendor/fsrs/${name}`)).digest("hex"), hash, name);
  assert.doesNotMatch(read("../ui/vendor/fsrs/fsrs.min.mjs").toString(), /\beval\(|new Function|\bfetch\(|XMLHttpRequest|WebSocket|localStorage/); assert.match(read("../ui/vendor/fsrs/LICENSE").toString(), /MIT License[^]*BSD 3-Clause/); assert.match(read("../../../THIRD_PARTY_NOTICES.md").toString(), /ts-fsrs 6\.0\.1/); assert.match(read("../ui/flash-store.mjs").toString(), /import\("\.\/vendor\/fsrs/);
});
