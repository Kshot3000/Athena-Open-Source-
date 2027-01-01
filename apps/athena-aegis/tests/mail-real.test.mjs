import assert from "node:assert/strict";
import { test } from "node:test";
import { dayInLetter, mailReal, onward, saysIt } from "../ui/mail-real.mjs";
import { LETTERS, NOW, headOf } from "./kept-letters.mjs";

const heads = LETTERS.map(headOf), texts = new Map(LETTERS.map((l, i) => [i, l[6]])), place = name => LETTERS.findIndex(l => l[1].startsWith(name));
const list = { heads: heads.slice(0, 5), at: null, texts }, one = name => ({ heads: [heads[place(name)]], at: 0, texts: new Map([[0, texts.get(place(name))]]) });
const asked = (said, just, more = {}) => mailReal(said, { just, linked: true, early: true, ...more }), says = (name, said) => { const got = asked(said, one(name)); assert.equal(got?.do, "ask", said); return saysIt(got.said, texts.get(place(name))).join(" "); };

test("a question about the letter just read is answered with its own sentence", () => {
  assert.match(says("Oak", "when is that"), /12:30 PM on Thursday, January 7/);
  assert.match(says("Mike", "whats his number again"), /555-0142/);
  assert.match(says("PowerCo", "how much is it"), /\$143\.20/);
  assert.match(says("Parcel", "whats the tracking number"), /1Z999AA10123456784/);
  assert.match(says("Parcel", "when does it get here"), /January 6/);
  assert.match(says("Dr. Patel", "how early should i be there"), /15 minutes early/);
  assert.match(says("Sam", "where does he want to go"), /Thai place/);
  assert.match(says("Blue", "whats the confirmation code"), /GX7K2P/);
  assert.equal(says("Blue", "what gate"), "", "what the letter doesn't say is not made up");
});

test("which one is meant, by its sender, its matter or its place", () => {
  const pick = said => { const got = asked(said, list); return got && [got.do, got.pick?.nth ?? got.pick?.step ?? got.from ?? got.words]; };
  for (const [said, want] of [["whats the one from the school about", ["read", 1]], ["who is jennifer", ["read", 4]], ["whos the second one from", ["read", 1]], ["what does powerco want", ["read", 2]], ["next", ["read", 1]], ["go back to the first one", ["read", 0]], ["read the one from the bank", ["read", "bank"]], ["do i need to answer jennifer", ["read", 4]]]) assert.deepEqual(pick(said), want, said);
  assert.deepEqual(asked("which ones are important", list), { do: "sum", these: true });
  assert.equal(asked("mark them all as read", list).do, "markAll");
  assert.equal(asked("tell sam yes", list).brief, "yes");
  assert.equal(asked("delete the one from the school", list).do, "cannot");
});

test("a few sentences later it is still found, but only when it is named", () => {
  const past = { ...list, past: true };
  assert.deepEqual(mailReal("what did the one from the school say", { just: past, linked: true }), { do: "read", pick: { nth: 1 } });
  assert.equal(mailReal("next", { just: past, linked: true }), null);
  assert.equal(mailReal("what about dinner", { just: past, linked: true }), null);
});

test("with nothing said before, the inbox is asked", () => {
  const go = said => mailReal(said, { linked: true });
  for (const [said, label] of [["when does my package come", "package"], ["whats my flight number", "flight"], ["when do i fly to lisbon", "flight"], ["what time is my doctors appointment", "appointment"], ["whats my power bill this month", "bill"]]) assert.deepEqual([go(said)?.do, go(said)?.label], ["look", label], said);
  assert.equal(go("how much do i owe powerco").from, "powerco");
  assert.deepEqual(go("did dr patel write"), { do: "from", from: "patel" });
  assert.equal(go("do i have any bills in my email").do, "find");
  for (const said of ["how much do i owe this month", "when should i book my flight", "is the plane in the air", "what is in my room", "how much do i owe dad"]) assert.equal(go(said), null, said);
});

test("on to the calendar and the reminders, with the day out of the letter", () => {
  const on = (name, said) => { const got = asked(said, one(name)), at = place(name); assert.equal(got?.do, "day", said); return onward(got, heads[at], texts.get(at), NOW).turn; };
  assert.equal(on("Oak", "put it on my calendar"), "put Early dismissal on my calendar on January 7 at 12:30 PM");
  assert.equal(on("Dr. Patel", "remind me an hour before"), "remind me 1 hour before January 12 at 9:40 AM about the appointment with Dr. Patel's Office");
  assert.equal(on("PowerCo", "remind me two days before"), "remind me on January 16 about the letter from PowerCo: January bill is ready");
  assert.equal(on("PowerCo", "remind me to pay it on the 15th"), "remind me on the 15th to pay PowerCo: January bill is ready");
  assert.equal(on("Sam", "remind me to answer him tonight"), "remind me tonight to answer Sam Rivers: Dinner on Friday");
  assert.equal(dayInLetter("Thanks for the fish.", heads[0], NOW), null);
  assert.match(onward({ to: "calendar" }, heads[place("Mike")], "Thanks for the fish.", NOW).reply, /no day in that letter/);
});

test("other things stay with the other tools", () => {
  for (const said of ["what day is it", "what's for dinner", "what's on friday", "when am I free tomorrow", "remind me an hour before my flight tomorrow at 7am", "set a reminder for 5pm: pick up kids", "remind me to pay rent on the 1st", "reminders are useful", "what should I do with it", "how long is the flight from los angeles to tokyo", "what's the date next Friday", "say thank you everyone in polish", "what should I get her", "where were we", "what is 12 by 14", "what time is it there"]) assert.equal(asked(said, one("Sam")), null, said);
  for (const said of ["what do I have tomorrow", "how many bills do I have", "do i have to go to school", "what's for dinner", "can I come", "open my bills", "block friday from 1 to 3", "read on", "what's 12 x 5", "who are my parents", "check my email"]) assert.equal(asked(said, list), null, said);
});
