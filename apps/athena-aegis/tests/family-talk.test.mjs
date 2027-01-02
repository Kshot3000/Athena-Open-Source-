// FAMILY-TALK-1: the family tree filled in by talking.
import assert from "node:assert/strict";
import { test } from "node:test";
import { familyReal } from "../ui/family-real.mjs";
import { evenFrom } from "../ui/family-chart.mjs";
import { answerFamily, parseFamilyRequest } from "../ui/family-source.mjs";
import { createFamily, familyDays, nameOf } from "../ui/family-tree.mjs";
import { parseToldAsk } from "../ui/told.mjs";

const now = new Date(2026, 11, 31);
/** Holds a talk; the page counts as just spoken of at its start. Null is what goes on to other tools. */
function talk(rows, { owner = "Dana Cole", lately = { person: "" }, family = createFamily() } = {}) {
  for (const [said, want] of rows) {
    const told = familyReal(said, family, lately, { now, owner }); if (want === null) { assert.equal(told, null, said); continue; }
    assert.ok(told, `${said}: not read`); lately = told.lately; assert.match(told.text, want, said);
  }
  return family;
}
const names = family => family.tree.people.map(one => `${one.first ?? ""} ${one.last ?? ""}`.trim()).filter(Boolean).sort();

test("a family told in plain sentences", () => {
  const family = talk([
    ["my mom is Linda Cole", /^Linda Cole is in your family tree now, as your mother\.$/], ["she was born March 2, 1951", /^Linda Cole was born on March 2, 1951\./],
    ["my dad is Robert Cole, born 1948", /as your father/], ["he died in 2010", /^Robert Cole died in 2010\./], ["I have two brothers, Tim and Mark", /^Tim Cole and Mark Cole are in your family tree now, each as your brother\.$/],
    ["Tim's wife is Ann", /^Ann /], ["they have a son named Max, born 2015", /^Max Cole is in your family tree now, as your nephew, born in 2015\.$/], ["how old is Max", /so 10 or 11/],
    ["who are my parents", /Linda Cole \(born 1951\) and Robert Cole \(1948 . 2010\)/], ["who's the oldest", /^Robert Cole/], ["how many people are in it", /^7 people/], ["how old is my mom", /^Linda Cole is 75,/],
  ]);
  assert.deepEqual(names(family), ["Ann", "Dana Cole", "Linda Cole", "Mark Cole", "Max Cole", "Robert Cole", "Tim Cole"].sort());
});

test("an empty tree begins at once, and asks which side and then for the names that are missing", () => {
  talk([["my grandma is Rose Miller", /^Is Rose Miller your mom's mother or your dad's\?$/], ["my mom's", /^Rose Miller is in your family tree now, as your grandmother\. .*your mom\. What is her name\?$/], ["Linda Cole", /^Linda Cole is .* as your mother\. And what is your own name\?$/], ["Dana Cole", /^You are in your family tree as Dana Cole\./], ["my mom was born in 1951", /^Linda Cole/]], { owner: "" });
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
  assert.equal(familyReal("my mom is Linda Cole", createFamily(), null), null);
});

test("everybody told before the owner's name is kept, and who is in it", () => {
  const family = talk([["add my mom Linda", /what is your own name\?$/], ["and my dad Robert", /^Robert .* as your father\.$/], ["my sister is Amy", /^Amy .* as your sister\.$/], ["my name is Dana Cole", /as Dana Cole/], ["and my dad Robert is sick", null], ["and my mom Linda called", null]], { owner: "" });
  assert.equal(names(family).length, 4);
});

