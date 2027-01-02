/**
 * LIVE-NOW-1: the small drawings in the "Right now" view: weather marks, a
 * line chart that can be read at any point, and the moving sky behind the
 * forecast. Everything drawn comes from a reported value; the sky only
 * shows the condition the source named.
 */
const NS = "http://www.w3.org/2000/svg";
/** WEATHER-3D-1: the weather as a thing (release/abilities/pieces.py, `sky_*`). The words beside it say the same. */
const MARKS = new Set(["clear", "night", "partly", "partlynight", "cloud", "fog", "rain", "sleet", "snow", "storm"]);
export function skyMark(icon, day = true) {
  const img = document.createElement("img"), name = day ? icon : { clear: "night", partly: "partlynight" }[icon] ?? icon;
  img.className = "now-mark"; img.alt = ""; img.draggable = false; img.dataset.sky = icon; img.src = `./assets/weather/${MARKS.has(name) ? name : "cloud"}.webp`;
  return img;
}

/** NOW-3D-1: what a card is about, as a thing (release/abilities/pieces.py, `now_*`; the globe and the atom are signs of her tools). */
const BALLS = { nfl: "football", ncaaf: "football", nba: "basketball", wnba: "basketball", ncaam: "basketball", mlb: "baseball", nhl: "puck", epl: "soccer", ucl: "soccer", laliga: "soccer", mls: "soccer" };
const ABOUT = { top: "paper", politics: "temple", war: "shield", us: "map", world: "world", business: "case", technology: "chip", science: "atom", health: "heart", entertainment: "clap", markets: "bars", stocks: "bars", crypto: "coin", coin: "coin", fx: "coins", up: "up", down: "down", air: "breeze", pollen: "flower" };
const SIGNED = new Set(["map", "world", "atom"]);
/** ARENA-3D-1: the ground a league plays on (release/abilities/arena.py). */
export const groundOf = league => BALLS[league] === "puck" ? "hockey" : BALLS[league] ?? "";
export function nowThing(about) {
  const img = document.createElement("img"), name = BALLS[about] ?? ABOUT[about] ?? "paper";
  img.className = "now-thing"; img.alt = ""; img.draggable = false; img.src = `./assets/${SIGNED.has(name) ? "signs" : "now"}/${name}.webp`;
  return img;
}

const light = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const apart = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const INK = "#04080f", PLAIN = "#3f6580";
/** A badge in a team's own two colours: letters that can be read on the first, and an edge that a
 * black or navy team keeps on a dark page. */
export function badgeLook(color, trim) {
  let fill = color || PLAIN;
  // White letters on a middling blue or teal: the colour goes a little deeper until they are read.
  const white = apart(1, light(fill)) >= 3.6, deeper = hex => `#${[1, 3, 5].map(i => Math.floor(parseInt(hex.slice(i, i + 2), 16) * 0.95).toString(16).padStart(2, "0")).join("")}`;
  while (white && apart(1, light(fill)) < 4.5) fill = deeper(fill);
  const on = light(fill), edge = trim && apart(light(trim), light(INK)) >= 3 && apart(light(trim), on) >= 1.6 ? trim : apart(on, light(INK)) >= 3 ? fill : "#8fb0c6";
  // A black or navy team lights its side of the picture with its other colour.
  return { fill, ink: white ? "#ffffff" : INK, edge, glow: apart(on, light(INK)) >= 1.5 ? fill : edge };
}
/** Letters only: a team's crest is its own mark and is never copied here. */
export function teamBadge(side, big = false) {
  const node = document.createElement("span"), look = badgeLook(side.color, side.trim);
  node.className = "now-badge"; node.setAttribute("aria-hidden", "true"); node.translate = false; if (big) node.dataset.big = "";
  node.textContent = side.short || side.name.split(/\s+/).map(word => word[0]).join("").slice(0, 3).toUpperCase();
  if (node.textContent.length > 4) node.dataset.long = "";
  for (const [name, value] of Object.entries(look)) node.style.setProperty(`--${name}`, value);
  return node;
}

