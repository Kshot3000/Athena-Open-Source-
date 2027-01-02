/**
 * ROOM-REAL-1: does what roomplan-real.mjs read. Works on one room from
 * roomplan-logic.mjs, which it changes, and says in words what came of it:
 * only what really stands there now, with the measures. Loaded with the page.
 */
import { FOOT, LARGEST, MOST_THINGS, SMALLEST, THINGS, boxOf, findSpot, free, kindIn, make, next, partsOf, sampleFor, settle, showArea, showLength, spotOf, standsBy, troubles, wallLong, wallSpot } from "./roomplan-logic.mjs";

const WALL = ["top", "right", "bottom", "left"], BEDS = ["twin", "full", "queen", "king"], TABLES = ["table", "round", "desk"], HALF_FOOT = FOOT / 2;
const nameOf = one => { const said = one.name ?? THINGS[one.kind]?.name ?? (one.kind === "door" ? "Door" : "Window"); return said === "TV stand" ? said : said.toLowerCase(); }, a = one => `${/^[aeiou]/i.test(nameOf(one)) ? "an" : "a"} ${nameOf(one)}`, upper = text => text.charAt(0).toUpperCase() + text.slice(1), many = (one, count) => count < 2 ? a(one) : `${count} ${nameOf(one).replace(/(?:sh|ch|s|x)$/, "$&e")}s`;
const listed = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`, flat = item => THINGS[item.kind]?.flat === true, wallish = item => THINGS[item.kind]?.wall === true, isHole = one => one.kind === "door" || one.kind === "window", mod = n => (n % 360 + 360) % 360;
/** "the chair" is the office chair where no other one stands there, and "the table" the coffee table. */
const ELSE = { chair: ["officechair", "armchair"], officechair: ["chair"], table: ["round", "coffee", "desk"], sofa: ["corner", "loveseat"], dresser: ["sideboard"], sideboard: ["dresser"], sink: ["kitchensink"], kitchensink: ["sink"], tub: ["shower"], full: ["queen", "king", "twin", "bunk"], tv: ["sideboard"] };
/** Every thing, or opening, that was meant. */
export function meantIn(room, ref, picked = null) {
  if (ref.hole) { const all = room.holes.filter(({ kind, wall }) => kind === ref.hole && (ref.on === undefined || wall === ref.on)); return ref.all ? all : all.slice(-1); }
  if (!ref.kind) { const one = [...room.items, ...room.holes].find(({ id }) => id === picked); return one ? [one] : []; }
  const named = ref.name?.toLowerCase(), is = kind => room.items.filter(item => item.kind === kind && (!named || item.name?.toLowerCase() === named)), kind = kindIn(room, ref.kind), all = named ? is(ref.kind) : [kind, ...(ELSE[ref.kind] ?? [])].map(is).find(({ length }) => length) ?? []; return ref.all ? all : all.slice(-1);
}

/* ---- What goes with a thing ---- */
const front = ({ turn }) => { const [x, y] = spotOf({ x: 0, y: 0, turn }, 0, 1); return [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]; };
/** The nightstands beside a bed, the chairs at a table: each with where it stands, seen from the thing. */
function withIt(room, item) {
  const bed = [...BEDS, "bunk"].includes(item.kind), table = TABLES.includes(item.kind); if (!bed && !table) return [];
  return room.items.filter(one => one !== item && (bed ? one.kind === "nightstand" || one.kind === "rug" : ["chair", "officechair"].includes(one.kind))).map(one => { const [dx, dy] = spotOf({ x: 0, y: 0, turn: -item.turn }, one.x - item.x, one.y - item.y); return { one, dx, dy, turn: mod(one.turn - item.turn) }; })
    .filter(({ one, dx, dy }) => one.kind === "rug" ? Math.abs(dx) < item.w / 2 && Math.abs(dy) < item.d : bed ? Math.abs(Math.abs(dx) - item.w / 2 - one.w / 2) < 16 && Math.abs(dy) < item.d / 2 : Math.abs(dx) < item.w / 2 + one.w / 2 + 25 && Math.abs(dy) < item.d / 2 + one.d / 2 + 25);
}
/** Puts them back where they belong after the thing moved or grew. What has no place there stays where it was. @returns how many came along */
function follow(room, item, was, group) {
  const turned = [], stay = group.map(({ one }) => one); room.items = room.items.filter(one => !stay.includes(one)); let came = 0;
  for (const { one, dx, dy, turn } of group) {
    const out = (at, half, now) => Math.abs(at) >= half - 1 ? at + Math.sign(at) * (now - half) : at, back = out(dy, was.d / 2, item.d / 2), deep = Math.abs(dy) >= was.d / 2 - 1 ? back : dy + was.d / 2 - item.d / 2, [x, y] = spotOf(item, out(dx, was.w / 2, item.w / 2), deep), there = { ...one, x, y, turn: mod(item.turn + turn) };
    if (flat(one)) { turned.push(settle(room, there, x, y)); continue; } if (free(room, there)) { Object.assign(one, { x: there.x, y: there.y, turn: there.turn }); room.items.push(one); came++; } else turned.push(one);
  }
  for (const one of turned) { const mine = group.find(({ one: { id } }) => id === one.id).one; if (flat(mine)) Object.assign(mine, one); else if (!free(room, mine)) Object.assign(mine, findSpot(room, mine) ?? {}); room.items.push(mine); } tidy(room); return came;
}
const tidy = room => { room.items.sort((one, two) => Number(flat(two)) - Number(flat(one))); };

/* ---- Places ---- */
const wallOf = (room, item) => { const wall = Math.round(mod(item.turn) / 90) % 4, { left, right, top, bottom } = boxOf(item), far = [top, room.w - right, room.d - bottom, left]; return mod(item.turn) % 90 === 0 && far[wall] < 4 ? wall : null; };
const atWall = (room, item, wall, along) => { const [x, y] = wallSpot(room, wall, along, item.d / 2); return { ...item, x, y, turn: wall * 90 }; };
/** The nearest free place on a wall to `along`, or null. */
function onWall(room, item, wall, along, reach = Infinity) {
  const long = wallLong(room, wall), half = item.w / 2; if (item.w > long + .6 || item.d > wallLong(room, (wall + 1) % 4) + .6) return null; const keep = n => Math.max(half, Math.min(long - half, n)), start = keep(along);
  for (let by = 0; by <= Math.min(long, reach); by += 4) for (const way of by ? [-1, 1] : [1]) { const there = atWall(room, item, wall, keep(start + way * by)); if (flat(item) || free(room, there)) return there; } return null;
}
/** What stands where a thing was to go. */
const inTheWay = (room, item) => troubles({ ...room, items: [...room.items, item] }, item).find(({ kind }) => kind !== "window");
function target(room, to, picked) { const [one] = meantIn(room, to, picked); return one ?? null; }
/** @returns {{ there?, why?, words? }} the thing where it was asked to go, or why it can't */
function goTo(room, item, place, { picked, long, loose }) {
  const no = one => ({ why: `I don't see ${one.hole ? `a ${one.hole}` : one.plain ? "a bed" : a(one)} on the plan.` }), blocked = (there, words) => { const hit = there && inTheWay(room, there); return { ...(hit && { hit }), why: hit?.kind === "door" ? `The ${nameOf(item)} would stand where the door opens ${words}, so I left it where it was.` : hit ? `The ${nameOf(hit.a.id === item.id ? hit.b : hit.a)} is in the way ${words}, so I left the ${nameOf(item)} where it was.` : `There is no free place for the ${nameOf(item)} ${words}, so I left it where it was.` }; };
  if (place.wall !== undefined) {
    const own = wallOf(room, item), hole = ["window", "door"].includes(place.wall) ? room.holes.findLast(({ kind }) => kind === place.wall) : null; if (["window", "door"].includes(place.wall) && !hole) return no({ hole: place.wall }); const wall = hole?.wall ?? (place.wall === "across" ? ((own ?? Math.round(mod(item.turn) / 90) % 4) + 2) % 4 : place.wall), words = `on the ${WALL[wall]} wall`; if (item.w > wallLong(room, wall) + .6) return { why: `The ${nameOf(item)} is ${long(item.w)} wide, and the ${WALL[wall]} wall is only ${long(wallLong(room, wall))}.` };
    const there = flat(item) ? onWall(room, item, wall, wallLong(room, wall) / 2) : findSpot(room, item, { walls: [wall], onWall: true }); return there ? { there, words } : blocked(atWall(room, item, wall, wallLong(room, wall) / 2), words);
  }
  if (place.beside) { const to = target(room, place.beside, picked); if (!to || isHole(to)) return no(place.beside); const now = spotOf({ x: 0, y: 0, turn: -to.turn }, item.x - to.x, item.y - to.y)[0], way = place.side === "other" ? now > 0 ? -1 : 1 : place.side * ([0, 270].includes(mod(to.turn)) ? 1 : -1), words = place.side === "other" ? `on the other side of the ${nameOf(to)}` : `${place.side < 0 ? "left" : "right"} of the ${nameOf(to)}`; for (let more = 4; more <= 64; more += 6) { const [x, y] = spotOf(to, way * (to.w / 2 + item.w / 2 + more), item.d / 2 - to.d / 2), there = { ...item, x, y, turn: to.turn }; if (free(room, there)) return { there, words }; } return blocked(null, words); }
  if (place.corner === "any") { const there = findSpot(room, item, { corner: true }); return there && standsBy({ ...room, items: [...room.items, there] }, there, "corner") ? { there, words: "in the corner" } : { why: `No corner has a free place for the ${nameOf(item)}, so I left it where it was.` }; }
  if (place.corner) { const own = wallOf(room, item), [one, two] = place.corner, words = `in the ${[one, two].sort((x, y) => x % 2 - y % 2).map(wall => WALL[wall]).join(" ")} corner`, ways = [[one, two], [two, one]].sort(([x], [y]) => Number(y === own) - Number(x === own)), end = (wall, by) => [0, 3].includes(by) ? 0 : wallLong(room, wall); for (const [wall, by] of ways) { const there = onWall(room, item, wall, end(wall, by), loose ? 60 : 0); if (there) return { there, words }; } return blocked(atWall(room, item, ways[0][0], Math.max(item.w / 2, Math.min(wallLong(room, ways[0][0]) - item.w / 2, end(...ways[0])))), words); }
  if (place.middle) { const own = place.middle === "room" ? null : wallOf(room, item), there = own === null ? settle(room, item, room.w / 2, room.d / 2) : atWall(room, item, own, wallLong(room, own) / 2), words = own === null ? "in the middle of the room" : `in the middle of the ${WALL[own]} wall`; return flat(item) || free(room, there) ? { there, words } : blocked(there, words); }
  if (place.way) {
    const [dx, dy] = Array.isArray(place.way) ? place.way : front(item).map(n => place.way === "back" ? -n : n), by = place.far ?? FOOT, there = settle(room, item, item.x + dx * by, item.y + dy * by), went = Math.hypot(there.x - item.x, there.y - item.y); if (went < 1) return { why: `The ${nameOf(item)} can't go further that way: the wall is there.` };
    return { there, moved: `The ${nameOf(item)} stands ${long(went)} ${place.way === "front" ? "further into the room" : place.way === "back" ? "further back" : `further ${place.side.replace(/wards$/, "")}`} now.${went < by - 2 ? " That is as far as the wall lets it." : ""}` };
  }
  if (place.off) {
    const to = place.off === "wall" ? null : target(room, place.off, picked); if (place.off !== "wall" && !to) return no(place.off); const { left, right, top, bottom } = boxOf(item), nearest = [top, room.w - right, room.d - bottom, left], wall = nearest.indexOf(Math.min(...nearest)), [fx, fy] = !to ? [0, 0] : isHole(to) ? wallSpot(room, to.wall, to.at) : [to.x, to.y], gone = to ? [item.x - fx, item.y - fy] : [[0, 1], [-1, 0], [0, -1], [1, 0]][wall], way = Math.abs(gone[0]) > Math.abs(gone[1]) ? [Math.sign(gone[0]), 0] : [0, Math.sign(gone[1]) || 1], by = place.far ?? 2 * FOOT, there = settle(room, item, item.x + way[0] * by, item.y + way[1] * by), went = Math.hypot(there.x - item.x, there.y - item.y);
    return went < 1 ? { why: `The ${nameOf(item)} can't go further away from there: the wall is behind it.` } : { there, moved: `The ${nameOf(item)} stands ${long(went)} further from the ${to ? nameOf(to) : "wall"} now.` };
  }
  if (place.across) {
    const to = target(room, place.across, picked); if (!to) return no(place.across); const words = `across from the ${nameOf(to)}`, wall = ((isHole(to) ? to.wall : Math.round(mod(to.turn) / 90) % 4) + 2) % 4;
    if (!wallish(item) && !isHole(to) && item.kind !== "box") { const [x, y] = spotOf(to, 0, to.d / 2 + 60 + item.d / 2), there = { ...item, x, y, turn: mod(to.turn + 180) }; if (free(room, there)) return { there, words }; } const along = isHole(to) ? to.at : wall % 2 ? to.y : to.x, there = onWall(room, item, wall, along); return there ? { there, words } : blocked(atWall(room, item, wall, along), words);
  }
  if (place.between) { const two = place.between.map(one => target(room, one, picked)), none = two.indexOf(null); if (none >= 0) return no(place.between[none]); const at = two.map(one => isHole(one) ? wallSpot(room, one.wall, one.at) : [one.x, one.y]), there = findSpot(room, item, { at: [(at[0][0] + at[1][0]) / 2, (at[0][1] + at[1][1]) / 2] }), words = `between the ${nameOf(two[0])} and the ${nameOf(two[1])}`; if (!there || Math.hypot(there.x - (at[0][0] + at[1][0]) / 2, there.y - (at[0][1] + at[1][1]) / 2) > 90) return blocked(null, words); return { there, words }; }
  const to = target(room, place.near, picked); if (!to) return no(place.near); if (to.id === item.id) return { why: "That is the same thing twice. Say what it should stand beside." };
  if (place.front && !wallish(item)) { const [x, y] = spotOf(to, 0, to.d / 2 + (flat(item) ? 0 : 45) + item.d / 2), there = { ...item, x, y, turn: to.turn }; if (flat(item) || free(room, there)) return { there: settle(room, there, x, y), words: `in front of the ${nameOf(to)}` }; }
  const at = isHole(to) ? wallSpot(room, to.wall, to.at) : [to.x, to.y], words = `by the ${nameOf(to)}`, there = flat(item) ? settle(room, item, ...at) : findSpot(room, item, { at }); return there && (flat(item) || standsBy({ ...room, items: [...room.items, there] }, there, to.kind)) ? { there, words } : blocked(null, words);
}

