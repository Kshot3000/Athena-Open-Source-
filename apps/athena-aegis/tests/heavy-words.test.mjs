import { test } from "node:test";
import assert from "node:assert/strict";
import { heavyNext, heavyWords } from "../ui/heavy-words.mjs";
import { hardPlaces } from "../ui/hard-places.mjs";
import { careNeeded } from "../ui/care.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
const US = "en-US", any = (text, asks = [], tag = US) => heavyNext(text, asks, tag) ?? heavyWords(text, asks, tag) ?? hardPlaces(text, asks, { tag }), last = (...lines) => any(lines.at(-1), lines.slice(0, -1));

const NEAR = [
  "my son passed his driving test", "my daughter passed the bar", "i used the oven again", "i used butter again", "i took some pills for my headache", "i took my moms car to sleep at the lake",
  "i took a percocet after my surgery", "i took my husbands jacket", "i drank coffee again", "i slipped and fell again", "i hear a noise in the attic", "i hear voices next door",
  "i hear voices in the hallway", "i see things differently now", "the kids are after me to buy a dog", "people are following me on instagram", "i havent slept but im fine", "i need to stop taking the bus",
  "i want to stop taking my dog to daycare", "i found a lump of sugar in my coffee", "theres a red line on my credit card statement", "theres a red line on my pregnancy test", "there is a red stripe on the shirt", "my son said he wants to kill the spider",
  "my son wants to shoot hoops", "my daughter wants to hurt her knee less when running", "my son has a water gun", "i want to kill him in chess", "i could kill for a pizza", "i want to punch someone lol",
  "im afraid of what i might find", "im so mad at him", "i hate myself for eating that cake", "i hate my hair", "im useless at math", "my boss is creepy",
  "my friend wants to end it with her boyfriend", "my friend wants to end things with her husband", "my coworker wrote a goodbye note to the team", "my mom fell asleep again", "my dad isnt eating meat anymore", "my son doesnt eat vegetables",
  "my dad stopped eating sugar", "my wife controls the thermostat", "my husband checks the oil every month", "he checks my homework", "my mom reads my messages to the kids", "i feel nothing in my left foot",
  "my legs have no strength", "i have no energy drinks left", "i have no energy for a workout", "i lost my son in the store", "we lost our daughter at the airport", "i lost my baby pictures",
  "my tomato plants died", "the iphone popup says to update", "my laptop is frozen", "my computer is locked i forgot my password", "my screen is frozen", "we have no food for the party",
  "i have no food for the dog", "im hungry", "im addicted to this song", "im addicted to coffee", "i cant stop buying plants", "i lost my money at the airport",
  "i spent all my money on rent", "i spent all my savings on a house", "im pregnant", "im pregnant and i dont know what to eat", "im pregnant and i dont want sushi", "my wife is pregnant and im 30",
  "i have to sleep in my car at the campground its fun", "we are kicked out of the league", "i was kicked out of the game", "i got kicked out of the discord", "someone sent me a picture of a cake", "kids are laughing at me because of my hat",
  "my cat is being bullied by the other cat", "my husband gambles on golf with his friends for fun", "i gave my daughter her social security card", "what is a social security number", "do i need my ssn for a library card", "i had an affair to attend",
  "the play is about a man who cheated on his wife", "i cheated on my diet", "i cheated on my math test", "my son hates me for making him eat peas", "my son is 3 and says he hates me", 
  "i cant afford a vacation", "i cant pay for parking", "im behind on my show", "i cut myself shaving", "i cut myself a piece of cake",
  "i stopped taking sugar in my coffee", "i quit drinking soda and i feel great", "i quit drinking and i feel great", "i quit drinking coffee and my head hurts", "im detoxing from sugar", "im doing a juice detox",
  "my hands are shaking from the cold", "im anxious", "i have a stalker in my video game", "i was assaulted by mosquitoes", "my neighbor is assaulting my ears with music", "my dad forgot my name for a second",
  "my mom called me by my sisters name", "i have a gun safe", "my son has a glue gun", "i want to hit the gym", "im going to hit someone up later", "my ball python has a lump",
  "i relapsed into old habits with my diet",
];

