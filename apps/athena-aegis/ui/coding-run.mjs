/**
 * CODE-BLOCKS-1: what a child builds, as plain data, and what happens when it
 * runs. A program is a list of steps like { do: "repeat", times: 4, body: [...] }.
 * It is walked here, step by step; it never becomes a script. Blockly only
 * draws the blocks, so everything on this page can be tested without it.
 */
export const DIRECTIONS = ["left", "right"], SIDES = ["ahead", "left", "right"];
export const TIMES = [2, 3, 4, 5, 6, 7, 8, 9, 10], MANY = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 18, 24, 36, 60];
export const LENGTHS = [10, 20, 30, 50, 80, 100, 150], ANGLES = [10, 15, 20, 30, 36, 45, 60, 72, 90, 120, 135, 144, 180], GROWTH = [1, 2, 5, 10];
export const INKS = { blue: "#7fd0ff", gold: "#ffcf66", pink: "#ff8fc7", green: "#7ff0b0", violet: "#b79bff", white: "#ffffff" };

/** Every step: its values, with what each may be, and the lists of steps inside it. */
export const STEPS = Object.freeze({
  forward: { set: "puzzle" },
  turn: { set: "puzzle", values: { way: DIRECTIONS } },
  repeat: { set: "both", values: { times: MANY }, inside: ["body"] },
  until: { set: "puzzle", inside: ["body"] },
  if: { set: "puzzle", values: { side: SIDES }, inside: ["body"] },
  ifelse: { set: "puzzle", values: { side: SIDES }, inside: ["body", "other"] },
  line: { set: "draw", values: { length: LENGTHS } },
  hop: { set: "draw", values: { length: LENGTHS } },
  spin: { set: "draw", values: { way: DIRECTIONS, angle: ANGLES } },
  ink: { set: "draw", values: { ink: Object.keys(INKS) } },
  grow: { set: "draw", values: { by: GROWTH } },
});
const MOST_STEPS = 80, DEEPEST = 8;

/** Only known steps with allowed values survive; anything else in a store or a file is left out. */
export function cleanProgram(program, set = "puzzle") {
  let left = MOST_STEPS;
  const list = (steps, depth) => (Array.isArray(steps) && depth <= DEEPEST ? steps : []).flatMap(step => {
    const kind = step && typeof step === "object" && Object.hasOwn(STEPS, step.do) ? STEPS[step.do] : null;
    if (!kind || kind.set !== "both" && kind.set !== set || left < 1) return [];
    const out = { do: step.do }; if (typeof step.id === "string") out.id = step.id;
    for (const [name, allowed] of Object.entries(kind.values ?? {})) { const value = typeof allowed[0] === "number" ? Number(step[name]) : step[name]; if (!allowed.includes(value)) return []; out[name] = value; }
    left--; for (const name of kind.inside ?? []) out[name] = list(step[name], depth + 1);
    return [out];
  });
  return list(program, 0);
}
export const countSteps = program => program.reduce((sum, step) => sum + 1 + countSteps(step.body ?? []) + countSteps(step.other ?? []), 0);
export const withoutIds = program => program.map(({ id, ...step }) => ({ ...step, ...step.body && { body: withoutIds(step.body) }, ...step.other && { other: withoutIds(step.other) } }));

/* ---- the same thing in the form Blockly reads and writes ---- */
const TYPE = "cd_", START = "cd_start";
/** @returns the state for Blockly's own loader: the start block with the program hanging from it */
export function toBlocks(program, at = { x: 24, y: 24 }) {
  const chain = steps => steps.reduceRight((next, step) => {
    const { values = {}, inside = [] } = STEPS[step.do], block = { type: TYPE + step.do };
    if (Object.keys(values).length) block.fields = Object.fromEntries(Object.keys(values).map(name => [name, String(step[name])]));
    const inputs = inside.filter(name => step[name]?.length).map(name => [name, { block: chain(step[name]) }]); if (inputs.length) block.inputs = Object.fromEntries(inputs);
    if (next) block.next = { block: next }; return block;
  }, null);
  const start = { type: START, deletable: false, movable: false, ...at }, first = chain(program); if (first) start.next = { block: first };
  return { blocks: { languageVersion: 0, blocks: [start] } };
}
/** Only what hangs from the start block counts; loose blocks lie beside the program. */
export function fromBlocks(state, set = "puzzle") {
  const chain = block => { const steps = []; for (; block; block = block.next?.block) steps.push({ do: String(block.type).slice(TYPE.length), id: block.id, ...block.fields, ...Object.fromEntries(Object.entries(block.inputs ?? {}).map(([name, input]) => [name, chain(input.block)])) }); return steps; };
  return cleanProgram(chain(state?.blocks?.blocks?.find(block => block.type === START)?.next?.block), set);
}