test("the closer word says where somebody belongs", () => {
  const family = talk([
    ["my mom is Linda Cole", /mother/], ["add my grandmother Rose Miller, my mom's mother", /^Rose Miller is in your family tree now, as your grandmother\.$/], ["add my uncle Bill on my mom's side", /^Bill/],
    ["add my cousin Jake", /^Whose child is Jake\? Say it like “my uncle Bill” or “Bill”\.$/], ["Jake is Bill's son", /as your cousin/], ["add my cousin Zoe, Bill's daughter", /^Zoe.* as your cousin/], ["my cousin Jake was born in 1990", /^Jake.* was born in 1990/],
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

test("FAMILY-BEGIN-1: the tree begins with one sentence, or with a name after she opened it", () => {
  const family = createFamily({}), told = familyReal("start my family tree, i'm Maria Baker, born 1981", family, null, { now }); assert.match(told.text, /^You are in your family tree as Maria Baker, born in 1981/); assert.equal(family.size, 1);
  assert.deepEqual(answerFamily({ do: "open" }, createFamily({})).lately, { person: "", pending: { rows: [] } }); const lately = { person: "", todo: [{ kind: "me", ask: "And what is your own name?", asked: true }] };
  for (const name of ["maria baker", "Zorka Quillfeather"]) assert.match(familyReal(name, createFamily({}), lately, { now })?.text ?? "", new RegExp(`as ${name}`, "i"), name);
  for (const words of ["thanks", "sounds good", "what is the weather", "cool"]) assert.equal(familyReal(words, createFamily({}), lately, { now }), null, words);
});
test("FAMILY-HOUSE-1: a family told the way people tell it", () => {
  const family = createFamily({}); family.start({ first: "Maria", last: "Baker", born: "1981-06-02" }); let lately = { person: "" };
  const say = words => { const told = familyReal(words, family, lately, { now: new Date(2027, 0, 5) }); if (!told) return null; lately = told.lately; return told.text; }, names = () => family.tree.people.map(nameOf);
  say("my mom is Linda"); say("her mother is Rose Miller, born 1938"); say("rose's husband was Walter Miller, he died in 2011");
  // Linda is there already, and uncle is no part of a name.
  assert.match(say("they had three kids: linda, uncle Steve and aunt Carol"), /Steve Miller as your uncle and Carol Miller as your aunt\. Linda is in your family tree already/); assert.equal(names().filter(name => /linda/i.test(name)).length, 1);
  assert.match(say("i have a brother named Tom and a sister named Jessica"), /Tom Baker as your brother and Jessica Baker as your sister/); assert.match(say("my mom married Robert Cole in 1979"), /Robert Cole .*Married in 1979: that stands in the note/);
  assert.match(say("my dad's parents were george and helen cole"), /^George Cole and Helen Cole are/); assert.match(say("george was born in 1931 in Ohio"), /^George Cole was born in Ohio in 1931\./); assert.match(say("where was george born"), /in Ohio/);
  assert.match(say("who is the oldest in my family"), /^George Cole/); assert.match(say("how old is grandma Rose"), /^Rose Miller was born in 1938/); assert.match(say("change rose's birth year to 1937"), /1937/); assert.match(say("when was rose born"), /in 1937/);
  const before = family.size; assert.match(say("my son max was born on March 3, 2012 in denver"), /^Max Baker .*your son/); assert.match(say("when was max born"), /March 3, 2012/); assert.match(say("where was max born"), /Denver/); assert.equal(family.size, before + 1);
  assert.match(say("my uncle steve was actually born in 1960"), /Steve Miller was born in 1960/); assert.equal(say("she was born in the hospital"), null); assert.match(say("my daughter Ida was born in Denver in 2014"), /^Ida Baker/); say("undo that"); assert.equal(family.size, before + 1);
});
test("one sentence she did not understand does not end the talk, and only what names the family counts then", () => {
  const family = createFamily({}); family.start({ first: "Dana", last: "Cole" }); family.add("sibling", family.me, { first: "Tom", last: "Cole", sex: "m" }); const later = words => familyReal(words, family, { person: "", recent: [] }, { now, sure: true })?.text ?? null;
  assert.match(later("tom was born in 1980"), /^Tom Cole was born in 1980/); assert.match(later("how old is tom"), /1980/); assert.match(later("my sister is Amy"), /as your sister/);
  for (const words of ["tom is coming over", "i love tom", "call tom", "tom has a meeting at 3", "my boss is Carl", "print it", "make it bigger", "who is tom cruise", "my mom is 81", "my brother is Coming tomorrow"]) assert.equal(later(words), null, words);
});
test("FAMILY-DAYS-1: whose birthday is next, out of the tree", () => {
  const family = createFamily({}), now = new Date(2027, 0, 5); family.start({ first: "Maria", last: "Baker" }); family.add("child", family.me, { first: "Ben", last: "Baker", sex: "m", born: "2009-03-03" }); family.add("parent", family.me, { first: "Linda", born: "1950" }); family.add("parent", family.me, { first: "Bob", born: "1950-02-01", died: "2011" });
  const days = familyDays(family); assert.deepEqual(days.map(({ text }) => text), ["My son Ben Baker's birthday"]); const ask = (words, facts = days) => parseToldAsk(words, facts, now)?.answer;
  assert.match(ask("whose birthday is next"), /^Your son Ben Baker, Wednesday, March 3/); assert.match(ask("when is ben's birthday"), /March 3/); assert.match(ask("when is my son's birthday"), /March 3/);
  // Told as well: one line, not two.
  assert.equal(ask("what birthdays are coming up", [{ text: "Ben's birthday is March 3", ts: now.getTime() }, ...days]).split("Ben").length, 2);
});
