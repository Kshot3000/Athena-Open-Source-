import { test } from "node:test";
import assert from "node:assert/strict";
import { untrueDone, whatIsTrue } from "../ui/true-done.mjs";

const CLAIMED = {
  reminder: ["Cancelled. I will not remind you tomorrow at 10:30 am: call the insurance.", "I will remind you tomorrow at 10:30 am: call the insurance.", "I've set a timer for 10 minutes.", "Your reminder has been moved to 6 pm.",
    "Done! I have updated your dentist reminder.", "Reminder set for 5pm.", "I've cancelled that reminder.", "I'll wake you at 7.", "I've changed it to 10:30 am.", "Your 7 am alarm is now cancelled."],
  list: ["I've added chicken, cod and pasta to your shopping list.", "**Chicken** and pasta are now on your shopping list.", "I have updated your grocery list."],
  calendar: ["I've added the dentist to your calendar.", "Your appointment has been added to your calendar."],
  mail: ["I've sent the email to your landlord.", "Your message has been sent."],
};
const FINE = ["I can remind you if you tell me a time.", "Would you like me to set a reminder?", "Shall I add these to your shopping list?", "I cannot add items to your shopping list directly.", "If I set a timer, it rings here.",
  "I will remind you that the Earth is round.", "You can say “I've set a reminder” to him.", "To set an alarm, say \"wake me at 7\".", "Set a timer for 10 minutes and boil the pasta.", "Add salt to your list of spices to buy.",
  "The alarm clock was invented in 1787.", "I have not set a reminder.", "A reminder was set by the court in 1990.", "Your list looks good.", "The letter was sent by Napoleon in 1805.", "I've added a paragraph to the letter.", "I've changed it to a warmer tone.", "I have put the ingredients in a list.",
  "I'll remind you of the main points: water, food, light.", "He said he moved it to his calendar."];

test("an answer that says something is done, when nothing did it, is caught", () => {
  for (const [kind, all] of Object.entries(CLAIMED)) for (const text of all) assert.equal(untrueDone(text), kind, text);
});
test("offers, refusals, quotations and other talk are left alone", () => {
  for (const text of FINE) assert.equal(untrueDone(text), "", text);
});
test("a step that ran may have done it, and a text she was asked to write is not her word", () => {
  assert.equal(untrueDone(CLAIMED.mail[0], [{ state: "done" }]), "");
  assert.equal(untrueDone(CLAIMED.mail[0], [{ state: "declined" }]), "mail");
  assert.equal(untrueDone("Dear Sam, I have sent the letter to the bank.", [], true), "");
});
test("she says what is really there", () => {
  const open = [{ text: "water the plants", due: "2026-12-25T09:00:00Z", set: "2026-12-20T09:00:00Z" }, { text: "call the insurance", due: "2026-12-24T09:00:00Z", set: "2026-12-23T04:00:00Z" }];
  assert.match(whatIsTrue("reminder", open, () => "tomorrow at 9:00 am"), /nothing has changed\. Your reminder is still set for tomorrow at 9:00 am: call the insurance\./);
  assert.match(whatIsTrue("reminder"), /No reminder is set/);
  for (const kind of ["list", "calendar", "mail"]) assert.equal(untrueDone(whatIsTrue(kind)), "", kind);
  assert.equal(untrueDone(whatIsTrue("reminder", open)), "");
});
