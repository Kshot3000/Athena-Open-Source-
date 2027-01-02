// FLASH-TALK-1: what people say about their flash cards, and what comes of it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createFlash, graded, hardest, loadPlanner, practice, todays } from "../ui/flash-store.mjs";
import { answerFlash, meant, parseFlashRequest, readPair, readPairs } from "../ui/flash-talk.mjs";
import { makeTranslator } from "../ui/language.mjs";

const now = new Date(2026, 5, 1, 9), later = days => new Date(2026, 5, 1 + days, 9);
const kept = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
const shelf = () => { const flash = createFlash({ storage: kept() }); for (const [name, cards] of [["The planets", [["Biggest planet?", "Jupiter"], ["Red planet?", "Mars"]]], ["Biology", [["What is osmosis?", "Water moving through a membrane"], ["mitochondria", "powerhouse of the cell"]]], ["Spanish phrases", Array.from({ length: 12 }, (_, n) => [`palabra ${n}`, `word ${n}`])]]) flash.add({ name, cards: cards.map(([front, back]) => ({ front, back })) }); return flash; };
/** A talk with her: every sentence knows what her last answer was about. */
function talk(flash, at = now) {
  let lately = null; const said = [];
  return words => { const wish = parseFlashRequest(words, "en", { flash, lately }); if (!wish) { lately = null; return null; } const told = answerFlash(wish, flash, { now: at }); lately = told.lately; said.push(told); return { wish, ...told }; };
}
const of = (flash, name) => flash.sets.find(set => set.name === name), told = (words, flash = shelf(), at = now) => talk(flash, at)(words)?.text;

