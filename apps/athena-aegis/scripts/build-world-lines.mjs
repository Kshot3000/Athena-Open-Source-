// WORLD-LINES-1: makes ui/vendor/lines/cables.json and pipelines.json, the
// undersea cables and long pipelines World can draw with no internet.
//
//   node scripts/build-world-lines.mjs <folder with the downloads>
//
// The folder holds cables*.json, answers of an Overpass server
// (`out tags geom;`), and gas.geojson, Global Energy Monitor's map file of
// its Global Gas Infrastructure Tracker. Where they come from, under which
// licence, and the exact questions asked are in ui/vendor/lines/LICENSE.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { countryShapes, distanceKm, whereIs } from "../ui/world-place.mjs";
import { packLine } from "../ui/world-lines.mjs";

const from = process.argv[2], to = new URL("../ui/vendor/lines/", import.meta.url);
if (!from) throw new Error("Name the folder that holds the downloads.");
const read = name => JSON.parse(readFileSync(join(from, name), "utf8"));
const shapes = countryShapes(JSON.parse(readFileSync(new URL("../ui/vendor/world-atlas/countries-50m.json", import.meta.url))));
const tidy = text => String(text ?? "").replace(/\s+/g, " ").trim();

/** Douglas-Peucker: drop points that lie within `far` degrees of the line. */
function simpler(points, far) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length), todo = [[0, points.length - 1]];
  keep[0] = keep[points.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), [ax, ay] = points[a], [bx, by] = points[b], wide = Math.cos(ay * Math.PI / 180), dx = (bx - ax) * wide, dy = by - ay, long = dx * dx + dy * dy;
    let worst = far, at = -1;
    for (let i = a + 1; i < b; i++) {
      const px = (points[i][0] - ax) * wide, py = points[i][1] - ay, t = long ? Math.max(0, Math.min(1, (px * dx + py * dy) / long)) : 0, off = Math.hypot(px - t * dx, py - t * dy);
      if (off > worst) { worst = off; at = i; }
    }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return points.filter((_, i) => keep[i]);
}
const lengthOf = points => points.slice(1).reduce((sum, [lon, lat], i) => sum + distanceKm({ lon: points[i][0], lat: points[i][1] }, { lon, lat }), 0);
/** Pieces that meet end to end become one line. */
function joined(lines) {
  const left = lines.map(line => [...line]), same = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
  for (let i = 0; i < left.length; i++) {
    for (let j = i + 1; j < left.length; j++) {
      const a = left[i], b = left[j];
      const next = same(a.at(-1), b[0]) ? [...a, ...b.slice(1)] : same(a.at(-1), b.at(-1)) ? [...a, ...b.reverse().slice(1)] : same(a[0], b.at(-1)) ? [...b, ...a.slice(1)] : same(a[0], b[0]) ? [...b.reverse(), ...a.slice(1)] : null;
      if (next) { left[i] = next; left.splice(j, 1); j = i; }
    }
  }
  return left;
}
/** Countries within 40 km of an end of the lines, longest reach first. */
function lands(lines) {
  const found = new Set();
  for (const line of lines) for (const [lon, lat] of [line[0], line.at(-1)]) {
    const { country, sea } = whereIs(shapes, { lat, lon });
    if (country) found.add(country); else if (sea && sea.km < 40) found.add(sea.country);
  }
  return [...found];
}
const pack = (lines, far) => lines.map(line => packLine(simpler(line, far)));

// ── Undersea cables ────────────────────────────────────────────────────
// Some mappers left out that a cable is out of service. These are, by their
// owners' own notices.
const RETIRED = /^(?:tat[- ]?(?:\d|1[0-4])\b|ptat|gemini|cantat|canus|columbus[- ]?ii\b|sea[- ]me[- ]we[- ]?2|eurafrica|ariane|artemis|tagide|f-lybie|marinha)/i;
const elements = prefix => [...new Map(readdirSync(from).filter(name => name.startsWith(prefix) && name.endsWith(".json")).flatMap(name => read(name).elements)
  .filter(e => e.type === "way" && e.geometry?.length > 1).map(e => [e.id, e])).values()];
