// WEEK-TALK-1: what somebody says in one week of using the tools, sentence after sentence, held as whole talks.
import test from "node:test";
import assert from "node:assert/strict";
import { createBills } from "../ui/bills-logic.mjs";
import { answerBill, parseBillRequest } from "../ui/bills-talk.mjs";
import { parseChangeAsk } from "../ui/calendar-change.mjs";
import { makeEvent } from "../ui/calendar-source.mjs";
import { parseStopwatchAsk } from "../ui/clocks.mjs";
import { createFlash } from "../ui/flash-store.mjs";
import { answerFlash, parseFlashRequest } from "../ui/flash-talk.mjs";
import { answerInvoice, parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { createInvoices } from "../ui/invoice-store.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { TODO, answerList, createLists, parseListAsk } from "../ui/lists.mjs";
import { parseCardNext, parsePosterNext, parseQrNext, whenWith } from "../ui/page-next.mjs";
import { pressNext } from "../ui/press-next.mjs";
import { quickNext } from "../ui/quick-next.mjs";
import { addThing, kindIn, newRoom, placeOf, sampleFor, standsBy, furnish } from "../ui/roomplan-logic.mjs";
import { parseRoomTalk, roomTalkAnswer } from "../ui/roomplan-source.mjs";
import { parseSayInRequest } from "../ui/say-in.mjs";
import { createScores } from "../ui/scores-game.mjs";
import { answerScore, parseScoreRequest } from "../ui/scores-source.mjs";
import { parseSudokuRequest } from "../ui/sudoku-source.mjs";
import { leftOpen, openQuestion, opensTimer } from "../ui/timer-ask.mjs";
import { parseToldAsk } from "../ui/told.mjs";
import { answerTrack, createTrack, parseTrackRequest } from "../ui/track.mjs";
import { solarNext } from "../ui/view-next.mjs";

const NOW = new Date(2026, 11, 30, 18, 30), store = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
/** Every row is said in turn; null is what goes on to other tools and her model. */
const held = (say, rows) => { for (const [said, want] of rows) { const got = say(said); if (want === null) assert.equal(got, null, said); else if (want instanceof RegExp) assert.match(got ?? "nothing", want, said); else assert.equal(got, want, said); } };

test("bills: what a household pays needs no verb, and the next one says only its name and price", () => {
  const bills = createBills({ now: () => NOW }); let lately = null;
  const say = text => { const wish = parseBillRequest(text, bills, NOW, lately); if (!wish) { lately = null; return null; } const told = answerBill(wish, bills); lately = told.lately ?? null; return told.text; };
  held(say, [["car insurance 600 every 6 months on the 9th", /^Added to your bills: Car insurance, \$600\.00, every 6 months\./], ["add rent 1200 on the 1st", /^Added to your bills: Rent, \$1,200\.00, every month\. Next on January 1\.$/], ["and internet 60 on the 5th", /^Added to your bills: Internet, \$60\.00/]]);
  for (const other of ["my rent is 1200 a month", "water 3 glasses", "gas prices are up 5 percent"]) assert.equal(parseBillRequest(other, createBills({ now: () => NOW }), NOW, null), null, other);
});
test("score keeper: she asked who is playing, and the names are the answer", () => {
  const talk = () => { const scores = createScores(); let last = false; return { scores, say: text => { const wish = parseScoreRequest(text, scores, { lately: last }); if (!wish) { last = false; return null; } last = true; return answerScore(wish, scores).text ?? answerScore(wish, scores); } }; };
  for (const names of ["Tom, Anna and Mia", "Tom, Anna and Mia are playing", "it's Tom, Anna and Mia"]) { const { scores, say } = talk(); say("keep score"); say(names); assert.deepEqual(scores.players.map(({ name }) => name), ["Tom", "Anna", "Mia"], names); }
  const { scores, say } = talk(); say("keep score"); say("Tom and Anna"); say("Tom gets 5"); assert.match(String(say("show the score")), /Tom 5/); assert.equal(scores.total(0), 5);
  const quiet = talk(); quiet.say("keep score"); for (const other of ["thanks", "what's the weather", "never mind"]) { quiet.say(other); assert.equal(quiet.scores.marks.length, 0, other); }
});
test("invoice: whose it is, and the owner's own name under the business", async () => {
  const book = createInvoices({ storage: store(), now: () => NOW, id: (n => () => `i${++n}`)(0) }); let last;
  const said = [], say = words => { const wish = parseInvoiceRequest(words, { here: book.begun, book, lately: last !== undefined, about: last }); if (!wish) { last = undefined; return null; } const told = answerInvoice(wish, book); last = told.about ?? ""; said.push(told.text); return told.text; };
  held(say, [["make an invoice for Dana Reed for mowing 45", /Dana Reed/], ["it's from Baker Lawn Care", "It is from Baker Lawn Care now."], ["my name is Tom Baker", "Tom Baker stands under Baker Lawn Care now."], ["my business is called Baker Gardens", "It is from Baker Gardens now."]]);
  assert.match(book.list[0].reach, /^Tom Baker/); assert.equal(book.list[0].from, "Baker Gardens");
  for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of said.slice(1)) assert.ok(translate(text), `${code}: ${text}`); }
});
test("flash cards: more of them after the first", () => {
  const flash = createFlash({ storage: store() }); let lately = null; const say = words => { const wish = parseFlashRequest(words, "en", { flash, lately }); if (!wish) { lately = null; return null; } const told = answerFlash(wish, flash, { now: NOW }); lately = told.lately; return told.text; };
  say("make flash cards: hola means hello, gato means cat"); const id = flash.sets.at(-1).id, set = () => flash.sets.find(one => one.id === id); assert.equal(set().cards.length, 2);
  say("add adios means goodbye"); say("and perro = dog"); say("add leche means milk and pan means bread"); assert.deepEqual(set().cards.map(({ front }) => front.toLowerCase()), ["hola", "gato", "adios", "perro", "leche", "pan"]);
  say("call them Spanish words"); assert.equal(set().name, "Spanish words"); for (const other of ["it means a lot", "what means love", "add milk to my list"]) assert.equal(parseFlashRequest(other, "en", { flash, lately: { set: id } })?.cards, undefined, other);
});
test("room planner: where a thing is to stand, and one bed in a bedroom", () => {
  const hear = said => parseRoomTalk(said, { region: "en-US", lately: {} });
  assert.deepEqual(hear("add a desk by the window").things, [{ kind: "desk", many: 1, near: "window" }]); assert.deepEqual(hear("put a nightstand next to the bed").things[0].near, "queen"); assert.deepEqual(hear("move the desk to the corner"), { real: "move", kind: "desk", place: { corner: "any" } }); assert.deepEqual(hear("put it by the door"), { real: "move", place: { near: { hole: "door" } } });
  assert.equal(hear("add another dresser").things[0].extra, true); assert.deepEqual(hear("show me my room"), { look: "above" });
  const room = furnish(newRoom("bedroom")); const sample = new Set(room.items.map(({ id }) => id)), bed = room.items.find(({ kind }) => ["king", "queen", "full", "twin", "bunk"].includes(kind));
  assert.equal(sampleFor(room, "twin", sample), bed, "the bed that came with the room makes way"); assert.equal(sampleFor(room, "twin", new Set()), null, "one the owner put there stays"); assert.equal(sampleFor(room, "chair", sample), null); assert.equal(kindIn(room, "queen"), bed.kind);
  assert.ok(placeOf(room, "window")); assert.equal(placeOf(room, "stove"), null); room.items = [bed]; const { item, fits } = addThing(room, "desk", { near: "window" }); assert.ok(fits && standsBy(room, item, "window")); const lamp = addThing(room, "lamp", { near: "corner" }); assert.ok(standsBy(room, lamp.item, "corner"));
  const twin = { add: true, things: [{ kind: "twin", many: 1 }] }; room.items = [{ ...bed, kind: "twin" }]; assert.equal(roomTalkAnswer(twin, { room, named: "bedroom", out: "king" }), "A twin bed is in your bedroom now, in place of the king bed."); assert.equal(roomTalkAnswer({ add: true, things: [{ kind: "dresser", many: 1 }] }, { room, named: "bedroom", kept: "dresser" }), "There is a dresser in it already. Say “add another dresser” for one more.");
});
test("a list said whole is written as it was said", () => {
  let n = 0, last = null; const kept = store(), book = createLists({ storage: () => kept, now: () => +NOW + n, id: () => `i${n++}` }), say = text => { const ask = parseListAsk(text, last, book, { now: NOW }); if (!ask) { last = null; return null; } const got = answerList(ask, book, {}); last = { source: "list", list: got.list, named: got.named ?? [], asking: got.asking }; return got.reply; };
  const open = list => book.open(list).map(({ text }) => text.toLowerCase());
  say("make a to do list: call the bank, mow the lawn and buy stamps"); assert.deepEqual(open(TODO), ["call the bank", "mow the lawn", "buy stamps"]); say("I'm done with the lawn"); assert.deepEqual(open(TODO), ["call the bank", "buy stamps"]);
  say("make a packing list: towels, sunscreen, sandals"); const packing = last.list; say("I packed the towels"); assert.deepEqual(open(packing), ["sunscreen", "sandals"]); assert.match(say("what do I still need to pack"), /sunscreen.*sandals/is);
  for (const other of ["make a list: 5 fruits, each with a short sentence", "write a list of 10 words: only nouns", "I packed my lunch into the car and left"]) assert.notEqual(parseListAsk(other, null, createLists({ storage: () => store(), now: () => +NOW, id: () => "x" }), { now: NOW })?.do, "add", other);
});
test("posters, cards and wifi codes", () => {
  assert.equal(whenWith("Saturday at 9 AM", "10", "time"), "Saturday at 10 AM"); assert.equal(whenWith("Saturday at 9 AM", "Sunday", "day"), "Sunday at 9 AM"); assert.equal(whenWith("Saturday", "9 am", "time"), "Saturday, at 9 AM"); assert.equal(whenWith("Saturday at 9 AM", "Sunday at noon", "day"), "Sunday at noon"); assert.equal(whenWith("", "Friday", "day"), "Friday");
  assert.equal(parsePosterNext("change the time to 10 am", true).part, "time"); assert.equal(parsePosterNext("change the date to Sunday", true).part, "day");
  assert.deepEqual(parseCardNext("write love you on it", true), { add: "Love you" }); assert.deepEqual(parseCardNext("write love Tom", true), { from: "Tom" }); assert.equal(parseCardNext("write a poem", true), null);
  const both = parseQrNext("the network is HomeNet and the password is sunshine22", { kind: "wifi", fields: {} }); assert.equal(both.fields.name, "HomeNet"); assert.equal(both.secret, "sunshine22", "she never repeats it");
});
test("the same language again, only for what stands in her table", () => {
  assert.equal(parseSayInRequest("how do I say thank you", ["how do you say good morning in Italian"])?.words, "Grazie"); assert.equal(parseSayInRequest("how do I say no to my boss", ["how do you say good morning in Italian"]), null); assert.equal(parseSayInRequest("how do I say thank you", []), null);
});
test("a timer is asked about when it is only opened, and the stopwatch is read", () => {
  assert.equal(openQuestion(leftOpen("open the timer")), "How long should it run?"); assert.ok(opensTimer("open the timer")); assert.ok(!opensTimer("set a timer"));
  assert.equal(parseStopwatchAsk("how long", { started: 1 }, true), "read"); assert.equal(parseStopwatchAsk("how long"), null);
});
test("a place on a numbered street is a place, not a day", () => {
  const event = { ...makeEvent({ title: "Coffee with Mia", start: new Date(2026, 11, 31, 10), end: new Date(2026, 11, 31, 11) }) }, change = said => parseChangeAsk(said, NOW, [event], event);
  assert.equal(change("it's at the Starbucks on 5th")?.place, "the Starbucks on 5th"); assert.equal(change("it's on the 5th")?.place, undefined);
});
test("small second sentences in the other tools", () => {
  const log = store(), money = createTrack({ storage: () => log, now: () => +NOW }); let lately = null; const track = said => { const ask = parseTrackRequest(said, NOW, { lately, book: money }), got = ask && answerTrack(ask, money, { now: NOW, lately }); lately = got?.lately ?? null; return got?.reply ?? null; };
  track("I spent 45 on groceries"); assert.match(track("the groceries were 54 actually") ?? "nothing", /54/); assert.match(track("how much did I spend today") ?? "nothing", /54/);
  assert.equal(quickNext("and G", { ask: "how do I play a C chord", answer: "C, E, G" }, ask => /g chord/i.test(ask) && "G, B, D"), "how do I play a G chord"); assert.equal(solarNext("go back to Earth", { body: "saturn" })?.open?.body, "earth");
  assert.equal(pressNext("show me the answers", "crossword")?.press, "word"); assert.ok(parseSudokuRequest("solve this sudoku with me"));
  const facts = ["I owe Mike 30 bucks", "I paid Mike back"].map((text, at) => ({ text, ts: +NOW - (2 - at) * 60_000 })); assert.doesNotMatch(parseToldAsk("who do I owe", facts, NOW)?.answer ?? "", /You owe Mike/);
});
