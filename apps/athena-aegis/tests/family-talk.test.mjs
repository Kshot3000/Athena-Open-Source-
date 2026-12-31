// FAMILY-TALK-1: the family tree filled in by talking.
import assert from "node:assert/strict";
import { test } from "node:test";
import { answerFamilyTalk, parseFamilyTalk } from "../ui/family-talk.mjs";
import { evenFrom } from "../ui/family-chart.mjs";
import { createFamily } from "../ui/family-tree.mjs";

const now = new Date(2026, 11, 31);
/** Holds a talk; the page counts as just spoken of at its start. Null is what goes on to other tools. */
function talk(rows, { owner = "Dana Cole", lately = { person: "" }, family = createFamily() } = {}) {
  for (const [said, want] of rows) {
    const wish = parseFamilyTalk(said, family, lately); if (want === null) { assert.equal(wish, null, said); continue; }
    assert.ok(wish, `${said}: not read`); const told = answerFamilyTalk(wish, family, { now, lately, owner }); lately = told.lately; assert.match(told.text, want, said);
  }
  return family;
}
const names = family => family.tree.people.map(one => `${one.first ?? ""} ${one.last ?? ""}`.trim()).filter(Boolean).sort();

test("a family told in plain sentences", () => {
  const family = talk([
    ["my mom is Linda Cole", /^Linda Cole is in your family tree now, as your mother\.$/], ["she was born March 2, 1951", /^Linda Cole was born on March 2, 1951\./],
    ["my dad is Robert Cole, born 1948", /as your father/], ["he died in 2010", /^Robert Cole died in 2010\./], ["I have two brothers, Tim and Mark", /^Tim Cole and Mark Cole are in your family tree now, each as your brother\.$/],
    ["Tim's wife is Ann", /^Ann /], ["they have a son named Max, born 2015", /^Max Cole is in your family tree now, as your nephew\.$/], ["how old is Max", /so 10 or 11/],
    ["who are my parents", /Linda Cole \(born 1951\) and Robert Cole \(1948 . 2010\)/], ["who's the oldest", /^Robert Cole/], ["how many people are in it", /^7 people/], ["how old is my mom", /^Linda Cole is 75,/],
  ]);
  assert.deepEqual(names(family), ["Ann", "Dana Cole", "Linda Cole", "Mark Cole", "Max Cole", "Robert Cole", "Tim Cole"].sort());
});

test("an empty tree asks for the owner, and somebody who has no place yet follows by itself", () => {
  talk([["my grandma is Rose Miller", /What is your name\?$/], ["Dana Cole", /^It begins with you, Dana\. To put Rose Miller in I have to know who stands between you/], ["my mom is Linda Cole", /^In your family tree now: Linda Cole as your mother and Rose Miller as your grandmother\.$/], ["she was born in 1951", /^Linda Cole/]], { owner: "" });
});

test("one sentence is taken back whole, and a name put right", () => {
  const family = talk([["my mom is Linda", /mother/], ["my kids are Jack, Zoe and Emma", /Jack Cole, Zoe Cole and Emma Cole/], ["undo that", /^Taken back/]]); assert.deepEqual(names(family), ["Dana Cole", "Linda"]);
  talk([["my mom is Linda Cole", /already|mother/], ["it's Lynda", /^Changed: Linda Cole is Lynda Cole now/], ["change her last name to Park", /Lynda Park now/], ["take her out", /Lynda Park is out/]]);
});

test("she and he fit the person", () => {
  talk([["my mom is Linda Cole", /mother/], ["my brother is Tim", /brother/], ["she was born in 1951", /^Linda Cole/], ["he was born in 1980", /^Tim Cole/]]);
  talk([["she was born in 1951", /^Who do you mean/]]); talk([["he died in 1940", /can't be right/]], (() => { const family = createFamily(), id = family.start({ first: "Al", last: "Cole", born: "1950" }); return { family, lately: { person: id } }; })());
});

test("ordinary talk stays ordinary talk", () => {
  talk(["my mom is very sick", "my brother is coming over", "I'm tired", "my mom's car", "my mom's recipe book", "my dog is Rex", "I have a dog named Rex", "what's the weather", "flip a coin", "remind me to call my mom", "delete the last reminder", "is my mom ok?", "my sister was at the store"].map(said => [said, null]));
  // Nothing at all while the tree was not spoken of.
  assert.equal(parseFamilyTalk("my mom is Linda Cole", createFamily(), null), null);
});

test("everybody told before the owner's name is kept, and who is in it", () => {
  const family = talk([["add my mom Linda", /What is your name\?$/], ["and my dad Robert", /What is your name\?$/], ["my sister is Amy", /What is your name\?$/], ["Dana Cole", /Linda as your mother, Robert.* as your father and Amy/], ["and my dad Robert is sick", null], ["and my mom Linda called", null]], { owner: "" });
  assert.equal(names(family).length, 4);
});

test("the closer word says where somebody belongs", () => {
  const family = talk([
    ["my mom is Linda Cole", /mother/], ["add my grandmother Rose Miller, my mom's mother", /^Rose Miller is in your family tree now, as your grandmother\.$/], ["add my uncle Bill on my mom's side", /^Bill/],
    ["add my cousin Jake", /^Whose child is Jake\? Say it like “Jake is Bill's son”\.$/], ["Jake is Bill's son", /as your cousin/], ["add my cousin Zoe, Bill's daughter", /^Zoe.* as your cousin/], ["my cousin Jake was born in 1990", /^Jake.* was born in 1990/],
    ["mom was born in 1950", /^Linda Cole was born in 1950/], ["Bill is married to Lisa", /^Lisa/], ["who is Bill's wife", /^Lisa/], ["I'm married to Anna", /as your partner/],
  ]);
  const { read } = family, id = name => family.tree.people.find(one => one.first === name).id;
  assert.deepEqual(read.parentsOf(id("Linda")).includes(id("Rose")), true); assert.ok(read.siblingsOf(id("Linda")).includes(id("Bill")));
});

test("each generation stands on one line where that leaves out nobody", () => {
  const family = talk([["my mom is Linda", /mother/], ["my dad is Robert", /father/], ["my brother is Tom", /brother/]]), id = name => family.tree.people.find(one => one.first === name).id, even = () => evenFrom(family.tree, family.me);
  assert.ok([id("Linda"), id("Robert")].includes(even()), "from a parent, so Tom and the owner stand side by side");
  talk([["my wife is Anna", /wife/], ["my son is Max", /son/], ["my mom's mother is Rose", /grandmother/], ["my dad's father is George", /grandfather/]], { family }); assert.ok([id("Linda"), id("Robert")].includes(even()), "grandparents on both sides are above their own child");
  talk([["my mom's brother is Bill", /uncle/]], { family }); assert.equal(even(), "", "an uncle on one side and a grandfather on the other: all relatives, as before");
  assert.equal(evenFrom(family.tree, "nobody"), "");
});
