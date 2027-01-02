// WORKOUT-TALK-1: what people say about a workout is understood, moves can be
// left out without a gap in the plan, and nothing is written down or started unasked.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { caloriesOf, workoutTalking } from "../ui/workout-does.mjs";
import { KINDS, MOVES } from "../ui/workout-moves.mjs";
import { homeOf, keptRun, movesIn, movesLeft, planFor } from "../ui/workout-plan.mjs";
import { FLOOR, leavesOut, usesOf, workoutReal } from "../ui/workout-real.mjs";
import { hearWorkout, parseWorkoutFollow } from "../ui/workout-source.mjs";

const last = { kind: "strong", minutes: 7, parts: [], without: [] }, cold = said => workoutReal(said), near = said => workoutReal(said, { near: true, last }), over = said => workoutReal(said, { near: true, last, done: { minutes: 7 } });
const same = (read, lines) => { for (const [said, want] of lines) { const got = read(said); if (want === null || typeof want === "string") assert.equal(got, want, `${said}: ${JSON.stringify(got)}`); else { assert.ok(got, said); for (const [key, value] of Object.entries(want)) assert.deepEqual(key in got ? got[key] : got.wish?.[key], value, `${said}: ${JSON.stringify(got)}`); } } };

test("a move by its name: how it goes, what it is for, an easier one, for some seconds", () => same(cold, [
  ["How do I do a squat?", { do: "show", id: "squat" }], ["show me how to do a push up", { do: "show", id: "pushup" }], ["how do you do a lunge properly", { do: "show", id: "lunge" }], ["show me jumping jacks", { do: "show", id: "jacks" }], ["what's the right form for a plank", { do: "show", id: "plank" }], ["how do you do sit-ups", { do: "show", id: "crunches", like: "sit-ups" }],
  ["what muscles do squats work", { do: "works", id: "squat" }], ["what are mountain climbers", { do: "what", id: "climber" }], ["I can't do push-ups", { do: "easier", id: "pushup" }], ["is there an easier version of jumping jacks", { do: "easier", id: "jacks" }],
  ["30 second plank", { do: "hold", seconds: 30, id: "plank" }], ["hold a plank for a minute", { do: "hold", seconds: 60 }], ["just planks for 2 minutes", { do: "hold", seconds: 120 }],
  ["what is a bridge", null], ["show me a bridge", null], ["show me a jack", null], ["how many squats should I do", null], ["do 20 squats with me", null], ["I did 20 push-ups", null], ["what's a burpee", null], ["time my plank", null]]));
test("a workout without some moves, for an hour, before a run, standing", () => same(cold, [
  ["workout without squats", { do: "start", kind: "strong", without: ["squat"] }], ["10 minute workout without jumping jacks", { minutes: 10, without: ["jacks"] }], ["leg workout with no lunges or squats", { parts: ["legs"], without: ["lunge", "squat"] }], ["workout with no jumping and no squats", { kind: "gentle", without: ["squat"] }], ["workout with nothing on the floor", { without: [...FLOOR] }], ["10 minute standing workout", { minutes: 10, without: [...FLOOR] }], ["workout without squats, my knees hurt", { without: ["squat"], sore: "knee" }],
  ["a 45 minute workout", { minutes: 30, long: true }], ["an hour workout", { minutes: 30, long: true }], ["half an hour of exercise", { kind: "strong", minutes: 30 }], ["2 minute workout", { minutes: 3, short: true }], ["full body workout no equipment 15 minutes", { kind: "strong", minutes: 15 }],
  ["warm up with me before my run", { kind: "gentle", minutes: 5, as: "warm" }], ["cool down stretches after my run", { kind: "stretch", as: "cool" }], ["exercises for my desk job", { kind: "chair" }], ["posture exercises", { kind: "gentle", parts: ["back"] }], ["flat stomach workout", { parts: ["core"] }], ["workout for my kids", { kind: "strong", minutes: 5 }],
  ["pick a workout for me", { do: "pick" }], ["what workouts do you have", { do: "kinds" }], ["do you have yoga", { do: "class", what: "yoga" }], ["work out with me every morning at 7", "remind me to work out every morning at 7"], ["did I work out today", "how many workouts did I do today"],
  // What the older reader knows stays with it, and pain or a plan in words with her model.
  ["7 minute workout", null], ["leg day", null], ["exercises for lower back pain", null], ["my knees hurt", null], ["I have bad knees", null], ["make me a workout plan for the week", null], ["whats a good workout with no equipment 20 min", null], ["warm up the soup", null], ["log my workout", null], ["no squats", null], ["something else", null], ["write it down", null]]));
