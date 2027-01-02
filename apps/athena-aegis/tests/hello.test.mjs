import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addsToTalk, withAddedNote } from "../ui/just-talk.mjs";
import { helloSaid, inHomeTalk, parseQuickRequest, nodSaid } from "../ui/quick-answers.mjs";

const at = (hour, minute = 0) => new Date(2027, 0, 2, hour, minute);

test("a hello gets her own words by the hour", () => {
  for (const said of ["hi", "Hello", "hey Athena", "Hi there!", "good evening", "yo", "hey hey", "Good evening, Athena."]) {
    for (let m = 0; m < 3; m++) {
      assert.match(helloSaid(said, { now: at(8, m) }), /morning/i, said); assert.match(helloSaid(said, { now: at(2, m) }), /late|night/i, said);
      const evening = helloSaid(said, { now: at(19, m), name: "Maria Lopez" }); assert.match(evening, /day/, said); assert.match(evening, /Maria\b(?! Lopez)/, said);
    }
  }
  for (const [said, answer] of [["how are you", /you\?$/], ["hey Athena, how's it going?", /you\?$/], ["what's up", /you/], ["I'm home", /home|back|There you are/], ["just got home from work", /home|back|There you are/],
    ["ok bye", /Bye|See you|Talk soon/], ["see you tomorrow", /Bye|See you|Talk soon/], ["good night, see you tomorrow", /night|Sleep/], ["nice to meet you", /\?$/], ["you're the best", /\S/]]) assert.match(helloSaid(said, { now: at(18) }), answer, said);
});

test("never the same words twice in a talk, and no new good evening in the middle", () => {
  const hers = [], said = [];
  for (let k = 0; k < 3; k++) { const answer = helloSaid("how are you", { now: at(18, 7), hers, said }); assert.ok(!hers.includes(answer)); hers.push(answer); said.push("how are you"); }
  assert.match(helloSaid("hi", { now: at(18), name: "Maria", hers: ["Two eggs and a cup of milk."], said: ["pancakes"] }), /again|still here/);
});

test("after something heavy she is softer", () => {
  for (const said of ["hi", "bye", "good night", "how are you", "I'm back"]) assert.match(helloSaid(said, { now: at(23), said: ["my dog died today"], hers: ["I'm so sorry."] }), /holding up|I'm here/, said);
  assert.match(helloSaid("bye", { now: at(12), said: ["hey"], hers: ["Call 988."], heavy: true }), /I'm here/);
});

test("an answer to her question, and a sentence with more in it, is no hello", () => {
  for (const said of ["later", "morning", "evening", "I'm out"]) assert.equal(helloSaid(said, { now: at(18), hers: ["Now or later?"], said: ["remind me"] }), "", said);
  for (const said of ["hi, what's the weather", "how are you going to fix this", "good morning in Spanish", "how is the weather", "I'm home alone and somebody is at the door", "hey can you help me", "I'm back at work and I hate it", "say goodbye to my old car", "what's up with my wifi", "good night's sleep",
    "how are your plants", "I have to go to the hospital", "hello world in python", "I'm off my medication", "I'm leaving my husband", "you're late", "you're wrong", "sleep", "what's happening today"]) assert.equal(helloSaid(said, { now: at(18) }), "", said);
});

test("the other five languages, whatever the screen is in", () => {
  for (const [said, answer] of [["Hallo", /Abend/], ["Wie geht's?", /Und dir/], ["Gute Nacht", /Schlaf/], ["¡Hola!", /día/], ["¿Cómo estás?", /¿Y tú/], ["Bonsoir Athena", /votre journée/], ["Ça va ?", /Et vous/], ["buonasera", /giornata/], ["Ciao", /Buonasera/], ["Oi", /dia/], ["boa noite", /Durma/]]) assert.match(helloSaid(said, { now: at(21) }), answer, said);
  assert.match(helloSaid("hi", { now: at(9), tongue: "de" }), /Guten Morgen/); assert.equal(helloSaid("you're the best", { now: at(9), tongue: "de" }), "");
  for (const [said, answer] of [["Danke!", "Gern."], ["muchas gracias", "De nada."], ["Merci beaucoup", "Avec plaisir."], ["grazie mille", "Prego."], ["obrigado", "De nada."]]) { assert.equal(helloSaid(said, { now: at(9), hers: ["1. Ei. 2. Mehl."], said: ["x"] }), answer); assert.equal(helloSaid(said, { now: at(9) }), ""); }
  assert.match(helloSaid("ciao", { now: at(9), hers: ["Ecco."], said: ["una ricetta"] }), /A presto/);
});

test("she claims nothing she can't know", () => {
  const all = readFileSync(new URL("../ui/hello.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(all, /I missed you|I've been thinking|I was waiting|ear out|I heard/i);
});

test("what has an answer already keeps it", () => {
  assert.match(parseQuickRequest("good morning", at(22), "", []).answer, /clock/); assert.match(nodSaid("thanks", "Boil it for ten minutes.", ["eggs"]), /welcome|Any time|Glad/);
});

test("what is told inside her everyday talks needs no thought before the answer", () => {
  const tells = (first, more) => addsToTalk(more, inHomeTalk([first]));
  for (const [first, more] of [["my neighbor smokes and it comes into my apartment", "she's 80 and really sweet"], ["I bite my nails", "I play guitar"], ["my son wants a dog", "we travel every summer"], ["I snapped at my kids", "in front of their friends"]]) assert.ok(tells(first, more), more);
  for (const [first, more] of [["my son wants a dog", "which breed is good with kids?"], ["my son wants a dog", "can we keep one in an apartment"], ["I have a flat tire on my bike", "it costs $45"], ["my hands are always cold", "my fingers go numb"], ["my neighbor smokes and it comes into my apartment", "it smells like gas now"], ["who was Napoleon", "he was short"], ["my son wants a dog", "open the calendar"]]) assert.ok(!tells(first, more), more);
});

test("one line stands beside such an addition, and none beside grief", () => {
  const beside = said => withAddedNote([{ role: "user", content: said }], said, true).at(-1).content;
  assert.match(beside("she's 80 and really sweet"), /^she's 80 and really sweet\n\n\(They add something/);
  for (const said of ["I cry every day", "my dad died there", "I have no friends, I'm always alone", "which one is best?"]) assert.equal(beside(said), said);
  assert.equal(withAddedNote([{ role: "user", content: "x" }], "she's 80", false).at(-1).content, "x");
});
