// SPOKEN-2: what people say aloud around an order, and what they only say in passing.
import test from "node:test";
import assert from "node:assert/strict";
import { asSaid } from "../ui/spoken.mjs";
import { asideSaid, nodSaid } from "../ui/passing.mjs";
import { asTyped } from "../ui/typing.mjs";
import { plainOrder } from "../ui/run-up.mjs";
import { parseAppRequest } from "../ui/app-asks.mjs";
import { parseVoiceAsk } from "../ui/voice-asks.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { routeOf } from "./everyday/route.mjs";

const heard = said => plainOrder(asTyped(said));
test("the order is found behind what is said around it", () => {
  for (const [said, want] of [["You know what, cancel the timer.", "cancel the timer."], ["Actually, can you cancel the timer?", "cancel the timer"], ["Oh wait, one more thing, add cheese to my list.", "add cheese to my list."], ["While you're at it, add butter to the list.", "add butter to the list."], ["Yeah so remind me at three to get the kids.", "remind me at three to get the kids."],
    ["Remind me in twenty, twenty five minutes to check the oven.", "Remind me in twenty five minutes to check the oven."], ["Add milk and, what else, eggs to my shopping list.", "Add milk and eggs to my shopping list."], ["Set a timer for twenty minutes, would you?", "Set a timer for twenty minutes"], ["Set a timer, um, for the eggs, seven minutes.", "Set a timer for the eggs, seven minutes."],
    ["Could you maybe, I don't know, set a timer for twenty minutes?", "set a timer for twenty minutes"], ["Can you tell me what the weather is gonna be like tomorrow?", "What's the weather like tomorrow?"], ["Uh, what's the, what was it, the capital of Peru?", "What's the capital of Peru?"], ["Add eggs to my list. Scratch that, add milk to my list.", "Add milk to my list."]]) assert.equal(heard(said).toLowerCase(), want.toLowerCase(), said);
  assert.match(heard("Okay so, I need to, uh, add milk and eggs and, oh, bread to my shopping list."), /^add milk and eggs and bread to my shopping list/i);
  for (const [said, route] of [["You know what, cancel the timer.", "reminder"], ["Okay so, I need to, uh, add milk and eggs and, oh, bread to my shopping list.", "list"], ["I need milk and eggs on my shopping list", "list"], ["Tell me what the weather will be like tomorrow", "now"]]) assert.equal(routeOf(heard(said)), route, said);
});
test("what is taken back is not done", () => {
  for (const said of ["Add eggs to my list. Scratch that, we have eggs.", "Set a timer for ten minutes. No wait, never mind.", "Remind me to call Bob, oh, forget it."]) assert.equal(asSaid(said).toLowerCase(), "never mind", said);
  for (const said of ["Come on Monday. Scratch that. Come on Tuesday.", "I told him to forget it.", "We need milk, put it on my shopping list"]) assert.equal(asSaid(said), said);
});
test("said in passing: an answer at once, and only for the whole sentence", () => {
  for (const [said, want] of [["Uh, never mind.", /come back to it/], ["forget it", /come back to it/], ["Hold on a second.", /^Take your time\.$/], ["let me think", /^Take your time/], ["That's enough, thanks.", /^You're welcome\.$/], ["shh", /^All right\.$/]]) { assert.match(asideSaid(said), want, said); assert.match(parseQuickRequest(heard(said), new Date(), "", ["hi"]).answer, want, said); }
  for (const said of ["never mind the weather, what about the news", "nothing works", "hold on to your dreams", "forget it happened", "is that enough sugar", "quiet hobbies", "one minute plank tips"]) assert.equal(asideSaid(said), "", said);
});
test("not heard: she says it again or louder", () => {
  for (const said of ["pardon?", "what was that?", "Sorry, I didn't catch that.", "repeat the last part please"]) assert.equal(parseAppRequest(heard(said))?.do, "again", said);
  for (const said of ["I didn't get it", "I missed it", "I missed my bus"]) assert.equal(parseAppRequest(heard(said)), null, said);
  assert.deepEqual(parseVoiceAsk("Speak up, I can't hear you."), { does: "volume", to: 1 }); assert.deepEqual(parseVoiceAsk("I can barely hear you"), { does: "volume", to: 1 }); assert.deepEqual(parseVoiceAsk("lower your voice"), { does: "volume", to: -1 });
});
test("a nod is answered as one, unless she had asked something", () => {
  for (const said of ["Uh huh.", "Yeah, no, that's fine.", "okay", "Got it, thanks.", "cool"]) { assert.match(nodSaid(said, "Water boils at 100 degrees Celsius."), /^(?:(?:All right|Good|You're welcome|Any time|Glad that helped)\.)$/, said); if (!/thanks/.test(said)) assert.equal(nodSaid(said, "I can do that. Shall I?"), "", said); if (!/thanks/.test(said)) assert.equal(nodSaid(said, "Your timer is still set. Say “cancel it” and I will."), "", said); assert.equal(nodSaid(said, ""), ""); }
  for (const said of ["okay so what now", "great idea for dinner", "got it from my mom", "fine print"]) assert.equal(nodSaid(said, "Done."), "", said);
});
test("thanks, and a good idea: at once, and for what was said before", () => {
  const STEPS = "Blot.\n1. Press\n2. Dab\n3. Dry";
  for (const said of ["thanks", "Thank you so much, Athena!", "perfect, thank you", "thats helpful thanks", "appreciate it"]) { assert.equal(nodSaid(said, STEPS, ["how do i get coffee out of a couch"]), "You're welcome. Tell me how it goes.", said); assert.match(nodSaid(said, "I'm so sorry. What was your dog called?", ["my dog died"]), /I'm here/, said); assert.match(nodSaid(said, "Paris."), /^(?:You're welcome|Any time|Glad that helped)\.$/, said); }
  for (const said of ["good idea", "ok ill try that", "I'll give it a try, thanks", "nice tip"]) assert.equal(nodSaid(said, "Do you still like the phone otherwise?"), "Good. Tell me how it goes.", said);
  assert.equal(nodSaid("good idea", "Boil them. Shall I set a timer?"), ""); assert.match(nodSaid("thanks, bye", "Done."), /See you soon/);
  for (const said of ["thanks, what about the sink", "Thanks. And how long do I boil it?", "no thanks", "thanks but no", "thank you for the music", "great idea for dinner", "i try it every day", "do that again"]) assert.equal(nodSaid(said, "Done."), "", said);
  assert.equal(nodSaid("thanks", ""), "");
});

// "That's enough" said to playing music got "All right." and the music went on: app.js must know that such an answer is only a word in passing.
test("a word in passing is marked, so that playing music can take it", async () => {
  const { parseQuickRequest } = await import("../ui/quick-answers.mjs"), { parseMusicTalk } = await import("../ui/music-talk.mjs");
  for (const said of ["that's enough", "enough"]) { assert.equal(parseQuickRequest(said, new Date(), "", []).aside, true, said); assert.equal(parseMusicTalk(said, { playing: true, on: true })?.control, "stop", said); assert.equal(parseMusicTalk(said, { playing: false, on: false }), null, said); }
});
