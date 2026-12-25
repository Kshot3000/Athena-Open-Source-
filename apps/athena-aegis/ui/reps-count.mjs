/**
 * REP-COUNT-1: counts what a body does, from the 33 points the camera worker
 * finds. Pure sums: no camera, no page. Every move is one number that falls and
 * rises again (how far a knee is bent, how high the shoulders are, how far the
 * body leans), so a repetition is one way down and one way up. The limits were set
 * on films of people exercising; see docs/REP_COUNTER.md.
 */
const P = Object.freeze({ shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 });
const LEG = [P.hip, P.knee, P.ankle], TRUNK = [P.shoulder, P.hip], ARM = [P.shoulder, P.elbow, P.wrist];
/** What is drawn of a body, by point. */
export const LIMBS = Object.freeze([[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]]);

const clamp = n => Math.max(0, Math.min(1, n)), DEGREES = 180 / Math.PI;
function angle(shape, a, b, c) {
  const u = [shape[a].x - shape[b].x, shape[a].y - shape[b].y, shape[a].z - shape[b].z], v = [shape[c].x - shape[b].x, shape[c].y - shape[b].y, shape[c].z - shape[b].z];
  return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) || 1)))) * DEGREES;
}
/** How surely a point is seen; one outside the picture is only a guess. */
const seen = p => p.x < -.02 || p.x > 1.02 || p.y < -.02 || p.y > 1.02 ? 0 : p.visibility ?? 1;
/**
 * The angles of a body, in degrees. Both sides count by how well they are seen,
 * so the arm behind the body does not disturb the one in front.
 * @param points places in the picture, 0 to 1  @param shape the same points in metres
 */
export function readBody(points, shape) {
  const sure = (list, side) => Math.min(...list.map(at => seen(points[at + side])));
  const both = list => { const a = sure(list, 0) ** 2, b = sure(list, 1) ** 2, left = angle(shape, ...list), right = angle(shape, ...list.map(at => at + 1)); return { value: (left * a + right * b) / (a + b || 1), left, right, sure: Math.sqrt(Math.max(a, b)) }; };
  const middle = at => ["x", "y"].map(way => (shape[at][way] + shape[at + 1][way]) / 2), neck = middle(P.shoulder), seat = middle(P.hip);
  // How high the shoulders are over the hands, 100 for the length of an arm. It
  // tells a push-up from any side, where the bend of an elbow is often hidden.
  const long = side => [ARM.slice(0, 2), ARM.slice(1)].reduce((sum, [a, b]) => sum + Math.hypot(...["x", "y", "z"].map(way => shape[a + side][way] - shape[b + side][way])), 0) || 1;
  const rise = [0, 1].map(side => 100 * (shape[P.wrist + side].y - shape[P.shoulder + side].y) / long(side)), weigh = [0, 1].map(side => sure(ARM, side) ** 2);
  return { knee: both(LEG), hip: both([P.shoulder, P.hip, P.knee]), elbow: both(ARM), arm: both([P.elbow, P.shoulder, P.hip]), rise: { value: (rise[0] * weigh[0] + rise[1] * weigh[1]) / (weigh[0] + weigh[1] || 1) },
    // How far the back is from upright: 0 stands, 90 lies.
    lean: Math.atan2(Math.abs(neck[0] - seat[0]), seat[1] - neck[1]) * DEGREES, sure: Math.max(sure(TRUNK, 0), sure(TRUNK, 1)) };
}

const SURE = .5, UPRIGHT = 62, LYING = 48;
/**
 * `value` falls to `low` and rises to `high`. `near` is where a try that turned
 * back too early began to count as one. `fits` says whether the body is in the
 * place the move is done in, so that walking up to the camera is no squat.
 * `stay` is how long somebody is down at least, in milliseconds.
 */
