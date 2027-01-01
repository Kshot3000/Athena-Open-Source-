// READ-FIRST-1: she reads about a subject before she writes cards about it.
import assert from "node:assert/strict";
import test from "node:test";
import { bornOut, cardsPrompt, makesSense, wantsFacts } from "../ui/flash-source.mjs";
import { ROOM, articleUrl, createTopicSource, guessed, isAbout, isFactual, isSubject, readTopic, readWhole, sections, subjectOf, topicUrl, upTo, withoutGuesses } from "../ui/topic-source.mjs";

const long = word => `${word} is a subject with a story. `.repeat(40);
const answer = (...pages) => JSON.stringify({ query: { pages: pages.map(([title, extract = long(title), more = {}], at) => ({ title, extract, index: at + 1, ...more })) } });

test("only the article about the subject itself is taken", () => {
  for (const [topic, title] of [["volcanoes", "Volcano"], ["the French Revolution", "French Revolution"], ["shakespeare", "William Shakespeare"], ["the civil war", "American Civil War"], ["world war 2", "World War II"], ["cell biology", "Cell (biology)"]]) assert.ok(isAbout(topic, title), topic);
  for (const [topic, title] of [["volcanoes", "List of songs about the Moon"], ["bees", "Bee Gees discography and tours"], ["the french revolution", "French cuisine"], ["", "Volcano"]]) assert.ok(!isAbout(topic, title), `${topic} ${title}`);
  assert.equal(readTopic(answer(["Mercury", undefined, { pageprops: { disambiguation: "" } }], ["Mercury (planet)"]), "mercury").title, "Mercury (planet)");
  assert.equal(readTopic(answer(["Volcano", "Too short."]), "volcanoes"), null); for (const broken of ["", "<!DOCTYPE html>", "{}", "null"]) assert.equal(readTopic(broken, "volcanoes"), null);
});

test("a text is cut at the end of a sentence", () => { const cut = upTo(long("It").repeat(9)); assert.ok(cut.length <= ROOM && cut.length > ROOM - 100 && cut.endsWith(".")); assert.equal(upTo("Short."), "Short."); });

test("the Wikipedia on the device comes first, then the internet, and only when she may", async () => {
  const asked = [], host = more => ({ invoke: async (command, args) => { asked.push([command, args]); return command === "encyclopedia_state" ? { ready: false } : null; }, allowed: () => true, fetchText: async url => { asked.push(url); return answer(["Volcano"]); }, wait: 200, ...more });
  const got = await createTopicSource(host()).find("volcanoes"); assert.equal(got.title, "Volcano"); assert.equal(asked.at(-1), topicUrl("volcanoes"));
  const here = { invoke: async command => ({ encyclopedia_state: { ready: true }, encyclopedia_search: [{ id: 7, title: "Volcano", snippet: "" }], encyclopedia_article: { id: 7, title: "Volcano", url: "https://en.wikipedia.org/wiki/Volcano", text: long("Lava") } })[command] };
  asked.length = 0; assert.match((await createTopicSource(host(here)).find("volcanoes")).text, /^Lava/); assert.deepEqual(asked, []);
  assert.equal(await createTopicSource(host({ allowed: () => false })).find("volcanoes"), null); assert.deepEqual(asked.filter(one => typeof one === "string"), []);
  assert.equal(await createTopicSource(host({ fetchText: async () => { throw new Error("offline"); } })).find("volcanoes"), null);
  assert.equal(await createTopicSource(host({ fetchText: () => new Promise(() => {}), wait: 30 })).find("volcanoes"), null);
  asked.length = 0; for (const own of ["my coworkers names", "our family history", "anna@example.com", "customer 1234567"]) assert.equal(await createTopicSource(host()).find(own), null, own); assert.deepEqual(asked, []);
});

