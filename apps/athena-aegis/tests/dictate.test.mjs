// DICTATE-1: what is said, what is written, and when she stays out of the way.
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { written } from "../ui/dictate-text.mjs";

const says = (heard, before) => written(heard, before).text;

test("what she hears is written the way people write", () => {
  const cases = {
    "Um, I think we should, uh, meet on Monday.": "I think we should meet on Monday.",
    "I'll be there at 5. Uh, maybe 6.": "I'll be there at 5. Maybe 6.",
    "I will send the the report to Ann.": "I will send the report to Ann.",
    "Dear Sam, new line, thank you for the photos.": "Dear Sam\nThank you for the photos.",
    "Dear Sam comma new paragraph thank you for the photos": "Dear Sam,\n\nThank you for the photos",
    "Hello Ann. New paragraph. I am late. New line. See you soon.": "Hello Ann.\n\nI am late.\nSee you soon.",
    "Are you coming question mark": "Are you coming?",
    "Are you coming, question mark. Let me know.": "Are you coming? Let me know.",
    "What a day exclamation point": "What a day!",
    "Bring milk comma eggs and bread period": "Bring milk, eggs and bread.",
    "I am late period See you at five": "I am late. See you at five",
    "Bring three things colon milk": "Bring three things colon milk",
    "Bring three things, colon, Milk": "Bring three things: Milk",
    "He said open quote I am fine close quote and left": "He said “I am fine” and left",
    "The meeting open parenthesis on Monday close parenthesis is off.": "The meeting (on Monday) is off.",
    "It costs 3.50 and 1,200 people came.": "It costs 3.50 and 1,200 people came.",
    "The version is 2.0.": "The version is 2.0.",
  };
  for (const [heard, want] of Object.entries(cases)) assert.equal(says(heard), want, heard);
});

test("words that only sound like a command stay words", () => {
  for (const same of ["The trial period ends on Friday.", "It was a long period of time.", "We have a new line of shoes.", "The new line is longer than the old one.", "Put a comma after the name.", "Please delete that file.", "I want to scratch that itch.", "She said uh-huh and left.", "I had had enough.", "He knew that that was wrong.", "Is there a question mark at the end?", "My colon hurts."])
    assert.equal(says(same), same);
  assert.deepEqual([says(""), says(" ... "), says("Um."), says("Uh, um...")], ["", "", "", ""]);
});

test("one stretch goes on behind the other", () => {
  assert.equal(says("And bring a coat.", "See you at five."), " And bring a coat.");
  assert.equal(says("new line", "See you at five."), "\n"); assert.equal(says("Question mark.", "Are you coming"), "?");
  assert.equal(says("thank you", "Dear Sam,\n\n"), "Thank you"); assert.equal(says("thank you", "I wanted to say"), " thank you");
  assert.equal(says("i am here", "Hello."), " I am here");
});

test("scratch that", () => {
  assert.deepEqual(written("Come on Monday. Scratch that. Come on Tuesday."), { text: "Come on Tuesday.", back: false });
  assert.deepEqual(written("Hello Ann. Come on Monday, scratch that, come on Tuesday."), { text: "Hello Ann. Come on Tuesday.", back: false });
  assert.deepEqual(written("Come on Monday scratch that"), { text: "", back: false });
  // Alone, it is about what was written before.
  assert.deepEqual(written("Scratch that.", "Come on Monday."), { text: "", back: true });
  assert.deepEqual(written("No, scratch that. Come on Tuesday.", "Come on Monday."), { text: "Come on Tuesday.", back: true });
});

