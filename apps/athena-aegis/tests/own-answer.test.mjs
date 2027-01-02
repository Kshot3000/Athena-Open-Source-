// OWN-CARD-1: what she says of the owner's own day can be read into its parts, and no letter is lost.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { readOwn } from "../ui/own-answer.mjs";
import { createHabits } from "../ui/habits-logic.mjs";
import { answerHabit, parseHabitRequest } from "../ui/habits-source.mjs";
import { judged } from "../ui/password-real.mjs";
import { FACES, toyOf } from "../ui/scores-game.mjs";
import { movedThing, thingFor } from "../ui/planned-things.mjs";

const whole = read => read.parts.map(({ text }) => text).join(""), of = (read, kind) => read.parts.find(each => each.kind === kind)?.text;
const stands = path => assert.ok(existsSync(new URL(`../ui/${path.replace("./", "")}`, import.meta.url)), path);

test("a timer that is over and what came due", () => {
  for (const [text, look, most, about] of [
    ["Your pasta timer is done.", "over", "done", "pasta timer"], ["Your 9 minute timer is done.", "over", "done", "9 minute timer"],
    ["Your pasta timer was done today at 5:09 pm, while Athena was closed.", "over", "today at 5:09 pm", "pasta timer"],
    ["You asked me to remind you: call mom.", "due", "call mom", "call mom"], ["You asked me to remind you: call mom: her birthday.", "due", "call mom: her birthday", "call mom: her birthday"],
    ["You asked me to remind you today at 9:00 am: set the table. It came due while Athena was closed.", "due", "set the table", "set the table"],
  ]) { const read = readOwn(text, "reminder"); assert.ok(read, text); assert.equal(whole(read), text); assert.equal(read.look, look); assert.equal(of(read, "most"), most); assert.equal(read.about, about); }
  for (const text of ["You have no reminders.", "I will remind you today at 5:00 pm: call mom."]) assert.equal(readOwn(text, "reminder"), null, text);
});

test("habits, in her own words", () => {
  const kept = new Map(), habits = createHabits({ storage: { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) }, now: () => new Date(2027, 0, 2, 12) });
  const say = ask => { const wish = parseHabitRequest(ask, habits, new Date(2027, 0, 2, 12)); assert.ok(wish, ask); return answerHabit(wish, habits).text; };
  const reads = (ask, want) => { const text = say(ask), read = readOwn(text, "habits"); assert.ok(read, `${ask}: ${text}`); if (read.parts) assert.equal(whole(read), text); for (const [name, value] of Object.entries(want)) assert.deepEqual(name === "most" ? of(read, "most") : read[name], value, `${ask}: ${text}`); return read; };
  reads("start a habit of reading every day", { most: "Reading" }); reads("I read yesterday", { most: "Reading" }); reads("I read today", { most: "Reading", stars: [2, 2] }); reads("what's my reading streak", { most: "2 days in a row", stars: [2, 2] });
  reads("start a habit of running every day", {}); reads("how are my habits", { most: "1 of 2 done today", stars: [1, 2] }); reads("I ran today", {});
  const text = say("what are my streaks"), { look, rows } = readOwn(text, "habits"); assert.equal(look, "runs"); assert.equal(rows.length, 2); assert.equal(rows.map(whole).join(""), text); assert.deepEqual(rows[0].stars, [2, 2]);
  reads("how are my habits", { most: "done" });
  assert.match(thingFor("Reading"), /books/); assert.match(movedThing("Running", ""), /shoe/); assert.equal(movedThing("Floss", ""), "");
  assert.equal(readOwn("Gym: 2 of 3 this week.", "habits"), null); assert.deepEqual(readOwn("Done: Gym. 2 of 3 this week.", "habits").stars, [2, 3]); assert.deepEqual(readOwn("Reading: 45 days in a row. Your best: 60.", "habits").stars, [10, 10]);
});

test("a password's verdict, and never the password", () => {
  for (const [word, lock] of [["hunter22", "weak"], ["password1", "weak"], ["123456", "weak"], ["sunflower", "weak"], ["1990", "weak"], ["t7#Lq9!vR", "fair"]]) { const text = `${judged(word)} Say “make me a strong password” for one that nobody can guess.`, read = readOwn(text, "password"); assert.ok(read, text); assert.equal(read.lock, lock, text); assert.equal(whole(read), text); stands(`./assets/shelves/lock-${lock}.webp`); }
  assert.equal(readOwn("Very strong. It holds.", "password").lock, "best"); assert.equal(readOwn("Strong. It holds.", "password").lock, "strong"); assert.equal(readOwn("Nowhere. I keep no passwords.", "password"), null);
  for (const each of ["lock-best", "lock-strong", "remind-bell"]) stands(`./assets/shelves/${each}.webp`); stands("./assets/clock/timer.webp"); stands("./assets/start/habits.webp");
});

test("each player has the animal of the score page", () => {
  const players = [{ name: "Anna" }, { name: "Ben", face: 4 }, { name: "Me" }]; assert.match(toyOf(players, "Ben").thing, new RegExp(FACES[4])); assert.match(toyOf(players, "Anna").thing, /lion/); assert.equal(toyOf(players, "Zoe"), null); for (const face of FACES) stands(`./assets/toys/${face}.webp`);
});
