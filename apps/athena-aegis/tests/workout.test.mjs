// WORKOUT-1: the minutes asked for are the minutes it takes, no limb ever
// stretches, and only somebody who wants to move is made to.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { drawChair, drawFigure, drawSoon, figureAt, jointsOf, movePicture, roomOf, roundOf } from "../ui/workout-figure.mjs";
import { KINDS, MOVES, PARTS, movesFor } from "../ui/workout-moves.mjs";
import { LONGEST, MINUTES, READY, jumpFrom, minutesFor, movesIn, placeIn, planFor, usualMinutes, wholeMinutes } from "../ui/workout-plan.mjs";
import { CARE, hearWorkout, parseWorkoutFollow, parseWorkoutRequest, workoutAnswer } from "../ui/workout-source.mjs";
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
test("WORKOUT-PARTS-1: one part of the body fills the minutes, never the same move twice in a row", () => {
  const ids = PARTS.map(part => part.id), wanted = [...ids.map(id => [id]), ["legs", "core"], ["arms", "back"], ["legs", "core", "arms"]];
  for (const kind of KINDS) for (const parts of wanted) {
    const between = movesFor(kind, parts), own = new Set(parts.flatMap(part => kind.parts[part] ?? kind.moves)); assert.ok(between.length >= 3, `${kind.id} ${parts}`); assert.ok(between.every(id => MOVES[id] && own.has(id)), `${kind.id} ${parts}: only moves for it`);
    if (kind.id === "chair") for (const id of between) assert.ok(MOVES[id].chair, id); if (kind.id === "gentle") for (const id of between) assert.ok(!["jacks", "knees", "climber"].includes(id), id);
    for (const minutes of [3, 7, 10, 15, LONGEST]) { const plan = planFor(kind.id, minutes, parts), work = plan.steps.filter(step => step.go).map(step => step.move.id); assert.equal(plan.seconds, minutes * 60 + READY); assert.equal(work[0], kind.warm); assert.equal(work.at(-1), kind.cool); work.slice(1).forEach((id, at) => assert.notEqual(id, work[at], `${kind.id} ${parts} ${minutes}`)); }
  }
  assert.deepEqual(movesFor(KINDS[0], ["legs", "core"]).slice(0, 4), ["squat", "crunches", "lunge", "climber"], "two parts take turns"); assert.equal(movesFor(KINDS[3], ["cardio"]), KINDS[3].moves);
  // Every move belongs to some workout, so none is there for nothing.
  for (const id of Object.keys(MOVES)) assert.ok(KINDS.some(kind => [kind.warm, kind.cool, ...kind.moves, ...Object.values(kind.parts).flat()].includes(id)), id);
});
test("WORKOUT-PARTS-1: the part, the time there is, and yoga, in plain words", () => {
  for (const [ask, kind, minutes, parts] of [["leg day workout", "strong", 7, ["legs"]], ["leg day", "strong", 7, ["legs"]], ["give me a 10 minute ab workout", "strong", 10, ["core"]], ["chest and arms workout no equipment", "strong", 7, ["arms"]], ["a workout for my legs and abs", "strong", 7, ["legs", "core"]], ["work my abs", "strong", 7, ["core"]], ["help me strengthen my core", "strong", 7, ["core"]], ["I want to stretch my back", "stretch", 5, ["back"]], ["stretch my legs", "stretch", 5, ["legs"]], ["stretch my neck", "chair", 5, ["back"]], ["exercises for my back", "gentle", 10, ["back"]], ["hard back workout", "strong", 7, ["back"]], ["15 minute HIIT workout", "strong", 15, ["cardio"]], ["let's do cardio", "strong", 7, ["cardio"]], ["cardio workout without jumping", "gentle", 10, ["cardio"]], ["arm workout for seniors", "chair", 5, ["arms"]], ["make me sweat", "strong", 7, ["cardio"]],
    ["10-Minuten-Bauch-Workout", "strong", 10, ["core"]], ["Übungen für den Rücken", "gentle", 10, ["back"]], ["entrenamiento de piernas de 10 minutos", "strong", 10, ["legs"]], ["exercices pour les abdos", "strong", 7, ["core"]], ["allenamento per le gambe", "strong", 7, ["legs"]], ["treino de pernas", "strong", 7, ["legs"]]]) assert.deepEqual(parseWorkoutRequest(ask), { kind, minutes, parts }, ask);
  assert.deepEqual(parseWorkoutRequest("I have 15 minutes to exercise"), { kind: "strong", minutes: 15 }); assert.deepEqual(parseWorkoutRequest("do some yoga with me"), { kind: "stretch", minutes: 5, yoga: true }); assert.match(workoutAnswer(parseWorkoutRequest("10 minute yoga")), /^I know no whole yoga class, .* 10 minutes/);
  for (const ask of ["it's leg day", "yoga", "show me some ab exercises"]) assert.equal(parseWorkoutRequest(ask)?.look, true, ask);
  // Pain, questions, and words that only sound like a part of the body.
  for (const ask of ["exercises for lower back pain", "my back hurts", "chest pain", "is yoga good for my back", "i did leg day today", "back", "go back", "core", "arms", "work on the core", "back up my chats", "i have 15 minutes to get to work", "work out the tip", "stretch my budget", "cardio stretches", "exercise my dog", "training data", "remind me to stretch my back at 3", "log my leg workout"]) assert.equal(parseWorkoutRequest(ask), null, ask);
  assert.equal(workoutAnswer({ kind: "strong", minutes: 7, parts: ["legs", "core"] }), `Let's move for 7 minutes. You need nothing but some room. It is for your legs. It is for your abs. ${CARE}`);
  for (const [ask, way] of [["leg day workout", "workout"], ["give me a workout for my back", "workout"], ["remind me to stretch my back at 3", "reminder"]]) assert.equal(routeOf(ask), way, ask);
});
test("WORKOUT-PARTS-1: what is said after a workout changes the next one", () => {
  const last = { kind: "strong", minutes: 7, parts: ["core"] };
  for (const [said, next] of [["make it easier", { kind: "gentle" }], ["that was too hard", { kind: "gentle" }], ["no jumping", { kind: "gentle" }], ["in a chair instead", { kind: "chair" }], ["make it 10 minutes", { minutes: 10 }], ["i only have 5 minutes", { minutes: 5 }], ["just 5 minutes", { minutes: 5 }], ["longer", { minutes: 12 }], ["shorter please", { minutes: 5 }], ["harder", { minutes: 12, most: true }], ["now my legs", { parts: ["legs"] }], ["what about arms", { parts: ["arms"] }], ["again", {}], ["another one", {}]]) assert.deepEqual(parseWorkoutFollow(said, last), { ...last, ...next }, said);
  assert.deepEqual(parseWorkoutFollow("harder", { kind: "chair", minutes: 5, parts: [] }), { kind: "gentle", minutes: 5 }); assert.deepEqual(parseWorkoutFollow("what about abs", { kind: "stretch", minutes: 5, parts: ["back"] }), { kind: "gentle", minutes: 5, parts: ["core"] }, "no stretch for them, so moves");
  for (const said of ["thanks", "no", "i did 5 minutes", "what's the weather", "my legs hurt", "remind me tomorrow", ""]) assert.equal(parseWorkoutFollow(said, last), null, said); assert.equal(parseWorkoutFollow("again", null), null);
});
test("WORKOUT-PARTS-1: orders said aloud, with both hands on the floor", () => {
  for (const [said, order] of [["Pause.", "pause"], ["Hold on!", "pause"], ["I need a break", "pause"], ["go on", "go"], ["I'm ready", "go"], ["Skip this one, please.", "next"], ["next exercise", "next"], ["I can't do this one", "next"], ["go back", "back"], ["Athena, stop", "stop"], ["end the workout", "stop"], ["I'm done", "stop"], ["how much longer?", "left"], ["how do I do this", "how"], ["Weiter", "on"], ["Pausa", "pause"], ["siguiente", "next"], ["zurück", "back"]]) assert.equal(hearWorkout(said), order, said);
  for (const said of ["play some music", "what's the weather", "stop the music", "pause the timer", "next week I travel", ""]) assert.equal(hearWorkout(said), null, said);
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
    for (const text of [...Object.values(MOVES).flatMap(move => [move.name, move.how]), ...PARTS.map(part => part.say ?? part.name), "Everything", "Which part of the body", "You can say “pause”, “skip”, “back” or “stop”.", "Less than a minute left.", "About one minute left.", "About 4 minutes left.", ...KINDS.flatMap(kind => [workoutAnswer({ kind: kind.id, minutes: 7, parts: ["legs", "core", "arms", "back", "cardio"], yoga: true, most: true }), kind.name, kind.about, workoutAnswer({ kind: kind.id, minutes: 7 })]), workoutAnswer({ look: true }), "Coming up", "Get ready.", "Other side.", "Time left: 6:40", "You moved for 7 minutes.", "Written down in Keep track."]) assert.ok(say(text), `${code}: ${text}`);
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

test("MOVE-3D-1: every move has a small picture of itself, inside its button and drawn without a screen reader hearing of it", () => {
  const spots = [], pen = new Proxy({}, { get: (own, key) => key in own ? own[key] : (...at) => { if (key === "lineTo" || key === "moveTo") spots.push(at); }, set: (own, key, value) => { own[key] = value; return true; } });
  const document = { createElement: () => ({ setAttribute(name, value) { this[name] = value; }, getContext: () => pen }) };
  for (const move of Object.values(MOVES)) { spots.length = 0; const picture = movePicture(document, move, 50); assert.equal(picture["aria-hidden"], "true"); assert.equal(picture.width, picture.height); assert.ok(spots.length > 10, move.id); for (const [x, y] of spots) assert.ok(x > -6 && x < 56 && y > -6 && y < 56, `${move.id} at ${x}, ${y}`); }
});

test("PICTURES-AFTER-1: the page opens first and its small pictures are drawn after it, each of them once", async () => {
  const frames = [], window = { requestAnimationFrame: act => frames.push(act), setTimeout: (act, ms = 0) => setTimeout(act, ms) };
  let strokes = 0; const pen = new Proxy({}, { get: (own, key) => key in own ? own[key] : () => { if (key === "setTransform") strokes++; }, set: (own, key, value) => { own[key] = value; return true; } });
  const document = { createElement: () => ({ setAttribute() {}, getContext: () => pen }) }, soon = drawSoon(window), some = Object.values(MOVES).slice(0, 5);
  const settled = async count => { frames.splice(0).forEach(act => act()); for (let turn = 0; turn < 200 && strokes < count; turn++) await new Promise(done => setTimeout(done, 5)); await new Promise(done => setTimeout(done, 20)); };
  for (const move of some) assert.ok(movePicture(document, move, 50, soon).width, "the picture has its place at once");
  assert.equal(strokes, 0, "nothing is drawn before the page is there"); assert.equal(frames.length, 1); await settled(5); assert.equal(strokes, 5);
  movePicture(document, some[0], 50, soon); assert.equal(frames.length, 1, "later ones are drawn too"); await settled(6); assert.equal(strokes, 6);
});

test("a workout that was under way is read like a stranger's file", async () => {
  const { KEEPS, keptRun } = await import("../ui/workout-plan.mjs"), now = 1e12, was = { when: now - 60_000, kind: "strong", minutes: 7, parts: ["legs"], at: 50, done: 42, aloud: true };
  assert.deepEqual(keptRun(was, now), { kind: "strong", minutes: 7, parts: ["legs"], at: 50, done: 42, aloud: true });
  for (const wrong of [null, {}, { ...was, when: now - KEEPS }, { ...was, kind: "swim" }, { ...was, minutes: 4000 }, { ...was, minutes: "7" }, { ...was, parts: ["tail"] }, { ...was, parts: null }, { ...was, at: -1 }, { ...was, at: 1e6 }, { ...was, done: "x" }]) assert.equal(keptRun(wrong, now), null, JSON.stringify(wrong));
});
