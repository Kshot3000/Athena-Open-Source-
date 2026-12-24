/**
 * LIVE-NOW-1: the small drawings in the "Right now" view: weather marks, a
 * line chart that can be read at any point, and the moving sky behind the
 * forecast. Everything drawn comes from a reported value; the sky only
 * shows the condition the source named.
 */
const NS = "http://www.w3.org/2000/svg";
const CLOUD = '<path d="M7 18.5h9.6a3.9 3.9 0 0 0 .5-7.8 5.6 5.6 0 0 0-10.8-.9A4.4 4.4 0 0 0 7 18.5Z"/>';
const HIGH = '<path d="M7 14.5h9.6a3.6 3.6 0 0 0 .5-7.2 5.6 5.6 0 0 0-10.8-.6A4 4 0 0 0 7 14.5Z"/>';
const MARKS = {
  clear: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  night: '<path d="M19.5 14.5A8 8 0 1 1 10 4.5a6.5 6.5 0 0 0 9.5 10Z"/>',
  partly: '<path d="M8.5 5.2a3.6 3.6 0 0 1 6-.4M6 3.2l.9 1M3.6 8.6l1.4.2M12 1.6v1.3"/>' + CLOUD,
  cloud: CLOUD, fog: HIGH + '<path d="M5 17.5h14M7.5 20.5h9"/>', rain: HIGH + '<path d="m8.5 17-1 3.4M12.5 17l-1 3.4M16.5 17l-1 3.4"/>',
  sleet: HIGH + '<path d="m8.5 17-1 3.4M16.5 17l-1 3.4M12 18v.01M12 20.6v.01"/>', snow: HIGH + '<path d="M8 17.6v.01M12 17.6v.01M16 17.6v.01M10 20.6v.01M14 20.6v.01"/>',
  storm: HIGH + '<path d="m12.8 15.5-2.6 3.4h3.2L11 22.2"/>',
};
export function skyMark(icon, day = true) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("class", "now-mark"); svg.dataset.sky = icon;
  // Constant markup from the table above; no outside text reaches it.
  svg.innerHTML = MARKS[icon === "clear" && !day ? "night" : icon] ?? CLOUD;
  return svg;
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

const line = points => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
/** One series. `label(i)` and `format(value)` word the readout at a point. `base` is where it
 * started from, such as yesterday's close: a dashed line, and the series is coloured by its side.
 * `middle` is a dashed line that means nothing but the middle; `low` and `high` widen the scale. */
