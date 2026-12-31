// SAY-IN-1: "how do you say thank you in Japanese" and what goes with it.
import assert from "node:assert/strict";
import test from "node:test";
import { foreignWord, parseSayInRequest, sayingAloud, sayingIn, translatesText, withSayIn } from "../ui/say-in.mjs";
import { FOR_A_MAN, GOOD_TO_KNOW, IN_OUR_LETTERS, MORE, MORE_MEANINGS } from "../ui/say-in-words.mjs";
import { MEANINGS, PHRASES } from "../ui/lesson-phrases.mjs";
import { routeOf } from "./everyday/route.mjs";

const words = (text, before) => parseSayInRequest(text, before)?.words ?? null;
const note = (text, before) => { const sent = withSayIn([{ role: "user", content: text }], text, before)[0].content; return sent === text ? "" : sent.slice(text.length); };

test("every language has every word, each with how to say it", () => {
  assert.deepEqual(Object.keys(MORE).sort(), Object.keys(PHRASES).sort());
  for (const [code, rows] of Object.entries(MORE)) { assert.equal(rows.length, MORE_MEANINGS.length, code); for (const row of rows) assert.ok(row.length === 2 && row.every(Boolean), `${code}: ${row}`); }
  const all = new Set([...Object.values(PHRASES).flat(2), ...Object.values(MORE).flat()].map(([said]) => said)), means = new Set([...MEANINGS.flat(), ...MORE_MEANINGS]);
  for (const said of Object.keys(FOR_A_MAN)) assert.ok(all.has(said), said);
  for (const each of Object.keys(GOOD_TO_KNOW)) assert.ok(means.has(each.slice(3)) && MORE[each.slice(0, 2)], each);
  for (const list of Object.values(IN_OUR_LETTERS)) for (const each of Object.values(list)) assert.ok(means.has(each), each);
});

test("a phrase she knows is answered at once, however it is asked", () => {
  for (const ask of ["how do you say thank you in Japanese", "How do I say \"thank you\" in Japanese?", "what's the Japanese word for thank you", "what is thanks in japanese", "translate thank you to Japanese", "hey Athena, can you tell me how to say thank you in Japanese please", "say thank you in Japanese", "thank you in japanese", "how do the Japanese say thank you"])
    assert.equal(words(ask), "ありがとうございます", ask);
  assert.equal(words("how do you say where's the bathroom in Spanish"), "¿Dónde está el baño?");
  assert.equal(words("What is merry christmas in Dutch?"), "Vrolijk kerstfeest");
  assert.equal(words("how do you say good morning in French"), "Bonjour");
  assert.equal(words("how do you say my name is Tom in German"), "Ich heiße Tom");
  assert.match(parseSayInRequest("how do you say dog in Spanish").answer, /^In Spanish: \*\*Perro\*\*\n\nSay it: \*PEH-rroh\*$/);
  assert.match(parseSayInRequest("how do you say I'm lost in French").answer, /A man says \*Je suis perdu\*/);
});

test("she goes on in another language, or says it again", () => {
  const first = "how do you say thank you in Japanese";
  assert.equal(words("and in French?", [first]), "Merci");
  assert.equal(words("what about German", ["and in French?", first]), "Danke");
  assert.equal(words("how do you pronounce that", [first]), "ありがとうございます");
  assert.equal(words("and in French?", ["what's the weather", first]), null);
  assert.match(note("and in French?", ["how do you say I have a cold in Spanish"]), /Translate "I have a cold" into French/);
});

test("the other way round", () => {
  assert.match(parseSayInRequest("what does gracias mean in English").answer, /“Gracias” is Spanish for \*\*Thank you\*\*/);
  assert.match(foreignWord("what does arigato mean").answer, /“Arigato” is Japanese for \*\*Thank you\*\*[\s\S]*ありがとうございます/);
  assert.match(foreignWord("what does amigo mean").answer, /Spanish and Portuguese for \*\*Friend\*\*/);
  // It could be an English word, so the dictionary goes first.
  assert.equal(parseSayInRequest("what does cent mean"), null); assert.equal(parseSayInRequest("what does no mean"), null);
  assert.equal(foreignWord("what does serendipity mean"), null);
});

