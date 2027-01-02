// BOOKS-1: what to read next, and the talk about it (ui/book-picks.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { bookPicks } from "../ui/book-picks.mjs";

const titles = answer => [...answer.matchAll(/- \*\*(.+?)\*\* by/g)].map(hit => hit[1]);

test("a talk about books never names one twice, and follows what is wanted", () => {
  const lines = [], seen = [];
  for (const said of ["what should i read next", "something lighter", "yeah maybe", "another one", "i read project hail mary already", "true story"]) {
    const answer = bookPicks(said, lines); lines.push(said);
    if (said === "yeah maybe") { assert.match(answer, /^Read the first chapter/); continue; }
    const now = titles(answer); assert.ok(now.length, said); for (const title of now) assert.ok(!seen.includes(title), `${title} twice`); seen.push(...now);
    if (said === "true story") assert.ok(now.includes("The Boys in the Boat"));
  }
});

test("children get books of their age, a toddler no gorilla in a mall", () => {
  assert.match(bookPicks("what's a good book for my 8 year old"), /^For an 8-year-old:/);
  assert.deepEqual(titles(bookPicks("any good books for a toddler")), ["Goodnight Moon", "The Very Hungry Caterpillar"]);
  const first = ["can you recommend a good book for my daughter"]; assert.match(bookPicks(first[0]), /How old are they\?/);
  assert.ok(titles(bookPicks("she's 10", first)).includes("Holes"));
  assert.ok(titles(bookPicks("something funny", [...first, "she's 10"])).every(title => !["Gone Girl", "Born a Crime"].includes(title)));
});

test("the ways people ask, and the lines that are about something else", () => {
  for (const said of ["recommend a book", "I need a new book to read", "what's a good mystery book?", "good books to read", "book recommendations", "I don't know what to read", "what should I read on vacation", "find me a good book"]) assert.ok(bookPicks(said), said);
  for (const said of ["read me a book", "what should i read to the class about the civil war", "i finished the book", "good book", "good book club", "what's a good cookbook", "add a book to my list", "book a flight", "something funny", "another one", "what should i read in the bible", "is the book better than the movie", "books like harry potter"]) assert.equal(bookPicks(said), null, said);
  assert.equal(bookPicks("something funny", ["what should i read next", "what's the weather"]), null);
});