test("each language has its own small words", () => {
  const cases = {
    de: { "Ich komme um 5 Uhr.": "Ich komme um 5 Uhr.", "Äh, ich komme, ähm, morgen.": "Ich komme morgen.", "Liebe Anna, neue Zeile, danke für die Fotos.": "Liebe Anna\nDanke für die Fotos.", "Kommst du morgen Fragezeichen": "Kommst du morgen?", "Hier fehlt ein Komma.": "Hier fehlt ein Komma.", "Milch Komma Eier und Brot": "Milch, Eier und Brot", "Die, die kommen, essen mit.": "Die, die kommen, essen mit.", "Komm am Montag. Streich das. Komm am Dienstag.": "Komm am Dienstag." },
    pt: { "Comprei um carro.": "Comprei um carro.", "Eu eu quero um café, vírgula, por favor.": "Eu quero um café, por favor.", "Você vem ponto de interrogação": "Você vem?" },
    fr: { "Comment allez-vous ?": "Comment allez-vous ?", "Euh, je viens demain.": "Je viens demain.", "Nous nous voyons lundi.": "Nous nous voyons lundi.", "Chère Anne virgule nouveau paragraphe merci pour les photos": "Chère Anne,\n\nMerci pour les photos", "Tu viens point d'interrogation": "Tu viens\u00a0?" },
    es: { "Coma más fruta.": "Coma más fruta.", "Una nueva línea de productos.": "Una nueva línea de productos.", "Hola Ana, nueva línea, gracias por las fotos.": "Hola Ana\nGracias por las fotos.", "Ven el lunes. Borra eso. Ven el martes.": "Ven el martes." },
    it: { "Ehm, arrivo domani.": "Arrivo domani.", "Latte virgola uova e pane": "Latte, uova e pane", "Vieni punto interrogativo": "Vieni?" },
  };
  for (const [code, said] of Object.entries(cases)) for (const [heard, want] of Object.entries(said)) assert.equal(written(heard, "", code).text, want, heard);
  assert.deepEqual(written("Nein, lösch das.", "Bis Montag.", "de"), { text: "", back: true }); assert.equal(written("Um, hello.", "", "xx").text, "Hello.");
});

import { DICTATE_KEY, createDictation, parseDictateRequest } from "../ui/dictate.mjs";
import { createEar, phraseCollector } from "../ui/voice-capture.mjs";
import { readFileSync } from "node:fs";

const loud = () => Float32Array.from({ length: 512 }, (_, at) => Math.sin(at / 3) * .3), quiet = () => new Float32Array(512);
const seconds = audio => audio.length / 2 / 16000;
function feed(push, make, ms) { const events = []; for (let at = 0; at < ms / 32; at++) { const got = push(make()); if (got.event) events.push(got); } return events; }

test("dictation is cut where the owner pauses, and nothing is lost", () => {
  const push = phraseCollector();
  assert.deepEqual(feed(push, quiet, 3000).map(e => e.event), []);
  assert.deepEqual(feed(push, loud, 2000).map(e => e.event), ["speech"]);
  // A breath is not the end of a sentence.
  assert.deepEqual(feed(push, quiet, 900), []); assert.deepEqual(feed(push, loud, 1000), []);
  const [phrase] = feed(push, quiet, 2000); assert.equal(phrase.event, "phrase"); assert.ok(Math.abs(seconds(phrase.audio) - 4.6) < .2, String(seconds(phrase.audio)));
  // What was said last, without a pause after it.
  feed(push, loud, 600); assert.ok(seconds(push.rest()) > .5); assert.equal(push.rest(), null);
  // Talking without a pause is cut at a breath, before the model's limit.
  const long = phraseCollector(); assert.deepEqual(feed(long, loud, 17000).map(e => e.event), ["speech"]); assert.equal(feed(long, quiet, 400)[0].event, "phrase");
  const endless = feed(phraseCollector(), loud, 60000).filter(e => e.event === "phrase"); assert.equal(endless.length, 2); assert.ok(endless.every(e => seconds(e.audio) <= 28.1));
  // While the key is held a pause is only a pause. And an open microphone closes itself.
  const held = phraseCollector(); held.whole(); feed(held, loud, 1000); assert.deepEqual(feed(held, quiet, 8000), []); assert.ok(seconds(held.rest()) < 1.6);
  assert.deepEqual(feed(phraseCollector(), quiet, 26000).map(e => e.event), ["timeout"]);
});

