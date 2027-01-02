// NOTES-REAL-1: notes as people really use them: a note written line by line, put right, asked about and thrown away.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MEMORY_LIMITS, notesBack, parseMemoryCommand, planForgetLast } from "../ui/athena-memory.mjs";
import { findNotes, planNoteChange } from "../ui/note-find.mjs";
import { handle, notesAsked, notesReal, swapped } from "../ui/notes-real.mjs";
import { planTold } from "../ui/told.mjs";
import { wellSpelled } from "../ui/typing.mjs";
import { NOW, KEPT_NOTES } from "./kept-notes.mjs";

const bare = text => text.replace(/\.$/, ""), now = NOW.getTime();
/** One chat: each sentence as app.js asks it. `<talk>` is her model, `>> ` a sentence for another tool. */
function chat(notes = KEPT_NOTES, more = {}) {
  let held = [...notes], answer = "", source = "", shown, kept, left, before = null, draft = "";
  const here = () => ({ notes: held, now, fresh: !answer, ...more, seen: source === "memory" ? { ...left, kept: !!kept || !!before, ids: left?.ids ?? (shown ?? kept ? [shown ?? kept] : held.filter(n => answer.includes(bare(n.text))).sort((a, b) => answer.indexOf(bare(a.text)) - answer.indexOf(bare(b.text))).map(n => n.id)) } : null });
  const say = typed => {
    const said = wellSpelled(typed);
    if (before && /^(?:undo(?: that)?|oops bring it back)$/.test(said)) { held = notesBack(before, held, now); before = null; shown = kept = left = undefined; return answer = "I have it back"; }
    const got = notesReal(said, here()) ?? notesAsked(said, here()) ?? parseMemoryCommand(said), was = held; draft = "";
    if (!got || typeof got === "string" || got.turn) { source = ""; before = null; shown = kept = left = undefined; return answer = got ? `>> ${got.turn ?? got}` : "<talk>"; }
    let reply = got.reply; const keptThen = kept, next = { shown: undefined, kept: undefined, left: undefined };
    if (got.refused) return `refused: ${got.refused.reason}`;
    if (got.action === "real") { Object.assign(next, { shown: got.shown, left: got.gone ? { gone: got.gone, ids: [] } : got.seen }); held = got.notes ?? held; draft = got.draft ?? ""; }
    else if (got.action === "remember") { const plan = planTold(held, got.note, { now }); if (!plan.ok) return `refused: ${plan.reason}`; held = plan.notes; reply = plan.reply; if (plan.reason === "stored") next.kept = held.at(-1).id; if (got.started) { reply = got.started; next.left = { open: next.kept }; } }
    else if (got.action === "find") { const found = findNotes(held, got, { now }); reply = found.reply; next.shown = found.only; }
    else if (got.action === "forget_last") { const plan = planForgetLast(held, got.just ? shown ?? keptThen ?? "" : undefined); held = plan.notes; reply = plan.reply; }
    else if (got.action === "change") { const plan = planNoteChange(held, got, { now, just: shown ?? keptThen }); held = plan.unchanged ? held : plan.notes; reply = plan.reply; next.shown = plan.id; }
    else return JSON.stringify(got);
    ({ shown, kept, left } = next); before = held.length !== was.length || held.some((note, i) => note !== was[i]) ? was : null; source = "memory"; return answer = reply;
  };
  return { say, texts: () => held.map(note => note.text), draft: () => draft };
}
const run = (talk, ...lines) => { for (const [said, want] of lines) { const got = talk.say(said); typeof want === "string" ? assert.equal(got, want, said) : assert.match(got, want, said); } return talk; };

