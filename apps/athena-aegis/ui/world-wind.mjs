// ATHENA-WIND-1: wind over the whole Earth, from NOAA's GFS forecast.
//
// Pure module. The native side hands over two GRIB2 messages, wind towards
// the east and towards the north, on a one degree grid. GFS packs them with
// data template 5.3 (complex packing with spatial differencing). The bytes
// come from the internet, so every length is checked before it is used and
// anything unexpected is refused rather than guessed at.
import { ago } from "./world-feeds.mjs";

const RAD = Math.PI / 180;
export const LEVELS = Object.freeze({ wind: { type: 103, value: 10 }, jet: { type: 100, value: 25_000 } });
const bad = why => { throw new Error(`NOAA's wind forecast could not be read: ${why}.`); };

function bitReader(bytes) {
  let bit = 0;
  return {
    read(count) {
      if (bit + count > bytes.length * 8) bad("it ends early");
      let value = 0;
      while (count > 0) {
        const free = 8 - (bit & 7), take = Math.min(free, count);
        value = value * 2 ** take + ((bytes[bit >> 3] >> (free - take)) & ((1 << take) - 1));
        bit += take; count -= take;
      }
      return value;
    },
    align() { bit = Math.ceil(bit / 8) * 8; },
  };
}

function message(bytes, start) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (start + 16 > bytes.length || String.fromCharCode(...bytes.subarray(start, start + 4)) !== "GRIB" || bytes[start + 7] !== 2) bad("it is not a GRIB file");
  const end = start + Number(view.getBigUint64(start + 8));
  if (end > bytes.length) bad("it ends early");
  const parts = {};
  let at = start + 16;
  while (at + 4 < end && view.getUint32(at) !== 0x37373737) {
    const length = view.getUint32(at);
    if (length < 5 || at + length > end) bad("a section has the wrong length");
    parts[bytes[at + 4]] = new DataView(bytes.buffer, bytes.byteOffset + at, length);
    at += length;
  }
  for (const [id, least] of [[1, 21], [3, 72], [4, 34], [5, 49], [6, 6], [7, 5]]) if (!parts[id] || parts[id].byteLength < least) bad("a section is missing");
  return { parts, end };
}

/** Sign and magnitude, the way GRIB2 stores negative numbers. */
const signed = (value, bits) => (value >= 2 ** (bits - 1) ? 2 ** (bits - 1) - value : value);

function unpack(s5, s7, count) {
  if (s5.getUint16(9) !== 3 || s5.getUint32(5) !== count || s5.getUint8(22) !== 0) bad("it is packed in a new way");
  const base = s5.getFloat32(11), scale = 2 ** signed(s5.getUint16(15), 16), tens = 10 ** -signed(s5.getUint16(17), 16), bits = s5.getUint8(19);
  const groups = s5.getUint32(31), widthBase = s5.getUint8(35), widthBits = s5.getUint8(36);
  const lengthBase = s5.getUint32(37), lengthStep = s5.getUint8(41), lastLength = s5.getUint32(42), lengthBits = s5.getUint8(46), order = s5.getUint8(47), octets = s5.getUint8(48);
  if (!groups || groups > count || bits > 32 || widthBits > 8 || lengthBits > 32 || ![1, 2].includes(order) || octets < 1 || octets > 4) bad("its packing makes no sense");
  const bitsOf = bitReader(new Uint8Array(s7.buffer, s7.byteOffset + 5, s7.byteLength - 5));
  const first = Array.from({ length: order }, () => signed(bitsOf.read(octets * 8), octets * 8)), least = signed(bitsOf.read(octets * 8), octets * 8);
  const column = (width, make) => { const out = Array.from({ length: groups }, () => make(bitsOf.read(width))); bitsOf.align(); return out; };
  const refs = column(bits, v => v), widths = column(widthBits, v => v + widthBase), lengths = column(lengthBits, v => v * lengthStep + lengthBase);
  lengths[groups - 1] = lastLength;
  if (widths.some(w => w > 32) || lengths.reduce((a, b) => a + b, 0) !== count) bad("its groups do not add up");
  const out = new Float32Array(count);
  let n = 0, one = 0, two = 0;
  for (let g = 0; g < groups; g++) for (let i = 0; i < lengths[g]; i++, n++) {
    const step = refs[g] + (widths[g] ? bitsOf.read(widths[g]) : 0) + least;
    const value = n < order ? first[n] : order === 1 ? step + one : step + 2 * one - two;
    two = one; one = value;
    out[n] = (base + value * scale) * tens;
  }
  return out;
}

