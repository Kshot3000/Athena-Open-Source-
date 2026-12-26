// EXACT-ANSWERS-1: letters, words, lists, hours, pace and units the app works
// out itself. All of these went to her model before, which guesses at them.
import test from "node:test";
import assert from "node:assert/strict";
import { parseTextWork } from "../ui/text-work.mjs";
import { timeWork } from "../ui/time-work.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const text = (said, here) => parseTextWork(said, here)?.answer ?? null;
const quick = said => parseQuickRequest(said, new Date(2026, 11, 26, 14), "")?.answer ?? null;
const all = (work, cases) => { for (const [said, words] of cases) assert.ok(work(said)?.includes(words), `${said} -> ${work(said)}`); };
const none = (work, cases) => { for (const said of cases) assert.equal(work(said), null, said); };

test("letters are counted one by one, as they were typed", () => {
  assert.equal(text("how many r's in strawberry?"), '**3**: s t **R** a w b e **R** **R** y. They are the 3rd, 8th and 9th letters of "strawberry".');
  all(text, [["How many rs are in strawberry", "**3**"], ["how many e's are in the sentence \"see the bee\"?", "**5** in"], ["how many z's in banana", "None"], ["how many letters in mississippi", "**11 letters**"], ["how many vowels are in the word rhythm", "**0 vowels**"], ["how many letters are in the alphabet", "26"], ["how many letters in recieve", "r e c i e v e"]]);
  none(text, ["how many ms in a second", "how many gs in kg", "how many letters are there in spanish", "how many c's do i need", "how many letters are in my name", "how many people are in france", "how many days in march", "how many a's in the word"]);
});

test("words, sentences and signs of a text are counted", () => {
  assert.equal(text("how many words are in this: the cat sat on the mat"), "**6 words**. That is 22 characters with spaces, 17 without.");
  all(text, [["count the words in this text:\nhello there my friend. I'm well-known.\n\nBye", "**7 words**"], ["how many sentences in this: Hi. I am Dr. Smith. Bye!", "**3 sentences**"], ["how many characters is this: hello world", "**11 characters** with spaces, 10 without"], [`word count: ${"word ".repeat(300)}`, "**300 words**. That is 1,499 characters with spaces, 1,200 without, and about 2 minutes read aloud"]]);
  // Only a text that is there can be counted.
  none(text, ["how many words are in the bible", "how many characters are in friends", "how many sentences in a paragraph", "how many words can you say", "count to 10"]);
});

test("\"how many words is that\" is about her last answer, or the document when it is named", () => {
  const last = () => "## Plan\n\n- **One** two\n- [three](https://a.b/c)\n\n| a | b |\n|---|---|\n| c | d |", paper = { text: "one two three", whole: true };
  all(said => text(said, { last, document: () => null }), [["how many words is that", "My last answer has **8 words**"], ["word count?", "**8 words**"]]);
  assert.match(text("how many words are in this document", { last, document: () => paper }), /^The document has \*\*3 words\*\*/);
  assert.match(text("how many words are in the pdf", { document: () => ({ ...paper, whole: false }) }), /^The part of the document I could read/);
  assert.equal(text("how many words is that", { last, document: () => paper }), null, "it could mean either");
  assert.equal(text("how many words is that"), null); assert.equal(text("how many words are in this document"), null);
});

test("words turned around, and capitals", () => {
  all(text, [["spell banana backwards", "ananab"], ["reverse the word stressed", "desserts"], ["is racecar a palindrome", "Yes."], ["is \"A man, a plan, a canal: Panama\" a palindrome?", "Yes."], ["is hello a palindrome", "olleh"], ["say the alphabet backwards", "Z Y X"]]);
  assert.equal(text("make this uppercase: hello world"), "HELLO WORLD");
  assert.equal(text("convert to title case: the lord of the rings"), "The Lord of the Rings");
  assert.equal(text("capitalize every word: the old man"), "The Old Man");
  assert.equal(text("change this to sentence case: THIS IS IT. I THINK SO"), "This is it. I think so");
  assert.equal(text("lowercase: HI *You*"), "```text\nhi *you*\n```", "stars stay stars");
  none(text, ["put it in reverse", "make this better: hello world", "reverse this decision", "is it a palindrome"]);
});

test("lists are put in order", () => {
  assert.equal(text("put these in alphabetical order: pear, apple, fig"), "- apple\n- fig\n- pear");
  assert.equal(text("Can you alphabetize milk, eggs, bread and Apples please?"), "- Apples\n- bread\n- eggs\n- milk");
  assert.equal(text("sort by last name:\n1. Anna Smith\n2. Bob Adams\n3. Cy Young"), "- Bob Adams\n- Anna Smith\n- Cy Young");
  assert.equal(text("sort from z to a: b, c, a"), "- c\n- b\n- a");
  for (const [said, out] of [["sort this list: 5, 2, 19, 1", "1, 2, 5, 19"], ["rank these numbers highest to lowest 88 92 75", "92, 88, 75"], ["put these numbers in order: 1,200, 35, 900", "35, 900, 1,200"], ["put -3, 5, 0, -7.5 in ascending order", "-7.5, -3, 0, 5"], ["order these fractions from least to greatest: 1/2, 3/8, 2/3, 1 1/4", "3/8, 1/2, 2/3, 1 1/4"], ["sort these prices low to high: $5, $3.50, $12", "$3.50, $5, $12"]]) assert.equal(text(said), out, said);
  assert.equal(text("rank from highest to lowest: Anna 88, Ben 92, Cy 75"), "- Ben 92\n- Anna 88\n- Cy 75");
  assert.equal(text("remove duplicates from this list: a, b, A, c"), "- a\n- b\n- c\n\n1 repeat taken out, 3 items left.");
  // An order only a person knows, things on the PC, and lists that must first be thought up.
  none(text, ["put these in order: breakfast, lunch, dinner", "order pizza, coke and fries", "put milk, eggs and bread on my list", "sort my emails", "sort my shopping list alphabetically", "sort these into groups: cat, rose, dog", "list the planets from smallest to largest", "list countries in alphabetical order", "list the top 5 songs, movies and books alphabetically", "arrange 5 cm, 2 m, 3 mm from smallest to largest", "sort these by date: 1/2/2024, 3/4/2023", "sort the dishes, laundry and trash", "remove duplicates in my photos, downloads and music"]);
});

