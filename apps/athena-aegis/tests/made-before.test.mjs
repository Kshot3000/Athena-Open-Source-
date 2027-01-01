// MADE-BEFORE-1: the next day, in a new chat: what was made, worked out or told yesterday is found again.
import assert from "node:assert/strict";
import test from "node:test";
import { comeBack } from "../ui/come-back.mjs";
import { stainAnswer } from "../ui/home-facts.mjs";
import { parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { answerList, createLists, parseListRequest } from "../ui/lists.mjs";
import { madeAsk, madeReply } from "../ui/made-before.mjs";
import { parsePosterNext } from "../ui/page-next.mjs";
import { parsePastAsk } from "../ui/past-asks.mjs";
import { plainWish } from "../ui/plain-wish.mjs";
import { parseDueAsk } from "../ui/reminder-day.mjs";
import { createScores } from "../ui/scores-game.mjs";
import { answerScore, parseScoreRequest } from "../ui/scores-source.mjs";
import { inFigures } from "../ui/sum-words.mjs";

const now = new Date(2027, 0, 6, 10), at = (day, hour) => +new Date(2027, 0, day, hour);
const chat = (id, day, from, ...turns) => ({ id, messages: turns.flatMap(([ask, answer, source], i) => [{ role: "user", content: ask, ts: at(day, from + i) }, { role: "assistant", content: answer, source, ts: at(day, from + i) }]) });
const POEM = "Milo naps on the sill,\na small loaf of night.", threads = [
  chat("old", 2, 9, ["write a poem about the sea", "Blue on blue."]),
  chat("one", 5, 9, ["what's 15 percent of 240", "15% of 240 is **36**.", "exact"], ["write a poem about my cat Milo", POEM], ["make a flyer for my yard sale", "Here it is.", "poster"], ["how do you say good luck in french", "In French: Bonne chance", "sayin"]),
  chat("two", 5, 15, ["solve 3x + 5 = 20", "x = 5.\n\nStart with 3x + 5 = 20", "exact"], ["write an email to my landlord about parking", "Dear landlord, may I park here?"], ["convert 5 miles to km", "5 miles is about 8.047 kilometers (km).", "exact"], ["give me a name for my puppy", "Maple, Juno, Otis"]),
];
const store = values => key => values[key] === undefined ? null : JSON.stringify(values[key]);
const SCORE = { players: [{ name: "Me", me: true }, { name: "Jess" }], marks: [[1, 20], [0, 35]], at: at(5, 20) };
const kept = { "athena.poster.v1": { work: { own: { title: "Yard sale" } } }, "athena.scores.v1": SCORE, "athena.studio.works.v1": [{ title: "Budget" }] };
const find = (said, values = kept, more = {}) => { const ask = madeAsk(said); return ask && madeReply(ask, { threads, now, kept: store(values), ...more }); };

test("what has a page opens as it was left", () => {
  for (const said of ["open the flyer I made yesterday", "show me yesterday's flyer", "can you open my yard sale flyer", "the flyer from yesterday", "go on with the flyer"]) { const told = find(said); assert.equal(told?.open, "nav-poster", said); assert.match(told.reply, /Yard sale/); }
  assert.equal(find("open my budget").open, "nav-studio"); assert.match(find("continue our game").reply, /The score: Me 35, Jess 20\./); assert.equal(find("open the flyer", {}), null, "nothing kept: the other tools have it");
  assert.match(find("open the flyer I made yesterday", {}).reply, /9|flyer/, "the chat still has it"); assert.match(find("when did I make the flyer").reply, /^You asked for it yesterday at 11:00 AM: “make a flyer/);
});
test("what stands only in a chat is told again", () => {
  for (const said of ["show me the poem you wrote yesterday", "read me the poem about Milo", "find my poem", "tell me that poem again", "save the poem from yesterday as a file"]) assert.ok(find(said)?.reply.endsWith(POEM), said);
  assert.match(find("what was that sum").reply, /36|8\.047/); assert.match(find("what was that french phrase").reply, /Bonne chance/); assert.match(find("what was x").reply, /x = 5/); assert.match(find("what was the answer to that equation").reply, /x = 5/);
  assert.match(find("how many km was it").reply, /8\.047/); assert.match(find("what names did you give me for the puppy").reply, /Maple/); assert.match(find("open the email to my landlord").reply, /may I park/); assert.match(find("show me the poem about the sea").reply, /Blue on blue/);
});
test("the day as a whole, and the chat it was in", () => {
  const all = find("what did I make yesterday").reply; for (const word of ["poem about my cat", "flyer"]) assert.ok(all.includes(word)); assert.doesNotMatch(all, /the sea|15 percent/);
  assert.equal(find("where did we leave off").chat, "two"); assert.equal(find("where did we leave off", kept, { current: "two" }), null, "in the middle of a chat that is no question about yesterday"); assert.match(find("open the chat from last week", kept, { threads: threads.slice(1) }).reply, /no chat from last week/);
  assert.match(find("delete my chats from yesterday").reply, /can't delete chats by the day/); assert.deepEqual(parsePastAsk("what did we do yesterday"), { when: "yesterday", pick: "" });
  const items = [{ text: "Weed", list: "a", at: at(4, 9), done: at(5, 9) }, { text: "Mulch", list: "a", at: at(5, 9) }]; assert.match(find("what did I finish yesterday", { "athena.lists.v1": { items } }).reply, /one thing:\n\n- Weed/);
});
test("a private line stays where it is, and nothing is made up", () => {
  assert.equal(find("find my poem", kept, { private: m => /poem/.test(m.content) }), null); assert.match(find("show me the story you wrote yesterday").reply, /^I find no story from yesterday/);
  assert.equal(find("open the poster about Italy"), null, "a name she does not have is somebody else's");
});
test("who is winning is about a game at the table", () => {
  assert.match(find("who's winning").reply, /^You lead with 35\. The score: Me 35, Jess 20/); assert.equal(find("who's winning", { "athena.scores.v1": { ...SCORE, at: at(1, 9) } }), null, "a game of last week"); assert.match(find("who won our last game", { "athena.scores.v1": { ...SCORE, done: true } }).reply, /^You won with 35/);
  for (const said of ["who won the war", "who won the election yesterday", "what's the Lakers score", "who won the game last night"]) assert.equal(madeAsk(said), null, said);
});
test("ordinary sentences are left alone", () => {
  for (const said of ["open my email", "read me my email", "make a flyer for my yard sale", "write a poem about yesterday", "what is x", "play some music", "what's the recipe for pancakes", "delete my chat", "show me Italy", "continue", "what was the capital of Peru"]) assert.equal(find(said, {}), null, said);
});
test("reminders, alarms and wishes said the day after", () => {
  const reminders = [{ text: "call the vet" }, { text: "buy stain" }]; assert.equal(comeBack("did I call the vet", [], { reminders }).say, "when do i need to call the vet"); assert.equal(comeBack("did I call mom", [], { reminders }), null);
  assert.equal(comeBack("move the stain one to saturday", [], { reminders }).say, "move the stain reminder to saturday"); assert.equal(comeBack("move the blue one to saturday", [], { reminders }), null); assert.equal(comeBack("move the last one to saturday", [], { reminders }), null);
  for (const said of ["what did I miss", "did my alarm go off", "what reminder did I miss last night"]) assert.equal(parseDueAsk(said, now)?.do, "missed", said);
  assert.equal(plainWish("set the thermostat reminder for 10 pm every night"), "remind me at 10 pm every night about the thermostat"); assert.equal(plainWish("set a new reminder for 10 pm"), ""); assert.equal(plainWish("what was 15 percent of 240"), "what is 15 percent of 240"); assert.equal(plainWish("what was 1984 about"), "");
});
test("lists: bought is crossed off, the garden has its own, and a gift has a name", () => {
  const book = createLists({ now: () => +now }), run = said => { const ask = parseListRequest(said, book); return ask && answerList(ask, book).reply; };
  run("add flour to my shopping list"); assert.match(run("did I buy the flour"), /^Not yet: flour is still open on your shopping list/); run("I bought the flour"); assert.match(run("did I buy the flour"), /^Yes, flour is crossed off/);
  run("make a to do list for the garden: weed, water, mulch"); assert.match(run("did I water the garden"), /^Not yet: water/); assert.match(run("I weeded the garden"), /weed/i); assert.match(run("did I weed the garden"), /^Yes, weed is crossed off/); assert.match(run("what's left in the garden"), /Water[\s\S]*Mulch/); assert.equal(run("I painted the garden"), null); assert.equal(run("I watered the lawn"), null);
  run("make a christmas list: bike for Tom, scarf for Ana"); assert.match(run("what am I getting Tom"), /^For Tom: bike\./i); assert.equal(run("what am I getting Zoe"), null);
});
test("how much stain to buy is no stain to clean", () => {
  for (const said of ["how much stain do we need", "how do I stain the deck"]) assert.equal(/blot|rinse/i.test(stainAnswer(said) ?? ""), false, said); assert.ok(stainAnswer("how do I get a wine stain out of a shirt"));
});
test("a score begins with the names, without the game", () => {
  const scores = createScores({ now: () => +now }), run = (said, lately) => { const wish = parseScoreRequest(said, scores, { lately }); return wish && answerScore(wish, scores).text; };
  run("start a score for me and Jess, rummy"); assert.deepEqual(scores.players.map(player => player.name), ["Me", "Jess"]); assert.match(run("Jess got 20, I got 35"), /Me 35, Jess 20/);
  const fresh = createScores({ now: () => +now }), wish = parseScoreRequest("Jess got 20, I got 35", fresh, { lately: true }); assert.match(answerScore(wish, fresh).text, /I am keeping score\. The score: Me 35, Jess 20\./); assert.equal(parseScoreRequest("Jess got 20, I got 35", createScores(), {}), null);
  assert.equal(parseScoreRequest("please", createScores(), { lately: true }), null); let time = 0; const later = createScores({ now: () => time }); later.begin(["Ana", "Ben"]); later.add(0, 5); time = 864e5; assert.equal(later.fresh, false); later.goOn(); assert.equal(later.fresh, true);
});
test("three times at 45 is 135 on the invoice", () => {
  const lines = said => parseInvoiceRequest(said).lines.map(({ many, each }) => [many, each]);
  for (const said of ["make an invoice for Dana Cole, lawn mowing 3 times at 45", "make an invoice for Dana Cole for mowing the lawn 3 times at $45 each"]) assert.deepEqual(lines(said), [["3", "45"]], said); assert.deepEqual(lines("make an invoice for Dana Cole for mowing twice at $45"), [["2", "45"]]); assert.deepEqual(lines("make an invoice for Dana Cole for mowing 3 times for $135"), [["", "135"]]);
});
test("a sign says something else, and a quarter is a figure", () => {
  assert.deepEqual(parsePosterNext("make it say 2 dollars", true), { says: "2 dollars" }); assert.deepEqual(parsePosterNext("it should say sold out", true), { says: "Sold out" }); assert.equal(parsePosterNext("make it say 2 dollars", false), null);
  assert.equal(inFigures("3 times 2 and a quarter"), "3 times 2.25"); assert.equal(inFigures("1 and three quarters times 2"), "1.75 times 2"); assert.match(inFigures("2 and a quarter past"), /and a quarter/);
});