export const MOVES = Object.freeze([
  { id: "squat", name: "Squats", figure: "squat", low: 112, high: 146, near: 132, short: "Go a little lower.", place: "Stand so that I can see you from head to toe.",
    needs: body => Math.min(body.knee.sure, body.sure), value: body => (body.knee.value + body.hip.value) / 2, fits: body => body.lean < UPRIGHT },
  { id: "chair", name: "Up from a chair", figure: "situp", low: 126, high: 148, near: 0, short: "", place: "Put the chair sideways to me, so that I see all of you.",
    needs: body => Math.min(body.knee.sure, body.sure), value: body => (body.knee.value + body.hip.value) / 2, fits: body => body.lean < UPRIGHT },
  { id: "lunge", name: "Lunges", figure: "lunge", low: 112, high: 138, near: 126, short: "Go a little lower.", place: "Stand sideways to me, from head to toe in the picture.",
    needs: body => Math.min(body.knee.sure, body.sure), value: body => Math.min(body.knee.left, body.knee.right), fits: body => body.lean < UPRIGHT },
  { id: "pushup", name: "Push-ups", figure: "pushup", low: 62, high: 84, near: 74, short: "Go a little lower.", place: "Put me on the floor to your side, so that I see all of you.",
    needs: body => Math.min(body.elbow.sure, body.sure), value: body => body.rise.value, fits: body => body.lean > LYING },
  { id: "situp", name: "Sit-ups", figure: null, low: 70, high: 102, near: 0, stay: 300, short: "", place: "Lie sideways to me with your knees bent, so that I see all of you.",
    needs: body => Math.min(body.hip.sure, body.sure), value: body => 180 - body.hip.value, fits: body => body.lean > 55 || body.knee.value < 145 },
  { id: "jacks", name: "Jumping jacks", figure: "jacks", low: 70, high: 125, near: 0, short: "", place: "Face me, with room over your head and at your sides.",
    needs: body => Math.min(body.arm.sure, body.sure), value: body => 180 - (body.arm.left + body.arm.right) / 2, fits: body => body.lean < 40 },
  { id: "plank", name: "Plank", figure: "plank", hold: true, place: "Put me on the floor to your side, so that I see all of you.",
    needs: body => Math.min(body.knee.sure, body.sure), fits: body => body.lean > 58 && body.lean < 122 && body.hip.value > 146 && body.knee.value > 138 },
].map(Object.freeze));
export const moveById = id => MOVES.find(move => move.id === id) ?? MOVES[0];

/** Nobody does one faster than this. */
export const QUICKEST = 380;
const LOST = 700, STEADY = 500, SLIP = 900;
/**
 * Follows one exercise. `update` takes the angles of a frame (null when nobody
 * is there) and says what is new.
 * @returns {{ count: number, part: number, state: "away"|"partly"|"place"|"ready"|"going", event: ""|"rep"|"short" }}
 *   `part` is how far down somebody is, 0 to 1; `count` is seconds for a hold.
 */
export function createCounter(id) {
  const move = moveById(id); let last = [], down = false, lowest = Infinity, top = false, turned = -Infinity, count = 0, met = -Infinity, state = "away", part = 0, held = 0, since = null, before = null;
  const middle = value => { last.push(value); if (last.length > 3) last.shift(); return [...last].sort((a, b) => a - b)[last.length >> 1]; };
  const tell = (event = "") => ({ count: move.hold ? Math.floor(held / 1000) : count, part, state, event });
  function lost(now, why) {
    // One bad frame changes nothing.
    if (now - met < LOST) return tell(); last = []; top = down = false; lowest = Infinity; part = 0; state = why; return tell();
  }
  function hold(body, now) {
    const good = move.fits(body), step = before === null ? 0 : Math.min(400, now - before); before = now;
    if (good) { since ??= now; met = now; if (now - since >= STEADY) { held += step; state = "going"; part = 1; } else state = "ready"; }
    // Hips that sag for a moment do not end it.
    else if (now - met > SLIP) { since = null; state = "place"; part = 0; }
    return tell();
  }
  function update(body, now) {
    if (!body) return lost(now, "away");
    if (move.needs(body) < SURE) return lost(now, "partly");
    if (move.hold) return hold(body, now);
    if (!move.fits(body)) return lost(now, "place");
    met = now; const value = middle(move.value(body)); part = clamp((move.high - value) / (move.high - move.low)); state = count || down ? "going" : "ready";
    if (value <= move.low) { if (!down) { down = true; turned = now; } lowest = Infinity; return tell(); }
    if (value >= move.high) {
      const rep = down && now - turned >= (move.stay ?? QUICKEST / 3) && now - (before ?? -Infinity) >= QUICKEST, short = !down && top && lowest < move.near; down = false; top = true; lowest = Infinity;
      if (rep) { before = now; count++; state = "going"; return tell("rep"); }
      return tell(short ? "short" : "");
    }
    if (!down) lowest = Math.min(lowest, value); return tell();
  }
  return Object.freeze({ move, update, get count() { return tell().count; } });
}
