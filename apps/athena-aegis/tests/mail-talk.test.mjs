// MAIL-TALK-1: everyday sentences about email, when letters came, and which
// letter "the second one" is.
import test from "node:test";
import assert from "node:assert/strict";
import { CANNOT_WORDS, addressInNotes, everyName, inSpan, lettersFrom, lettersWords, parseMailRequest, sendsLetter, signsLetter, sinceText, spanOf, whichShown } from "../ui/mail-talk.mjs";

const now = new Date(2026, 11, 29, 13), at = (day, hour = 9) => +new Date(2026, 11, day, hour) / 1000;
const head = (name, address, subject, when, unread = false) => ({ from: [{ name, address }], subject, when, unread });
const SAM = head("Sam Rivers", "sam@example.org", "Dinner", at(29), true), BANK = head("Your Bank", "help@bank.example", "Statement", at(28)), OLD = head("Sam Rivers", "sam@example.org", "Lake", at(22));
const short = r => r && [r.do, r.from ?? r.to ?? r.who ?? r.words ?? r.what, r.brief, r.when, r.fresh && "fresh", r.newest && "newest", r.loose && "loose"].filter(p => p !== undefined && p !== false).join(" | ");
const all = (cases, just) => { for (const [text, want] of Object.entries(cases)) assert.equal(short(parseMailRequest(text, just)), want, text); };

