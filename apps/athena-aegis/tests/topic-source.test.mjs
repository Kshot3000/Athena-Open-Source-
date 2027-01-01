// READ-FIRST-1: she reads about a subject before she writes cards about it.
import assert from "node:assert/strict";
import test from "node:test";
import { bornOut, cardsPrompt, makesSense, wantsFacts } from "../ui/flash-source.mjs";
import { ROOM, createTopicSource, isAbout, readTopic, topicUrl, upTo } from "../ui/topic-source.mjs";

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
  const got = await createTopicSource(host())("volcanoes"); assert.equal(got.title, "Volcano"); assert.equal(asked.at(-1), topicUrl("volcanoes"));
  const here = { invoke: async command => ({ encyclopedia_state: { ready: true }, encyclopedia_search: [{ id: 7, title: "Volcano", snippet: "" }], encyclopedia_article: { id: 7, title: "Volcano", url: "https://en.wikipedia.org/wiki/Volcano", text: long("Lava") } })[command] };
  asked.length = 0; assert.match((await createTopicSource(host(here))("volcanoes")).text, /^Lava/); assert.deepEqual(asked, []);
  assert.equal(await createTopicSource(host({ allowed: () => false }))("volcanoes"), null); assert.deepEqual(asked.filter(one => typeof one === "string"), []);
  assert.equal(await createTopicSource(host({ fetchText: async () => { throw new Error("offline"); } }))("volcanoes"), null);
  assert.equal(await createTopicSource(host({ fetchText: () => new Promise(() => {}), wait: 30 }))("volcanoes"), null);
  asked.length = 0; for (const own of ["my coworkers names", "our family history", "anna@example.com", "customer 1234567"]) assert.equal(await createTopicSource(host())(own), null, own); assert.deepEqual(asked, []);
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
