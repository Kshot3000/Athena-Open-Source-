/**
 * PLACES-1: the real places that come with Athena, and how an owner asks for
 * them. No drawing. Each was captured by walking round with a camera; see
 * ui/vendor/places/LICENSE.
 */
const place = (id, name, about, tell, light) => Object.freeze({ id, name, about, tell, light });
export const PLACES = Object.freeze([
  place("garden", "The old car in the garden", "A rusted Volkswagen Beetle parked among the potted trees of a plant nursery.", "This is a real plant nursery, with an old Volkswagen Beetle left among the pots. Look for the peace sign on its side.", "#9fd8d0"),
  place("woods", "A clearing in the woods", "Late sun coming through tall trees, onto a floor of fallen leaves.", "This is a real clearing in the woods, late in the day. The light you see is the light that fell there.", "#e6c07a"),
  place("leaves", "Autumn leaves", "A great boulder on the grass, with yellow maple leaves all around it.", "This is a real lawn in autumn. Every leaf lies where it fell on the day it was captured.", "#f0b24a"),
]);
export const placeById = id => PLACES.find(p => p.id === id) ?? null;
export const CREDIT = "Captured by loopce, CC BY 4.0. Made smaller for Athena.";
export const SCANS = Object.freeze(["ply", "spz", "splat", "ksplat", "sog"]);

/** The kind of a scan file by its name, or null. */
export function scanKind(name) { const end = /\.([a-z]+)$/i.exec(String(name ?? ""))?.[1].toLowerCase(); return SCANS.includes(end) ? end : null; }
/** Why a file can't be opened, in words for its owner, or null. */
export function scanProblem({ name, size }, limit) {
  if (!scanKind(name)) return `Athena opens 3D scans saved as ${SCANS.map(s => `.${s}`).join(", ").replace(/, ([^,]+)$/, " or $1")}.`;
  if (!size) return "That file is empty.";
  return size > limit ? `That scan is ${Math.round(size / 1e6)} MB. The most this device can open is ${Math.round(limit / 1e6)} MB.` : null;
}
/** Most scanning apps save .spz standing up; the other kinds hang upside down. */
export const startsUpsideDown = name => scanKind(name) !== "spz";
/** { up, height } of the widest flat thing in a scan, near enough to level; the same points always give the same answer. */
export function floorOf(points) {
  const { middle, scale } = frameScan(points), near = points.map(p => p.map((n, k) => (n - middle[k]) * scale)).filter(p => Math.hypot(...p) < 4).slice(0, 2500); let seed = 7, best = { up: [0, 1, 0], height: null }, most = near.length * 0.12;
  const pick = () => near[(seed = seed * 16807 % 2147483647) % near.length]; if (near.length < 50) return best;
  for (let i = 0; i < 400; i++) {
    const [p, q, r] = [pick(), pick(), pick()], u = q.map((n, k) => n - p[k]), v = r.map((n, k) => n - p[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n); if (long < 0.05) continue;
    const up = n.map(m => m / long * Math.sign(n[1] || 1)); if (up[1] < 0.6) continue; const far = up[0] * p[0] + up[1] * p[1] + up[2] * p[2]; let on = 0; for (const s of near) if (Math.abs(up[0] * s[0] + up[1] * s[1] + up[2] * s[2] - far) < 0.05) on++;
    if (on > most) { most = on; best = { up, height: far / scale + up.reduce((sum, m, k) => sum + m * middle[k], 0) }; }
  }
  return best;
}
/** Middle, scale and floor for a scan of unknown size, from some of its points. */
export function frameScan(points) {
  if (!points.length) return { middle: [0, 0, 0], scale: 1, ground: -1 };
  const at = (k, part) => { const row = points.map(p => p[k]).sort((a, b) => a - b); return row[Math.min(row.length - 1, Math.floor(part * row.length))]; };
  const middle = [0, 1, 2].map(k => at(k, 0.5)), reach = Math.max(...[0, 1, 2].map(k => at(k, 0.75) - at(k, 0.25))) || 1, scale = 3 / reach; return { middle, scale, ground: (at(1, 0.05) - middle[1]) * scale };
}

/** Where to stand to see the middle with the least in the way. points: [x, y, z, half width], already in the view's own size. */
export function clearView(points, height, away = 2.6) {
  let best = null; const near = points.filter(p => Math.hypot(p[0], p[2]) < away + 1.5);
  for (let i = 0; i < 24; i++) {
    const turn = i / 24 * Math.PI * 2, eye = [Math.sin(turn) * away, height, Math.cos(turn) * away], long = Math.hypot(...eye), way = eye.map(n => -n / long); let block = 0;
    for (const p of near) { const to = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], along = to[0] * way[0] + to[1] * way[1] + to[2] * way[2]; if (along < -0.3 || along > long - 0.8) continue; const aside = Math.sqrt(Math.max(0, to[0] ** 2 + to[1] ** 2 + to[2] ** 2 - along * along)), room = 0.12 + Math.max(0, along) * 0.35 + p[3]; if (aside < room) block += Math.min(1, 0.05 + p[3] * 4) / (0.4 + Math.max(0, along)); }
    if (!best || block < best.block - 1e-9) best = { eye, block };
  }
  return best.eye;
}

const NAMED = [["garden", /^(?:nursery|garden|old car(?: in the garden)?|old beetle|beetle in the garden)$/], ["woods", /^(?:woods|forest|clearing(?: in the woods)?|trees)$/], ["leaves", /^(?:autumn leaves|fall leaves|leaves|boulder)$/]];
/** { place } or { scan: true } for a request to go somewhere real, else null. */
export function parsePlacesRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 100 || /[\n\r]/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[’]/g, "'").replace(/[?!.\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we) )?(?:please )?/, "").replace(/ (?:please|now|with me)$/, "");
  if (/^\/places$/.test(text) || /^(?:show me|open|explore|visit|take me to|walk (?:me )?through|let's (?:visit|explore|walk through)) (?:a |some |the )?real places?(?: in 3d)?$/.test(text) || /^(?:let's go|take me|go|come) (?:for|on) a walk(?: outside)?$/.test(text)) return { place: null };
  if (/^(?:open|show me|view|load|look at) (?:a |my |one of my )?(?:3d (?:scan|capture|splat)|gaussian splat|splat|scaniverse scan|polycam scan)s?$/.test(text)) return { place: null, scan: true };
  const go = /^(?:let's go (?:for a walk )?(?:to|in|into)|take me (?:for a walk )?(?:to|in|into)|go for a walk in|walk (?:me )?(?:through|in|around)|show me|\/places) (?:the |a )?(.{3,32})$/.exec(text)?.[1]; if (!go) return null;
  const found = NAMED.find(([, pattern]) => pattern.test(go))?.[0]; return found && !(found !== "woods" && /^(?:garden|leaves|boulder)$/.test(go) && /^show me/.test(text)) ? { place: found } : null;
}
export function placesAnswer({ place: id = null, scan = false } = {}) {
  if (scan) return "Choose a scan from this device and I'll open it. It stays here.";
  return (placeById(id) ?? PLACES[0]).tell;
}