/** Windows, a microphone and a speech model that do as they are told. */
const open = []; afterEach(() => { for (const one of open.splice(0)) one.dictation.drop(); });
function desk({ heard = [], stored = null, taken = [] } = {}) {
  const kept = new Map(stored ? [[DICTATE_KEY, JSON.stringify(stored)]] : []), d = { kept, lines: [], typed: "", calls: [], front: true, moved: false, busy: "", how: null };
  let tell, on; const ear = { active: false, level: .02, open: async () => { ear.active = true; }, close() { ear.active = false; }, finish() { ear.active = false; const last = d.rest; d.rest = null; return last; }, whole() { d.held = true; } };
  d.say = (words, last) => { heard.push(words); if (last) d.rest = "audio"; else on.phrase("audio"); }; d.press = (what, more) => tell({ payload: { do: what, ...more } }); d.ear = ear;
  d.dictation = createDictation({
    listen: async (_, then) => { tell = then; }, storage: () => ({ getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }), ear: given => { on = given; return ear; },
    warm: async () => {}, hear: async () => heard.shift() ?? "", busy: () => d.busy, begin: () => d.calls.push("begin"), end: () => d.calls.push("end"), focus: () => d.calls.push("focus"),
    async invoke(name, args) {
      if (name === "dictate_keys") return args.keys.find(key => !taken.includes(key)) ?? "";
      if (name === "dictate_line") return void d.lines.push(args.state);
      if (name === "dictate_done") return void d.calls.push("done");
      if (name === "dictate_back") { if (d.moved) return false; d.typed = [...d.typed].slice(0, -args.count).join(""); return true; }
      if (d.how) return { how: d.how, count: 0 };
      if (!d.front) { const some = [...args.words].slice(0, d.gets ?? 0); d.gets = 0; d.typed += some.join(""); return { how: "elsewhere", count: some.length }; }
      d.typed += args.words; return { how: "typed", count: [...args.words].length };
    },
  });
  d.last = () => d.lines.at(-1); open.push(d);
  return d;
}
const soon = (ms = 20) => new Promise(done => setTimeout(done, ms));
/** Wait for a state, not a duration: under a loaded full-suite run the fixed
 *  20 ms beat can elapse while the write is still finishing (the line still
 *  reads "Writing…"), which failed this file's release case on main 4cf27e7
 *  while it passed standalone. Polls the real condition, bounded, and the
 *  caller's assertions still decide pass/fail. */
const until = async (done, ms = 2000) => { const end = Date.now() + ms; while (!done() && Date.now() < end) await soon(10); };

test("hold the key, speak, let go", async () => {
  const d = desk(); await d.dictation.start(); assert.equal(d.dictation.key, "Alt+Shift+D");
  d.press("start"); await soon(); assert.match(d.last().text, /^Speak\. Press Alt \+ Shift \+ D when/); assert.ok(d.dictation.listening);
  d.press("held"); await soon(); assert.equal(d.last().text, "Speak, then let go."); assert.ok(d.held);
  d.say("um, hello Ann.", true); d.press("release"); await until(() => d.last() === null && !d.dictation.listening);
  assert.equal(d.typed, "Hello Ann."); assert.equal(d.last(), null, "the line goes away"); assert.ok(!d.dictation.listening && !d.ear.active); assert.deepEqual(d.calls, ["begin", "end", "done"]);
  assert.equal(d.dictation.last, "Hello Ann."); assert.deepEqual(JSON.parse(d.kept.get(DICTATE_KEY)), { on: true, key: "", used: true });
  d.press("release"); await soon(); assert.equal(d.typed, "Hello Ann.", "a late release does nothing");
});

test("press once, talk, press again", async () => {
  const d = desk(); await d.dictation.start(); d.press("start"); await soon();
  d.say("Dear Sam, new paragraph, thank you for the photos."); await soon(); assert.equal(d.typed, "Dear Sam\n\nThank you for the photos.");
  d.say("Come on Monday."); await soon(); d.say("Scratch that. Come on Tuesday."); await soon(); assert.equal(d.typed, "Dear Sam\n\nThank you for the photos. Come on Tuesday.");
  // The mouse was used since: nothing is deleted where the cursor is now.
  d.moved = true; d.say("Scratch that."); await soon(); assert.ok(d.typed.endsWith("Come on Tuesday.")); assert.ok(d.lines.some(line => /moved since/.test(line?.text)));
  d.say("Bye.", true); d.press("stop"); await soon(); assert.ok(d.typed.endsWith("Tuesday. Bye.")); assert.ok(!d.dictation.listening);
  d.press("start"); await soon(); d.press("stop"); await soon(); assert.match(d.last().text, /^I heard no words/);
});

