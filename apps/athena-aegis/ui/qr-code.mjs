/**
 * QR-CODE-1: draws a QR code (ISO/IEC 18004) from text. Pure sums, no library
 * and no network: text goes in, a square of dark and light comes out. It always
 * writes bytes (UTF-8), which every phone camera reads.
 */

// For each version 1 to 40: check bytes in one block, and the number of blocks.
const LEVELS = Object.freeze({
  L: { bits: 1, check: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    blocks: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25] },
  M: { bits: 0, check: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    blocks: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49] },
  Q: { bits: 3, check: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    blocks: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68] },
  H: { bits: 2, check: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    blocks: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81] },
});

/** Where the small squares stand, along one side. */
export function alignments(version) {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2, last = version * 4 + 10, step = version === 32 ? 26 : Math.ceil((last - 6) / (count - 1) / 2) * 2;
  return [6, ...Array.from({ length: count - 1 }, (_, at) => last - step * (count - 2 - at))];
}
/** All bytes a version holds, data and check bytes together. */
export function room(version) {
  const size = version * 4 + 17, small = version === 1 ? 0 : Math.floor(version / 7) + 2;
  // The three corners with their format words, the two dotted lines, the small squares, and from 7 on the version words.
  const squares = small ? (small * small - 3) * 25 - (small - 2) * 10 : 0;
  return Math.floor((size * size - 3 * 64 - 31 - 2 * (size - 16) - squares - (version >= 7 ? 36 : 0)) / 8);
}
const dataRoom = (version, level) => room(version) - LEVELS[level].check[version - 1] * LEVELS[level].blocks[version - 1];
const lengthBits = version => version < 10 ? 8 : 16;
const fits = (count, version, level) => 4 + lengthBits(version) + count * 8 <= dataRoom(version, level) * 8;

// Sums in the field of 256 numbers the check bytes are made in.
const POWER = new Uint8Array(255), LOG = new Uint8Array(256);
for (let at = 0, x = 1; at < 255; at++) { POWER[at] = x; LOG[x] = at; x = x << 1 ^ (x & 128 ? 0x11d : 0); }
const times = (a, b) => a && b ? POWER[(LOG[a] + LOG[b]) % 255] : 0;
export function checkBytes(data, count) {
  let maker = [1];
  for (let at = 0; at < count; at++) { const next = [...maker, 0]; maker.forEach((x, i) => { next[i + 1] ^= times(x, POWER[at]); }); maker = next; }
  const rest = new Uint8Array(count);
  for (const byte of data) { const lead = byte ^ rest[0]; rest.copyWithin(0, 1); rest[count - 1] = 0; for (let i = 0; i < count; i++) rest[i] ^= times(maker[i + 1], lead); }
  return rest;
}

/** The bytes in the order they are drawn: blocks taken in turn, then their check bytes. */
function codewords(bytes, version, level) {
  const whole = dataRoom(version, level), bits = [], put = (value, count) => { for (let i = count - 1; i >= 0; i--) bits.push(value >>> i & 1); };
  put(4, 4); put(bytes.length, lengthBits(version)); for (const byte of bytes) put(byte, 8);
  put(0, Math.min(4, whole * 8 - bits.length)); put(0, -bits.length & 7);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; data.length < whole; pad ^= 0xec ^ 0x11) data.push(pad);
  const count = LEVELS[level].blocks[version - 1], check = LEVELS[level].check[version - 1], short = Math.floor(whole / count), long = whole % count;
  const blocks = []; for (let i = 0, from = 0; i < count; i++) { const to = from + short + (i >= count - long ? 1 : 0); blocks.push(data.slice(from, to)); from = to; }
  const checks = blocks.map(block => checkBytes(block, check)), out = [];
  for (let i = 0; i <= short; i++) for (const block of blocks) if (i < block.length) out.push(block[i]);
  for (let i = 0; i < check; i++) for (const each of checks) out.push(each[i]);
  return out;
}

const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
/** A few bits with their own check bits behind them. */
const checked = (value, bits, by) => { let rest = value; for (let i = 0; i < bits; i++) rest = rest << 1 ^ (rest >>> bits - 1) * by; return value << bits | rest; };

