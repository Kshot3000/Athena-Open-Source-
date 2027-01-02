/**
 * ROOM-PLAN-1: a room to scale and what stands in it. Every length is in
 * centimeters, measured inside the walls from the corner at the top left.
 * Walls: 0 top, 1 right, 2 bottom, 3 left. A thing's x and y are its middle,
 * and at turn 0 its back looks to the top wall. Nothing here draws.
 */
export const ROOMPLAN_KEY = "athena.roomplan.v1", MOST_ROOMS = 12, MOST_THINGS = 60, SMALLEST = 120, LARGEST = 2000, INCH = 2.54, FOOT = 30.48;
const round = n => Math.round(n * 10) / 10, clamp = (n, low, high) => Math.max(low, Math.min(high, n)), inch = (...sizes) => sizes.map(n => round(n * INCH));

// name, group, [wide, deep, high] in inches, and how it behaves: wall = its back
// belongs to a wall, flat = other things stand on it, tucks = it goes under a table.
const thing = (name, group, size, more = {}) => { const [w, d, h] = inch(...size); return Object.freeze({ name, group, w, d, h, ...more }); }, WALL = { wall: true };
/** Usual sizes in shops. The owner's own differ, so each can be changed. */
export const THINGS = Object.freeze({
  sofa: thing("Sofa", "living", [84, 36, 34], WALL), loveseat: thing("Loveseat", "living", [60, 36, 34], WALL), corner: thing("Corner sofa", "living", [100, 84, 34], WALL), armchair: thing("Armchair", "living", [34, 34, 34]),
  coffee: thing("Coffee table", "living", [48, 24, 18]), tv: thing("TV stand", "living", [60, 16, 22], WALL), bookcase: thing("Bookcase", "living", [36, 12, 72], WALL), piano: thing("Piano", "living", [58, 24, 48], WALL),
  king: thing("King bed", "sleep", [76, 80, 24], WALL), queen: thing("Queen bed", "sleep", [60, 80, 24], WALL), full: thing("Full bed", "sleep", [54, 75, 24], WALL), twin: thing("Twin bed", "sleep", [38, 75, 24], WALL), bunk: thing("Bunk bed", "sleep", [42, 80, 65], WALL), crib: thing("Crib", "sleep", [54, 30, 38], WALL),
  nightstand: thing("Nightstand", "sleep", [22, 18, 24], WALL), dresser: thing("Dresser", "sleep", [60, 18, 34], WALL), wardrobe: thing("Wardrobe", "sleep", [48, 24, 78], WALL),
  table: thing("Dining table", "eat", [72, 36, 30], { top: true }), round: thing("Round table", "eat", [48, 48, 30], { top: true, disc: true }), chair: thing("Chair", "eat", [18, 20, 34], { tucks: true }), sideboard: thing("Sideboard", "eat", [60, 18, 34], WALL),
  fridge: thing("Fridge", "eat", [36, 30, 70], WALL), stove: thing("Stove", "eat", [30, 26, 36], WALL), counter: thing("Kitchen counter", "eat", [60, 25, 36], WALL), kitchensink: thing("Kitchen sink", "eat", [36, 25, 36], WALL),
  desk: thing("Desk", "work", [55, 28, 30], { wall: true, top: true }), officechair: thing("Office chair", "work", [26, 26, 40], { tucks: true, disc: true }), cabinet: thing("Filing cabinet", "work", [15, 22, 28], WALL),
  tub: thing("Bathtub", "bath", [60, 30, 20], WALL), shower: thing("Shower", "bath", [36, 36, 78], WALL), toilet: thing("Toilet", "bath", [19, 28, 30], WALL), sink: thing("Bathroom sink", "bath", [30, 21, 33], WALL), washer: thing("Washing machine", "bath", [27, 28, 39], WALL),
  rug: thing("Rug", "more", [96, 60, .5], { flat: true }), lamp: thing("Floor lamp", "more", [16, 16, 62], { disc: true }), plant: thing("Plant", "more", [20, 20, 48], { disc: true }), box: thing("Something else", "more", [36, 24, 30]),
});
export const GROUPS = Object.freeze({ living: "Living room", sleep: "Bedroom", eat: "Kitchen and dining", work: "Office", bath: "Bathroom", more: "Rug, lamp, plant" });
/** name, the size it begins with in feet, and the group shown first. */
export const KINDS = Object.freeze(Object.fromEntries(Object.entries({
  living: ["Living room", 14, 16, "living"], bedroom: ["Bedroom", 12, 13, "sleep"], kids: ["Kids' room", 11, 12, "sleep"], dining: ["Dining room", 12, 13, "eat"], kitchen: ["Kitchen", 12, 12, "eat"], office: ["Home office", 10, 11, "work"], bath: ["Bathroom", 8, 9, "bath"], empty: ["Room", 12, 12, "living"],
}).map(([id, [name, w, d, group]]) => [id, Object.freeze({ name, w: round(w * FOOT), d: round(d * FOOT), group })])));

