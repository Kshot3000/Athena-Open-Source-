// WORLD-LINES-1: undersea cables and pipelines, from files on this device.
//
// Pure module. scripts/build-world-lines.mjs makes the files; where they
// come from and under which licence is in ui/vendor/lines/LICENSE.
import { spokenCountry } from "./world-places.mjs";

const finite = Number.isFinite;

/** [lon, lat] points as whole hundredths of a degree, each counted from the
 *  one before it, so a file of a few thousand lines stays small. */
export function packLine(points) {
  let x = 0, y = 0;
  return points.flatMap(([lon, lat], i) => {
    const nx = Math.round(lon * 100), ny = Math.round(lat * 100), step = [nx - x, ny - y];
    x = nx; y = ny;
    return i && !step[0] && !step[1] ? [] : step;
  });
}
export function unpackLine(numbers) {
  const points = [];
  for (let i = 0, x = 0, y = 0; i + 1 < numbers.length; i += 2) { x += numbers[i]; y += numbers[i + 1]; points.push([x / 100, y / 100]); }
  return points;
}

/** The same line with a point at least every `most` degrees, straight as on the
 *  map it was drawn on. */
export function stepped(line, most = 1.5) {
  return line.flatMap(([lon, lat], i) => {
    if (!i) return [[lon, lat]];
    const [x, y] = line[i - 1], n = Math.max(1, Math.ceil(Math.max(Math.abs(lon - x), Math.abs(lat - y)) / most));
    return Array.from({ length: n }, (_, k) => [x + (lon - x) * (k + 1) / n, y + (lat - y) * (k + 1) / n]);
  });
}

/** The id of the line that passes closest to a point, within `reach` degrees. */
export function nearestLine(items, lon, lat, reach) {
  const shrink = Math.max(0.05, Math.cos(lat * Math.PI / 180));
  let best = null, least = reach;
  for (const { id, lines } of items) for (const line of lines) for (let i = 1; i < line.length; i++) {
    // Counted from the pressed point, the short way round the Earth.
    const x = (((line[i - 1][0] - lon) % 360 + 540) % 360 - 180) * shrink, y = line[i - 1][1] - lat;
    const dx = (line[i][0] - line[i - 1][0]) * shrink, dy = line[i][1] - line[i - 1][1], length = dx * dx + dy * dy;
    const t = length ? Math.min(1, Math.max(0, -(x * dx + y * dy) / length)) : 0, away = Math.hypot(x + t * dx, y + t * dy);
    if (away < least) { least = away; best = id; }
  }
  return best;
}

/** The point halfway along the longest piece: where the camera goes. */
export function middleOf(lines) {
  const reach = line => line.slice(1).map(([lon, lat], i) => Math.hypot((lon - line[i][0]) * Math.cos(lat * Math.PI / 180), lat - line[i][1]));
  const [line, steps, whole] = lines.map(line => { const steps = reach(line); return [line, steps, steps.reduce((a, b) => a + b, 0)]; }).sort((a, b) => b[2] - a[2])[0];
  let left = whole / 2, i = 0;
  while (i < steps.length - 1 && left > steps[i]) left -= steps[i++];
  const t = steps[i] ? Math.min(1, left / steps[i]) : 0, [a, b] = [line[i], line[i + 1] ?? line[i]];
  return { lon: a[0] + (b[0] - a[0]) * t, lat: a[1] + (b[1] - a[1]) * t };
}

const listed = names => (names.length > 6 ? `${names.slice(0, 5).join(", ")} and ${names.length - 5} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]);
const plain = country => spokenCountry(country).replace(/^the /, "");
const KIND = { gas: "Gas pipeline", hydrogen: "Hydrogen pipeline" };
export const lineColor = e => (e.layer === "cables" ? "#4fd8ff" : "#ffd27a");

/** One of the two files as marks for the globe. */
export function parseLines(rows, layer) {
  return rows.flatMap((row, i) => {
    const lines = row.lines.map(unpackLine).filter(line => line.length > 1 && line.every(([lon, lat]) => finite(lon) && finite(lat) && Math.abs(lat) <= 90));
    if (!lines.length || !row.name) return [];
    const lands = row.lands.map(plain), long = `${row.km.toLocaleString("en-US")} km`;
    return [{
      id: `${layer}:${i}`, layer, title: row.name, kind: row.kind ?? "cable", km: row.km, ...middleOf(lines), lines, time: null, weight: 0.2, lands: row.lands,
      facts: [
        layer === "cables" ? `Undersea cable, ${long} of it mapped` : `${KIND[row.kind]}${row.building ? ", being built" : ""}, ${long}`,
        ...(row.owner ? [`${layer === "cables" ? "Run by" : "Owned by"} ${row.owner}`] : []),
        ...(lands.length ? [layer === "cables" ? `Lands in ${listed(lands)}` : lands.length > 1 ? `Runs through ${listed(lands)}` : `Runs within ${lands[0]}`] : []),
        ...(row.year ? [`${row.building ? "Planned to open in" : "In service since"} ${row.year}`] : []),
      ],
      source: layer === "cables" ? "OpenStreetMap" : "Global Energy Monitor", url: row.url ?? "",
    }];
  });
}