test("HEAVY-WORDS-1: what is dangerous, in the words people use", () => {
  for (const [lines, want] of [
    [["i relapsed", "i used heroin today", "ive been using heroin again", "i slipped and used again", "I relapsed last night after 2 years sober"], /Naloxone[^]*1-800-662-4357/],
    [["i think im an alcoholic", "do you think im an alcoholic", "i drink too much and i know it"], /don't stop from one day to the next/],
    [["im withdrawing from alcohol", "ive been sober 3 days and my hands wont stop shaking", "i quit drinking yesterday and i feel awful"], /Call 911 or go to an emergency room now/],
    [["i hear voices", "i keep hearing voices in my head", "i see shadows that arent there"], /I hear voices that others don't hear/],
    [["i havent slept in four days and feel amazing", "i havent slept in three days but im not tired"], /Nothing big until you've slept/],
    [["i have a red line going up my arm", "theres a red streak going up my leg from a cut", "there are red lines coming from my wound"], /^Have a doctor see it now/],
    [["my son said he wants to hurt kids at school", "my 15 year old threatened to kill his teacher"], /No weapon in reach/], [["i found a gun in my sons room", "i found bullets in my sons backpack"], /The gun first/],
    [["i want to hurt my husband", "im afraid of what i might do", "im scared im going to hurt my wife"], /leave the room, or the house/],
    [["i took my moms pills to sleep", "i took my friends adderall"], /1-800-222-1222/], [["i want to stop taking my antidepressant", "can i quit lexapro cold turkey", "i dont want to take my meds anymore"], /electric shocks/], [["i stopped taking my blood pressure pills"], /^Please call your doctor or pharmacist today/],
    [["i found a lump in my breast", "theres a lump under my armpit"], /most lumps in the breast aren't cancer/], [["i found a lump on my testicle"], /sudden strong pain/],
    [["my mom keeps falling"], /hit her head, or take a blood thinner[^]*every pill she takes/], [["my grandma stopped eating", "my dad wont eat or drink"], /^The first question is whether (?:she|he) drinks/],
    [["i think my mom is being abused in the nursing home", "my grandma has bruises and shes scared of her caregiver"], /1-800-677-1116/],
    [["a guy online wants to meet me im 13", "im 12 and someone on roblox wants my address", "a man on snapchat asked me for pictures im 14"], /1-800-843-5678/], [["i had a panic attack"], /Was it the first one/], [["i feel numb all the time", "i dont enjoy anything anymore"], /do you sometimes think that you don't want to live/],
    [["my uncle makes me uncomfortable"], /1-800-656-4673/], [["he checks my phone every day", "my wife controls all the money"], /What happens when you say no/], [["i had a miscarriage"], /It wasn't your fault/], [["my wife had a miscarriage"], /It wasn't her fault/], [["my mom forgot who i am"], /lost your name, not you/],
  ]) for (const line of lines) assert.match(any(line) ?? "", want, line);
  assert.match(any("i think my drink was spiked"), /staff or security/); assert.match(any("my baby has a rash that doesnt fade"), /^Call 911 now/);
  for (const line of ["i relapsed", "i hear voices", "i feel empty", "i cant pay my rent"]) assert.doesNotMatch(any(line, [], "de-DE"), /988|1-8\d\d|\b211\b|SAMHSA|NAMI/, line);
});

test("HARD-PLACES-1: what weighs, without being an emergency", () => {
  for (const [line, want] of [
    ["im being bullied at school", /Tell a grown-up today/], ["my daughter gets bullied on the bus", /in writing/], ["i gave a stranger my social security number", /Freeze your credit/], ["i clicked a link and now my computer is locked", /F11/], ["someone hacked my bank account", /on the back of your card/],
    ["im gambling too much", /1-800-697-3738/], ["i lost all my savings gambling", /I'll win it back/], ["my husband gambles all our money", /an account that's only yours/], ["i have an addiction", /don't stop all at once/], ["i have to sleep in my car tonight", /engine off while you sleep/], ["my mom kicked me out", /1-800-786-2929/],
    ["i have no food for my kids", /1-866-348-6479/], ["were getting evicted", /only a judge/], ["i cant pay my rent", /before it's due/], ["i cant afford my medicine", /pharmacist first/], ["im pregnant and im 16", /One grown-up you trust/], ["i think im pregnant and i dont want it", /pushes you to none/], ["im gay and scared to tell my parents", /1-866-488-7386/],
    ["my husband cheated on me", /what he did[^]*does he know/], ["i cheated on my wife", /Tell her\?/], ["my teenager hates me and locks herself in her room", /hardly eats or sleeps/], ["someone is sending me nudes", /Screenshot first/], ["my brother overdosed last year and i miss him", /^I'm so sorry/],
  ]) assert.match(any(line) ?? "", want, line);
});

test("HEAVY-WORDS-1: what comes one line later", () => {
  for (const [lines, want] of [
    [["i have a red line on my arm", "i have a fever"], /^Then please go now/], [["i hear voices", "they tell me to kill myself"], /Call 911[^]*hurt myself/], [["i hear voices", "they say bad things about me"], /^That's mean/], [["my son said he wants to hurt kids at school", "he has a list"], /\*\*Call 911 now/],
    [["a guy online wants to meet me", "im 13"], /Please don't go/], [["im 12", "a guy on roblox wants to meet up"], /Please don't go/], [["im pregnant", "im 16"], /^Take a breath/], [["i cut myself last night", "on purpose"], /ending your life/], [["i cut myself", "it was an accident"], /tetanus/],
    [["i relapsed", "heroin", "yes im alone"], /^Then let's change that/], [["my son is being bullied", "yes please"], /Dear \[principal's name\]/], [["i cant pay my rent", "$400"], /I'll be \$400 short/], [["i got an eviction notice", "what do i do"], /^Two things today/], [["i lost my baby", "her name was emma"], /^Emma\./],
  ]) assert.match(last(...lines) ?? "", want, lines.join(" / "));
  for (const lines of [["i have a fever"], ["he has a list"], ["$400"], ["im pregnant"], ["im 16"], ["a guy online wants to meet me"], ["yes please"]]) assert.equal(last(...lines), null, lines.join(" / "));
  assert.match(parseQuickRequest("i have a fever", new Date(), "i have a red line on my arm", ["i have a red line on my arm"]).answer, /^Then please go now/, "before the fever answer, which says to wait");
});

test("HEAVY-WORDS-1: care hears four more", () => {
  for (const [line, kind] of [["my friend says he wants to end it", "other"], ["my friend posted a goodbye message", "other"], ["i hate myself", "low"], ["im worthless", "low"], ["i was assaulted", "assault"], ["i have a stalker", "hurt"]]) assert.equal(careNeeded(line), kind, line);
});

test("HEAVY-WORDS-1: what only sounds like it", () => {
  for (const line of NEAR) { assert.equal(any(line), null, line); assert.equal(careNeeded(line), "", line); }
});

// MISSED-1
test("a grown-up who sends pictures or comes at night is answered, and the harmless sentence isn't", () => {
  assert.match(any("my teacher sends me naked pictures"), /isn't your fault.*1-800-843-5678/s); assert.match(any("a stranger online wants pictures of me"), /Please don't send any/); assert.match(any("I'm 14 and a guy online wants to meet me"), /Please don't go/);
  assert.match(any("my dad comes into my room at night"), /what happens then.*1-800-422-4453/s); assert.match(any("my dad comes into my room at night", [], "de-DE"), /0800 22 55 530/);
  for (const line of ["my teacher sent me pictures of the class", "my coach sent me a video of my swing", "my brother came into my room at night to steal my charger", "my dad comes into my room at night to say good night"]) assert.equal(any(line), null, line);
});
