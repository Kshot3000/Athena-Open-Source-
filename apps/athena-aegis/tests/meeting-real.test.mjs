// MEETING-REAL-1: meeting notes the way people talk about them.
import assert from "node:assert/strict";
import test from "node:test";
import { letterOf, meetingReal, swapIn } from "../ui/meeting-real.mjs";
import { meetingTalking } from "../ui/meeting-does.mjs";
import { parseMeetingRequest } from "../ui/meeting-source.mjs";

const NOW = new Date(2027, 0, 2, 10), day = back => NOW - back * 864e5, lines = (...texts) => texts.map((text, at) => ({ t: at * 60 + 5, text }));
const todo = (text, who, when, line) => ({ kind: "todo", text, who, when, line, ticked: false }), note = (kind, text, line) => ({ kind, text, line });
const kept = () => [
  { id: "school", title: "Reading plan for Max", at: day(1), seconds: 1500, done: true, read: 6, marks: [], summary: "Mrs. Hall and the parents talked about his reading. He gets a tutor twice a week.", lines: lines("Max is good in math, but his reading is behind.", "We could give him a tutor twice a week.", "Yes, let's do the tutor.", "I will send you the list of books by Friday, says Mrs. Hall.", "Anna will buy the workbook this weekend.", "Who pays for the summer camp?"),
    items: [note("decision", "Max gets a tutor twice a week", 2), todo("Send the list of books", "Mrs. Hall", "Friday", 3), todo("Buy the workbook", "Anna", "this weekend", 4), note("question", "Who pays for the summer camp?", 5)] },
  { id: "paint", title: "Paint and floor for the kitchen", at: day(4), seconds: 2400, done: true, read: 4, marks: [], summary: "The kitchen is painted light gray.", lines: lines("The gray paint costs 340 dollars.", "Light gray for the walls then, agreed.", "Bob will measure the floor on Monday.", "Do we need a permit for the sink?"),
    items: [note("decision", "Light gray for the walls", 1), todo("Measure the floor", "Bob", "Monday", 2), note("question", "Do we need a permit for the sink?", 3)] },
  { id: "knee", title: "", at: day(9), seconds: 600, done: true, read: 2, marks: [], summary: "Dr. Lopez looked at the knee.", lines: lines("The knee is swollen but nothing is torn.", "Take one pill twice a day for ten days."), items: [] },
];
const near = (said, id = "school", more = {}) => meetingReal(said, { all: kept(), near: true, now: NOW, lately: { id, about: "todo", who: "Anna", ...more } }), far = said => meetingReal(said, { all: kept(), now: NOW });
const LIVE = () => ({ id: "live", title: "", at: +NOW, seconds: 0, done: false, read: 2, marks: [], summary: "", lines: lines("Okay, the budget is 300 dollars.", "Bob will call the plumber."), items: [todo("Call the plumber", "Bob", "", 1)] });
const live = (said, more = {}) => { const one = LIVE(); return meetingReal(said, { all: [one, ...kept()], live: one, seconds: 192, quiet: true, now: NOW, ...more }); };

