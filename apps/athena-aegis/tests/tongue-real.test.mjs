// TONGUE-REAL-1: translating the way people talk, sentence after sentence.
import assert from "node:assert/strict";
import test from "node:test";
import { parseSayInRequest, sayingAloud, sayingIn, tongueTalk, translatesText, withSayIn, wordsAsked } from "../ui/say-in.mjs";
import { spokenIn, tongue } from "../ui/tongues.mjs";

/** A talk, one sentence after the other: what the last one gets. */
const talk = (...said) => { const before = said.slice(0, -1).reverse(), text = said.at(-1); return { words: parseSayInRequest(text, before)?.words ?? null, answer: parseSayInRequest(text, before)?.answer ?? "", note: withSayIn([{ role: "user", content: text }], text, before)[0].content.slice(text.length), wanted: wordsAsked(text, before), tongue: wordsAsked(text, before) || translatesText(text) ? null : tongueTalk(text, before, { last: before.length ? "Okay." : "" }) }; };

test("one question leads to the next, in the same language", () => {
  const spanish = "how do you say good morning in spanish";
  assert.equal(talk(spanish, "and how do i say thank you").words, "Gracias"); assert.equal(talk(spanish, "what about please").words, "Por favor"); assert.equal(talk(spanish, "and thank you").words, "Gracias"); assert.equal(talk(spanish, "whats goodbye").words, "Adiós");
  assert.equal(talk(spanish, "say it slower", "thanks", "and no thank you").words, "No, gracias", "what is said in between does not end it");
  assert.equal(talk("how do you say one in spanish", "two").words, "Dos"); assert.equal(talk("whats good morning in french", "good night", "and goodbye").words, "Au revoir");
  assert.match(talk("whats the italian word for butterfly", "and bee").note, /Translate "bee" into Italian/); assert.match(talk("whats chicken in spanish", "beef").note, /Translate "beef" into Spanish/); assert.match(talk("how do you say i love pizza in italian", "and i love wine").note, /Translate "i love wine" into Italian/);
  assert.match(talk("how do you say good morning in german", "how do i say sorry for the trouble").note, /Translate "sorry for the trouble" into German/);
});