test("lengths of time are put together", () => {
  all(timeWork, [["add 2 hours 45 minutes and 1 hour 30 minutes", "**4 hours 15 minutes**. That is 4.25 hours, or 255 minutes."], ["1h 20m + 45m", "**2 hours 5 minutes**. That is about 2.08 hours"], ["what is 3 hours minus 50 minutes", "**2 hours 10 minutes**"], ["subtract 20 minutes from 2 hours", "**1 hour 40 minutes**"], ["45 minutes times 3", "**2 hours 15 minutes**"], ["an hour and a half plus 45 minutes", "**2 hours 15 minutes**"], ["add up 25 minutes, 40 minutes and 1 hour 10 minutes", "**2 hours 15 minutes**"], ["90 minutes in hours and minutes", "**1 hour 30 minutes**"], ["how many hours and minutes is 500 minutes", "**8 hours 20 minutes**"]]);
  none(timeWork, ["add 15 minutes", "add 10 minutes to my timer", "20 minutes and 30 minutes", "remind me in 2 hours and 30 minutes", "how much is 3 hours at $20 an hour"]);
});

test("hours worked, with the lunch and the pay", () => {
  all(timeWork, [["I worked 8:30 to 5 with a 30 minute lunch, how many hours", "**8 hours**. 8 hours 30 minutes less 30 minutes."], ["total hours: mon 9-5, tue 10-6, wed 8:30-4", "**23 hours 30 minutes**, or 23.5 hours.\n\n- Mon, 9 to 5: 8 hours\n- Tue, 10 to 6: 8 hours\n- Wed, 8:30 to 4: 7 hours 30 minutes"], ["time between 8:45 and 17:15", "**8 hours 30 minutes**"], ["how many hours is 10pm to 6am", "**8 hours**"], ["how many hours from 22:00 to 6:30", "**8 hours 30 minutes**"], ["I work monday to friday 9-5 with an hour lunch, how many hours a week", "**35 hours**"], ["I worked 7:15am to 3:45pm at $18 an hour with a 30 min lunch, how much", "**$144.00** before tax"], ["how many hours of sleep is 11pm to 6:30am", "**7 hours 30 minutes**"]]);
  none(timeWork, ["what is 9 to 5", "working 9 to 5 lyrics", "meeting from 3pm to 4pm", "who won 9-5", "total of 5-3", "how long is 9 to 11pm", "how many hours is 2 to 3 days", "how long is 5-10 minutes", "am I free from 3pm to 5pm", "how long is the flight from 9am to 5pm to Paris"]);
});

test("running: pace, finish time, distance", () => {
  all(timeWork, [["if I run 5k in 25 minutes what's my pace", "**8 minutes 3 seconds a mile**, or 5 minutes a kilometer. That is 7.5 miles an hour, or 12 km an hour."], ["how long to run a marathon at 9 minute miles", "**3 hours 55 minutes 58 seconds**"], ["half marathon in 1:45 pace", "**8 minutes 1 second a mile**"], ["what pace for a sub 4 hour marathon", "**9 minutes 9 seconds a mile**"], ["what's 8 min per mile in min per km", "4 minutes 58 seconds a kilometer"], ["how far can I run in 45 minutes at 9 minute miles", "**5 miles**"], ["how long does it take to run 5 miles at 8:30 pace", "**42 minutes 30 seconds**"], ["what pace is 6 mph", "**10 minutes a mile**"], ["biked 20 miles in 1 hour 10 minutes average speed", "**17.1 miles an hour**"]]);
  none(timeWork, ["I ran 5k in 25 minutes", "how long is a marathon", "what's a good 5k time", "how long until my 5k", "how long does it take to drive 240 miles at 60 mph", "remind me to run 5k in 25 minutes"]);
});

test("more units, and the question turned around", () => {
  all(quick, [["how many square feet in an acre", "43,560 square feet"], ["square feet in an acre", "43,560"], ["1200 sq ft in m2", "111.5 square meters"], ["how many km/h is 60 mph", "96.56"], ["how fast is 100 km/h in mph", "62.14"], ["how many km is 5 miles", "8.047"], ["how many inches is 6 feet", "72 inches"], ["5 gigabytes in megabytes", "5,000 megabytes"], ["32 psi in bar", "2.206 bar"], ["500 calories in kilojoules", "2,092"], ["how many acres is 2 hectares", "4.942"], ["add 2 hours 45 minutes and 1 hour 30 minutes", "**4 hours 15 minutes**"]]);
  none(quick, ["how many bars are in a mile", "how many calories are in a banana", "how many square feet is my house"]);
});

test("a long paste is not a long wait", () => {
  const start = performance.now(); for (const said of [`how many words are in this: ${"lorem ipsum ".repeat(4500)}`, "a ".repeat(29_000), `sort ${"x, ".repeat(15_000)}`, `2 hours ${"and 3 minutes ".repeat(20)}`, `how many hours ${"9-5 ".repeat(60)}`]) { text(said); timeWork(said); }
  assert.ok(performance.now() - start < 3000);
});