const WARMTH = [[-18, [176, 168, 255]], [-6, [125, 176, 255]], [4, [122, 214, 255]], [13, [120, 232, 205]], [21, [255, 222, 128]], [29, [255, 172, 88]], [37, [255, 116, 88]]];
/** The colour of a temperature in Celsius, from violet frost over blue and gold to red heat. */
export function warmth(celsius) {
  const next = WARMTH.findIndex(([at]) => at >= celsius); if (next < 1) return `rgb(${WARMTH.at(next).at(1).join(" ")})`;
  const [from, a] = WARMTH[next - 1], [to, b] = WARMTH[next], part = (celsius - from) / (to - from);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * part)).join(" ")})`;
}
/** CURVE-1: the highest and the lowest point, to be named on the line itself. The point that is shown anyway is not named twice. */
export function peaksOf(values, format, home) {
  const high = values.indexOf(Math.max(...values)), low = values.indexOf(Math.min(...values)), shown = format(values[home]);
  return format(values[high]) === format(values[low]) ? [] : [high, low].filter(i => i !== home && format(values[i]) !== shown);
}
let curves = 0;
const line = points => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
/** The same points joined softly. The curve goes through each of them and never above or below its neighbours, so it says nothing that was not measured. */
export function softLine(points) {
  const n = points.length; if (n < 3) return line(points);
  const slopes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const lean = points.map((_, i) => { const a = slopes[i - 1], b = slopes[i]; return a === undefined ? b : b === undefined ? a : a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  return points.map(([x, y], i) => { if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`; const [fx, fy] = points[i - 1], step = (x - fx) / 3; return `C${(fx + step).toFixed(1)} ${(fy + lean[i - 1] * step).toFixed(1)} ${(x - step).toFixed(1)} ${(y - lean[i] * step).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }).join("");
}
/** One series. `label(i)` and `format(value)` word the readout at a point. `base` is where it
 * started from, such as yesterday's close: a dashed line, and the series is coloured by its side.
 * `middle` is a dashed line that means nothing but the middle; `low` and `high` widen the scale.
 * `tone(value)` colours the line along its way, `peaks` names its highest and lowest point ("above": never under the line),
 * `soft` joins the points with a curve, for what changes slowly, such as a temperature. */
export function lineChart(values, { name, label, format, read = true, base = null, middle = null, low: least = Infinity, high: most = -Infinity, rest: home = values.length - 1, tone = null, peaks = false, soft = false }) {
  const box = document.createElement("div"), low = Math.min(...values), high = Math.max(...values), floor = Math.min(low, base ?? low, least), span = Math.max(high, base ?? high, most) - floor || 1;
  box.className = "now-chart"; box.setAttribute("role", "img");
  box.setAttribute("aria-label", `${name}: from ${format(values[0])} to ${format(values.at(-1))}, lowest ${format(low)}, highest ${format(high)}${base === null ? "" : `, previous close ${format(base)}`}`);
  if (base !== null) box.dataset.way = values.at(-1) >= base ? "up" : "down";
  const at = values.map((value, i) => [i / Math.max(1, values.length - 1) * 100, 92 - (value - floor) / span * 80]);
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
  const way = soft ? softLine(at) : line(at);
  // CURVE-1: a large line is light. It glows, and under it the colour runs out toward the ground.
  if (read) {
    const id = `curve-${++curves}`, stops = (name, list, more = {}) => { const all = document.createElementNS(NS, "linearGradient"); for (const [key, value] of Object.entries({ id: `${id}-${name}`, ...more })) all.setAttribute(key, value); for (const [offset, colour] of list) { const stop = document.createElementNS(NS, "stop"); stop.setAttribute("offset", offset.toFixed(3)); stop.setAttribute("stop-color", colour); all.append(stop); } return all; };
    const defs = document.createElementNS(NS, "defs"), mask = document.createElementNS(NS, "mask"), whole = document.createElementNS(NS, "rect");
    for (const [key, value] of Object.entries({ x: 0, y: 0, width: 100, height: 100, fill: `url(#${id}-fade)` })) whole.setAttribute(key, value);
    mask.setAttribute("id", `${id}-mask`); mask.setAttribute("maskUnits", "userSpaceOnUse"); for (const [key, value] of Object.entries({ x: 0, y: 0, width: 100, height: 100 })) mask.setAttribute(key, value);
    mask.append(whole); defs.append(stops("fade", [[0, "#fff"], [.45, "#777"], [1, "#000"]], { x1: 0, y1: 0, x2: 0, y2: 1 }), mask);
    if (tone) { defs.append(stops("tone", values.map((value, i) => [i / Math.max(1, values.length - 1), tone(value)]), { gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: 100, y2: 0 })); box.style.setProperty("--tone", `url(#${id}-tone)`); box.style.setProperty("--tone-here", tone(values[home])); box.dataset.toned = ""; }
    box.dataset.large = ""; box.style.setProperty("--fade", `url(#${id}-mask)`); svg.append(defs);
  }
  for (const [kind, d] of [["wash", `${way}L100 100L0 100Z`], ...read ? [["glow", way], ["halo", way]] : [], ["stroke", way]]) { const path = document.createElementNS(NS, "path"); path.setAttribute("class", `now-${kind}`); path.setAttribute("d", d); svg.append(path); }
  if (base !== null) { const path = document.createElementNS(NS, "path"), y = 92 - (base - floor) / span * 80; path.setAttribute("class", "now-base"); path.setAttribute("d", `M0 ${y.toFixed(1)}H100`); svg.append(path); }
  if (middle !== null) { const path = document.createElementNS(NS, "path"); path.setAttribute("class", "now-base"); path.setAttribute("d", `M0 ${(92 - (middle - floor) / span * 80).toFixed(1)}H100`); svg.append(path); }
  const dot = document.createElement("i"), tip = document.createElement("span"), strong = document.createElement("strong"), small = document.createElement("small");
  const put = i => { dot.style.left = `${at[i][0]}%`; dot.style.top = `${at[i][1]}%`; };
  put(home); box.append(svg, dot);
  if (peaks) for (const i of peaksOf(values, format, home)) {
    const peak = document.createElement("b"); peak.className = "now-peak"; peak.textContent = format(values[i]); peak.setAttribute("aria-hidden", "true"); peak.translate = false;
    const half = (peak.textContent.length * .3).toFixed(2); peak.style.left = `clamp(${half}em, ${at[i][0]}%, calc(100% - ${half}em))`; peak.style.top = `${at[i][1]}%`;
    // At an end a short one stands on the inner side, under the line that comes down to it; a long one stands over it.
    if (i === values.indexOf(Math.min(...values)) && peak.textContent.length <= 6 && (at[i][0] <= 18 || at[i][0] >= 82)) peak.dataset.beside = at[i][0] > 50 ? "before" : "after";
    // Between the walls of a valley there is little room, so the lowest is named under it, away from the names of the ends.
    peak.toggleAttribute("data-under", i === values.indexOf(Math.min(...values)) && peaks !== "above" && at[i][0] > 18 && at[i][0] < 82);
    peak.toggleAttribute("data-wide", values[i] === Math.min(...values) && peak.textContent.length > 6 && (at[i][0] < 36 || at[i][0] > 64)); box.append(peak);
  }
  if (!read) return box;
  tip.className = "now-tip"; tip.hidden = true; tip.append(strong, small); box.append(tip); box.tabIndex = 0;
  let here = home;
  const show = i => {
    here = Math.max(0, Math.min(values.length - 1, i)); put(here); if (tone) box.style.setProperty("--tone-here", tone(values[here])); box.dataset.reading = ""; tip.hidden = false;
    strong.textContent = format(values[here]); small.textContent = label(here);
    tip.style.left = `clamp(52px, ${at[here][0]}%, calc(100% - 52px))`; dot.dataset.line = "";
  };
  const rest = () => { delete box.dataset.reading; delete dot.dataset.line; tip.hidden = true; here = home; put(here); if (tone) box.style.setProperty("--tone-here", tone(values[here])); };
  const near = event => { const r = box.getBoundingClientRect(); show(Math.round((event.clientX - r.left) / r.width * (values.length - 1))); };
  box.addEventListener("pointermove", near); box.addEventListener("pointerdown", near); box.addEventListener("pointerleave", rest); box.addEventListener("blur", rest);
  box.addEventListener("focus", () => show(here));
  box.addEventListener("keydown", event => { const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]; if (step) { event.preventDefault(); event.stopPropagation(); show(here + step); } });
  return box;
}

