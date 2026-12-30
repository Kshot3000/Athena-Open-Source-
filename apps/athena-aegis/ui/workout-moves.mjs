/**
 * WORKOUT-1: every exercise, as data. A pose says where the hip, hands and feet
 * are; workout-figure.mjs works out knees and elbows, so a leg never gets longer.
 *
 * Lengths are metres of a person 1.75 tall, the floor is y = 0. A side view
 * looks to the right. `lean` turns the back from upright, in degrees (90 lies
 * forward, -90 on the back). A hand is [angle, reach] from its shoulder (0 down,
 * 90 forward or outward, 180 up; 1 is a straight arm) or { to: [x, y] } in the
 * room (`out`: from the front, with the elbow away from the body). `a` limbs are the near or right ones, `b` the others; b is a when left out.
 */
const STAND = { hip: [0, .905], lean: 0, fa: [.03, .05], fb: [-.03, .05], ha: [8, .97], hb: [8, .97] };
const FRONT = { hip: [0, .905], lean: 0, fa: [.11, .05], fb: [.11, .05], ha: [12, .97], hb: [12, .97] };
const FOURS = { hip: [-.28, .5], lean: 84, ha: { to: [.25, .04] }, hb: { to: [.25, .04] }, fa: [-.71, .08], fb: [-.71, .08] };
const BACK = { hip: [-.03, .11], lean: -90, ha: { to: [.03, .05] }, hb: { to: [.03, .05] }, fa: [.42, .05], fb: [.42, .05] };
const SEAT = { hip: [-.1, .53], lean: 0, fa: [.34, .06], fb: [.34, .06], ha: [38, .9], hb: [38, .9] };
const SEAT_FRONT = { hip: [0, .53], lean: 0, fa: [.13, .06], fb: [.13, .06], ha: [18, .9], hb: [18, .9] };
/** A straight body from the toes (or the knees) to the shoulders. */
function plank(back, neck, at, knees = false) {
  const long = knees ? .95 : 1.38, tall = neck - at, wide = Math.sqrt(long * long - tall * tall), leg = long - .52, hip = [back + wide * leg / long, at + tall * leg / long];
  return { hip, lean: Math.atan2(wide, tall) * 180 / Math.PI, foot: knees ? [back - .38, .2] : [back, at] };
}
function pressUp(neck, knees) { const { hip, lean, foot } = plank(knees ? -.36 : -.8, neck, knees ? .07 : .13, knees); return { hip, lean, fa: foot, fb: foot, ha: { to: [.5, .05] }, hb: { to: [.5, .05] } }; }
const LYING = { ...BACK, ha: [150, .45], hb: [150, .45] };
const HOLD = pressUp(.36, false), HIGH = pressUp(.6, false);

/**
 * poses: [pose, seconds to get there, seconds to stay]. `alt`: then the same
 * with the other side. `sides`: one side for the first half of the time, the
 * other after it. `hands`: only the arms take turns. `kneel`: the feet lie flat behind the knees. `uses`: what works, drawn in gold.
 */
