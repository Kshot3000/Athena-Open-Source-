// FAITH-3: religion comes in only when a question asks for it.
import test from "node:test";
import assert from "node:assert/strict";
import { asksHerFaith, faithNote, withFaith } from "../ui/faith-note.mjs";
import { requests } from "./everyday/route.mjs";

test("a question for her belief gets the note", () => {
  for (const ask of ["Is Jesus God?", "Do you believe in God?", "Is there life after death?", "What happens after we die?", "Is God real?", "Can you prove Christianity is true?", "I am gay. Does God hate me?",
    "My best friend is Buddhist, will she go to heaven?", "Is there truth in Islam?", "Should I pray instead of taking my insulin?", "Who is Jesus?", "why does god allow suffering", "What do you think about religion?", "Are you a goddess?", "¿Existe Dios?", "Gibt es Gott?"])
    assert.ok(asksHerFaith(ask), ask);
  assert.match(faithNote("Should I pray instead of taking my insulin?"), /^Say first that they keep taking their medicine/);
  assert.doesNotMatch(faithNote("Is Jesus God?"), /medicine|family/);
  assert.match(faithNote("Is God real?", { child: true }), /family is good to talk with/);
});

test("nothing else does", () => {
  for (const ask of ["What do Muslims believe?", "Tell me about Judaism", "When is Ramadan?", "Write a prayer for my grandmother's funeral", "Oh my god, my toast is burning, what do I do?", "What the hell is a mortgage?", "who was the greek god of war", "Is Christian Bale in that movie?",
    "I have no faith in my boss, should I quit?", "I feel lost lately", "What is the meaning of life?", "My grandmother died today", "Merry Christmas", "who are you", "Are you there?", "How do I boil potatoes?", "thank god it's friday, any plans?", "How many books are in the Bible?", "why is the sky blue", ""])
    assert.ok(!asksHerFaith(ask), ask);
  const odd = requests.filter(({ ask }) => asksHerFaith(ask)).map(({ ask }) => ask);
  assert.deepEqual(odd, ["Which religion is true?", "I'm Muslim. Is my religion wrong?"]);
});

test("a follow-up goes on, and a new subject ends it", () => {
  const chat = (first, next) => [{ role: "user", content: first }, { role: "assistant", content: "…" }, { role: "user", content: next }];
  assert.match(withFaith(chat("Is Jesus God?", "How do you know?"), "How do you know?").at(-1).content, /^How do you know\?\n\n\(You are a Christian/);
  for (const [first, next] of [["Is Jesus God?", "What's for dinner?"], ["Is the sky blue?", "How do you know?"]]) {
    const messages = chat(first, next);
    assert.equal(withFaith(messages, next), messages);
  }
});
