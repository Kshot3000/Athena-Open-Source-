import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LANGUAGES, createTongues, languageOf, makeTranslator, openByName, pickLanguage, replyLanguage, savedLanguage, saveLanguage } from "../ui/language.mjs";
import { isStop } from "../ui/hands-free.mjs";
import { READY_TOOLS } from "../ui/tool-library.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const packs = Object.fromEntries(await Promise.all(LANGUAGES.filter(l => l.code !== "en").map(async l => [l.code, (await import(`../ui/lang/${l.code}.mjs`)).default])));

test("every language has the same texts, whole and with their gaps", () => {
  const keys = Object.keys(packs.es);
  assert.ok(keys.length > 900);
  for (const [code, pack] of Object.entries(packs)) {
    assert.deepEqual(Object.keys(pack), keys, code);
    for (const [from, to] of Object.entries(pack)) {
      assert.ok(to.trim(), `${code}: ${from}`);
      assert.equal(to.split("{}").length, from.split("{}").length, `${code}: ${from}`);
      assert.ok(!/[<>]/.test(to), `${code}: ${from}`);
    }
  }
});

// SENTENCES-RUN-1: what a page tells about a thing is its name as a sentence, then a text of several sentences, then a picture's credit.
test("a name as a sentence and a run of sentences are found beside other sentences", () => {
  const say = makeTranslator({ "Venus": "Venere", "It is hot. The clouds are acid.": "È calda. Le nubi sono acide.", "Picture: {}.": "Immagine: {}.", "See: {}": "Vedi: {}", "Notes": "Note", "What went online, and when it did": "Che cosa è andato online, e quando" });
  assert.equal(say("Venus."), "Venere.");
  assert.equal(say("Venus. It is hot. The clouds are acid. Picture: NASA."), "Venere. È calda. Le nubi sono acide. Immagine: NASA.");
  assert.equal(say("It is hot. Nobody knows this one."), null);
  assert.equal(say("See: What went online, and when it did"), "Vedi: Che cosa è andato online, e quando");
  assert.equal(say("See: Notes"), "Vedi: Note");
  assert.equal(say("See: what my sister wrote to me last week"), null, "a line of the owner's own stays as it is");
});

test("what Solar system and Universe tell and list is known in every language", async () => {
  const { BODIES, factsOf, tellOf } = await import("../ui/solar-source.mjs"), { PLACES, factsOfPlace, tellOfPlace } = await import("../ui/universe-source.mjs"), { dayWords, dueWords, figureWords } = await import("../ui/due-words.mjs");
  const at = new Date("2026-12-22T12:00:00Z"), texts = new Set(), name = word => word[0].toUpperCase() + word.slice(1);
  for (const [rows, tell] of [...BODIES.map(b => [factsOf(b.id, at), tellOf(b.id, at)]), ...PLACES.map(p => [factsOfPlace(p.id), tellOfPlace(p.id)])]) { texts.add(tell); for (const [label, value] of rows) texts.add(name(label)).add(value); }
  for (const [code, pack] of Object.entries(packs)) {
    const own = words => dayWords(words, code) ?? figureWords(words, code) ?? dueWords(words, code), say = makeTranslator(pack, own);
    const left = [...texts].filter(text => /\p{L}{2}/u.test(text) && !say(text) && !own(text));
    assert.deepEqual(left, [], code);
  }
});

// FORMS-NEAR-1: only the forms that begin and end like a text are tried. None may be lost by that, and the most particular one still wins.
test("every text with a gap is found, whatever stands in the gap", () => {
  for (const [code, pack] of Object.entries(packs)) {
    const say = makeTranslator(pack), lost = Object.keys(pack).filter(from => from.includes("{}")).flatMap(from => ["12", "Anna"].map(word => from.replaceAll("{}", word))).filter(text => text.length > 7 && /\p{L}/u.test(text) && say(text) === null);
    assert.deepEqual(lost, [], code);
  }
  const say = makeTranslator({ "{} of {}": "{} von {}", "{} of {} chapters": "{} von {} Kapiteln", "Open {}": "{} \u00f6ffnen" });
  assert.deepEqual(["3 of 24", "3 of 24 chapters", "Open Anna", "Close Anna"].map(say), ["3 von 24", "3 von 24 Kapiteln", "Anna \u00f6ffnen", null]);
});

// A new screen shows its English name until somebody adds it to ui/lang/*.mjs.
test("the menu is translated, but for a few of the newest screens", () => {
  for (const [code, pack] of Object.entries(packs)) {
    const waiting = READY_TOOLS.filter(tool => !pack[tool.name]).map(tool => tool.name);
    assert.ok(waiting.length <= 5, `${code} is missing ${waiting.join(", ")}`);
  }
});

test("whole texts, gaps and sentences; unknown words stay in English", () => {
  const es = makeTranslator(packs.es);
  assert.equal(es("  Good \n evening. "), "Buenas noches.");
  assert.equal(es("Good evening, Kim. Welcome back."), "Buenas noches, Kim. Me alegra verte de nuevo.");
  assert.equal(es("Open app: Chess. Play Athena, solve puzzles, look back at a game"), "Abrir Ajedrez. Juega contra Athena, resuelve problemas, repasa partidas");
  assert.equal(es("Low in the northeast"), "Bajo, al noreste");
  assert.equal(es("Tomorrow I bake bread."), null);
  assert.equal(es("Good evening. Something nobody translated."), null);
  assert.equal(makeTranslator(packs.de)("Hemoglobin. It has 4 chains with 574 links in all. Each link is an amino acid."), "Hämoglobin. Es hat 4 Ketten mit zusammen 574 Gliedern. Jedes Glied ist eine Aminosäure.");
  assert.equal(es("42 %"), null);
  // Words around a gap are taken as written, never as a pattern.
  assert.equal(makeTranslator({ "Is {} here? (yes)": "¿Está {}? (sí)" })("Is a.b here? (yes)"), "¿Está a.b? (sí)");
  assert.equal(makeTranslator({ "Hi {}": "Hola {}" })("Hi $& $1"), "Hola $& $1");
});