/** What lies under a thing now goes to the nearest free place. Undone where one of them finds none. @returns what made way */
function makeWay(room, item, most = 3) {
  const was = room.items.map(({ x, y, turn }) => ({ x, y, turn })), out = [];
  for (let nr = 0; nr <= most; nr++) {
    const hit = troubles(room, item).find(({ kind, a: x, b: y }) => kind === "over" && (x === item || y === item)); if (!hit) return out;
    const other = hit.a === item ? hit.b : hit.a, there = nr < most && !out.includes(other) && findSpot({ ...room, items: room.items.filter(one => one !== other) }, other, { at: [other.x, other.y] }); if (!there) break; Object.assign(other, there); out.push(other);
  }
  for (const [nr, old] of was.entries()) Object.assign(room.items[nr], old); return [];
}
/** goTo, and where only other furniture is in the way, the place it gets once that makes way. */
function standAt(room, item, place, how) {
  const got = goTo(room, item, place, how); if (got.there || place.way || place.off || flat(item)) return got;
  const named = [place.near, place.across, place.beside, ...(place.between ?? [])].filter(to => to?.kind).flatMap(to => meantIn(room, to, how.picked)), bare = goTo({ ...room, items: room.items.filter(one => named.includes(one)) }, item, place, how); if (!bare.there) return place.corner ? goTo(room, item, place, { ...how, loose: true }) : got;
  const tried = JSON.parse(JSON.stringify({ ...room, items: [...room.items, bare.there] })), put = tried.items.at(-1); return makeWay(tried, put).length && !inTheWay({ ...tried, items: tried.items.slice(0, -1) }, put) ? bare : place.corner ? goTo(room, item, place, { ...how, loose: true }) : got;
}

