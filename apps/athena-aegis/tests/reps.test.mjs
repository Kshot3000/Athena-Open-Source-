// REP-COUNT-1: every move is counted once for each time it is done, nothing
// else is, and only a real wish opens the page.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { bodyOf, facesMe, scaleOf } from "../ui/reps-body.mjs";
import { MOVES, createCounter, moveById, readBody } from "../ui/reps-count.mjs";
import { MOST, parseRepsRequest, repsAnswer } from "../ui/reps-source.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { createTrack, line } from "../ui/track.mjs";
import { routeOf } from "./everyday/route.mjs";
import { doing, roundFor, standing } from "./reps-people.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), COUNTED = MOVES.filter(move => !move.hold);
/** Lets the counter watch somebody, a dozen pictures a second as a slow phone manages. */
function watch(counter, see, seconds, from = 0, rate = 12) {
  const events = []; let last; for (let at = 0; at < seconds * rate; at++) { const got = see(at / rate); last = counter.update(got && readBody(got.points, got.shape), from + at * 1000 / rate); if (last.event) events.push(last.event); }
  return { ...last, events };
}
test("each move counts once for each time, at the pace of a slow phone and of a fast PC, with a shaking hand", () => {
  for (const { id } of COUNTED) for (const [rate, shake] of [[12, 0], [30, 0], [15, .012]]) {
    const counter = createCounter(id), round = roundFor(id), got = watch(counter, at => doing(id, at, { shake }), round * 8 + .4, 0, rate);
    assert.ok(Math.abs(got.count - 8) <= 1, `${id} at ${rate}: ${got.count}`); assert.equal(got.state, "going"); assert.equal(got.events.filter(event => event === "rep").length, got.count);
  }
});
test("standing about, walking up and other moves are not counted", () => {
  for (const { id } of COUNTED) assert.equal(watch(createCounter(id), standing, 6).count, 0, id);
  assert.equal(watch(createCounter("pushup"), at => doing("squat", at), 12).count, 0); assert.equal(watch(createCounter("squat"), at => doing("pushup", at), 12).count, 0);
  assert.equal(watch(createCounter("squat"), at => doing("jacks", at), 8).count, 0); assert.equal(watch(createCounter("jacks"), at => doing("pushup", at), 8).count, 0);
});
test("a squat that turns back too early is told, not counted", () => {
  const half = at => { const deep = roundFor("squat") * .23, t = at % 2 < 1 ? at % 1 : 1 - at % 1; return doing("squat", t * deep); }, got = watch(createCounter("squat"), half, 8);
  assert.equal(got.count, 0); assert.ok(got.events.includes("short"), JSON.stringify(got.events));
});
test("somebody who leaves the picture or is seen badly keeps the count, and half a move does not count", () => {
  const counter = createCounter("squat"), round = roundFor("squat"); assert.equal(watch(counter, at => doing("squat", at), round * 3 + .3).count, 3);
  assert.equal(watch(counter, () => null, 2, 20_000).state, "away"); assert.equal(counter.count, 3);
  assert.equal(watch(counter, () => doing("squat", .1, { sure: .2 }), 2, 30_000).state, "partly"); assert.equal(watch(counter, () => doing("pushup", .1), 2, 40_000).state, "place"); assert.equal(counter.count, 3);
  // A single lost picture in the middle of a squat changes nothing.
  const other = createCounter("squat"); let nr = 0; assert.equal(watch(other, at => ++nr % 9 === 0 ? null : doing("squat", at), round * 4 + .3).count, 4);
  // Knees below the edge of the picture are a guess of the tracker, however sure it says it is.
  const low = doing("squat", 0); for (const at of [25, 26, 27, 28]) low.points[at].y = 1.2; assert.equal(watch(createCounter("squat"), () => low, 2).state, "partly");
});
test("a plank counts seconds, only while it is held, and a short sag does not end it", () => {
  const counter = createCounter("plank"), held = at => doing("plank", at), got = watch(counter, held, 10); assert.ok(got.count >= 8 && got.count <= 10, String(got.count));
  watch(counter, standing, 5, 10_000); const kept = counter.count; assert.ok(kept <= 11, String(kept)); assert.equal(watch(counter, standing, 5, 15_000).count, kept); assert.equal(watch(counter, held, 5, 20_000).count > kept + 2, true);
});
test("the body of light stands where the person stands", () => {
  const { points, shape } = doing("squat", 0), spots = points.map(({ x, y, z }) => ({ x: x * 800, y: y * 600, z })), scale = scaleOf(spots, shape); assert.ok(Math.abs(scale - 600 / 2.6) < 1, String(scale));
  const { joints, turned } = bodyOf(spots, scale, false); assert.equal(turned, false); assert.ok(joints.neck[1] > joints.hip[1] && joints.limbs.a.foot[1] < joints.limbs.a.knee[1] && joints.limbs.a.foot[1] > .5, "upright, far above the figure's own floor");
  assert.equal(bodyOf(spots.map(p => ({ ...p, x: 800 - p.x })), scale, false).turned, true, "and turned round in the mirror");
  assert.equal(facesMe(shape, false), false); assert.equal(facesMe(doing("jacks", 0).shape, false), true);
});
test("asked for in plain words, and left alone when it is a question", () => {
  for (const [ask, move, goal = 0] of [["count my push-ups", "pushup"], ["Hey Athena, can you count my squats?", "squat"], ["count 20 squats for me", "squat", 20], ["do twenty squats with me", "squat", 20], ["let's do 15 push ups", "pushup", 15], ["time my plank", "plank"], ["count how many sit-ups I can do", "situp"], ["see how many pushups i can do", "pushup"],
    ["count how many times I stand up from a chair", "chair"], ["watch me do lunges", "lunge"], ["count me doing jumping jacks", "jacks"], ["count my reps", null], ["open the rep counter", null], ["/reps", null], ["count 9999 squats", null, -1], ["zähl meine Kniebeugen", "squat"], ["cuenta mis flexiones", "pushup"], ["compte mes pompes", "pushup"], ["conta le mie flessioni", "pushup"], ["conta as minhas flexões", "pushup"]]) {
    const got = parseRepsRequest(ask); if (goal < 0) { assert.equal(got, null, ask); continue; } assert.deepEqual(got, { move, goal }, ask); assert.match(repsAnswer(got), /Turn on camera/);
  }
  assert.equal(parseRepsRequest("count 900 squats").goal, MOST);
  for (const ask of ["how many push-ups should I do a day", "I did 20 push-ups", "log 20 push-ups", "what is a plank", "count to twenty", "count my calories", "count the days until Friday", "keep track of my exercises", "time my run", "set a timer for my plank", "how do I do a proper squat", "are sit-ups bad for my back", ""]) assert.equal(parseRepsRequest(ask), null, ask);
  for (const [ask, way] of [["count my push-ups", "reps"], ["do 20 squats with me", "reps"], ["open the rep counter", "reps"], ["give me a 7 minute workout", "workout"], ["how many push-ups should i do a day", "chat"]]) assert.equal(routeOf(ask) ?? "chat", way, ask);
});
test("every text is there in all five other languages", async () => {
  const { makeTranslator } = await import("../ui/language.mjs");
  for (const code of ["de", "es", "fr", "it", "pt"]) {
    const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default);
    for (const text of [...MOVES.flatMap(move => [move.name, move.place, move.short, `An athlete of marble shows the move: ${move.name}`]), ...["squat", "plank", null].flatMap(move => [0, 20].map(goal => repsAnswer({ move, goal }))), "I cannot see you yet", "I cannot see you yet.", "I see you. Begin when you like.", "Counting", "Count to", "No goal", "Your goal: 20", "Your goal: 30 seconds", "Hold for this many seconds", "Well done.", "seconds of plank", "You reached your goal.",
      "Once more", "Another exercise", "Rep counter", "Rep counter · on this device", "Counting does not work on this device.", "Counting stopped working, so the camera is off.", "I saw nobody for two minutes, so the camera is off.", "The camera stopped because the app was hidden.", "The camera was disconnected."].filter(Boolean)) assert.ok(say(text), `${code}: ${text}`);
  }
});
test("the model is the pinned one, nothing leaves the device, nothing is kept by itself, and a child has no camera here", () => {
  const folder = new URL("../ui/vendor/pose/", import.meta.url), { files } = JSON.parse(readFileSync(new URL("manifest.json", folder), "utf8"));
  assert.deepEqual(readdirSync(folder).sort(), [...Object.keys(files), "manifest.json"].sort()); for (const [name, sum] of Object.entries(files)) assert.equal(createHash("sha256").update(readFileSync(new URL(name, folder))).digest("hex"), sum, name);
  assert.match(read("../ui/pose-worker.mjs"), /has no network access/);
  for (const file of ["count", "source", "view", "body"]) assert.doesNotMatch(read(`../ui/reps-${file}.mjs`), /https?:|localStorage|deviceStorage|fetch\(|innerHTML|toDataURL|toBlob|MediaRecorder/);
  assert.ok(!CHILD_SCREENS.includes("nav-reps")); assert.match(read("../ui/app.js"), /parsePdfRequest,parseRepsRequest,said=>parseScanRequest/); assert.match(read("../ui/app.js"), /!childHere[^\n]*parseRepsRequest\(said\)/);
  // What "Write it down" keeps is an exercise entry like any other, so older versions read it.
  const track = createTrack(), kept = track.add([{ kind: "exercise", value: 1, unit: "min", text: "20 push-ups", at: Date.now() }]); assert.equal(line(kept[0]), "1 minute, 20 push-ups");
  assert.equal(moveById("nothing").id, "squat");
});
