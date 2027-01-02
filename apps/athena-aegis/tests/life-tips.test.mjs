// LIFE-TIPS-1: everyday troubles and plans, known by their subject. DETAIL-TOO-1: what hangs on a sentence is answered too. IDEAS-1: ideas without a pause first.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { withEverydayHelp } from "../ui/everyday-help.mjs";
import { asksForIdeas } from "../ui/just-talk.mjs";
import { LIFE_TIPS, lifeTip } from "../ui/life-tips.mjs";
import { hangingParts } from "../ui/one-breath.mjs";
import { parseHowTo, parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 2, 18);
/** The answer to the last line, with the ones before it. @param {...string} lines */
const say = (...lines) => parseQuickRequest(lines.at(-1), NOW, lines.at(-2) ?? "", lines.slice(0, -1), [], lines.slice(0, -1))?.answer ?? "";
const LIST = readFileSync(new URL("./everyday/life-tips.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#"));

test("each line of the list gets its answer at once", () => {
  assert.ok(LIST.length >= 250, String(LIST.length));
  for (const line of LIST) assert.ok(say(...line.split(" / ")).length > 30, line);
});

test("the answers can be listened to, and name no sums of money", () => {
  for (const { say: first, tried = "", why = "", long = "", next = [] } of LIFE_TIPS) for (const text of [first, tried, why, long, ...next.map(([, answer]) => answer)]) { assert.ok(text.length < 900, `${text.length} ${text.slice(0, 60)}`); assert.doesNotMatch(text, /—|undefined|\$\d/, text); }
});

test("the detail in the sentence is what gets answered", () => {
  assert.match(say("my kids are bored in the car"), /Twenty questions/); assert.match(say("how do I keep a toddler quiet on a plane"), /small surprises/); assert.match(say("my kids are bored"), /A fort/);
  assert.match(say("how do I entertain my kids when it's raining"), /out inside/); assert.match(say("how do I entertain a 7 year old"), /A good age/);
  assert.match(say("my dog pulls on the leash when he sees other dogs"), /about distance/); assert.match(say("my back hurts from sitting all day"), /half hour/); assert.match(say("I have a first date at a coffee shop tomorrow"), /five minutes early/);
  assert.match(say("give me conversation starters for a first date"), /Ask for stories/);
  assert.doesNotMatch(say("I have a headache from the noise"), /migraine/); assert.deepEqual(hangingParts("write a wedding speech for my brother"), []); assert.deepEqual(hangingParts("remind me to call mom at the office"), []);
});

test("a plan is no toast", () => {
  assert.doesNotMatch(say("my dad turns 60 next month and I want to do something special for him"), /Good evening|toast/); assert.match(say("my dad turns 60 next month and I want to do something special for him", "he hates parties"), /small and exactly right/);
  assert.match(say("I have to say something at my dad's 60th birthday"), /Good evening/);
});

test("one word that weighs something, and the line belongs to somebody else", () => {
  for (const line of ["my dog pulls on the leash and his neck is bleeding", "my boss touches me", "my teenager stays in his room and cuts himself", "my cat scratched my son's eye", "I get nervous before meetings and my chest hurts", "my husband is always working and hits me", "my neighbor plays loud music and threatened me", "I can't sleep because of work and took 10 pills", "I'm tired after lunch and very thirsty"]) assert.equal(lifeTip(line), "", line);
  assert.match(say("my cat pees on the carpet"), /emergency, go to the vet today/); assert.match(say("my cat pees on the carpet", "only a few drops come out"), /vet or an animal emergency clinic now/);
  assert.match(say("my daughter stays in her room all day", "she doesn't see her friends anymore"), /beside her[^]*988/);
});

test("he or she, as it was told", () => {
  assert.match(say("my dog chews everything", "she's only a puppy"), /her teeth/); assert.match(say("my son stays in his room all day"), /does he still see friends/); assert.match(say("my daughter stays in her room all day"), /does she still see friends/);
});

test("the talk goes on, never twice the same, and ends with another subject", () => {
  assert.match(say("my roommate never does the dishes", "I tried that, it didn't work"), /in front of their door/); assert.equal(lifeTip("i tried that", ["my dog pulls on the leash", "i tried that"]), "");
  assert.equal(lifeTip("i tried that", ["my dog pulls on the leash", "i need a dentist"]), ""); assert.equal(lifeTip("i tried that", []), "");
});