test("a first sentence is only read when one of its words is about exercise, and every name of a move is such a word", () => {
  for (const name of ["jumping jack", "star jump", "step jack", "knee push-up", "press up", "chair squat", "sit to stand", "lunge", "shoulder tap", "forearm plank", "mountain climber", "glute bridge", "hip lift", "dead bug", "high knees", "run in place", "bird dog", "standing crunch", "seated crunch", "sit up", "calf raise", "heel lift", "air punches", "shadow boxing", "side bend", "side stretch", "forward fold", "toe touch", "quad stretch", "hamstring stretch", "hip flexor stretch", "cat cow", "child's pose", "arm circles", "seated march", "march in place", "neck tilt", "leg raise", "side leg lift", "seated leg lift", "superman", "back extension", "donkey kick", "knee to chest", "knee hug", "shoulder stretch", "chest opener"]) assert.equal(cold(`how do I do a ${name}`)?.do, "show", name);
});
test("right after a workout", () => { same(over, [
  ["no squats, my knees hurt", { do: "start", again: true, without: ["squat"], sore: "knee" }], ["skip the jumping jacks", { again: true, without: ["jacks"] }], ["leave out the planks and lunges", { without: ["plank", "taps", "lunge"] }], ["only standing", { without: [...FLOOR] }], ["swap the planks for something else", { without: ["plank", "taps"], swap: true }], ["I hate lunges", { do: "dislike", id: "lunge" }],
  ["write it down", { do: "log" }], ["log my workout", { do: "log" }], ["I'm done", { do: "done" }], ["that felt good", { do: "done" }], ["that was too hard", { do: "rate", how: "hard" }], ["how many calories did I burn", { do: "calories" }], ["how long was that", { do: "did" }], ["what moves are in it", { do: "moves" }], ["how long is it", { do: "long" }], ["do I need a mat", { do: "gear" }], ["what does it work", { do: "trains" }], ["surprise me", { do: "pick" }], ["what's next", { do: "next" }], ["one for my hips", { parts: ["legs"] }], ["make it an hour", { minutes: 30, long: true }], ["do this every day at 7", "remind me to work out every day at 7"],
  ["my knees hurt", null], ["thanks", null], ["well done", null], ["no thanks", null], ["what's the weather", null], ["tell me a joke", null], ["add milk to my list", null], ["remind me to call mom", null], ["what can you do", null], ["I have no money", null]]);
  // Nobody finished one: "too hard" makes an easier one, as before.
  assert.equal(near("that was too hard"), null); assert.equal(parseWorkoutFollow("that was too hard", last).kind, "gentle"); assert.deepEqual(parseWorkoutFollow("10 minutes", { ...last, without: ["squat"] }), { kind: "strong", minutes: 10, without: ["squat"] });
  same(said => workoutReal(said, { near: true, last: { ...last, without: ["squat"] } }), [["put the squats back", { back: ["squat"] }], ["all the moves again", { back: ["squat"] }]]);
  same(said => workoutReal(said, { near: true, last, about: "pushup" }), [["show me", { do: "show", id: "pushup" }], ["what does it work", { do: "works", id: "pushup" }], ["is there an easier way", { do: "easier", id: "pushup" }], ["and lunges?", { do: "show", id: "lunge" }], ["start", null]]);
  same(said => workoutReal(said, { table: 20 }), [["let's do it", { kind: "strong", minutes: 20, own: true }], ["lead me through it", { do: "start" }], ["print it", null]]); });