test("a set is asked for by its name, with or without the word flash", () => {
  for (const [words, name] of [["quiz me on my Spanish cards", "Spanish phrases"], ["quiz me on biology", "Biology"], ["Hey Athena, can you test me on the planets please?", "The planets"], ["practice Spanish", "Spanish phrases"], ["let's do my biology cards", "Biology"], ["I want to go over my planets flash cards", "The planets"], ["open my planets set", "The planets"], ["study my biology deck again", "Biology"]]) {
    const flash = shelf(), got = talk(flash)(words); assert.equal(got?.open?.action, "study", words); assert.deepEqual(got.open.ids, [of(flash, name).id], words);
  }
  assert.equal(told("quiz me on biology"), "2 cards are waiting in Biology."); assert.equal(talk(shelf())("quiz me on all my cards").open.ids.length, 3); assert.equal(talk(shelf())("show me my biology cards").open.action, "cards"); assert.deepEqual(talk(shelf())("open my flash cards").wish, { action: "open" });
  assert.deepEqual(meant("biology", [{ name: "Biology" }, { name: "Cell biology" }]).map(set => set.name), ["Biology"]); assert.equal(meant("bio", [{ name: "Biology" }]).length, 0);
});
test("talk about anything else stays talk", () => {
  for (const words of ["practice my guitar set", "delete my credit cards", "open my Christmas cards", "how many cards are in a deck of cards", "add a card for mom", "add a card for my mom: happy birthday", "make a card that says happy birthday on the front and love you on the back", "start over", "do 3 sets of 10 pushups", "study Spanish with me", "review my report card", "delete my Christmas cards", "quiz me on my baseball cards", "review my biology notes", "practice my Spanish accent", "quiz me on biology chapter 3", "quiz me on geography", "learn Spanish", "open Spanish", "show me the planets", "when do the planets come back", "how far are the planets", "delete the last reminder", "delete the last card", "delete it", "yes", "undo", "10 more", "rename my file to x", "call my set designer tomorrow", "reset my password", "add milk - 2 to my list", "add eggs, milk to my set", "remind me to study my flash cards tomorrow", "teach me biology"]) assert.equal(parseFlashRequest(words, "en", { flash: shelf() }), null, words);
  assert.equal(parseFlashRequest("make baseball flash cards").topic, "baseball"); assert.equal(talk(shelf())("quiz me on my baseball flash cards").wish.offer, true);
  for (const words of ["quiz me on my Spanish cards", "how many cards are due today", "delete my Spanish deck", "add 10 more cards to my planets set", "quiz me on biology"]) { assert.equal(parseFlashRequest(words), null, words); assert.equal(parseFlashRequest(words, "en", { flash: createFlash() }), null, words); }
});
test("a card is added in one sentence, to the right set", () => {
  for (const [words, name, front, back] of [["add a card to my biology set: What is DNA? The genetic code", "Biology", "What is DNA?", "The genetic code"], ["add a new flash card to Spanish: perro means dog", "Spanish phrases", "perro", "dog"], ["add perro = dog to my Spanish cards", "Spanish phrases", "perro", "dog"], ["add a card to biology where the front is DNA and the back is genetic code", "Biology", "DNA", "genetic code"], ["add a card for my Spanish set: salt and pepper = sal y pimienta", "Spanish phrases", "salt and pepper", "sal y pimienta"]]) {
    const flash = shelf(), got = talk(flash)(words); assert.ok(got, words); const card = of(flash, name).cards.at(-1); assert.deepEqual([card.front, card.back, card.plan], [front, back, null], words); assert.equal(got.open, null); assert.equal(got.text, `The new card is in ${name}: ${front} = ${back}`);
  }
  // Which set, when nobody said: asked once, and answered with its name, an order or a new one.
  for (const [reply, name] of [["biology", "Biology"], ["the Spanish one", "Spanish phrases"], ["the last one", "The planets"], ["a new one called animals", "Animals"], ["a new one", "My cards"]]) { const flash = shelf(), say = talk(flash); assert.equal(say("add a flash card: perro = dog").text, "Which set does it go in: Spanish phrases, Biology or The planets?"); say(reply); assert.equal(of(flash, name)?.cards.at(-1).front, "perro", reply); assert.equal(say("add a card: gato = cat")?.wish.ids[0], of(flash, name).id, "the next one goes to the same set"); }
  { const flash = shelf(), say = talk(flash); say("add a flash card: perro = dog"); assert.equal(say("never mind").text, "Okay, everything stays as it is."); assert.deepEqual(flash.sets.map(set => set.cards.length), [12, 2, 2]); }
  const only = createFlash(), say = talk(only); assert.equal(say("make a flash card that says perro on the front and dog on the back").text, "The new card is in My cards: perro = dog"); say("add a card: gato, cat"); assert.equal(only.sets.length, 1); assert.equal(only.sets[0].cards.length, 2);
  assert.equal(say("add a card: gato = cat").text, "That card is in My cards already: gato"); assert.equal(say("add a card: gato = tomcat").text, "I changed that card in My cards: gato = tomcat"); assert.equal(only.sets[0].cards.length, 2); say("add a card: pez = fish"); assert.match(say("delete that card").text, /^The card is gone from My cards: pez$/); say("undo"); assert.equal(only.sets[0].cards.length, 3);
  assert.match(told("add a flash card"), /^Tell me both sides/); const full = createFlash(); full.add({ name: "Full", cards: Array.from({ length: 300 }, (_, n) => ({ front: `f${n}`, back: "b" })) }); assert.equal(told("add a flash card: x = y", full), "There is no room left in this set: Full."); assert.equal(full.sets[0].cards.length, 300);
});
test("a list typed or pasted into the chat becomes the owner's own cards, not her model's", () => {
  const pets = [["perro", "dog"], ["gato", "cat"], ["casa", "house"]];
  for (const [words, name] of [["make flash cards from this list: perro - dog, gato - cat, casa - house", "My cards"], ["Make Spanish flash cards from this list:\nperro - dog\ngato - cat\ncasa - house", "Spanish"], ["flash cards for my Spanish test: perro = dog; gato = cat; casa = house", "Spanish test"], ["turn this into flash cards\nperro\tdog\ngato\tcat\ncasa\thouse", "My cards"], ["add flash cards: perro = dog, gato = cat and casa = house", "My cards"]]) { const flash = createFlash(), got = talk(flash)(words); assert.equal(got?.wish.do, "list", words); assert.equal(flash.sets[0].name, name, words); assert.deepEqual(flash.sets[0].cards.map(one => [one.front, one.back]), pets, words); assert.deepEqual(got.open, { action: "cards", id: flash.sets[0].id }); assert.equal(got.text, "I made 3 cards from your list. Look them over, then learn them."); }
  const flash = shelf(); talk(flash)("add these to my Spanish cards: perro = dog, gato = cat"); assert.equal(of(flash, "Spanish phrases").cards.length, 14); talk(flash)("add perro = dog and casa = house to my Spanish cards"); assert.equal(of(flash, "Spanish phrases").cards.length, 15, "none twice");
  assert.deepEqual(parseFlashRequest("flash cards for these words: perro, gato, casa"), { action: "make", topic: "these words: perro, gato, casa", count: 3, title: "Perro, gato, casa" });
  const notes = "Photosynthesis is how plants make sugar. It needs light, water and carbon dioxide, and it gives off oxygen.\nIt happens in the chloroplasts, which hold a green pigment."; assert.deepEqual(parseFlashRequest(`make flash cards from these notes:\n${notes}`), { action: "text", text: notes, count: 12, title: "" });
  assert.deepEqual(parseFlashRequest("make flash cards about Rome: the emperors"), { action: "make", topic: "Rome: the emperors", count: 12 }); assert.equal(parseFlashRequest("write a poem:\nroses - red\nviolets - blue"), null);
  assert.deepEqual(readPairs("eggs, milk, bread"), []); assert.equal(readPairs("der Hund, the dog\ndie Katze, the cat").length, 2); assert.equal(readPair("what is this"), null); assert.deepEqual(readPair("Who painted it? Leonardo"), { front: "Who painted it?", back: "Leonardo" });
});
test("more cards go into the set that is there", () => {
  for (const [words, name, count] of [["add 10 more cards to my planets set", "The planets", 10], ["make more flash cards about the planets", "The planets", 10], ["give me 5 more biology cards", "Biology", 5], ["add twenty cards to my biology deck", "Biology", 20]]) { const flash = shelf(); assert.deepEqual(talk(flash)(words)?.open, { action: "more", id: of(flash, name).id, count }, words); }
  const flash = shelf(), say = talk(flash); say("how many cards are in my biology set"); assert.equal(say("give me 5 more").open.id, of(flash, "Biology").id); assert.equal(parseFlashRequest("make more flash cards about Rome", "en", { flash }).topic, "Rome");
});
test("sets and cards are taken away, renamed and begun again, and undo brings them back", async () => {
  const flash = shelf(), say = talk(flash), before = JSON.stringify(flash.sets);
  assert.equal(say("delete my Spanish deck").text, "The set Spanish phrases is gone. Say “undo” and it is back."); assert.equal(flash.sets.length, 2); assert.equal(say("undo that").text, "Done, your flash cards are as they were."); assert.equal(JSON.stringify(flash.sets), before);
  assert.equal(say("delete all my flash cards").text, "Shall I delete all of your 3 sets, with 16 cards?"); assert.equal(flash.sets.length, 3); say("no"); assert.equal(flash.sets.length, 3); say("delete all my flash cards"); say("yes"); assert.equal(flash.sets.length, 0); say("undo"); assert.equal(JSON.stringify(flash.sets), before);
  assert.equal(say("remove the card about osmosis").text, "The card is gone from Biology: What is osmosis?"); assert.equal(of(flash, "Biology").cards.length, 1); say("undo"); assert.equal(say("delete the card about planet").text, "Which card do you mean: Biggest planet?, Red planet??"); assert.equal(say("the second one").text, "The card is gone from The planets: Red planet?"); assert.equal(say("remove the flash card about dragons").text, "You have no card about this: dragons.");
  assert.equal(say("rename my biology set to Cell biology").text, "The set Biology is called Cell biology now."); assert.ok(of(flash, "Cell biology")); assert.equal(say("call it Cells").wish.name, "Cells"); assert.equal(say("delete my chemistry flash cards").text, "You have no set called Chemistry. Your sets: Spanish phrases, Cells, The planets.");
  // "My cards" is also what a set is called when nobody named it: "all my cards" still means all.
  { const mine = shelf(); mine.add({ name: "My cards", cards: [{ front: "a", back: "b" }] }); assert.equal(told("delete all my flash cards", mine), "Shall I delete all of your 4 sets, with 17 cards?"); assert.equal(told("delete the My cards set", mine), "The set My cards is gone. Say “undo” and it is back."); }
  // Somebody changed a card on the page meanwhile: "undo" must not wipe that away.
  say("delete my planets cards"); flash.add({ name: "New" }); assert.equal(say("undo"), null); assert.ok(of(flash, "New"));
  const planner = await loadPlanner(), cells = of(flash, "Cells"); flash.card(cells.id, 0, graded(planner, cells.cards[0], "knew", now)); assert.match(say("start my cells cards over").text, /^The set Cells starts from the beginning again\./); assert.equal(of(flash, "Cells").cards[0].plan, null); say("undo"); assert.ok(of(flash, "Cells").cards[0].plan);
});
test("what is there, what is due and how it goes", async () => {
  assert.equal(told("how many cards are due today"), "14 cards are waiting for you today. By set: Spanish phrases (10), Biology (2), The planets (2)."); assert.equal(told("what flash cards do I have"), "You have 16 flash cards in 3 sets: Spanish phrases (12), Biology (2), The planets (2)."); assert.equal(told("how many cards are in my Spanish set"), "There are 12 cards in Spanish phrases."); assert.equal(told("do I have any biology cards left"), "2 cards are waiting in Biology."); assert.equal(told("how am I doing with my flash cards"), "You have begun 0 of your 16 flash cards."); assert.equal(told("which flash cards do I keep getting wrong"), "No card has given you trouble so far.");
  const planner = await loadPlanner(), flash = shelf(), { id } = of(flash, "Biology"); for (const [at, grade] of [[0, "again"], [1, "knew"], [0, "again"], [0, "knew"], [0, "knew"], [0, "knew"]]) flash.card(id, at, graded(planner, flash.get(id).cards[at], grade, now));
  assert.equal(told("how am I doing with my biology cards", flash), "You have begun 2 of the 2 cards in Biology."); assert.deepEqual(hardest([flash.get(id)]), [{ set: id, at: 0 }]); assert.equal(told("which cards do I get wrong", flash), "These give you the most trouble: What is osmosis?"); assert.deepEqual(talk(flash)("quiz me on the cards I get wrong").open.picked, [{ set: id, at: 0 }]);
  // Nothing due, and still quizzed: the ones that come back soonest first.
  assert.equal(todays([flash.get(id)], now).due.length, 0); assert.match(told("when should I review my biology cards", flash), /^Nothing is due today\. The next ones come back (?:tomorrow|in \d+ days)\.$/); const again = talk(flash)("quiz me on biology"); assert.equal(again.text, "Nothing is due today, so here is some practice anyway."); assert.deepEqual(again.open.picked, [{ set: id, at: 0 }, { set: id, at: 1 }]);
  assert.equal(practice([of(flash, "Spanish phrases")], now).length, 0); assert.equal(practice(flash.sets, now, { all: true }).length, 16); assert.equal(talk(flash)("quiz me on all my Spanish cards").open.picked.length, 12); assert.equal(todays([flash.get(id)], later(400)).due.length, 2);
});
test("a set that is not there is offered, and a yes writes it", () => {
  const say = talk(shelf()); assert.equal(say("quiz me on my chemistry cards").text, "You have no set called Chemistry. Shall I write cards about it?"); assert.deepEqual(say("yes please").open, { action: "make", topic: "chemistry", count: 12 }); assert.equal(say("delete it"), null, "it is not written yet, so another set is not deleted in its place");
  assert.deepEqual(parseFlashRequest("quiz me on my French flash cards"), { action: "ready", ready: "fr" });
});
test("what she answers is known in every language", async () => {
  const flash = shelf(), said = new Set(), hear = (words, shelf = flash) => { const say = talk(shelf); for (const each of [words].flat()) { const got = say(each); assert.ok(got, each); said.add(got.text); } };
  for (const words of ["quiz me on biology", "quiz me on all my Spanish cards", "how many cards are due today", "what flash cards do I have", "how many cards are in my Spanish set", "how am I doing with my flash cards", "how am I doing with my biology cards", "which cards do I get wrong", ["add a flash card: perro = dog", "Spanish"], ["add a flash card: perro = puppy", "cancel"], "add a card to Spanish: perro = dog", "add a card to Spanish: perro = hound", "add perro = dog, gato = cat to my Spanish cards", "make flash cards: a = b, c = d", "add 10 more cards to my planets set", "rename my biology set to Cells", ["delete my cells set", "undo"], "start my cells set over", ["delete all my flash cards", "yes", "undo"], "remove the card about osmosis", "delete the card about planet", "remove the flash card about dragons", "quiz me on my chemistry cards", "delete my chemistry flash cards", "add a flash card", "make flash cards from this text: " + "Rome was not built in a day. ".repeat(4)]) hear(words);
  const read = readFileSync(new URL("../ui/flash-talk.mjs", import.meta.url), "utf8"); assert.ok(said.size >= 28, String(said.size));
  for (const code of ["es", "fr", "de", "it", "pt"]) { const pack = (await import(`../ui/lang/${code}.mjs`)).default, translate = makeTranslator(pack); assert.ok(pack["Practice anyway"]); for (const text of said) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.doesNotMatch(told.replaceAll("My cards", ""), /\b(?:your|have|there|which|cards)\b/i, `${code}: ${told}`); } for (const [, text] of read.matchAll(/text: "([^"]+)"/g)) assert.ok(translate(text), `${code}: ${text}`); }
  assert.equal(makeTranslator((await import("../ui/lang/de.mjs")).default)("There are 12 cards in Biology."), "Es gibt 12 Karten in Biologie."); const say = talk(flash); say("delete my planets cards"); assert.equal(parseFlashRequest("Rückgängig", "de", { flash, lately: { undo: { was: [], now: JSON.stringify(flash.sets) } } })?.do, "undo");
});

