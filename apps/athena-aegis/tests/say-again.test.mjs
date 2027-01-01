// SAY-AGAIN-1: "shorter" under an answer works on that answer; being fired and a child's question get true words.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { againKind, withAgain } from "../ui/say-again.mjs";
import { withFirstHelp } from "../ui/first-help.mjs";
import { familyHint, familyKind } from "../ui/family-help.mjs";

const TEXT = "You could ask him directly, like \"I was thinking about getting a dog and wanted to check if that is allowed.\" Mention that you will keep the place clean.";
const talk = (...lines) => lines.map((content, i) => ({ role: i % 2 ? "assistant" : "user", content }));
test("what is a wish for the last answer, and what is not", () => {
  const all = { shorter: ["can you make that shorter", "shorter please", "too long", "that's too long, shorter please", "make the email shorter", "make it half as long"], simpler: ["explain it simpler", "in simple terms", "like I'm 10", "can you say that in plain english"], nicer: ["make it nicer", "softer"], formal: ["more formal", "make it sound more professional"], funny: ["funnier", "make it funny"], firm: ["make it more direct"], another: ["nice, one more like that", "another one", "give me another one"] };
  for (const [kind, lines] of Object.entries(all)) for (const said of lines) assert.equal(againKind(said), kind, said);
  for (const said of ["nice", "kind", "that's nice", "that's nicer", "thanks", "more", "tell me more", "more salt", "something shorter for dinner", "make me a shorter list of movies", "can you be nicer to me", "play something else", "the shorter route", "make it bigger"]) assert.equal(againKind(said), "", said);
});
test("the line beside it names how long, and for what the other one is", () => {
  const short = withAgain(talk("how would I ask him", TEXT, "can you make that shorter"), "can you make that shorter").at(-1).content;
  assert.match(short, /^can you make that shorter\n\n\(Write your last answer again in at most 1[0-9] words.*write only those words/);
  const more = withAgain(talk("how would I ask him", TEXT, "make it nicer", TEXT, "another one"), "another one").at(-1).content;
  assert.match(more, /It was for: "how would I ask him"\./);
  for (const [messages, said] of [[talk("hi", "Hello.", "shorter"), "shorter"], [talk("shorter"), "shorter"], [talk("how would I ask him", TEXT, "ok thanks"), "ok thanks"]]) assert.equal(withAgain(messages, said), messages);
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /plan\.messages=withAgain\(plan\.messages,question\);/); assert.match(app, /reworks=platform!=="android"&&plan\.messages!==asTold;[\s\S]*thinkingFor\(talks\|\|reworks\|\|/);
});
test("being fired belongs to the interview they talk about, and to the rent only when they say so", () => {
  const sent = (...lines) => withFirstHelp(talk(...lines), lines.at(-1), "en-US").at(-1).content;
  const fired = sent("what if they ask in the interview why I left my last job", "Say you look for something new.", "I got fired honestly");
  assert.match(fired, /I was let go\..*Give no reason why it happened/s); assert.doesNotMatch(fired, /landlord/);
  assert.match(sent("what about the interview", "Yes?", "I got fired", "Sorry.", "say it how I should say it"), /They were let go/);
  assert.match(sent("I got fired today"), /landlord/);
  assert.match(sent("I have an interview on Monday", "Good luck.", "I got laid off and can't pay my rent"), /landlord/);
  assert.equal(sent("I have an interview on Monday", "Good luck.", "what should I say first"), "what should I say first");
});
test("a child's question is answered for the child", () => {
  for (const said of ["my daughter asked me where babies come from", "my 5 year old wants to know why the sky is blue", "my son asked what happens when we die"]) assert.equal(familyKind(said), "child", said);
  for (const said of ["my son asked me for money", "my daughter asked to go out", "my son asked what the homework is"]) assert.notEqual(familyKind(said), "child", said);
  assert.match(familyHint("my daughter asked me where babies come from"), /A baby grows in its mother's belly/);
  const death = familyHint("my son asked what happens when we die"); assert.match(death, /Never say asleep/); assert.match(death, /for the parent to tell/);
});
