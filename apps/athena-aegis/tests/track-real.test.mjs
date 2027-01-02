// TRACK-REAL-1: spending, weight, water, sleep, sport and the journal as people talk about them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { TRACK_KEY, answerTrack, createTrack, parseTrackRequest, readQuick } from "../ui/track.mjs";
import { trackReal, trackTyped } from "../ui/track-real.mjs";
import { NOW, store } from "./kept-month.mjs";

const day = (n, hour = 9) => new Date(2027, 0, n, hour).getTime();
/** One chat: each sentence as app.js asks it, first here, then the older reader. `<talk>` is her model. */
function chat(data = {}, { notes = [] } = {}) {
  let id = 0; const held = { ...data }, book = createTrack({ storage: () => ({ getItem: key => held[key] ?? null, setItem: (key, text) => { held[key] = text; }, removeItem: key => { delete held[key]; } }), now: () => NOW.getTime() + id, id: () => `n${++id}` });
  let lately = null, answer = "", source = ""; const asks = [];
  const say = said => {
    let got = trackReal(said, { book, lately, asks: [...asks], answer, source, talk: !!answer && !source, notes, raw: said, now: NOW }); asks.push(said);
    if (got?.parts) return got.parts.map(say).join(" | ");
    const request = typeof got === "string" ? null : got ?? parseTrackRequest(said, NOW, { book, lately, raw: said }), told = typeof got === "string" ? { reply: `>> ${got}` } : request?.do === "told" ? request.told : request && answerTrack(request, book, { now: NOW, lately });
    answer = told ? request?.note ? `${told.reply} ${request.note}` : told.reply : "<talk>"; source = told ? "track" : ""; lately = told?.lately ? { ...told.lately, ...request?.also } : null; return answer;
  };
  return { say, book, rows: kind => book.of(kind).map(row => [row.value, row.text]) };
}
const run = (talk, ...lines) => { for (const [said, want] of lines) { const got = talk.say(said); typeof want === "string" ? assert.equal(got, want, said) : assert.match(got, want, said); } return talk; };
const put = items => ({ [TRACK_KEY]: JSON.stringify({ v: 1, items: items.map((row, i) => ({ id: `o${i}`, made: row.at, value: 0, unit: "", text: "", ...row })) }) });

test("what was spent, said the way it comes out", () => {
  const talk = run(chat(), ["i got gas, 38 bucks", "Written down: $38 for gas."], ["i spent like 30 bucks at target i think", /\$30 for Target/], ["lunch was 14.50 plus a 3 dollar tip", /\$17\.50 for lunch.*The tip of \$3 is in it/], ["tipped the barber 5 dollars", /\$5 for barber tip/],
    ["bought shoes for 89.99 and socks for 12", /\$89\.99 for shoes and \$12 for socks/], ["spent 12 on lunch, 40 on gas, and 6 on coffee", /\$12 for lunch, \$40 for gas, and \$6 for coffee/], ["blew 60 bucks on games last night", /\$60 for games, yesterday/], ["spent $20 cash at the farmers market", /\$20 for farmers market/],
    ["i bought my kid a 15 dollar toy", /\$15 for toy/], ["we went out to eat, 64 with tip", /\$64 for eating out/], ["i bought groceries 82.15", /\$82\.15 for groceries/], ["spent 30 on gas and another 12 on snacks", /\$30 for gas and \$12 for snacks/], ["groceries 54.20 at aldi", /groceries at aldi/]);
  assert.ok(!talk.rows("money").some(([, text]) => /^(?:i|we) |\d/.test(text)));
});

test("what came back, and a shared bill", () => {
  run(chat(store()), ["i returned the shoes and got 75 back", /^Taken out: \$75 for shoes/], ["undo that", /It is back/], ["i got 20 back for the shoes", /Changed to \$55 for shoes.*\$75 less the \$20/], ["i returned the shirt and got 25 back", /^No expense for shirt is written down/], ["take 5 off dinner", /\$83\.75 for dinner.*\$5 less than before/],
    ["i paid 60 for pizza and split it with 2 friends", /\$60 for pizza.*Split 3 ways, your share is \$20/], ["just my share", /^Changed to \$20 for pizza/], ["i paid 120 for groceries, split with my roommate", /\$120 for groceries\..*your share is \$60/], ["sarah paid me back 40", /take \$40 off the \$120 for groceries\? That leaves \$80/], ["yes", /^Changed to \$80 for groceries/],
    ["i paid 10 for lunch, not 12", /^Changed to \$10 for lunch/], ["split the dinner with my sister", /your share of the .* dinner/], ["no", "All right, I left it out."]);
});