/* ---- puzzles: a light on a path ---- */
const AHEAD = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // up, right, down, left
/** @param rows "#" path, "S" start, "G" gate, "*" a star to pick up */
export function readBoard({ rows, face }) {
  const board = { width: Math.max(...rows.map(row => row.length)), height: rows.length, path: new Set(), stars: [], face };
  rows.forEach((row, y) => [...row].forEach((sign, x) => { if (sign === ".") return; const key = `${x},${y}`; board.path.add(key); if (sign === "S") board.start = { x, y }; if (sign === "G") board.gate = { x, y }; if (sign === "*") board.stars.push(key); }));
  return board;
}
const MOST_MOVES = 400;
/**
 * The whole run at once: what the light does, and how it ends.
 * @returns {{moves: {id, kind: "go"|"turn"|"fall", x, y, face, star?}[], end: "won"|"off"|"short"|"stars"|"long"|"empty"}}
 */
export function runPuzzle(program, board) {
  if (!program.length) return { moves: [], end: "empty" };
  const moves = [], left = new Set(board.stars), DONE = Symbol("done"); let { x, y } = board.start, face = board.face, ticks = 0;
  const arrived = () => x === board.gate.x && y === board.gate.y, on = way => { const [dx, dy] = AHEAD[(face + { ahead: 0, right: 1, left: 3 }[way]) % 4]; return board.path.has(`${x + dx},${y + dy}`); };
  const stop = end => { throw { [DONE]: end }; };
  const walk = steps => { for (const step of steps) {
    if (++ticks > MOST_MOVES * 4 || moves.length >= MOST_MOVES) stop("long");
    if (step.do === "forward") {
      const [dx, dy] = AHEAD[face], open = on("ahead"); x += dx; y += dy; const star = left.delete(`${x},${y}`); moves.push({ id: step.id, kind: open ? "go" : "fall", x, y, face, ...star && { star: `${x},${y}` } });
      if (!open) stop("off"); if (arrived() && !left.size) stop("won");
    } else if (step.do === "turn") { face = (face + (step.way === "right" ? 1 : 3)) % 4; moves.push({ id: step.id, kind: "turn", way: step.way, x, y, face }); }
    else if (step.do === "repeat") for (let at = 0; at < step.times; at++) walk(step.body);
    else if (step.do === "until") while (!arrived()) { if (++ticks > MOST_MOVES * 4) stop("long"); walk(step.body); }
    else if (step.do === "if") { if (on(step.side)) walk(step.body); }
    else if (step.do === "ifelse") walk(on(step.side) ? step.body : step.other);
  } };
  try { walk(program); } catch (thrown) { if (!thrown?.[DONE]) throw thrown; return { moves, end: thrown[DONE] }; }
  return { moves, end: arrived() ? "stars" : "short" };
}

/* ---- drawing: the light leaves a trail ---- */
const MOST_LINES = 3000;
/** @returns {{moves: {id, x, y, angle, line?, ink}[], box: {left, top, right, bottom}, cut: boolean}} */
export function runDrawing(program) {
  const moves = [], box = { left: 0, top: 0, right: 0, bottom: 0 }; let x = 0, y = 0, angle = 0, ink = "blue", longer = 0, ticks = 0, cut = false;
  const walk = steps => { for (const step of steps) {
    if (cut || (cut = ++ticks > MOST_LINES * 3 || moves.length >= MOST_LINES)) return;
    if (step.do === "repeat") { for (let at = 0; at < step.times && !cut; at++) { ticks++; walk(step.body); } continue; }
    if (step.do === "ink") ink = step.ink; else if (step.do === "grow") longer += step.by; else if (step.do === "spin") angle += step.way === "right" ? step.angle : -step.angle;
    else { const long = step.length + longer, turn = angle * Math.PI / 180; x += Math.sin(turn) * long; y -= Math.cos(turn) * long; box.left = Math.min(box.left, x); box.right = Math.max(box.right, x); box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y); }
    moves.push({ id: step.id, x, y, angle, ink, line: step.do === "line" });
  } };
  walk(program); return { moves, box, cut };
}

