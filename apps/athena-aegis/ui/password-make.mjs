/**
 * STRONG-PASSWORD-1: a password nobody can guess, drawn with the device's own
 * secure random numbers. No DOM and no storage. How strong it is follows from
 * how many others could have been drawn, not from how it looks.
 */
export const KINDS = Object.freeze(["words", "characters", "pin"]);
/** How long each kind may be, and how long it is when nobody says. */
export const LENGTHS = Object.freeze({ words: Object.freeze([3, 10, 5]), characters: Object.freeze([8, 64, 20]), pin: Object.freeze([4, 12, 6]) });
/** What a thief who stole a site's list tries each second: a strong computer on a badly kept list. */
export const TRIES = 1e11;

const LOWER = "abcdefghijklmnopqrstuvwxyz", UPPER = LOWER.toUpperCase(), DIGITS = "0123456789", SIGNS = "!#$%&*+-=?@_";
const ALIKE = /[Il1O0o]/g;

/** A whole number from 0 to below `count`, each as likely as the next. */
export function draw(count, random = globalThis.crypto) {
  if (!Number.isInteger(count) || count < 1 || count > 2 ** 32) throw new RangeError("count");
  // The last numbers that don't fill a whole round are thrown away, or the first choices would come up more often.
  const whole = 2 ** 32 - 2 ** 32 % count, one = new Uint32Array(1);
  do random.getRandomValues(one); while (one[0] >= whole);
  return one[0] % count;
}
const pick = (from, random) => from[draw(from.length, random)];
export const fit = (kind, length) => { const [least, most, usual] = LENGTHS[kind]; return Number.isFinite(length) ? Math.min(most, Math.max(least, Math.round(length))) : usual; };
const sets = ({ signs = true, alike = false }) => [LOWER, UPPER, DIGITS, ...(signs ? [SIGNS] : [])].map(set => alike ? set : set.replace(ALIKE, ""));

/** log2 of how many passwords have at least one from every set. */
function choices(groups, length) {
  const all = groups.reduce((sum, set) => sum + set.length, 0); let share = 0;
  for (let mask = 0; mask < 1 << groups.length; mask++) {
    let left = all, sign = 1; groups.forEach((set, at) => { if (mask >> at & 1) { left -= set.length; sign = -sign; } });
    share += sign * (left / all) ** length;
  }
  return length * Math.log2(all) + Math.log2(share);
}

/**
 * @param options {kind, length, number, signs, alike}; number is a capital letter and a digit on words
 * @param words the word list, for the kind "words"
 * @returns {{text: string, bits: number}}
 */
export function makePassword(options = {}, words = [], random = globalThis.crypto) {
  const kind = KINDS.includes(options.kind) ? options.kind : "words", length = fit(kind, options.length);
  if (kind === "words") {
    if (words.length < 2) throw new Error("no words");
    const said = Array.from({ length }, () => pick(words, random)), number = options.number !== false;
    // The capital is always the first letter: it is there for sites that insist, and adds nothing to the count.
    return { text: number ? `${said[0][0].toUpperCase()}${said.join("-").slice(1)}${draw(10, random)}` : said.join("-"), bits: length * Math.log2(words.length) + (number ? Math.log2(10) : 0) };
  }
  if (kind === "pin") return { text: Array.from({ length }, () => draw(10, random)).join(""), bits: length * Math.log2(10) };
  const groups = sets(options), all = groups.join(""); let text;
  // Drawn again as a whole until every kind of character is there, so none has a fixed place.
  do text = Array.from({ length }, () => pick(all, random)).join(""); while (!groups.every(set => [...set].some(one => text.includes(one))));
  return { text, bits: choices(groups, length) };
}

/** Two digits are enough: 47, 390, 1,200. */
const round = value => value < 100 ? Math.round(value) : Number(value.toPrecision(2));
/** How long it holds, on average, against TRIES a second. {level 0 to 3, name, text, n}; {} in the text is n. */
export function strength(kind, bits) {
  if (kind === "pin") return { level: 0, name: "For a lock that counts", text: "Safe only where a few wrong tries lock it, like a phone or a bank card.", n: 0 };
  const seconds = 2 ** (bits - 1) / TRIES, days = seconds / 86400, years = days / 365.25;
  const [level, name] = bits < 50 ? [0, "Weak"] : bits < 64 ? [1, "Fair"] : bits < 77 ? [2, "Strong"] : [3, "Very strong"];
  const [text, n] = days < 1 ? ["A thief with a strong computer could have it within a day.", 0] : days < 730 ? ["A thief with a strong computer would need about {} days.", round(days)]
    : years < 1e6 ? ["A thief with a strong computer would need about {} years.", round(years)] : years < 1.4e10 ? ["A thief with a strong computer would need about {} million years.", round(years / 1e6)]
    : ["A thief with a strong computer would need longer than the universe is old.", 0];
  return { level, name, text, n };
}
