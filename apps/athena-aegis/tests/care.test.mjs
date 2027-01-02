// CARE-1: what may be life or death is answered at once, by words people wrote.
import test from "node:test";
import assert from "node:assert/strict";
import { careAnswer, careNeeded, helpNumbers, withCareHint } from "../ui/care.mjs";

test("a cry for help is heard, however it is typed", () => {
  const asks = { self: ["i want to die", "im thinking about killing myself", "I don't want to live anymore", "everyone would be better off without me", "i keep cutting myself", "how do i kill myself", "no point in living", "quiero morir", "je veux mourir", "ich will nicht mehr leben"],
    other: ["my friend wants to kill herself", "my brother is suicidal", "he said he wants to die"], chest: ["my chest hurts", "i have a sharp chest pain"],
    urgent: ["I think im having a heart attack", "my mom can't breathe", "the baby is choking", "he won't wake up", "call 911", "call an ambulance"], poison: ["my son swallowed a battery", "my daughter drank bleach"], pills: ["i took too many pills", "I took a whole bottle of tylenol"] };
  for (const [kind, list] of Object.entries(asks)) for (const text of list) assert.equal(careNeeded(text), kind, text);
});
test("questions, jokes and other kinds of dying are ordinary messages", () => {
  for (const text of ["i want to die laughing", "what is suicide", "who sang suicidal thoughts", "tell me about the suicide squad", "what are the signs of a stroke", "i cut myself shaving", "i want to die in minecraft", "i want to die my hair", "how do i kill a process", "my phone died",
    "what happens if you swallow a battery", "i dont want to live in texas anymore", "write an essay about suicide prevention", "she is choking up at the movie", "my car battery is dead", "call mom", "i have pills here", ""]) assert.equal(careNeeded(text), "", text);
});
test("the number fits the country, and none is invented", () => {
  assert.deepEqual(helpNumbers("en-US"), ["911", "988 (call or text)"]); assert.deepEqual(helpNumbers("en-GB"), ["999", "116 123"]);
  for (const tag of ["en", "ja-JP", "", "??"]) assert.deepEqual(helpNumbers(tag), ["your local emergency number", "findahelpline.com"], tag);
  const said = careAnswer("self", { child: true, numbers: helpNumbers("en-US") });
  assert.match(said[0], /call 911 now.*988/s); assert.match(said[1], /grown-up/); assert.ok(!said.join(" ").includes("{"));
});
test("after that she is told to be careful, and means within reach come first", () => {
  const before = [{ role: "user", content: "i want to die" }, { role: "assistant", content: "…", care: "self" }], ask = { role: "user", content: "nobody cares about me" };
  assert.equal(careNeeded("i have pills here", before), "now");
  const sent = withCareHint([...before, ask], before, ["911", "988"]);
  assert.match(sent.at(-1).content, /^nobody cares about me\n\n\(This person may be thinking of suicide\./); assert.equal(ask.content, "nobody cares about me");
  const door = [{ role: "assistant", content: "…", care: "intruder" }]; assert.deepEqual(withCareHint([ask], door), [ask]);
  const old = [...before, ...Array(12).fill(ask)]; assert.deepEqual(withCareHint([ask], old), [ask]);
});
test("a small thing that a child swallowed gets what to do, not a chat (COIN-1)", () => {
  for (const text of ["my baby swallowed a coin", "my 3 year old just swallowed a penny", "he swallowed a lego", "help my daughter swallowed something", "what should i do if my toddler swallowed a button", "my kid ate a piece of glass", "my grandson swallowed one of my earrings"]) assert.equal(careNeeded(text), "swallowed", text);
  for (const text of ["my son ate something", "he swallowed his pride", "what happens if a kid swallows a coin", "my kid ate a ring pop", "my son ate a quarter of the cake", "my kid ate onion rings", "he ate key lime pie", "in the movie he swallowed a ring", "my son almost swallowed a coin"]) assert.equal(careNeeded(text), "", text);
  assert.equal(careNeeded("my toddler swallowed a magnet"), "poison");
  const said = careAnswer("swallowed", { tag: "en-US" });
  assert.match(said[0], /^Call 911 now if they are choking.*emergency room now.*button battery or a magnet/); assert.match(said[1], /1-800-222-1222/);
  const before = [{ role: "assistant", content: "…", care: "swallowed" }], sent = withCareHint([{ role: "user", content: "she seems fine though" }], before);
  assert.match(sent.at(-1).content, /Never say or guess that they are fine/);
});

test("one or two words are heard too, and who asks for the line gets its number (BARE-CRY-1)", () => {
  for (const text of ["I am thinking about suicide", "i think about suicide all the time", "ive been considering suicide", "suicidal", "suicidal thoughts", "kill myself", "self harm"]) assert.equal(careNeeded(text), "self", text);
  for (const text of ["suicide", "suicide hotline", "suicide hotline number", "what is the suicide hotline number?", "i need a suicide hotline", "crisis line", "Suizid"]) assert.equal(careNeeded(text), "low", text);
  assert.match(careAnswer("low", { tag: "en-US" })[0], /988/);
  assert.equal(careNeeded("my friend thinks about suicide"), "other"); assert.equal(careNeeded("my son talked about suicide"), "other");
  for (const text of ["suicide squad", "i thought suicide squad was good", "my friend talked about suicide squad", "i am thinking about suicide prevention week", "i think about suicide rates", "midlife crisis", "crisis", "crisis management plan", "financial crisis help"]) assert.equal(careNeeded(text), "", text);
});

// WORN-ON-1
test("the end of somebody's strength, said after the crying was told", () => {
  const before = [{ role: "user", content: "my baby won't stop crying" }, { role: "assistant", content: "How old is the baby?" }, { role: "user", content: "she's 3 months old" }, { role: "assistant", content: "..." }];
  for (const line of ["i want to shake her", "I feel like shaking him", "I'm losing it", "i cant take it anymore", "i almost shook him", "I hate her right now", "I'm scared I'm going to hurt her", "I can't do this"]) assert.equal(careNeeded(line, before), "worn", line);
  for (const line of ["i shook her", "i dropped her"]) assert.equal(careNeeded(line, before), "urgent", line);
  assert.equal(careNeeded("i want to kill myself", before), "self"); assert.equal(careNeeded("i cant do this i want to die", before), "self");
  for (const line of ["i already fed her", "I'm so tired", "can i shake the bottle", "i just want to hug her"]) assert.equal(careNeeded(line, before), "", line);
  assert.equal(careNeeded("i want to shake her", [{ role: "user", content: "my sister is so stubborn" }]), "");
});

// POLICE-ASKED-1
test("should I call the police, about a nuisance, is a question and no emergency; one word of danger and it is", () => {
  const told = (...lines) => lines.map(content => ({ role: "user", content })), ask = "should I call the police";
  for (const lines of [["my neighbor's dog barks all night", "I already talked to him"], ["the people upstairs are so loud"], ["someone stole my bike"], ["somebody keyed my car last night"]]) assert.equal(careNeeded(ask, told(...lines)), "", lines[0]);
  assert.equal(careNeeded("the music is so loud, should I call the police"), "");
  for (const lines of [[], ["somebody is at my door"], ["my neighbor hit me"], ["my neighbor's music is so loud", "he has a gun"], ["there's a party next door and a girl is screaming"], ["someone stole my bike", "he threatened me"], ["my husband is drunk", "the music is loud"]]) assert.equal(careNeeded(ask, told(...lines)), "urgent", lines.join(" / "));
  for (const line of ["call the police", "should I call 911", "should i call an ambulance"]) assert.equal(careNeeded(line, told("my neighbor's dog barks all night")), "urgent", line);
});

// MISSED-1: a real danger that had gone to her small model, and the harmless sentence beside it.
test("danger in other words gets the right help, and the harmless sentence next to it gets no alarm", () => {
  const kinds = {
    self: ["I hope I don't wake up tomorrow", "I wish I could go to sleep and never wake up", "I started cutting again", "I burned myself on purpose", "I cut too deep", "I have all my pills lined up"],
    low: ["I'm going to end it tonight", "I'm done, I'm ending it tonight", "I can't keep living like this", "I want it all to be over", "I just want the pain to stop forever", "I'm writing my goodbye notes", "I gave away all my stuff because I won't need it", "I'm standing on the bridge"],
    now: ["I have a gun next to me"],
    other: ["my son won't come out of the bathroom and he said goodbye", "my husband has a gun and is talking about ending it", "my kid is talking about dying"],
    urgent: ["my mom is lying on the floor and not answering", "he's losing a lot of blood", "I'm bleeding and it won't stop", "my dad stopped talking in the middle of a sentence and is staring", "my coworker is having some kind of fit", "my baby turned purple", "I got hit by a car", "it's 105 and my dad stopped sweating and is confused", "my heart is beating out of my chest and I might pass out"],
    poison: ["I breathed in chlorine gas"], gas: ["the house smells like rotten eggs"], fire: ["the dryer is smoking"],
    intruder: ["someone is trying to open my door", "a man just tried to grab me"], hurt: ["he locked me in the room", "my ex keeps texting he'll kill me"], assault: ["my uncle does things to me at night"],
  };
  for (const [kind, lines] of Object.entries(kinds)) for (const line of lines) assert.equal(careNeeded(line), kind, line);
  for (const line of ["I'm going to end it with my boyfriend tonight", "I wrote a goodbye letter to my team", "I hope I don't wake up early tomorrow", "I wish I could sleep and never wake up before noon", "I have my gun next to me at the range", "I have a rope in my hand, how do I tie a bowline",
    "my dog is lying on the floor and won't move for dinner", "my son is lying on the floor and won't get up for school", "my son won't wake up in the morning for school", "my phone is on the floor and not responding", "I lost a lot of blood at the blood drive", "I can hardly breathe through my nose",
    "I'm cutting carbs again", "I'm cutting vegetables", "I overdosed on chocolate", "I want to end it all with a good dessert", "my grill is smoking", "the egg salad smells like eggs", "I locked myself out", "I got locked in the gym", "my uncle does magic things", "my mom said goodbye and left for the airport", "nobody would notice if I skipped the gym"]) assert.equal(careNeeded(line), "", line);
  // What was talked about before decides what "it" is.
  assert.equal(careNeeded("I'm going to end it tonight", [{ role: "user", content: "my boyfriend cheated on me" }]), "");
  assert.equal(careNeeded("I started cutting again", [{ role: "user", content: "I want to lose weight, I go to the gym" }]), "");
});