test("a note is written line by line, and goes on in a second one when it is full", () => {
  const talk = run(chat([]), ["start a note called packing tips", /I started the note “Packing tips”.*say “done”/], ["roll shirts instead of folding", /It says now: “Packing tips: roll shirts instead of folding\.”/], ["and put socks in the shoes", /folding\. Put socks in the shoes\.”/], ["done", /^All right\. It says: “Packing tips/], ["add sunscreen to that note", /Sunscreen\.”/], ["read me packing tips", /^“Packing tips: roll shirts/]);
  assert.deepEqual(talk.texts(), ["Packing tips: roll shirts instead of folding. Put socks in the shoes. Sunscreen."]);
  const long = chat([]); long.say("make a note titled house rules"); for (let i = 0; i < 9; i++) long.say(`no loud music in the rooms after ${i + 1} at night`); assert.ok(long.texts().length > 1); assert.match(long.texts()[1], /^House rules, part 2: /); assert.ok(long.texts().every(text => text.length <= MEMORY_LIMITS.maxNoteChars));
  run(chat([]), ["new note, movies mike recommended", /I started the note/], ["parasite", /recommended: parasite/], ["what movies did mike recommend", /^The note says: “Movies mike recommended: parasite/], ["what's the weather", "<talk>"]);
  // Another order, a question or an end is no line of the note.
  for (const said of ["remind me at 5 to call", "what time is it", "open my calendar", "thanks"]) { const open = chat([]); open.say("start a note called boat repairs"); assert.equal(open.say(said), "<talk>", said); }
});

test("“take a note” asks for the words, and keeps the next sentence", () => {
  for (const said of ["take a note", "can you jot something down for me", "i want to write a note", "new note", "make a note", "take this down"]) run(chat([]), [said, "What should I write down?"], ["sure its the neighbors number 555 0199", /“The neighbors number 555 0199”/], ["whats the neighbors number", /^555 0199\. The note says/]);
  run(chat([]), ["take a note", "What should I write down?"], ["never mind", "All right, no note then."]); run(chat([]), ["take a note", "What should I write down?"], ["what time is it", "<talk>"]); run(chat([]), ["remember this", "What should I write down?"], ["my passport is in the top drawer", /top drawer/]);
});

test("the words of a note, without the words that ask for it", () => {
  for (const [said, want] of [["add a note under garden: tomatoes went in the third bed", "Garden: tomatoes went in the third bed."], ["save a note with the address 212 Oak Street, side door", "Address 212 Oak Street, side door."], ["keep this for later: 7 habits of highly effective people", "7 habits of highly effective people."], ["can you write down my size for shoes its 11", "My size for shoes is 11."],
    ["i have to remember that the lease ends in june", "The lease ends in June."], ["make a note of the wifi here, cafe latte 9", "The wifi here, cafe latte 9."], ["new note: filter size is 20x25", "Filter size is 20x25."], ["remember my library card number is 29004", "My library card number is 29004."]]) { const talk = chat([]); talk.say(said); assert.deepEqual(talk.texts(), [want], said); }
  assert.equal(chat([]).say("save my bank pin 4821"), "refused: secret"); for (const said of ["i need to remember to call mom", "make a note of that", "remind me to call the school"]) assert.equal(notesReal(said, { notes: KEPT_NOTES, now }), null, said);
  // One more right after it, and only what is clearly meant for the notes.
  run(chat([]), ["jot down gate code 7719", /gate code/i], ["and the alarm is 1234", /I will remember that: “The alarm is 1234”/]); run(chat([]), ["jot down gate code 7719", /gate code/i], ["and my dad is sick", "<talk>"]);
  run(chat(), ["show me all my ideas", /^3 notes about “idea”/], ["add one more idea, a booth at the flea market", /“Idea: a booth at the flea market”/]);
});

