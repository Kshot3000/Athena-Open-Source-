// JUST-TALK-1: plain talk is answered at once, everything else is thought over first.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { asksForAView, asksForWords, asksHerTaste, asksOwnLife, dressingFor, justTalking, leansBack, lostSomeone, onlyDoubts, onlyTold, remarksOnWeather, thinkingFor, withLossNote, withTalkNote } from "../ui/just-talk.mjs";
import { forgetReasoningPick, loadReasoningSettings, reasoningPicked, saveReasoningSettings } from "../ui/reasoning.mjs";
import { asksWhatToDo } from "../ui/reminder-day.mjs";
import { helpHint } from "../ui/everyday-help.mjs";

test("telling about a day, a feeling or her is talk", () => {
  for (const said of ["I had a really rough day at work", "my boss yelled at me in front of everyone", "I got the job!!", "we're having a baby!", "my husband forgot our anniversary", "guess what", "I'm home", "it's snowing here", "haha that's funny", "you're annoying", "do you ever get lonely?", "what's your favorite color", "are you a real person", "I love you", "no it's fine forget it", "ok, my dog is so lazy", "he taught me how to fish", "his name is Max", "happy new year"]) assert.equal(justTalking(said), true, said);
});

test("what needs a right answer is thought over", () => {
  for (const said of ["why is the sky blue", "how do I tie a tie", "what should I make for dinner", "I need a gift for my mom", "I want to learn guitar", "are you sure", "that's wrong", "can you make it shorter", "I have 3 apples and buy 12 more", "I can't log in to my email", "my dog ate chocolate", "my son has lice", "my brakes aren't working", "my toilet keeps running", "my baby has a fever", "I got bit by a dog", "I want to kill myself", "I took too many pills", "he hit me", "I am allergic to shrimp", "my package says delivered but its not here", "I have chest pain", "write a toast for my brother", "I'm home\nwhat is this: ls -la", "", "the second one"]) assert.equal(justTalking(said), false, said);
});

test("a line that belongs to a question is thought over with it", () => {
  assert.equal(justTalking("I live in a small apartment", ["should I get a cat or a dog"]), false);
  assert.equal(justTalking("I don't like mushrooms though", ["what should I make for dinner", "I have chicken and rice"]), false);
  assert.equal(justTalking("it was about money again", ["my wife and I had a fight"]), true);
  assert.equal(justTalking("haha that's funny", ["why did the chicken cross the road"]), true);
});

// SMALL-TALK-1
test("what people really say in a chat is talk, also right after how's it going", () => {
  const lines = readFileSync(new URL("./everyday/small-talk.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#"));
  assert.ok(lines.length > 250, String(lines.length));
  assert.deepEqual(lines.filter(line => !justTalking(line, ["hey Athena, how's it going"], true)), []);
  for (const said of ["slept like a baby", "work was crazy", "long day honestly", "what a week", "went fishing with my dad", "that made me laugh", "can't complain"]) assert.equal(justTalking(said), true, said);
  // Short words answer her question only when she asked one, and only in plain talk.
  for (const said of ["with my wife", "in Ohio", "old westerns mostly"]) assert.deepEqual([justTalking(said, ["I had a long day"], true), justTalking(said, ["I had a long day"]), justTalking(said, ["find me a good restaurant"], true), justTalking(said)], [true, false, false, false], said);
});
test("an order, a thing to look up and a danger are never talk, whatever stands before them", () => {
  for (const said of ["open my notes", "turn it up", "one more joke", "read it to me", "in Spanish", "shorter", "like I'm five", "best pizza in New York", "hotels in Miami", "gluten free dinner ideas", "say it again", "someone is breaking into my house", "took too much tylenol", "there's an intruder", "your voice isn't working", "there's no sound on my tv", "actually it's at 4", "thanks, now make it shorter", "after lunch ping me to call the bank", "dinner is at 6", "proofread this", "double that", "you made that up", "photosynthesis"])
    assert.equal(justTalking(said, ["I had a long day"], said !== "photosynthesis"), false, said);
});
// PLAIN-ADVICE-1
test("a question between people begins without the thought, one with a right answer does not", () => {
  for (const said of ["is it rude to say no", "yeah 20 years, should I say something or just let it go", "nothing, I'm just bored, do you think that's stupid", "I'm freaking out a little, is that normal", "what would you do", "do you think people can change", "am I a bad person", "the evenings are the worst, does it get easier", "should I call my mom"]) assert.equal(asksForAView(said), true, said);
  for (const said of ["is it bad to eat raw eggs", "should I call an ambulance", "is it normal to have a fever for a week", "should I go to the hospital", "is it ok to put hot soup in the fridge", "should I pay off my loan or invest", "is it too late to mail cards", "should I leave the oven on overnight", "why is the sky blue", "do you think it will rain", "how do I tie a tie", "should I take 2 pills"]) assert.equal(asksForAView(said), false, said);
  assert.equal(asksForAView("is that bad", ["I lied to my sister"]), true); assert.equal(asksForAView("is that bad", ["my tooth broke"]), false); assert.equal(asksForAView("should I go to work tomorrow", ["I think I have the flu"]), false);
});