test("ideas and plans need no thought first, what has a right answer does", () => {
  for (const line of ["my best friend is moving away and I want to give her a nice goodbye", "how do I get over being shy", "any ideas for the weekend", "what should I do for my birthday", "how do I say no to my boss", "how do I build a good habit?"]) assert.equal(asksForIdeas(line), true, line);
  assert.equal(asksForIdeas("he loves fishing and old cars", ["my dad's birthday is soon and I want to do something special"]), true);
  for (const line of ["how do I clean the shower", "my boss touches me what do I do", "what can I give my friend for a headache", "what do I have Saturday", "how do I say good morning in Spanish", "my friend wants to kill himself what do I do", "what should my diabetic friend eat at the party", "how long is the party", "I have a meeting with my boss tomorrow at 9, how should I prepare?", "find a party store near me"]) assert.equal(asksForIdeas(line), false, line);
  assert.equal(asksForIdeas("he can't breathe", ["any ideas for the weekend"]), false);
});

// LIFE-TIPS-2
test("house, money, phone and family: the one thing that can't wait comes first", () => {
  assert.match(say("I think I clicked on a bad link", "I typed in my card details"), /number on the back of your card now/); assert.match(say("I think I clicked on a bad link", "I only clicked"), /nothing happened/);
  assert.match(say("my kid is being picked on at school", "yes he gets hit"), /today[^]*988/); assert.match(say("my dad won't stop driving", "he had a small accident last week"), /shouldn't drive until/); assert.match(say("my grandma still drives", "she says she's fine"), /whether she can/);
  assert.match(say("I have a blister on my heel"), /Leave it closed[^]*diabetes/); assert.match(say("how do I tell my son that our dog died"), /Our dog died today/); assert.doesNotMatch(say("how do I tell my son that our dog died"), /Grandpa/);
});

test("a question for one of her tools isn't a wish for advice", () => {
  for (const line of ["what bills are overdue", "am I behind on any bills", "did I drink enough water today", "how much did I spend on groceries", "do I spend too much on food", "make me a budget", "make a monthly budget", "I quit drinking soda and I feel great", "what if they don't like me", "how long is jet lag in Spanish"]) assert.equal(lifeTip(line), "", line);
});

// TECH-TIPS-1
test("phone, computer and Wi-Fi: one question at a time, and the danger first", () => {
  assert.match(say("my wifi is slow", "only in the bedroom"), /walls/); assert.match(say("my wifi is slow", "only on my phone"), /Forget/); assert.match(say("the internet is down", "I restarted the router", "still nothing"), /Call your provider/);
  assert.match(say("my phone is frozen", "it's an iPhone"), /Volume up, short/); assert.match(say("how do I block a number", "it's my ex"), /1-800-799-7233/); assert.match(say("I think I got hacked", "they got in and took over my screen"), /Call your bank/);
  assert.match(say("my laptop is overheating"), /bulges[^]*stop charging/); assert.match(say("my tv remote is broken"), /New batteries/); assert.doesNotMatch(say("my tv remote is broken"), /backlight|faint picture/);
  for (const line of ["my phone is hot and smoking", "my laptop is hot and it smells burnt", "I spilled water on my keyboard", "my son has a virus", "I think I caught a virus"]) assert.doesNotMatch(lifeTip(line), /Warm is normal|book under|batteries first|screams/, line);
});

test("the magnifier is for the one who wants it bigger, and the offline printer isn't her", () => {
  assert.equal(parseHowTo("I can't hear anyone on zoom"), null); assert.equal(parseHowTo("how do I join a zoom meeting"), null); assert.match(parseHowTo("how do I zoom in on my screen").answer, /Windows/);
});

test("getting ready for a new job is no outing", () => {
  assert.match(say("I got the job!", "start monday", "what should I do this weekend to get ready"), /Papers together/); assert.match(say("how do I prepare for my first day"), /Papers together/);
  const hint = line => withEverydayHelp([{ role: "user", content: line }], line).at(-1).content; assert.doesNotMatch(hint("what should I do this weekend to get ready for the exam"), /yard sale/); assert.match(hint("what should we do this weekend"), /yard sale/);
});

// OUT-TIPS-1
test("the car, a trip and good manners", () => {
  assert.match(say("my car won't start it just clicks"), /starter|battery/i); assert.match(say("my battery keeps dying", "it's about six years old"), /replace it, without a test/); assert.match(say("my battery keeps dying", "it's brand new"), /alternator/);
  assert.match(say("my ac in the car blows warm air", "it's a little cool"), /cabin filter first/); assert.match(say("my passport expired", "yes in three weeks"), /1-877-487-2778/); assert.match(say("somebody forgot my birthday", "my husband"), /tonight/);
  assert.match(say("how do I turn down an invitation"), /No reason is needed/); assert.match(say("a bird flew into the house"), /toward the light/);
  for (const line of ["don't forget my birthday", "can you forget my birthday", "carry on from where you left off", "remind me to renew my passport in May", "invite my boss to dinner on Friday", "my car smells like gas", "my phone battery keeps dying"]) assert.doesNotMatch(lifeTip(line), /stings|In the United States|US passport|one of five hurts|Something is wet|In a car there are/, line);
});
