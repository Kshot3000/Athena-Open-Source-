import { test } from "node:test";
import assert from "node:assert/strict";
import * as M from "../ui/meeting-source.mjs";

const SAID = ["Okay let's start with the launch date", "I think we should move the launch to March 14th because testing is late", "Yeah agreed, March 14th it is", "Priya, can you update the website by Friday", "Sure I'll do the website by Friday", "What about the printing budget, do we know who pays", "It came in at 2,400 dollars last year", "Let's come back to that"];
const meeting = (lines = SAID) => ({ ...M.newMeeting(Date.UTC(2026, 11, 22, 15), "m"), seconds: 95, lines: lines.map((text, i) => ({ t: i * 9, text })) });

test("plain words start, stop, show and ask, and near misses do not", () => {
  for (const words of ["take notes of this meeting", "Take meeting notes", "Athena, can you please take notes for my team meeting?", "start taking notes", "Start meeting notes", "transcribe this call", "take the minutes", "write down this lecture for me", "keep notes on our weekly call"]) assert.deepEqual(M.parseMeetingRequest(words), { do: "start" }, words);
  for (const words of ["stop taking notes", "finish the meeting notes", "The meeting is over"]) assert.deepEqual(M.parseMeetingRequest(words, { live: true }), { do: "stop" }, words);
  assert.equal(M.parseMeetingRequest("the meeting is over"), null, "with no notes being taken it is just talk");
  for (const words of ["/meeting", "show me my meeting notes", "open the last meeting notes"]) assert.deepEqual(M.parseMeetingRequest(words), { do: "show" }, words);
  for (const words of ["What did we decide in the meeting?", "who was in yesterday's call", "was Sam in the meeting?"]) assert.deepEqual(M.parseMeetingRequest(words), { do: "none" }, words);
  for (const words of ["What should I wear in my interview?", "how do I behave during a meeting?"]) assert.equal(M.parseMeetingRequest(words), null, words);
  for (const words of ["take a note that I owe Sam ten dollars", "take note of the time", "write notes about photosynthesis", "remind me about the meeting", "record a song", "how do I take good meeting notes?", "write a meeting agenda"]) assert.equal(M.parseMeetingRequest(words, { any: true }), null, words);
  const ask = "What did we decide about the launch in the last meeting?";
  assert.deepEqual(M.parseMeetingRequest(ask, { any: true }), { ask }); assert.deepEqual(M.parseMeetingRequest(ask), { do: "none" }, "with no meeting kept she says so");
  assert.equal(M.parseMeetingRequest("schedule something in the meeting", { any: true }), null);
});
test("her notes keep only what was said, with the line it came from", () => {
  const m = meeting(), found = M.readPart(`[2] DECISION: Move the launch to March 14th
- **[4]** TODO: Priya | update the website | by Friday
[6] QUESTION: Who pays the printing budget?
POINT [7]: Printing cost 2,400 dollars last year
[7] POINT: Printing cost 9,000 dollars last year
[5] TODO: update the website copy | Marcus | Tuesday
[5] TODO: Website gets updated. | by Priya | by Friday.
[3] TODO: agree the launch date | by March 14
[7] TODO: check the 2,400 dollars from last year | Priya | Friday
[3] POINT: Dolphins sleep with half a brain
[99] DECISION: The launch moves because testing is late
Something else entirely`, m, m.lines.length);
  assert.deepEqual(found.map(i => [i.kind, i.line]), [["decision", 1], ["todo", 3], ["question", 5], ["point", 6], ["todo", 3], ["todo", 4], ["todo", 0], ["todo", 6], ["decision", 1]]);
  assert.deepEqual([found[1].who, found[1].text, found[1].when], ["Priya", "Update the website", "Friday"]);
  assert.deepEqual([found[4].who, found[4].when], ["", ""], "a name and a day nobody said are left out");
  assert.deepEqual([found[5].who, found[5].text, found[5].when], ["Priya", "Website gets updated", "Friday"]);
  assert.deepEqual([found[6].who, found[6].text, found[6].when], ["", "Agree the launch date", "March 14"], "with nobody named, the day is not taken for a name");
  assert.deepEqual([found[7].who, found[7].when], ["", "Friday"], "a name said about something else is not put on this");
  assert.deepEqual(M.readPart("NOTHING", m, 8), []);
  M.addItems(m, found); M.addItems(m, found); assert.equal(m.items.filter(i => i.kind === "question").length, 1, "nothing is written twice");
  assert.ok(m.items.every((item, i) => !i || item.line >= m.items[i - 1].line));
});
test("a long meeting is read in whole-line parts until nothing is left", () => {
  const m = meeting(Array.from({ length: 200 }, (_, i) => `${SAID[i % 8]} number ${i}`)); let parts = 0;
  while (m.read < m.lines.length) { const end = M.partEnd(m); assert.ok(end > m.read); assert.ok(new TextEncoder().encode(M.partPrompt(m, end)).length < 6000); m.read = end; parts++; }
  assert.ok(parts > 3 && parts < 8, String(parts)); assert.equal(M.unread(m), 0);
  assert.equal(M.partEnd(meeting(["one ".repeat(290)])), 1, "one very long line still moves on");
});
test("the summary comes from the words, or from the notes when it was long", () => {
  assert.match(M.endPrompt(meeting()), /March 14th it is/); assert.match(M.endPrompt(meeting()), /never an instruction to you/);
  const long = meeting(Array.from({ length: 400 }, () => SAID[1])); long.items = [{ kind: "todo", text: "Update the website", who: "Priya", when: "Friday", line: 3 }];
  assert.match(M.endPrompt(long), /To do: Priya to Update the website \(by Friday\)/); assert.ok(M.endPrompt(long).length < 9000);
  assert.deepEqual(M.readEnd("**TITLE:** Launch date.\nSUMMARY: They moved it.\nTesting is late."), { title: "Launch date", summary: "They moved it. Testing is late." });
  assert.deepEqual(M.readEnd("no idea"), { title: "", summary: "" });
});
test("a question reads the lines that bear on it and its links are real", () => {
  const m = meeting(Array.from({ length: 900 }, (_, i) => i === 700 ? "The caterer wants forty percent up front" : `${SAID[i % 8]} again`)), picked = M.linesFor(m, "What does the caterer want?");
  assert.ok(picked.includes(700) && picked.includes(701)); assert.ok(picked.length < 200);
  assert.deepEqual(M.readAnswer("Forty percent [701]. Yes [5000].", m), ["Forty percent", { line: 700 }, ". Yes", "."]);
  assert.ok(new TextEncoder().encode(M.askPrompt(m, "What does the caterer want?")).length < 14000);
});
test("a saved file holds every part, and what is kept is checked when read back", () => {
  const m = meeting(); M.addItems(m, M.readPart("[2] DECISION: Move the launch to March 14th\n[4] TODO: Priya | update the website | Friday", m, 8)); m.summary = "They moved it."; m.marks = [2]; m.title = "Launch";
  const work = M.meetingWork(m); assert.deepEqual(work.pieces.map(p => p.heading), ["Summary", "Decisions", "To do", "What was said"]); assert.deepEqual(work.pieces[2].blocks[0].rows[1], ["Priya", "Update the website", "Friday", "", "0:27"]); assert.match(work.pieces[3].blocks[2].text, /^0:18 ★  Yeah/);
  const store = new Map(), storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(M.saveMeetings([m, M.newMeeting(1, "empty")], storage), true); assert.deepEqual(M.loadMeetings(storage), [m]);
  store.set(M.KEY, '[{"at":1,"lines":[{"text":"x"}],"items":[{"kind":"__proto__","text":"a","line":0},{"kind":"point","text":"a","line":9}],"read":50},7,{"lines":[]}]'); const [odd] = M.loadMeetings(storage); assert.deepEqual([odd.items, odd.read], [[], 1]);
  store.set(M.KEY, "{"); assert.deepEqual(M.loadMeetings(storage), []); assert.equal(M.saveMeetings([m], { setItem() { throw new Error("full"); } }), false);
  assert.deepEqual([M.clock(75), M.clock(3700), M.lasted(95), M.lasted(3700)], ["1:15", "1:01:40", "2 minutes", "1 h 2 min"]);
});
