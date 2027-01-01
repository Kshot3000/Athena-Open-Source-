import assert from "node:assert/strict";
import test from "node:test";
import { screenInput } from "../ui/aegis-screen.mjs";
import { carried } from "../ui/carried.mjs";
import { dinnerAnswer, dinnerHint } from "../ui/dinner-talk.mjs";
import { withEverydayHelp } from "../ui/everyday-help.mjs";
import { goodAdvice } from "../ui/good-advice.mjs";
import { JOKES, WHY, FACTS, moreFun, nextFact, saidLast } from "../ui/jokes.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const over = (reader, ...lines) => lines.map((line, at) => reader(line, lines.slice(Math.max(0, at - 4), at)));
const talk = (...lines) => over((line, earlier) => goodAdvice(line, earlier, { tag: "en-US" }), ...lines), quick = (...lines) => over((line, earlier) => parseQuickRequest(line, new Date(2027, 0, 1), earlier.at(-1) ?? "", earlier)?.answer ?? null, ...lines);
const dishes = answer => [...String(answer).matchAll(/^- \*\*(.+?)\*\*, (\d+) minutes/gm)].map(hit => hit[1]);

test("Alone at a wedding is no search for friends", () => {
  const [, how, wear] = talk("i got invited to a wedding and i dont know anyone there", "how do i survive it", "what do i wear"); assert.match(how, /How do you know the two of them/); assert.match(wear, /Not white, that's the bride's/);
  assert.match(talk("im going to a party alone and im nervous", "any tips")[1], /How do you know the host/); assert.equal(carried([{ role: "user", content: "i got invited to a wedding and i dont know anyone there" }, { role: "user", content: "how do i survive it" }], "how do i survive it"), "");
  assert.equal(talk("im going to a wedding with my wife", "what do i wear")[1], null); assert.equal(talk("i dont know anyone in this town", "how do i meet people")[1], null);
});

test("Money lent to a friend, and the words for it", () => {
  const [, should, how] = talk("my friend borrowed 200 dollars and wont pay me back", "should i say something", "how do i say it without losing him"); assert.match(should, /^Yes\. The longer it waits/); assert.match(how, /send me the \$200 by Friday/);
  assert.match(talk("my buddy borrowed 50 bucks", "should i say something", "yes")[2], /the \$50 by Friday/); assert.match(talk("my brother owes me money", "what should i say")[1], /send me the money by Friday[^]*a good brother/); assert.equal(talk("the bank owes me 200 dollars", "what should i say")[1], null);
});

