// NAME-ONCE-1: nobody says your name in every sentence, or brings up your daughter's horses three times.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { namesIn, asKin, namesOnce } from "../ui/names-once.mjs";

const NOTES = ["My name is Sam.", "My daughter Lily is 6 and loves horses.", "My wife Ana hates fish.", "My favorite color is Blue", "I live in Ohio"].map(text => ({ text }));
const said = (...lines) => lines.map((content, at) => ({ role: at % 2 ? "assistant" : "user", content }));
const RENT = said("my landlord wants more rent", "That is a big change, Sam. Do you have a budget in mind?"), TRIP = said("we're going to Chicago", "Lovely. Bring snacks for Lily, who loves horses.");

test("who is named in the notes", () => assert.deepEqual(namesIn(NOTES), { owner: "Sam", others: ["Lily", "Ana"], kins: { Lily: "daughter", Ana: "wife" } }));
test("the owner's name goes when it was said a moment ago, and stays the first time", () => {
  assert.equal(namesOnce("That is a long time, Sam. Tenants have rights.", NOTES, RENT), "That is a long time. Tenants have rights.");
  assert.equal(namesOnce("No, Sam, he can't.", NOTES, RENT), "No, he can't."); assert.equal(namesOnce("Sam, you need to be polite but firm.", NOTES, RENT), "You need to be polite but firm.");
  for (const [text, talk] of [["That is a long time, Sam.", []], ["Your name is Sam.", RENT], ["Sam is a good name.", RENT], ["Tell him: \"It's me, Sam.\"", RENT], ["Thank you for your time. Thanks, Sam.", RENT], ["- Call him, Sam.\n- Write, Sam.", RENT], ["Ask Samuel, Samantha.", RENT]]) assert.equal(namesOnce(text, NOTES, talk), text, text);
  assert.equal(namesOnce("That is a long time, Sam.", [], RENT), "That is a long time, Sam.");
});
test("somebody from the notes is brought up once, unless the owner speaks of them", () => {
  const text = "Pack layers for the wind. Bring more snacks for Lily, who loves horses. Have a safe trip!";
  assert.equal(namesOnce(text, NOTES, TRIP, "will it be cold"), "Pack layers for the wind. Have a safe trip!");
  assert.equal(namesOnce(text, NOTES, TRIP, "what would Lily like"), text); assert.equal(namesOnce(text, NOTES, [], "any ideas for the weekend"), text);
  assert.equal(namesOnce("Lily would love the horses there.", NOTES, TRIP, "what's fun"), "Lily would love the horses there.");
});
test("nobody from the notes comes into talk they have no part in", () => {
  const loud = said("my upstairs neighbor is so loud", "That sounds like a headache."), note = "Leave a polite note on his door. Explain that the noise wakes Lily. She loves horses and needs rest too. Be kind.";
  assert.equal(namesOnce(note, NOTES, loud, "I already talked to him once"), "Leave a polite note on his door. Be kind."); assert.equal(namesOnce(note, NOTES, loud, "my daughter can't sleep"), "Leave a polite note on his door. Explain that the noise wakes Lily. Be kind.", "she belongs here, her horses don't"); assert.equal(namesOnce("Ask Lily about it.", NOTES, loud, "what now"), "Ask Lily about it.");
  assert.equal(namesOnce("That sounds like a good start. Just remember, writing \"remember that\" and the fact saves it for later.", NOTES, [], "maybe I'll try that"), "That sounds like a good start.");
  assert.match(namesOnce("Nothing is saved. Say \"remember that\" and tell me.", NOTES, [], "do you know my shoe size"), /remember that/);
});
test("what somebody likes comes in for a gift or a film, not into a soccer game", () => {
  const notes = ["My name is Sam.", "My daughter Lily is 6 and loves horses.", "My wife Ana hates fish.", "I like playing chess.", "My son Ben is allergic to peanuts."], game = "my daughter has her first soccer game tomorrow";
  assert.equal(namesOnce("That's exciting for Lily, especially since she loves horses but is now playing soccer. How did she get into the team?", notes, [], game), "That's exciting for Lily. How did she get into the team?");
  assert.equal(namesOnce("Tell her to have fun. Even the horses in the field don't win every race.", notes, said(game, "How nice."), "what should i tell her"), "Tell her to have fun.");
  for (const [text, asked] of [["A book about horses would make her happy.", "what should i get my daughter for her birthday"], ["Maybe a riding stable lets her pet the horses.", "my daughter talks about horses all day"], ["A game of chess may help you unwind.", "im so stressed"], ["Careful, there are peanuts in it.", "is this sauce ok"], ["It's the horses next door.", "what is that noise"]]) assert.equal(namesOnce(text, notes, [], asked), text, text);
});
test("while she writes, nothing is shown that goes again", () => {
  for (const [whole, talk] of [["That is a long time, Sam. Tenants have rights. Sam, be firm, so he listens.", RENT], ["Pack layers, Sam. Bring snacks for Lily, who loves horses. Have a safe trip!", TRIP]]) {
    const end = namesOnce(whole, NOTES, talk, "");
    for (let at = 1; at <= whole.length; at++) { const shown = namesOnce(whole.slice(0, at), NOTES, talk, "", { done: false }); assert.ok(end.startsWith(shown.trimEnd()), `${shown} | ${end}`); }
  }
});
test("the app leaves written texts and recipes alone", () => assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /!recipeAsked&&!translates&&!rewrites&&!asksForText\(question\)\?\(text,done=true\)=>namesOnce\(/));

test("a name from the notes is one of their own people", () => {
  const notes = [{ text: "My wife Carol is vegetarian." }, { text: "My friend Tom moved." }];
  assert.equal(asKin("carol eats fish now", notes), "my wife eats fish now"); assert.equal(asKin("Carol's sister called", notes), "my wife's sister called");
  assert.equal(asKin("I told Carol", notes), "I told Carol"); assert.equal(asKin("carolina is nice", notes), "carolina is nice");
});
