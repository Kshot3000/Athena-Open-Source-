// LEARN-REAL-1: flash cards answered by voice, lessons and the kids' corner, talked to as people really do.
import test from "node:test";
import assert from "node:assert/strict";
import { cardWord, held, plain, tried, wordy } from "../ui/learn-cards.mjs";
import { aroundCards, aroundSets, quizOn } from "../ui/learn-sets.mjs";
import { anythingToLearn, chosen, lessonReal } from "../ui/learn-lessons.mjs";
import { kidsReal } from "../ui/learn-kids.mjs";

const rows = (read, pairs) => { for (const [words, want] of pairs) assert.deepEqual(read(words), want, words); };
const now = new Date(2027, 0, 2, 12), sets = [{ id: "a", name: "US state capitals", cards: [{ front: "Alabama", back: "Montgomery" }] }];

test("an answer to a card counts however it is said", () => {
  const capital = { front: "Alabama", back: "Montgomery", lang: "" }, dog = { front: "perro", back: "Dog\nPEH-rroh", lang: "es" };
  rows(words => held(words, capital), [["montgomery", "right"], ["Its Montgomery, I think", "right"], ["um montgomery", "right"], ["is it montgomery?", "right"], ["Montgomery, Alabama", "right"], ["i meant montgomery", "right"], ["montgomry", "near"], ["juneau", ""], ["", ""]]);
  assert.equal(held("dog", dog), "right"); assert.equal(held("the dog", dog), "right"); assert.equal(held("cat", dog), "");
  assert.equal(held("8", { front: "How many planets?", back: "Eight" }), "right"); assert.equal(held("b e", { front: "Beryllium", back: "Be" }), "right"); assert.equal(held("five", { front: "V", back: "5" }), "right");
  assert.ok(wordy({ back: "Water moving slowly through a membrane" })); assert.ok(!wordy(capital));
});

test("only a short try is a wrong answer, and what belongs to another tool is none", () => {
  const backs = ["Montgomery", "Salt Lake City", "Juneau"], wrong = words => tried(words, { near: true, backs });
  for (const words of ["juneau", "birmingham", "is it mobile", "salt lake city", "i think it's Huntsville"]) assert.ok(wrong(words), words);
  for (const words of ["what's the weather tomorrow", "set a timer for 5 minutes", "dinner ideas for tonight", "add milk to my list", "ask Sam about Friday", "remember that", "is it safe to take two of these", "is it raining", "rent is due today", "he hates onions", "pot roast recipe", "i have a headache", "take me to Mars", "thanks"]) assert.equal(wrong(words), "", words);
  assert.equal(tried("birmingham", { near: false, backs }), "", "long after the last card it can be about anything");
});

test("what people say to a card is read", () => {
  rows(words => cardWord(plain(words)), [["I don't know", "pass"], ["idk", "pass"], ["just tell me", "pass"], ["show me the answer", "show"], ["flip it", "show"], ["what does it mean", "show"], ["i knew that one", "knew"], ["i said that", "knew"], ["got it", "knew"], ["that was easy", "easy"], ["too hard", "hard"], ["i got it wrong", "again"], ["i didnt know that", "again"], ["skip it", "skip"], ["what's next", "skip"],
    ["give me a hint", "hint"], ["what does it start with", "hint"], ["say it again", "say"], ["how do you pronounce it", "hear"], ["how am i doing", "score"], ["how many are left", "left"], ["which ones did i miss", "missed"], ["do the ones i missed", "deal"], ["start over", "over"], ["shuffle them", "shuffle"], ["hold on", "slow"], ["ten more", "more"], ["ok i'm done", "end"], ["that's enough for now", "end"], ["banana", ""]]);
  assert.equal(plain("Close Athena"), "close athena", "the app itself, not the card"); assert.equal(plain("Hey Athena, next please"), "next");
});

test("a quiz, a test coming up and the days of the cards", () => {
  const ask = words => aroundSets(words, plain(words), { sets, now });
  assert.equal(quizOn("spanish"), "spanish flash cards"); assert.deepEqual(ask("quiz me on french"), { words: "french flash cards" }); assert.deepEqual(ask("lets practice french flash cards"), { words: "french flash cards" });
  assert.deepEqual(ask("help me study for my biology test"), { words: "teach me biology" }); assert.equal(ask("I have a history test on Friday").offer, "teach me history"); assert.equal(ask("i have a test on photosynthesis tomorrow").offer, "make flash cards about photosynthesis");
  assert.match(ask("quiz me").say, /What shall it be/);
  for (const words of ["I have an 85 in the class and the final is worth 20%, what do I need to get a 90", "I have a chem midterm on the 14th and a history paper due the 19th", "i have a blood test tomorrow", "i have a driving test on monday", "i have a headache", "quiz night is on friday"]) assert.equal(ask(words), null, words);
});