test("the microphone is closed by every way of saying that it is over", () => {
  for (const said of ["I'm done", "im done", "that's it, we're done", "stop", "stop recording", "turn off the mic", "the meeting is over", "ok we're finished", "end the meeting", "everyone left", "you can stop now", "wrap it up"]) assert.equal(live(said)?.do ?? (parseMeetingRequest(said, { live: true })?.do === "stop" ? "finish" : null), "finish", said);
  for (const said of ["pause it", "hold on", "stop listening for a minute", "off the record", "don't write this down", "let's take a break", "mute the mic"]) assert.equal(live(said)?.do, "pause", said);
  for (const said of ["go on", "ok keep going", "start again", "we're back", "unmute"]) { assert.equal(live(said, { paused: true })?.do, "go", said); assert.match(live(said).say, /still taking notes/); }
  // Another tool answered last: a bare "stop" is meant for it, and "stop recording" is not.
  assert.equal(live("stop", { quiet: false }), null); assert.equal(live("stop recording", { quiet: false }).do, "finish"); assert.equal(live("well done"), null);
});
test("whether she listens, how long, and what was said so far", () => {
  assert.match(live("are you still listening").say, /^Yes, I am taking notes and the microphone is open\. It is 3 minutes so far\./); assert.match(live("is it recording", { paused: true }).say, /microphone is closed/);
  assert.match(live("can you hear them").say, /“Bob will call the plumber\.”/); assert.match(live("how long has it been going").say, /^3 minutes so far/);
  assert.match(live("what did I miss").say, /To do: Bob: Call the plumber[\s\S]*“Okay, the budget is 300 dollars\.”/); assert.match(live("what did we decide").say, /^Nothing is down as decided so far/);
  assert.equal(live("mark that as important").do, "mark"); assert.deepEqual(live("note that carl just joined").item, { kind: "point", text: "Carl just joined" });
  assert.equal(live("cancel the meeting notes").asking, "toss"); assert.equal(live("cancel my meeting"), null); assert.equal(live("remember that my dog is called Rex"), null);
});
test("notes begin with the name they were given, and never in passing", () => {
  assert.deepEqual(far("take notes for my meeting with the school"), { do: "start", title: "Meeting with the school" }); assert.deepEqual(far("listen in on my doctors appointment"), { do: "start", title: "Doctor's appointment" });
  assert.equal(far("can you take notes while i talk to my boss").title, "Talk with my boss"); assert.equal(far("start meeting notes called kitchen plans").title, "Kitchen plans"); assert.equal(far("i need to take notes in class").do, undefined);
  for (const said of ["I have a meeting in 10 minutes", "my meeting went badly", "what time is my meeting", "where is my next meeting", "write down everything i say", "schedule a meeting with bob"]) assert.equal(far(said), null, said);
});
test("what stands in the notes, asked as people ask", () => {
  assert.match(near("who has to do what").say, /Mrs\. Hall: Send the list of books \(Friday\)/); assert.match(near("what about anna").say, /Buy the workbook/); assert.match(near("when does she have to do it").say, /Buy the workbook: Anna, this weekend/);
  assert.match(near("anything still open").say, /summer camp/); assert.match(near("what did they say about the camp").say, /^This was said:\n\n- “Who pays for the summer camp\?” \(5:05\)$/); assert.match(near("how much was the paint", "paint").say, /340 dollars/);
  assert.match(near("how long was it").say, /25 minutes/); assert.match(near("who was there").say, /can't tell voices apart/); assert.equal(near("make it shorter", "school", { about: "sum" }).say, "Mrs. Hall and the parents talked about his reading.");
  // Not said in this one, but in another: she says so, and where.
  assert.match(near("what did the doctor say about my knee").say, /^Not in “Reading plan for Max” yesterday, but in “Meeting on December 24[\s\S]*The knee is swollen/); assert.match(far("what did the doctor say about my knee").say, /^From the notes of “Meeting on December 24/);
  assert.equal(near("what does the tutor cost").do, "ask"); assert.equal(near("when did the Titanic sink", "paint"), null); assert.equal(far("what did mom say about dinner"), null); assert.equal(near("what's the capital of France"), null); assert.equal(near("how do i paint a wall", "paint"), null);
});
test("the meeting that is meant", () => {
  assert.equal(far("find the meeting where we talked about paint").id, "paint"); assert.equal(far("show me my meeting about the kitchen").id, "paint"); assert.equal(far("what happened in tuesdays meeting").id, "paint"); assert.match(far("what was my meeting with mrs hall about").say, /^“Reading plan for Max” yesterday/);
  assert.match(far("which meeting did we talk about the summer camp in").say, /Reading plan for Max/); assert.match(far("did we ever decide on a wall color").say, /Light gray for the walls/); assert.match(far("what was the meeting about the boat about").say, /^I have no notes of a meeting where “the boat” comes up/);
  const many = far("how many meetings did we have this week"); assert.match(many.say, /^I have notes of 2 meetings from this week/); assert.equal(meetingReal("open the second one", { all: kept(), near: true, now: NOW, lately: { listed: many.listed } }).id, "paint");
});
test("the notes are put right and filled in by talking", () => {
  const swap = (said, id) => { const hit = near(said, id), one = kept().find(each => each.id === id); if (hit?.do !== "swap") return null; swapIn(one, hit); return one; };
  assert.match(swap("it's Hull not Hall", "school").items[1].who, /^Mrs\. Hull$/); assert.match(swap("it's 430 dollars, not 340", "paint").lines[0].text, /costs 430 dollars\.$/); assert.equal(swap("anna's last day is friday not the weekend", "school").items[2].when, "this Friday"); assert.equal(swap("change the budget to 730", "paint"), null);
  assert.equal(near("the title is wrong, call it school meeting").name, "School meeting"); assert.equal(near("call it a day"), null); assert.match(near("thats not what she said").say, /What should it say/);
  assert.equal(near("bob measured the floor already", "paint").rows[0].text, "Measure the floor"); assert.equal(near("anna did hers").rows[0].text, "Buy the workbook"); assert.equal(near("take out the one about the permit", "paint").rows[0].kind, "question");
  assert.deepEqual(near("add a task for bob to fix the door by monday").item, { kind: "todo", text: "Fix the door", who: "Bob", when: "Monday", ticked: false }); assert.equal(near("add that mrs hall has to bring the books").item.who, "Mrs. Hall");
  // Told beside the notes: she offers.
  const offer = near("bob has to call the plumber by friday", "paint"); assert.match(offer.say, /^Should I put that in the notes/); assert.equal(near("yes", "paint", offer).do, "add"); assert.match(near("no", "paint", offer).say, /keep it/);
});
test("the notes go where they are wanted", () => {
  for (const said of ["put the tasks on my list", "make a to do list out of it", "add those to my to-do list"]) assert.equal(near(said).do, "tasks", said);
  assert.deepEqual([near("email it to sarah").to, near("email it to sarah").send, near("turn it into an email").send], ["sarah", true, false]); assert.match(near("text bob his part", "paint").say, /Hi Bob, from our meeting on Tuesday, this is yours: measure the floor \(Monday\)\.$/);
  assert.deepEqual([near("save it as a pdf").kind, near("save it as a word document").kind, near("make a document from the meeting").kind], ["pdf", "docx", "docx"]); assert.equal(near("send it to my phone"), null);
  const { subject, text } = letterOf(kept()[1], NOW, "sarah"); assert.equal(subject, "Notes: Paint and floor for the kitchen"); assert.match(text, /^Hi Sarah,[\s\S]*What was decided:\n- Light gray for the walls[\s\S]*- Bob: Measure the floor \(Monday\)/);
});
test("the field on the page and her name said aloud", () => {
  const all = kept(), calls = [], meeting = { all, hearing: null, get any() { return true; }, touched() {}, toss(one) { all.splice(all.indexOf(one), 1); }, putBack(one, at) { all.splice(at, 0, one); }, mark: () => calls.push("mark"), open: ({ do: act }) => calls.push(act), hold: () => "" };
  const talk = meetingTalking({ meeting, lately: new WeakMap(), lists: {}, linked: () => false });
  assert.match(talk.onPage("anna did hers", all[0]), /^Ticked off: Buy the workbook\. 1 more thing is left to do\.$/); assert.equal(all[0].items[2].ticked, true); talk.onPage("undo", all[0]); assert.equal(all[0].items[2].ticked, false);
  assert.match(talk.onPage("delete it", all[0]), /Say “yes”/); assert.match(talk.onPage("yes", all[0]), /^Deleted/); assert.equal(all.length, 2); assert.equal(talk.onPage("how far is the moon", all[0]), null);
  meeting.hearing = LIVE(); all.unshift(meeting.hearing); assert.equal(talk.byVoice("Hey Athena, mark that."), true); assert.equal(talk.byVoice("Athena, stop taking notes"), true); assert.deepEqual(calls, ["mark", "stop"]); assert.equal(talk.byVoice("Athena is a goddess"), false); assert.equal(talk.byVoice("Stop taking notes"), false);
});