/**
 * The sky behind the forecast. Returns a painter: paint(ms) draws a frame.
 * `spread` and `size` suit the weather to a sky larger than a card, and
 * `sharpness` draws it with fewer pixels.
 */
export function weatherSky(canvas, icon, day, { spread = 1, size = 1, sharpness = 1 } = {}) {
  const pen = canvas.getContext("2d");
  if (!pen) return () => {};
  const wet = ["rain", "storm", "sleet"].includes(icon), snow = ["snow", "sleet"].includes(icon), cloudy = ["cloud", "partly", "fog"].includes(icon) || wet || snow, stars = !day && ["clear", "partly"].includes(icon);
  // A fixed spread, so a still frame looks the same every time.
  const seed = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  // WEATHER-SOFT-1: many far and small, a few near, large and soft. `z` is how near one is.
  const some = (count, from = 0) => Array.from({ length: Math.round(count * spread) }, (_, i) => ({ x: seed(from + i + 1), y: seed(from + i + 101), z: .25 + seed(from + i + 201) ** 2.2 * .75 })).sort((a, b) => a.z - b.z);
  const drops = wet ? some(icon === "sleet" ? 45 : 80) : [], flakes = snow ? some(icon === "sleet" ? 32 : 66, 400) : [], lights = stars ? some(70) : [];
  // Each thing is painted once, soft, and then only laid down: that is quicker than drawing it anew in every frame.
  const stamp = (wide, high, paint) => { const sheet = document.createElement("canvas"); sheet.width = wide; sheet.height = high; const ink = sheet.getContext("2d"); paint(ink, wide, high); return sheet; };
  const soft = (colour, stops) => stamp(64, 64, ink => { const g = ink.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [at, much] of stops) g.addColorStop(at, `rgba(${colour},${much})`); ink.fillStyle = g; ink.fillRect(0, 0, 64, 64); });
  const flake = flakes.length && soft("236,246,255", [[0, .95], [.28, .72], [.62, .22], [1, 0]]);
  const drop = drops.length && stamp(6, 64, ink => { const g = ink.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, "rgba(150,214,255,0)"); g.addColorStop(.8, "rgba(170,224,255,.75)"); g.addColorStop(1, "rgba(236,249,255,1)"); ink.strokeStyle = g; ink.lineWidth = 2.6; ink.lineCap = "round"; ink.beginPath(); ink.moveTo(3, 2); ink.lineTo(3, 61); ink.stroke(); });
  const puff = cloudy && soft(icon === "fog" ? "150,180,208" : "108,146,188", [[0, .18], [.45, .11], [1, 0]]);
  const banks = cloudy ? Array.from({ length: icon === "fog" ? 9 : icon === "partly" ? 4 : 8 }, (_, i) => ({ x: seed(i + 31), y: seed(i + 51), r: .7 + seed(i + 7) * .9, go: .004 + seed(i + 3) * .006 })) : [];
  return ms => {
    const scale = Math.min(2, globalThis.devicePixelRatio || 1) * sharpness, w = canvas.clientWidth, h = canvas.clientHeight, t = ms / 1000;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) { canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale); }
    pen.setTransform(scale, 0, 0, scale, 0, 0); pen.clearRect(0, 0, w, h);
    const glow = (x, y, r, colour) => { const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, colour); g.addColorStop(1, "transparent"); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); };
    if (["clear", "partly"].includes(icon)) { const r = Math.min(w, 420) * (0.55 + Math.sin(t * 0.5) * 0.02); glow(w * 0.86, h * 0.1, r, day ? "#ffcf7a66" : "#9fc6ff3d"); glow(w * 0.86, h * 0.1, r * 0.3, day ? "#fff0c8a6" : "#e6f0ff75"); }
    // Clouds lie flat and hang from the top; fog fills the whole height.
    for (const b of banks) { const high = Math.min(130, h * .34) * b.r, wide = high * 2.6, x = ((b.x + t * b.go) % 1.5 - .25) * w, y = icon === "fog" ? h * b.y : high * (b.y * .7 - .15); pen.drawImage(puff, x - wide, y - high, wide * 2, high * 2); }
    for (const b of drops) { const long = (16 + b.z * 34) * size * .8, y = ((b.y + t * (.75 + b.z * 1.05)) % 1.2) * (h + long) - long, x = b.x * (w + h * .13) - y * .13; pen.globalAlpha = .16 + b.z * .5; pen.setTransform(scale, 0, -.13 * scale, scale, x * scale, y * scale); pen.drawImage(drop, 0, 0, 1.2 + b.z * 1.6, long); }
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    for (const b of flakes) { const r = (1.3 + b.z * 4.4) * size, y = ((b.y + t * (.022 + b.z * .062)) % 1.1) * (h + r * 2) - r * 2, x = b.x * w + Math.sin(t * (.4 + b.z * .5) + b.y * 9) * (5 + b.z * 12); pen.globalAlpha = .28 + b.z * .5; pen.drawImage(flake, x - r, y - r, r * 2, r * 2); }
    pen.globalAlpha = 1;
    for (const b of lights) { pen.fillStyle = `rgba(225,240,255,${(0.25 + b.z * 0.6) * (0.75 + Math.sin(t * (0.6 + b.z) + b.x * 40) * 0.25)})`; pen.beginPath(); pen.arc(b.x * w, b.y * h * 0.8, 0.5 + b.z * 0.9, 0, 7); pen.fill(); }
    // A slow brightening, never a flash.
    if (icon === "storm") glow(w * 0.6, 0, w * 0.6, `rgba(170,205,255,${(Math.max(0, Math.sin(t * 0.55)) ** 12 * 0.28).toFixed(3)})`);
  };
}