export function lineChart(values, { name, label, format, read = true, base = null, middle = null, low: least = Infinity, high: most = -Infinity, rest: home = values.length - 1 }) {
  const box = document.createElement("div"), low = Math.min(...values), high = Math.max(...values), floor = Math.min(low, base ?? low, least), span = Math.max(high, base ?? high, most) - floor || 1;
  box.className = "now-chart"; box.setAttribute("role", "img");
  box.setAttribute("aria-label", `${name}: from ${format(values[0])} to ${format(values.at(-1))}, lowest ${format(low)}, highest ${format(high)}${base === null ? "" : `, previous close ${format(base)}`}`);
  if (base !== null) box.dataset.way = values.at(-1) >= base ? "up" : "down";
  const at = values.map((value, i) => [i / Math.max(1, values.length - 1) * 100, 92 - (value - floor) / span * 80]);
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
  for (const [kind, d] of [["wash", `${line(at)}L100 100L0 100Z`], ["stroke", line(at)]]) { const path = document.createElementNS(NS, "path"); path.setAttribute("class", `now-${kind}`); path.setAttribute("d", d); svg.append(path); }
  if (base !== null) { const path = document.createElementNS(NS, "path"), y = 92 - (base - floor) / span * 80; path.setAttribute("class", "now-base"); path.setAttribute("d", `M0 ${y.toFixed(1)}H100`); svg.append(path); }
  if (middle !== null) { const path = document.createElementNS(NS, "path"); path.setAttribute("class", "now-base"); path.setAttribute("d", `M0 ${(92 - (middle - floor) / span * 80).toFixed(1)}H100`); svg.append(path); }
  const dot = document.createElement("i"), tip = document.createElement("span"), strong = document.createElement("strong"), small = document.createElement("small");
  const put = i => { dot.style.left = `${at[i][0]}%`; dot.style.top = `${at[i][1]}%`; };
  put(home); box.append(svg, dot);
  if (!read) return box;
  tip.className = "now-tip"; tip.hidden = true; tip.append(strong, small); box.append(tip); box.tabIndex = 0;
  let here = home;
  const show = i => {
    here = Math.max(0, Math.min(values.length - 1, i)); put(here); box.dataset.reading = ""; tip.hidden = false;
    strong.textContent = format(values[here]); small.textContent = label(here);
    tip.style.left = `clamp(52px, ${at[here][0]}%, calc(100% - 52px))`; dot.dataset.line = "";
  };
  const rest = () => { delete box.dataset.reading; delete dot.dataset.line; tip.hidden = true; here = home; put(here); };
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
  const wet = ["rain", "storm", "sleet"].includes(icon), snow = icon === "snow", cloudy = ["cloud", "partly", "fog"].includes(icon) || wet || snow, stars = !day && ["clear", "partly"].includes(icon);
  // A fixed spread, so a still frame looks the same every time.
  const seed = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const bits = Array.from({ length: (wet ? 90 : snow ? 80 : stars ? 70 : 0) * spread }, (_, i) => ({ x: seed(i + 1), y: seed(i + 101), z: 0.4 + seed(i + 201) * 0.6 }));
  return ms => {
    const scale = Math.min(2, globalThis.devicePixelRatio || 1) * sharpness, w = canvas.clientWidth, h = canvas.clientHeight, t = ms / 1000;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) { canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale); }
    pen.setTransform(scale, 0, 0, scale, 0, 0); pen.clearRect(0, 0, w, h);
    const glow = (x, y, r, colour) => { const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, colour); g.addColorStop(1, "transparent"); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); };
    if (["clear", "partly"].includes(icon)) { const r = Math.min(w, 420) * (0.55 + Math.sin(t * 0.5) * 0.02); glow(w * 0.86, h * 0.1, r, day ? "#ffcf7a66" : "#9fc6ff3d"); glow(w * 0.86, h * 0.1, r * 0.3, day ? "#fff0c8a6" : "#e6f0ff75"); }
    if (cloudy) for (let i = 0; i < 6; i++) { const r = 90 + seed(i + 7) * 120, x = ((seed(i + 31) + t * (0.004 + seed(i + 3) * 0.005)) % 1.4 - 0.2) * w; glow(x, h * (0.02 + seed(i + 51) * 0.3), r, icon === "fog" ? "#b9ccd93d" : "#86a9c42e"); }
    if (wet) {
      pen.lineWidth = 1.2; pen.lineCap = "round";
      for (const b of bits) { const y = ((b.y + t * (0.9 + b.z * 0.9)) % 1.1) * h, x = b.x * w - y * 0.12, len = (9 + b.z * 10) * size; pen.strokeStyle = `rgba(150,220,255,${0.12 + b.z * 0.26})`; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x - len * 0.14, y + len); pen.stroke(); }
    }
    if (snow) for (const b of bits) { const y = ((b.y + t * (0.05 + b.z * 0.07)) % 1.05) * h, x = b.x * w + Math.sin(t * 0.7 + b.y * 9) * 9; pen.fillStyle = `rgba(235,246,255,${0.12 + b.z * 0.3})`; pen.beginPath(); pen.arc(x, y, (0.7 + b.z * 1.3) * size, 0, 7); pen.fill(); }
    if (stars) for (const b of bits) { pen.fillStyle = `rgba(225,240,255,${(0.25 + b.z * 0.6) * (0.75 + Math.sin(t * (0.6 + b.z) + b.x * 40) * 0.25)})`; pen.beginPath(); pen.arc(b.x * w, b.y * h * 0.8, 0.5 + b.z * 0.9, 0, 7); pen.fill(); }
    // A slow brightening, never a flash.
    if (icon === "storm") glow(w * 0.6, 0, w * 0.6, `rgba(170,205,255,${(Math.max(0, Math.sin(t * 0.55)) ** 12 * 0.28).toFixed(3)})`);
  };
}
