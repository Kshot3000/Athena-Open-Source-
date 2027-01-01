// ATHENA-RECALL-1: notes relevant to the owner's message reach the model.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as mem from "../ui/athena-memory.mjs";

const enc = new TextEncoder();
const keep = texts => texts.map((text, i) => ({ id: `m${i}`, text, ts: new Date(2026, 11, 1, 0, i).toISOString() }));
const filler = n => Array.from({ length: n }, (_, i) => `Filler note ${i} about nothing in particular.`);

test("an old note the message asks about rides the request even past the newest 8", () => {
  const notes = keep(["My sister's flight lands in Denver at 6 pm Friday.", ...filler(20)]);
  assert.ok(!mem.memoryPromptNotes(notes).some(t => /Denver/.test(t)), "baseline: newest-8 drops it");
  const sent = mem.memoryPromptNotes(notes, { query: "When does my sister land in Denver?" });
  assert.equal(sent.length, mem.MEMORY_LIMITS.promptNotes);
  assert.match(sent[0], /Denver/);
});

test("the owner's name always rides, and order stays the order the notes were kept", () => {
  const notes = keep(["My name is Kyle.", ...filler(15), "I prefer short answers."]);
  const sent = mem.memoryPromptNotes(notes, { query: "Plan my week" });
  assert.equal(sent[0], "My name is Kyle.");
  assert.equal(sent.at(-1), "I prefer short answers.");
  const order = sent.map(t => notes.findIndex(n => n.text === t));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test("recent turns count, but less than the message itself", () => {
  const notes = keep(["The garden needs tomatoes planted in April.", "The Android launch slips to March.", ...filler(12)]);
  const sent = mem.memoryPromptNotes(notes, { query: "and the launch?", context: ["We talked about tomatoes"] });
  assert.ok(sent.includes("The Android launch slips to March."));
  assert.ok(sent.includes("The garden needs tomatoes planted in April."));
  const terms = mem.recallTerms("launch"), ctx = mem.recallTerms("tomatoes");
  assert.ok(mem.recallScore("The Android launch slips.", terms, ctx) > mem.recallScore("Tomatoes in April.", terms, ctx));
});

test("caps still hold with long relevant notes and odd inputs", () => {
  const long = Array.from({ length: 24 }, (_, i) => `Project Orion detail ${i}: ` + "orion ".repeat(28).trim());
  const sent = mem.memoryPromptNotes(keep(long), { query: "Orion", context: [null, 42, "orion"] });
  assert.ok(sent.length <= mem.MEMORY_LIMITS.promptNotes);
  assert.ok(sent.reduce((s, t) => s + enc.encode("\n- " + t).length, 0) <= mem.MEMORY_LIMITS.promptBytes);
  assert.deepEqual(mem.memoryPromptNotes([], { query: "anything" }), []);
});

test("stopwords and short words never make a note look relevant", () => {
  assert.deepEqual([...mem.recallTerms("What do you think about it, Athena?")], []);
  assert.deepEqual([...mem.recallTerms("Flights planned, flying; running, missed")], ["flight", "plan", "fly", "run", "miss"]);
  const notes = keep(["What I want is tea.", ...filler(10)]);
  assert.ok(!mem.memoryPromptNotes(notes, { query: "what do you want" }).includes("What I want is tea."));
});

test("the chat request passes the owner's message and the last four turns to recall", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  // A turn is an owner/assistant exchange: the last four turns are the
  // last eight messages, not the last four messages.
  // A taught task asks the owner's original question again (TEACH-ONCE-APP-1).
  // What goes on a list (LISTS-3) or in a Word file (ANSWER-DOC-2) is asked without that part,
  // and "cook pancakes with me" (COOK-1) as a question for the recipe.
  // "How far is it" has its word put in (IT-IS-1).
  assert.match(app, /const question=task\?task\.ask:toList\?toList\.ask:toWord\|\|toCook\|\|meantIt\|\|content;/);
  assert.match(app, /memoryPromptNotes\(state\.memory,\{query:question,context:baseMessages\.slice\(-8\)/);
});

test("context alone can never crowd out a note the message itself matches", () => {
  const ctxNotes = Array.from({ length: 9 }, (_, i) => `Harvest note ${i}: tomatoes basil garlic ripen together.`);
  const notes = keep(["My Denver flight lands Friday evening.", ...ctxNotes, ...filler(10)]);
  const sent = mem.memoryPromptNotes(notes, {
    query: "When is the Denver flight?",
    context: ["We discussed tomatoes, basil, garlic and the harvest ripening"],
  });
  assert.ok(sent.includes("My Denver flight lands Friday evening."),
    "one direct query match outranks any number of context-only matches");
  const parts = mem.recallScores("My Denver flight lands Friday evening.",
    mem.recallTerms("When is the Denver flight?"), mem.recallTerms("tomatoes basil garlic harvest"));
  assert.deepEqual(parts, { query: 2, context: 0 });
});

test("identity: curly apostrophes, a leading please, and a bare I'm still count", () => {
  for (const text of ["My name’s Kyle.", "Please call me Kyle.", "I'm Kyle."]) {
    const notes = keep([text, ...filler(15)]);
    assert.ok(mem.memoryPromptNotes(notes).includes(text), `${text} rides without a query`);
    assert.equal(mem.identityName(text), "Kyle");
  }
});

test("identity: a temporal clause or a fact about the name is not a name", () => {
  for (const text of ["Call me when the flight lands.", "My name is on the reservation.", "I'm tired most mornings."]) {
    const notes = keep([text, ...filler(15)]);
    assert.ok(!mem.memoryPromptNotes(notes).includes(text), `${text} is not identity and is too old to ride`);
    assert.equal(mem.identityName(text), null);
  }
});

test("identity: reviewer probes — adverbs and states are not names, colons are", () => {
  for (const text of ["Call me sometime.", "Call me maybe.", "Call me anytime.", "I'm Happy most days.", "I'm Ready to help."]) {
    assert.equal(mem.identityName(text), null, text);
  }
  // A false identity note kept later must not evict the real name.
  const notes = keep(["My name is Kyle.", ...filler(15), "Call me sometime."]);
  assert.ok(mem.memoryPromptNotes(notes).includes("My name is Kyle."));
  assert.equal(mem.identityName("Call me: Kyle."), "Kyle");
  assert.equal(mem.identityName("My name is: Kyle."), "Kyle");
  assert.equal(mem.identityName("Call me Kyle, please."), "Kyle");
  assert.equal(mem.identityName("I'm Alex Example."), "Alex Example");
});

test("identity: only the newest identity note rides; a superseded name does not", () => {
  const notes = keep(["My name is Robert.", ...filler(10), "My name is Kyle.", ...filler(10)]);
  const sent = mem.memoryPromptNotes(notes);
  assert.ok(sent.includes("My name is Kyle."));
  assert.ok(!sent.includes("My name is Robert."), "the superseded identity note falls back to ordinary ranking");
});

// ATHENA-RECALL-3 (findings 4-6 of the 2026-12-16 review of PR #127).

test("short, digit and structured terms are recallable: AI, PC, 4B, 6 pm, Qwen3.5", () => {
  const terms = mem.recallTerms("My AI PC runs Qwen3.5 4B at 6 pm");
  for (const t of ["ai", "pc", "4b", "pm", "qwen3.5"]) assert.ok(terms.has(t), t);
  const notes = keep(["The 4B model runs on my PC with AI tools.", ...filler(15)]);
  const sent = mem.memoryPromptNotes(notes, { query: "How is the 4B on my PC?" });
  assert.ok(sent.includes("The 4B model runs on my PC with AI tools."));
});

test("a rare query term outranks notes matching only common query terms", () => {
  const common = Array.from({ length: 10 }, (_, i) => `Project update meeting note ${i} about schedules.`);
  const notes = keep(["The Orion telescope night is Friday.", ...common]);
  const sent = mem.memoryPromptNotes(notes, { query: "project update meeting orion" });
  assert.ok(sent.includes("The Orion telescope night is Friday."),
    "one rare match beats three matches on words every note shares");
});

test("duplicate notes never take two prompt slots", () => {
  const dup = "The Denver flight lands at noon.";
  const notes = keep([dup, dup, ...filler(12)]);
  const sent = mem.memoryPromptNotes(notes, { query: "Denver flight" });
  assert.equal(sent.filter(t => t === dup).length, 1);
  assert.equal(sent.length, mem.MEMORY_LIMITS.promptNotes);
});

test("stemming: silent-e forms and doubled forms stay distinct, stemmed stopwords drop", () => {
  const terms = mem.recallTerms("caring hoping hopping");
  assert.ok(terms.has("care") && terms.has("hope") && terms.has("hop"));
  assert.ok(!terms.has("car"), "caring must not collapse to car");
  assert.deepEqual([...mem.recallTerms("knowing wants")], []);
});

test("accents fold and CJK runs match by bigram", () => {
  assert.ok(mem.recallTerms("café").has("cafe"));
  assert.ok(mem.recallTerms("東京の天気").has("東京"));
  const notes = keep(["明日の東京の天気は晴れです。", ...filler(15)]);
  const sent = mem.memoryPromptNotes(notes, { query: "東京の天気は？" });
  assert.ok(sent.includes("明日の東京の天気は晴れです。"));
});

test("byte-budget drops are reported by memoryPromptSelection, not silent", () => {
  const mk = i => `Orion detail ${i}: ` + "orion ".repeat(26).trim() + ` end${i}`;
  const texts = [mk(0), mk(1), mk(2), mk(3), mk(4), "A short filler about tea."];
  const notes = keep(texts);
  const sel = mem.memoryPromptSelection(notes, { query: "Orion" });
  assert.deepEqual(sel.notes, mem.memoryPromptNotes(notes, { query: "Orion" }));
  assert.ok(sel.dropped.length >= 1, "the note that did not fit is named as dropped");
  for (const t of sel.dropped) assert.ok(!sel.notes.includes(t));
  const total = sel.notes.reduce((s, t) => s + enc.encode("\n- " + t).length, 0);
  assert.ok(total <= mem.MEMORY_LIMITS.promptBytes);
});

test("stemming: -eed keeps its e, so agreed and agreeing land on the same term", () => {
  assert.ok(mem.recallTerms("agreed").has("agree"));
  assert.ok(mem.recallTerms("agreeing").has("agree"));
});

// NOTES-STEADY-1: her small model reads everything again when the notes in a request change.
test("with more notes than fit, the ones that went last time go again until another is needed", () => {
  const notes = keep(["My name is Sam.", "My sister's flight lands in Denver at 6 pm Friday.", "The dentist is on Elm Street.", ...filler(14)]);
  // A closeness that differs with every question and never reaches "close": only the order of the left-over slots.
  const drift = question => text => { let h = 7; for (const ch of question + text) h = (h * 31 + ch.charCodeAt(0)) % 997; return h / 9970; };
  const ask = (query, keep) => mem.memoryPromptNotes(notes, { query, context: ["we spoke about filler and nothing in particular"], meaning: drift(query), keep });
  const first = ask("why is the sky blue", mem.memoryPromptNotes(notes));
  assert.deepEqual(first, mem.memoryPromptNotes(notes), "the first question of the day finds what was read ahead");
  let sent = first, changed = 0, before = 0, old = ask("why is the sky blue");
  for (const question of ["how do I boil an egg", "write a poem about rain", "what is 15% of 80", "how do magnets work", "plan a quiet weekend"]) {
    const next = ask(question, sent), was = ask(question);
    if (JSON.stringify(next) !== JSON.stringify(sent)) changed++;
    if (JSON.stringify(was) !== JSON.stringify(old)) before++;
    sent = next; old = was;
  }
  assert.equal(changed, 0, "nothing new was needed, so nothing changed");
  assert.ok(before >= 4, "without it the left-over slots went to other notes with nearly every question");
  // A note the question asks about still comes, and then stays.
  const flight = ask("when does my sister land in Denver", sent);
  assert.ok(flight.some(t => /Denver/.test(t)) && flight.includes("My name is Sam."));
  assert.equal(flight.filter(t => sent.includes(t)).length, mem.MEMORY_LIMITS.promptNotes - 1, "one note made room, the others stayed");
  assert.deepEqual(ask("and how do I get to the airport early", flight), flight);
  assert.deepEqual(ask("who is my dentist", flight).filter(t => /Denver|Elm Street|Sam/.test(t)).length, 3);
});

test("notes that all fit are all sent whatever went before, and a deleted note never goes again", () => {
  const notes = keep(["My name is Sam.", "I prefer short answers.", "The dentist is on Elm Street."]);
  assert.deepEqual(mem.memoryPromptNotes(notes, { query: "hello", keep: ["My name is Sam."] }), notes.map(n => n.text));
  assert.deepEqual(mem.memoryPromptNotes(notes.slice(0, 2), { query: "hello", keep: notes.map(n => n.text) }), ["My name is Sam.", "I prefer short answers."]);
  // What went before never outranks what the budget allows.
  const long = keep(["My name is Sam.", ...Array.from({ length: 9 }, (_, i) => `Long note ${i}: ` + "word ".repeat(34))]);
  const kept = mem.memoryPromptNotes(long, { keep: long.map(n => n.text) });
  assert.ok(enc.encode(kept.map(t => "\n- " + t).join("")).length <= mem.MEMORY_LIMITS.promptBytes);
});

test("a note that is almost close enough still takes the place of one that went last time", () => {
  const notes = keep(["My name is Sam.", "The boiler was serviced in August.", ...filler(12)]);
  const sent = mem.memoryPromptNotes(notes);
  assert.ok(!sent.some(t => /boiler/.test(t)), "an old note, not among the newest");
  const close = by => text => /boiler/.test(text) ? by : 0.05;
  const almost = mem.memoryPromptNotes(notes, { query: "is the heating safe", meaning: close(0.27), keep: sent });
  assert.ok(almost.some(t => /boiler/.test(t)), "0.27 is under the bar of 0.3 for a match, and was sent before only as the closest of the rest");
  assert.equal(almost.filter(t => sent.includes(t)).length, mem.MEMORY_LIMITS.promptNotes - 1);
  assert.deepEqual(mem.memoryPromptNotes(notes, { query: "is the heating safe", meaning: close(0.2), keep: sent }), sent, "merely the closest of the rest: what went last time stays");
});