function component({ parts }, number, level) {
  const [, s1, , s3, s4, s5, s6, s7] = [0, 1, 2, 3, 4, 5, 6, 7].map(i => parts[i]);
  if (s3.getUint16(12) !== 0 || s3.getUint32(30) !== 360 || s3.getUint32(34) !== 181 || s3.getUint32(6) !== 65_160) bad("its grid has changed");
  // North to south from 90, west to east from Greenwich, wind given east and north.
  if (s3.getUint32(46) !== 90_000_000 || s3.getUint32(50) !== 0 || s3.getUint8(71) !== 0 || s3.getUint8(54) & 8) bad("its grid has changed");
  if (s4.getUint16(7) !== 0 || s4.getUint8(9) !== 2 || s4.getUint8(10) !== number || s4.getUint8(17) !== 1 || s4.getUint8(22) !== LEVELS[level].type) bad("it is not the wind that was asked for");
  if (s4.getUint32(24) / 10 ** signed(s4.getUint8(23), 8) !== LEVELS[level].value) bad("it is not the height that was asked for");
  if (s6.getUint8(5) !== 255) bad("parts of the map are missing");
  const run = Date.UTC(s1.getUint16(12), s1.getUint8(14) - 1, s1.getUint8(15), s1.getUint8(16), s1.getUint8(17), s1.getUint8(18));
  const values = unpack(s5, s7, 65_160);
  // Faster than any wind ever measured means it was decoded wrongly.
  if (values.some(v => !(Math.abs(v) < 160))) bad("its speeds are impossible");
  return { values, run, time: run + s4.getUint32(18) * 3_600_000 };
}

/** The wind field at one level, from the native side's bytes. */
export function parseWind(data, level) {
  const bytes = new Uint8Array(data), a = message(bytes, 0), b = message(bytes, a.end);
  const east = component(a, 2, level), north = component(b, 3, level);
  if (east.time !== north.time) bad("its two halves are from different times");
  return { level, time: east.time, run: east.run, u: east.values, v: north.values };
}

/** Wind at a point, [east, north] in m/s, blended between the grid's points. */
export function windAt({ u, v }, lat, lon, out = [0, 0]) {
  const y = Math.min(179.9999, Math.max(0, 90 - lat)), x = ((lon % 360) + 360) % 360, row = Math.floor(y), col = Math.floor(x) % 360, next = (col + 1) % 360, fy = y - row, fx = x - Math.floor(x);
  const a = row * 360 + col, b = row * 360 + next, c = a + 360, d = b + 360, p = (1 - fx) * (1 - fy), q = fx * (1 - fy), r = (1 - fx) * fy, s = fx * fy;
  out[0] = u[a] * p + u[b] * q + u[c] * r + u[d] * s; out[1] = v[a] * p + v[b] * q + v[c] * r + v[d] * s;
  return out;
}

const FROM = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
/** The strongest wind on the grid. */
export function strongestWind({ u, v }) {
  let best = 0, top = -1;
  for (let i = 0; i < u.length; i++) { const s = u[i] * u[i] + v[i] * v[i]; if (s > top) { top = s; best = i; } }
  const lon = best % 360;
  return { lat: 90 - Math.floor(best / 360), lon: lon > 180 ? lon - 360 : lon, speed: Math.sqrt(top), from: FROM[Math.round((Math.atan2(-u[best], -v[best]) / RAD + 360) / 45) % 8] };
}

/** What she says when the wind comes on. `where` is "over ..." for the top spot. */
export function windScript(field, top, where, now = Date.now()) {
  const speed = Math.round(top.speed * 3.6), miles = Math.round(top.speed * 2.23694), gap = field.time - now;
  const when = Math.abs(gap) < 5_400_000 ? "about now" : gap > 0 ? `${Math.round(gap / 3_600_000)} hours from now` : ago(field.time, now);
  return `${field.level === "jet" ? "This is the jet stream, about ten kilometres up" : "This is the wind near the ground"}, from NOAA's forecast for ${when}. The strongest is ${speed} kilometres an hour, or ${miles} miles an hour, from the ${top.from}, ${where}.${field.level === "wind" ? " Gusts can be stronger." : ""}`;
}