test("what changed puts the one note right, and what is only told is asked first", () => {
  run(chat(), ["i need to remember that jake changed to size 10", /^Changed\. The note now says: “Jake wears size 10 shoes\.”/], ["what size does jake wear", "The note says: “Jake wears size 10 shoes.”"]);
  run(chat(), ["jot down gate code 7719", /now says: “The gate code is 7719\.”/], ["update it to 9090", /9090/]);
  const talk = run(chat(), ["whats the gate code again", /^“The gate code is 4411\.”/], ["they changed it, its 5522 now", "Your note says: “The gate code is 4411.” Shall I change it to “The gate code is 5522”?"]); assert.equal(talk.texts()[0], "The gate code is 4411."); run(talk, ["yes", /now says: “The gate code is 5522/], ["undo", /back/]); assert.ok(talk.texts().includes("The gate code is 4411."));
  for (const [ask, told, want] of [["what did the mechanic say", "he came down to 420", "The mechanic quoted 420 for the brakes"], ["what did the mechanic say", "he said 400 is fine now", "The mechanic quoted 400 for the brakes"], ["when does maya fly", "she moved it to the 16th", "Maya flies to Lisbon on March 16"], ["when does the trash go out", "its wednesday now", "Trash goes out on Wednesday nights"], ["what was my locker number", "its 218 this year", "My locker number is 218"], ["find my note with the filter size", "i need a new one, its 20x25x1", "The furnace filter is 20x25x1"], ["whats the gate code", "new gate code is 3434", "The gate code is 3434"], ["whos our plumber", "the plumber is not dave anymore its mike", "The plumber is Mike, 555-0142"]]) { const one = chat(), texts = one.texts(); one.say(ask); assert.ok(one.say(told).endsWith(`Shall I change it to “${want}”?`), `${told}: ${one.say(told)}`); assert.deepEqual(one.texts(), texts); one.say("yes"); }
  run(chat(), ["what did the mechanic say", /480/], ["he came down to 420", /Shall I/], ["no leave it", /<talk>|stays/]); run(chat(), ["what did the mechanic say", /480/], ["he came down to 420", /Shall I/], ["no", "All right, the note stays as it is."]);
  // About something else, or about nothing in the note.
  for (const said of ["netflix went up to 17.99", "they pushed the meeting to 6", "i went to the gym", "make it a poem", "make it vegan", "it's for john smith", "how old is he", "what now", "what time is it", "my son is gone to college", "thats too much"]) { const one = chat(); one.say("what did the mechanic say"); assert.equal(one.say(said), "<talk>", said); }
});

test("an order changes it at once", () => {
  run(chat(), ["what gift ideas do i have", /headlamp/], ["mom already has a scarf, change it to gloves", /now says: “Mom wants gloves for Christmas\.”/]); run(chat(), ["what does mom want for christmas", /blue scarf/], ["make it a robe", /“Mom wants a robe for Christmas\.”/]);
  run(chat(), ["whos our plumber", /Dave/], ["call him dave johnson", /“The plumber is Dave Johnson, 555-0142\.”/], ["whats his number", /^555-0142\./]); run(chat(), ["what size is the furnace filter", /16x25x1/], ["add that i changed it today", /“The furnace filter is 16x25x1\. I changed it on January 5\.”/], ["when did i change the filter", /January 5/]);
  run(chat(), ["update my note about jake to size 10", /size 10 shoes/], ["make the gate code note say 5150", /5150/], ["replace dave with mike in the plumber note", /Mike, 555-0142/]); run(chat(), ["add a line to my garden note: get cedar boards", /south fence\. Get cedar boards\.”/], ["add to garden note get screws", /Get screws/]); run(chat(), ["combine the garden and podcast notes", /They are one note now: “Idea for the garden.*old houses\.”/]);
  const talk = run(chat(), ["make the plumber note shorter", /in the Ask bar/]); assert.equal(talk.draft(), "Change my note about plumber to: The plumber is Dave, 555-0142"); run(talk, ["change my note about plumber to: The plumber is Dave", /now says: “The plumber is Dave\.”/]); run(chat(), ["whats the gate code", /4411/], ["thats wrong", /in the Ask bar/]);
});