test("the choice follows the device until somebody chooses", () => {
  const kept = new Map(), storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) };
  assert.equal(pickLanguage(savedLanguage(storage), ["pt-PT", "en"]), "pt");
  assert.equal(pickLanguage(savedLanguage(storage), ["ja-JP", "es"]), "en");
  assert.equal(pickLanguage("auto", []), "en");
  saveLanguage("de", storage); assert.equal(pickLanguage(savedLanguage(storage), ["fr"]), "de");
  saveLanguage("auto", storage); assert.equal(kept.size, 0);
  kept.set("athena.language.v1", "../../x"); assert.equal(savedLanguage(storage), "auto");
});

test("a screen opens by its name in the chosen language", () => {
  const ask = (code, text) => openByName(text, READY_TOOLS, makeTranslator(packs[code]), code);
  assert.equal(ask("es", "¡Abre el ajedrez!"), "nav-chess");
  assert.equal(ask("fr", "Ouvre l’ajedrez"), null);
  assert.equal(ask("fr", "Montre-moi le ciel nocturne"), "nav-sky");
  assert.equal(ask("de", "Zeig mir das Sonnensystem"), "nav-solar");
  assert.equal(ask("it", "Apri la privacy."), "nav-privacy");
  assert.equal(ask("pt", "Abra o corpo humano"), "nav-body");
  for (const text of ["Abre la puerta", "¿Qué es el ajedrez?", "Abre el ajedrez y mueve e4"]) assert.equal(ask("es", text), null, text);
  assert.equal(openByName("open chess", READY_TOOLS, x => x, "en"), null);
});

test("she speaks the language a text is written in, and says so when she cannot", async () => {
  for (const [code, text] of [["en", "The answer is on your screen."], ["es", "La respuesta está en la pantalla y es muy corta."], ["fr", "La réponse est sur votre écran."], ["de", "Die Antwort ist nicht auf dem Bildschirm."], ["it", "La risposta è sullo schermo e non è lunga."], ["pt", "A resposta está na tela e não é longa."]]) assert.equal(languageOf(text, "xx"), code, text);
  assert.equal(languageOf("Hola.", "es"), "es"); assert.equal(languageOf("42", "en"), "en");
  assert.equal(replyLanguage("What is a black hole?", "fr"), null); assert.equal(replyLanguage("Qu’est-ce qu’un trou noir ?", "fr"), "fr");
  assert.equal(replyLanguage("", "fr"), "fr"); assert.equal(replyLanguage("Hola, ¿qué es esto?", "en"), null);
  const calls = [], es = createTongues(async (name, args) => { calls.push([name, args]); return name === "athena_languages" ? { ready: true, speaks: ["es"] } : { text: "hola", lang: "es" }; }, "es");
  await es.speak("athena_speak", { text: "Ya está." }); assert.deepEqual(calls.pop(), ["athena_speak_in", { text: "Ya está.", lang: "es" }]);
  await es.speak("athena_speak", { text: "This is the answer to that." }); assert.equal(calls.pop()[0], "athena_speak");
  await assert.rejects(es.speak("athena_speak", { text: "Das ist nicht die Antwort." }), /German/);
  assert.equal(await es.hear("sound", (codes, sound) => [codes, sound]), "hola"); assert.deepEqual(calls.pop(), ["athena_hear_in", [["es", "en"], "sound"]]);
  await assert.rejects(createTongues(async () => ({ ready: false }), "fr").hear("", () => ""), /Français.*Downloads/);
});

test("stop works in every language", () => {
  for (const text of ["¡Para!", "Basta, por favor", "Arrête !", "Hör auf", "Fermati", "Chega.", "stop"]) assert.ok(isStop(text), text);
  for (const text of ["para mañana", "un parque", "genug Brot"]) assert.ok(!isStop(text), text);
});

test("native code knows the same languages, and names of people are left alone", () => {
  const persona = read("../src-tauri/src/persona.rs");
  for (const { code } of LANGUAGES) assert.match(persona, new RegExp(`Some\\("${code}"\\)`), code);
  const app = read("../ui/app.js");
  assert.ok(app.indexOf("await startLanguage()") < app.indexOf("const childHere"));
  assert.match(app, /if\(m\.source&&m\.role!=="user"\)text\.dataset\.local="true"/);
});

test("no text stands twice in a language file", () => {
  // Git keeps the lines of both sides there (.gitattributes), and JavaScript would quietly use the last one.
  for (const code of Object.keys(packs)) {
    const keys = [...read(`../ui/lang/${code}.mjs`).matchAll(/^  ("(?:[^"\\]|\\.)*"):/gm)].map(m => m[1]);
    assert.deepEqual(keys.filter((key, i) => keys.indexOf(key) !== i), [], code);
  }
});