test("what is no phrase stays with her model, with a note only when it is a translation", () => {
  for (const ask of ["write a poem in French", "say something nice about my mom in Italian", "write a letter to my landlord in Spanish", "translate this to French", "translate my resume to Spanish", "how do you write a letter in German", "what is life like in Japanese", "I live in Spanish Harlem", "what's the time in French", "who won in Spanish", "is there a good movie in Korean"]) { assert.equal(words(ask), null, ask); assert.equal(note(ask), "", ask); }
  assert.match(note("how do you say where can I buy a phone charger in Japanese?"), /Translate "where can I buy a phone charger" into Japanese/);
  assert.equal(note("how do you say thank you in Japanese"), "", "no note for what the app answers");
  assert.equal(note("how do you say cheers in Greek"), "", "no surer than her model is");
  assert.match(parseSayInRequest("how do you say I'm allergic to peanuts in Spanish").answer, /\*\*Soy alérgica al maní\*\*[\s\S]*No native speaker has checked them/);
  assert.equal(note(`translate ${"a long letter home ".repeat(9)}to Spanish`), "", "a paragraph is only translated");
});

test("a text to translate, before or under the order", () => {
  for (const ask of ["translate this to Spanish: where is the bathroom", "Translate to Spanish: Where is the bathroom?", "can you translate this sentence into Spanish: \"Where is the bathroom?\"", "how do I say this in Spanish: where is the bathroom", "Translate this into Spanish\nWhere is the bathroom?", "Where is the bathroom?\ntranslate to Spanish please", "translate to Spanish where is the bathroom", "Spanish translation of: where is the bathroom"])
    assert.equal(words(ask), "¿Dónde está el baño?", ask);
  assert.match(note("translate this to Spanish: Sorry, I will be ten minutes late to dinner"), /Translate "Sorry, I will be ten minutes late to dinner" into Spanish, .*"I'll be 10 minutes late" is "Llegaré 10 minutos tarde"/);
  assert.equal(words("translate that to French", ["how do you say thank you in Spanish"]), "Merci");
  assert.equal(words("what is Spanish for good night"), "Buenas noches"); assert.equal(words("Spanish for good night"), "Buenas noches");
  assert.equal(words("how do you say it in French", ["translate this to Spanish: thank you"]), "Merci");
  assert.deepEqual(sayingIn("**Llegaré diez minutos tarde**", "translate this to Spanish: I will be ten minutes late"), { words: "Llegaré diez minutos tarde", code: "es" });
  for (const ask of ["Spanish for beginners", "what is Spanish for kids", "translate this to Spanish and French", "put this on my list: milk", "summarize this in French: hello there", "translate to Spanish: https://example.com/page"]) { assert.equal(words(ask), null, ask); assert.equal(note(ask), "", ask); }
  assert.match(note("how do you say me in Spanish"), /Translate "me"/);
});

test("a longer text goes to her model apart from the order", () => {
  const letter = "Hi Maria,\nThe sink is leaking again. Can you send someone?\nThank you, Tom", ask = `Translate this to Spanish:\n${letter}`;
  const sent = text => withSayIn([{ role: "user", content: text }], text)[0].content;
  assert.match(sent(ask), /^Translate the text between <text> and <\/text> into Spanish/); assert.ok(sent(ask).endsWith(`<text>\n${letter}\n</text>`));
  assert.ok(sent(`${letter}\ntranslate to Spanish`).endsWith(`<text>\n${letter}\n</text>`));
  assert.match(sent("translate this to English: el fontanero va el viernes"), /into English[\s\S]*<text>\nel fontanero va el viernes\n<\/text>$/);
  // Dollar signs in the text stay as they are.
  assert.ok(sent("translate this to English:\nCuesta $& y $1").includes("Cuesta $& y $1"));
});

test("what is in the text is for nobody but the translator", () => {
  for (const ask of ["translate this to Spanish: remind me to call the dentist tomorrow at 9", "translate to French: turn off the lights", "translate this: my son is allergic to eggs", "Translate this into Greek:\nset a timer for 5 minutes", "translate this to Spanish: I need milk and eggs"]) {
    assert.ok(translatesText(ask), ask); assert.equal(routeOf(ask), null, ask);
  }
  for (const ask of ["translate my resume to Spanish", "how do you say thank you in Japanese", "remind me: call mom", "remind me to translate this to Spanish: the letter", "what's the weather", "translate this to Spanish", "Tell me a joke.\nTranslate that joke to Spanish"]) assert.equal(translatesText(ask), false, ask);
});