test("whatever is left out, the minutes stay, no move follows itself and none of these comes", () => {
  const some = [["squat"], ["jacks", "lunge"], ["march"], ["sidebend", "fold"], [...FLOOR]];
  for (const kind of KINDS) for (const parts of [[], ...Object.keys(kind.parts).map(part => [part])]) for (const without of some) for (const minutes of [3, 7, 30]) {
    const plan = planFor(kind.id, minutes, parts, without), own = planFor(kind.id, minutes, parts), go = plan.steps.filter(step => step.go);
    assert.equal(plan.seconds, own.seconds); assert.deepEqual(plan.steps.map(step => step.from), own.steps.map(step => step.from), "the clock can go on in the middle");
    for (const { move } of go) assert.ok(!without.includes(move.id), `${kind.id} ${parts}: ${move.id}`); go.slice(1).forEach((step, at) => assert.notEqual(step.move, go[at].move));
  }
  assert.deepEqual(movesLeft(KINDS[0], ["legs"]), KINDS[0].parts.legs); for (const id of Object.keys(MOVES)) { const home = homeOf(id); assert.ok(movesIn(planFor(home.kind, home.minutes, home.parts)).some(move => move.id === id), `${id} is among the moves of its page`); }
  const now = 1e12, was = { when: now - 1000, kind: "strong", minutes: 7, parts: [], without: ["squat", "tail"], at: 50, done: 42, aloud: true }; assert.deepEqual(keptRun(was, now).without, ["squat"]); assert.equal("without" in keptRun({ ...was, without: undefined }, now), false, "what 0.1.8 kept is still read");
});

test("said in the middle of one, both hands on the floor", () => {
  for (const [said, want] of [["ouch", "hurt"], ["my knee hurts", "hurt"], ["my chest hurts", "alarm"], ["I feel dizzy", "alarm"], ["I can't breathe", "alarm"], ["what's next", "then"], ["how many more", "many"], ["start over", "over"], ["stop talking", "quiet"], ["what does this work", "trains"], ["too fast", "slow"], ["skip this one", "next"], ["pause", "pause"], ["what's the weather", null]]) assert.equal(hearWorkout(said), want, said);
  assert.deepEqual(leavesOut("I can't do push-ups").without, ["pushup", "kneepush"]); assert.deepEqual(leavesOut("no more squats").without, ["squat"]); for (const said of ["skip this one", "I can't do this", "no", "stop"]) assert.equal(leavesOut(said), null, said);
});