/* ---- Doors and windows ---- */
/** The place on a wall nearest to `along` where no other opening is, and nothing in a door's way if that can be. */
function gapAt(room, hole, wall, along) {
  const long = wallLong(room, wall), w = Math.min(hole.w, long - 10), others = room.holes.filter(one => one.id !== hole.id && one.wall === wall); let best = null;
  for (let at = w / 2; at <= long - w / 2 + .01; at += Math.max(2, (long - w) / 60)) { if (others.some(one => Math.abs(one.at - at) < (one.w + w) / 2 + 4)) continue; const there = { ...hole, wall, w, at: Math.round(at * 10) / 10 }, cost = Math.abs(at - along) + (troubles({ ...room, holes: [there] }).some(({ kind }) => kind === hole.kind) ? 400 : 0); if (!best || cost < best.cost) best = { there, cost }; }
  return best?.there ?? null;
}
function holeTo(room, hole, place, { picked, long }) {
  const on = (wall, along) => { const there = gapAt(room, hole, wall, along); return there ? { there, words: `on the ${WALL[wall]} wall` } : { why: `There is no free place left on the ${WALL[wall]} wall.` }; }, middle = wall => on(wall, wallLong(room, wall) / 2);
  if (place.wall !== undefined) return typeof place.wall === "number" ? middle(place.wall) : place.wall === "across" ? middle((hole.wall + 2) % 4) : (() => { const to = room.holes.findLast(({ kind, id }) => kind === place.wall && id !== hole.id); return to ? on(to.wall, to.at) : { why: `I don't see another ${place.wall} on the plan.` }; })();
  if (place.corner && place.corner !== "any") { const [wall, by] = place.corner; return on(wall, [0, 3].includes(by) ? 0 : wallLong(room, wall)); } if (place.middle) return middle(hole.wall);
  if (place.way) { const way = Array.isArray(place.way) ? place.way : [0, 0], step = way[hole.wall % 2 ? 1 : 0]; if (!step) { const wall = way[0] ? way[0] < 0 ? 3 : 1 : way[1] ? way[1] < 0 ? 0 : 2 : -1; return wall < 0 || wall === hole.wall ? { why: `The ${hole.kind} is in the ${WALL[hole.wall]} wall. Say which wall it belongs to.` } : middle(wall); } const at = Math.max(hole.w / 2, Math.min(wallLong(room, hole.wall) - hole.w / 2, hole.at + step * (place.far ?? FOOT))), went = Math.abs(at - hole.at); return went < 1 ? { why: `The ${hole.kind} is at the end of its wall already.` } : { there: { ...hole, at }, moved: `The ${hole.kind} is ${long(went)} further ${place.side} now.` }; }
  const other = place.across ?? place.near ?? place.off; if (!other || other === "wall") return { why: `Say which wall the ${hole.kind} belongs to, like “on the left wall”.` }; const to = target(room, other, picked); if (!to) return { why: `I don't see ${other.hole ? `a ${other.hole}` : a(other)} on the plan.` };
  const wall = isHole(to) ? to.wall : wallOf(room, to) ?? 0, along = isHole(to) ? to.at : wall % 2 ? to.y : to.x; return place.across ? on((wall + 2) % 4, along) : place.off ? { why: `Say which wall the ${hole.kind} belongs to, like “on the left wall”.` } : on(wall, along);
}