const move = (id, name, how, uses, poses, more = {}) => Object.freeze({ id, name, how, uses: uses.split(" "), poses, ...more });
export const MOVES = Object.freeze(Object.fromEntries([
  move("march", "March in place", "Lift your knees and swing your arms.", "legs", [[{ ...STAND, fa: [.36, .5], ha: [-28, .85], hb: [62, .72] }, .42], [STAND, .34]], { alt: true }),
  move("jacks", "Jumping jacks", "Jump your feet apart as your arms go up. Land softly.", "legs shoulders", [[{ ...FRONT, hip: [0, .845], fa: [.42, .05], fb: [.42, .05], ha: [165, 1], hb: [165, 1] }, .42], [FRONT, .42]], { front: true }),
  move("steps", "Step jacks", "Step out to one side as your arms go up, then to the other.", "legs shoulders", [[{ ...FRONT, hip: [.1, .87], fa: [.46, .05], ha: [160, 1], hb: [160, 1] }, .62], [FRONT, .55]], { front: true, alt: true }),
  move("squat", "Squats", "Feet as wide as your hips. Sit back as if onto a chair, heels on the floor.", "legs hips", [[{ ...STAND, hip: [-.27, .5], lean: 36, ha: [128, .95], hb: [128, .95] }, 1.1, .2], [STAND, .9, .15]]),
  move("lunge", "Lunges", "One big step back, both knees bent, then change legs.", "legs hips", [[{ hip: [0, .5], lean: 4, fa: [.4, .05], fb: [-.5, .13], ha: [30, .6], hb: [30, .6] }, 1, .2], [STAND, .85, .1]], { alt: true }),
  move("pushup", "Push-ups", "Hands under your shoulders, body in one line. On your knees is fine too.", "arms chest", [[pressUp(.25, false), .95, .1], [HIGH, .8, .15]]),
  move("kneepush", "Push-ups on your knees", "Hands under your shoulders, a straight line from knees to head.", "arms chest", [[pressUp(.26, true), 1, .1], [pressUp(.59, true), .85, .15]]),
  move("plank", "Plank", "On your forearms, body in one line. Keep breathing.", "core", [[{ ...HOLD, ha: { to: [.76, .05] }, hb: { to: [.76, .05] } }, 1.6], [{ ...HOLD, hip: [HOLD.hip[0], HOLD.hip[1] + .02], ha: { to: [.76, .05] }, hb: { to: [.76, .05] } }, 1.6]]),
  move("climber", "Mountain climbers", "From a push-up, bring one knee toward your chest, then the other.", "core legs", [[{ ...HIGH, fa: [.12, .16] }, .34, .06], [HIGH, .3]], { alt: true }),
  move("bridge", "Hip bridge", "On your back with your feet flat. Lift your hips, then lower them slowly.", "hips core", [[{ ...BACK, hip: [-.1, .36], lean: -120, nod: 48 }, .95, .5], [BACK, .95, .15]]),
  move("deadbug", "Dead bug", "On your back. Lower one arm and the opposite leg, back pressed to the floor.", "core", [[{ ...BACK, fa: [.36, .55], fb: [.8, .2], ha: [262, 1], hb: [180, 1] }, 1.1, .25], [{ ...BACK, fa: [.36, .55], fb: [.36, .55], ha: [180, 1], hb: [180, 1] }, 1, .1]], { alt: true }),
  move("knees", "High knees", "Run in place and lift your knees high.", "legs", [[{ ...STAND, hip: [0, .91], fa: [.34, .56], fb: [-.03, .06], ha: [-30, .75], hb: [80, .65] }, .24], [STAND, .16]], { alt: true }),
  move("birddog", "Bird dog", "On hands and knees. Stretch out one arm and the opposite leg.", "core hips", [[{ ...FOURS, fa: [-1.13, .56], hb: [97, 1] }, 1.1, .5], [FOURS, 1, .15]], { alt: true, kneel: true }),
  move("crunch", "Standing crunch", "Hands at your head. Bring a knee up to the elbow on the other side.", "core", [[{ ...STAND, lean: 16, fa: [.33, .56], ha: [128, .45], hb: [96, .5] }, .7, .1], [{ ...STAND, ha: [140, .45], hb: [140, .45] }, .65]], { alt: true }),
  move("calves", "Calf raises", "Up onto your toes, then slowly down. Hold on to something if you like.", "calves", [[{ ...STAND, hip: [.03, .985], fa: [.04, .13], fb: [-.02, .13], tip: true }, .8, .3], [STAND, .95, .1]]),
  move("punches", "Punches in the air", "Knees soft. Punch forward with one arm, then the other.", "arms shoulders", [[{ hip: [0, .84], lean: 6, fa: [.2, .05], fb: [-.2, .05], ha: [92, 1], hb: [70, .45] }, .28, .05], [{ hip: [-.02, .84], lean: 2, fa: [.2, .05], fb: [-.2, .05], ha: [70, .45], hb: [70, .45] }, .26]], { alt: true, hands: true }),
  move("sidebend", "Side stretch", "One arm over your head, lean to the side. Keep both feet down.", "side", [[{ ...FRONT, fa: [.2, .05], fb: [.2, .05], hip: [.05, .89], lean: -24, ha: [196, 1], hb: [22, .8] }, 1.8, 2.4], [{ ...FRONT, fa: [.2, .05], fb: [.2, .05], ha: [172, 1], hb: [22, .8] }, 1.4, .3]], { front: true, sides: true, holds: true }),
  move("fold", "Forward fold", "Soft knees. Let your head and arms hang down.", "back hamstrings", [[{ ...STAND, hip: [-.12, .89], lean: 128, nod: 26, ha: [2, .93], hb: [8, .93] }, 2.6, 5], [{ ...STAND, hip: [-.1, .89], lean: 114, nod: 22, ha: [0, .93], hb: [6, .93] }, 2.2, .4]], { holds: true }),
  move("quad", "Front of the leg", "Hold one foot behind you, knees together. Lean on a wall if you like.", "thighs", [[{ ...STAND, fa: [-.24, .8], ha: { to: [-.22, .84] }, hb: [88, 1] }, 1.8, 6], [{ ...STAND, fa: [-.24, .77], ha: { to: [-.22, .81] }, hb: [84, 1] }, 1.6, .4]], { sides: true, holds: true }),
  move("hipflexor", "Hip stretch", "One knee on the floor, the other foot in front. Push your hips gently forward.", "hips thighs", [[{ hip: [.12, .46], lean: -6, fa: [.44, .05], fb: [-.52, .09], ha: [48, .8], hb: [48, .8] }, 2, 5], [{ hip: [.02, .48], lean: 0, fa: [.44, .05], fb: [-.52, .09], ha: [48, .8], hb: [48, .8] }, 1.6, .4]], { sides: true, holds: true, kneel: true }),
  move("catcow", "Cat and cow", "On hands and knees. Round your back, then let it sink as you look up.", "back", [[{ ...FOURS, arch: .15, nod: 62 }, 1.9, .6], [{ ...FOURS, arch: -.1, nod: -38 }, 1.9, .6]], { holds: true, kneel: true }),
  move("child", "Child's pose", "Sit back on your heels and stretch your arms along the floor.", "back", [[{ hip: [-.44, .24], lean: 101, arch: .05, nod: 12, ha: { to: [.62, .05] }, hb: { to: [.6, .05] }, fa: [-.46, .08], fb: [-.46, .08] }, 2.4, 6], [{ hip: [-.42, .27], lean: 99, arch: .04, nod: 10, ha: { to: [.6, .05] }, hb: { to: [.58, .05] }, fa: [-.46, .08], fb: [-.46, .08] }, 2, .4]], { holds: true, kneel: true }),
  move("circles", "Arm circles", "Big slow circles with both arms.", "shoulders", [[{ ...STAND, ha: [360, 1], hb: [360, 1] }, 2.8]], { from: { ...STAND, ha: [0, 1], hb: [0, 1] }, even: true, holds: true }),
  move("seatmarch", "March in the chair", "Sit tall. Lift one knee, then the other.", "legs", [[{ ...SEAT, fa: [.32, .26], ha: [10, .8], hb: [68, .8] }, .5], [SEAT, .42]], { alt: true, chair: true }),
  move("reach", "Reach up", "Both arms up high as you breathe in, down as you breathe out.", "shoulders", [[{ ...SEAT, ha: [174, 1], hb: [174, 1] }, 1.5, .4], [SEAT, 1.5, .2]], { chair: true }),
  move("kicks", "Leg lifts", "Sit tall. Stretch one leg out, hold it, then the other.", "thighs", [[{ ...SEAT, fa: [.74, .5] }, .9, .7], [SEAT, .8, .1]], { alt: true, chair: true }),
  move("seatpunch", "Seated punches", "Sit tall and punch forward, one arm after the other.", "arms shoulders", [[{ ...SEAT, lean: 4, ha: [92, 1], hb: [70, .45] }, .32, .05], [{ ...SEAT, ha: [70, .45], hb: [70, .45] }, .3]], { alt: true, chair: true, hands: true }),
  move("situp", "Stand up, sit down", "Feet flat, lean forward and stand up. Sit down again slowly.", "legs hips", [[{ ...SEAT, hip: [-.02, .56], lean: 40, fa: [.22, .05], fb: [.2, .05], ha: [84, .85], hb: [84, .85] }, .8], [{ ...SEAT, hip: [.2, .88], lean: 2, fa: [.22, .05], fb: [.2, .05], ha: [20, .95], hb: [20, .95] }, .8, .4], [{ ...SEAT, hip: [-.02, .56], lean: 38, fa: [.22, .05], fb: [.2, .05], ha: [84, .85], hb: [84, .85] }, .9], [{ ...SEAT, fa: [.22, .05], fb: [.2, .05] }, .6, .3]], { chair: true }),
  move("heels", "Heel lifts", "Sit tall. Lift both heels high, then put them down.", "calves", [[{ ...SEAT, hip: [-.1, .53], fa: [.33, .15], fb: [.33, .15], tip: true }, .7, .3], [SEAT, .7, .1]], { chair: true }),
  move("chest", "Open your chest", "Bring your arms back, squeeze your shoulder blades and look up a little.", "chest", [[{ ...SEAT, lean: -6, nod: -16, ha: [-52, .95], hb: [-52, .95] }, 1.7, 2], [{ ...SEAT, lean: 5, nod: 8, ha: [84, .95], hb: [84, .95] }, 1.7, .4]], { chair: true, holds: true }),
  move("seatside", "Side stretch in the chair", "Stay on the chair with both hips. One arm over your head, lean to the side.", "side", [[{ ...SEAT_FRONT, lean: -24, ha: [196, 1], hb: [20, .75] }, 1.8, 2.4], [{ ...SEAT_FRONT, ha: [172, 1], hb: [20, .75] }, 1.4, .3]], { front: true, chair: true, sides: true, holds: true }),
  move("neck", "Neck stretch", "Shoulders down. Tilt your head slowly to one side, then to the other.", "neck", [[{ ...SEAT_FRONT, nod: 27 }, 1.7, 2], [SEAT_FRONT, 1.4, .2]], { front: true, chair: true, alt: true, holds: true }),
  move("seatfold", "Fold forward in the chair", "Let your chest sink to your knees and your arms hang down.", "back", [[{ ...SEAT, lean: 76, nod: 34, arch: .04, ha: [4, .93], hb: [10, .93] }, 2.4, 4.5], [{ ...SEAT, lean: 64, nod: 28, arch: .03, ha: [6, .93], hb: [12, .93] }, 2, .4]], { chair: true, holds: true }),
  // WORKOUT-PARTS-1: enough for a workout of one part of the body.
  move("taps", "Shoulder taps", "Hold a push-up and touch one shoulder with the other hand. Keep your hips still.", "core shoulders", [[{ ...HIGH, ha: { to: [.42, .52] } }, .55, .15], [HIGH, .5, .15]], { alt: true }),
  move("crunches", "Crunches", "On your back, hands at your head. Lift your head and shoulders, then lower them slowly.", "core", [[{ ...LYING, lean: -62, arch: -.05, nod: 22 }, 1, .3], [LYING, 1.1, .15]]),
  move("legraise", "Lying leg raises", "On your back, knees a little bent. Raise both legs, then lower them slowly.", "core", [[{ ...BACK, fa: [.36, .82], fb: [.36, .82] }, 1.2, .2], [{ ...BACK, fa: [.76, .2], fb: [.76, .2] }, 1.5, .1]]),
  move("backlift", "Back lifts", "On your belly, arms in front. Lift arms, chest and legs a little, then lower them.", "back hips", [[{ hip: [0, .11], lean: 79, nod: -8, ha: [106, .97], hb: [106, .97], fa: [-.83, .24], fb: [-.83, .24] }, 1, .8], [{ hip: [0, .11], lean: 89, nod: 0, ha: [93, .97], hb: [93, .97], fa: [-.85, .08], fb: [-.85, .08] }, 1, .2]]),
  move("kickback", "Leg kicks to the back", "On hands and knees. Push one heel up toward the ceiling, then the other.", "hips hamstrings", [[{ ...FOURS, fa: [-.86, .87] }, .9, .3], [FOURS, .9, .1]], { alt: true, kneel: true }),
  move("sideleg", "Side leg lifts", "Stand tall and lift one leg out to the side, then the other. Hold on to something if you like.", "hips", [[{ ...FRONT, hip: [-.04, .9], lean: -5, fa: [.61, .27], ha: [32, .97], hb: [32, .97] }, .8, .3], [FRONT, .8, .1]], { front: true, alt: true }),
  move("leanback", "Lean back", "Sit at the front of the chair, back straight. Lean back a little, then come up again.", "core", [[{ ...SEAT, hip: [.04, .53], lean: -20, ha: [70, .6], hb: [70, .6], fa: [.46, .06], fb: [.46, .06] }, 1.4, .5], [{ ...SEAT, hip: [.04, .53], lean: 4, ha: [70, .6], hb: [70, .6], fa: [.46, .06], fb: [.46, .06] }, 1.1, .2]], { chair: true }),
  move("seatcrunch", "Knee to elbow in the chair", "Hands at your head. Bring one knee up to the elbow on the other side.", "core", [[{ ...SEAT, lean: 20, fa: [.3, .34], ha: [120, .45], hb: [92, .5] }, .8, .15], [{ ...SEAT, ha: [140, .45], hb: [140, .45] }, .75, .1]], { alt: true, chair: true }),
  move("hamstring", "Back of the leg", "One heel in front of you, that leg straight. Lean forward with a long back.", "hamstrings", [[{ ...STAND, hip: [-.2, .84], lean: 48, fa: [.4, .06], fb: [-.16, .05], ha: { to: [.12, .66] }, hb: { to: [.12, .66] } }, 2, 5], [{ ...STAND, hip: [-.18, .85], lean: 36, fa: [.4, .06], fb: [-.16, .05], ha: { to: [.1, .7] }, hb: { to: [.1, .7] } }, 1.6, .4]], { sides: true, holds: true }),
  move("kneehug", "Hug your knees", "On your back. Pull both knees to your chest and let your back sink into the floor.", "back", [[{ ...BACK, fa: [.02, .4], fb: [.02, .4], ha: { to: [-.12, .5] }, hb: { to: [-.12, .5] } }, 2.2, 5], [{ ...BACK, fa: [.08, .42], fb: [.08, .42], ha: { to: [-.07, .5] }, hb: { to: [-.07, .5] } }, 1.8, .4]], { holds: true }),
  move("across", "Arm across", "Bring one arm across your chest and pull it closer with the other.", "shoulders", [[{ ...FRONT, ha: { to: [-.33, 1.24] }, hb: { to: [.06, 1.27], out: true } }, 1.8, 5], [{ ...FRONT, ha: { to: [-.29, 1.22] }, hb: { to: [.03, 1.25], out: true } }, 1.6, .4]], { front: true, sides: true, holds: true }),
  move("opener", "Chest stretch", "Arms back and down, shoulder blades together, chest open.", "chest arms", [[{ ...STAND, lean: -5, nod: -12, ha: [-46, .995], hb: [-46, .995] }, 1.8, 3.5], [{ ...STAND, ha: [-20, .95], hb: [-20, .95] }, 1.6, .4]], { holds: true }),
].map(each => [each.id, each])));