test("her model is given the article and what was asked for", () => {
  const prompt = cardsPrompt({ topic: "volcanoes", count: 12, source: { name: "Volcano", text: "Lava is melted rock.", about: "volcanoes" } });
  assert.match(prompt, /about the material below, for someone who wants to learn this: "volcanoes"/); assert.match(prompt, /Use only what the material says\./); assert.match(prompt, /Lava is melted rock\./);
  assert.ok(wantsFacts("the French Revolution")); assert.ok(!wantsFacts("French verbs"));
});

test("a card whose figure the article does not bear out goes, and so does one that makes no sense", () => {
  const text = "World War II began on 1 September 1939, when Germany invaded Poland. In 1944 the Allies landed in Normandy. In August 1945 the United States dropped atomic bombs on Hiroshima and Nagasaki. Between 60 and 75 million people died. The mantle lies 3,000 kilometres deep.";
  for (const card of [["When did World War II begin?", "On 1 September 1939"], ["Where did the atomic bombs fall?", "Hiroshima and Nagasaki in August 1945"], ["How many people died in the war?", "60 to 75 million"], ["How deep is the mantle?", "3000 kilometres"], ["Who invaded Poland?", "Germany"]]) assert.ok(bornOut({ front: card[0], back: card[1] }, text), card.join(" "));
  for (const card of [["Where did the atomic bombs fall?", "Hiroshima and Nagasaki in 1944"], ["When did the war end?", "In 1946"], ["How many people died?", "6 million"]]) assert.ok(!bornOut({ front: card[0], back: card[1] }, text), card.join(" "));
  for (const card of [["When did Rome fall?", "In 476"], ["When did they evolve?", "The Paleoarchean"], ["When do leaves fall?", "In autumn"], ["Where did it happen?", "Paris"], ["Who led it?", "Robespierre"], ["What is a cell?", "The smallest unit of life"], ["der Hund", "the dog"]]) assert.ok(makesSense({ front: card[0], back: card[1] }), card.join(" "));
  for (const card of [["Where did World War II end?", "On 2 September 1945"], ["When does the term usually refer to?", "Oxygenic photosynthesis"], ["When did the Soviet Union invade the Soviet Union?", "In June 1941"]]) assert.ok(!makesSense({ front: card[0], back: card[1] }), card.join(" "));
});

test("WHOLE-1: a text in several parts is planned from the article's contents and written from its passages", async () => {
  const filler = "Rock melts where the plates pull apart and rises slowly through cracks in the crust of the Earth. ".repeat(12);
  const body = `A volcano is a rupture in the crust that lets lava, ash and gases escape. ${filler}\n\n\n== Erupted material ==\n${filler}\n=== Lava flows ===\nRunny lava travels far, and thick lava stops after 300 metres. ${filler}\n== References ==\nSmith 1999.`, answer = JSON.stringify({ query: { pages: [{ title: "Volcano", extract: body }] } });
  assert.equal(readWhole(answer), body);
  const half = readWhole(answer.slice(0, 1500)); assert.ok(half.length > 1300 && body.startsWith(half), "an answer that was cut off is read up to there");
  assert.equal(readWhole(answer.slice(0, answer.indexOf("\\n") + 1)).endsWith("\\"), false); assert.equal(readWhole("no json"), "");
  assert.deepEqual(sections(body).map(part => part.heading), ["", "Erupted material", "Lava flows"]);
  const asked = [], about = createTopicSource({ invoke: async () => null, allowed: () => true, fetchText: async url => { asked.push(url); return url.includes("generator") ? JSON.stringify({ query: { pages: [{ title: "Volcano", index: 1, extract: body.slice(0, 900) }] } }) : answer; } });
  const read = await about.whole("volcanoes"); assert.equal(read.title, "Volcano"); assert.match(read.plan, /^A volcano is a rupture[\s\S]*goes on about: Erupted material; Lava flows\.$/);
  const part = read.pick("How far lava flows travel"); assert.match(part, /^A volcano is a rupture/); assert.match(part, /300 metres/); assert.ok(part.length < 4200);
  asked.length = 0; assert.equal((await about.whole("", { title: "Volcano" })).title, "Volcano"); assert.deepEqual(asked, [articleUrl("Volcano")], "after a restart the same article is opened by its name");
  const sums = `A fraction is a part of a whole.\n${"\n  \n    \n      \n        a\n        =\n        b\n      \n    \n    {\\displaystyle a=b}\n  \n\nwhere a is a number. ".repeat(3)}${filler}`, maths = count => createTopicSource({ invoke: async () => null, allowed: () => true, fetchText: async () => JSON.stringify({ query: { pages: [{ title: "Fraction", extract: count ? sums.repeat(count) : sums }] } }) }).whole("", { title: "Fraction" });
  const plain = (await maths(0)).pick("fraction"); assert.doesNotMatch(plain, /displaystyle|\n\s+a\n/); assert.match(plain, /where a is a number/); assert.equal(await maths(6), null, "an article full of formulas is no help");
});