/* ---- Measures ---- */
/** How far it is between two shapes, 0 where they touch. */
function between(one, two) { let best = Infinity; const line = ([px, py], [ax, ay], [bx, by]) => { const long = (bx - ax) ** 2 + (by - ay) ** 2, t = long ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / long)) : 0; return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay)); }; for (const [shape, other] of [[one, two], [two, one]]) for (const part of shape) for (const point of part) for (const side of other) for (let i = 0; i < side.length; i++) best = Math.min(best, line(point, side[i], side[(i + 1) % side.length])); return best; }
const shapeOf = (room, one) => isHole(one) ? [[wallSpot(room, one.wall, one.at - one.w / 2), wallSpot(room, one.wall, one.at + one.w / 2)]] : partsOf(one);
/** What is free on each side of a thing, and what it ends at. */
function sidesOf(room, item, skip = []) {
  const box = boxOf(item), others = room.items.filter(one => one.id !== item.id && !flat(one) && !skip.includes(one.id)).map(one => ({ one, box: boxOf(one) })), over = (from, to, low, high) => Math.min(to, high) - Math.max(from, low) > 1;
  const ways = [["toward the top wall", box.top, ({ box: b }) => over(box.left, box.right, b.left, b.right) && b.bottom <= box.top + 1 ? box.top - b.bottom : null], ["toward the right wall", room.w - box.right, ({ box: b }) => over(box.top, box.bottom, b.top, b.bottom) && b.left >= box.right - 1 ? b.left - box.right : null], ["toward the bottom wall", room.d - box.bottom, ({ box: b }) => over(box.left, box.right, b.left, b.right) && b.top >= box.bottom - 1 ? b.top - box.bottom : null], ["toward the left wall", box.left, ({ box: b }) => over(box.top, box.bottom, b.top, b.bottom) && b.right <= box.left + 1 ? box.left - b.right : null]];
  return ways.map(([where, wall, far]) => { let best = { where, far: Math.max(0, wall), to: null }; for (const other of others) { const gap = far(other); if (gap !== null && gap < best.far) best = { where, far: Math.max(0, gap), to: other.one }; } return best; });
}
const PASS = 76;
/** Seats around a table: [dx, dy, turn] from its middle. */
function seats(table, count, chair) {
  const out = (half, deep = chair.d) => half + deep / 2 - 14; if (table.kind === "round" || Math.abs(table.w - table.d) < 12 && count <= 4) return Array.from({ length: count }, (_, nr) => { const turn = mod(nr * 360 / count), at = turn * Math.PI / 180; return [Math.sin(at) * out(table.w / 2), -Math.cos(at) * out(table.d / 2), turn]; });
  const wide = table.w >= table.d, ends = count < 3 || count === 4 ? 0 : count % 2 ? 1 : 2, side = (count - ends) / 2, long = wide ? table.w : table.d, at = nr => long * ((nr + .5) / side - .5), all = [];
  for (const way of [1, -1]) for (let nr = 0; nr < side; nr++) all.push(wide ? [at(nr), way * out(table.d / 2), way > 0 ? 180 : 0] : [way * out(table.w / 2), at(nr), way > 0 ? 90 : 270]); for (const way of [-1, 1].slice(0, ends)) all.push(wide ? [way * out(table.w / 2), 0, way > 0 ? 90 : 270] : [0, way * out(table.d / 2), way > 0 ? 180 : 0]); return all;
}

/* ---- Doing it ---- */
/**
 * @param room is changed  @param wish from roomReal  @param how { picked, metric, locale }
 * @returns {{ text: string, changed?: boolean, picked?: number|null, kind?: string, ok?: boolean }}
 */
