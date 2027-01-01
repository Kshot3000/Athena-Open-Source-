import test from "node:test";
import assert from "node:assert/strict";
import { byHand } from "../ui/by-hand.mjs";
import { helpKind } from "../ui/everyday-help.mjs";
import { withoutNote } from "../ui/plain-reply.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 1, 18), says = (text, earlier = []) => parseQuickRequest(text, NOW, earlier.at(-1) ?? "", earlier)?.answer ?? "", is = (text, before = "") => byHand(text, before, "en-US") ?? "";

test("what you do with your hands gets the right steps, however it is asked", () => {
  for (const [said, part] of Object.entries({
    "how do I play solitaire": "28", "Okay so, do you know how to shuffle cards?": "riffle", "what's the best way to cut an onion": "Leave the root on", "teach me to juggle": "One ball", "can you show me how to tie my shoes": "loop",
    "how do I sew on a button": "buttonhole", "how do I trim a cat's nails": "quick", "how do I teach my dog to sit": "up and back over the head", "how do I cut a mango": "flat, wide stone", "how do I hem my pants": "only cut once",
    "how do I swaddle a baby": "always on the back", "how do I light a charcoal grill": "carbon monoxide", "how do I say no to people": "without a long excuse", "how do I patch a hole in the wall": "spackle", "how do I address an envelope": "stamp"
  })) assert.ok(says(said).includes(part), `${said}: ${says(said).slice(0, 80)}`);
  for (const other of ["how do I shuffle a playlist", "how do I cut my hair", "how do I wrap text in Excel", "how do I cut a video", "write a story about a dog learning to sit", "how do I say no in Spanish", "how much sleep do I get"]) assert.equal(is(other), "", other);
  assert.equal(is("how do I say no", "my boss wants me to work Saturday"), "");
});
test("a dog's food goes by its weight, never by a share of it", () => {
  assert.match(is("how much should I feed my dog"), /20 pounds: 1½/);
  assert.match(is("how much should I feed my 45 pound dog"), /At 45 pounds: \*\*2⅓ to 3 cups/);
  assert.match(is("he's 45 pounds", "how much should I feed my dog"), /2⅓ to 3 cups/);
  assert.match(is("how many cups of food should I give my 20 kg dog"), /At 20 kg: \*\*2⅓ to 3/);
  assert.match(is("how much should I feed my puppy"), /bag of puppy food/);
  for (const other of ["how much chocolate can my dog eat", "how much water should my dog get", "my dog is 45 pounds"]) assert.equal(is(other), "", other);
});
test("steps, sleep, a sunburn, a sting and no power", () => {
  assert.match(is("how many steps should I walk a day"), /7,000/); assert.match(is("how much sleep do I need"), /7 hours or more/); assert.match(is("is 5 hours of sleep enough"), /^For nearly everybody not/); assert.match(is("how much sleep does a 9 year old need"), /9 to 12 hours/);
  assert.match(is("my sunburn hurts"), /Blisters stay closed/); assert.match(is("my power is out"), /Keep the fridge closed/);
  assert.match(is("i got stung by a bee"), /^\*\*Look at yourself first:.*call 911 now/); assert.match(byHand("i got stung by a bee", "", "en-GB"), /call 999 now/);
  assert.equal(is("i got stung by a bee in the throat"), "");
});
test("what broke at home goes to her model with the right facts", () => {
  for (const said of ["my dryer isn't drying", "my phone won't charge", "my laptop won't turn on", "my garage door won't open", "there's no hot water"]) assert.equal(helpKind(said), "fix", said);
  assert.equal(helpKind("my teenager won't get off his phone"), "");
});
test("the note beside a question is not read out", () => {
  assert.equal(withoutNote("Two or three plain sentences as a good friend would:\n\nStart small."), "Start small.");
  for (const kept of ["Two or three sentences are enough for a card.", "Start small.", "Two or three friends would: that is enough."]) assert.equal(withoutNote(kept), kept);
});