test("a question with its answer is a card, with no set and no page open", () => {
  const flash = createFlash({ storage: kept() }), read = words => parseFlashRequest(words, "en", { flash, lately: null });
  assert.ok(read("add a card: What is the capital of France? Paris")); assert.ok(read("add a card: perro = dog")); assert.equal(read("add a card for my sister"), null);
});

test("FLASH-NAME-1: cards that got no name are the Spanish ones once she hears it, and a question is no answer to hers", () => {
  const flash = createFlash({ storage: kept() }), say = talk(flash); say("make flash cards: hola = hello, adios = goodbye");
  assert.equal(say("add por favor = please to my spanish cards").text, "The new card is in Spanish: por favor = please"); assert.deepEqual(flash.sets.map(set => [set.name, set.cards.length]), [["Spanish", 3]]);
  say("make flash cards for my job: FIFO = first in first out, LIFO = last in first out"); assert.equal(say("rename my job cards to Work").text, "The set Job is called Work now.");
  // In another set than the one she spoke of last.
  assert.equal(say("delete the card por favor").text, "The card is gone from Spanish: por favor"); assert.equal(say("add perro = dog to spanish").text, "The new card is in Spanish: perro = dog");
  say("how many flash cards do i have"); assert.match(say("add gato = cat").text, /^Which set does it go in: Work or Spanish\?$|^Which set does it go in: Spanish or Work\?$/); assert.equal(say("quiz me on my spanish cards").open.action, "study"); assert.equal(of(flash, "Spanish").cards.length, 3);
});
