/**
 * CROSS-OWN-1: a crossword about one subject, or from words somebody brings.
 * Here the words get their clues: her model writes them for a subject, and for
 * the owner's own words they come from the list below, the app's own clues or
 * the dictionary on this device. Nothing here draws.
 */
import { CLUES } from "./crossword-words.mjs";
import { isFirstName } from "./proper.mjs";
import { lettersOf } from "./crossword-source.mjs";

/** How many words her model is asked for, how many of them a crossword has at most, and how few are none. */
export const ASKED = 16, LAID = Object.freeze({ small: 8, large: 16, usual: 14 }), FEWEST = 5;
const CLUE = 90, squeeze = text => String(text ?? "").replace(/\s+/g, " ").trim();
const shorter = text => { const all = squeeze(text); if (all.length <= CLUE) return all; const cut = all.slice(0, CLUE), at = Math.max(cut.lastIndexOf(";"), cut.lastIndexOf(",")); return (at > 24 ? cut.slice(0, at) : cut.slice(0, cut.lastIndexOf(" "))).trim(); };
/** Does the clue say the word itself, or the word it is made from? "Dogs" stands in "a dog's bed" too. */
export function givesAway(word, clue) {
  const own = lettersOf(word), root = own.length > 4 ? own.replace(/(?:ING|ERS?|ES|ED|S|Y|E)$/, "") : own.replace(/S$/, ""), said = squeeze(clue).split(/[^\p{L}\p{N}]+/u).map(lettersOf).filter(Boolean);
  return said.some(each => each === own || root.length > 2 && each.startsWith(root) && each.length - root.length < 4) || own.length > 5 && said.join("").includes(own);
}

// ---- the owner's words ----
// Words that are names too, when they are written like one; proper.mjs leaves these out.
const ALSO_NAMES = new Set("amber april art august autumn bill bud buddy buster chase chance chip crystal daisy dawn dean drew duke faith frank gene ginger grace grant heather holly hope hunter iris ivy jack jade jewel joy june kitty lance lily lucky mark mason max may misty olive parker pat pearl peg penny precious prince princess ray rex rich rob robin rose ruby rusty sandy scout shadow skip smokey sky stella summer tiger tucker violet will willow".split(" "));
/** The letters in another order, which is a clue for every word there is. */
export function mixed(word, random = Math.random) {
  const letters = [...word]; for (let round = 0; round < 20; round++) { for (let at = letters.length - 1; at > 0; at--) { const other = Math.floor(random() * (at + 1)); [letters[at], letters[other]] = [letters[other], letters[at]]; } if (letters.join("") !== word) break; }
  return letters.join(" ");
}
/**
 * A clue for a word that came without one: the app's own, what the dictionary
 * says, or its letters mixed up.
 * @param look(word) the dictionary of this device, or null for a child and in another language, where neither has the words
 * @param mix(letters) her words for mixed letters
 */
export async function clueFor({ said, word }, { look = null, english = true, mix = letters => letters, random } = {}) {
  // Anna was "a former copper coin" and Max "street names for" a drug there: somebody's name is no word to look up.
  const big = /^\p{Lu}/u.test(said), name = isFirstName(said) || big && ALSO_NAMES.has(said.toLowerCase()); if (english && CLUES.has(word) && !(name && big)) return CLUES.get(word);
  const found = look && !name ? await look(said).catch(() => null) : null, many = !!found?.form && /s$/i.test(said) && found.parts[0]?.p !== "v";
  if (found && (!found.form || many)) for (const part of found.parts) for (const { d } of (big && !said.includes(" ") && found.parts.some(each => each.w === said) ? part.w === said : true) ? part.s ?? [] : []) { if (/\b(?:slang|offensive|obscene|vulgar|derogatory|disparaging|ethnic slur|sexual\w*|genitals?|street names?|drugs?)\b/i.test(d)) continue; const clue = shorter(String(d ?? "").replace(/\s*\([^)]*\)/g, "")); if (clue.length > 7 && !givesAway(word, clue)) return `${clue.charAt(0).toUpperCase()}${clue.slice(1)}${many ? ", more than one" : ""}`; }
  return mix(mixed(word, random));
}
/** The words with their clues, as they stand in the field: one on each line. */
export const asLines = pool => pool.map(({ said, clue }) => `${said} - ${clue}`).join("\n");