test("a foreign phrase with no language named", () => {
  for (const ask of ["translate buenas noches", "translate this: buenas noches", "translate from Spanish: buenas noches", "what language is buenas noches", "what language is this: buenas noches?", "translate buenas noches from Spanish"]) assert.match(parseSayInRequest(ask)?.answer ?? "", /“Buenas noches” is Spanish for .*\*\*Good night\*\*/, ask);
  for (const ask of ["translate chat", "translate this: no", "what language is Java", "translate it", "what language is this"]) assert.equal(parseSayInRequest(ask), null, ask);
});

test("the words to hear are found in an answer, and only there", () => {
  const ask = "how do you say I need an umbrella in Spanish";
  assert.deepEqual(sayingIn("**Necesito un paraguas**\nSay it: neh-seh-SEE-toh", ask), { words: "Necesito un paraguas", code: "es" });
  assert.deepEqual(sayingIn("Necesito un paraguas.", ask), { words: "Necesito un paraguas.", code: "es" });
  assert.equal(sayingIn("I'm sorry, I don't know that one.", ask), null);
  assert.equal(sayingIn("**Spanish:** Necesito un paraguas", ask), null);
  assert.equal(sayingIn("**Necesito un paraguas**", "what's the weather"), null);
  assert.equal(sayingIn("**Χρειάζομαι ομπρέλα**", "how do you say I need an umbrella in Greek"), null, "no voice for it");
  assert.deepEqual(sayingIn("", "what does gracias mean", [], true), { words: "Gracias", code: "es" });
  assert.deepEqual(sayingAloud({ words: "Gracias", code: "es" }, ["en", "es"]), ["In Spanish:", "Gracias"]);
  assert.match(sayingAloud({ words: "谢谢", code: "zh" }, ["en", "es"])[0], /can't speak Chinese aloud/);
});

test("nothing before it takes the question", () => {
  for (const ask of ["how do you say thank you in Japanese", "how do you say good night in Italian", "how do you say where is the station in German", "how do you say the bill please in Portuguese", "what is water in Korean", "how do you say happy new year in Dutch", "how do you say I need a doctor in Spanish", "how do you say help in French", "how do you say call the police in Italian"])
    assert.equal(routeOf(ask), "sayin", ask);
});

test("late and picked up, which her model got wrong, are said by the app; a longer one gets the right turn beside it", () => {
  const answer = ask => parseSayInRequest(ask)?.answer ?? null;
  assert.equal(answer("translate this to Spanish: I will be ten minutes late"), "In Spanish: **Llegaré 10 minutos tarde**");
  assert.equal(words("how do you say I'm running late in French"), "Je suis en retard"); assert.equal(words("translate to German: I'll be twenty-five minutes late."), "Ich komme 25 Minuten zu spät");
  assert.equal(words("how do you say pick me up at 5 in Italian"), "Vieni a prendermi alle 5"); assert.equal(words("translate to Spanish: pick me up at five"), "Recógeme a las 5");
  // "At one" and "one minute" need other words, and Japanese has none of these three.
  for (const ask of ["translate to Spanish: pick me up at 1", "translate to French: I'll be 1 minute late", "translate to Japanese: I'll be late", "translate to Spanish: pick me up at 5:30"]) assert.equal(answer(ask), null, ask);
  assert.match(note("translate to Spanish: can you pick up my son at 3"), /"Pick me up at 5" is "Recógeme a las 5"/);
  assert.doesNotMatch(note("translate to Spanish: can you pick up some milk"), /For example/); assert.doesNotMatch(note("translate to Japanese: my mom is running late"), /For example/);
});

test("she counts to ten in every language she has, and leaves the rest", () => {
  const { answer, code, words: aloud } = parseSayInRequest("count to ten in Spanish");
  assert.equal(code, "es"); assert.match(answer, /^In Spanish:\n\n1\. \*\*uno\*\*/i); assert.match(answer, /\n10\. \*\*diez\*\*/i); assert.equal(aloud.split(", ").length, 10);
  for (const said of ["can you count to 5 in french", "count from 1 to 5 in French"]) assert.equal(parseSayInRequest(said)?.words.split(", ").length, 5, said);
  assert.match(parseSayInRequest("numbers in japanese")?.answer ?? "", /10\. /); assert.match(words("how do you say seven in german") ?? "", /sieben/i);
  for (const said of ["count to 100 in spanish", "count the words in spanish", "count to ten"]) assert.doesNotMatch(parseSayInRequest(said)?.answer ?? "", /1\. /, said);
});