test("she sees no bank account, moves no money and counts no income", () => {
  run(chat(store()), ["how much money do i have left", /can't see your bank account/], ["put 100 in savings", /can't move money/], ["i spent 5 dollars on tea", /\$5 for tea/], ["got paid 1200 today", /only count what goes out/], ["no", /left it out/], ["we spent nothing today", /^I have \$22 written down today/]);
  // With a budget that question is about the budget.
  const talk = chat(store()); talk.say("set a budget of 2000 a month"); assert.match(talk.say("how much money do i have left"), /left this month/);
});

test("questions about the spending, and what follows them", () => {
  run(chat(store()), ["how much did i spend in december", /^\$1,672\.54 in December/], ["compare that to november", /\$1,672\.54 in December, and \$95 in November\. That is \$1,577\.54 more/], ["what did i spend it on", /Home and bills: \$950/], ["any big purchases last month", /\$950 for rent/], ["how much on gas", /\$189\.85 on gas/], ["what did i buy on monday", /^\$43\.60 on Monday/],
    ["did i log my lunch", /^Yes, today: \$12 for lunch/], ["do i spend too much on food", /this month, and .* in December/], ["what did i spend the least on", /^Fun and gifts/], ["my 5 dollar coffee every day, what does that cost me a year", ">> how much is 5 dollars a day for a year"]);
});

test("a budget is changed by what her last answer named", () => {
  run(chat(store()), ["set a budget of 400 a month for groceries", /groceries is \$400/], ["how am i doing", /left for groceries/], ["raise it to 450", /\$450 a month, instead of \$400/], ["bump it up by 50", /\$500 a month/], ["whats left of it", /left for groceries this month/], ["am i over", /^No, you are within it/]);
});