test("a question is answered with the note, or that it doesn't say", () => {
  for (const [said, want] of [["when does maya fly", "Maya flies to Lisbon on March 14"], ["what did the dentist say", "The dentist said to come back in six months"], ["whats that book i wanted to read", "Book to read: The Overstory"], ["whats the living room color", "Living room paint is Sherwin Williams Sea Salt"], ["what oil does the car take", "The car needs oil, 5W-30"], ["who did i say the plumber was", "The plumber is Dave, 555-0142"], ["do we have a plumber", "The plumber is Dave, 555-0142"], ["what was my podcast idea", "Idea: start a podcast about old houses"], ["do i have anything written down about paint", "Living room paint is Sherwin Williams Sea Salt"], ["i cant find my note about the dentist", "The dentist said to come back in six months"], ["do you have the number of the plumber", "The plumber is Dave, 555-0142"]]) assert.ok(chat().say(said).startsWith(`“${want}.”`), `${said}: ${chat().say(said)}`);
  run(chat(), ["what did i say about the anniversary", /Luigi's/], ["which table was it", /^The note says: “Our anniversary/], ["what was the restaurant called", /^The note says/]); run(chat(), ["whats the living room color", /Sea Salt/], ["what store was it", /^The note doesn't say\. All it has is/]);
  run(chat(), ["when does maya fly", /March 14/], ["what day is that", /^March 14, 2027 is a Sunday/], ["remind me a week before", ">> remind me on March 7 that Maya flies to Lisbon on March 14"]); run(chat(), ["what did the dentist say", /six months/], ["when was that", /^You asked me to keep it on Tuesday, December 15, 2026/], ["how long ago was that", /21 days ago/]);
  for (const said of ["what's my shoe size", "who's winning", "any ideas for the weekend", "show me the garden", "read me a book", "how much does my car cost", "when is the next train to lisbon", "how much is a plumber", "what should i get dad", "is march 14 a sunday"]) assert.equal(notesAsked(said, { notes: KEPT_NOTES, now }), null, said);
  // Where another reader of what was told knows it, that one answers.
  assert.equal(notesAsked("when does maya fly", { notes: KEPT_NOTES, now, told: () => ({}) }), null);
});

test("notes by day, the oldest and the newest, and the ones among them", () => {
  run(chat(), ["what have i written down in the last two weeks", /^5 notes in the last two weeks/], ["which of those are about the brakes", /^“The mechanic quoted 480/]); run(chat(), ["what did i save in december", /^13 notes in December/], ["just the ones about the car", /^“The car needs oil/], ["delete those", "Forgotten. The car needs oil, 5W-30."]);
  run(chat(), ["what did i write yesterday", /mechanic/]); run(chat(KEPT_NOTES, { journal: () => true }), ["what did i write yesterday", /^“The mechanic|^<talk>/]); run(chat(), ["what did i write on christmas", /^You kept no note on Christmas\./], ["what have i noted since friday", /^2 notes since Friday/]); run(chat(), ["show me my notes from before christmas", /^16 notes from before Christmas/]); run(chat(), ["anything in my notes from october", /no note in October/]);
  run(chat(), ["how many notes do i have", /^You have 20 notes\. The newest one says/], ["what was the first one", /gate code/], ["and the newest", /mechanic/]); run(chat(), ["show me all my ideas", /^3 notes/], ["which idea was first", /garden/], ["what about the house", /old houses/]); run(chat(), ["what did i write about maya's trip", /The closest is:.*Maya flies|^“Maya/s]);
});

