// FAMILY-REAL-1: a family told the way people tell it, questions about it, and
// what is only talk beside an open tree.
import assert from "node:assert/strict";
import test from "node:test";
import { kinCalled } from "../ui/family-kin.mjs";
import { familyReal } from "../ui/family-real.mjs";
import { createFamily, nameOf } from "../ui/family-tree.mjs";

const now = new Date(2026, 11, 31);
function talk(rows, { owner = "" } = {}) {
  const family = createFamily(); let lately = { person: "" };
  for (const [said, want] of rows) { const told = familyReal(said, family, lately, { now, owner }); if (want === null) { assert.equal(told, null, `${said}: ${told?.text}`); continue; } assert.ok(told, `${said}: not read`); lately = told.lately; assert.match(told.text, want, said); }
  return family;
}
const ME = [["add my mom rosa to my family tree", /^Rosa is .* as your mother\. And what is your own name\?$/], ["i'm dana lopez", /as Dana Lopez/]], names = family => family.tree.people.map(nameOf).sort();

test("it begins with the first person told, and asks for the own name after", () => {
  const family = talk(ME); assert.deepEqual(names(family), ["Dana Lopez", "Rosa"]);
  talk([["add my mom rosa to my family tree", /own name\?$/], ["i'm tired", null]]); talk([["add my mom rosa to my family tree", /own name\?$/], ["i'm dana", /as Dana\b/]]);
});
test("several in one breath, with their ages", () => {
  const family = talk([...ME, ["i have two kids, max who is 5 and emma who is 3", /^Max Lopez and Emma Lopez/], ["i have a brother tom and a sister amy who is 12", /Tom Lopez as your brother and Amy Lopez as your sister/], ["my brother has a boy luke and a girl named mia", /Luke .* as your nephew and Mia .* as your niece/], ["my son Mateo plays trumpet", /^Mateo Lopez .* as your son\. Noted for Mateo Lopez: Plays trumpet\./]]);
  assert.ok(names(family).includes("Mateo Lopez")); assert.match(family.tree.people.find(one => one.first === "Max").born, /2021/); assert.match(family.tree.people.find(one => one.first === "Amy").born, /2014/);
  talk([...ME, ["i have a brother and a sister", /^What is his name\?$/], ["greg", /Greg Lopez .* as your brother\. What is her name\?$/], ["hanna", /Hanna Lopez .* as your sister/]]);
});
test("asked which side, and who calls whom what", () => {
  talk([...ME, ["my dad is miguel lopez", /as your father/], ["add my grandmother rose to my family tree", /^Is Rose your mom's mother or your dad's\?$/], ["my moms", /Rose is .* as your grandmother/], ["my moms brother is jose", /Jose is .* as your uncle/], ["my daughter is emma", /as your daughter/], ["what would emma call jose", /^Jose is Emma Lopez's great-uncle/], ["what does emma call rosa", /grandmother/]]);
});
test("everything can be taken out, after a question", () => {
  const family = talk([...ME, ["start over", /^That takes all 2 people out of the tree\. Shall I\?$/], ["yes", /./], ["undo that", /^Taken back/]]); assert.equal(family.size, 2);
});
test("a relative's relative has a name, also with no tree", () => {
  for (const [ask, want] of [["what is my cousin's son to me", /first cousin once removed/], ["what do i call my grandmother's sister", /great-aunt/i], ["what is my mom's cousin to me", /once removed/]]) assert.match(kinCalled(ask) ?? "", want, ask);
  for (const ask of ["what is my dog to you", "what is the capital of Spain", "what do i call this color"]) assert.ok(!kinCalled(ask), ask);
});
test("beside an open tree, the day goes on", () => {
  const rows = ["I ran out of gas", "i went to the gym", "i worked from 8:30 to 5:15 with a half hour lunch how many hours", "i moved my haircut to monday", "my brother passed me the salt", "my sister passed out", "my dad died in the video game", "my mom died laughing at that", "my son has a boy scout meeting", "my sister had a baby shower", "Mom's birthday is tomorrow", "my mom's birthday is march 3, remind me a week before",
    "it was an accident", "its a honda civic", "add a note: buy milk", "add a note that the car needs oil", "Netflix is 17.99 now", "Rent is 1,200 dollars a month", "delete Ann's invoice", "actually it's saturday", "change it to oat milk", "my daughter is 10 and wants tiktok", "my grandpa died what do i do about his bank account", "how old is Rome", "when did Marie Curie die", "tell me about Judaism", "my mom died / i cant stop crying", "my grandma helen died last week", "i moved from chicago to denver and i feel lonely", "my mom is very sick"];
  talk([...ME, ...rows.map(said => [said, null])]);
});
