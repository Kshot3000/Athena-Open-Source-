/**
 * NEEDED-WORDS-1: which words a search pattern can't do without.
 *
 * The browser turns a pattern into a program of its own when it is first used.
 * Some of ours become half a megabyte, and a question meets thousands of them,
 * most about things it does not mention. A pattern for "remind me to ..." needs
 * "remind" in the text; a look for that word costs nothing, and the pattern is
 * only built for a text that has it.
 *
 * `neededWords` reads the pattern and gives up to three lists. A text that
 * matches holds a word from every list, in small letters. What it can't be sure
 * of it leaves out, so a list too few only means a pattern built for nothing.
 */
const MOST_WORDS = 48, LISTS = 3, TOO_COMMON = .6;
/** How often a piece of so many letters stands in an ordinary sentence by chance, roughly. */
const CHANCE = [1, .7, .22, .05, .02, .008, .004];
const common = words => { let sum = 0; for (const word of words) sum += CHANCE[Math.min(word.length, 6)]; return sum; };

/** @param {string} source @param {string} [flags] @returns {string[][]} */
export function neededWords(source, flags = "") {
  const end = source.length, unicode = /[uv]/.test(flags); let at = 0;
  /** The least number of times, or null where no sign for it stands. */
  function times() {
    const sign = source[at]; let least = null;
    if (sign === "*" || sign === "?") { least = 0; at++; } else if (sign === "+") { least = 1; at++; }
    else if (sign === "{") { const count = /^\{(\d+)(?:,\d*)?\}/.exec(source.slice(at, at + 12)); if (count) { least = Number(count[1]); at += count[0].length; } }
    if (least !== null && source[at] === "?") at++;
    return least;
  }
  function skipClass() { let deep = 0; for (; at < end; at++) { if (source[at] === "\\") at++; else if (source[at] === "[" && flags.includes("v")) deep++; else if (source[at] === "]" && !deep--) break; } at++; }
  /** @returns a letter, "" for a place between letters, or null for anything else */
  function escaped() {
    const sign = source[at++];
    if (sign === "b" || sign === "B") return "";
    if (/[1-9]/.test(sign)) { while (/\d/.test(source[at] ?? "")) at++; return null; }
    if (sign === "k" && source[at] === "<") { at = source.indexOf(">", at) + 1; return null; }
    if (/[pP]/.test(sign) && unicode) { at = source.indexOf("}", at) + 1; return null; }
    if (sign === "u" && source[at] === "{") { const from = at + 1; at = source.indexOf("}", at) + 1; return String.fromCodePoint(parseInt(source.slice(from, at - 1), 16)); }
    if (sign === "u" || sign === "x") { const long = sign === "u" ? 4 : 2, code = source.slice(at, at += long); return String.fromCharCode(parseInt(code, 16)); }
    if (sign === "c") { at++; return null; }
    return /[a-z0]/i.test(sign) ? null : sign;
  }
  /** One way or another: a word of each way, so its most telling list. */
  function either() {
    const ways = [sequence()]; while (source[at] === "|") { at++; ways.push(sequence()); }
    if (ways.length === 1) return ways[0];
    const all = new Set();
    for (const lists of ways) { if (!lists.length) return []; let best = lists[0]; for (const list of lists) if (common(list) < common(best)) best = list; for (const word of best) all.add(word); }
    return [[...all]];
  }
  function sequence() {
    const lists = []; let word = "";
    const close = () => { if (word) lists.push([word.toLowerCase()]); word = ""; };
    while (at < end && source[at] !== "|" && source[at] !== ")") {
      const sign = source[at++];
      if (sign === "^" || sign === "$") continue;
      if (sign === "(") {
        const open = /^\?(?:<?[=!]|<[^>]+>|[a-z-]*:)/i.exec(source.slice(at, at + 40))?.[0] ?? "", beside = /[=!]$/.test(open); at += open.length;
        const inside = either(); at++; const least = times(); if (beside) continue;
        close(); if (least !== 0) lists.push(...inside); continue;
      }
      let letter = sign; if (sign === "[") { skipClass(); letter = null; } else if (sign === ".") letter = null; else if (sign === "\\") { letter = escaped(); if (letter === "") continue; }
      const least = times();
      if (letter === null) { close(); continue; }
      if (least !== 0) word += letter;
      if (least !== null) close();
    }
    close(); return lists;
  }
  const lists = either(); if (at < end) return [];
  return lists.filter(list => list.length <= MOST_WORDS * 2)
    // "rain" is enough where "raining" would do as well.
    .map(list => [...new Set(list)].filter((word, _, all) => !all.some(other => other !== word && word.includes(other))))
    .filter(list => list.length <= MOST_WORDS).map(list => [common(list), list]).filter(([much]) => much < TOO_COMMON).sort((a, b) => a[0] - b[0]).slice(0, LISTS).map(([, list]) => list);
}