export function doReal(room, wish, how = {}) {
  const long = cm => showLength(cm, how), { picked = null } = how, step = how.metric ? 5 : 2.54, even = cm => Math.round(cm / step) * step, ref = { kind: wish.kind, name: wish.name, plain: wish.plain, hole: wish.hole, on: wish.on, all: wish.all }, own = meantIn(room, ref, picked), beds = room.items.filter(({ kind }) => BEDS.includes(kind) || kind === "bunk"),
    // "Make it a king" with nothing picked: the only bed there.
    all = !own.length && !ref.kind && !ref.hole && BEDS.includes(wish.to?.kind) && beds.length === 1 ? beds : own, one = all.at(-1);
  const none = (what = ref) => ({ ok: false, text: what.hole ? `There is no ${what.hole} on the plan.` : what.kind ? `I don't see ${what.plain ? "a bed" : a(what)} on the plan.` : "Say which thing you mean, like “the bed” or “the desk”." }), kindSaid = item => isHole(item) || item.kind === "box" ? "" : item.kind;
  const stuck = item => { const hit = troubles(room).find(({ kind, a: x, b: y }) => kind !== "window" && (x === item || y === item)); return !hit ? "" : hit.kind === "over" ? ` The ${nameOf(hit.a)} and the ${nameOf(hit.b)} are in the same place now, outlined in red.` : ` The ${nameOf(hit.a)} stands where the door opens now.`; };
  const done = (item, text) => { const way = item && !isHole(item) && !flat(item) ? makeWay(room, item) : []; return { ok: true, changed: true, picked: item?.id ?? null, kind: item ? kindSaid(item) : "", text: `${text}${way.length ? ` ${upper(listed([...new Set(way.map(other => `the ${nameOf(other)}`))]))} made way.` : ""}${item ? stuck(item) : ""}` }; }, along = (came, item) => came ? ` ${BEDS.includes(item.kind) || item.kind === "bunk" ? came > 1 ? "Its nightstands" : "Its nightstand" : came > 1 ? "Its chairs" : "Its chair"} came along.` : "";
  const changeSize = (item, w, d) => { const was = { ...item }, group = withIt(room, item), wall = wallOf(room, item); item.w = w; item.d = d; const [x, y] = wall === null ? [item.x, item.y] : spotOf({ ...was, turn: wall * 90 }, 0, (d - was.d) / 2); Object.assign(item, settle(room, item, x, y)); follow(room, item, was, group); };
  const tooLong = (w, d) => Math.min(w, d) > Math.min(room.w, room.d) + .6 || Math.max(w, d) > Math.max(room.w, room.d) + .6 ? { ok: false, text: `That is larger than the room, which is ${long(room.w)} by ${long(room.d)}.` } : null;
  /** One more thing on the plan, in its place. */
  const bring = ({ kind, name, w, d, h }) => make(room, kind, { ...(w && { w }), ...(d && { d }), ...(h && { h }), ...(name && { name }) });
  const full = () => room.items.length >= MOST_THINGS ? { ok: false, text: `Up to ${MOST_THINGS} things fit on one plan. Take something out first.` } : null;

  if (wish.real === "ask") return answer(room, wish, { ...how, long, picked, none });
  if (wish.real === "size") {
    if (!one) return none(); const size = wish.size, limits = value => value >= 10 && value <= 1000;
    if (isHole(one)) { const least = 30, most = wallLong(room, one.wall), by = { bigger: 1, larger: 1, wider: 1, longer: 1, smaller: -1, narrower: -1, shorter: -1 }[wish.grow] ?? 0, w = size ? size.pair?.[0] ?? size.w ?? size.long : one.w + by * (wish.far ?? HALF_FOOT); if (!w) return { ok: false, text: `On this plan a ${one.kind} only has a width.` }; if (w < least || w > most) return { ok: false, text: `A ${one.kind} there can be from ${long(least)} to ${long(most)} wide.` }; one.w = Math.round(w * 10) / 10; one.at = Math.max(w / 2, Math.min(most - w / 2, one.at)); return done(one, `The ${one.kind} is ${long(one.w)} wide now.`); }
    if (wish.grow && !wish.far && /^(?:bigger|larger|smaller|wider|narrower)$/.test(wish.grow) && BEDS.includes(one.kind)) { const to = BEDS[BEDS.indexOf(one.kind) + (/^(?:bigger|larger|wider)$/.test(wish.grow) ? 1 : -1)]; return to ? doReal(room, { real: "become", to: { kind: to } }, { ...how, picked: one.id }) : { ok: false, text: `The ${nameOf(one)} is the ${/^(?:bigger|larger|wider)$/.test(wish.grow) ? "largest" : "smallest"} usual size. Give it its size in numbers, like “the bed is ${long(THINGS[one.kind].w)} by ${long(THINGS[one.kind].d)}”.` }; }
    for (const item of all) {
      const deep = THINGS[item.kind].d > THINGS[item.kind].w && item.kind !== "box" || item.kind === "box" && item.d > item.w; let { w, d } = item;
      if (size) { if (size.pair) { const [low, high] = [...size.pair].sort((x, y) => x - y); [w, d] = deep ? [low, high] : [high, low]; } else { w = size.w ?? (size.long && !deep ? size.long : w); d = size.d ?? (size.long && deep ? size.long : d); if (size.h && !size.w && !size.d && !size.long) { if (size.h > 300) return { ok: false, text: "That is higher than a room." }; item.h = size.h; return done(item, `The ${nameOf(item)} is ${long(item.h)} high now. You see that in 3D.`); } } }
      else { const grows = { wider: [1, 0], narrower: [-1, 0], deeper: [0, 1], shallower: [0, -1], longer: deep ? [0, 1] : [1, 0], shorter: deep ? [0, -1] : [-1, 0], bigger: [1, 1], larger: [1, 1], smaller: [-1, -1] }[wish.grow], more = (now, way) => !way ? now : wish.far ? now + way * wish.far : /^(?:bigger|larger|smaller)$/.test(wish.grow) ? even(now * (way > 0 ? 1.15 : 1 / 1.15)) : now + way * HALF_FOOT; w = more(w, grows[0]); d = more(d, grows[1]); }
      if (!limits(w) || !limits(d)) return { ok: false, text: "That is no size for a piece of furniture. Say it like “the desk is 60 by 30 inches”." }; const no = tooLong(w, d); if (no) return no; changeSize(item, Math.round(w * 10) / 10, Math.round(d * 10) / 10);
    }
    return done(one, all.length > 1 ? `Each ${nameOf(one)} is ${long(one.w)} by ${long(one.d)} now.` : `The ${nameOf(one)} is ${long(one.w)} by ${long(one.d)} now.`);
  }
  if (wish.real === "become") {
    if (!one) return none(); if (isHole(one)) return none({}); const usual = THINGS[wish.to.kind], w = wish.to.w ?? usual.w, d = wish.to.d ?? usual.d, old = nameOf(one); if (one.kind === wish.to.kind && one.name === wish.to.name && Math.abs(one.w - w) < 1) return { ok: true, kind: one.kind, picked: one.id, text: `It is ${a(one)} already, ${long(one.w)} by ${long(one.d)}.` }; const no = tooLong(w, d); if (no) return no;
    for (const item of all) { const was = { ...item }, group = withIt(room, item); item.kind = wish.to.kind; item.h = wish.to.h ?? usual.h; if (wish.to.name) item.name = wish.to.name; else delete item.name; const wall = wallOf(room, was), turn = wall === null ? item.turn : wall * 90; item.w = w; item.d = d; const [x, y] = wall === null ? [item.x, item.y] : spotOf({ ...was, turn }, 0, (d - was.d) / 2); Object.assign(item, settle(room, item, x, y)); follow(room, item, was, group); }
    tidy(room); if (nameOf(one) === old) return done(one, `The ${old} is ${long(one.w)} by ${long(one.d)} now.`); return done(one, `${upper(many(one, all.length))} ${all.length > 1 ? "stand" : "stands"} there now in place of the ${old}${all.length > 1 ? "s" : ""}, ${long(one.w)} by ${long(one.d)}.`);
  }
  if (wish.real === "trade") {
    const x = target(room, wish.a, picked), y = target(room, wish.b, picked); if (!x) return none(wish.a); if (!y) return none(wish.b); if (x === y || isHole(x) || isHole(y)) return { ok: false, text: "Say two things that should change places, like “swap the bed and the desk”." };
    const was = [{ ...x }, { ...y }], groups = [withIt(room, x).filter(({ one: with_ }) => with_ !== y), withIt(room, y).filter(({ one: with_ }) => with_ !== x)], backs = wallish(x) && wallish(y), stand = (item, to) => { const [px, py] = backs ? spotOf(to, 0, (item.d - to.d) / 2) : [to.x, to.y]; Object.assign(item, { turn: to.turn }); Object.assign(item, settle(room, item, px, py)); };
    stand(x, was[1]); stand(y, was[0]); follow(room, x, was[0], groups[0]); follow(room, y, was[1], groups[1]); return done(x, `The ${nameOf(x)} and the ${nameOf(y)} have changed places.`);
  }
  if (wish.real === "away") {
    if (!all.length) return none(); const ids = all.map(({ id }) => id); room.items = room.items.filter(({ id }) => !ids.includes(id)); room.holes = room.holes.filter(({ id }) => !ids.includes(id)); const left = isHole(one) ? room.holes.filter(({ kind }) => kind === one.kind).length : room.items.filter(item => item.kind === one.kind && item.name === one.name).length;
    return { ...done(null, all.length > 1 ? `${all.length === 2 ? "Both" : `All ${all.length}`} ${many(one, 2).replace(/^2 /, "")} are out.` : left ? `One ${nameOf(one)} is out. ${upper(many(one, left))} ${left > 1 ? "are" : "is"} still there.` : `The ${nameOf(one)} is out.`), kind: "" };
  }
  if (wish.real === "empty") {
    const stay = (wish.but ?? []).map(to => [to, meantIn(room, { ...to, all: true }, picked)]), lacks = stay.find(([, found]) => !found.length); if (lacks) return none(lacks[0]); const keep = stay.flatMap(([, found]) => found); if (room.items.length === keep.length) return { ok: true, text: keep.length ? "Nothing else is in the room." : "The room is empty already." };
    room.items = room.items.filter(item => keep.includes(item)); return done(null, keep.length ? `Everything else is out. Still there: ${listed([...new Set(keep.map(nameOf))].map(name => `the ${name}`))}.` : "The room is empty now. “Undo that” brings everything back.");
  }
  if (wish.real === "turn") {
    if (!one) return none(); if (isHole(one)) return none({}); if (wish.face) { const to = target(room, wish.face, picked); if (!to) return none(wish.face); // A window is faced where it looks to its wall.
    const toward = isHole(to) ? [[0, -1], [1, 0], [0, 1], [-1, 0]][to.wall] : [to.x - one.x, to.y - one.y], turn = [0, 90, 180, 270].map(way => { const [x, y] = front({ turn: way }); return [x * toward[0] + y * toward[1], way]; }).sort((x, y) => y[0] - x[0])[0][1]; if (turn === mod(one.turn)) return { ok: true, kind: one.kind, picked: one.id, text: `The ${nameOf(one)} faces the ${nameOf(to)} already.` }; const was = { ...one }, group = withIt(room, one); Object.assign(one, settle(room, { ...one, turn }, one.x, one.y)); follow(room, one, was, group); return done(one, `The ${nameOf(one)} faces the ${nameOf(to)} now.`); }
    for (const item of all) { const was = { ...item }, group = withIt(room, item); Object.assign(item, settle(room, { ...item, turn: mod(item.turn + wish.by) }, item.x, item.y)); follow(room, item, was, group); } return done(one, all.length > 1 ? `The ${many(one, 2).replace(/^2 /, "")} are turned.` : `The ${nameOf(one)} is turned.`);
  }
  if (wish.real === "move") {
    if (!one) return none(); if (isHole(one)) { const { there, why, words, moved } = holeTo(room, one, wish.place, { picked, long }); if (!there) return { ok: false, text: why }; const same = there.wall === one.wall && Math.abs(there.at - one.at) < 1; Object.assign(one, there); return same ? { ok: true, picked: one.id, kind: "", text: `The ${one.kind} is ${words ?? "there"} already.` } : done(one, moved ?? `The ${one.kind} is ${words} now.`); }
    if (wish.place.near?.kind && !wish.place.near.hole && !meantIn(room, wish.place.near, picked).length) return none(wish.place.near); const group = withIt(room, one).filter(({ one: with_ }) => !(wish.place.between ?? [wish.place.near ?? wish.place.across ?? wish.place.beside ?? wish.place.off]).some(to => to?.kind && meantIn(room, to, picked).includes(with_))), was = { ...one }, ids = new Set([one.id, ...group.map(({ one: { id } }) => id)]), rest = { ...room, items: room.items.filter(({ id }) => !ids.has(id)) };
    const { there, why, words, moved } = standAt(rest, one, wish.place, { picked, long }); if (!there) return { ok: false, kind: one.kind, picked: one.id, text: why }; if (Math.hypot(there.x - was.x, there.y - was.y) < 1 && mod(there.turn) === mod(was.turn)) return { ok: true, kind: one.kind, picked: one.id, text: `The ${nameOf(one)} stands ${words} already.` };
    Object.assign(one, there, { x: Math.round(there.x * 10) / 10, y: Math.round(there.y * 10) / 10 }); const came = follow(room, one, was, group); return done(one, `${moved ?? `The ${nameOf(one)} stands ${words} now.`}${along(came, one)}`);
  }
  if (wish.real === "add") {
    const no = full(); if (no) return no; const { thing } = wish, old = thing.many < 2 && !thing.extra && how.sample ? sampleFor(room, thing.kind, how.sample) : null;
    // What only came with the room goes there itself, or makes room for what was asked for.
    if (old?.kind === thing.kind && !thing.w && !thing.d) return doReal(room, { real: "move", place: wish.place }, { ...how, picked: old.id }); if (old) room.items = room.items.filter(one => one !== old);
    const item = bring(thing), first = goTo(room, item, wish.place, { picked, long }), same = first.hit?.kind === "over" && [first.hit.a, first.hit.b].find(({ id }) => id !== item.id); if (same?.kind === thing.kind && same.name === thing.name && thing.many < 2 && !thing.extra) return { ok: true, kind: kindSaid(same), picked: same.id, text: `There is ${a(same)} in that place already. Say “add another ${nameOf(same)}” for one more.` };
    const { there, why, words } = standAt(room, item, wish.place, { picked, long }); if (!there) return { ok: false, text: why.replace(/,? so I left (?:it|the .+) where it was\.$/, ", so I did not put it in.") };
    const put = [{ ...there }]; room.items.push(put[0]); for (let nr = 1; nr < Math.min(thing.many, MOST_THINGS - room.items.length + 1); nr++) { const more = goTo(room, bring(thing), wish.place, { picked, long }).there; if (!more) break; put.push({ ...more }); room.items.push(put.at(-1)); } tidy(room); return done(put.at(-1), `${upper(many(item, put.length))} ${put.length > 1 ? "stand" : "stands"} ${words} now.${put.length < thing.many ? " There was no place for more." : ""}${thing.name ? usual(item, long) : ""}`);
  }
  if (wish.real === "copy") { if (!one) return none(); const no = full(); if (no) return no; const { id, x, y, turn, ...same } = one, item = make(room, one.kind, same), there = findSpot(room, item, { at: [one.x, one.y] }); void id; void x; void y; void turn; if (!there) return { ok: false, text: `There is no free place for another ${nameOf(one)}.` }; room.items.push(there); tidy(room); return done(there, `There ${meantIn(room, { kind: one.kind, name: one.name, all: true }).length > 1 ? `are ${many(one, meantIn(room, { kind: one.kind, name: one.name, all: true }).length)}` : `is ${a(one)}`} now.`); }
  if (wish.real === "sides") {
    const base = target(room, wish.to, picked); if (!base) return none(wish.to); if (isHole(base)) return none({}); const group = withIt(room, base).filter(({ one: with_ }) => with_.kind === wish.thing.kind).map(({ one: with_ }) => with_), table = TABLES.includes(base.kind) && !wish.ends && ["chair", "officechair", "box"].includes(wish.thing.kind); room.items = room.items.filter(item => !group.includes(item)); let put = [];
    for (const way of [-1, 1]) { const item = bring(wish.thing), sit = ["chair", "officechair", "armchair"].includes(item.kind), seat = sit ? item.d : item.w, at = table ? [0, way * (base.d / 2 + item.d / 2 - (sit ? 14 : -4)), way > 0 ? 180 : 0] : [way * (base.w / 2 + seat / 2 + (sit && TABLES.includes(base.kind) ? -14 : 4)), sit ? 0 : item.d / 2 - base.d / 2, sit ? way > 0 ? 90 : 270 : 0]; let got = null; for (let more = 0; more <= (sit ? 0 : 72) && !got; more += 6) got = next(room, base, item.kind, at[0] + (table ? 0 : way * more), at[1] + (table ? way * more : 0), at[2], { ...item, id: item.id }); if (got) put.push(got); }
    if (!put.length) { room.items.push(...group); tidy(room); return { ok: false, text: `There is no free place beside the ${nameOf(base)} for ${a(wish.thing)}.` }; } tidy(room); return done(put.at(-1), put.length > 1 ? `${upper(a(wish.thing))} stands on each ${wish.ends ? "end" : "side"} of the ${nameOf(base)} now.` : `There is only room for one ${nameOf(wish.thing)} beside the ${nameOf(base)}, so I put in one.`);
  }
  if (wish.real === "around") {
    const base = target(room, wish.to, picked); if (!base) return none(wish.to); if (isHole(base)) return none({}); const extra = wish.thing.extra, kind = wish.thing.kind === "chair" && wish.all ? kindIn(room, "chair") : wish.thing.kind, old = wish.all ? room.items.filter(item => item.kind === kind) : extra ? [] : withIt(room, base).filter(({ one: with_ }) => ["chair", "officechair"].includes(with_.kind)).map(({ one: with_ }) => with_), count = Math.min(12, wish.all ? old.length : wish.thing.many); if (!count) return none(wish.thing); room.items = room.items.filter(item => !old.includes(item));
    const item = wish.all ? { ...old[0] } : bring(wish.thing), put = seats(base, count, item).map(([dx, dy, turn]) => next(room, base, item.kind, dx, dy, turn, { w: item.w, d: item.d, h: item.h, ...(item.name && { name: item.name }) })).filter(Boolean); if (!put.length) { room.items.push(...old); tidy(room); return { ok: false, text: `There is no free place around the ${nameOf(base)}.` }; } tidy(room); return done(put.at(-1), `${upper(many(item, put.length))} ${put.length > 1 ? "stand" : "stands"} around the ${nameOf(base)} now.${put.length < count ? " There was no place for more." : ""}`);
  }
  if (wish.real === "open") {
    if (room.holes.length + wish.many > 12) return { ok: false, text: "No more doors and windows fit on one plan." }; let last = null, words = "";
    for (let nr = 0; nr < wish.many; nr++) { const taken = wall => room.holes.filter(hole => hole.wall === wall).length, hole = { id: Math.max(0, ...room.items.concat(room.holes).map(({ id }) => id)) + 1, kind: wish.hole, wall: 0, w: wish.hole === "door" ? wish.wide ? 152 : 81 : wish.wide ? 183 : 122, at: 0, ...(wish.hole === "door" && { hinge: "start" }) }; if (wish.place?.middle) return { ok: false, text: `Say which wall the ${wish.hole} belongs to, like “on the left wall”.` }; const walls = [0, 1, 2, 3].sort((x, y) => taken(x) - taken(y) || [0, 2, 3, 1][x] - [0, 2, 3, 1][y]), quiet = wall => { const there = gapAt(room, hole, wall, wallLong(room, wall) / 2); return there && !troubles({ ...room, holes: [there] }).some(({ kind }) => kind !== "over"); }, got = holeTo(room, hole, wish.place ?? { wall: walls.find(quiet) ?? walls[0] }, { picked, long }); if (!got.there) { if (last) break; return { ok: false, text: got.why }; } last = got.there; words = got.words; room.holes.push(last); }
    return done(last, `There is ${wish.many > 1 ? `another ${wish.hole}` : `a ${wish.hole}`} ${words} now, ${long(last.w)} wide.${wish.place ? "" : ` Say “move the ${wish.hole} to the left wall” if it belongs somewhere else.`}`);
  }
  if (wish.real === "hinge") { const door = room.holes.findLast(({ kind }) => kind === "door"); if (!door) return none({ hole: "door" }); door.hinge = door.hinge === "end" ? "start" : "end"; return done(door, "The door opens from its other side now."); }
  if (wish.real === "grow") { const by = wish.far ?? FOOT, w = room.w + wish.w * by, d = room.d + wish.d * by; if ([w, d].some(n => n < SMALLEST || n > LARGEST)) return { ok: false, text: `A room can be from ${long(SMALLEST)} to ${long(LARGEST)} wide.` }; return { ok: true, resize: [Math.round(w * 10) / 10, Math.round(d * 10) / 10], text: `The room is ${long(w)} by ${long(d)} now.` }; }
  if (wish.real === "cant") return { ok: false, text: { shape: "I can only draw rooms with four straight walls. For an L-shaped one, plan its larger part, or each part as a room of its own.", name: "Rooms here go by what they are, like Bedroom and Bedroom 2. I can't give them another name.", color: "The plan shows sizes and places only, so walls and floors have no colors of their own here." }[wish.what] };
  return { ok: false, text: "" };
}
const usual = (item, long) => ` I took a usual size, ${long(item.w)} by ${long(item.d)}. Say “the ${nameOf(item)} is …” with yours.`;
/** What she says after an unlisted thing came onto the plan: its size is only a usual one. */
export const usualSize = (item, how) => usual(item, cm => showLength(cm, how));

