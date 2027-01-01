import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bareQuestion } from "../ui/bare-question.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 1, 18), says = text => parseQuickRequest(text, NOW, "", [])?.answer ?? "";

test("the question stands in what is said around it", () => {
  for (const [said, bare] of Object.entries({
    "Okay so what's 15% of 80": "what's 15% of 80?", "I have a question. How do I cook rice?": "How do I cook rice?", "Do you know if eggs are bad for you?": "are eggs bad for you?",
    "I was wondering how long paint takes to dry": "how long does paint take to dry?", "Can you tell me what a normal temperature is?": "what is a normal temperature?", "do you know how far the moon is": "how far is the moon?",
    "I don't know how to do CPR": "how do I do CPR?", "I don't know why I can't sleep": "why can't I sleep?", "I wonder if it's safe to eat raw eggs": "is it safe to eat raw eggs?",
    "can you tell me how much water I should drink a day": "how much water should I drink a day?", "Do you know what day of the week it is": "what day of the week is it?", "Hey Athena, I forgot how to boil an egg": "how do I boil an egg?",
    "what's the best way to cook rice": "how do I cook rice?", "What time is it in Tokyo, do you know?": "What time is it in Tokyo?", "and in London, do you know?": "and in London?",
  })) assert.equal(bareQuestion(said), bare, said);
  for (const plain of ["how do I cook rice", "what day is it", "tell me again", "thanks athena", "My dog ate chocolate", "so my sister called", "", "He said \"do you know why\" and left"]) assert.equal(bareQuestion(plain), "", plain);
});
test("what she answers at once she still answers at once when it is said the way people talk", () => {
  const asks = readFileSync(new URL("./everyday/requests.txt", import.meta.url), "utf8").split("\n").filter(line => line.startsWith("quick | ")).map(line => line.slice(8).trim().replace(/\?$/, "")).filter(ask => /^(?:how|what|when|where|why|who|is|are|does|do|should|which)\b/i.test(ask) && !ask.includes(" / ") && says(ask));
  assert.ok(asks.length > 120, String(asks.length));
  for (const say of [ask => `Okay, so ${ask}`, ask => `Um, hey Athena, do you know ${ask}?`, ask => `I have a question. ${ask}?`, ask => `I was wondering, ${ask}`, ask => `${ask} again?`]) {
    const lost = asks.map(say).filter(said => !says(said)); assert.deepEqual(lost, []);
  }
});
test("only the fixed answers hear it that way: a sentence that asks for none goes to her model whole", () => {
  for (const said of ["I don't know what to do with my life", "I wonder what my boss is doing", "do you know what he said to me", "I don't know how to tell her"]) assert.equal(says(said), "", said);
});
test("every tool hears the question too, and nothing that only sounds like one", async () => {
  const { plainOrder } = await import("../ui/run-up.mjs"), { asTyped } = await import("../ui/typing.mjs"), { requests, routeOf } = await import("./everyday/route.mjs"), now = new Date(2026, 11, 22, 13, 5);
  const asks = requests.map(({ ask }) => ask.replace(/\?$/, "")).filter(ask => /^(?:how|what|when|where|why|who|is|are|does|do|did|should|which|will)\b/i.test(ask)).map(ask => ({ ask, route: routeOf(ask, now) })).filter(each => each.route && each.route !== "quick");
  assert.ok(asks.length > 250, String(asks.length));
  for (const say of [ask => `Okay, so ${ask}`, ask => `Um, hey Athena, do you know ${ask}?`, ask => `${ask}, Athena?`]) assert.deepEqual(asks.filter(({ ask, route }) => routeOf(plainOrder(asTyped(say(ask))), now) !== route).map(({ ask }) => say(ask)), []);
  for (const whole of ["I don't know where my life is going", "I wonder what my ex is doing", "do you remember what I told you about the car", "do you know where I parked", "Do you know how to dance", "what was that again?", "can you do it again", "if I work 38 hours at $17.50 an hour how much do I make", "what you doing"]) assert.equal(plainOrder(whole), whole);
});