// ---- her model ----
/*
 * Two questions, one after the other. Words and clues in one went round in
 * circles on the real 4B (PASTA, OLIVE, PIZZA, three times over), and the clues
 * were thin. A list of words alone she writes well, and for words that stand
 * there her clues are right and fit the subject.
 */
const named = topic => `"${squeeze(topic).replace(/"/g, "'").slice(0, 80)}"`;
const known = source => source ? `\n\nWhat is known about the subject:\n${source.text}` : "";
/** @param source {text} of an article, to take the facts from  @param have words that were there already */
export const wordsPrompt = ({ topic, source = null, have = [] }) => `Name ${ASKED} different things that belong to this subject: ${named(topic)}. They are for a word puzzle, so each one is a single word of 3 to 10 letters that people know. No word comes twice, and the subject itself is not one of them.${have.length ? ` These were in the last puzzle, so name others: ${have.slice(-40).join(", ").toLowerCase()}.` : ""} Write only the words, on one line, with commas between them.${known(source)}`;
export const cluesPrompt = ({ topic, words, source = null }) => `These words are the answers in a crossword puzzle about ${named(topic)}. Write the clue for each of them.
Each line is the word, then " | ", then its clue. For example, for a crossword about the sea:
WHALE | The largest animal that swims
ANCHOR | It keeps a ship in its place
SALT | It makes the water taste as it does
A clue has at most ten words. It says what the word means in this subject, so that it fits that word only, and it does not use the word itself. Write only the lines, one for each word, without a heading.

The words: ${words.join(", ")}${known(source)}`;

const same = (one, other) => one === other || one === `${other}S` || other === `${one}S` || one === `${other}ES` || other === `${one}ES`;
/** The words of her first answer, each once, without the subject itself. */
export function readWordList(answer, { topic = "", have = [] } = {}) {
  const out = [...have.map(each => lettersOf(each)), ...squeeze(topic).split(" ").map(each => lettersOf(each)), lettersOf(topic)], found = [];
  for (const said of String(answer ?? "").split(/[,;\n|]+/)) {
    const bare = said.replace(/^\s*(?:[-*•]|\d{1,2}[.)])?\s*|[*"“”.]/g, "").trim(), word = lettersOf(bare); if (!bare || /[\s\d]/.test(bare) || word.length < 3 || word.length > 11 || [...out, ...found].some(each => same(each, word))) continue;
    found.push(word);
  }
  return found.slice(0, ASKED);
}
/** The clues of her second answer, for these words alone. One that says its word is left out. @returns {{word, clue}[]} */
export function readClues(answer, words) {
  const open = new Set(words), found = [];
  for (const line of String(answer ?? "").split("\n")) {
    const [, said, hint] = /^\s*(?:[-*•]\s+|\d{1,2}[.)]\s+)?\|?\s*\**([^|*:]{2,30}?)\**\s*[|:]\s*([^|]+?)\s*\|?\s*$/.exec(line) ?? [], word = lettersOf(said); if (!open.has(word) || !/\p{L}{3}/u.test(hint)) continue;
    const clue = squeeze(hint.replace(/\*\*|[`_]/g, "")).replace(/\s*\(\d+(?:, ?\d+)* ?(?:letters?)?\)$/, "").replace(/(?<!\.)\.$/, ""); if (clue.length > CLUE || givesAway(word, clue) || found.some(each => each.clue.toLowerCase() === clue.toLowerCase())) continue;
    open.delete(word); found.push({ word, clue: clue.charAt(0).toUpperCase() + clue.slice(1) });
  }
  return found;
}
