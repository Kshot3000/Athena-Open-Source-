// ROUTINE-REAL-1: what she does by herself, the way people talk about it.
import assert from "node:assert/strict";
import test from "node:test";
import { routineReal } from "../ui/routine-real.mjs";
import { routineTalking } from "../ui/routine-does.mjs";
import { decodeRoutines, encodeRoutines, markDone, parseRoutineCommand, routineLine } from "../ui/routines.mjs";

const NOW = new Date(2027, 0, 2, 10, 30), made = new Date(2026, 11, 1).toISOString(), last = new Date(2027, 0, 2, 8).toISOString(); // a Saturday
const keep = (id, said, more = {}) => { const c = parseRoutineCommand(said, NOW); return { id, kind: c.kind, text: c.text ?? "", steps: c.steps ?? [], days: c.days, times: c.times, made, last, ...(c.every ? { every: c.every, from: c.from } : {}), ...more }; };
const BRIEF = keep("tbrief", "every day at 8 tell me the weather, my calendar and the news"), TRASH = keep("ttrash", "remind me every friday at 5 to take out the trash"), MOM = keep("tmom", "remind me every sunday at 9 to call mom"), ROWS = [BRIEF, TRASH, MOM];
const at = (said, more = {}) => routineReal(said, { routines: ROWS, now: NOW, reach: "They come when Athena is closed too.", ...more });
const near = (said, one = BRIEF, more = {}) => at(said, { one, ...more }), bare = said => at(said, { routines: [] }), all = said => at(said, { listed: ROWS.map(({ id }) => id), lately: { kind: "routines_all" } });
const making = (said, have = { part: "morning", want: "what" }) => at(said, { routines: [], lately: { kind: "routine_new", have } });
const reread = one => decodeRoutines(encodeRoutines([one]), NOW).routines[0];
const steps = hit => hit?.command?.steps?.map(step => step.label), times = hit => hit?.command?.times;