test("writing, the way people say it", () => all({
  "email mom I'm running late": "write | mom | I'm running late", "send Bob an email about dinner": "write | Bob | about dinner", "shoot an email to Dave about the game": "write | Dave | about the game",
  "can you email Sarah and tell her I'll be there at 5?": "write | Sarah | I'll be there at 5?", "let Sarah know by email that I'm sick": "write | Sarah | I'm sick", "email bob@example.com hello there": "write | bob@example.com | hello there",
  "write a thank you email to grandma": "write | grandma | a thank you email", "write a complaint email to the airline about my lost bag": "write | airline | a complaint email, about my lost bag", "email my doctor to reschedule": "write | doctor | to reschedule",
  "email mom and dad that we land at 6": "write | mom and dad | we land at 6", "email Sam Rivers I can't make it": "write | Sam Rivers | I can't make it", "help me write an email to my boss": "write | boss | ", "email Bob": "write | Bob | ",
  "email mom and Sam I'm running late": "write | mom and Sam | I'm running late", "email my wife I love you": "write | wife | I love you",
  "email this to mom": "answer | mom", "email me that": "answer | me", "send this to bob@example.com": "answer | bob@example.com",
}));
test("reading, with the day it came", () => all({
  "emails from today": "new | today", "who emailed me today?": "new | today", "read yesterday's emails": "new | yesterday", "did I get any emails this week": "new | this week", "emails from the last 3 days": "new | the last 3 days",
  "did Sam email me today?": "from | Sam | today", "any emails from Sam since monday": "from | Sam | since monday", "any new emails from Sam?": "from | Sam | fresh", "summarize today's emails": "sum | today",
  "show me unread emails": "new", "how many unread emails do I have": "new", "check if I have any new emails": "new", "anything important in my inbox?": "sum", "read my last email": "read | newest", "what did Bob say in his email": "read | Bob",
  "any emails about the invoice?": "find | invoice", "find emails about the lease from last month": "find | lease | last month", "find the email about the flight on monday": "find | flight on monday",
  "what's Bob's email address?": "address | Bob | loose", "has the landlord written back?": "from | landlord | loose", "reply to Sarah that I'll be there": "reply | Sarah | I'll be there | loose", "check if Sam emailed me": "from | Sam",
}));
test("what she can't do is said, not played", () => {
  all({ "delete that email": "cannot | delete", "delete the email from Groupon": "cannot | delete", "star that email": "cannot | move", "forward the email from Ana to Bob": "cannot | forward", "mark all as read": "cannot | allread", "unsubscribe from Groupon": "cannot | leave | loose", "save the attachment": "cannot | file | loose", "did I reply to Sarah": "cannot | sent | loose", "reply all with thanks": "cannot | all" });
  for (const words of Object.values(CANNOT_WORDS)) assert.match(words, /^I (?:can't|can mark one|answer only)/);
});
test("ordinary talk stays ordinary", () => {
  for (const text of ["email marketing is dead", "email me when it's done", "email mom chicken is ready", "email etiquette tips", "Email Marketing", "reply in French", "reply with one word", "reply to me in Spanish", "respond to customers in a friendly tone", "write back", "write me a story", "write a letter to Santa", "delete my email account", "how do I delete an email", "what's my email address", "what is a good email address for a bakery", "did you email me", "did he write back", "who wrote to the Corinthians", "remind me to email Dave", "write an example email to a customer", "send that to the kitchen", "read the second one", "delete it", "tell him yes", "next one"]) assert.equal(parseMailRequest(text), null, text);
});
test("what the last answer showed can be meant without its name", () => {
  const just = { heads: [SAM, BANK, OLD], at: null }, ask = (text, on = just) => { const r = parseMailRequest(text, on); return r && [r.do, "pick" in r ? whichShown(r.pick, on) : r.what ?? r.from, r.brief].filter(p => p !== undefined).join(" | "); };
  assert.equal(ask("read the second one"), "read | 1"); assert.equal(ask("the last one"), "read | 2"); assert.equal(ask("read the one from the bank"), "read | 1"); assert.equal(ask("open the first one"), "show | 0"); assert.equal(ask("read the fifth one"), "read | -2");
  assert.equal(ask("reply to the first one saying yes, seven is fine"), "reply | 0 | yes, seven is fine"); assert.equal(ask("reply to Sam that I'm in"), "reply | Sam | I'm in"); assert.equal(ask("read it"), "read | -1", "three letters, none picked: she asks"); assert.equal(ask("sum them up"), "sum");
  // Telling someone needs one letter in hand.
  assert.equal(ask("tell him yes"), null); const one = { ...just, at: 1 };
  assert.equal(ask("tell him yes", one), "reply | 1 | yes"); assert.equal(ask("next email", one), "read | 2"); assert.equal(ask("next email", { ...just, at: 2 }), "read | -2"); assert.equal(ask("what does it say?", one), "read | 1"); assert.equal(ask("mark it as unread", one), "mark | 1"); assert.equal(ask("delete it", one), "cannot | delete");
  for (const text of ["tell me a joke", "thanks", "what's the weather", "open the window", "reply in French", "show me that on the map"]) assert.equal(ask(text, one), null, text);
});
test("days are the owner's own days", () => {
  const days = when => inSpan([SAM, BANK, OLD], spanOf(when, now)).map(h => h.subject).join();
  assert.equal(days("today"), "Dinner"); assert.equal(days("yesterday"), "Statement"); assert.equal(days("this afternoon"), ""); assert.equal(days("since yesterday"), "Dinner,Statement"); assert.equal(days("this week"), "Dinner,Statement"); assert.equal(days("last week"), "Lake"); assert.equal(days("the last 3 days"), "Dinner,Statement"); assert.equal(days("monday"), "Statement"); assert.equal(days("tuesday"), "Dinner"); assert.equal(days("last tuesday"), "Lake"); assert.equal(days("the last 2 hours"), "");
  assert.equal(sinceText(spanOf("yesterday", now)), "27-Dec-2026"); assert.equal(sinceText(spanOf("today", new Date(2027, 0, 1))), "31-Dec-2026");
});
test("the right letters for a name, and an address from her notes", () => {
  const ana = head("Ana Silva", "ana@example.org", "Hi", 1), shop = head("Banana Shop", "news@banana.example", "Sale", 2);
  assert.deepEqual(lettersFrom("Ana", [shop, ana]), [ana]); assert.deepEqual(lettersFrom("bank", [BANK, SAM]), [BANK]); assert.deepEqual(lettersFrom("李", [BANK, SAM]), []);
  const notes = ["Mom's email is ana@example.org.", "Sam likes tea", "the team is a@x.org and b@x.org"]; assert.equal(addressInNotes("mom", notes), "ana@example.org"); assert.equal(addressInNotes("ana", notes), "", "the address itself is no name"); assert.equal(addressInNotes("team", notes), ""); assert.equal(addressInNotes("mom", [...notes, "mom's old email is m@example.org"]), "");
  assert.deepEqual(everyName("my mom and Dad"), ["mom", "Dad"]);
});
test("she says what came, and never yes to a letter from last week", () => {
  const say = (request, heads, more = {}) => { const span = request.when && spanOf(request.when, now); return lettersWords({ heads, shown: inSpan(heads, span).filter(h => !request.fresh || h.unread), ...more }, request, now); };
  assert.match(say({ do: "from", from: "Sam", when: "today" }, [OLD]), /^Nothing came from “Sam” today\. This is the latest:\n- \*\*Sam Rivers\*\*: Lake/); assert.match(say({ do: "from", from: "Sam", when: "today" }, [SAM, OLD]), /^Yes, one letter today:\n- /); assert.match(say({ do: "from", from: "Sam", fresh: true }, [OLD]), /^Nothing unread from “Sam”/);
  assert.match(say({ do: "from", from: "Sam" }, [SAM, OLD]), /^Yes, 2 letters:\n1\. .*\n2\. /); assert.equal(say({ do: "new", when: "yesterday" }, [SAM]), "No letter came yesterday."); assert.match(say({ do: "new", when: "since monday" }, [SAM, BANK]), /^2 letters came since Monday, one of them unread:/); assert.match(say({ do: "new", when: "today" }, [SAM]), /^One letter came today, unread:/);
  assert.match(say({ do: "new" }, [SAM], { unread: 1 }), /^You have one unread letter:\n- /); assert.match(say({ do: "from", from: "landlord" }, []), /found no letter from “landlord”\. I look for the name as it stands/);
});
test("“send it” after a letter in the chat takes that letter", () => {
  const wrote = (ask, content = "Subject: Lunch\n\nDear Sarah,\n\nAre you free on Friday?", more = {}) => [{ role: "user", content: ask }, { role: "assistant", content, ...more }];
  for (const said of ["send it", "Looks good, send it", "ok send the email now", "can you send it please?", "email it"]) assert.deepEqual(sendsLetter(said, wrote("write an email to my boss")), { do: "answer", to: "" }, said);
  assert.equal(sendsLetter("send it", wrote("draft an email to Sarah@Example.com about lunch"))?.to, "sarah@example.com"); assert.equal(sendsLetter("send it to mom", wrote("write an email about dinner"))?.to, "mom");
  assert.equal(sendsLetter("send it", wrote("tell me a joke", "Why did the chicken cross the road?")), null); assert.equal(sendsLetter("send it", wrote("read it", "Subject: Lunch", { source: "mail" })), null); assert.equal(sendsLetter("send it", []), null);
  for (const said of ["send it as a text", "send help", "make it shorter", "don't send it", "send it tomorrow at 9"]) assert.equal(sendsLetter(said, wrote("write an email to my boss")), null, said);
});
test("“sign it Tom Baker” keeps the whole letter", () => {
  const letter = "Subject: Leak\n\nDear Sir,\n\nMy sink leaks.\n\nSincerely,  \n[Your Name]", after = (content, more = {}) => [{ role: "user", content: "write an email" }, { role: "assistant", content, ...more }];
  assert.equal(signsLetter("sign it Tom Baker", after(letter)), letter.replace("[Your Name]", "Tom Baker")); assert.equal(signsLetter("Please sign it as tom baker.", after(letter)), letter.replace("[Your Name]", "Tom Baker"));
  assert.match(signsLetter("sign the email with Ann", after(letter.replace("[Your Name]", "Tom Baker"))), /Sincerely,\s*\nAnn$/); assert.match(signsLetter("sign it from Ann", after("Dear Sam,\n\nSee you soon.\n\nBest,\nTom")), /See you soon\.\n\nBest,\nAnn$/);
  for (const [said, on] of [["sign it with love", letter], ["sign it with a joke", letter], ["end it with a question", letter], ["sign me up", letter], ["sign it Tom", "Here is a joke."], ["finish it", letter], ["make it shorter", letter]]) assert.equal(signsLetter(said, after(on)), "", said);
  assert.equal(signsLetter("sign it Tom", after(letter, { source: "mail" })), "");
});