/** The talk with a page and a chat that only write down what happens. */
function talk({ done = null, weight = null, child = false } = {}) {
  const t = { messages: [] }, opened = [], logged = []; const view = { chosen: { ...last }, done, open(wish) { opened.push(wish); view.chosen = { kind: wish.kind, minutes: wish.minutes, parts: wish.parts ?? [], without: wish.without ?? [] }; }, log() { logged.push(done.minutes); done.logged = true; return true; } };
  const app = workoutTalking({ view, child, track: { last: kind => kind === "weight" ? weight : undefined }, spoken: () => false, answerLocally(t, said, words, source) { t.messages.push({ role: "user", content: said }, { role: "assistant", content: words, source }); } });
  return { t, opened, logged, say(said) { const got = app.hear(said, said, t, {}); return got === true ? t.messages.at(-1).content : got; } };
}
test("a whole talk: what is left out stays out, and the page shows what was asked", () => {
  const { say, opened } = talk(); assert.match(say("how do I do a push-up"), /^Push-ups: Hands under your shoulders.+For your arms and chest\. Stop if your chest hurts/); assert.equal(opened.at(-1).move, "pushup"); assert.equal(opened.at(-1).look, true, "nobody is made to jump up");
  assert.match(say("I can't do that"), /^Easier: push-ups on your knees\./); say("show me"); assert.equal(opened.at(-1).move, "kneepush");
  assert.match(say("workout without squats"), /^I left out squats\. Let's move for 7 minutes/); assert.deepEqual(opened.at(-1).without, ["squat"]); say("and no lunges"); assert.deepEqual(opened.at(-1).without, ["squat", "lunge"]);
  assert.doesNotMatch(say("what moves are in it"), /squats|lunges/); say("something else"); assert.deepEqual(opened.at(-1).without, ["squat", "lunge"]); assert.match(say("put the squats back"), /^Squats are back\./); assert.deepEqual(opened.at(-1).without, ["lunge"]);
  const knees = talk(); assert.match(knees.say("workout without squats, my knees hurt"), /^I left out squats, lunges and what is done on your knees\. Let's move gently.+let a doctor look at it/); assert.equal(knees.opened[0].kind, "gentle"); for (const id of ["squat", "lunge", "kneepush", "birddog"]) assert.ok(knees.opened[0].without.includes(id));
  const chair = talk(); chair.opened.length = 0; chair.say("exercises for my desk job"); for (let i = 0; i < 6; i++) { chair.say("something else"); assert.equal(chair.opened.at(-1).kind, "chair", "who sits stays seated"); }
});
test("nothing is written down before a yes, never twice, and never made up", () => {
  const none = talk(); none.say("workout without squats"); assert.match(none.say("write it down"), /^No workout has run here long enough/);
  const { say, logged } = talk({ done: { minutes: 7, at: Date.now(), logged: false } }); assert.match(say("I did my workout"), /Shall I write the 7 minutes into Keep track\?/); assert.deepEqual(logged, []); assert.equal(say("no"), "All right."); assert.deepEqual(logged, []); say("I'm done"); assert.match(say("yes"), /^Written down in Keep track: 7 minutes/); assert.deepEqual(logged, [7]); assert.match(say("log it"), /in Keep track already/); assert.deepEqual(logged, [7]);
  const old = talk({ done: { minutes: 7, at: Date.now() - 86_400_000, logged: false } }); assert.equal(old.say("log my workout"), null, "yesterday's is not today's"); const kid = talk({ child: true, done: { minutes: 7, at: Date.now(), logged: false } }); kid.say("how do I do a squat"); assert.doesNotMatch(kid.say("I'm done"), /Shall I/); assert.match(kid.say("write it down"), /child's profile/); assert.deepEqual(kid.logged, []);
});
test("calories are a range with its reason", () => {
  // 3.8 and 7.5 times 70.3 kg for 30 minutes are 134 and 264.
  assert.match(caloriesOf({ kind: "strong", minutes: 30 }, null), /^Roughly 135 to 265 calories in 30 minutes, for somebody of 155 pounds\. I can't measure it/); assert.match(caloriesOf({ kind: "stretch", minutes: 5 }, { value: 80, unit: "kg" }), /^Roughly 15 calories in 5 minutes, going by the 80 kilograms in Keep track/);
});
test("every sentence of the guide is understood", () => {
  const guide = readFileSync(new URL("../../../docs/WORKOUTS.md", import.meta.url), "utf8").split("## Said as people say it")[1].split("\n## ")[0], lines = [...guide.matchAll(/"([^"]+)"/g)].map(hit => hit[1]); assert.ok(lines.length > 25);
  for (const said of lines) assert.ok(cold(said) ?? over(said) ?? workoutReal(said, { near: true, last: { ...last, without: ["squat"] } }) ?? leavesOut(said) ?? hearWorkout(said) ?? parseWorkoutFollow(said, last), said);
  for (const uses of [["legs", "hips"], ["hamstrings"], ["back", "hamstrings"]]) assert.match(usesOf(uses), /^(?:your legs and hips|the backs of your legs|your back and the backs of your legs)$/);
});