test("weight: the scale, the goal, and what two pounds less means", () => {
  run(chat(), ["my weight is 172", /172 pounds/]); run(chat(), ["my weight this morning is 78.5 kg", /78\.5 kilograms/]);
  const talk = run(chat(), ["i weigh 182 today", /182 pounds/], ["down 2 pounds", /you were at 184 pounds before/], ["was 184 last monday", /184 pounds, yesterday/], ["whats my goal", /don't know your goal weight/], ["i want to get to 170", /12 pounds down to 170/], ["how far am i from my goal", /12 pounds down to 170/], ["i weighed myself this morning, 181.4", /181\.4 pounds/]);
  assert.equal(talk.rows("weight").length, 3);
  run(chat(put([{ kind: "weight", value: 184, unit: "lb", at: day(2) }])), ["im 181 today", /181 pounds\. That is 3 pounds less/]);
  run(chat(put([{ kind: "weight", value: 184, unit: "lb", at: day(2) }])), ["i lost 2 pounds", /makes 182 pounds\. Shall I write that down/], ["yes", /Written down: 182 pounds/]);
  // An age is no weight, and somebody else's weight is not hers to keep.
  run(chat(put([{ kind: "weight", value: 184, unit: "lb", at: day(2) }])), ["im 45 today", "<talk>"], ["my friend weighs 200 pounds", "<talk>"]);
});

test("a night is slept once, and a nap comes on top", () => {
  const talk = run(chat(store()), ["slept like crap, maybe 5 hours", /^Changed to 5 hours\. That night said 7 hours and 30 minutes before/], ["slept 5 hours", /written down for that night already/], ["took a 20 minute nap", /20 minutes of sleep/], ["what about the night before", /6 hours of sleep, yesterday/], ["whats the longest i slept", ">> what was my best night of sleep"]);
  assert.equal(talk.book.of("sleep", day(5, 0)).reduce((sum, row) => sum + row.value, 0).toFixed(2), "5.33");
});

test("a run is a distance and a time, and counts once", () => {
  run(chat(store()), ["i ran 4 miles in 36 minutes", /4 miles in 36 minutes, run\. That is 9:00 a mile/], ["what was my pace", /^9:00 a mile/], ["how many miles did i run this month", /^9 miles of running this month, 3 times/], ["how many times did i run this month", /^3 times/], ["ran 3 miles in 27:30", /27 minutes and 30 seconds, run\. That is 9:10 a mile/], ["ran a 5k in 26 minutes", /5 kilometers in 26 minutes/],
    ["did 20 pushups and 30 situps", /20 push-ups and 30 sit-ups/], ["walked the dog for 20 minutes", /20 minutes, walk/], ["biked 5 miles to work", /5 miles, bike ride/], ["went to the gym again", /How long was it/], ["an hour", /1 hour, workout/], ["i slept 8 hours and ran 2 miles", /8 hours.* \| .*2 miles, run/]);
});

test("what was never kept before is offered, and not in the middle of a talk", () => {
  run(chat(), ["i slept 6 hours last night", /^Shall I write down 6 hours of sleep\?/], ["yes", /^Written down: 6 hours of sleep/], ["slept 7 hours on sunday", /^Written down/]);
  run(chat(), ["i ran 3 miles in 28 minutes", /^That is 9:20 a mile\. Shall I write down 3 miles of running in 28 minutes\?/], ["what was my pace", /^9:20 a mile/], ["log it", /^Written down: 3 miles in 28 minutes/]);
  const talk = run(chat(), ["i feel so low", "<talk>"], ["i slept 4 hours", "<talk>"], ["i walked 8000 steps", "<talk>"]); assert.equal(talk.book.size, 0);
});

test("blood pressure: a second reading, and what is high is still said", () => {
  run(chat(store()), ["my bp was 126 over 81 this morning", /^Written down: 126 over 81/], ["took it again, 122/79", /^Written down: 122 over 79/], ["is that good", /^Your last one, today: 122 over 79/], ["my blood pressure is 165 over 101", /^Written down: 165 over 101\. \n\n165 over 101 is high/]);
  // Who keeps none gets the answer there always was, also to the second one.
  const talk = chat(); assert.equal(talk.say("my blood pressure was 128 over 82"), "<talk>"); assert.equal(talk.say("took it again, 124/80"), ">> my blood pressure is 124 over 80");
});

test("water: one more, so many so far, and a slip", () => {
  const talk = run(chat(), ["i drank 2 glasses of water", /2 glasses/], ["2 more glasses", /makes 4 glasses/], ["ive had 6 glasses so far today", /makes 6 glasses/], ["only 5", /makes 5 glasses today/], ["had a bottle of water too", /1 bottle of water/]); assert.equal(talk.book.of("water").length, 4);
  run(chat(), ["can you track my water", /^Water is open/], ["2 glasses", /2 glasses of water/]);
});

test("the journal: added to, read, changed, asked", () => {
  run(chat(), ["write in my journal that i got the job", /in your journal/], ["add that we celebrated with pizza", /“I got the job\. We celebrated with pizza”/], ["what did i write about the job", /celebrated/], ["change the last entry to say i got the promotion", /“I got the promotion”/], ["how many days in a row have i journaled", /^1 day in your journal/], ["delete the last entry", /^Taken out/], ["undo", /It is back/],
    ["i feel grateful for my family today, write that down", /in your journal/], ["how many journal entries do i have", /^2 entries/], ["delete my journal entry about my family", /^Taken out/], ["what did i write yesterday", /nothing yesterday/]);
});

test("what has no page of its own goes in the journal and is counted there", () => {
  run(chat(), ["had 250 calories for breakfast", /^Shall I put that in your journal\?/], ["yes", /in your journal/], ["600 for lunch", /makes 850 calories today/], ["how many calories so far", /^850 calories today/]);
  run(chat(), ["log that i had a headache", /in your journal/], ["how many headaches this month", /^1 headache this month/], ["when was my last headache", /^Today: “I had a headache”/], ["how many migraines this month", /^Nothing about migraines/]);
  run(chat(), ["i smoked two cigarettes", /^Shall I/], ["yes", /journal/], ["smoked another one", /makes 3 cigarettes today/], ["smoked three cigarettes yesterday", /makes 3 cigarettes yesterday/]);
  run(chat(), ["my mood today is a 7 out of 10", /^Shall I/], ["sure", /journal/], ["my mood is a 5", /journal/], ["how has my mood been", /^6 out of 10 on average, over 2 entries/]);
  run(chat(put([{ kind: "journal", text: "My period started", at: new Date(2026, 10, 10, 9).getTime() }, { kind: "journal", text: "My period started", at: new Date(2026, 11, 8, 9).getTime() }])), ["when is my next period", /28 days ago\. Yours came 28 days apart, so by the calendar the next may start around January 5/]);
});

test("who owes what, from the journal", () => {
  run(chat(), ["i lent mike 50 bucks", /no expense.*lent Mike \$50\?/], ["yes", /journal/], ["who owes me money", /Mike owes you \$50/], ["mike paid me back 20", /Mike still owes you \$30/], ["what does mike owe me", /^Mike owes you \$30/], ["mike paid me back", /Mike owes you nothing more/], ["who owes me money", "<talk>"]);
});

test("right after a page was opened, a number belongs to it", () => {
  run(chat(), ["log my weight", /^Weight is open/], ["185", /^Written down: 185 pounds/]); run(chat(), ["log my blood pressure", /is open/], ["120 over 80", /^Written down: 120 over 80/]); run(chat(), ["log an expense", /^What was it\?/], ["12 dollars for lunch", /^Written down: \$12 for lunch/]);
  run(chat(), ["write in my diary", /is open/], ["today i planted tomatoes", /^Shall I write that in your journal\?/], ["yes", /in your journal/]);
});

test("talk stays talk, and what belongs to other tools goes on to them", () => {
  for (const data of [{}, store()]) for (const said of ["i paid attention in class", "i spent 2 hours on homework", "tickets for 4 and dinner for 2", "i had two beers am i ok to drive", "took a xanax and had 2 glasses of wine am i ok", "i got a text saying i have an unpaid toll 6.99", "make a bar chart of rent 900, food 450", "Anna 12, Ben 5", "remind me to call mom at 3 and dad at 4", "x = 6, y = 4", "milk 2, eggs 12", "my son ran 2 miles", "the baby slept 4 hours",
    "my husband spent 300 on fishing gear", "i walked out on my wife", "make a receipt for 50 dollars from tom for a used bike", "how much does a gallon of milk cost", "how much water is in a watermelon", "compare iphone to android", "change my read 10 pages habit to 20 pages", "", "12 people at 18 dollars a head"]) assert.equal(trackReal(said, { book: chat(data).book, now: NOW }), null, said);
  // After an answer about money too.
  for (const said of ["Anna 12, Ben 5", "one on one in spanish", "10000 at 4% for 5 years compounded monthly", "dinner's at 6, remind me at 5", "and one for the garlic bread"]) assert.equal(trackReal(said, { book: chat(store()).book, lately: { kind: "money", id: "t48" }, asks: ["i spent 12 on lunch"], source: "track", now: NOW }), null, said);
});

test("the same lines typed on the page itself", () => {
  const typed = (kind, said, data = {}) => (trackTyped(kind, said, chat(data).book, NOW) ?? readQuick(kind, said, NOW))?.map(row => [row.value, ...(row.low ? [row.low] : []), row.text]);
  for (const [kind, said, want] of [["money", "i got gas, 38 bucks", [[38, "gas"]]], ["money", "lunch 14.50 plus 3 tip", [[17.5, "lunch"]]], ["money", "spent 12 on lunch, 40 on gas, and 6 on coffee", [[12, "lunch"], [40, "gas"], [6, "coffee"]]], ["money", "3 shirts at 15 each", [[45, "3 shirts"]]], ["money", "$20 cash farmers market", [[20, "farmers market"]]], ["money", "2 coffees 9.50", [[9.5, "2 coffees"]]], ["money", "12 lunch", [[12, "lunch"]]],
    ["sleep", "maybe 5 hours", [[5, ""]]], ["sleep", "11 to 6:30", [[7.5, ""]]], ["sleep", "30 min nap", [[.5, ""]]], ["sleep", "7", [[7, ""]]], ["exercise", "ran 3 miles in 28 minutes", [[3, "run"], [28, "run"]]], ["exercise", "20 pushups and 30 situps", [[20, "push-ups"], [30, "sit-ups"]]], ["pressure", "122/79 after resting", [[122, 79, ""]]], ["sugar", "145 after lunch", [[145, ""]]]]) assert.deepEqual(typed(kind, said), want, said);
  assert.deepEqual(typed("exercise", "3 miles in 28 min", store()), [[3, "run"], [28, "run"]]);
});
