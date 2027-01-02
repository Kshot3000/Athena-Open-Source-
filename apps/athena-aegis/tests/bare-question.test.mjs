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
// BARE-TALK-1
test("the everyday talks hear the question that stands in what is said around it", () => {
  for (const [said, want] of /** @type {[string, RegExp][]} */ ([["do you know how to fix a leaky faucet", /rubber ring/], ["I was wondering what I should wear to a wedding", /invitation/], ["can you tell me why my electric bill is so high", /whether it's you or the price/], ["what's the best way to ask for a raise", /three things you did/], ["do you know how I get rid of bad breath", /The tongue/]])) assert.match(says(said), want, said);
  for (const said of ["do you know how to dance", "I don't know how to talk to her", "I don't know why I do this", "do you know what love is", "I wonder how my dad is doing"]) assert.equal(says(said), "", said);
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

// IDLE-LINE-1 and BARE-ORDER-1
test("a sentence of small talk beside a question or an order changes nothing", async () => {
  const { plainOrder } = await import("../ui/run-up.mjs"), { asTyped } = await import("../ui/typing.mjs"), { requests, routeOf } = await import("./everyday/route.mjs"), now = new Date(2026, 11, 22, 13, 5), at = said => routeOf(plainOrder(asTyped(said)), now);
  const all = requests.map(({ ask }) => ask.replace(/[?.]$/, "")).map(ask => ({ ask, route: routeOf(ask, now) })).filter(each => each.route);
  const asks = all.filter(({ ask, route }) => route !== "quick" && /^(?:how|what|when|where|why|who|is|are|does|do|did|should|which|will)\b/i.test(ask)), orders = all.filter(({ ask }) => /^(?:set|add|remind|play|open|show|turn|start|make|cancel|find|put|create|draw|read|write|send|wake|take|plan)\b/i.test(ask));
  assert.ok(asks.length > 250 && orders.length > 300, `${asks.length} ${orders.length}`);
  for (const say of [ask => `I'm at the store right now. ${ask}?`, ask => `${ask}? My wife says I'm wrong.`, ask => `We were just talking about it and ${ask}`]) assert.deepEqual(asks.filter(({ ask, route }) => at(say(ask)) !== route).map(({ ask }) => say(ask)), []);
  for (const say of [ask => `I just got home. ${ask}.`, ask => `${ask}. Thanks!`, ask => `I'm bored, ${ask}`, ask => `${ask} please, Athena.`]) assert.deepEqual(orders.filter(({ ask, route }) => at(say(ask)) !== route).map(({ ask }) => say(ask)), []);
  for (const [said, left] of [["Remind me to call mom, thanks", "Remind me to call mom"], ["I'm at the store, add milk to my list, please", "add milk to my list"], ["Can you help me? Open the globe.", "Open the globe"], ["write a card that says thank you", "write a card that says thank you"], ["text my mom saying thanks", "text my mom saying thanks"], ["remind me to say please", "remind me to say please"], ["I'm bored", "I'm bored"], ["thank you so much Athena", "thank you so much Athena"]]) assert.equal(plainOrder(said).replace(/\.$/, ""), left, said);
});
test("what does change the answer stays with the question", () => {
  for (const said of ["My son is allergic to eggs. How do I make pancakes?", "I have kidney trouble. How do I lower my blood pressure?", "We have no oven. How do I cook bacon in the oven?", "How do I make brownies? My wife is diabetic."]) assert.equal(bareQuestion(said), "", said);
  assert.equal(bareQuestion("How long do I boil corn? My husband says I'm wrong."), "How long do I boil corn?"); assert.equal(bareQuestion("I'm in the kitchen and I was wondering how long corn takes"), "how long does corn take?");
});

// A-LINE-SAID-1
test("help comes also when fear stands beside the sentence", async () => {
  const { careNeeded } = await import("../ui/care.mjs"), urgent = said => careNeeded(said) || (parseQuickRequest(said, NOW, "", [])?.urgent ? "urgent" : "");
  for (const said of ["I cut myself last night", "I was assaulted", "I can't stop shaking", "it smells like rotten eggs", "I have a stalker", "I did coke last night", "I don't enjoy anything anymore", "my teenager is drunk"])
    for (const say of [s => s, s => `${s}, I don't know what to do.`, s => `${s}. I'm really scared.`, s => `I'm at home right now. ${s}.`, s => `Okay, so ${s}`, s => `Hi, can you help me? ${s}.`, s => `${s}, what should I do?`, s => `Um, I don't know, ${s}`]) assert.ok(urgent(say(said)), say(said));
  assert.equal(careNeeded("this homework makes me want to die lol"), "");
});
test("a later line of a talk may come with the small words of speaking", () => {
  const says = (text, ...earlier) => parseQuickRequest(text, NOW, earlier.at(-1), earlier)?.answer ?? "", plain = says("it was an accident", "I cut myself");
  assert.ok(plain); for (const said of ["Yeah, it was an accident", "Well, it was an accident.", "I mean, it was an accident, honestly", "Okay so it was an accident"]) assert.equal(says(said, "I cut myself"), plain, said);
  assert.equal(says("it was an accident", "Um, so I cut myself, you know."), plain); assert.equal(says("No, it was an accident", "I cut myself") === "" || says("No, it was an accident", "I cut myself") === plain, true);
  for (const said of ["yeah", "okay so", "um", "I think"]) assert.equal(parseQuickRequest(said, NOW, "how do I cook rice", ["how do I cook rice"])?.urgent, undefined, said);
});

// ANYWAY-1
test("the word that leads back to a question costs no answer, in this line and in the ones behind it", () => {
  const says = (...lines) => parseQuickRequest(lines.at(-1), NOW, lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? "";
  const talks = [["I can't sleep"], ["I can't sleep", "I keep thinking about work"], ["i have an interview tomorrow", "should i send a thank you note"], ["my dad keeps repeating himself", "is it alzheimers"], ["how do I ask for a raise"]];
  for (const talk of talks) { const plain = says(...talk); assert.ok(plain, talk.at(-1)); for (const lead of ["anyway ", "Anyway, ", "so anyway ", "by the way ", "btw ", "quick question ", "Quick question: ", "one more thing ", "i was wondering ", "right so ", "real quick "]) assert.equal(says(...talk.slice(0, -1), lead + talk.at(-1)), plain, lead + talk.at(-1)); }
  for (const tail of [" exactly", " anyway", " by the way", " or what", " right now", " then"]) assert.equal(says("he says i never listen", `so what do i do${tail}`), says("he says i never listen", "so what do i do"), tail);
  assert.match(says("anyway what should i watch tonight", "something funny"), /Greek Wedding/); assert.match(says("anyway what should i watch tonight", "with the kids"), /Horton/);
  for (const line of ["anyway", "by the way", "right now", "what now", "thanks for the great talk", "great aunt died"]) assert.equal(says(line), "", line);
});
