import { test } from "node:test";
import assert from "node:assert/strict";
import { careNeeded } from "../ui/care.mjs";
import { grief, griefNext } from "../ui/grief.mjs";
import { heavyAfter, parseQuickRequest } from "../ui/quick-answers.mjs";
const US = { tag: "en-US" }, on = (talk, tag = "en-US") => { const lines = talk.split(" / "), last = lines.pop(); return griefNext(last, lines, tag) ?? grief(last, lines, { tag }) ?? ""; };

test("GRIEF-1: a death and a serious illness get a human answer, and no doubt", () => {
  for (const [line, want] of [
    ["my mom died yesterday", /^I'm so sorry\. She was there/], ["my dad passed away last night", /tell me about him/], ["my husband died last month", /you'd have told this to/], ["i lost my wife", /tell me about her/], ["my best friend died", /family that you chose/], ["my grandma passed away this morning", /too early/], ["my ex wife died", /An ex is still somebody/],
    ["my neighbor died", /tell me about your neighbor/], ["my brother killed himself", /You didn't do this[^]*988/], ["my dad committed suicide", /You didn't do this/], ["i found my husband dead", /\*\*Call 911 now/],
    ["i have cancer", /some days of thinking/], ["i was diagnosed with breast cancer", /Take somebody along/], ["my cancer is back", /already been through this once/], ["i have 6 months to live", /I won't tell you to fight[^]*Are you in pain/], ["the doctor said i have about a year to live", /Doctors can only guess/], ["im terminal", /I won't tell you to fight/],
    ["they found a tumor", /Many are harmless/], ["my wife has cancer", /how are you, really/], ["my dad is in hospice", /hold his hand/], ["my grandma is dying", /hold her hand/], ["my dad had a stroke", /call 911/],
    ["what do i do when someone dies at home", /Less than you think/], ["how do i tell my kids grandma died", /Grandma died\.[^]*not "went to sleep"/], ["how do i tell my kids i have cancer", /you can't catch it/], ["what do i say to someone whose mom died", /Better not/], ["how long does grief last", /your life slowly grows around it/], ["should i go to my ex wifes funeral", /^You may go/], ["what are the signs someone is dying", /months, weeks, or days/],
  ]) assert.match(grief(line, [], US) ?? "", want, line);
});

test("GRIEF-1: what is asked next", () => {
  for (const [talk, want, never] of [
    ["my mom died yesterday / what do i have to do now", /ten official copies/], ["my husband died last month / what do i have to do", /now comes the paper/], ["my dad died in the hospital / what do i do now", /The hospital or the hospice does the first part/], ["my mom died yesterday / i feel nothing is that normal", /^Yes, that's normal\. Numb/, /not normal/], ["my mom died / i cant stop crying", /^Yes, that's normal/], ["my dad died / i feel relieved", /suffering is over/],
    ["my husband died last month / he did everything", /two things at once/], ["my mom died / i should have called her", /one day isn't the whole of it/], ["my brother killed himself / i should have noticed", /nobody can hold somebody by watching/], ["my brother killed himself / what do i tell people", /You don't owe anybody the how/], ["my brother killed himself / what do i tell my kids", /nobody's fault/],
    ["my ex wife died / i dont know if i should go to the funeral", /You may go, and you may stay away/], ["my mom died / i cant afford the funeral", /direct cremation/], ["my wife died / i cant throw away her clothes", /no deadline for a closet/], ["my son died / everyone says i should be over it", /nobody gets over a person/], ["my mom died last month / its her birthday today", /her favorite food/],
    ["my mom died yesterday / how do i tell my kids", /Grandma died\./], ["my husband died / how do i tell my kids", /Dad died\./], ["my mom died / should the kids go to the funeral", /^If they want to, yes/], ["my dog died / should i get another one", /not so that it stops hurting/], ["i had to put my dog down / did i wait too long", /no perfect day/], ["my cat died / what do i do with the body", /about three feet/], ["my grandma is dying / should i go see her", /rather tomorrow/], ["my grandma is dying / i dont know what to say to her", /Five short sentences/], ["my dad is in hospice / he stopped eating", /Don't push/, /doctor today/i], ["my dad is in hospice / he stopped eating / how long does he have", /months, weeks, or days/],
    ["i have cancer / i havent told my kids", /You didn't cause it/], ["i have cancer / am i going to die", /I don't know, and I won't pretend to/], ["i have cancer / i dont want chemo", /You're allowed to/], ["i have 6 months to live / what should i do first", /no pain/], ["they found a tumor / i have to wait a week for results", /its own kind of illness/], ["my wife has cancer / i dont know how to help her", /I'm driving you on Tuesday/], ["my wife has cancer / she pushes me away", /She may be ashamed/],
    ["my dad had a stroke last week / he cant talk right", /^\*\*If it's new or worse since today, call 911 now[^]*aphasia/], ["my dad had a stroke last week / will he get better", /first three months/],
  ]) { const said = on(talk); assert.match(said, want, talk); if (never) assert.doesNotMatch(said, never, talk); }
  const ask = (line, ...before) => parseQuickRequest(line, new Date(), before.at(-1) ?? "", before)?.answer ?? "";
  assert.match(heavyAfter("what do i have to do now", ["my mom died yesterday"]), /^Less than you think/); assert.equal(heavyAfter("my baby fell off the bed", ["im homeless tonight"]), null); assert.equal(heavyAfter("what do i have to do now", ["hi"]), null);
  assert.match(ask("he stopped eating", "my dad is in hospice"), /Don't push/); assert.match(ask("i have 6 months to live"), /I won't tell you to fight/);
});

test("GRIEF-1: near misses", () => {
  for (const line of ["my phone died", "my laptop is dead", "my mom died laughing at that", "my dad died in the video game", "im dying to see that movie", "im dying of laughter", "im dying of boredom", "i lost my friends phone number", "i lost my brothers jacket", "i lost my dad in the store", "my horoscope says cancer", "im a cancer", "i beat cancer", "my mom had cancer and survived", "they found a spot for us to sit", "my scan came back clear", "my biopsy came back negative", "i have 2 weeks to live in this apartment", "my battery is dying", "my tomato plants are dying", "my dad is dying to meet you", "my grandma died when i was 5", "my dad died 10 years ago", "my dad had a stroke of luck", "my dad had a stroke 3 years ago", "what do i do when my phone dies", "how do i tell my kids their hamster died", "my dog has cancer", "the plant died"]) assert.equal(grief(line, [], US), null, line);
  for (const first of ["my mom died yesterday", "my brother killed himself", "my dog died", "my grandma is dying", "i have cancer", "they found a tumor", "my wife has cancer", "my dad had a stroke last week"]) for (const line of ["write a birthday card for my dad", "how long do i cook rice", "how long until the timer goes off", "is it safe to eat raw cookie dough", "what should i say in my interview", "scan a letter", "i cant afford a vacation", "my son doesnt eat vegetables", "i should go to bed", "thank you", "remind me tomorrow at 9", "christmas movies for kids", "i feel nothing in my left foot", "my dog wont eat", "how do i boil an egg", "how much does a pizza cost"]) assert.equal(griefNext(line, [first], "en-US"), null, `${first} / ${line}`);
});

test("GRIEF-1: a stroke of last week is no call for an ambulance, one of today is", () => {
  const told = content => [{ role: "user", content }, { role: "assistant", content: "I'm sorry." }];
  assert.equal(careNeeded("he can't talk right", told("My dad had a stroke last week")), "");
  assert.equal(careNeeded("he can't talk right", told("My dad had a stroke")), "urgent"); assert.equal(careNeeded("he can't talk right", []), "urgent"); assert.equal(careNeeded("he suddenly can't talk", told("My dad had a stroke last week")), "urgent");
});

test("GRIEF-1: outside the United States no American number, office or price", () => {
  for (const talk of ["my mom died yesterday / what do i have to do now", "my husband died last month / what do i have to do", "my mom died / i cant afford the funeral", "my brother killed himself", "my brother killed himself / i should have noticed", "i have 6 months to live", "i have cancer / am i going to die", "my dad had a stroke", "i found my husband dead"]) { const said = on(talk, "de-DE"); assert.ok(said, talk); assert.doesNotMatch(said, /\b988\b|\b911\b|1-8\d\d|\b211\b|\$\d|Social Security|veteran|afsp/, talk); }
});
test("a pet that died, and a child that was put to bed", () => {
  const last = (...lines) => parseQuickRequest(lines.at(-1), new Date(2027, 0, 1, 14), lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? "";
  // Until 2027-01-01 these got how to bury an animal.
  for (const first of ["i finally put my son to sleep", "i put her down for a nap", "we put our baby to sleep", "i put my phone down", "my boy died", "had to put him down", "my cat is gone", "my phone died, and my dog is sad"]) for (const next of ["what do i do now", "i feel guilty", "its my fault"]) assert.equal(griefNext(next, [first]), null, `${first} / ${next}`);
  for (const [lines, want] of [[["my dog died yesterday"], /A dog is there every single day[^]*What was your dog called\?$/], [["our old dog max died last night"], /What was Max like\?$/], [["we had to put our cat down this morning"], /you took the pain/], [["i have to put my dog down tomorrow"], /stay with them when it happens/], [["my dog got hit by a car and died"], /^I'm so sorry/], [["my dog got hit by a car i think hes dead"], /emergency clinic now/],
    [["my dog died yesterday", "he was 14"], /^14 years\.[^]*good long life for a dog/], [["my cat died", "she was 3"], /too early/], [["my dog died yesterday", "his name was max"], /^Max\./], [["my dog died yesterday", "i miss him so much"], /listen for him/], [["my dog died", "is it normal to cry this much"], /completely normal/],
    [["my dog died yesterday", "its my fault i left the gate open"], /^One second/], [["my dog died yesterday", "i should have taken him to the vet sooner"], /nobody could see then/], [["we had to put our cat down", "did i do it too early"], /no perfect day/], [["my dog died yesterday", "what do i do now"], /There's no hurry/]]) assert.match(last(...lines), want, lines.join(" / "));
  for (const line of ["i have to put my dog down tomorrow"]) assert.equal(griefNext("what do i do now", [line]), null);
  for (const next of ["is it ok to eat before swimming", "i feel guilty for putting my dad in a home", "i miss my son", "I should have called her yesterday"]) assert.equal(griefNext(next, ["my dog died"]), null, next);
});
