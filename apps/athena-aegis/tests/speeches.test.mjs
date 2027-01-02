// SPEECH-1: a toast or a speech for somebody. It stands from the first line on, holds only what was told, and is written again with each new thing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { speech } from "../ui/speeches.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

/** All answers of a talk. @param {...string} lines */
const talk = (...lines) => lines.map((line, i) => speech(line, lines.slice(0, i)) ?? "");
/** @param {...string} lines */
const last = (...lines) => talk(...lines).at(-1) ?? "";
const WEDDING = "help me write a toast for my best friend's wedding";

test("the whole toast at the first line, and every new thing goes in", () => {
  const [one, two, three, fun] = talk(WEDDING, "his name is mike and we met in the navy", "he once drove six hours to help me move", "can you make it funnier");
  assert.match(one, /\*Please raise your glasses\. To \[their name\] and \[the other name\]!\*/); assert.doesNotMatch(one, /adjective|number/);
  assert.match(two, /and Mike is my best friend\. We met in the Navy\./); assert.match(three, /\*Mike once drove six hours to help me move\.\*/); assert.match(three, /And who is he marrying\?$/); assert.match(fun, /nine of my ten stories/); assert.match(fun, /Mike once drove six hours/);
});

test("who is who", () => {
  for (const [lines, has] of /** @type {[string[], RegExp][]} */ ([
    [["write a short toast for my brother's wedding, his name is Mike and her name is Jen"], /To Mike and Jen!/], [["i'm the best man and i have to give a speech", "the groom is my brother Tom", "her name is Ashley"], /To Tom and Ashley!/],
    [["i'm the maid of honor and need to write a speech", "her name is Katie and he's Josh"], /To Katie and Josh!/], [["what should i say in my toast", "it's for my sister's wedding", "she's marrying a guy named Dan"], /To \[her name\] and Dan!/],
    [["i need to give a toast at my daughter's wedding", "her name is Grace", "his name is Will"], /To Grace and Will!/], [[WEDDING, "Jessica and Mark"], /To Jessica and Mark!/], [[WEDDING, "his name is mike", "change mike to michael"], /To Michael and/],
    [["write a speech for my boss's retirement", "his name is mr johnson"], /Mr\. Johnson is really going/], [["write a retirement speech for my coworker Bob"], /Bob is really going/],
  ])) assert.match(last(...lines), has, lines.join(" / "));
  assert.match(last("write a toast for my sister's wedding", "her name is Ana", "he treats her like a queen"), /\*He treats her like a queen\.\*/);
});

test("birthday, anniversary, retirement, goodbye, graduation, funeral, the turn of the year", () => {
  assert.match(last("i have to give a speech at my dad's 70th birthday", "his name is Frank", "he worked two jobs so we could go to college"), /Frank is 70 today[^]*Frank worked two jobs so we could go to college\.[^]*more than 25,000 days[^]*To Frank!/);
  assert.match(last("i need a toast for my parents' 40th anniversary", "they met at a bowling alley"), /more than 14,000 mornings[^]*They met at a bowling alley\.[^]*To Mom and Dad/);
  assert.match(last("write a speech for my boss's retirement", "her name is Linda and she worked here 30 years", "she always brought donuts on fridays"), /about 6,900 working days[^]*Linda always brought donuts on Fridays\.[^]*not in any job description/);
  assert.match(last("help me write a going away speech for my coworker", "he's moving to denver"), /moving to Denver[^]*Denver doesn't know yet/); assert.match(last("write a graduation speech for my daughter", "her name is Emma", "she wants to be a nurse"), /She wants to be a nurse\. I know who I'm betting on/);
  const sad = last("write a eulogy for my grandma", "her name was Rose", "she loved gardening"); assert.match(sad, /Rose was my grandma[^]*Rose loved gardening\.[^]*That's how I'll remember her[^]*Thank you, Grandma\./); assert.doesNotMatch(sad, /funny|raise your glass|joke/);
  assert.match(last("i have to speak at my grandpa's funeral"), /^I'm sorry about your grandpa/); assert.match(last("make a toast for new year's eve"), /Happy New Year!/);
});

test("shorter, longer, no story, nerves, a quote, the ending", () => {
  const before = [WEDDING, "his name is Mike", "he once drove six hours to help me move"], full = last(...before), short = last(...before, "make it shorter"); assert.ok(short.length < full.length); assert.match(short, /six hours/);
  for (const [line, has] of /** @type {[string, RegExp][]} */ ([["make it longer", /something true in it/], ["i don't have any good stories", /The first time/], ["what if i forget my words", /Read it from a card/], ["can you add a quote", /nobody remembers them/], ["how do i end it", /With the glass/], ["when should i give it", /before the cake/], ["how long should it be", /One to three minutes/], ["make it sound more like me", /how you'd say it to a friend/], ["i love it", /Press Print/], ["take out the part about the six hours", /my life is better because Mike/]])) assert.match(last(...before, line), has, line);
  assert.match(last("write a eulogy for my dad", "i'm going to cry"), /nobody there will mind/); assert.match(last("write a eulogy for my dad", "i don't know how to say goodbye"), /One true thing about him is enough/);
});

test("only what was told: no blanks but names, nothing twice in a row", () => {
  for (const block of readFileSync(new URL("./everyday/speeches.txt", import.meta.url), "utf8").split(/\n\s*\n/).map(one => one.split("\n").filter(line => line && !line.startsWith("#"))).filter(one => one.length > 1)) for (const line of block.slice(1)) {
    const answer = last(block[0], line); assert.ok(answer.length > 60, `${block[0]} / ${line}`); assert.doesNotMatch(answer, /undefined|\bNaN\b|\[object|\[(?!your name|the other name|(?:his|her|their) name|both names|One small moment)/, line); assert.ok(answer.length < 1300, String(answer.length));
  }
});

test("other lines stay with others", () => {
  for (const line of ["how do i make french toast", "write a speech about climate change", "i have a speech therapy appointment", "my speech for the wedding sounds wrong", "what should i wear to the wedding", "i'm the best man", "write a poem for my sister's wedding", "burnt toast again"]) assert.equal(speech(line), null, line);
  for (const line of ["my chest hurts", "he has a cough", "i left the stove on", "we watched a movie last night", "she needs a ride at 5", "what's the weather", "i have a toothache", "my daughter Mia is allergic to nuts", "remind me to call him", "his belly is swollen", "what goes with salmon"]) assert.equal(speech(line, [WEDDING]), null, line);
  assert.equal(speech("he loves fishing", [WEDDING, "what's the weather", "set a timer for 5 minutes"]), null, "two other things in between, and the talk is over");
});

test("the app gives it, also after her older line for a wedding", () => {
  /** @param {...string} lines */
  const app = (...lines) => parseQuickRequest(lines.at(-1) ?? "", new Date(2027, 0, 2, 12), lines.at(-2) ?? "", lines.slice(0, -1), [], lines.slice(0, -1))?.answer ?? "";
  const before = ["I have to give a speech at my brother's wedding", "his name is Mike and he's marrying Sarah"]; assert.match(app(...before), /^Mike and Sarah, that sounds good together/);
  assert.match(app(...before, "when i was ten he walked five miles in the snow to bring me my inhaler"), /Mike is my brother[^]*When I was ten, he walked five miles in the snow to bring me my inhaler\.[^]*To Mike and Sarah!/);
  assert.match(app("toast at my sister's wedding", "she taught me to drive in dads old truck"), /\[her name\]/);
});