test("a routine is made step by step, and nothing is kept before all is known", () => {
  let hit = bare("set up a morning routine"); assert.match(hit.say, /^Gladly\. What should I tell you every morning\?.*And at what time\?$/); assert.equal(hit.about.kind, "routine_new");
  hit = at("weather and news", { routines: [], lately: hit.about }); assert.equal(hit.say, "The weather and the news, every morning. At what time?");
  hit = at("at 7", { routines: [], lately: hit.about }); assert.deepEqual(steps(hit), ["the weather", "the news"]); assert.deepEqual([hit.command.times, hit.command.days.length], [[420], 7]);
  assert.match(making("7:30 on weekdays").say, /every weekday at 7:30 am/); assert.match(making("whatever you think").say, /^The weather, your calendar and the news, every morning/); assert.match(making("never mind").say, /I leave it/);
  assert.equal(making("remind me to take my vitamins").say, "At what time should I remind you every day to take your vitamins?"); assert.match(making("turn on the lights").say, /^That I can't do by myself/);
});
test("an order for another tool goes through while one is being made", () => {
  for (const said of ["add milk, eggs and coffee to my shopping list", "open krita", "cancel the dentist", "write me a story", "make an invoice for Bob", "move it to the left", "text my wife that i love her", "call mom", "what's on my calendar saturday", "remind me at 9 to go outside", "remind me friday at 5 to buy stain", "remind me to answer Sam tonight", "good night", "how many rounds have we played", "book a flight to Denver friday", "lock the note with the wifi password"]) assert.equal(making(said), null, said);
});
test("every …, in words the older readers don't know", () => {
  assert.deepEqual(steps(bare("every sunday night tell me what's coming up this week")), ["what is on your calendar this week"]); assert.deepEqual(steps(bare("every friday at 5 tell me how the lakers did")), ["how the Lakers did"]);
  for (const [said, why] of [["every night at 9 back up my photos", /^By myself I only tell you things\./], ["every night lock the front door", /I switch nothing/], ["every friday email me my shopping list", /^I send no messages by myself\./], ["every hour check if the store is open", /^A routine can't look something up again and again/]]) assert.match(bare(said).say, why, said);
  const offer = bare("take meds 8pm daily"); assert.equal(offer.say, "Should I remind you, every day at 8:00 pm: take meds? Say “yes”."); assert.deepEqual(at("yes", { lately: offer.about }).command.times, [1200]); assert.match(at("no", { lately: offer.about }).say, /I leave it/);
  assert.equal(bare("i want to drink water every hour").about.command.text, "drink water");
  for (const said of ["Start a habit of reading every day", "change the water to every 3 months", "Water deeply and evenly. Pots in the heat need it every day.", "every time i go there its closed"]) assert.equal(bare(said), null, said);
});
test("what hangs on a thing she can't see is said as it is", () => {
  assert.match(bare("when i get home remind me to take out the trash").say, /^I can't tell where you are\. At what time should I remind you/); assert.match(bare("when it rains remind me to close the windows").say, /^I don't watch the weather by myself\./); assert.match(bare("let me know when the package arrives").say, /^I can't watch for that by myself/);
  assert.match(bare("if it rains tomorrow then remind me at 8 to take an umbrella").say, /say “remind me tomorrow at 8 to take an umbrella”, and I do it either way/);
  // Those are for the timer, page watch and the sky.
  for (const said of ["let me know when it's been half an hour", "let me know when 20 minutes is up", "let me know when it's 5", "let me know when it is 5 o'clock", "let me know if shop.example/pan is back in stock", "notify me when the price of shop.example/tv falls to 1,200 dollars", "let me know when the ISS is overhead", "tell me once more"]) assert.equal(bare(said), null, said);
});
test("the one just spoken of: its time, its days, what is in it", () => {
  assert.deepEqual(times(near("make it 9")), [540]); assert.deepEqual(times(near("make it 4", TRASH)), [960]); assert.deepEqual(times(near("half an hour later")), [510]); assert.deepEqual(times(near("also at 8 pm")), [480, 1200]);
  assert.deepEqual(times(near("make it 15")), [900]); for (const said of ["I meant 15", "and 20", "at 70"]) assert.equal(near(said), null, said); assert.deepEqual(times(near("make it 15:00")), [900]);
  const both = near("make it 6:30 but only on mondays").command; assert.deepEqual([both.times, both.days], [[390], [1]]); assert.equal(near("make it 7 and add a joke"), null, "two orders are split by their own reader");
  assert.deepEqual(near("on weekends at 9").split, { id: "tbrief", days: [0, 6], times: [540] }); assert.deepEqual(near("on saturday too", TRASH).command.days, [5, 6]); assert.deepEqual(near("thursday instead of friday", TRASH).command.days, [4]);
  assert.match(near("when is the next one").say, /^Tomorrow at 8:00 am: the weather/); assert.match(near("what times is that").say, /^It comes every day at 8:00 am/); assert.match(near("what does it do").say, /^Every day at 8:00 am: the weather, your calendar and the news\./);
  assert.deepEqual(near("run it now").command, { action: "run", id: "tbrief" }); assert.match(near("run it now", MOM).say, /^Then you read and hear: “Call mom”/);
  assert.equal(near("add a joke").brief?.do ?? (near("add a joke").put ? "add" : ""), "add"); assert.deepEqual(near("cancel it").drop, ["tbrief"]); assert.ok(near("pause it while i'm on vacation", MOM).mend);
});
test("what time it is, a good night and the day's plan are no questions about it", () => {
  for (const said of ["what time is it", "Hey Athena, what day is it", "when do they play next", "and good night", "what do i have today", "start a new one"]) assert.equal(near(said), null, said);
});
test("one of several, and all of them", () => {
  assert.deepEqual(all("stop the one on sunday").drop, ["tmom"]); assert.deepEqual(all("cancel the trash one").drop, ["ttrash"]); assert.deepEqual(all("cancel the last one").drop, ["tmom"]); assert.match(all("cancel the eggs one").say, /^I have none like that/);
  assert.deepEqual(all("pause them until monday").mend.off, ["2027-01-02", "2027-01-03"]); assert.deepEqual(all("delete them all").command, { action: "cancel_all" }); assert.deepEqual(at("pause all my routines").mend.ids, ["tbrief", "ttrash", "tmom"]);
  assert.equal(at("what are my routines"), null, "its own reader lists them"); assert.match(at("what are routines").say, /^A routine is something I do by myself/);
  assert.match(at("what runs on fridays").say, /^On Fridays:\n\n- 8:00 am: .*\n- 5:00 pm: take out the trash$/); assert.equal(at("cancel the eggs one"), null); assert.equal(all("move the second one to the bottom"), null);
});
test("whether it came is read off what was noted, and never made up", () => {
  assert.match(near("did it run today").say, /^No\. It was due today at 8:00 am, and I find no sign that it came\./);
  const [came] = markDone([BRIEF], ["tbrief"], new Date(2027, 0, 2, 8, 1), true), [passed] = markDone([BRIEF], ["tbrief"], new Date(2027, 0, 2, 8, 1)); assert.match(near("did it run today", came).say, /^Yes\. I did it today at 8:01 am/); assert.equal(passed.ran, undefined);
  // One kept by an older Athena has no such note, and is read as before.
  assert.equal(reread({ ...came }).ran, came.ran); const old = reread({ ...BRIEF }); assert.equal(old.id, "tbrief"); assert.ok(!("ran" in old)); assert.equal(routineLine(reread({ ...came, ran: 7 })), routineLine(BRIEF));
  assert.match(near("will it run if the app is closed").say, /^For this one I have to be open/); assert.match(near("will it ring if the app is closed", MOM).say, /^They come when Athena is closed too/);
});
test("after another tool has answered, only what names it is about the routine", () => {
  for (const said of ["turn it off", "make it 5pm", "cancel it", "pause it", "that one"]) assert.equal(near(said, BRIEF, { back: true, busy: true }), null, said);
  assert.ok(near("did it run today", BRIEF, { back: true, busy: true })); assert.ok(near("pause everything until monday", BRIEF, { back: true, busy: true }).mend); assert.deepEqual(times(near("make it 5pm", BRIEF, { back: true })), [1020]); assert.equal(near("make it 16", BRIEF, { back: true }), null);
});
test("several at once and one made into two come back with “undo”", () => {
  let rows = [BRIEF, TRASH]; const about = new WeakMap(), chat = { messages: [] }, said = [];
  const app = { routines: () => rows, save: next => { rows = next; }, about, lately: () => null, was: () => null, reach: () => "", closed: () => false, answer: (content, reply, more) => { said.push(reply); const message = { role: "assistant", content: reply, source: "routine" }; chat.messages.push({ role: "user", content }, message); if (more.routine) about.set(message, more.routine.id); } }, talk = routineTalking(app), hear = text => talk.hear(text, text, chat, {});
  app.answer("what are my routines", "Every day at 8:00 am", { routine: BRIEF });
  assert.ok(hear("on weekends at 9")); assert.equal(rows.length, 3); assert.match(said.at(-1), /every weekday at 8:00 am[\s\S]*every Saturday and Sunday at 9:00 am/); assert.ok(hear("undo")); assert.deepEqual(rows.map(({ id }) => id).sort(), ["tbrief", "ttrash"]); assert.equal(rows.find(({ id }) => id === "tbrief").days.length, 7);
  // The music answered in between: "turn it off" is for the music.
  chat.messages.push({ role: "user", content: "play some jazz" }, { role: "assistant", content: "Playing.", source: "music" }); assert.equal(hear("turn it off"), false); assert.equal(rows.length, 2);
});
