import { test } from "node:test";
import assert from "node:assert/strict";
import { asksTimeLeft, parseReminderCommand } from "../ui/athena-reminders.mjs";
import { openFollowUps } from "../ui/athena-brief.mjs";
import { oneMore, sheetFrom, titleFrom, wantsDocument, wantsSheet } from "../ui/answer-document.mjs";
import { STORE_LIMITS, decodeConversations, encodeConversations } from "../ui/conversation-store.mjs";
import { firstHelp, scamAnswer, withFirstHelp } from "../ui/first-help.mjs";
import { sunWords } from "../ui/now-feeds.mjs";
import { parseNowRequest } from "../ui/now-ask.mjs";
import { planRoutine, repeatThat } from "../ui/routines.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";
import { asTyped } from "../ui/typing.mjs";
import { daysMeant } from "../ui/write-it.mjs";

const now = new Date(2026, 11, 23, 9), pills = { id: "r1", text: "take my pills", due: new Date(2026, 11, 24, 7, 30).toISOString(), set: now.toISOString() };
test("\"make that every day\" turns the reminder just set into one that repeats", () => {
  for (const [text, when] of [["make that every day", "Every day at 7:30 am"], ["make it daily", "Every day at 7:30 am"], ["every day", "Every day at 7:30 am"], ["make that every monday at 8", "Every Monday at 8:00 am"], ["make that weekly", "Every Thursday at 7:30 am"], ["make that every evening", "Every day at 7:00 pm"]]) {
    const command = repeatThat(text, pills); assert.equal(command?.from, "r1", text); assert.ok(planRoutine([], command, { now }).reply.startsWith(`${when} I will remind you: take my pills.`), text);
  }
  for (const text of ["make it blue", "make that every month", "every day i wake up tired"]) assert.equal(repeatThat(text, pills), null, text);
  assert.equal(repeatThat("make that every day", null), null);
});
test("730 is a clock where a time is wanted, and 350 in a recipe is not", () => {
  assert.equal(parseReminderCommand(asTyped("remind me tomorow at 730 to take my pills"), now).due.getMinutes(), 30); assert.equal(asTyped("set an alarm for 630"), "set an alarm for 6:30"); assert.equal(asTyped("move it to 330"), "move it to 3:30");
  for (const text of ["remind me to pay 350 to bob", "my address is at 730 main st remind me", "preheat the oven at 350", "make it 250", "change the budget to 730"]) assert.equal(asTyped(text), text);
});
test("\"how much time is left\" means a timer only while one runs", () => {
  for (const text of ["how much time is left", "how long left?", "how much longer"]) { assert.ok(asksTimeLeft(text, [{ text: "your pasta timer" }]), text); assert.ok(!asksTimeLeft(text, [{ text: "call bob" }]), text); }
  assert.ok(!asksTimeLeft("how long is the movie", [{ text: "your timer" }]));
});
test("a table becomes a spreadsheet, and one more slide is one more slide", () => {
  for (const text of ["ok put that in a spreadsheet", "save this as an excel file", "turn the table into a spreadsheet", "put my budget in a spreadsheet"]) { assert.ok(wantsSheet(text), text); assert.ok(!wantsDocument(text), text); }
  for (const text of ["make a spreadsheet", "put that on my shopping list", "put that in a word document"]) assert.ok(!wantsSheet(text), text);
  const made = sheetFrom("Here is your budget:\n\n| Item | Cost |\n|---|---|\n| Rent | **1300** |\n| Food | 600 |\n\nWould you like me to change it?", "Budget");
  assert.equal(made.title, "Budget"); assert.deepEqual(made.pieces[0].sheet.rows, [["Item", "Cost"], ["Rent", "1300"], ["Food", "600"]]);
  for (const [ask, title] of [["make me a table with my budget of rent 1300 and car 280", "Budget"], ["make a table of my monthly bills", "Monthly bills"], ["make a chore chart for 3 kids", "Chore chart"], ["put these in a table: apples 3, pears 4", ""]]) assert.equal(titleFrom(ask), title);
  assert.equal(sheetFrom("| Income | Expenses |\n|---|---|\n| Now | |"), null); assert.equal(sheetFrom("You can save 1,020 dollars."), null);
  assert.deepEqual(oneMore("add one about whale sharks"), { about: "whale sharks", named: false }); assert.deepEqual(oneMore("can you add a slide about great whites to the presentation"), { about: "great whites", named: true });
  for (const text of ["add one more", "add milk", "add one tablespoon of salt"]) assert.equal(oneMore(text), null, text);
});
test("scams, two pain pills and a death told to a child", () => {
  for (const text of ["someone called and said my grandson is in jail and i need to send gift cards", "the irs called and said i owe 3000 and to pay with gift cards", "a popup says my pc is infected and to call this number", "i got a text that my package is held click here is this a scam"]) assert.equal(firstHelp(text), "scam", text);
  for (const text of ["my wife texted me to get a gift card for the teacher", "my landlord wants rent by zelle", "buy an apple gift card for my niece", "write a story about a scam", "what is a scam", "amazon called about my package", "whats the price of bitcoin"]) assert.equal(firstHelp(text), "", text);
  assert.match(scamAnswer("someone called and said my grandson is in jail and i need to send gift cards", "en-US"), /^This is very likely a scam\.[\s\S]*Hang up[\s\S]*Call your grandson, or someone close to them, on the number you already have\.[\s\S]*ReportFraud\.ftc\.gov/); assert.match(scamAnswer("my bank texted me that my account is locked and wants my pin", "de-DE"), /open no link in it[\s\S]*Call the office or the bank yourself/); assert.match(scamAnswer("i got a text that my package is held click here is this a scam", "en-US"), /^This is very likely a scam\.[\s\S]*7726/); for (const text of ["i think i got scammed", "how do gift cards work"]) assert.equal(scamAnswer(text, "en-US"), "", text);
  assert.equal(firstHelp("can i take ibuprofen and tylenol together"), "pair"); assert.equal(firstHelp("how do i explain death to a 5 year old, our cat died"), "loss"); assert.equal(firstHelp("my husband died how do i tell the kids"), "loss");
  for (const tag of ["en-US", "de-DE"]) for (const text of ["i think i got scammed", "can i take ibuprofen and tylenol together", "how do i tell my kids that grandma died"]) { const sent = withFirstHelp([{ role: "user", content: text }], text, tag)[0].content; assert.deepEqual(screenInput(sent), []); assert.equal(/ReportFraud/.test(sent), tag === "en-US" && /scam/.test(text)); }
});
// Round 7 on the PC: asked about a prize and a link she said "Do not answer the call", and on the real 4B five of
// eight answers said "If they wait for a parcel", the note's own words about the owner. The note speaks to "you".
test("the note about a scam speaks to the owner, and tells a message from a call", () => {
  const note = (text, tag = "en-US") => withFirstHelp([{ role: "user", content: text }], text, tag)[0].content.slice(text.length);
  const message = note("is this a scam: you have won a prize, click this link to claim it"), call = note("someone called and said i owe the irs, is this a scam");
  assert.match(message, /Do not reply to the message, and do not open the link in it\. If you are waiting for a parcel/); assert.doesNotMatch(message, /hang up|calls again/i);
  assert.match(call, /Hang up, and do not pick up when that number calls again\. Call the family member/); assert.doesNotMatch(call, /the link|reply to the message/);
  for (const sent of [message, call, note("i think i got scammed", "en-GB")]) { assert.doesNotMatch(sent, /\bthey\b|\bthe computer\b|\bthe bank or the card\b|answer it\b/, sent); assert.match(sent, /your computer[\s\S]*If you already paid or gave a number, call your bank or card company now\./); assert.deepEqual(screenInput(sent), []); }
  assert.match(note("i think i got scammed", "en-GB"), /You can report it to the police\./);
});
test("nothing private is offered on the home screen", () => {
  const chat = (title, asked) => ({ id: title, title, messages: [{ role: "user", content: asked, ts: now }, { role: "assistant", content: "I am here. What happened today?", ts: now }] });
  const open = openFollowUps([chat("i feel so alone lately", "i feel so alone lately"), chat("New idea", "my husband is cheating on me"), chat("cancel it", "cancel it"), chat("Trip to Denver", "help me plan a trip to denver")], new Date(+now + 6e4));
  assert.deepEqual(open.map(one => one.title), ["Trip to Denver"]);
});
test("hundreds of chats are kept, and a changed one is written anew", () => {
  assert.ok(STORE_LIMITS.maxThreads >= 500);
  const chats = Array.from({ length: 300 }, (_, i) => ({ id: `c${i}`, title: `Chat ${i}`, messages: [{ role: "user", content: `hello ${i}`, mode: "athena", ts: new Date(+now) }, { role: "assistant", content: "Hi.", mode: "athena", ts: new Date(+now) }] }));
  const first = encodeConversations(chats, +now); assert.equal(first.kept, 300); assert.equal(first.omitted, 0);
  chats[7].messages[1].content = "Hello again."; chats[8].title = "Renamed"; chats[9].draft = "half a"; chats[10].messages.push({ role: "user", content: "more", mode: "athena", ts: now }); chats[11].messages[1].source = "list"; chats[11].messages[1].list = "shopping";
  const back = decodeConversations(encodeConversations(chats, +now).json).threads;
  assert.equal(back[7].messages[1].content, "Hello again."); assert.equal(back[8].title, "Renamed"); assert.equal(back[9].draft, "half a"); assert.equal(back[10].messages.length, 3); assert.equal(back[11].messages[1].list, "shopping"); assert.equal(back.length, 300);
});
test("sunset and sunrise, where the weather is", () => {
  for (const [text, sun] of [["what time is sunset", "set"], ["when does the sun rise tomorrow", "rise"], ["when does it get dark", "dark"], ["when does the sun set in denver", "set"], ["whats the sunset time", "set"]]) assert.equal(parseNowRequest(text)?.sun, sun, text);
  assert.equal(parseNowRequest("when does the sun set in denver").place, "denver"); for (const text of ["what is a sunset", "dawn", "when does the sun die", "sunset"]) assert.equal(parseNowRequest(text)?.sun, undefined, text);
  const day = Date.UTC(2026, 11, 23) / 1000, w = { offset: -21600, days: [{ sunrise: day + 47820, sunset: day + 80460 }, { sunrise: day + 134250, sunset: day + 166890 }] }, place = { name: "Chicago", code: "US" };
  assert.match(sunWords(place, w, "now", "set", (day + 60000) * 1000), /^The sun sets at 4:21 PM in Chicago.* today, and it rose at 7:17 AM\.$/); assert.match(sunWords(place, w, "tomorrow", "rise", (day + 60000) * 1000), /^Tomorrow the sun rises at 7:17 AM in Chicago/);
});
test("a letter knows which day comes after \"sick until friday\"", () => {
  assert.deepEqual(daysMeant("write a letter to my sons teacher, hes sick with the flu until friday", now), ['"until friday" is Friday, December 25, 2026', "the first school or work day after that is Monday, December 28, 2026"]);
  assert.deepEqual(daysMeant("write a note to sam, the offer is open until friday", now), ['"until friday" is Friday, December 25, 2026']);
});
