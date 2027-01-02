// STUDIO-REAL-1: slides, documents and sheets, spoken about as people really do.
import test from "node:test";
import assert from "node:assert/strict";
import { handout, studioReal, studioStart, workNote, workPaper } from "../ui/studio-real.mjs";
import { sheetNext } from "../ui/studio-talk.mjs";
import { herself } from "../ui/studio-source.mjs";
import { fitsLayout } from "../ui/studio-layout.mjs";
import { DOCUMENT, SHEET, SLIDES } from "./studio-fixture.mjs";

const here = { at: 0, open: true, near: true, undoable: true, redoable: true, paints: true, now: Date.parse("2027-01-05T18:00:00Z"), region: "en-US" };
const ask = (work, more = {}) => words => studioReal(words, work, { ...here, ...more });
const heads = wish => wish.set.pieces.map(piece => piece.heading);
/** The sheet after a sentence, whichever reader took it. */
const rowsAfter = (words, sheet = SHEET.pieces[0].sheet) => { const wish = studioReal(words, { ...SHEET, pieces: [{ ...SHEET.pieces[0], sheet }] }, here), next = wish?.set?.sheet ?? sheetNext(typeof wish === "string" ? wish : words, { title: "", sheet })?.sheet; return next; };

test("slides: what is known is answered, and what moves is moved, without a model", () => {
  const say = ask(SLIDES);
  for (const [words, want] of [["what should I say on slide 2", /^Start with the idea that a black hole is a place/], ["how long will it take", /^The words to say on its 6 slides take/], ["how many words is that", /171 words on the slides/], ["what do I say at the beginning", /^Say the title, “The Birth of Black Holes”/],
    ["change the title", /^It is called “The Birth of Black Holes” now\. What should it be\?/], ["give slide 2 a better title", /^Slide 2 is called “What a black hole is”\. What should it be\?/], ["delete slide 40", /^There is no such slide\. It has 6 slides/], ["make the headings shorter", /click a heading and type/]]) assert.match(say(words)?.answer ?? "", want, words);
  assert.deepEqual(heads(say("slide 2 and 4 should be switched")).slice(0, 3), ["Two families", "How a star becomes one", "What a black hole is"]);
  assert.equal(heads(say("could you put the third slide at the end")).at(-1), "How a star becomes one");
  assert.equal(heads(studioReal("put it second", SLIDES, { ...here, at: 4 }))[0], "The thought to keep");
  for (const words of ["take slide 5 out please", "delete slide 5"]) assert.ok(!heads(say(words)).includes("Ways we notice them"), words);
  for (const words of ["rename slide 2 to What they are", "call slide 2 What they are", "change the heading of slide 2 to What they are"]) assert.equal(heads(say(words))[0], "What they are", words);
  const swapped = say("change tens of suns to ten suns"); assert.match(swapped.answer, /once\.$/); assert.match(JSON.stringify(swapped.set.pieces), /Ten Suns at most|ten suns at most/i);
  assert.equal(SLIDES.pieces[0].heading, "What a black hole is", "the work she was handed is never touched");
});

test("slides: what needs writing goes to one slide with one plain order", () => {
  const say = ask(SLIDES);
  for (const [words, at, want] of [["slide 3 is too long", 1, /shorter/], ["can you shorten slide 3 a bit", 1, /shorter/], ["number 3 is boring", 1, /livelier/], ["slide 3 is wrong, supermassive ones are at the center", 1, /supermassive ones are at the center/], ["turn slide 4 into steps", 2, /new layout/]]) { const wish = say(words); assert.match(wish?.change ?? "", want, words); assert.equal(wish.at, at, words); }
  assert.deepEqual(say("add another slide after slide 2 about gravity"), { do: "extend", about: "gravity", heading: "Gravity", place: 1, plain: true });
  assert.equal(say("add a slide comparing black holes and neutron stars").layout, "compare");
  for (const [words, done] of [["start the presentation", "present"], ["print it", "print"], ["undo", "undo"], ["make a copy", "twin"], ["make it a pdf", "pdf"], ["next slide", "step"]]) assert.equal(say(words)?.do, done, words);
});

test("a slide whose new layout has no words yet is drawn without them", () => {
  const list = SLIDES.pieces[0]; assert.ok(fitsLayout(list)); assert.ok(!fitsLayout({ ...list, layout: "table" })); assert.ok(!fitsLayout({ ...list, layout: "compare" }));
});