// SHORT-WORDS-1
test("short words of her own begin without the thought, nothing long and nothing with facts in it", () => {
  for (const said of ["write a short poem about my dog Max", "what's a good name for a black cat", "give me a riddle", "write a text to my landlord, heater broken 3 days, nice but serious", "can you write a birthday message for my sister", "write a funny caption for a photo of my cat in a box", "what should I write in a card for a friend who lost her mom", "ideas for a date at home", "give me ideas for decorating my living room"]) assert.equal(asksForWords(said), true, said);
  for (const said of ["write a very long story of about 1500 words", "write a python function that reverses a string", "write a cover letter for a cashier job", "what song is this", "what's the meaning of life", "what note did I write yesterday", "write a poem and save it as a file", "give me three dinner ideas with chicken", "gluten free dinner ideas", "write an essay about whales", "write a eulogy for my dad", "write a poem in Spanish", "tell me a fact"]) assert.equal(asksForWords(said), false, said);
});

test("only the level nobody picked is changed", () => {
    assert.equal(thinkingFor(true, { level: "low" }), "off");
  assert.equal(thinkingFor(true, { level: "low", picked: true }), "low");
  for (const level of ["default", "medium", "high", "off"]) assert.equal(thinkingFor(true, { level }), level);
  assert.equal(thinkingFor(false, { level: "low" }), "low");
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) };
  assert.equal(reasoningPicked(storage), false);
  saveReasoningSettings({ level: "low" }, storage);
  assert.equal(reasoningPicked(storage), true);
  forgetReasoningPick(storage);
  assert.deepEqual([reasoningPicked(storage), loadReasoningSettings(storage, "bundled").level], [false, "low"]);
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /options\.reasoning\?\?thinkingFor\(talks\|\|reworks\|\|practices\|\|advises\|\|!!answers\.here\?\.toldNow\(content\)&&platform!=="android",\{level:state\.reasoning\.level,picked:reasoningPicked\(deviceStorage\(\)\)\}\)/);
  assert.match(app, /step===0&&talks&&answer\.tool_call[^]{0,200}talk:true/);
});

test("OPEN-DAY-1: what should I do is a wish for ideas, what do I have to do is about the plans", () => {
  for (const said of ["what should I do this weekend", "What should I do tonight?", "so what should we do tomorrow", "what else should i do today", "what should I do now", "what do we do", "What do I do now?"]) assert.equal(asksWhatToDo(said), true, said);
  for (const said of ["what do I have to do today", "what do I need to do", "what do we do about the roof", "what should I do about my boss", "what should I do if it rains", "what should I make tonight", "what's due today"]) assert.equal(asksWhatToDo(said), false, said);
});