const cables = new Map();
for (const way of elements("cables")) {
  const t = way.tags, name = tidy(t["name:en"] || t.name || t["seamark:name"]);
  if (!name || RETIRED.test(name) || t.power || ["disused", "abandoned"].some(key => t[key] && t[key] !== "no") || t.construction) continue;
  // "Atlantic Crossing 1 (AC1) Seg. C" and "… Seg.A" are one cable.
  const whole = tidy(name.replace(/[ ,-]*(?:\(?seg(?:ment|\.)?|\(?section|part)[ .-]*[\w.]{1,3}\)?$/i, "").replace(/ (?:east|west) section$/i, ""));
  const cable = cables.get(whole) ?? { name: whole, owner: "", year: "", lines: [] };
  cable.owner ||= tidy(t.operator || t.owner); cable.year ||= /\d{4}/.exec(t.start_date ?? "")?.[0] ?? "";
  cable.lines.push(way.geometry.map(p => [p.lon, p.lat])); cables.set(whole, cable);
}
const rows = [...cables.values()].map(({ name, owner, year, lines }) => {
  const whole = joined(lines), km = Math.round(whole.reduce((sum, line) => sum + lengthOf(line), 0));
  return { name, owner, year, km, lands: lands(whole), lines: pack(whole, 0.02) };
}).filter(c => c.km >= 60).sort((a, b) => b.km - a.km);

// ── Pipelines ──────────────────────────────────────────────────────────
const pipes = new Map();
if (existsSync(join(from, "gas.geojson"))) for (const f of read("gas.geojson").features) {
  const p = f.properties, lines = f.geometry?.type === "LineString" ? [f.geometry.coordinates] : f.geometry?.type === "MultiLineString" ? f.geometry.coordinates : [];
  if (!lines.length || !["operating", "construction"].includes(p.status) || !/pipeline/i.test(p["tracker-display"])) continue;
  const key = `${p.name}|${p.status}`, pipe = pipes.get(key) ?? { name: tidy(p.name), kind: /hydrogen/i.test(p.fuel) ? "hydrogen" : "gas", owner: "", year: "", building: p.status === "construction", url: p.url, countries: new Set(), lines: [] };
  // "Gazprom PJSC [100.00%]"; a sole owner needs no share.
  pipe.owner ||= tidy(p.owner).split(/;\s*/).slice(0, 4).map(o => o.replace(/\s*\[100(?:\.0+)?%\]/, "").replace(/\s*\[(\d+)(?:\.\d+)?%\]/, " ($1%)")).filter(Boolean).join(", ");
  const year = /\d{4}/.exec(p["start-year"] ?? "")?.[0] ?? ""; if (year && (!pipe.year || year < pipe.year)) pipe.year = year;
  for (const c of String(p["all-countries"] ?? "").split(/[;,]\s*/)) if (tidy(c)) pipe.countries.add(tidy(c));
  pipe.lines.push(...lines.filter(line => line.length > 1).map(line => line.map(([lon, lat]) => [lon, lat]))); pipes.set(key, pipe);
}
const tubes = [...pipes.values()].map(({ countries, lines, ...pipe }) => {
  const whole = joined(lines), km = Math.round(whole.reduce((sum, line) => sum + lengthOf(line), 0));
  return { ...pipe, km, lands: countries.size ? [...countries] : lands(whole), lines: pack(whole, 0.03) };
}).filter(p => p.km >= 150).sort((a, b) => b.km - a.km);

for (const [file, list] of [["cables.json", rows], ["pipelines.json", tubes]]) {
  const text = `[\n${list.map(item => JSON.stringify(item)).join(",\n")}\n]\n`;
  writeFileSync(new URL(file, to), text);
  console.log(file, list.length, "lines,", list.reduce((sum, item) => sum + item.km, 0).toLocaleString("en-US"), "km,", Math.round(text.length / 1024), "KB");
}
