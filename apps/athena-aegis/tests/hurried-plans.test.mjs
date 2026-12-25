// HURRY-1: what a family typed in a hurry on the test PC about the dentist, a
// reminder and who pays what, and what went to the small model or got lost.
import assert from "node:assert/strict";
import test from "node:test";
import { parseReminderCommand, planReminder } from "../ui/athena-reminders.mjs";
import { beforeEvent, remindersAlong } from "../ui/before-due.mjs";
import { movedTo, parseCalendarFollow, parseCalendarRequest } from "../ui/calendar-source.mjs";
import { parseHowTo } from "../ui/pc-howto.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { parseMoveRequest, planMove } from "../ui/reminder-moves.mjs";
import { asTyped } from "../ui/typing.mjs";

const now = new Date(2026, 11, 23, 14, 0, 7, 345); // a Wednesday
const day = date => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;
const calendar = text => parseCalendarRequest(asTyped(text), now), quick = (text, earlier = []) => parseQuickRequest(asTyped(text), now, earlier.at(-1) ?? "", earlier)?.answer ?? null;

test("an appointment goes on the calendar however it is typed", () => {
  for (const [said, title, when] of [
    ["dentist jan 7 at 230 put it on calender", "Dentist", "2027-1-7 14:30"], ["dentist on jan 7 at 2:30 pm put it in my calendar", "Dentist", "2027-1-7 14:30"], ["dinner w the millers on the 26th at 6pm, add it to my calendar", "Dinner with the millers", "2026-12-26 18:00"],
    ["dentist jan 7 at 2:30", "Dentist", "2027-1-7 14:30"], ["haircut friday 10am", "Haircut", "2026-12-25 10:00"], ["doctors appointment tuesday 1015 with dr lee", "Doctors appointment with dr lee", "2026-12-29 10:15"], ["put 5th grade play on friday at 7 on my calendar", "5th grade play", "2026-12-25 19:00"],
  ]) { const got = calendar(said); assert.equal(got?.do, "add", said); assert.equal(got.title, title); assert.equal(day(got.when.start), when, said); }
  assert.ok(calendar("soccer practice every tuesday at 5").every, "every tuesday");
  for (const said of ["dinner friday at 7 for 8 people what should i make", "what do i wear to dinner friday at 7", "dentist (Tuesday, January 5 at 2:00 PM)", "my 9th birthday party ideas saturday", "how do i cancel my dentist on friday at 3"]) assert.notEqual(calendar(said)?.do, "add", said);
  assert.equal(calendar("meet at 1200 main street friday, add it to my calendar").when.allDay, true, "a house number is no time");
  assert.equal(calendar("add moms 70th birthday jan 5 to my calendar").every, undefined, "she turns 70 once"); assert.ok(calendar("add mom's birthday jan 5 to my calendar").every);
});
test("a month can be looked at", () => {
  for (const [said, from, to] of [["whats on my calendar in january", "2027-1-1 0:00", "2027-2-1 0:00"], ["what do i have in january", "2027-1-1 0:00", "2027-2-1 0:00"], ["do i have anything in december", "2026-12-23 0:00", "2027-1-1 0:00"]]) { const { do: what, span } = calendar(said); assert.equal(what, "look"); assert.deepEqual([day(span.from), day(span.to)], [from, to], said); }
  assert.equal(calendar("what do i have to do in january to get a passport"), null);
});
test("“move it to 3” right after is a clock, and the nearest one", () => {
  const event = (hour, minute = 0) => ({ id: "a", title: "Dentist", start: new Date(2027, 0, 7, hour, minute), end: new Date(2027, 0, 7, hour + 1, minute), allDay: false }), to = (said, just) => { const got = parseCalendarFollow(asTyped(said), now, [], just); return got && day(movedTo(just, got.when).start); };
  assert.equal(to("move it to 3", event(14, 30)), "2027-1-7 15:00"); assert.equal(to("make that 8", event(19)), "2027-1-7 20:00", "dinner stays in the evening"); assert.equal(to("no 10", event(9)), "2027-1-7 10:00"); assert.equal(to("move it to 330", event(14, 30)), "2027-1-7 15:30");
  assert.equal(to("make it the 8th", event(14, 30)), "2027-1-8 14:30"); assert.equal(parseCalendarFollow("3", now, [], event(14)), null, "a bare number is no order");
});
test("“make that 45” counts as the first one did", () => {
  const run = (first, ...next) => {
    const command = parseReminderCommand(asTyped(first), now); let { reminders, reminder } = planReminder([], command, { findings: [], now, whenClosed: "" }), lately = { kind: "set", ids: [reminder.id] };
    return next.map(said => { const move = parseMoveRequest(asTyped(said), now, lately, reminders); assert.ok(move, said); const plan = planMove(reminders, move, now, lately); assert.ok(plan.ok, `${said}: ${plan.reply}`); ({ reminders, about: lately } = plan); return day(new Date(reminders[0].due)); });
  };
  assert.deepEqual(run("remind me in 40 min to check the pie", "make that 45", "make it 50", "actually 30"), ["2026-12-23 14:45", "2026-12-23 14:50", "2026-12-23 14:30"]);
  assert.deepEqual(run("remind me at 5 to call mom", "make that 6", "no 7"), ["2026-12-23 18:00", "2026-12-23 19:00"]); assert.deepEqual(run("remind me in 2 hours to stretch", "make that 3"), ["2026-12-23 17:00"]); assert.deepEqual(run("timer 10 min", "make it 12"), ["2026-12-23 14:12"]);
  assert.equal(parseMoveRequest("make that 45", now, null, []), null, "of nothing");
  const sweater = parseReminderCommand("remind me on the 26 to return the sweater before noon", now); assert.equal(sweater.text, "return the sweater before noon"); assert.equal(day(sweater.due), "2026-12-26 9:00");
  assert.equal(parseReminderCommand("remind me on the 101 to look for the exit", now)?.due ?? null, null);
});
test("the reminder for an event goes along when it is moved, and goes away with it", () => {
  const dinner = beforeEvent(asTyped("dinner w the millers 26th 6pm n remind me 2 hrs before"), now); assert.equal(day(dinner.due), "2026-12-26 16:00"); assert.match(dinner.text, /^dinner with the millers \(Saturday, December 26 at 6:00\sPM\)$/);
  const event = { title: "Dinner with the millers", start: new Date(2026, 11, 26, 18), allDay: false }, held = [{ id: "1", text: dinner.text, due: dinner.due.toISOString(), set: now.toISOString() }, { id: "2", text: "call mom", due: dinner.due.toISOString(), set: now.toISOString() }];
  const moved = remindersAlong(held, event, { ...event, start: new Date(2026, 11, 26, 19) }, now), own = moved.reminders.find(r => r.id === "1"); assert.equal(day(new Date(own.due)), "2026-12-26 17:00"); assert.match(own.text, /at 7:00\sPM/); assert.match(moved.say, /moved along/);
  const gone = remindersAlong(held, event, null, now); assert.deepEqual(gone.reminders.map(r => r.id), ["2"]); assert.match(gone.say, /took away the reminder/);
  assert.equal(remindersAlong([held[1]], event, null, now), null); assert.match(remindersAlong(held, event, { ...event, start: new Date(2026, 11, 23, 15) }, now).say, /gone by/);
});
test("what each one pays, with the tip and both ways", () => {
  for (const [said, words] of [
    ["gas is 45 bucks each way n 3 of us split it", /^\*\*\$30\.00 each/], ["tip on 86.40 for 5 ppl split it", /20%: tip \$17\.28, \$103\.68 in all, \*\*\$20\.74 each/], ["what is a 20 percent tip on 86.40 for 5 people", /^\*\*\$20\.74 each/],
    ["airbnb was 640 for 4 nights split between 6", /\$106\.67 each[^]*\$426\.67 each/], ["airbnb 160 a night for 4 nights split between 6 people", /^\*\*\$106\.67 each/], ["split 100 dollars between me and 2 friends", /^\*\*\$33\.34 each/], ["dinner was 96 with me and 3 friends split it", /^\*\*\$24\.00 each/],
    ["credit card 2400 at 24% how much intrest a month", /\$48\.00 a month[^]*\$576\.00 a year/], ["how many eggs for 14 ppl 2 halfs each", /^\*\*14 eggs/], ["how many deviled eggs for 14 people", /2 halves each: \*\*14 eggs[^]*3 halves each: \*\*21 eggs/], ["how many eggs to make 28 deviled eggs", /^\*\*14 eggs/],
    ["divide 126 by 5", /25\.2/], ["subtract 45 from 100", /is 55\./], ["whats half of 86", /is 43\./], ["45 + 8% tax", /48\.60/], ["whats 8.25% tax on 45", /\$48\.71 in all/],
  ]) assert.match(quick(said) ?? "", words, said);
  for (const said of ["split the file into 2 parts and add 3 lines", "split the logs into 4 pieces 16 inches", "split the class of 24 into 4 groups", "tips on losing 20 pounds for 2 people", "how many eggs in a dozen", "split 90"]) assert.equal(quick(said), null, said);
  // Savings, never told as a debt (MONEY-2 works it out).
  assert.match(quick("how much interest will 2400 earn at 4% in savings"), /^\*\*\$96\.00\*\* in interest after 1 year/);
});
test("a package text, a gift to take back, a passport, sweet potatoes and FaceTime", () => {
  for (const said of ["somebody texted me my package is stuck pay 1.99", "usps text says package cant be delivered", "i got a text saying i have an unpaid toll 6.99"]) assert.match(quick(said) ?? "", /very likely a scam[^]*Don't press the link/, said);
  assert.match(quick("i clicked a link in a text about my package and put in my card"), /1\. Call the number on the back of your card now/); assert.match(quick("fedex emailed me that my package is held at customs pay fee"), /A real carrier can bill customs/);
  for (const said of ["text my wife the package arrived", "where is my package", "my package says delivered but its not here"]) assert.equal(quick(said), null, said);
  assert.match(quick("can i return a xmas gift to target without reciept"), /Target[^]*merchandise return card[^]*photo ID/); assert.match(quick("can i return a gift without a receipt"), /^Often yes/); for (const said of ["can i return my library books without a card", "write a letter to return a gift", "gift exchange ideas under 20"]) assert.equal(quick(said), null, said);
  assert.match(quick("passport expires in feb can i fly to cancun in january"), /^\*\*Yes/); assert.match(quick("my passport expires in march can i go to mexico in june"), /^\*\*No/); assert.equal(quick("is my passport still valid"), null);
  const asked = "wat temp do i bake sweet potatos"; assert.match(quick(asked), /425°F[^]*40 to 45/); assert.match(quick("and for 10?", [asTyped(asked)]), /same time/); assert.equal(quick("and for 10?", ["how do i bake a sweet potato pie"]), null);
  assert.match(quick("smoke detecter beeps every min at 3 am"), /battery is low/); assert.match(parseHowTo("how do i facetime from a pc").answer, /Create Link/); assert.equal(parseHowTo("how do i facetime on my iphone"), null);
});
test("words with a slip are mended, names and rare words are left alone", () => {
  for (const [said, meant] of [["add milk eggs n wrapping paper to shoping list", "add milk eggs and wrapping paper to shopping list"], ["recipie for potatos", "recipe for potatoes"], ["wat time is the resturant open", "what time is the restaurant open"], ["my bday is in 20 mins", "my birthday is in 20 minutes"]]) assert.equal(asTyped(said), meant);
  for (const said of ["solve for n", "call marsha and francis", "carmon is coming", "germain wrote to urbanus", "whether it remained marked", "text marta about marcia"]) assert.equal(asTyped(said), said);
});