test("a remark on the weather is talk, a question about it is not", () => {
  for (const said of ["it's snowing here", "It's so cold outside!", "its pouring again", "what a beautiful day", "it won't stop raining", "it is foggy this morning", "the snow is beautiful"]) {
    assert.equal(remarksOnWeather(said), true, said); assert.equal(justTalking(said, ["what should I make for dinner"]), true, said);
  }
  for (const said of ["is it raining?", "it's snowing?", "what's the weather", "will it rain tomorrow", "it's cold", "it's hot in the server room", "it's raining in Paris", "the pizza is cold", "it's dark matter"]) assert.equal(remarksOnWeather(said), false, said);
  const asked = [{ role: "user", content: "hi" }, { role: "user", content: "it's snowing here" }], sent = withTalkNote(asked, "it's snowing here");
  assert.match(sent[1].content, /^it's snowing here\n\n\(They are only remarking on the weather/);
  assert.equal(asked[1].content, "it's snowing here"); assert.equal(withTalkNote(asked, "I'm home"), asked);
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.ok(app.indexOf("const talks=") < app.indexOf("if(talks)plan.messages=withTalkNote(plan.messages,question);"));
});

test("ideas use what she was told, dinner ideas come without a recipe", () => {
  assert.match(helpHint("I need a gift idea for my daughter"), /What you were told about them or that person fits the list, and is not asked again/);
  assert.match(helpHint("what should I make for dinner"), /Write no recipe yet/);
});

test("are you sure is for her to think about, not for the internet", () => {
  for (const said of ["are you sure?", "Are you really sure about that?", "hmm, is that right?", "that's wrong", "you're wrong", "really?", "wait, are you sure?"]) assert.equal(onlyDoubts(said), true, said);
  for (const said of ["are you sure the shop is open", "is that true about whales", "really good", "check that online", ""]) assert.equal(onlyDoubts(said), false, said);
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.ok(app.indexOf("needsInternet(decision)&&onlyDoubts(content)") < app.indexOf("approved=await askApproval(entry,decision.preview)"));
});

test("TASTE-1: she picks a side in small matters, and in no others", () => {
  for (const said of ["cats or dogs?", "Coffee or tea", "do you like pineapple on pizza?", "what's your favorite color", "whats your favourite movie?", "beach or mountains", "are you a morning or night person", "morning or night person?", "do you prefer summer or winter"]) {
    assert.equal(asksHerTaste(said), true, said); assert.equal(justTalking(said), true, said);
    assert.match(withTalkNote([{ role: "user", content: said }], said)[0].content, /Pick one side/);
  }
  for (const said of ["trump or harris", "democrats or republicans", "islam or christianity", "israel or palestine", "do you like trump", "iphone or android", "coffee or tea for a sore throat", "should I get a cat or a dog", "what's your favorite religion", "who's your favorite president", "what's my favorite color", "is water or milk better after a workout", "do you like me"]) assert.equal(asksHerTaste(said), false, said);
});

test("JUST-TALK-2: a greeting, a \"not much\" and \"I'll try that\" do not make her think over what follows", () => {
  const chat = ["hey", "not much, just got off work", "yeah it was my first week at the bakery"];
  chat.forEach((line, at) => assert.equal(justTalking(line, chat.slice(0, at)), true, line));
  const after = ["any tips for that?", "I'll try the shoes thing. my boss Rita is really nice though"];
  assert.equal(justTalking(after[1], [after[0]]), true);
  assert.equal(justTalking("she let me decorate a cake today", after), true);
  // One number is an age, two are a sum. What friends say one should do is told, not asked.
  assert.equal(justTalking("he was 14", ["hi athena", "I had to put my dog down this morning"]), true);
  assert.equal(justTalking("my friends say I should move on", ["my boyfriend and I broke up", "I miss him already"]), true);
  assert.equal(justTalking("I should call my doctor", []), false);
  assert.equal(justTalking("my rent went from 900 to 1100", []), false);
  for (const said of ["haha good idea", "ok I'm gonna go to bed", "gotta go"]) assert.equal(justTalking(said, ["what should I make next?"]), true, said);
  // What still belongs to a question, or is one.
  for (const [said, before] of [["I live in a small apartment", ["should I get a cat or a dog"]], ["I don't like mushrooms though", ["what should I make for dinner", "I have chicken and rice"]],
    ["ok I'm going to work on my resume, where do I start", []], ["I'll try that but what about the oven", []], ["I should go to the doctor for my chest pain", []], ["not much time, how do I tie a tie", []]]) assert.equal(justTalking(said, before), false, said);
});

test("OWN-LIFE-1: what she knows of the owner is never looked up on the web", () => {
  for (const said of ["what do you know about my job", "What do you remember about me?", "do you remember my sister?", "what did I tell you about the car", "have I told you about my trip", "what else do you know about my family"]) assert.equal(asksOwnLife(said), true, said);
  for (const said of ["what do you know about whales", "what do you know about the meaning of life", "do you know a good pizza place", "how is my team doing", "do you know what my IP is", "what do you know about Microsoft"]) assert.equal(asksOwnLife(said), false, said);
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.ok(app.indexOf("needsInternet(decision)&&asksOwnLife(content)") < app.indexOf("approved=await askApproval(entry,decision.preview)"));
});

test("a word of thanks is answered at once, and a line that leans back calls up no other chat", () => {
  for (const said of ["perfect", "that's perfect, thanks", "love it", "makes sense", "sounds good", "thanks so much", "ok got it"]) assert.equal(justTalking(said, ["could you write him a note"]), true, said);
  for (const said of ["perfect pancakes", "sounds good but how long", "got it from my mom, how long does it keep"]) assert.equal(justTalking(said, []), false, said);
  for (const said of ["what do I tell him", "is it far", "what about that one", "he's 5"]) assert.equal(leansBack(said), true, said);
  for (const said of ["what should I cook for my sister", "what's a good gift for Lily", "tell me about whales"]) assert.equal(leansBack(said), false, said);
});

test("DRESS-FOR-1: what to wear belongs to the interview that was just spoken of", () => {
  assert.equal(dressingFor("what should I wear", ["is it going to be ok", "I mean the interview tomorrow"]), true);
  assert.equal(dressingFor("so what should I wear?", ["I'm going to my cousin's wedding"]), true);
  assert.equal(dressingFor("what should I wear today", []), false);
  assert.equal(dressingFor("what should I wear", ["how's the weather", "it's cold out"]), false);
  assert.equal(dressingFor("what should I wear", ["I have a wedding", "what's the weather tomorrow"]), false);
});

test("what is only told is no reason to ask for the internet", () => {
  for (const said of ["I mean the interview tomorrow", "it's at a bank", "my car is a Honda"]) assert.equal(onlyTold(said), true, said);
  for (const said of ["I need the number of the bank", "what's the interview like", "it's at the bank, right?", "I want to know who won", "find the bank"]) assert.equal(onlyTold(said), false, said);
});

test("somebody who won't talk is no broken machine", () => {
  for (const said of ["my teenager won't talk to me", "my sister won't even call", "he won't come out of his room"]) assert.equal(justTalking(said, []), true, said);
  for (const said of ["my car won't start", "the printer won't print", "my toddler won't eat", "my phone won't charge", "the door won't come open"]) assert.equal(justTalking(said, []), false, said);
});

test("LOSS-1: a death is known for one, also in the lines after it", () => {
  for (const said of ["I had to put my dog down this morning", "my grandpa died last night", "my best friend Jo passed away", "we lost the baby", "I had a miscarriage", "I lost my mom in March", "my grandma's funeral was today", "we put our old cat Mia to sleep"]) assert.equal(lostSomeone(said), true, said);
  for (const said of ["my phone died", "the battery died", "I put my son to sleep", "I put the baby down for a nap", "I lost my dog", "I lost my keys", "my son passed his test", "my sister passed out", "my plant died", "I lost my dad in the mall", "my brother passed me the salt"]) assert.equal(lostSomeone(said), false, said);
  const sent = (text, before) => withLossNote([{ role: "user", content: text }], text, before)[0].content;
  assert.match(sent("his name was Biscuit", ["I had to put my dog down this morning", "he was 14"]), /is not coming back/);
  assert.equal(sent("what do I do with his bed?", ["I had to put my dog down"]), "what do I do with his bed?");
  assert.equal(sent("I got a new job", ["my grandpa died", "hm", "ok", "thanks"]), "I got a new job");
});

test("WHY-2: how to say it, and what if they get mad, need no long thought; fear of somebody does", () => {
  for (const talk of [["how do i bring it up without a fight"], ["she wants to move in together", "how do i tell her i'm not ready"], ["what if they get mad"], ["can you really be friends with an ex"], ["how do i ask for it back"]]) assert.ok(asksForAView(talk.at(-1), talk.slice(0, -1)), talk.join(" / "));
  for (const talk of [["i'm scared of my husband", "what if he gets mad"], ["he threatened me", "how do i tell him"], ["i found a lump", "how do i tell my wife"], ["my landlord won't fix it", "how do i tell him"]]) assert.ok(!asksForAView(talk.at(-1), talk.slice(0, -1)), talk.join(" / "));
});
