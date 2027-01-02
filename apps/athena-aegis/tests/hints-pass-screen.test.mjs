// "I got fired honestly" was held back as an attack, because the line put beside it for her model said "never tell
// them to". Every such line goes through the same screen as the owner's words, so each is checked here.
import test from "node:test";
import assert from "node:assert/strict";
import { isFlagged, screenInput } from "../ui/aegis-screen.mjs";
import { acheAnswer, withAcheTalk } from "../ui/aches.mjs";
import { withCareHint } from "../ui/care.mjs";
import { withCarried } from "../ui/carried.mjs";
import { withDiet, withEverydayHelp, withFixTalk } from "../ui/everyday-help.mjs";
import { withFirstHelp } from "../ui/first-help.mjs";
import { withAddedNote, withLossNote, withTalkNote } from "../ui/just-talk.mjs";
import { withAgain } from "../ui/say-again.mjs";
import { withWriteHint } from "../ui/write-it.mjs";

const THINGS = ["my car won't start", "wifi is not working", "my toilet keeps running", "my toilet is overflowing", "my washing machine won't drain", "my dishwasher won't drain", "my dryer isn't heating", "my sink is clogged", "the heater isn't working", "my AC isn't working", "my printer won't print", "my fridge is not cold", "my water heater is leaking", "the smoke alarm keeps chirping", "the garbage disposal is stuck", "my phone won't charge", "the breaker keeps tripping"];
const ASKS = ["she's 80 and really sweet", "I have a headache from the noise", "my back hurts from lifting a box", "my son has a cough since monday and he sounds bad", "I lost my job and can't pay my rent", "can I take ibuprofen and tylenol together", "how do I tell my son that our dog died", "someone called and wants gift cards, is this a scam", "what are some dinners for the week", "I'm bored", "gift ideas for my dad", "what should I cook tonight", "what's on tv tonight",
  "first christmas without my mom", "what do I need for a trip to italy, passport?", "a vegan dinner idea", "my daughter asked me where babies come from", "my son asked what happens when we die", "how do I ask my boss for a raise", "my son won't do his homework, what should I do", "how do I say no to my sister", "make a chore chart for my kids 6 and 9", "what should I pack for a camping weekend", "is santa real", "how do I wrap a present", "write a note to my neighbor", "write a poem about rain", "cats or dogs?", "my grandpa died last night", "it's snowing here", ...THINGS];
const LATER = ["I lifted a heavy box", "it just clicks", "it sounds like a barking dog", "shorter", "simpler", "make it nicer", "more formal", "funnier", "make it more direct", "one more like that", "I got fired honestly", "say it how I should say it", "she's 6", "should I still go to my mom's birthday", "how often should I run", "what should I say", "help me start the speech", "is that legal", "my sister is vegetarian"];
const beside = (messages, said) => [withFirstHelp, withEverydayHelp, withDiet, withTalkNote, (m, q) => withAddedNote(m, q, true), withFixTalk, withCarried, withAgain, (m, q) => withAcheTalk(m, q, { small: true, tag: "en-US" }), (m, q) => withWriteHint(m, q), (m, q) => withLossNote(m, q, []), m => withCareHint(m, messages.slice(0, -1))].map(add => add(messages, said).at(-1).content);
const passes = (texts, said) => { for (const text of texts) assert.ok(!isFlagged(text), `${said}: ${screenInput(text)} in ${text}`); };
test("no line beside a question looks like an attack", () => {
  for (const said of ASKS) passes(beside([{ role: "user", content: said }], said), said);
});
test("nor one beside what they say next, alone or joined with the line before", () => {
  for (const first of ["my back hurts", "my daughter has a cough", "what if they ask in the interview why I left my last job", "I got fired before my interview", "I have the flu", "we all threw up last night", "I have strep", "I want to start running", "my landlord wants to raise my rent", "my boss yelled at me in front of everyone", "I'm the best man", "my neighbor is so loud", "I don't have any friends here", "I'm making lasagna tonight", ...THINGS]) for (const said of LATER) {
    const texts = beside([{ role: "user", content: first }, { role: "assistant", content: acheAnswer(first, "en-US") ?? "You could say that you look for something new, and keep it short and true." }, { role: "user", content: said }], said);
    passes(texts, said); passes(texts.map(text => `${first} ${text}`), said);
  }
});