/* ---- the puzzles, and the pictures to begin with ---- */
const F = { do: "forward" }, L = { do: "turn", way: "left" }, R = { do: "turn", way: "right" };
const again = (times, ...body) => ({ do: "repeat", times, body }), until = (...body) => ({ do: "until", body }), when = (side, ...body) => ({ do: "if", side, body }), either = (side, body, other) => ({ do: "ifelse", side, body, other });
/** `most` is how many blocks fit; `way` is one answer, which Show me how puts down. */
export const PUZZLES = Object.freeze([
  { id: "steps", rows: ["S#G"], face: 1, blocks: ["forward"], most: 4, way: [F, F], task: "Bring the light to the gate. Drag two blocks under the green one, then press Go.", hint: "One block is one step. The gate is two steps away." },
  { id: "corner", rows: ["S#", ".#", ".G"], face: 1, blocks: ["forward", "turn"], most: 6, way: [F, R, F, F], task: "The path has a corner. Turn the light before it goes on.", hint: "One step, turn right, then two steps." },
  { id: "zigzag", rows: ["..*G", "S##."], face: 1, blocks: ["forward", "turn"], most: 8, way: [F, F, L, F, R, F], task: "Pick up the star on your way to the gate.", hint: "Turn left at the corner, and right again at the star." },
  { id: "again", rows: ["S#####G"], face: 1, blocks: ["forward", "repeat"], most: 3, way: [again(6, F)], task: "Six steps, but only three blocks. Let Repeat do the work.", hint: "Put one step inside Repeat, and choose 6." },
  { id: "stairs", rows: ["...G", "..##", ".##.", "S#.."], face: 1, blocks: ["forward", "turn", "repeat"], most: 6, way: [again(3, F, L, F, R)], task: "Every stair is the same. Build one, and repeat it.", hint: "One stair: step, turn left, step, turn right." },
  { id: "around", rows: ["*#*", "#.#", "S.G"], face: 0, blocks: ["forward", "turn", "repeat"], most: 5, way: [again(3, F, F, R)], task: "Go around, and pick up both stars.", hint: "Two steps and a turn to the right, three times." },
  { id: "until", rows: ["S##*###G"], face: 1, blocks: ["forward", "until"], most: 2, way: [until(F)], task: "Don't count this time. Go on until the light is at the gate.", hint: "Put one step inside the block that repeats until the gate." },
  { id: "down", rows: ["S#...", ".##..", "..##.", "...##", "....G"], face: 1, blocks: ["forward", "turn", "until"], most: 5, way: [until(F, R, F, L)], task: "Long stairs, all the way down to the gate.", hint: "One stair down: step, turn right, step, turn left." },
  { id: "nested", rows: ["*##*", "#..#", "#..#", "S..G"], face: 0, blocks: ["forward", "turn", "repeat", "until"], most: 4, way: [until(again(3, F), R)], task: "A loop can live inside another loop. Four blocks are enough.", hint: "Three steps and a turn, and all of that until the gate." },
  { id: "left", rows: [".....", ".####", ".G..#", "....#", "S####"], face: 1, blocks: ["forward", "turn", "until", "if"], most: 5, way: [until(F, when("left", L))], task: "Let the light look for itself: is there a path to the left?", hint: "After every step: if there is a path to the left, turn left." },
  { id: "right", rows: ["*###", "#..#", "#..#", "#.G#", "S..."], face: 0, blocks: ["forward", "turn", "until", "if"], most: 5, way: [until(F, when("right", R))], task: "Now the path bends the other way.", hint: "After every step: if there is a path to the right, turn right." },
  { id: "both", rows: ["..*##.", "..#.#.", "S##.#.", "....*G"], face: 1, blocks: ["forward", "turn", "until", "if"], most: 7, way: [until(F, when("left", L), when("right", R))], task: "This path bends both ways. Two questions after every step.", hint: "Use the If block twice: once for left, once for right." },
  { id: "else", rows: ["####*", "#...#", "##G.#", "....#", "S###*"], face: 1, blocks: ["forward", "turn", "until", "ifelse"], most: 5, way: [until(either("ahead", [F], [L]))], task: "If the way ahead is free, go. If not, turn.", hint: "Path ahead: one step. Otherwise: turn left." },
  { id: "choose", rows: ["S##*..", "...#.G", ".###.#", ".#...#", ".*####"], face: 1, blocks: ["forward", "turn", "until", "ifelse"], most: 8, way: [until(either("ahead", [F], [either("left", [L], [R])]))], task: "Go while the way is free. At a corner, find out which way it bends.", hint: "Put a second If inside the Otherwise of the first." },
  { id: "maze", rows: ["##.....", ".#.###.", ".#.#.#.", "S###.#G"], face: 1, blocks: ["forward", "turn", "until", "ifelse"], most: 10, way: [until(either("left", [L, F], [either("ahead", [F], [R])]))], task: "A maze with a dead end. Keep your left hand on the wall, and you always find the way out.", hint: "Path to the left: turn left and step. Otherwise, path ahead: step. Otherwise: turn right." },
]);
export const DRAW_BLOCKS = ["line", "spin", "repeat", "ink", "grow", "hop"];
const line = length => ({ do: "line", length }), hop = length => ({ do: "hop", length }), spin = (angle, way = "right") => ({ do: "spin", way, angle }), ink = ink => ({ do: "ink", ink }), grow = by => ({ do: "grow", by });
export const PICTURES = Object.freeze([
  { id: "square", name: "Square", way: [again(4, line(100), spin(90))] },
  { id: "star", name: "Star", way: [ink("gold"), again(5, line(150), spin(144))] },
  { id: "flower", name: "Flower", way: [again(6, ink("pink"), again(6, line(50), spin(60)), spin(30), ink("violet"), again(6, line(50), spin(60)), spin(30))] },
  { id: "spiral", name: "Spiral", way: [again(36, ink("blue"), line(10), grow(5), spin(90), ink("green"), line(10), grow(2), spin(30))] },
  { id: "snow", name: "Snowflake", way: [ink("white"), again(6, again(3, line(30), spin(45), line(30), spin(180), hop(30), spin(90), line(30), spin(180), hop(30), spin(135, "left")), spin(180), hop(80), hop(10), spin(120, "left"))] },
]);