test("WHOLE-1: what a wish is about, and which wishes are nobody's article", () => {
  for (const [said, about] of [["make 4 slides about volcanoes for my class", "volcanoes"], ["make a presentation on the French Revolution", "the French Revolution"], ["write a 2 page report on climate change for school", "climate change"], ["write a short guide to house plants", "house plants"], ["make a volcano powerpoint for school", "volcano"], ["make a presentation about dogs for 3rd graders", "dogs"], ["write a guide to growing tomatoes for beginners", "growing tomatoes"], ["write a report about the roman empire for my history class", "the roman empire"]]) { assert.equal(subjectOf(said), about); assert.equal(isFactual(said), true, said); }
  for (const said of ["make a weekly report", "write a business plan for a bakery", "make a presentation about our new product", "write a book report", "a slideshow of my vacation", "write a thank you speech", "write a party invitation", "make a sales deck", "write a story about a dragon", "an apology to Sam", "letter to the landlord", "my garden", "meeting agenda"]) assert.equal(isFactual(said), false, said);
  for (const said of ["tides", "the cold war", "how black holes form"]) assert.equal(isFactual(said), true, said);
  for (const [brief, yes] of [["volcanoes", true], ["how volcanoes erupt", true], ["the cold war", true], ["how to tie a tie", false], ["fractions", false], ["to cook rice", false], ["my family", false]]) assert.equal(isSubject(brief), yes, brief);
});

test("WHOLE-1: a year or a size the article does not give is left out", () => {
  const known = "The storming was on 14 July 1789. About 1,000 people came. The tower was 24.5 metres high.";
  assert.equal(guessed("It happened in 1789, with 1000 people, 24.5 metres up.", known), false); assert.equal(guessed("It happened in 1788.", known), true); assert.equal(guessed("Three reasons, 2 sides", known), false);
  assert.deepEqual(withoutGuesses({ layout: "points", points: ["Stormed in 1789", "Built in 1370"], notes: "It fell in 1789. It had 98 guards." }, known), { layout: "points", points: ["Stormed in 1789"], notes: "It fell in 1789." });
  assert.equal(withoutGuesses({ layout: "points", points: ["Built in 1370"] }, known), null); assert.equal(withoutGuesses({ layout: "idea", line: "It had 98 guards" }, known), null);
  assert.deepEqual(withoutGuesses(["It fell in 1789. It was built in 1370. People cheered.", "In 1370."], known), ["It fell in 1789. People cheered."]);
  assert.deepEqual(withoutGuesses({ blocks: [{ type: "p", text: "Built in 1370." }, { type: "table", rows: [["Year", "What"], ["1789", "Stormed"], ["1370", "Built"]] }] }, known).blocks, [{ type: "table", rows: [["Year", "What"], ["1789", "Stormed"]] }]);
  assert.equal(withoutGuesses({ layout: "compare", left: { name: "a", points: ["98 guards"] }, right: { name: "b", points: ["x"] } }, known), null);
});