test("the same words politely, to a friend, shorter", () => {
  const car = "how do you say move your car in spanish";
  assert.match(talk(car, "say it more politely").note, /^\n\n\(Say "move your car" in Spanish again, more politely/); assert.match(talk(car, "how would you say it to a friend").note, /again, to a friend/); assert.match(talk(car, "make it shorter").note, /shorter, but still a whole sentence/); assert.match(talk(car, "whats a more formal way to say it", "and in french").note, /Translate "move your car" into French/);
  assert.equal(talk("translate i will be 10 minutes late to spanish", "make it more formal").words, "Disculpe, llegaré 10 minutos tarde"); assert.equal(talk("how do you say pick me up at six in german", "more politely please").words, "Holen Sie mich bitte um 6 Uhr ab"); assert.equal(talk("how do you say pick me up at 6 in french", "make it more formal").words, "Venez me chercher à 6 heures, s'il vous plaît");
});

test("to somebody who speaks another language", () => {
  const spanish = "my neighbor only speaks spanish", car = talk(spanish, "how do i tell him his car is blocking my driveway");
  assert.match(car.note, /They want to tell him: "his car is blocking my driveway"\. In it, "his" is the one they speak to, so say "you"\. Write it in Spanish/);
  assert.equal(talk(spanish, "how do i tell her i love her").words, "Te quiero"); assert.match(talk(spanish, "how do i tell my neighbor the party is at 8").note, /the party is at 8/);
  assert.match(talk(spanish).tongue.reply, /open the translator for Spanish/); assert.deepEqual(talk(spanish, "can you talk to him for me").tongue, { pair: ["Spanish"] }); assert.deepEqual(talk("someone here only speaks polish can you help").tongue, { pair: ["Polish"] });
  assert.match(talk("im with a patient who only speaks arabic").tongue.reply, /does not hear Arabic yet/);
  // Another person, and another subject.
  for (const ask of ["how do i tell my boss im quitting", "how do i say no to my boss", "how do i say sorry to my sister", "how do i ask my boss for a raise", "tell her to have fun"]) for (const first of [spanish, "how do you say thank you in spanish", "im going to mexico next week"]) { const got = talk(first, ask); assert.equal(got.wanted, null, `${first}: ${ask}`); assert.equal(got.note, ""); }
});

test("on a trip", () => {
  const mexico = "im going to mexico next week";
  assert.equal(talk(mexico, "how do i order a beer").words, "Una cerveza, por favor"); assert.equal(talk(mexico, "how do i ask for the check").words, "La cuenta, por favor"); assert.match(talk(mexico, "im allergic to nuts how do i say that").answer, /frutos secos/); assert.equal(talk("were going to japan in the spring", "how do i ask where the train station is").words, "駅はどこですか？");
  assert.equal(talk("im in paris how do i ask for the bill").words, "L'addition, s'il vous plaît"); assert.match(talk("im in paris", "how do i ask for the nearest hospital").note, /Translate "where is the nearest hospital" into French/); assert.equal(talk("im trying to order at a mexican restaurant", "how do i say no politely").words, "No, gracias");
  assert.equal(talk("how do they say cheers in germany").words, "Prost"); assert.equal(talk("how do germans say good luck").words, "Viel Glück"); assert.equal(talk("how would a french person say im hungry").words, "J'ai faim");
  for (const ask of ["whats the weather there", "what should i pack", "how do i order food without talking", "how do i ask for a day off"]) assert.equal(talk(mexico, ask).wanted, null, ask);
  assert.equal(spokenIn("brazil"), "portuguese"); assert.equal(tongue("mexican").code, "es"); assert.equal(spokenIn("turkey"), "", "a bird as well");
});

test("phrases to learn, and five more", () => {
  const five = talk("were flying to italy in june, can you teach me 5 phrases"); assert.equal(five.answer.match(/^- /gm).length, 5); assert.match(five.answer, /^In Italian:\n\n- Hello: \*\*Ciao\*\*, say \*chow\*/);
  const more = talk("were flying to italy in june, can you teach me 5 phrases", "give me 5 more"); assert.equal(more.answer.match(/^- /gm).length, 5); assert.ok(!more.answer.includes("Ciao"), "others than before");
  for (const ask of ["useful spanish phrases for travel", "teach me some basic japanese phrases", "what are some good phrases to know in mexico", "can you teach me some words in korean"]) assert.equal(talk(ask).answer.match(/^- /gm)?.length, 8, ask);
  for (const ask of ["give me 5 words that rhyme", "teach me some phrases", "what are good words for a toast", "useful phrases for a job interview"]) assert.equal(talk(ask).answer, "", ask);
  assert.match(talk("say something in spanish").answer, /That is Spanish for “Nice to meet you”/);
});

test("several languages at once", () => {
  assert.match(talk("translate good night into french and german").answer, /^- French: \*\*Bonne nuit\*\*.*\n- German: \*\*Gute Nacht\*\*/); assert.equal(talk("good night in 5 languages").answer.split("\n").length, 5); assert.equal(talk("how do you say goodnight in italian and how do you say it in french").answer.split("\n").length, 2);
  assert.match(talk("translate see you at the airport into german and dutch").note, /into German and Dutch.*One line for each language/); assert.equal(talk("translate this to Spanish and French").answer, "");
  // No one voice for three languages.
  assert.deepEqual(sayingIn(talk("thank you in spanish, french and italian").answer, "thank you in spanish, french and italian", [], true), { words: "", code: "" }); assert.deepEqual(sayingAloud({ words: "", code: "" }, ["es"]), ["It is on your screen, each with how to say it."]);
});

test("spelling, and what a word means", () => {
  assert.match(talk("how do you spell gracias").answer, /spelled G-R-A-C-I-A-S/); assert.match(talk("how do you say cheers in french", "how do you spell that").answer, /S-A-N-T-É/); assert.match(talk("whats hello in japanese", "write it in japanese letters").answer, /it is written: \*\*こんにちは\*\*/);
  for (const ask of ["how do you spell amigo", "how do you spell necessary", "how do you spell chat", "write it again"]) assert.equal(talk(ask).answer, "", ask);
  assert.match(talk("what language is obrigado").answer, /“Obrigado” is Portuguese for \*\*Thank you\*\*\.\n\nThat is what a man says\. A woman says \*Obrigada\*/); assert.match(talk("translate cuanto cuesta").answer, /for \*\*How much is it\?\*\*\n/, "no full stop behind a question mark");
  assert.equal(talk("how do you say the number 7 in french").words, "Sept"); assert.equal(talk("english to spanish: where is the train station").words, "¿Dónde está la estación?"); assert.match(talk("translate the following to french I would like a table for two").note, /Translate "I would like a table for two" into French/);
});

test("what she speaks, a page to translate, a list", () => {
  assert.match(talk("do you speak arabic").tongue.reply, /^A little\..*can't say Arabic out loud yet/); assert.match(talk("can you speak spanish").tongue.reply, /once the download/); assert.match(tongueTalk("can you speak spanish", [], { speaks: ["en", "es"] }).reply, /I can say it out loud, too/);
  assert.match(tongueTalk("which languages can you speak out loud", [], { speaks: ["en", "es", "fr"] }).reply, /^Out loud I speak English, Spanish and French\./); assert.match(talk("what languages do you know").tongue.reply, /English, Spanish, French, German, Italian and Portuguese/);
  for (const ask of ["translate this menu", "translate this sign for me", "can you translate a letter for me", "can you read this menu in french"]) assert.match(talk(ask).tongue.reply, /Take a photo of it/, ask); assert.equal(tongueTalk("translate this menu", [], { shown: true }), null, "the photo is there"); assert.equal(talk("read me a book").tongue, null);
  assert.deepEqual(talk("translate my shopping list to spanish").tongue, { list: "shopping list", code: "es", name: "Spanish" }); assert.equal(talk("translate my shopping list to spanish").note, "");
  assert.deepEqual(talk("i need a translator").tongue, { pair: [] }); assert.deepEqual(talk("translate what im saying to spanish").tongue, { pair: ["Spanish"] }); assert.equal(talk("i need a translator app for my phone").tongue, null);
});

test("translate this, and then the text", () => {
  const first = tongueTalk("translate this to german", []); assert.match(first.reply, /^Type or paste it here\./);
  assert.deepEqual(tongueTalk("i love this city", ["translate this to german"], { last: first.reply }), { rewrite: "translate this to german: i love this city" }); assert.equal(tongueTalk("never mind", ["translate this to german"], { last: first.reply }), null);
  const open = tongueTalk("translate this", []), which = tongueTalk("hello how are you", ["translate this"], { last: open.reply }); assert.match(which.reply, /^Into which language\?/); assert.deepEqual(tongueTalk("to french", ["hello how are you", "translate this"], { last: which.reply }), { rewrite: "translate this to french: hello how are you" });
  assert.deepEqual(tongueTalk("spanish", ["translate good morning"], { last: tongueTalk("translate good morning", []).reply }), { rewrite: "translate this to spanish: good morning" });
  assert.equal(tongueTalk("translate that to french", ["write a toast"], { last: "To the two of them!" }), null, "what she wrote is what is meant");
});

test("nothing else is taken, whatever came before", () => {
  for (const first of ["how do you say thank you in spanish", "im going to mexico next week", "my neighbor only speaks spanish", "how do you say cat in french"]) for (const ask of ["and turn off the light", "set a timer for 10 minutes", "what about 40% off", "and in Boston?", "then take away 72", "crossword", "tell me a joke", "what's left", "how do i fix a leaky faucet", "remind me to call mom", "write it again", "and the capital of france?", "what should i wear today", "let the wheel decide"]) { const got = talk(first, ask); assert.equal(got.wanted, null, `${first}: ${ask}`); assert.equal(got.tongue, null, `${first}: ${ask}`); }
});
