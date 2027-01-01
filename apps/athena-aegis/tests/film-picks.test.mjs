import assert from "node:assert/strict";
import test from "node:test";
import { filmPicks } from "../ui/film-picks.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

/** A talk line by line, the way sendMessage hands it on: what was asked before, oldest first. */
const talk = (...lines) => lines.map((line, at) => filmPicks(line, lines.slice(Math.max(0, at - 4), at)));
const titles = answer => [...String(answer).matchAll(/\*\*(.+?)\*\* \((\d{4}), ([^)]+)\)/g)].map(hit => hit[1]);

test("A child gets films for that age, with year and rating", () => {
  const [six] = talk("whats a good movie for my 6 year old"); assert.match(six, /^For a 6-year-old:/); assert.equal(titles(six).length, 3); assert.doesNotMatch(six, /PG-13|, R\)/);
  assert.match(talk("i want to watch a movie with my 10 year old son")[0], /^For a 10-year-old:[^]*Holes/); assert.match(talk("movies for toddlers")[0], /^For the little ones[^]*Winnie the Pooh/); assert.match(talk("movies for the kids")[0], /How old are they/); assert.match(talk("good movie for an 8 year old")[0], /^For an 8/);
  assert.doesNotMatch(talk("movie for my 14 year old")[0], /, R\)/);
});

test("\"She already saw that one\" and \"something with animals\" go on, and no film comes twice", () => {
  const answers = talk("whats the best movie youve ever seen", "ok what about for kids", "she already saw that one", "something with animals", "shes 7"); assert.equal(answers[0], null, "her own taste is for her own words");
  const named = answers.slice(1).flatMap(titles); assert.equal(named.length, 12); assert.equal(new Set(named).size, named.length); assert.match(answers[3], /Dalmatians/); assert.match(answers[4], /Spirit/);
  assert.match(talk("movie ideas for the kids", "something with horses")[1], /Spirit|Black Beauty|Secretariat/); assert.match(talk("a good movie for my 6 year old", "something with horses")[1], /^These are made for children from about 7 on, so sit down with them:[^]*Spirit/); assert.match(talk("a good movie for my 6 year old", "something with sports", "another one")[2], /^(?:These are made|No more of that kind)/);
  { const sad = ["any sad movies for tonight", ...Array(7).fill("more")], all = sad.map((line, at) => filmPicks(line, sad.slice(0, at))); assert.equal(new Set(all.flatMap(titles)).size, 20); assert.match(all.at(-1), /out of films/); }
  assert.doesNotMatch(talk("a good movie for my 6 year old", "she saw encanto already")[1], /Encanto/);
  const [, , third] = talk("i want to watch a movie with my 10 year old son", "nah", "another one"); assert.ok(third && !/PG-13/.test(third), "still for a ten-year-old");
});

test("Two grown-ups on a sofa", () => {
  const [any, funny, more] = talk("what movie should we watch tonight", "something funny", "seen them"); assert.match(any, /^All different/); assert.match(funny, /Mrs\. Doubtfire/); assert.equal(new Set([any, funny, more].flatMap(titles)).size, 9);
  assert.equal(titles(talk("give me 5 movie ideas")[0]).length, 5); assert.match(talk("can you recommend a movie", "my wife wants something romantic")[1], /You've Got Mail/); assert.match(talk("any good action movies")[0], /The Fugitive/);
});

// WATCH-TONIGHT-1
test("\"What should I watch tonight\" means a film, without the word", () => {
  for (const line of ["what should I watch tonight", "what should we watch?", "I'm bored, what can I watch", "something to watch with my wife", "I want to watch something", "what's good to watch"]) assert.match(talk(line)[0] ?? "", /^All different/, line);
  assert.match(talk("what should I watch tonight", "something funny")[1], /Mrs\. Doubtfire/);
  assert.match(talk("what should I watch tonight", "something funny", "not that one")[2], /^Then one of these/);
  assert.match(talk("what should I watch with my kids")[0], /^These go from about 5/);
  assert.match(talk("what should I watch tonight", "something scary")[1], /Jaws/);
  assert.doesNotMatch(talk("what should I watch with my 6 year old", "something scary")[1] ?? "", /Jaws|Poltergeist/);
  assert.doesNotMatch(talk("what should I watch tonight, nothing scary please")[0] ?? "", /Jaws/);
  for (const line of ["what should I watch out for when buying a used car", "what should I watch for after surgery", "who can watch my dog", "what game can I watch tonight", "what should I watch on netflix", "what shows should I watch", "can you watch something for me"]) assert.equal(talk(line)[0], null, line);
});

test("What needs a search, or has nothing to do with films, is left alone", () => {
  for (const line of ["is the new dune movie out yet", "good movies on netflix", "whats the name of that movie with the shark", "who played in the movie heat", "good movies about the civil war", "movies with tom hanks", "what movies are playing near me", "i watched a movie last night", "make a movie from my photos", "christmas movies for kids", "add a movie to my list", "what should i watch out for", "put movie night on the calendar for friday at 7", "can you suggest a snack for movie night", "movie night"]) assert.equal(filmPicks(line), null, line);
  assert.equal(talk("any good action movies", "what should i cook tonight")[1], null); assert.equal(talk("any good action movies", "tell me a joke", "another one")[2], null); assert.equal(talk("hi", "something funny")[1], null); for (const line of ["my daughter has her first soccer game tomorrow", "i need more milk", "whats next week", "my dog is so funny", "shes 7 minutes late", "i have seen my son cry", "tell me more about the second one", "play some music", "my kids are sick"]) assert.equal(talk("whats a good movie for my 6 year old", "something with horses", line)[2], null, line);
  for (const line of ["funny", "for my son", "ok something for the whole family", "shes only 5", "my son likes animals", "animals please", "what about a musical", "more please", "nah, something else"]) assert.ok(talk("whats a good movie for my 7 year old", line)[1], line); assert.equal(talk("any good action movies", "thanks")[1], null);
  assert.match(parseQuickRequest("christmas movies for kids", new Date(2026, 11, 20), "", []).answer, /From about 4 or 5 years/);
});
