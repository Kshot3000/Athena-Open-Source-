import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chatName, conversationTitle, givenTitle } from "../ui/chat-title.mjs";
import { CONVERSATION_VERSION, decodeConversations, encodeConversations } from "../ui/conversation-store.mjs";

// CHAT-TITLE-1: Recent chats says what a chat is about, not how it was asked.
const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const said = (...words) => words.map((content, i) => ({ role: i % 2 ? "assistant" : "user", content, ts: new Date(1e12 + i) }));

test("the name says what was asked for, without the way of asking", () => {
  for (const [ask, name] of [
    ["were driving to denver friday what do we need to pack", "Driving to Denver Friday"],
    ["can you please help me plan a trip to new york for a week in june", "Trip to New York for a week in June"],
    ["Hey Athena, what's the weather in dallas", "Weather in Dallas"],
    ["What is the capital of France?", "Capital of France"],
    ["how do i bake sourdough bread", "How to bake sourdough bread"],
    ["write me a poem about rain", "Poem about rain"],
    ["Explain the quadratic formula, then show it as a program", "Quadratic formula"],
    ["What is the total on this receipt, and which shop is it from?", "Total on this receipt"],
    ["I have a new puppy. What should he eat the first week?", "What should he eat the first week?"],
    ["i need help with my iphone it wont charge", "My iPhone it won't charge"],
    ["give me three dinner ideas with chicken", "Three dinner ideas with chicken"],
    ["what is 15% of 80", "15% of 80"],
    ["packing list for rome with tick boxes", "Packing list for Rome"], ["give me a morning routine as a checklist please", "Morning routine"],
    ["summarize https://www.example.com/a/b?key=1 please", "Summarize example.com"],
    ["set a timer for 10 minutes and tell me a joke", "Set a timer for 10 minutes"],
    ["Kannst du mir bitte ein Gedicht über den Regen schreiben", "Ein Gedicht über den Regen schreiben"],
    ["¿Qué es la fotosíntesis?", "Fotosíntesis"],
    ["¿Por qué llueve hoy?", "¿Por qué llueve hoy?"],
    ["Qu'est-ce que la photosynthèse ?", "Photosynthèse"],
    ["cos'è la fotosintesi?", "Fotosintesi"],
    ["o que é a fotossíntese?", "Fotossíntese"],
  ]) assert.equal(conversationTitle(ask), name, ask);
});

test("a question that means nothing without its opening keeps it", () => {
  for (const [ask, name] of [
    ["whats going on in the world", "What's going on in the world"],
    ["what is this", "What is this"],
    ["who are you", "Who are you"],
    ["what is penicillin made of", "What is penicillin made of"],
    ["whats bitcoin at", "What's Bitcoin at"],
    ["what's on my shopping list", "What's on my shopping list"],
    ["show me around", "Show me around"],
    ["make me laugh", "Make me laugh"],
    ["why is the sky blue?", "Why is the sky blue?"],
    ["hello world program in python", "Hello world program in Python"],
    ["cancel it", "Cancel it"],
    ["hi athena", "Hi Athena"],
    ["", ""],
    ["42", "42"],
  ]) assert.equal(conversationTitle(ask), name, ask);
});

test("only names that are nothing else get a capital letter", () => {
  assert.equal(conversationTitle("the turkey may march to denver, texas"), "The turkey may march to Denver, Texas");
  assert.equal(conversationTitle("compare the new iPhone and an android phone"), "Compare the new iPhone and an Android…");
  assert.equal(conversationTitle("fix the file denver_trip.csv for me"), "Fix the file denver_trip.csv for me");
  // Not English: "ai" is an everyday word in Italian.
  assert.equal(conversationTitle("scrivere ai miei amici"), "Scrivere ai miei amici");
});

test("a long name ends with a whole word and never with half a character", () => {
  const emoji = conversationTitle("a" + "\u{1F600}".repeat(40));
  assert.ok(emoji.isWellFormed() && emoji.endsWith("…"));
  const t = { id: "first-title", title: emoji, messages: said("hello") };
  assert.ok(JSON.parse(encodeConversations([t]).json).threads[0].title.isWellFormed());
  assert.equal(conversationTitle("Plan   the\nlaunch"), "Plan the launch");
  assert.equal(conversationTitle("x".repeat(39)), "X" + "x".repeat(37) + "…");
  for (const ask of ["compare tokyo, paris and rome for a week in spring with two kids", "my kitchen sink drips all night and the plumber will not come before the holidays"])
    assert.match(conversationTitle(ask), /^.{20,38}[^\s,]…$/u);
  // However long the text is, naming it takes no time to speak of.
  const start = performance.now();
  for (let i = 0; i < 200; i++) conversationTitle("the quick brown fox ".repeat(5000));
  assert.ok(performance.now() - start < 1000);
});

test("small talk gives its place to the first question that says more", () => {
  assert.equal(chatName("Hi", said("hi", "Hello.", "plan a trip to rome")), "Trip to Rome");
  assert.equal(chatName("Cancel it", said("cancel it", "Done.", "thanks", "Yes.")), "Cancel it");
  assert.equal(chatName("New conversation", said("what is the capital of France")), "Capital of France");
  assert.equal(chatName("New conversation", []), "New conversation");
});

test("a name the owner or the app gave stays, an old raw one is made again", () => {
  const long = "can you please help me plan a trip to denver in the winter with two kids";
  assert.equal(chatName("Our summer", said("hi", "Hello.", "plan a trip to rome")), "Our summer");
  assert.equal(chatName("Reminder", said("remind me to call mom at 5")), "Reminder");
  for (const old of [long.slice(0, 38) + "…", "can you please help me plan a trip to…"])
    assert.equal(chatName(old, said(long)), "Trip to Denver in the winter with two…");
  const kept = decodeConversations(JSON.stringify({ v: CONVERSATION_VERSION, savedAt: new Date(1e12), threads: [
    { id: "a", title: "whats the weather in dallas", messages: said("whats the weather in dallas") }, { id: "b", title: "Our summer", messages: said("hi") }] }));
  assert.deepEqual([kept.problem, ...kept.threads.map(t => t.title)], [null, "Weather in Dallas", "Our summer"]);
  assert.equal(givenTitle("  give me a break "), "Give me a break");
});

test("every place that names a chat uses the one helper", () => {
  assert.ok((app.match(/conversationTitle\(content\)/g) || []).length >= 12);
  assert.ok(!app.includes("slice(0,38)"));
  assert.match(app, /t\.title=givenTitle\(request\.title\)/);
});

test("how long the answer should be is not what a chat is about", () => {
  // Seen in the real app: a chat that began with three sentences about a sister was named "In one sentence".
  for (const [asked, name] of [
    ["My sister Mara lives in Porto and her dog is called Biscuit. I am going to see them in spring. In one sentence, what small gift could I bring her?", "What small gift could I bring her"],
    ["In one sentence, why do leaves change color in autumn?", "Why do leaves change color in autumn"],
    ["In a few words, what is a haiku?", "Haiku"],
    ["Briefly, how does a compass work?", "How does a compass work"],
    ["in 3 sentences explain photosynthesis", "Photosynthesis"],
    // Not a lead-in: the words belong to the question.
    ["In short stories, who is the narrator?", "In short stories, who is the narrator?"],
    ["In one piece, how long is a baguette?", "In one piece, how long is a baguette?"],
  ]) assert.equal(conversationTitle(asked), name, asked);
});