/* ---- Questions ---- */
function answer(room, { what, a: ref, b, walk, usual: general }, { long, picked, none, metric, locale }) {
  const solid = room.items.filter(item => !flat(item)), [one] = ref ? meantIn(room, { ...ref, all: false }, picked) : [], same = { ok: true, kind: one && !isHole(one) ? one.kind : "", picked: one?.id ?? picked };
  if (what === "space") { const used = solid.reduce((sum, item) => sum + item.w * item.d, 0), how = { metric, locale }; return { ...same, text: `${showArea(Math.max(0, room.w * room.d - used), how)} of the ${showArea(room.w * room.d, how)} are free${solid.length ? ", with everything that stands there now" : ""}.` }; }
  if (what === "way") {
    const all = troubles(room), lines = all.slice(0, 3).map(({ kind, a: x, b: y }) => kind === "over" ? `The ${nameOf(x)} and the ${nameOf(y)} are in the same place.` : kind === "door" ? `The ${nameOf(x)} stands where the door opens.` : `The ${nameOf(x)} covers part of the window.`);
    return { ...same, text: lines.length ? `${lines.join(" ")}${all.length > 3 ? ` And ${all.length - 3} more like that.` : ""}` : !solid.length ? "Nothing is in the way. The room is still empty." : `Nothing is in the way. Everything has its place${room.holes.some(({ kind }) => kind === "door") ? ", and the door can open" : ""}.` };
  }
  if (what === "walk") {
    let least = null; for (const [nr, x] of solid.entries()) { for (const y of solid.slice(nr + 1)) { const gap = between(partsOf(x), partsOf(y)); if (gap > 20 && gap < (least?.gap ?? PASS)) least = { gap, text: `between the ${nameOf(x)} and the ${nameOf(y)}` }; } for (const { far, to } of sidesOf(room, x)) if (!to && far > 20 && far < (least?.gap ?? PASS)) least = { gap: far, text: `between the ${nameOf(x)} and the wall` }; }
    return { ...same, text: !solid.length ? "Yes. The room is still empty." : least ? `The tightest place is ${long(least.gap)}, ${least.text}. About ${long(PASS)} is easy to walk through.` : `Yes. Between the things that stand apart there is ${long(PASS)} or more, which is easy to walk through.` };
  }
  if (what === "where") {
    const wanted = one ?? make(room, ref.kind, { ...(ref.w && { w: ref.w }), ...(ref.d && { d: ref.d }), ...(ref.h && { h: ref.h }), ...(ref.name && { name: ref.name }) }), rest = { ...room, items: room.items.filter(item => item !== one) }, spot = findSpot(rest, wanted, { onWall: ref.wall === true }); if (!spot) return { ...same, ok: false, text: `I find no free place for ${a(wanted)}, ${long(wanted.w)} by ${long(wanted.d)}. Take something out, or make it smaller.` };
    const wall = wallOf(rest, spot), where = wall === null ? "in the middle of the room" : `on the ${WALL[wall]} wall`; if (one && Math.hypot(spot.x - one.x, spot.y - one.y) < 20) return { ...same, text: `It stands in a good place already, ${where}, with nothing in its way.` };
    return { ...same, kind: wanted.kind, text: `${upper(where)}: there it has its place and nothing is in the way. Say “${one ? `put the ${nameOf(wanted)}` : `add ${a(wanted)}`} ${where}” and I will do it.` };
  }
  const unknown = !one && ref && ref.kind && (general || what === "door"); if (!one && !unknown) return none(ref); const thing = one ?? { ...THINGS[ref.kind], ...ref, name: ref.name ?? THINGS[ref.kind].name };
  if (what === "size") return { ...same, text: isHole(thing) ? `The ${thing.kind} is ${long(thing.w)} wide.` : `${one ? `The ${nameOf(thing)}` : `A usual ${nameOf(thing)}`} is ${long(thing.w)} wide, ${long(thing.d)} deep and ${long(thing.h)} high${one ? "" : ". It is not on the plan"}.` };
  if (what === "door") { const door = room.holes.findLast(({ kind }) => kind === "door"); if (!door) return none({ hole: "door" }); const least = Math.min(thing.w, thing.d, thing.h); return { ...same, text: BEDS.includes(thing.kind) || ["bunk", "crib"].includes(thing.kind) ? `The door on the plan is ${long(door.w)} wide. ${upper(a(thing))} is carried in as parts, so measure the longest one and the turn in the hallway.` : least < door.w - 3 ? `It should go through: the door on the plan is ${long(door.w)} wide, and the narrowest measure of the ${nameOf(thing)} is ${long(least)}, so it may have to be tipped. The plan doesn't know the hallway and the turn into the room, so measure those.` : `Not as it is: the door on the plan is ${long(door.w)} wide, and even the narrowest measure of the ${nameOf(thing)} is ${long(least)}.` }; }
  if (isHole(thing)) return { ok: false, text: "Ask that about a piece of furniture." };
  if (what === "far") { const to = target(room, b, picked); if (!to) return none(b); const gap = between(shapeOf(room, one), shapeOf(room, to)), name = `the ${nameOf(one)} and the ${nameOf(to)}`; return { ...same, text: troubles(room).some(hit => hit.kind === "over" && [hit.a, hit.b].includes(one) && [hit.a, hit.b].includes(to)) || gap < 1 ? `${upper(name)} touch.` : `There is ${long(gap)} between ${name}.` }; }
  const own = withIt(room, one).filter(({ one: with_ }) => !flat(with_)).map(({ one: with_ }) => with_.id), sides = sidesOf(room, one, own), open = sides.filter(({ far }) => far > 3), least = open.length ? Math.min(...open.map(({ far }) => far)) : 0, told = open.map(({ where, far, to }) => `${long(far)} ${where}${to ? ` up to the ${nameOf(to)}` : ""}`);
  return { ...same, text: !told.length ? `There is no free floor beside the ${nameOf(one)}.` : `${walk ? least >= PASS ? "Yes. " : "It is tight. " : ""}Around the ${nameOf(one)} there is ${told.length < 2 ? told[0] : `${told.slice(0, -1).join("; ")}; and ${told.at(-1)}`}${own.length ? `, not counting ${BEDS.includes(one.kind) || one.kind === "bunk" ? "the nightstands" : "the chairs"}` : ""}.${walk ? ` About ${long(PASS)} is easy to walk through.` : ""}` };
}

/** Puts several things into a bare room, so "will two twin beds fit" is tried and not guessed. @returns {{ room, left }} `left` has no place */
export function packs(room, things) {
  const all = things.flatMap(one => Array.from({ length: Math.min(12, one.many) }, () => one)), area = one => (one.w ?? THINGS[one.kind].w) * (one.d ?? THINGS[one.kind].d), sorted = [...all].sort((x, y) => area(y) - area(x)); let best = null;
  for (const order of [all, sorted]) for (const corner of [false, true]) { const tried = { ...room, items: [] }, left = []; for (const one of order) { const item = make(tried, one.kind, { ...(one.w && { w: one.w }), ...(one.d && { d: one.d }), ...(one.h && { h: one.h }), ...(one.name && { name: one.name }) }), there = flat(item) ? settle(tried, { ...item, turn: item.w > tried.w ? 90 : 0 }, tried.w / 2, tried.d / 2) : findSpot(tried, item, { corner: corner && wallish(item), onWall: one.wall === true }); if (there) tried.items.push(there); else left.push(one); } if (!best || left.length < best.left.length) best = { room: tried, left }; if (!best.left.length) break; }
  tidy(best.room); return best;
}