/** warm and cool stand at the two ends; what lies between is gone through again and again.
 * `parts`: the same for somebody who wants one part of the body only. */
export const KINDS = Object.freeze([
  { id: "strong", name: "Energetic", about: "Jumps, squats and push-ups", work: 30, rest: 10, warm: "march", cool: "sidebend", moves: ["jacks", "squat", "pushup", "climber", "lunge", "plank", "bridge", "knees", "deadbug", "birddog"],
    parts: { legs: ["squat", "lunge", "sideleg", "bridge", "knees", "calves"], core: ["crunches", "climber", "legraise", "plank", "deadbug", "crunch"], arms: ["pushup", "punches", "taps", "kneepush", "plank"], back: ["backlift", "bridge", "birddog", "plank", "kickback"], cardio: ["jacks", "knees", "squat", "climber", "punches", "steps"] } },
  { id: "gentle", name: "Gentle", about: "No jumping, quiet for the neighbors", work: 30, rest: 12, warm: "march", cool: "fold", moves: ["squat", "steps", "kneepush", "bridge", "crunch", "calves", "birddog", "punches"],
    parts: { legs: ["squat", "calves", "sideleg", "bridge", "kickback"], core: ["crunch", "deadbug", "birddog", "crunches", "bridge"], arms: ["kneepush", "punches", "circles"], back: ["birddog", "bridge", "backlift", "catcow"], cardio: ["steps", "punches", "squat", "crunch"] } },
  { id: "chair", name: "In a chair", about: "Sitting down, at a desk or at home", work: 30, rest: 10, warm: "seatmarch", cool: "seatfold", moves: ["reach", "kicks", "seatpunch", "situp", "chest", "heels", "seatside", "neck"],
    parts: { legs: ["kicks", "situp", "heels", "seatmarch"], core: ["seatcrunch", "leanback", "seatside", "kicks"], arms: ["reach", "seatpunch", "chest"], back: ["chest", "neck", "seatside", "reach"], cardio: ["seatpunch", "situp", "seatmarch", "reach"] } },
  { id: "stretch", name: "Stretches", about: "Slow and calm, for stiff muscles", work: 35, rest: 7, warm: "circles", cool: "child", moves: ["sidebend", "fold", "quad", "hipflexor", "catcow"],
    parts: { legs: ["quad", "hamstring", "hipflexor", "fold"], arms: ["across", "opener", "sidebend"], back: ["catcow", "kneehug", "sidebend", "fold"] } },
].map(Object.freeze));
export const kindById = id => KINDS.find(kind => kind.id === id) ?? KINDS[0];
/** The parts of the body to choose from. `say` is the text the language files know: "Back" alone is a button there. */
export const PARTS = Object.freeze([{ id: "legs", name: "Legs" }, { id: "core", name: "Abs" }, { id: "arms", name: "Arms" }, { id: "back", name: "Back", say: "Your back" }, { id: "cardio", name: "Cardio" }].map(Object.freeze));
/** What lies between warm and cool for these parts, one of each in turn. */
export function movesFor(kind, parts = []) {
  const lists = parts.map(part => kind.parts[part]).filter(Boolean); if (!lists.length) return kind.moves;
  return [...new Set(Array.from({ length: Math.max(...lists.map(list => list.length)) }, (_, at) => lists.map(list => list[at])).flat())].filter(Boolean);
}