/* ---- Lengths, as people write them ---- */
/** "12 ft 6 in", "12'6\"", "3,5 m", "150 cm", or a bare number: feet or meters for a room, inches or centimeters for a thing. */
export function readLength(text, { metric = false, small = false } = {}) {
  const said = String(text ?? "").toLowerCase().replace(/[’′`´]/g, "'").replace(/[“”″]|''/g, "\"").replace(/(\d) ?(½|¼|¾|1\/2|1\/4|3\/4)(?!\d)/g, (all, whole, part) => `${whole}${{ "½": ".5", "1/2": ".5", "¼": ".25", "1/4": ".25" }[part] ?? ".75"}`).replace(/^(\d) ?m ?(\d{2})$/, "$1.$2 m").replace(/(\d),(\d)/g, "$1.$2").trim();
  const both = /^(\d{1,3}(?:\.\d+)?) ?(?:'|ft|feet|foot) ?(?:and )?(\d{1,2}(?:\.\d+)?) ?(?:"|in|inch|inches)?$/.exec(said); if (both) return round(Number(both[1]) * FOOT + Number(both[2]) * INCH);
  const hit = /^(\d{1,4}(?:\.\d+)?) ?(cm|mm|m|centim\S*|met\S*|mèt\S*|'|"|ft|feet|foot|fuß|in|inch|inches|pies?|zoll)?\.?$/.exec(said); if (!hit) return null;
  const many = Number(hit[1]), unit = hit[2] ?? ""; if (!many) return null;
  if (/^(?:cm|centim)/.test(unit)) return round(many); if (unit === "mm") return round(many / 10); if (/^m/.test(unit)) return round(many * 100); if (/^(?:'|f|pie)/.test(unit)) return round(many * FOOT); if (unit) return round(many * INCH);
  return round(metric ? many <= 20 ? many * 100 : many : small ? many <= 9 ? many * FOOT : many * INCH : many * FOOT);
}
/** `signs` gives 6′ 4″, else 6 ft 4 in. */
export function showLength(cm, { metric = false, signs = false, locale = "en-US" } = {}) {
  if (metric) return cm < 99.5 ? `${Math.round(cm).toLocaleString(locale)} cm` : `${(Math.round(cm) / 100).toLocaleString(locale, { maximumFractionDigits: 2 })} m`;
  const all = Math.round(cm / INCH), feet = Math.floor(all / 12), rest = all % 12; return signs ? [feet && `${feet}′`, (rest || !feet) && `${rest}″`].filter(Boolean).join(" ") : [feet && `${feet} ft`, (rest || !feet) && `${rest} in`].filter(Boolean).join(" ");
}
export const showArea = (cm2, { metric = false, locale = "en-US" } = {}) => metric ? `${(cm2 / 1e4).toLocaleString(locale, { maximumFractionDigits: 1 })} m²` : `${Math.round(cm2 / FOOT / FOOT).toLocaleString(locale)} sq ft`;

/* ---- Where things are ---- */
const rad = turn => turn * Math.PI / 180;
/** A spot of a thing, given from its own middle, in the room. */
export function spotOf({ x, y, turn }, dx, dy) { const c = Math.cos(rad(turn)), s = Math.sin(rad(turn)); return [x + dx * c - dy * s, y + dx * s + dy * c]; }
export const cornersOf = item => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => spotOf(item, a * item.w / 2, b * item.d / 2));
/** A corner sofa leaves the place in front of it free, and a round thing its corners. */
const L_DEEP = 36 * INCH;
export function partsOf(item) {
  if (item.kind === "corner") { const deep = Math.min(L_DEEP, item.d, item.w), part = (dx, dy, w, d) => { const [x, y] = spotOf(item, dx, dy); return cornersOf({ x, y, w, d, turn: item.turn }); }; return [part(0, deep / 2 - item.d / 2, item.w, deep), ...(item.d > deep ? [part(deep / 2 - item.w / 2, deep / 2, deep, item.d - deep)] : [])]; }
  if (THINGS[item.kind]?.disc) return [Array.from({ length: 12 }, (_, nr) => spotOf(item, Math.cos(nr * Math.PI / 6) * item.w / 2, Math.sin(nr * Math.PI / 6) * item.d / 2))]; return [cornersOf(item)];
}
export function boxOf(item) { const all = partsOf({ ...item, kind: "" }).flat(), xs = all.map(([x]) => x), ys = all.map(([, y]) => y); return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }; }
/** Whether two convex shapes share more than a hair of floor. */
export function crosses(a, b, hair = 1) {
  for (const shape of [a, b]) for (let i = 0; i < shape.length; i++) {
    const [ax, ay] = shape[i], [bx, by] = shape[(i + 1) % shape.length], long = Math.hypot(bx - ax, by - ay); if (long < .01) continue; const nx = (by - ay) / long, ny = (ax - bx) / long, on = points => points.map(([x, y]) => x * nx + y * ny), p = on(a), q = on(b);
    if (Math.min(Math.max(...p), Math.max(...q)) - Math.max(Math.min(...p), Math.min(...q)) <= hair) return false;
  }
  return true;
}
const meet = (a, b) => a.some(one => b.some(other => crosses(one, other)));
export const wallLong = (room, wall) => wall % 2 ? room.d : room.w;
/** A spot on a wall, `along` it from its left or top end and `inside` the room. */
export function wallSpot(room, wall, along, inside = 0) { return wall === 0 ? [along, inside] : wall === 1 ? [room.w - inside, along] : wall === 2 ? [along, room.d - inside] : [inside, along]; }
/** The floor a door sweeps over. Its hinge is at the start or the end of the opening. */
export function swingOf(room, door) { const from = door.at - door.w / 2, hinge = door.hinge === "end" ? from + door.w : from, way = door.hinge === "end" ? -1 : 1; return [wallSpot(room, door.wall, hinge), ...Array.from({ length: 7 }, (_, nr) => wallSpot(room, door.wall, hinge + way * Math.cos(nr * Math.PI / 12) * door.w, Math.sin(nr * Math.PI / 12) * door.w))]; }
const flat = item => THINGS[item.kind]?.flat === true, tucked = (a, b) => !!(THINGS[a.kind]?.tucks && (THINGS[b.kind]?.top || THINGS[b.kind]?.tucks && a.kind !== b.kind) || THINGS[b.kind]?.tucks && THINGS[a.kind]?.top);
const before = (room, item, window) => { const from = window.at - window.w / 2, spots = [[from, 0], [from + window.w, 0], [from + window.w, 25], [from, 25]].map(([along, inside]) => wallSpot(room, window.wall, along, inside)); return meet(partsOf(item), [spots]); };
/** What is in the way: { kind: "over" | "door" | "window", a, b }, the gravest first. A window only counts for tall things. */
export function troubles(room, only = null) {
  const found = [], notes = [], items = room.items.filter(item => !flat(item)), parts = new Map(items.map(item => [item, partsOf(item)]));
  for (const [nr, a] of items.entries()) {
    for (const b of items.slice(nr + 1)) if ((!only || only === a || only === b) && !tucked(a, b) && meet(parts.get(a), parts.get(b))) found.push({ kind: "over", a, b });
    if (only && only !== a) continue; for (const hole of room.holes) if (hole.kind === "door") { if (meet(parts.get(a), [swingOf(room, hole)])) found.push({ kind: "door", a, b: hole }); } else if (a.h > 105 && !["lamp", "plant"].includes(a.kind) && before(room, a, hole)) notes.push({ kind: "window", a, b: hole });
  }
  return [...found, ...notes];
}
/** Keeps a thing inside the walls; near one, or in line with a neighbor, it goes there. `pull` is how far that reaches. */
export function settle(room, item, x, y, pull = 0) {
  const moved = { ...item, x, y }, box = boxOf(moved), w = box.right - box.left, h = box.bottom - box.top, others = room.items.filter(other => other.id !== item.id && !flat(other)).map(boxOf);
  const line = (at, size, long, edges) => { if (size >= long) return long / 2; const half = size / 2; let best = at, near = pull; const tries = [half, long - half, ...edges.flatMap(([from, to]) => [from - half, to + half, from + half, to - half, (from + to) / 2])]; for (const [nr, to] of tries.entries()) { const far = Math.abs(to - at) * (nr < 2 ? .6 : 1); if (far < near) { near = far; best = to; } } return clamp(best, half, long - half); };
  return { ...item, x: round(line(x, w, room.w, others.map(({ left, right }) => [left, right]))), y: round(line(y, h, room.d, others.map(({ top, bottom }) => [top, bottom]))) };
}
/** How far it is from a thing's four sides to the next thing or wall: { side, from: [x, y], to: [x, y], far }. */
export function gapsOf(room, item) {
  const box = boxOf(item), others = room.items.filter(other => other.id !== item.id && !flat(other) && !tucked(item, other)).map(boxOf), cx = item.x, cy = item.y, on = (from, to, a, b) => Math.min(to, b) - Math.max(from, a) > 1;
  const up = others.filter(o => on(box.left, box.right, o.left, o.right)), side = others.filter(o => on(box.top, box.bottom, o.top, o.bottom));
  const top = Math.max(0, ...up.map(o => o.bottom).filter(n => n <= box.top + 1)), bottom = Math.min(room.d, ...up.map(o => o.top).filter(n => n >= box.bottom - 1)), left = Math.max(0, ...side.map(o => o.right).filter(n => n <= box.left + 1)), right = Math.min(room.w, ...side.map(o => o.left).filter(n => n >= box.right - 1));
  return [{ side: 0, from: [cx, box.top], to: [cx, top] }, { side: 1, from: [box.right, cy], to: [right, cy] }, { side: 2, from: [cx, box.bottom], to: [cx, bottom] }, { side: 3, from: [box.left, cy], to: [left, cy] }].map(gap => ({ ...gap, far: Math.max(0, round(Math.abs(gap.from[0] - gap.to[0]) + Math.abs(gap.from[1] - gap.to[1]))) }));
}

/* ---- Rooms ---- */
let last = 0; const newId = room => { const used = new Set([...room.items, ...room.holes].map(({ id }) => id)); do last++; while (used.has(last)); return last; };
/** A door at the lower left and a window on the right, to be moved to where they are. */
export function newRoom(kind = "empty", w = KINDS[kind].w, d = KINDS[kind].d) {
  const room = { kind, w: clamp(round(w), SMALLEST, LARGEST), d: clamp(round(d), SMALLEST, LARGEST), items: [], holes: [] }, door = Math.min(kind === "bath" ? 71 : 81, room.w - 20), window = Math.min(kind === "bath" ? 61 : 122, room.d - 40);
  room.holes.push({ id: 1, kind: "door", wall: 2, at: round(12 + door / 2), w: door, hinge: "start" }, { id: 2, kind: "window", wall: 1, at: round(room.d / 2), w: window }); return room;
}
export const make = (room, kind, more = {}) => { const { w, d, h } = THINGS[kind]; return { id: newId(room), kind, w, d, h, x: room.w / 2, y: room.d / 2, turn: 0, ...more }; };
const inside = (room, item) => { const { left, right, top, bottom } = boxOf(item); return left >= -.6 && top >= -.6 && right <= room.w + .6 && bottom <= room.d + .6; };
export const free = (room, item) => inside(room, item) && !troubles({ ...room, items: [...room.items, item] }, item).length;
/** The floor in front of a thing, to stand on or get out of bed. */
const front = (item, deep) => { const [x, y] = spotOf(item, 0, item.d / 2 + deep / 2); return cornersOf({ x, y, w: item.w * .7, d: deep, turn: item.turn }); };
/**
 * A free place for a thing: its back to a wall where that is how it stands,
 * in the middle of the wall when nothing speaks for another place.
 * @returns the thing in its place, or null where no place is left
 */
export function findSpot(room, item, { walls = [0, 3, 1, 2], corner = false, at = null, onWall = false } = {}) {
  const wish = THINGS[item.kind], tries = [];
  if (wish.wall || corner || onWall) for (const [rank, wall] of walls.entries()) {
    const long = wallLong(room, wall), turn = wall * 90, half = item.w / 2; if (item.w > long + .6) continue;
    for (const along of [long / 2, half, long - half, ...Array.from({ length: 59 }, (_, nr) => half + (long - item.w) * (nr + 1) / 60)]) { const [x, y] = wallSpot(room, wall, along, item.d / 2), middle = Math.abs(along - long / 2), end = Math.min(along - half, long - half - along); tries.push({ item: { ...item, x: round(x), y: round(y), turn }, cost: rank * 40 + (corner ? end : middle * .5) }); }
  } else for (const turn of [0, 90]) for (let x = 0; x <= room.w; x += 12) for (let y = 0; y <= room.d; y += 12) tries.push({ item: { ...item, x, y, turn }, cost: Math.hypot(x - room.w / 2, y - room.d / 2) + turn / 9 });
  // "By the window": the nearest free place to that, whatever wall it is on.
  if (at) for (const one of tries) one.cost = Math.hypot(one.item.x - at[0], one.item.y - at[1]);
  const solid = room.items.filter(other => !flat(other)); let best = null;
  for (const { item: there, cost } of tries) { if (best && cost >= best.cost || !free(room, there)) continue; let more = cost; if (wish.wall && item.h > 0) { const place = front(there, 50); more += solid.some(other => meet([place], partsOf(other))) || place.some(([x, y]) => x < -1 || y < -1 || x > room.w + 1 || y > room.d + 1) ? 260 : 0; more += solid.some(other => { const [ox, oy] = spotOf(other, 0, other.d / 2 + 25); return THINGS[other.kind].wall && crosses(cornersOf({ x: ox, y: oy, w: other.w * .7, d: 50, turn: other.turn }), cornersOf(there)); }) ? 260 : 0; } if (!best || more < best.cost) best = { item: there, cost: more }; }
  return best?.item ?? null;
}
const KIN = [["queen", "king", "full", "twin", "bunk"], ["sofa", "corner", "loveseat"], ["table", "round"], ["chair", "officechair"]];
/** What a room has one of. A sample bed makes way for the bed that was asked for; a second chair is a second chair. */
const ONE_OF = [KIN[0], KIN[1], KIN[2], ["dresser"], ["wardrobe"], ["desk"], ["tv"], ["bookcase"], ["coffee"], ["sideboard"], ["fridge"], ["stove"], ["kitchensink"], ["tub", "shower"], ["toilet"], ["sink"], ["washer"]];
/** The thing among `sample` (ids of what only came with the room) that this kind takes the place of, or null. */
export function sampleFor(room, kind, sample) { const kin = ONE_OF.find(all => all.includes(kind)); return kin && room.items.find(one => sample.has(one.id) && kin.includes(one.kind)) || null; }
/** The kind that stands in the room for what was said: "the bed" is a king size bed where that is the one there. */
export function kindIn(room, kind) { const has = one => room?.items.some(item => item.kind === one); return !kind || has(kind) ? kind : KIN.find(all => all[0] === kind)?.find(has) ?? kind; }
/** Where the window, the door or another thing is that was said beside a thing; null when the room has none. */
export function placeOf(room, near, but = null) {
  const hole = ["window", "door"].includes(near) && room.holes.find(({ kind }) => kind === near); if (hole) return wallSpot(room, hole.wall, hole.at);
  const thing = room.items.findLast(one => one.kind === near && one.id !== but) ?? null; return thing && [thing.x, thing.y];
}
/** Whether a thing really came to stand there, so that she only says so when it did. */
export function standsBy(room, item, near) {
  const { left, right, top, bottom } = boxOf(item); if (near === "corner") return Math.min(left, room.w - right) < 30 && Math.min(top, room.d - bottom) < 30;
  const at = placeOf(room, near, item.id); if (!at) return false; const other = room.items.findLast(one => one.kind === near && one.id !== item.id), reach = other ? Math.max(other.w, other.d) / 2 + 60 : 100;
  return Math.hypot(Math.max(left - at[0], 0, at[0] - right), Math.max(top - at[1], 0, at[1] - bottom)) < reach;
}
/** Puts one more thing in. @returns { item, fits }: without a free place it stands in the middle, to be moved. */
export function addThing(room, kind, { near = "", at = null, wall = false, ...more } = {}) {
  const item = make(room, kind, more); if (THINGS[kind].flat) { const lies = room.w < item.w || room.w < room.d && item.w > item.d && room.d >= item.w; const put = settle(room, { ...item, turn: lies ? 90 : 0 }, room.w / 2, room.d / 2); room.items.push(put); return { item: put, fits: inside(room, put) }; }
  const spot = findSpot(room, item, { corner: near === "corner" || kind === "plant" || kind === "lamp", at: placeOf(room, near) ?? at, onWall: wall }), put = spot ?? settle(room, item, room.w / 2, room.d / 2); room.items.push(put); return { item: put, fits: !!spot };
}

/* ---- Rooms that come furnished ---- */
export const next = (room, base, kind, dx, dy, turn = 0, more = {}) => { const [x, y] = spotOf(base, dx, dy), item = make(room, kind, { ...more, x: round(x), y: round(y), turn: (base.turn + turn) % 360 }); if (free(room, item) || flat(item) && inside(room, item)) { room.items.push(item); return item; } return null; };
const put = (room, kind, how) => { const there = findSpot(room, make(room, kind), how); if (there) room.items.push(there); return there; };
/** Only what has a place of its own stays, so a small room gets less. */
export function furnish(room, kind = room.kind) {
  room.items = []; const floor = room.w * room.d / 1e4, first = (kinds, how) => { for (const one of kinds) { const there = put(room, one, how); if (there) return there; } return null; };
  if (kind === "bedroom") {
    const bed = first(floor > 15 ? ["king", "queen", "full", "twin"] : floor > 9 ? ["queen", "full", "twin"] : ["full", "twin"]);
    if (bed) { const { w, d } = THINGS.nightstand; for (const side of [-1, 1]) next(room, bed, "nightstand", side * (bed.w / 2 + w / 2 + 4), d / 2 - bed.d / 2); next(room, bed, "rug", 0, bed.d * .3, 0, { w: round(Math.min(bed.w + 90, 244)), d: 152 }); }
    put(room, "dresser"); if (floor > 11) put(room, "wardrobe"); if (floor > 20) { const desk = put(room, "desk"); if (desk) next(room, desk, "officechair", 0, desk.d / 2 + 18, 180); } if (floor > 13) put(room, "plant", { corner: true });
  } else if (kind === "living") {
    const sofa = first(floor > 14 ? ["sofa", "loveseat"] : ["loveseat", "sofa"]);
    if (sofa) {
      const table = next(room, sofa, "coffee", 0, sofa.d / 2 + 45 + THINGS.coffee.d / 2), across = (sofa.turn / 90 + 2) % 4, tv = put(room, "tv", { walls: [across] }) ?? put(room, "tv");
      if (table) { next(room, sofa, "rug", 0, sofa.d / 2 + 60, 0, { w: 244, d: 152 }); for (const side of [-1, 1]) if (floor > (side < 0 ? 13 : 24)) next(room, table, "armchair", side * (table.w / 2 + 38 + THINGS.armchair.w / 2), 8, side < 0 ? 270 : 90); }
      for (const side of [1, -1]) if (next(room, sofa, "lamp", side * (sofa.w / 2 + 26), 22 - sofa.d / 2)) break; if (tv && floor > 12) put(room, "plant", { corner: true });
    } if (floor > 13) put(room, "bookcase");
  } else if (kind === "dining" || kind === "kitchen") {
    if (kind === "kitchen") { const sink = put(room, "kitchensink", { walls: [0] }); if (sink) { const right = sink.w / 2, stove = next(room, sink, "stove", right + THINGS.stove.w / 2, (THINGS.stove.d - sink.d) / 2), left = room.w / 2 - right, wide = Math.min(THINGS.counter.w, left - THINGS.fridge.w); if (wide > 35) next(room, sink, "counter", -right - wide / 2, 0, 0, { w: round(wide) }); next(room, sink, "fridge", -right - Math.max(0, wide > 35 ? wide : 0) - THINGS.fridge.w / 2, (THINGS.fridge.d - sink.d) / 2); if (stove && left - THINGS.stove.w > 35) { const more = Math.min(THINGS.counter.w, left - THINGS.stove.w); next(room, sink, "counter", right + THINGS.stove.w + more / 2, 0, 0, { w: round(more) }); } } } else put(room, "sideboard");
    const big = kind === "dining" && Math.min(room.w, room.d) > 270, table = make(room, big ? "table" : "round", big ? {} : { w: 107, d: 107 }), low = kind === "kitchen" ? 38 : 8, spot = { ...table, x: round(room.w / 2), y: round(room.d / 2 + low), turn: big && room.d > room.w ? 90 : 0 };
    if (free(room, spot)) { room.items.push(spot); const out = THINGS.chair.d / 2 - 14; if (big) for (const [dx, side] of [[-42, -1], [42, -1], [-42, 1], [42, 1]]) next(room, spot, "chair", dx, side * (spot.d / 2 + out), side < 0 ? 0 : 180); else for (const turn of [0, 90, 180, 270]) { const at = rad(turn); next(room, spot, "chair", Math.sin(at) * (spot.w / 2 + out), -Math.cos(at) * (spot.d / 2 + out), turn); } if (big) for (const side of [-1, 1]) next(room, spot, "chair", side * (spot.w / 2 + out), 0, side < 0 ? 270 : 90); }
    if (floor > 11) put(room, "plant", { corner: true });
  } else if (kind === "office") {
    const desk = put(room, "desk"); if (desk) { next(room, desk, "officechair", 0, desk.d / 2 + 18, 180); next(room, desk, "cabinet", desk.w / 2 + THINGS.cabinet.w / 2 + 4, (THINGS.cabinet.d - desk.d) / 2); } put(room, "bookcase"); if (floor > 8) { put(room, "armchair", { corner: true }); put(room, "lamp", { corner: true }); } put(room, "plant", { corner: true });
  } else if (kind === "bath") { first(["tub", "shower"], { corner: true, walls: [0, 3, 1, 2] }); put(room, "sink", { walls: [3, 0, 1, 2] }); put(room, "toilet", { walls: [3, 1, 0, 2] }); if (floor > 6) put(room, "washer", { corner: true });
  } else if (kind === "kids") {
    put(room, "twin", { corner: true, walls: [0, 3] }); if (floor > 13) put(room, "twin", { corner: true, walls: [0, 3] }); const desk = put(room, "desk"); if (desk) next(room, desk, "chair", 0, desk.d / 2 + 14, 180); put(room, "dresser"); put(room, "bookcase"); const rug = make(room, "rug", { w: 180, d: 120 }), lies = settle(room, rug, room.w / 2, room.d / 2); if (inside(room, lies)) room.items.push(lies);
  }
  // What lies flat is drawn first.
  room.items.sort((a, b) => Number(flat(b)) - Number(flat(a))); return room;
}

/** Whether one thing goes into a bare room, and what is left beside and before it. */
export function fitsIn(room, item) {
  const ways = [[item.w, item.d, room.w, room.d], [item.w, item.d, room.d, room.w]].filter(([w, d, W, D]) => w <= W + .5 && d <= D + .5).map(([w, d, W, D]) => ({ side: round((W - w) / 2), wall: round(W - w), foot: round(D - d) })); if (!ways.length) return null;
  return ways.sort((a, b) => Math.min(b.side, b.foot) - Math.min(a.side, a.foot))[0];
}

/* ---- What is kept ---- */
const number = (n, low, high) => Number.isFinite(n) ? clamp(n, low, high) : null;
function cleanRoom(raw) {
  const w = number(raw?.w, SMALLEST, LARGEST), d = number(raw?.d, SMALLEST, LARGEST); if (!w || !d || !(raw.kind in KINDS)) return null; const room = { kind: raw.kind, w, d, items: [], holes: [] }, seen = new Set(), id = n => { let mine = Number.isInteger(n) && n > 0 && !seen.has(n) ? n : 1; while (seen.has(mine)) mine++; seen.add(mine); return mine; };
  for (const hole of (Array.isArray(raw.holes) ? raw.holes : []).slice(0, 20)) { if (!["door", "window"].includes(hole?.kind) || ![0, 1, 2, 3].includes(hole.wall)) continue; const long = wallLong(room, hole.wall), wide = number(hole.w, 30, Math.min(600, long)), at = number(hole.at, 0, long); if (wide && at !== null) room.holes.push({ id: id(hole.id), kind: hole.kind, wall: hole.wall, w: wide, at: clamp(at, wide / 2, long - wide / 2), ...(hole.kind === "door" && { hinge: hole.hinge === "end" ? "end" : "start" }) }); }
  for (const item of (Array.isArray(raw.items) ? raw.items : []).slice(0, MOST_THINGS)) { if (!Object.hasOwn(THINGS, item?.kind)) continue; const wide = number(item.w, 10, 1000), deep = number(item.d, 10, 1000), x = number(item.x, 0, w), y = number(item.y, 0, d); if (!wide || !deep || x === null || y === null) continue; room.items.push({ id: id(item.id), kind: item.kind, w: wide, d: deep, h: number(item.h, 1, 300) ?? THINGS[item.kind].h, x, y, turn: ((number(item.turn, -3600, 3600) ?? 0) % 360 + 360) % 360, ...(typeof item.name === "string" && item.name.trim() && { name: item.name.trim().slice(0, 40) }) }); }
  return room;
}
export const cleanRooms = list => (Array.isArray(list) ? list : []).map(cleanRoom).filter(Boolean).slice(0, MOST_ROOMS);
/** { rooms, at, metric }. `metric` is null until the owner chose one. */
export function load(storage) { let raw = null; try { raw = JSON.parse(storage?.getItem(ROOMPLAN_KEY) ?? "null"); } catch { /* read as nothing kept */ } const rooms = cleanRooms(raw?.rooms); return { rooms, at: clamp(Number.isInteger(raw?.at) ? raw.at : 0, 0, Math.max(0, rooms.length - 1)), metric: typeof raw?.metric === "boolean" ? raw.metric : null }; }
/** @returns whether it could be kept */
export function keep(storage, { rooms, at, metric }) { try { if (!rooms.length && metric === null) storage?.removeItem(ROOMPLAN_KEY); else storage?.setItem(ROOMPLAN_KEY, JSON.stringify({ v: 1, rooms, at, metric })); return true; } catch { return false; } }
export function forget(storage) { try { storage?.removeItem(ROOMPLAN_KEY); } catch { /* nothing kept */ } return { rooms: [], at: 0, metric: null }; }
/** The second bedroom is "Bedroom 2". */
export function titleOf(rooms, room, words = text => text) { const same = rooms.filter(({ kind }) => kind === room.kind), nr = same.indexOf(room); return `${words(KINDS[room.kind].name)}${nr > 0 ? ` ${nr + 1}` : ""}`; }
export const isMetric = region => !/-(?:US|LR|MM)$/i.test(region ?? "") && region !== "en";
