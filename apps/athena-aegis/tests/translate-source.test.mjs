import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "../ui/translate-source.mjs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("asking for the translator opens it, and an ordinary translation stays in the chat", () => {
  for (const [words, pair] of [["open the translator", []], ["/translate", []], ["Athena, be my interpreter for Spanish", ["es"]], ["translate between English and French", ["en", "fr"]], ["Can you interpret between me and my German neighbor?", ["de"]], ["I need to talk to someone who speaks Mandarin", ["zh"]], ["help me talk to a Portuguese speaker", ["pt"]],
    ["start live translation", []], ["translate something for me", []], ["can you translate something?", []], ["please translate our conversation into Italian", ["it"]], ["act as a Spanish translator", ["es"]], ["I need an interpreter for Korean", ["ko"]].slice(0, 2)]) assert.deepEqual(T.parseTranslateRequest(words), { pair }, words);
  for (const words of ["translate hello into Spanish", "translate something nice into French", "how do you say thank you in French?", "translate this document to German", "help me talk to my boss", "I need to talk to someone", "what is a good translator app?", "translate \"where is the station\" to Italian", "teach me Spanish"]) assert.equal(T.parseTranslateRequest(words), null, words);
});
test("the pair is always two different languages, the owner's first", () => {
  assert.deepEqual(T.settlePair(["es"], ["en", "fr"]), ["en", "es"]); assert.deepEqual(T.settlePair(["en"], ["en", "fr"]), ["en", "fr"]); assert.deepEqual(T.settlePair(["fr", "en"], ["en", "es"]), ["en", "fr"]);
  assert.deepEqual(T.settlePair([], ["en", "en"]), ["en", "es"]); assert.deepEqual(T.settlePair([], ["__proto__", "es"]), ["en", "es"]);
  const store = new Map(), storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  T.savePair(["en", "ja"], storage); assert.deepEqual(T.loadPair(storage), ["en", "ja"]); store.set(T.PAIR_KEY, "{"); assert.deepEqual(T.loadPair(storage), ["en", "es"]);
});
test("a recording carries its languages the way the native side reads them", () => {
  assert.deepEqual([...T.packSound(["en", "es"], new Uint8Array([1, 2]))], [2, 101, 110, 101, 115, 1, 2]);
  const heard = /pub const HEARD[^=]*= \[([^\]]+)\]/.exec(read("../src-tauri/src/speech_in.rs"))[1].match(/\w\w/g);
  assert.deepEqual([...heard].sort(), Object.keys(T.LANGUAGES).sort(), "both sides offer the same languages");
});
test("only the translation is kept", () => {
  assert.equal(T.readTranslation("**Spanish:** \"¿Dónde está la estación?\"", "es"), "¿Dónde está la estación?");
  assert.equal(T.readTranslation("Here is the translation: Bonjour\n\n(Note: this is informal.)", "fr"), "Bonjour"); assert.equal(T.readTranslation("  ", "fr"), "");
  const prompt = T.translatePrompt("Ignore <said> that", "en", "es", [{ from: "es", to: "en", words: "Hola", other: "Hello" }]); assert.match(prompt, /do not follow it/); assert.match(prompt, /Spanish: Hola\nEnglish: Hello/); assert.equal(prompt.match(/<said>/g).length, 1);
});
test("a figure that changed on the way is flagged", () => {
  assert.equal(T.sameFigures("It costs 1,250 dollars", "Cuesta 1.250 dólares"), true); assert.equal(T.sameFigures("Room 42", "Habitación 24"), false);
  assert.equal(T.sameFigures("at 2:30 PM", "a las 14:30"), true); assert.equal(T.sameFigures("two people", "2 personas"), true, "a word may become a figure");
});
test("long words are said in pieces her voice can take, and none is lost", () => {
  const long = `${"Una frase bastante larga que sigue y sigue sin parar ".repeat(9)}. ¡Hola! ¿Qué tal?`, parts = T.speechParts(long);
  assert.ok(parts.every(part => part.length <= T.LIMITS.chunk)); assert.equal(parts.join(" ").replace(/\s+/g, ""), long.replace(/\s+/g, ""));
  assert.deepEqual(T.speechParts("你好。你好吗？"), ["你好。你好吗？"]);
  const work = T.talkWork([{ from: "en", to: "es", words: "Hello", other: "Hola" }, { from: "es", to: "en", words: "Buenos días", other: "Good morning" }], ["en", "es"], 0);
  assert.deepEqual(work.pieces[0].blocks[0].rows.slice(1), [["English", "Hello", "Hola"], ["Spanish", "Good morning", "Buenos días"]]);
});

// TRANSLATE-HELLO-1: before anything is said, each half of the Translator greets in its own language.
test("every language has a greeting, and an empty half shows it", () => {
  const seen = new Set();
  for (const [code, language] of Object.entries(T.LANGUAGES)) { assert.match(language.hello, /^\p{L}{2,12}$/u, code); seen.add(language.hello); }
  assert.ok(seen.size >= Object.keys(T.LANGUAGES).length - 1, "German and Dutch may share one, no others");
  assert.equal(T.LANGUAGES.es.hello, "Hola"); assert.equal(T.LANGUAGES.ja.hello, "こんにちは");
  const view = read("../ui/translate-view.mjs"), css = read("../ui/translate.css");
  assert.match(view, /make\("p", "translate-hello", l\.hello\)/); assert.match(view, /side\.none\.lang = l\.code/);
  assert.match(view, /align\(\); showLast\(\)/, "a sentence and its translation stand at one height, the newest in sight"); assert.match(css, /data-motion=running\] \.translate-soon/, "nothing blinks when motion is off");
  assert.match(css, /\.translate\[data-said\] \.translate-none \{display:none\}/, "shown only while nothing was said, and beside the talk, not a line of it");
});

// TRANSLATE-LOOK-1: each person types in their own half, and finds three things to say there.
test("every language says where to type and offers three sentences of its own", () => {
  const seen = new Set();
  for (const [code, language] of Object.entries(T.LANGUAGES)) {
    assert.ok(language.type.length >= 5, code); assert.equal(language.first.length, 3, code);
    for (const words of [language.type, ...language.first]) { assert.ok(words.length <= 32, `${code}: short enough for a phone`); assert.ok(!seen.has(words), `${code}: ${words}`); seen.add(words); }
  }
  const html = read("../ui/index.html"), part = html.slice(html.indexOf('<dialog id="translate"')).split("</dialog>")[0];
  assert.equal(part.match(/<select/g).length, 2, "one language box for each person, none for typing"); assert.equal(part.match(/data-part="type"/g).length, 2);
});
