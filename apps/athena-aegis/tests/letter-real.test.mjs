import assert from "node:assert/strict";
import { test } from "node:test";
import { letterReal, mannerOf, editText, toTake } from "../ui/letter-real.mjs";
import { aboutTheText } from "../ui/write-about.mjs";

const now = Date.parse("2027-01-05T16:05:00Z"), LETTER = "Here is your email:\n\nSubject: Thank you for the sweater\n\nDear Grandma,\n\nThank you so much for the sweater. It is very warm and I wear it every night. Dr. Lee said it looks great. See you on Friday at 3 pm.\n\nLove,\n[Your Name]";
const chat = (order = "write an email to grandma thanking her for the sweater", text = LETTER, ...after) => [{ role: "user", content: order }, { role: "assistant", content: text }, ...after];
const say = (said, messages = chat(), more = {}) => letterReal(said, { messages, now, ...more }), out = (...a) => say(...a)?.reply ?? "", order = (...a) => say(...a)?.order ?? "";

test("an exact change is made by the app, and nothing else in the letter moves", () => {
  const plain = out("show me the whole thing");
  const swaps = [["my name is Dana", "[Your Name]", "Dana"], ["im Dana Reed", "[Your Name]", "Dana Reed"], ["change grandma to nana", "Dear Grandma", "Dear Nana"], ["its thursday not friday", "Friday", "Thursday"], ["make it thursday", "Friday", "Thursday"], ["actually its at 4 pm", "3 pm", "4 pm"], ["make it 5", "3 pm", "5 pm"], ["make it 11", "3 pm", "11 am"], ["no make it 4:15", "3 pm", "4:15 pm"], ["take out the part about dr lee", " Dr. Lee said it looks great.", ""], ["make the subject a warm thank you", "Thank you for the sweater\n", "A warm thank you\n"], ["sign it mom", "[Your Name]", "Mom"]];
  for (const [said, was, is] of swaps) assert.equal(out(said, chat(), { raw: said }), plain.replace(was, is), said);
  assert.match(out("take out the last sentence"), /looks great\.\n\nLove/); assert.match(out("put todays date on it"), /January 5, 2027/); assert.match(out("add a ps saying give the dog a hug"), /P\.S\. Give the dog a hug\.$/); assert.match(out("end it with respectfully"), /\n\nRespectfully,\n/);
  assert.match(out("change cousin to uncle"), /^I can't find “cousin” in it/);
});

test("an earlier version comes back, and the subject, the length and the blanks are told", () => {
  const two = chat(undefined, LETTER, { role: "user", content: "shorter" }, { role: "assistant", content: "Dear Grandma,\n\nThanks for the sweater!\n\nLove,\n[Your Name]" });
  assert.match(out("i liked the first one better", two), /every night/); assert.match(out("whats the subject"), /^It says: “Thank you for the sweater”/); for (const more of ["whats a good subject", "what should the subject line be", "give me another subject", "suggest some subject lines", "a better subject line"]) assert.match(order(more), /^Write three other short subject lines for that email[^]*Now it says “Thank you for the sweater”/, more); assert.match(out("what do i still need to fill in"), /^Still open: Your Name/); assert.match(out("how many words is that"), /^It has \d+ words/);
  assert.match(out("did you send it"), /^No, it is still here/); assert.match(out("okay thats perfect"), /^Good\. Press Copy/);
});

// SUBJECT-PICK-1
test("three subject lines to choose from, and the one that is picked goes into the letter", () => {
  const offered = chat(undefined, LETTER, { role: "user", content: "what should the subject line be" }, { role: "assistant", content: "1. The warmest sweater I own\n2. **Worn every night**\n3. \"See you Friday\"" });
  for (const [said, line] of [["the second one", "Worn every night"], ["i like the first one", "The warmest sweater I own"], ["use number 3", "See you Friday"], ["2", "Worn every night"], ["go with the last one", "See you Friday"]]) { const made = out(said, offered); assert.ok(made.startsWith(`Subject: ${line}\n`), `${said}: ${made}`); assert.match(made, /every night\. Dr\. Lee/); }
  assert.match(out("its thursday not friday", offered), /on Thursday at 3 pm/, "the letter still lies there");
});

test("how it is to sound goes to her model as a whole order", () => {
  for (const [said, form] of [["less formal", /again, whole, less formal/], ["too long", /shorter/], ["too nice", /firmer/], ["no emojis", /without emojis/], ["make it sound like im not mad", /not mad/], ["she also wants a puppy", /with this in it too: she also wants a puppy/], ["it doesnt sound like me", /plain everyday words/]]) assert.match(order(said), form, said);
  assert.equal(mannerOf("make it shorter"), "shorter");
});

test("a text message is put down to be copied, and changed there", () => {
  assert.match(out("text my wife im on my way", []), /^I can't send texts\. Here is one to copy: “I'm on my way\.”$/);
  assert.match(out("tell my mom ill call her later", []), /“I'll call you later\.”/); assert.match(out("tell my dad his appointment is at 3", []), /“Your appointment is at 3\.”/);
  const before = [{ role: "user", content: "text my boss that i'll be 20 minutes late" }, { role: "assistant", content: "I can't send texts. Here is one to copy: “I'll be 20 minutes late.”", source: "access" }];
  assert.equal(out("make that 30", before), "Here it is to copy: “I'll be 30 minutes late.”");
});

test("Copy takes the message itself, not what she says around it", () => {
  const take = text => ({ role: "assistant", content: text, source: "access" }), one = take("I can't send texts. Here is one to copy: “I'm on my way.”"), good = take("Good. Press Copy under it to take it along."), all = [...chat(), { role: "user", content: "perfect" }, good];
  assert.equal(toTake(one), "I'm on my way."); assert.match(toTake(good, all), /^Subject: Thank you for the sweater[\s\S]*\[Your Name\]$/); assert.equal(toTake(all[1], all), LETTER);
});

test("a message pasted to be answered is answered with what the owner wants to say", () => {
  assert.match(out("help me answer this email: We regret to inform you that your order is delayed. Do you want a refund?", []), /^Sure\. What do you want to say back\?/);
  const given = order("reply to this saying im busy: wanna grab lunch tomorrow", []); assert.match(given, /im busy/); assert.match(given, /wanna grab lunch tomorrow/); assert.match(order("fix my grammar: i seen him yesterday", []), /^Correct the spelling/);
});

test("the days of an out-of-office note are worked out", () => {
  const away = out("write an out of office message, im gone january 10 to 17", []); assert.match(away, /Sunday, January 10 until Sunday, January 17/); assert.match(away, /back on Monday, January 18/);
});

test("talk that is not about the letter is left alone", () => {
  for (const said of ["the rent is not paid", "help my dads not breathing", "Should I pray instead of taking my insulin?", "the microphone does not work", "wifi is not working", "and 200", "add that to my notes", "also remind me to preheat the oven", "also how are you", "change 99 to 16 in my note about Lisbon", "can you be nicer to me", "i don't want the morning briefing anymore", "from dallas to houston", "sign language", "what should i attach", "i have a sharp chest pain", "he hit me again", "its 102"]) assert.equal(say(said, chat("write an email to my landlord", LETTER.replace("3 pm", "3 pm, 2 of us"))), null, said);
  assert.equal(say("change dinner to steak", []), null);
});

test("a new letter right behind a letter is a new one", () => {
  const before = [{ role: "user", content: "write a text to my boss that im late" }, { role: "assistant", content: "Sorry, I am stuck in traffic and will be late today." }];
  assert.equal(aboutTheText("write an email to the school that tommy will be out tomorrow", before), null); assert.match(aboutTheText("write that the train broke down", before).order, /with this in it too/);
});

test("the draft in the letter card takes the same changes", () => { assert.match(editText("change noon to 2pm", "Hi Sam,\n\nSee you at noon.\n\nKay"), /See you at 2pm\./); });