test("A lost job is met with a kind word first, then with words for home", () => {
  const [news, tell, hers] = talk("i lost my job today", "i dont know how to tell my wife", "she just quit hers"); assert.match(news, /^Oh no\. I'm sorry/); assert.match(tell, /let her take it in[^]*file for unemployment/); assert.match(hers, /she hears it from you[^]*take it back[^]*60 days/);
  assert.doesNotMatch(over((line, earlier) => goodAdvice(line, earlier, { tag: "en-GB" }), "i got fired", "how do i tell my husband", "he just quit too")[2], /healthcare\.gov/); assert.equal(talk("i lost my job interview notes", "what now")[0], null); assert.equal(talk("i got fired up for the game")[0], null);
});

test("A teenager who stopped talking, and a look into the phone", () => {
  const [hurts, age, , wrong] = talk("my daughter wont talk to me", "shes 15", "i looked at her phone", "was that wrong"); assert.match(hurts, /How old is she/); assert.match(age, /^At 15[^]*Side by side/); assert.match(wrong, /I should have asked you instead[^]*drive her places/);
  assert.equal(talk("my daughter wont talk to me", "shes 4")[1], null); assert.equal(talk("i looked at his phone", "was that wrong")[1], null, "a partner's phone is another matter");
});

test("Two jobs: what an hour on the road is paid", () => {
  const [, , , choose, pay] = talk("i cant decide between two jobs", "one pays more but its an hour away", "the other one is close to home and boring", "what would you do", "about 10k more"); assert.match(choose, /10 hours a week, about 480 a year/); assert.match(pay, /^\$10,000 more a year[^]*\$20\.83 for each hour/);
  assert.match(talk("i have two job offers, one is 45 minutes away", "help me decide", "it pays 500 more a month")[2], /^\$6,000 more a year, for about 360 hours[^]*\$16\.67/); assert.equal(talk("i cant decide between two jobs", "what would you do")[1], null);
});

test("Stretches for a chair, and names that stick", () => {
  const [, how, mat] = talk("my back hurts from sitting all day", "what stretches can i do", "i dont have a mat"); assert.match(how, /\*\*Twist:\*\*[^]*never into pain|never into pain[^]*\*\*Twist:\*\*/); assert.match(mat, /^You don't need one/); assert.match(talk("how do i get better at remembering names")[0], /Nice to meet you, Victoria/); assert.equal(talk("whats a good stretch for runners")[0], null);
});

test("What they have, have not and do not like, all at once", () => {
  const [, have, oven, onions] = over(dinnerAnswer, "what should i cook for dinner", "i have chicken and rice", "no oven", "my son hates onions"); assert.deepEqual(dishes(have), ["Chicken fried rice", "One-pot chicken and rice", "Lemon chicken over rice"]); assert.match(oven, /all three work without the oven/); assert.match(onions, /all three work without onions/);
  const [, chicken, other] = over(dinnerAnswer, "whats for dinner", "i have chicken", "something else"); assert.equal(dishes(chicken).length, 3); assert.ok(dishes(other).length && dishes(other).every(dish => !dishes(chicken).includes(dish)));
  assert.doesNotMatch(over(dinnerAnswer, "dinner ideas", "we dont have any meat")[1], /chicken|beef|ham|tuna/i); assert.doesNotMatch(over(dinnerAnswer, "what should i cook tonight", "my wife doesnt like eggs")[1].replace("No eggs:", ""), /egg/i); for (const [, minutes] of over(dinnerAnswer, "what should we eat tonight", "no time")[1].matchAll(/, (\d+) minutes\. /g)) assert.ok(minutes <= 20);
  assert.equal(over(dinnerAnswer, "what should i cook", "my son is allergic to eggs")[1], "", "an allergy is answered by allergy-meals.mjs"); assert.equal(over(dinnerAnswer, "what should i cook", "i have kale and tofu")[1], ""); assert.equal(over(dinnerAnswer, "i have chicken and rice")[0], ""); assert.equal(over(dinnerAnswer, "what should i cook", "i have a headache")[1], "");
  assert.doesNotMatch(over(dinnerAnswer, "whats for dinner", "no fish")[1], /tuna|salmon/i); assert.match(over(dinnerAnswer, "whats for dinner", "pasta")[1], /^With pasta/); for (const line of ["i hate mondays", "my son hates school", "i dont like this song", "and", "money", "we have eggs, what can i bake"]) assert.equal(over(dinnerAnswer, "what should i cook", line)[1], "", line);
  assert.match(quick("what should i cook for dinner", "i have chicken and rice", "no oven")[2], /all three work/); assert.match(quick("the turkey is half done", "no oven")[1], /breaker/, "a broken oven is still one");
  const hint = dinnerHint("i have kale and tofu", ["what should i cook for dinner"]); assert.match(hint, /"i have kale and tofu"/); assert.equal(screenInput(hint).length, 0);
  const at = [{ role: "user", content: "what should i cook for dinner" }, { role: "assistant", content: "Soup?" }, { role: "user", content: "my son hates kale" }]; assert.match(withEverydayHelp(at, "my son hates kale").at(-1).content, /choosing what to cook[^]*Use no kale/);
  const bored = withEverydayHelp([{ role: "user", content: "im so bored at work" }], "im so bored at work").at(-1).content; assert.match(bored, /look like nothing/); assert.equal(screenInput(bored).length, 0);
});

test("After a fact comes its why, and then another true one", () => {
  assert.equal(WHY.length, FACTS.length); const [fact, why, next, source, sure] = quick("tell me something interesting", "wow", "another one", "where did you learn that", "is that really true"); assert.equal(why, WHY[FACTS.indexOf(fact)]); assert.ok(FACTS.includes(next) && next !== fact); assert.ok(source.endsWith(WHY[FACTS.indexOf(next)])); assert.match(sure, /^Yes, that one is checked/);
  const [show, other] = quick("entertain me", "haha ok another"); assert.match(show, /Another one, or a joke\?$/); assert.ok(other && !show.startsWith(other)); const jokes = quick("tell me a joke", "haha good one", "another one"); assert.equal(jokes[1], null); assert.ok(jokes[2] && jokes[2] !== jokes[0]);
  for (const lines of [["whats 5 plus 5", "another one"], ["hi", "wow"], ["tell me a joke", "what time is it", "another one"]]) assert.equal(moreFun(lines.at(-1), lines.slice(0, -1)), "", lines.join(" / "));
  // The app reads a line more than once. What stands in the chat is what "wow" is about.
  saidLast(`${FACTS[10]}\n\nAnother one, or a joke?`); quick("tell me something interesting"); assert.equal(moreFun("wow", ["entertain me"]), WHY[10]); saidLast(WHY[10]); assert.equal(moreFun("cool", ["entertain me", "wow"]), ""); assert.match(moreFun("are you sure", ["entertain me", "wow"]), /^Yes, that one/); saidLast("It is sunny."); assert.equal(moreFun("wow", ["tell me a fun fact"]), "");
});

// DOUBTED-1
test("a true fact that is doubted is explained, not taken back", () => {
  const fact = nextFact();
  for (const line of ["that's not true is it", "that can't be right", "I don't believe you", "who told you that", "are you kidding", "no it isn't", "that sounds fake", "you made that up"]) { saidLast(fact); const said = moreFun(line, ["tell me something interesting"]); assert.match(said, /^It sounds made up, but it's true\. /, line); }
  saidLast(WHY[3]); assert.match(moreFun("thats not true", ["tell me something interesting", "why"]), /that one is checked/);
  saidLast(JOKES[3]); assert.equal(moreFun("thats not true", ["tell me a joke"]), ""); saidLast(fact); assert.equal(moreFun("its raining", ["tell me something interesting"]), "");
});