test("the page of the cards leaves greeting cards, bills and the calendar alone", () => {
  const over = words => aroundCards(words, plain(words), { near: true, on: true, pairs: false, added: false, stands: {}, sets, now });
  for (const words of ["make a card for my mom's 70th birthday", "write a card for my sister who lost her job", "add a bill: rent 1200 due on the 1st", "add flight to Denver saturday at 9:30am", "add a title: Summer party"]) assert.equal(over(words), null, words);
  assert.deepEqual(over("and perro = dog"), { words: "add a card: perro = dog" }); assert.equal(over("add one about whale sharks").side, "whale sharks");
});

test("a lesson is steered in plain words", () => {
  const options = ["A faster spinning compass", "More matter packed closer together", "Warmer air above the ground"], check = { options, done: false }, step = { page: "step", course: "Algebra", names: [] };
  rows(words => chosen(words, options), [["b", 1], ["is it C", 2], ["the first one", 0], ["i think it's the second", 1], ["more matter packed closer together", 1], ["warmer air", 2], ["how do i say good morning", -1], ["banana", -1]]);
  const at = (words, stands = step) => lessonReal(words, plain(words), { near: true, on: true, stands });
  rows(words => at(words)?.do, [["next", "next"], ["ok", "next"], ["go back", "back"], ["give me an example", "ask"], ["tell me more", "ask"], ["i don't get it", "again"], ["read it to me", "read"], ["repeat after me", "read"], ["what is this lesson about", "where"], ["how much is left", "where"], ["skip to the end", "pick"], ["skip to lesson 3", "pick"], ["i already know this", "known"], ["too easy", "level"], ["start over", "restart"], ["delete this course", "remove"], ["can i take a break", "stop"], ["cancel that", undefined], ["forget it", undefined], ["what's 15% of 80", undefined]]);
  assert.deepEqual(at("b", { ...step, check }), { on: "lessons", do: "choose", at: 1 }); assert.equal(at("i don't know", { ...step, check }).do, "reveal"); assert.match(at("colder", { ...step, check }).say, /^That is none of the three\. A: A faster/);
  assert.deepEqual(at("more matter packed closer together", { ...step, check: { options, done: true } }), { on: "lessons", do: "retry", at: 1 }); assert.equal(at("am i right", { ...step, check: { options, done: true } }).do, "verdict");
  assert.match(at("can you test my pronunciation", { ...step, tongue: "German" }).say, /can't judge/); assert.deepEqual(at("history", { page: "course", course: "Algebra", names: [] }), { words: "teach me history" });
  assert.equal(lessonReal("next", "next", {}), null, "with no lesson about, the word is somebody else's");
});

test("somebody who wants to learn and has not said what gets an offer", () => {
  const ask = words => anythingToLearn(plain(words), () => 0);
  assert.equal(ask("i have 10 minutes to learn something").offer, "teach me why the sky is blue"); assert.deepEqual(ask("can you teach me"), { words: "what can you teach me" }); assert.deepEqual(ask("be my math tutor"), { words: "teach me math" }); assert.deepEqual(ask("i want to learn some italian for my trip"), { words: "teach me italian" });
  for (const words of ["tell me something interesting", "teach me to fish", "i learned something today"]) assert.equal(ask(words), null, words);
});

test("the kids' corner is steered by a parent or a child", () => {
  const page = (tab, more = {}) => words => kidsReal(words, plain(words), { near: true, on: true, stands: { part: "lesson", tab, item: "B", stars: 2, ...more } }), pick = ({ do: what, tab, item, to, say, small, name } = {}) => what === "open" ? `${tab} ${item}` : what === "page" ? to : what === "size" ? small ? "small" : "big" : what === "name" ? name : what ?? say ?? "";
  rows(words => pick(page("letters")(words) ?? {}), [["show her the letter m", "letters M"], ["skip to s", "letters S"], ["what starts with s", "letters S"], ["now the small one", "small"], ["how do you write it", "how"], ["can she hear it again", "say"], ["next", "next"], ["another one", "next"], ["clear it", "again"], ["his name is max", "Max"], ["her name is hard to spell", ""], ["colors", "colors"], ["play a game", "play"], ["what comes after d", "letters E"], ["im done", "close"], ["how many stars do we have", "There are 2 stars so far. One comes for each letter, number, shape or picture that is done."]]);
  const game = page("colors", { part: "game" }); assert.match(game("it's the blue one").say, /Press the one you mean/); assert.equal(game("next").do, "ask"); assert.equal(game("stop playing").do, "page");
  const alone = words => kidsReal(words, plain(words), {});
  assert.equal(alone("what does a fox say").say, "Yip, yip! That is what a fox says."); assert.equal(alone("red and yellow make what color").say, "Red and yellow make orange."); assert.equal(alone("what makes green").say, "Blue and yellow make green."); assert.match(alone("how many sides does a stop sign have").say, /eight sides/); assert.deepEqual(alone("my 3 year old wants to learn colors"), { on: "kids", do: "page", to: "colors" });
  for (const words of ["red and blue", "next", "what does my boss say", "play a game", "draw a house", "my son has a fever", "what makes you happy"]) assert.equal(alone(words), null, words);
});