function draw(words, version, level, mask) {
  const size = version * 4 + 17, dark = Array.from({ length: size }, () => new Uint8Array(size)), fixed = Array.from({ length: size }, () => new Uint8Array(size));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) { dark[y][x] = on ? 1 : 0; fixed[y][x] = 1; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const far = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, far !== 2 && far !== 4); }
  const small = alignments(version), end = small.length - 1;
  small.forEach((cy, j) => small.forEach((cx, i) => {
    if (!i && !j || !i && j === end || i === end && !j) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const format = checked(LEVELS[level].bits << 3 | mask, 10, 0x537) ^ 0x5412, bit = i => format >>> i & 1;
  for (let i = 0; i < 6; i++) { set(8, i, bit(i)); set(5 - i, 8, bit(9 + i)); }
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
  set(8, size - 8, 1);
  if (version >= 7) { const number = checked(version, 12, 0x1f25); for (let i = 0; i < 18; i++) { const a = size - 11 + i % 3, b = Math.floor(i / 3); set(a, b, number >>> i & 1); set(b, a, number >>> i & 1); } }
  // Up and down in columns of two, from the right, past the dotted line.
  let at = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) for (const x of [right, right - 1]) {
      const y = right + 1 & 2 ? step : size - 1 - step; if (fixed[y][x]) continue;
      dark[y][x] = (at < words.length * 8 ? words[at >>> 3] >>> 7 - (at & 7) & 1 : 0) ^ (MASKS[mask](x, y) === 0 ? 1 : 0); at++;
    }
  }
  return dark;
}
/** How hard a drawing is to read: long runs, blocks, look-alikes of a corner, and too much of one shade. */
function trouble(dark) {
  const size = dark.length, columns = dark.map((_, x) => dark.map(row => row[x])); let sum = 0, on = 0;
  for (const line of [...dark, ...columns]) {
    let run = 1; for (let i = 1; i <= size; i++) { if (i < size && line[i] === line[i - 1]) run++; else { if (run >= 5) sum += run - 2; run = 1; } }
    const text = Array.from(line).join(""); for (const like of ["10111010000", "00001011101"]) for (let from = text.indexOf(like); from >= 0; from = text.indexOf(like, from + 1)) sum += 40;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { on += dark[y][x]; if (x && y && dark[y][x] === dark[y - 1][x] && dark[y][x] === dark[y][x - 1] && dark[y][x] === dark[y - 1][x - 1]) sum += 3; }
  return sum + Math.floor(Math.abs(on * 20 - size * size * 10) / (size * size)) * 10;
}

/** Longest text drawn, in bytes. More would fit, but the dots get too fine for a phone at arm's length. */
export const MOST_BYTES = 1000;
/**
 * @returns {{dark: Uint8Array[], size: number, version: number, level: string, mask: number} | null} null when it is empty or too long
 */
export function qrCode(text, { level: least = "M", mask: only } = {}) {
  const bytes = new TextEncoder().encode(String(text ?? "")); if (!bytes.length || bytes.length > MOST_BYTES) return null;
  let version = 1; while (version <= 40 && !fits(bytes.length, version, least)) version++;
  if (version > 40) return null;
  // The same square may hold more check bytes: then a scratch or a fold hurts it less.
  const order = ["L", "M", "Q", "H"], level = order.slice(order.indexOf(least)).filter(each => fits(bytes.length, version, each)).at(-1);
  const words = codewords(bytes, version, level); let best = null;
  for (const mask of only === undefined ? [0, 1, 2, 3, 4, 5, 6, 7] : [only]) { const dark = draw(words, version, level, mask), cost = trouble(dark); if (!best || cost < best.cost) best = { dark, mask, cost }; }
  return { dark: best.dark, size: version * 4 + 17, version, level, mask: best.mask };
}
/** One path for all the dark squares, in units of one square. `edge` is the white border readers need. */
export function qrPath({ dark }, edge = 4) {
  let path = "";
  dark.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x]) { const from = x; while (row[x + 1]) x++; path += `M${from + edge} ${y + edge}h${x - from + 1}v1h-${x - from + 1}z`; } });
  return path;
}