test("documents: parts, lines and files", () => {
  const say = ask(DOCUMENT);
  const one = say("combine the two sections"); assert.equal(one.set.pieces.length, 1); assert.ok(one.set.pieces[0].blocks.some(block => block.type === "h" && block.text === "What to check first"), "the second heading stands in the first section");
  assert.match(say("take out the last sentence").answer, /^I took out “/);
  assert.equal(say("add my phone number 555-1234 at the bottom").set.pieces.at(-1).blocks.at(-1).text, "Phone number 555-1234");
  assert.match(say("make it fit on one page").change, /about 210 words/); assert.match(say("write it for my boss").change, /these readers: my boss/);
  assert.equal(say("add more about battery range").at, 1, "where battery range stands"); assert.equal(say("add more about insurance").do, "extend");
  assert.equal(say("save it to my desktop").do, "save"); assert.match(say("can you send it to my phone").answer, /send a file to my phone/); assert.match(say("put a picture in it").answer, /Writer/); assert.match(studioReal("put a picture in it", DOCUMENT, { ...here, phone: true }).answer, /Word/);
  assert.match(say("delete it").answer, /Press Delete/, "nothing is thrown away by a sentence");
  assert.match(studioReal("what did you change", DOCUMENT, { ...here, undoable: false }).answer, /^Nothing since it was made/);
  assert.match(workPaper(DOCUMENT), /^# Electric Bikes for City Commuters/); assert.match(workNote("is there anything missing", DOCUMENT), /Why people switch/);
  assert.equal(handout(SLIDES).length, SLIDES.pieces.length);
});

test("sheets: figures come from the cells", () => {
  const say = ask(SHEET);
  for (const [words, want] of [["which costs the most", /^Boards, with 500 of 527\.$/], ["which is the cheapest", /^Screws, box, with 9 each\.$/], ["split it between 3 people", /^527 for 3 people is 175\.67 each\.$/], ["is that under 600", /^Yes, it fits: the total is 527, so 73 is left/], ["what if boards were 12 each", /^Then the total is 507 instead of 527\. Nothing is changed\./],
    ["add a total", /^It is there already, at the bottom: 527\.$/], ["why is the total empty", /Still empty: Sealant\./], ["what do we still need to buy", /^Nothing is marked as bought yet/], ["put the date in the title", /“Deck Materials, January 5, 2027”/]]) assert.match(say(words)?.answer ?? "", want, words);
  assert.match(say("add 8 percent tax").answer, /42\.16, which is 8% of 527\. The total is 569\.16\./); assert.match(say("make it 5 percent cheaper").answer, /-26\.35/);
  for (const [words, cell, want] of [["change the quantity of boards to 60", [1, 1], "60"], ["set the price of boards to 11", [1, 2], "11"], ["I only need 2 boxes of screws", [2, 1], "2"], ["add screws for 12 dollars", [2, 2], "12"], ["boards are 14 each and screws are 9", [1, 2], "14"]]) assert.equal(rowsAfter(words)?.rows[cell[0]][cell[1]], want, words);
  const turned = rowsAfter("swap quantity and price"); assert.deepEqual(turned.rows[0].slice(1, 3), ["Unit price", "Quantity"]); assert.match(say("swap quantity and price").answer, /changed places/);
});

test("sheets: what was bought is marked, and what is open is known", () => {
  let sheet = rowsAfter("we bought the boards"); assert.equal(sheet.rows[0].at(-1), "Bought"); assert.equal(sheet.rows[1].at(-1), "Yes");
  sheet = rowsAfter("add 8 percent tax", sheet); const work = { ...SHEET, pieces: [{ ...SHEET.pieces[0], sheet }] }, say = ask(work);
  assert.match(say("what have we bought").answer, /^Bought: Boards\. Together 500\.$/); for (const words of ["what do we still need to buy", "how much is left to buy"]) assert.equal(say(words).answer, "Still open: Screws, box and Sealant. Together 27.", `${words}: a line for the tax is no thing to buy`);
  const store = rowsAfter("add a column for the store", sheet), stores = studioReal("lowes for the rest", { ...work, pieces: [{ ...SHEET.pieces[0], sheet: store }] }, { ...here, column: "Store" });
  assert.match(stores.answer, /^Store: Lowes, for 3 rows\.$/);
});

test("blank sheets to fill in by hand are ready at once", () => {
  for (const words of ["make a sign in sheet", "I need a mileage log", "print me a blank phone list"]) { const made = studioStart(words)?.sheet; assert.ok(made?.rows.length > 10, words); assert.ok(made.rows.slice(1).every(row => row.every(cell => cell === "")), "nobody's name is made up"); }
});

test("told in passing, or about another tool: the Studio stays out of it", () => {
  for (const words of ["I forgot my password", "I forgot to call the plumber", "what about tomorrow", "what about the weather", "my dog is missing", "there's no time left", "add 20 minutes to the recipe", "remind me to buy boards", "set a timer for 5 minutes", "what's the capital of France", "add milk to my shopping list", "help", "I forgot my mom's birthday"]) assert.equal(studioReal(words, SHEET, here), null, words);
  for (const words of ["make a picture of a cat", "change it to 20", "put my photo on a white background", "what do I say when she gets here", "delete the list", "make that for 2 people", "what's the weather"]) assert.equal(studioReal(words, SLIDES, here), null, words);
  assert.equal(studioReal("what about rice", SHEET, { ...here, near: false }), null, "a page that only stands open is not what every question is about"); assert.equal(studioReal("what about rice", SHEET, here), "add rice");
  for (const work of [null, {}, { kind: "picture", pieces: [{}] }, { kind: "slides", pieces: [] }]) assert.equal(studioReal("make it shorter", work, {}), null);
  for (const words of ["", "please", "how are you", "make dinner", "I need a nap"]) assert.equal(studioStart(words), null, words);
});
test("HERSELF-1: what the page says about her, she says about herself in the chat", () => {
  for (const [page, chat] of [["She is not awake. Once she is, press Build it. If she stays asleep, wake her up on the Chat page.", "I am not awake. Once I am, press Build it. If I stay asleep, wake me up on the Chat page."], ["She needs her camera first: Making videos under Downloads.", "I need my camera first: Making videos under Downloads."],
    ["She could not read that list.", "I could not read that list."], ["Her new version could not be read, so the old one is kept.", "My new version could not be read, so the old one is kept."], ["Saved.", "Saved."]]) assert.equal(herself(page), chat);
});