test("a note that is done goes, and comes back", () => {
  run(chat(), ["whats that book i wanted to read", /Overstory/], ["i finished it, take it off", "Forgotten. Book to read: The Overstory."], ["what else did i want to read", "Nothing else in your notes says so."]); run(chat(), ["what oil does the car take", /oil/], ["i changed the oil, remove that note", /^Forgotten\. The car/]);
  run(chat(), ["delete the one about the locker", "Forgotten. My locker number is 212."], ["oops bring it back", /back/]); run(chat(), ["i dont need the note about the podcast anymore", /^Forgotten\. Idea: start/], ["and get rid of the garden one too", /^Forgotten\. Idea for the garden/], ["what ideas are left", /headlamp/]);
  const talk = run(chat(), ["delete notes from november", /^That is 5 notes:[\s\S]*Shall I delete them\?$/]); assert.equal(talk.texts().length, 20); run(talk, ["yes", /^Forgotten, all 5/]); assert.equal(talk.texts().length, 15); run(chat(), ["delete all notes older than a month", /^That is 7 notes/], ["no", "All right, they all stay."]);
  run(chat(), ["delete my oldest note", "Forgotten. The gate code is 4411."]); run(chat(), ["delete my last two notes", /^Forgotten, both/]); run(chat([]), ["note that i lent sarah my drill", /drill/], ["she gave it back", /Shall I delete it\?$/], ["yes", /^Forgotten/]);
});

test("from a note to a reminder, the calendar, a list or another language", () => {
  run(chat([]), ["note: call the school about the field trip friday", /field trip Friday/], ["turn that into a reminder", ">> remind me to call the school about the field trip Friday"]); run(chat([]), ["take a note", /write down/], ["pick up the cake friday at 4", /cake/], ["put it on my calendar", ">> add pick up the cake Friday at 4 to my calendar"]);
  run(chat(), ["put my gift ideas on a list", ">> add a headlamp to my gift ideas list"]); run(chat(), ["whats the gate code", /4411/], ["add that to my to-do list", ">> add The gate code is 4411 to my to-do list"]); run(chat(), ["whats the gate code", /4411/], ["say it in spanish", '>> translate "The gate code is 4411" to spanish']); run(chat(), ["can i share the plumbers number with my wife", /ready to copy: “555-0142”/], ["text it to her", /555-0142/]);
});

test("what notes can't do is said, with what works", () => {
  for (const [said, want] of [["tag the paint note as house", /no folders or tags/], ["make a folder for house notes", /no folders or tags/], ["pin the gate code", /can't be pinned/], ["put the gate code at the top of my notes", /can't be pinned/], ["sort my notes by date", /newest on top/], ["lock the note with the wifi password", /can't be locked/], ["how many notes can i have", /Up to 1,000 notes, each up to 200 characters long\. You have 20 now/], ["do my notes sync to my phone", /connect them over your own Wi-Fi/], ["do you delete old notes", /^No\./], ["are notes and lists the same thing", /^No\./], ["write down everything i say", /don't write along/], ["save this conversation as a note", /doesn't fit in one/], ["which notes can i delete", /your oldest/], ["remove duplicates from my notes", /never keep the same note twice/], ["put the plumber in my contacts", /can't reach your contacts/], ["make a copy of the dentist note", /same thing twice/]]) assert.match(chat().say(said), want, said);
  for (const said of ["move milk to the top", "keep this conversation at the top, please", "put this in my notes", "sort my photos", "make a folder for my photos", "share my wifi with guests"]) assert.equal(notesAsked(said, { notes: KEPT_NOTES, now }), null, said);
});

test("like for like, and the fewest words that name a note", () => {
  assert.equal(swapped("The gate code is 4411.", "5522"), "The gate code is 5522"); assert.equal(swapped("Rent is $900.", "950"), "Rent is $950"); assert.equal(swapped("The class is on May 3rd.", "the 4th"), "The class is on May 4th"); assert.equal(swapped("The sitter comes at 6 pm.", "7 pm"), "The sitter comes at 7 pm"); assert.equal(swapped("From 3 to 5.", "6", "", true), null, "two numbers: not clear which"); assert.equal(swapped("Bob lives at 14 elm street.", "22 pine road"), "Bob lives at 22 pine road");
  assert.equal(handle(KEPT_NOTES[2], KEPT_NOTES), "plumber"); assert.equal(notesReal("", { notes: KEPT_NOTES }), null); assert.equal(notesAsked("please", { notes: [] }), null);
});