test("she writes only where the owner began, and says why when she can't", async () => {
  const d = desk(); await d.dictation.start(); d.press("start"); await soon(); d.front = false; d.gets = 3;
  d.say("Hello there."); await soon(); assert.equal(d.typed, "Hel"); assert.match(d.last().text, /^Go back to your window/);
  d.press("stop"); await soon(); assert.match(d.last().text, /^Go back to your window/); d.front = true; await soon(450); assert.equal(d.typed, "Hello there."); assert.equal(d.last(), null);
  // Esc drops what is not written yet.
  d.press("start"); await soon(); d.front = false; d.say("Never mind this."); await soon(); d.press("drop"); await soon(); d.front = true; await soon(450); assert.equal(d.typed, "Hello there."); assert.ok(!d.dictation.listening); assert.equal(d.dictation.last, "Never mind this.", "it can still be copied");
  d.press("start"); await soon(); d.how = "gone"; d.say("Too late."); await soon(); assert.match(d.last().text, /^That window was closed/); assert.ok(!d.ear.active); d.how = null;
  d.press("start", { locked: true }); await soon(); assert.match(d.last().text, /runs as administrator/); assert.ok(!d.dictation.listening);
  d.busy = "She is taking meeting notes. Finish them first."; d.press("start"); await soon(); assert.equal(d.last().text, d.busy); d.busy = "";
  d.press("start", { own: true }); await soon(); assert.ok(d.calls.includes("focus")); d.press("drop");
});

test("the key, and asking for it in one's own words", async () => {
  const d = desk({ taken: ["Alt+Shift+D"] }); await d.dictation.start(); assert.equal(d.dictation.key, "Ctrl+Alt+D"); assert.equal(await d.dictation.change("Alt+Shift+D"), false); assert.equal(await d.dictation.change("Ctrl+Shift+F9"), true);
  await d.dictation.turn(false); assert.equal(d.dictation.key, ""); assert.ok(!d.dictation.failed);
  for (const said of ["how do i dictate in word", "How do I dictate?", "can you type what i say", "can i speak in other programs", "how do i type with my voice in an email", "dictation", "change the dictation key", "type what I say", "how does dictation work", "how do i turn on voice typing", "is there speech to text on this computer", "how can I talk instead of typing", "how do i type with my voice", "I want to dictate an email", "how can i use my voice in my browser"]) assert.deepEqual(parseDictateRequest(said), { do: "open" }, said);
  assert.deepEqual([parseDictateRequest("turn off dictation"), parseDictateRequest("switch the dictation key on")], [{ do: "off" }, { do: "on" }]);
  for (const said of ["dictate a letter to my boss", "how do i speak in public", "what is a dictator", "how did hitler become dictator", "how do voice actors work", "type a letter to my landlord", "how do i talk to my teenager", "can i speak to a human", "how do I write in Word"]) assert.equal(parseDictateRequest(said), null, said);
});

test("the line can hear what to show, and nothing more", () => {
  const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), able = JSON.parse(read("../src-tauri/capabilities/dictate.json"));
  assert.deepEqual([able.windows, able.permissions], [["dictate"], ["core:event:allow-listen"]]);
  const native = read("../src-tauri/src/dictate.rs"); for (const [, name] of native.matchAll(/pub (?:async )?fn (dictate_\w+)\(/g)) assert.match(native.slice(native.indexOf(`fn ${name}(`)).split("\n    }")[0], /only\(&window, (?:"main"|LABEL)\)\?/, name);
  assert.ok(!/<button|<a |<input/.test(read("../ui/dictate.html"))); assert.equal(typeof createEar({}).finish, "function");
});