/* ---- what is kept ---- */
export const CODING_KEY = "athena.coding.v1";
export function createCodingStore(storage) {
  let kept; try { kept = JSON.parse(storage?.getItem(CODING_KEY) ?? "null"); } catch { /* starts anew */ }
  const known = id => PUZZLES.some(puzzle => puzzle.id === id), fresh = () => ({ done: [], at: PUZZLES[0].id, built: {}, drawing: null });
  let all = fresh();
  if (kept && typeof kept === "object") {
    all.done = [...new Set(Array.isArray(kept.done) ? kept.done : [])].filter(known); if (known(kept.at)) all.at = kept.at;
    for (const [id, program] of Object.entries(kept.built ?? {})) if (known(id)) all.built[id] = cleanProgram(program);
    if (Array.isArray(kept.drawing)) all.drawing = cleanProgram(kept.drawing, "draw");
  }
  const save = () => { try { storage?.setItem(CODING_KEY, JSON.stringify({ v: 1, ...all })); } catch { /* full: it lasts until the app closes */ } };
  return {
    get done() { return [...all.done]; }, get at() { return all.at; }, get drawing() { return all.drawing; },
    built: id => all.built[id] ?? [],
    go(id) { if (known(id) && all.at !== id) { all.at = id; save(); } },
    build(id, program) { all.built[id] = withoutIds(program); save(); },
    draw(program) { all.drawing = withoutIds(program); save(); },
    solve(id) { if (all.done.includes(id)) return false; all.done.push(id); save(); return true; },
    forget() { all = fresh(); storage?.removeItem(CODING_KEY); },
  };
}
