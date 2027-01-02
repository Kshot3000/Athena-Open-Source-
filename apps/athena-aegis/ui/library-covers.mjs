/**
 * LIBRARY-COVERS-1: a picture for the cover of a free book, drawn here.
 *
 * The free books come without covers. Each kind of book has a place of its own,
 * such as a ship at sea for adventure and a castle for ghosts, and the number of
 * the book decides how it looks: the same book always looks the same, and two
 * novels side by side do not. Only numbers go into a picture, no words of a book.
 */
const NS = "http://www.w3.org/2000/svg", W = 200, H = 300;

/** The same row of numbers from 0 to 1 for the same name, every time. */
export function chanceFrom(name) {
  let seed = 2166136261; for (const letter of String(name)) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619) >>> 0;
  return () => { seed = seed + 0x6d2b79f5 >>> 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
let serial = 0; const n = value => Number(value.toFixed(1));

// ---- Shapes, each a path and the depth it lies at: 0 is far and pale, 3 is near and dark. "light" is lamp and moon light. ----
const poly = points => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;
const box = (x, y, w, h) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
const circle = (x, y, r) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;
const oval = (x, y, a, b) => `M${n(x - a)} ${n(y)}a${n(a)} ${n(b)} 0 1 0 ${n(2 * a)} 0a${n(a)} ${n(b)} 0 1 0 ${n(-2 * a)} 0z`;
/** A soft line of hills from edge to edge, down to the bottom. */
function hills(any, y, high, waves = 2) {
  const step = W / waves / 2; let path = `M0 ${H}V${n(y + (any() - 0.5) * high)}`;
  for (let i = 0, side = any() > 0.5 ? 1 : -1; i < waves * 2; i++, side = -side) path += `q${n(step / 2)} ${n(side * high * (0.5 + any() * 0.6))} ${n(step)} ${n((any() - 0.5) * high * 0.35)}`;
  return `${path}V${H}Z`;
}
function peaks(any, y, high, many) {
  const points = [[0, H], [0, y + high * 0.6]]; for (let i = 0; i < many; i++) { const x = (i + 0.3 + any() * 0.4) * W / many; points.push([x, y + any() * high * 0.35], [(i + 1) * W / many, y + high * (0.55 + any() * 0.35)]); }
  return poly([...points, [W, H]]);
}
const waves = y => `M0 ${n(y)}${"q8.3 -7 16.7 0t16.7 0".repeat(6)}V${H}H0Z`;
const pine = (x, y, h) => poly([[x, y - h], [x + h * 0.17, y - h * 0.55], [x + h * 0.09, y - h * 0.55], [x + h * 0.24, y - h * 0.12], [x + h * 0.03, y - h * 0.12], [x + h * 0.03, y + 6], [x - h * 0.03, y + 6], [x - h * 0.03, y - h * 0.12], [x - h * 0.24, y - h * 0.12], [x - h * 0.09, y - h * 0.55], [x - h * 0.17, y - h * 0.55]]);
/** Houses or towers from edge to edge, and the windows that are lit. */
function town(any, y, high, wide) {
  let walls = "", lamps = ""; for (let x = -4; x < W;) { const w = wide * (0.7 + any() * 0.7), top = y - high * (0.35 + any() * 0.65); walls += any() > 0.6 ? poly([[x, H], [x, top], [x + w / 2, top - w * 0.55], [x + w, top], [x + w, H]]) : box(x, top, w, H - top); for (let row = top + 8; row < y + 34; row += 13) for (let at = x + 5; at < x + w - 7; at += 9) if (any() > 0.66) lamps += box(at, row, 3.6, 5.5); x += w + (any() > 0.7 ? 3 : 0); }
  return [walls, lamps];
}
function temple(x, y, w) {
  const h = w * 0.46, many = 6, gap = w * 0.86 / (many - 1); let path = poly([[x - w / 2 - 4, y - h], [x, y - h - w * 0.17], [x + w / 2 + 4, y - h]]) + box(x - w / 2, y - h + 2, w, w * 0.05) + box(x - w / 2 - 5, y, w + 10, 6) + box(x - w / 2 - 10, y + 6, w + 20, 8);
  for (let i = 0; i < many; i++) path += box(x - w * 0.43 + i * gap - w * 0.032, y - h + w * 0.07, w * 0.064, h - w * 0.07); return path;
}
function castle(x, y, s) {
  const tower = (at, w, h) => box(at - w / 2, y - h, w, h + 40) + poly([[at - w * 0.72, y - h], [at, y - h - w * 1.7], [at + w * 0.72, y - h]]);
  return tower(x - 26 * s, 11 * s, 34 * s) + tower(x, 15 * s, 58 * s) + tower(x + 22 * s, 12 * s, 40 * s) + tower(x + 38 * s, 8 * s, 24 * s) + box(x - 28 * s, y - 20 * s, 66 * s, 60 * s);
}
const ship = (x, y, s) => `M${n(x - 30 * s)} ${n(y)}h${n(62 * s)}l${n(-10 * s)} ${n(14 * s)}h${n(-42 * s)}z` + box(x - 1.2 * s, y - 56 * s, 2.4 * s, 56 * s) + `M${n(x + 3 * s)} ${n(y - 54 * s)}q${n(26 * s)} ${n(22 * s)} ${n(24 * s)} ${n(46 * s)}h${n(-24 * s)}z` + `M${n(x - 4 * s)} ${n(y - 46 * s)}q${n(-22 * s)} ${n(20 * s)} ${n(-20 * s)} ${n(38 * s)}h${n(20 * s)}z`;
const balloon = (x, y, r) => circle(x, y, r) + poly([[x - r * 0.72, y + r * 0.68], [x + r * 0.72, y + r * 0.68], [x + r * 0.2, y + r * 1.42], [x - r * 0.2, y + r * 1.42]]) + box(x - r * 0.2, y + r * 1.6, r * 0.4, r * 0.32);
/** A bare tree: the trunk, and arms that part twice. */
function bare(any, x, y, h) {
  let path = ""; const arm = (x, y, angle, long, wide, left) => { const to = [x + Math.cos(angle) * long, y - Math.sin(angle) * long], side = [Math.sin(angle) * wide, Math.cos(angle) * wide]; path += poly([[x - side[0], y - side[1]], [x + side[0], y + side[1]], [to[0] + side[0] * 0.5, to[1] + side[1] * 0.5], [to[0] - side[0] * 0.5, to[1] - side[1] * 0.5]]); if (left) for (const turn of [-1, 1]) arm(...to, angle + turn * (0.32 + any() * 0.4), long * (0.6 + any() * 0.16), wide * 0.55, left - 1); };
  arm(x, y + 8, Math.PI / 2 + (any() - 0.5) * 0.2, h * 0.42, h * 0.035, 3); return path;
}
const leaf = (x, y, long, angle) => { const [c, s] = [Math.cos(angle), -Math.sin(angle)], to = [x + c * long, y + s * long], mid = [x + c * long / 2, y + s * long / 2], out = long * 0.3; return `M${n(x)} ${n(y)}Q${n(mid[0] - s * out)} ${n(mid[1] + c * out)} ${n(to[0])} ${n(to[1])}Q${n(mid[0] + s * out)} ${n(mid[1] - c * out)} ${n(x)} ${n(y)}Z`; };

// ---- The place of each kind, by the letter it has in the catalog. `moon` is [x, y, radius]. ----
const PLACES = {
  n(any) { const [walls, lamps] = town(any, 246, 34, 30); return { moon: [50 + any() * 100, 176, 20 + any() * 14], shapes: [[0, hills(any, 214, 26)], [2, walls], ["light", lamps], [3, hills(any, 274, 12)]] }; },
  m(any) { const far = town(any, 226, 70, 24), near = town(any, 262, 60, 36); return { moon: [46 + any() * 108, 168, 26], stars: 12, shapes: [[1, far[0]], [3, near[0]], ["light", near[1]]] }; },
  f(any) { const x = 60 + any() * 80; return { moon: [x, 186, 34], stars: 46, shapes: [["ring", oval(x, 188, 58, 12)], [1, hills(any, 246, 26, 1)], [3, hills(any, 272, 20, 2)]] }; },
  v(any) { const x = 66 + any() * 68; return { moon: [W - x, 188, 28], shapes: [[0, waves(222)], [3, ship(x, 232, 0.9 + any() * 0.35)], [1, waves(243)], [2, waves(262)], [3, waves(281)]] }; },
  r(any) { const x = 40 + any() * 26; return { moon: [100 + any() * 50, 206, 44], shapes: [[0, hills(any, 226, 22)], [1, hills(any, 250, 20)], [3, circle(x, 214, 25) + circle(x + 18, 226, 19) + box(x + 3, 230, 6, 52)], [3, hills(any, 276, 12)]] }; },
  x(any) { const left = any() > 0.5; return { moon: [100, 190, 48], stars: 8, shapes: [[1, hills(any, 254, 24)], [2, castle(left ? 132 : 60, 250, 0.95)], [3, bare(any, left ? 40 : 160, 278, 120) + hills(any, 276, 10)]] }; },
  u(any) { return { moon: [140, 180, 18], shapes: [["light", balloon(50, 190, 17)], [0, balloon(96, 206, 24)], [1, balloon(150, 214, 16)], [2, hills(any, 262, 22)], [3, hills(any, 282, 12)]] }; },
  s(any) { return { moon: [40 + any() * 120, 172, 18], stars: 50, shapes: [[0, hills(any, 226, 30)], [2, hills(any, 250, 24)], [3, pine(34 + any() * 20, 276, 46) + pine(66 + any() * 14, 280, 32) + hills(any, 278, 8)]] }; },
  k(any) { const x = 60 + any() * 80; return { moon: [W - x, 172, 20], shapes: [["light", balloon(x, 196, 24)], [0, hills(any, 240, 30, 1)], [1, hills(any, 258, 24)], [3, circle(24, 270, 15) + circle(176, 266, 19) + circle(158, 274, 13) + hills(any, 280, 8)]] }; },
  y(any) { return { moon: [44 + any() * 112, 180, 36], stars: 16, shapes: [[1, peaks(any, 216, 40, 3)], [3, temple(100, 254, 104) + hills(any, 274, 8)]] }; },
  p(any) { const x = 60 + any() * 80; let reeds = ""; for (let i = 0; i < 15; i++) reeds += leaf(6 + i * 13.5 + any() * 8, H, 34 + any() * 44, Math.PI / 2 + (any() - 0.5) * 0.5); return { moon: [x, 194, 36], shapes: [[1, box(0, 232, W, 70)], ["light", box(x - 26, 238, 52, 2) + box(x - 18, 245, 36, 2) + box(x - 24, 253, 48, 2) + box(x - 12, 261, 24, 2)], [3, reeds]] }; },
  d() { let folds = ""; for (const side of [0, 1]) for (let i = 0; i < 4; i++) { const at = x => side ? W - x : x; folds += `M${at(i * 13)} 0Q${at(i * 13 + 20)} 150 ${at(i * 7)} ${H}H${at(i * 7 + 5)}Q${at(i * 13 + 30)} 150 ${at(i * 13 + 8)} 0Z`; } return { moon: [100, 216, 46], shapes: [[1, `M0 0H66Q58 170 30 ${H}H0Z M${W} 0H134Q142 170 170 ${H}H${W}Z`], [2, folds], [3, box(0, 272, W, 30)], ["light", oval(100, 276, 48, 5)]] }; },
  t(any) { const x = 70 + any() * 60, y = 220, r = 34 + any() * 12; return { shapes: [[0, circle(x, y, r)], [1, poly([[x - 52, 272], [x + 8, 164], [x + 66, 272]])], ["line", circle(x, y, r) + `M${n(x - 90)} 272H${n(x + 110)}M${n(x + 8)} 160V272` + circle(x + 30, 240, 22)], [3, box(0, 278, W, 24)]] }; },
  h(any) { const x = 74 + any() * 50; return { moon: [x + 40, 188, 26], shapes: [[0, hills(any, 234, 10, 1)], [1, poly([[x - 66, 264], [x, 186], [x + 66, 264]])], [2, poly([[x, 186], [x + 66, 264], [x + 14, 264]])], [2, poly([[x + 24, 266], [x + 70, 214], [x + 120, 266]])], [3, hills(any, 268, 10)]] }; },
  b(any) { const x = 50 + any() * 100; return { moon: [x, 206, 34], shapes: [[0, hills(any, 232, 22)], [1, `M86 ${H}Q150 268 ${n(x)} 236H${n(x + 6)}Q176 268 128 ${H}Z`], [3, bare(any, x > 100 ? 40 : 160, 266, 92) + hills(any, 284, 10)]] }; },
  c(any) { let ferns = ""; for (let i = 0; i < 9; i++) ferns += leaf(i % 2 ? W + 4 : -4, 214 + i * 11, 50 + any() * 46, i % 2 ? Math.PI * (0.62 + any() * 0.3) : Math.PI * (0.08 + any() * 0.3)); return { moon: [100, 192, 26], shapes: [[0, peaks(any, 206, 44, 3)], [1, hills(any, 248, 20)], [3, ferns]] }; },
  e() { let ropes = ""; for (let x = 12; x < W; x += 11) { const towerAt = x < 100 ? 48 : 152, sag = Math.min(1, Math.abs(x - towerAt) / 52); ropes += box(x, 186 + sag * sag * 56, 1.2, 250 - 186 - sag * sag * 56); } return { moon: [100, 196, 24], shapes: [[0, box(0, 240, W, 60)], [3, box(0, 248, W, 7) + box(43, 176, 4, 100) + box(50, 176, 4, 100) + box(43, 192, 11, 3) + box(147, 176, 4, 100) + box(154, 176, 4, 100) + box(147, 192, 11, 3) + ropes], [2, waves(280)]] }; },
  o(any) { const x = 100 + (any() - 0.5) * 40; return { moon: [x, 226, 20], shapes: [["line", [34, 50, 68, 88, 110].map(r => circle(x, 226, r)).join("")], [2, hills(any, 258, 14, 1)], [3, circle(x, 243, 5) + `M${n(x - 9)} 266q9 -32 18 0z` + hills(any, 270, 6, 1)]] }; },
  g() { const arch = (x, w, top) => `M${x - w / 2} ${H}V${top + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${H}Z`; return { shapes: [[0, arch(100, 176, 150)], [1, arch(100, 132, 176)], ["light", arch(100, 62, 206)], [3, box(97.5, 206, 5, 100) + box(68, 250, 64, 4) + box(0, 284, W, 20)]] }; },
  l(any) { const [walls, lamps] = town(any, 258, 96, 26); return { moon: [30 + any() * 140, 170, 20], shapes: [[0, town(any, 230, 90, 20)[0]], [2, walls], ["light", lamps], [3, box(0, 282, W, 20)]] }; },
  a(any) { const x = 60 + any() * 40; return { shapes: [[0, circle(x, 210, 44)], ["light", circle(x + 52, 236, 28)], [1, poly([[x - 40, 280], [x + 20, 176], [x + 40, 280]])], [3, `M0 270Q60 220 110 262T${W} 240V${H}H0Z`]] }; },
  q(any) { return { moon: [150 - any() * 100, 178, 18], shapes: [[1, hills(any, 240, 20)], [2, poly([[46, 236], [100, 192], [154, 236]]) + box(58, 234, 84, 60) + box(126, 194, 11, 30)], ["light", box(72, 246, 15, 17) + box(113, 246, 15, 17)], [3, box(93, 250, 14, 40) + hills(any, 282, 8)]] }; },
  j(any) { const x = 50 + any() * 100; return { moon: [x, 178, 24], shapes: [[0, peaks(any, 192, 62, 2)], [1, peaks(any, 222, 44, 3)], [3, [18, 40, 152, 176, 190].map(at => pine(at, 284, 34 + any() * 26)).join("") + hills(any, 280, 10)]] }; },
  w(any) { let y = 288; const pile = [[], [], [], []]; for (let i = 0; i < 6; i++) { const h = 12 + any() * 7, w = 88 + any() * 52; y -= h + 1.5; pile[i % 3 + 1].push(box(100 - w / 2 + (any() - 0.5) * 16, y, w, h)); } return { moon: [100, y - 4, 40], shapes: [...pile.map((boxes, depth) => [depth, boxes.join("")]), [3, box(0, 286, W, 16)]] }; },
};
export const PLACE_CODES = Object.freeze(Object.keys(PLACES));

/** @returns the shapes of one cover, from far to near, with nothing drawn yet. The stars stay below the title, where one would look like an accent. */
export function coverPlan(id, code) {
  const any = chanceFrom(id), plan = (PLACES[code] ?? PLACES.n)(any), stars = Array.from({ length: plan.stars ?? 0 }, () => circle(any() * W, 118 + any() * 100, 0.4 + any() * 0.8)).join("");
  return { moon: plan.moon ?? null, stars, shapes: plan.shapes.filter(([, path]) => path), turn: Math.round((any() - 0.5) * 26) };
}

/** @param hue the colour of the kind  @returns an svg for the back of the cover; the words stand over it */
export function drawCover(document, id, code, hue) {
  const { moon, stars, shapes, turn } = coverPlan(id, code), svg = document.createElementNS(NS, "svg"), h = (hue + turn + 360) % 360;
  // PAPERCUT-1: the layers are sheets of paper in a lit box. Each throws a soft shadow on the one behind and catches light along its upper edge. Two wide strokes are the shadow: filters for a whole shelf would be slow.
  const own = `cover${++serial}`, defs = svg.appendChild(document.createElementNS(NS, "defs")), fade = (name, id, shape, stops) => { const node = defs.appendChild(document.createElementNS(NS, name)); node.setAttribute("id", `${own}-${id}`); for (const [key, value] of Object.entries(shape)) node.setAttribute(key, value); for (const [offset, role] of stops) { const stop = node.appendChild(document.createElementNS(NS, "stop")); stop.setAttribute("offset", offset); stop.setAttribute("class", `cover-${role}`); } };
  for (const depth of [0, 1, 2, 3]) fade("linearGradient", `s${depth}`, { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, `top${depth}`], [.5, `low${depth}`]]);
  fade("radialGradient", "moon", { cx: .5, cy: .5, r: .5, fx: .38, fy: .34 }, [[0, "moon-a"], [.7, "moon-b"], [1, "moon-c"]]); fade("radialGradient", "halo", {}, [[.3, "halo-a"], [.55, "halo-b"], [1, "halo-c"]]);
  const draw = (path, name, fill) => { const node = svg.appendChild(document.createElementNS(NS, "path")); node.setAttribute("d", path); node.setAttribute("class", name); if (fill) node.setAttribute("fill", `url(#${own}-${fill})`); };
  const put = (path, role) => { if (typeof role === "number") { draw(path, "cover-far"); draw(path, "cover-close"); draw(path, "cover-sheet", `s${role}`); } else draw(path, `cover-${role}`, role === "moon" || role === "halo" ? role : ""); };
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("preserveAspectRatio", "xMidYMax slice"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("class", "cover-art"); svg.style.setProperty("--hue", h);
  // The light at the edge of the sky. Gold and green would turn to lime: they go towards orange and towards teal.
  svg.style.setProperty("--glow", h >= 15 && h < 75 ? h - 14 : h >= 75 && h < 130 ? h + 44 : h + 18); svg.style.setProperty("--deep", h >= 40 && h < 130 ? "36%" : "56%");
  if (stars) put(stars, "stars"); if (moon) { put(circle(moon[0], moon[1], moon[2] * 3), "halo"); put(circle(...moon), "moon"); }
  for (const [depth, path] of shapes) put(path, depth);
  return svg;
}
