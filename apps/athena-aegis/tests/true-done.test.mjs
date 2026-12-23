import { test } from "node:test";
import assert from "node:assert/strict";
import { untrueDone, whatIsTrue, withoutAside, withoutSaveLine } from "../ui/true-done.mjs";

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
test("how to save a note is said only where the owner asks for something of their own", () => {
  assert.equal(withoutSaveLine("I cannot confirm the winner. Write “remember that the 2026 Super Bowl winner is unknown to me” to save this fact.", "who won the superbowl this year"), "I cannot confirm the winner.");
  assert.equal(withoutSaveLine('I cannot verify the hours right now. Writing "remind that the Smithsonian may be closed" will save that fact.', "is the smithsonian open on new years day"), "I cannot verify the hours right now.");
  assert.equal(withoutSaveLine('To save this preference, you would write "remember that" and the fact.\n\nMonday: Pasta.', "plan dinners for the week, no pork"), "Monday: Pasta.");
  const own = 'Nothing is saved about it yet. Writing "remember that" and the date saves it.';
  assert.equal(withoutSaveLine(own, "whats my sisters birthday"), own);
  assert.equal(withoutSaveLine('He said "remember that day" and left.', "tell me a story"), 'He said "remember that day" and left.');
});
test("a quoted line inside a story is not a save line, however many sentences follow", () => {
  const story = 'She whispered "remember that the key is under the mat" — keep it safe. Then she locked the door and left.';
  assert.equal(withoutSaveLine(story, "tell me a story"), story);
  assert.equal(withoutSaveLine(story, "write me a story about a keeper"), story);
  const said = '"Remember that the gate code is 4," she said, "and keep it safe." The gate swung shut behind her.';
  assert.equal(withoutSaveLine(said, "tell me a story"), said);
});
test("a save line that leads with the quote is still taken out", () => {
  assert.equal(withoutSaveLine('"remember that the shop closes at 6" saves the fact. The shop is on Main Street.', "when does the shop close"), "The shop is on Main Street.");
});

test("a line about reminders nobody asked for goes, and the letter stays", () => {
  const letter = "Dear Ms. Smith,\n\nMy son is sick with the flu until Friday.";
  assert.equal(withoutAside(`I have not set any reminder for you.\nHere is the letter:\n\n${letter}`, "write a letter to my sons teacher"), `Here is the letter:\n\n${letter}`);
  const asked = "I have not set any reminder for you. Say “remind me to” and what and when."; assert.equal(withoutAside(asked, "did you set a reminder"), asked);
  const plain = "I have a dream. It is about owls that sing in the night over the hills."; assert.equal(withoutAside(plain, "tell me a story"), plain);
});
