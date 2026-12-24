// WORKOUT-1: the minutes asked for are the minutes it takes, no limb ever
// stretches, and only somebody who wants to move is made to.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { drawChair, drawFigure, figureAt, jointsOf, roomOf, roundOf } from "../ui/workout-figure.mjs";
import { KINDS, MOVES } from "../ui/workout-moves.mjs";
import { LONGEST, MINUTES, READY, jumpFrom, minutesFor, movesIn, placeIn, planFor, usualMinutes, wholeMinutes } from "../ui/workout-plan.mjs";
import { CARE, parseWorkoutRequest, workoutAnswer } from "../ui/workout-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { createTrack } from "../ui/track.mjs";
import { routeOf } from "./everyday/route.mjs";

const apart = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
test("every kind takes exactly the minutes that were asked for, and rests in between", () => {
  for (const kind of KINDS) for (let minutes = MINUTES[0]; minutes <= LONGEST; minutes++) {
    const plan = planFor(kind.id, minutes), work = plan.steps.filter(step => step.go); assert.equal(plan.seconds, minutes * 60 + READY); assert.equal(plan.steps.length, work.length * 2); assert.equal(plan.count, work.length);
    assert.equal(work[0].move.id, kind.warm); assert.equal(work.at(-1).move.id, kind.cool); plan.steps.forEach((step, at) => { assert.equal(step.go, at % 2 === 1); assert.ok(step.move); assert.ok(step.seconds > 0 && step.seconds <= 60); assert.equal(step.from, plan.steps.slice(0, at).reduce((sum, each) => sum + each.seconds, 0)); });
    work.slice(1).forEach((step, at) => assert.notEqual(step.move, work[at].move, "never the same move twice in a row"));
  }
  assert.deepEqual(movesIn(planFor("strong", 3)).map(move => move.id), ["march", "jacks", "squat", "sidebend"]);
  for (const id of KINDS.find(kind => kind.id === "gentle").moves) assert.ok(!["jacks", "knees", "climber"].includes(id)); for (const id of KINDS.find(kind => kind.id === "chair").moves) assert.ok(MOVES[id].chair, id);
});
test("where somebody is, and going on or back", () => {
  const plan = planFor("strong", 7); assert.equal(placeIn(plan, 0).left, READY); assert.equal(placeIn(plan, READY).step.go, true); assert.equal(placeIn(plan, plan.seconds - .01).left, 1); assert.equal(placeIn(plan, plan.seconds), null);
  const second = plan.steps[2].from; assert.equal(jumpFrom(plan, 3, 1), second); assert.equal(jumpFrom(plan, READY + 20, 1), second); assert.equal(jumpFrom(plan, second + 2, 1), plan.steps[4].from); assert.equal(jumpFrom(plan, plan.seconds - 5, 1), plan.seconds);
  assert.equal(jumpFrom(plan, plan.steps[3].from + 10, -1), second, "back to the start of this move"); assert.equal(jumpFrom(plan, plan.steps[3].from + 1, -1), 0, "or to the one before"); assert.equal(jumpFrom(plan, 2, -1), 0);
  assert.deepEqual([minutesFor(NaN, "chair"), minutesFor(1, "strong"), minutesFor(90, "strong"), minutesFor(12, "strong"), usualMinutes("gentle")], [5, 3, LONGEST, 12, 10]); assert.deepEqual([wholeMinutes(31), wholeMinutes(428)], [1, 7]);
});
test("the figure: no limb stretches, nothing goes through the floor, no jump from one picture to the next", () => {
  for (const move of Object.values(MOVES)) {
    const round = roundOf(move) * (move.alt ? 2 : 1); assert.ok(round >= .8 && round < 14, move.id); let before = null;
    for (const other of move.sides ? [false, true] : [false]) { before = null; for (let at = 0; at <= round; at += .02) {
      const joints = figureAt(move, at, { other }), { hip, neck, limbs } = joints; assert.ok(Math.abs(apart(hip, neck) - .52) < .02, `${move.id}: the back`);
      for (const limb of Object.values(limbs)) {
        assert.ok(apart(limb.shoulder, limb.elbow) < .2801 && apart(limb.elbow, limb.hand) < .2701 && apart(limb.knee, limb.foot) < .4301 && apart(limb.hip, limb.knee) < .4301, `${move.id}: a limb`);
        for (const [part, [x, y]] of Object.entries(limb)) { assert.ok(Number.isFinite(x) && Number.isFinite(y)); assert.ok(y > -.03, `${move.id} at ${at.toFixed(2)}: ${part} ${y.toFixed(2)}`); }
      }
      if (before) for (const name of ["a", "b"]) for (const part of ["hand", "foot", "knee", "elbow"]) assert.ok(apart(before.limbs[name][part], limbs[name][part]) < .2, `${move.id} at ${at.toFixed(2)}: ${part} jumps`);
      before = joints;
    } }
    const room = roomOf(move); assert.ok(room.wide > .5 && room.wide < 2.9 && room.top < 2.3, move.id);
    assert.ok(apart(figureAt(move, .01, { still: true }).limbs.a.hand, jointsOf(move.poses[0][0], move).limbs.a.hand) < 1e-9, "with motion off it only changes from pose to pose");
  }
});
test("asked for in plain words", () => {
  for (const [ask, kind, minutes] of [["give me a 7 minute workout", "strong", 7], ["Hey Athena, can you start a workout?", "strong", 7], ["work out with me", "strong", 7], ["let's exercise for ten minutes", "strong", 10], ["a quiet 10-minute workout", "gentle", 10], ["workout for beginners", "gentle", 10], ["stretch with me", "stretch", 5], ["I want to stretch", "stretch", 5], ["desk stretches", "chair", 5], ["exercises in a chair for my grandma", "chair", 5], ["seated workout for 15 minutes", "chair", 15], ["2 minute stretch", "stretch", 3],
    ["Mach ein 10-Minuten-Workout", "strong", 10], ["dame un entrenamiento de 5 minutos", "strong", 5], ["fais une séance de sport de 7 minutes", "strong", 7], ["dammi un allenamento di 7 minuti", "strong", 7], ["quero um treino de 7 minutos", "strong", 7], ["Dehnübungen im Sitzen", "chair", 5], ["étirements", "stretch", 5]]) assert.deepEqual(parseWorkoutRequest(ask), { kind, minutes }, ask);
  for (const ask of ["show me your workouts", "open the workouts", "workouts"]) assert.equal(parseWorkoutRequest(ask)?.look, true, ask);
  for (const ask of ["what's a good workout for my back", "give me a workout for bad knees", "make me a workout plan for the week", "how do I stretch my hamstring", "is exercise good for you", "play workout music", "log a 20 minute workout", "math exercises", "exercises", "show me the exercises", "stretch the picture", "I don't want to work out", "I hurt my back during a workout", "workout\nnow", ""]) assert.equal(parseWorkoutRequest(ask), null, ask);
  for (const [ask, way] of [["give me a 7 minute workout", "workout"], ["take me to the workouts", "workout"], ["remind me to work out at 5", "reminder"], ["play workout music", "music"], ["log a 20 minute workout", "track"], ["add workout to my calendar tomorrow at 6", "calendar"], ["whats a good workout with no equipment 20 min", "quick"]]) assert.equal(routeOf(ask), way, ask);
  for (const kind of KINDS) assert.ok(workoutAnswer({ kind: kind.id, minutes: 7 }).endsWith(CARE)); assert.doesNotMatch(workoutAnswer({ kind: "strong", minutes: 7, look: true }), /Let's/);
});
test("everything she shows or says is there in the other languages", async () => {
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default);
    for (const text of [...Object.values(MOVES).flatMap(move => [move.name, move.how]), ...KINDS.flatMap(kind => [kind.name, kind.about, workoutAnswer({ kind: kind.id, minutes: 7 })]), workoutAnswer({ look: true }), "Coming up", "Get ready.", "Other side.", "Time left: 6:40", "You moved for 7 minutes.", "Written down in Keep track."]) assert.ok(say(text), `${code}: ${text}`);
  }
});
test("nothing leaves the device or is kept without a press, and a child may use it", () => {
  for (const file of ["figure", "moves", "plan", "source", "view"]) assert.doesNotMatch(readFileSync(new URL(`../ui/workout-${file}.mjs`, import.meta.url), "utf8"), /https?:|localStorage|deviceStorage|fetch\(|innerHTML/);
  assert.ok(CHILD_SCREENS.includes("nav-workout")); const track = createTrack(); assert.equal(track.add([{ kind: "exercise", value: 7, unit: "min", text: "workout", at: Date.now() }]).length, 1);
});

test("the body of light: every move is drawn whole, and what works is gold", () => {
  /** A canvas that only writes down what is asked of it. */
  const paper = () => { const spots = [], fills = []; let open = 0, lowest = 0; const c = new Proxy({}, { get: (own, name) => name in own ? own[name] : (...given) => { if (name === "save") open++; else if (name === "restore") lowest = Math.min(lowest, --open); else if (name === "fill") fills.push(own.fillStyle); assert.ok(given.every(Number.isFinite), `${String(name)}(${given})`); if (name === "quadraticCurveTo") spots.push(given.slice(2)); }, set: (own, name, value) => { own[name] = value; return true; } }); return { c, spots, fills, even: () => open === 0 && lowest === 0 }; };
  for (const move of Object.values(MOVES)) for (const other of move.sides ? [false, true] : [false]) for (let at = 0; at < roundOf(move) * (move.alt ? 2 : 1); at += .11) {
    const { c, spots, fills, even } = paper(), room = roomOf(move), view = { x: 0, floor: 0, scale: 1, front: !!move.front };
    if (move.chair) drawChair(c, view); drawFigure(c, figureAt(move, at, { other }), view, { uses: move.uses, kneel: move.kneel });
    assert.ok(even(), `${move.id}: leaves the canvas as it was`); assert.ok(fills.length > 40);
    for (const [x, y] of spots) assert.ok(Math.abs(x - room.middle) <= room.wide / 2 + .001 && -y <= room.top + .001 && y < .06, `${move.id} at ${at.toFixed(2)}: inside its room (${x.toFixed(2)}, ${(-y).toFixed(2)})`);
    // Each word of a move lights up a muscle of its own.
    for (const word of move.uses) { const one = paper(); drawFigure(one.c, figureAt(move, at, { other }), view, { uses: [word] }); assert.ok(one.fills.some(tone => /^rgb\(255 \d+ \d+\/\./.test(tone)), `${move.id}: ${word} is gold`); }
  }
});
