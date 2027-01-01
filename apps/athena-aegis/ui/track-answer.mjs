// BODY-CHAT-1: her answers out of Keep track show what they are about. One
// figure (a night's sleep, a weight, miles) stands large beside the thing it
// belongs to, a day looked back on is one card, and what was read out of the
// journal has its day above it.
// As with money (money-answer.mjs) she says the same words as before, letter for
// letter: the parts are read from her own line, and what does not fit stays a
// sentence. No figure is worked out here, and none is called good or bad.
import { COUNTED } from "./track-words.mjs";

const N = "\\d[\\d,]*(?:\\.\\d+)?", any = list => `(?:${list.join("|")})`, part = (kind, text) => ({ kind, text });
const CLOCKED = `(?:${N} hours?(?: and ${N} minutes?)?|${N} minutes?(?: and ${N} seconds?)?|${N} seconds?)`, WATER = `${N} ${any(["glass(?:es)?", "cups?", "bottles?", "ounces?", "milliliters?", "liters?"])}`, HEAVY = `${N} (?:pounds?|kilograms?)`;
const MOVE = `(?:${CLOCKED}|${N} (?:miles?|kilometers?|steps|${any([...Object.keys(COUNTED), ...Object.keys(COUNTED).map(each => each.replace(/(ch)?es$|s$/, "$1"))])}))`, MOVES = `${MOVE}(?:, ${MOVE})*(?:,? and ${MOVE})?`;
const WHEN = "(?:today|last night|yesterday|on \\w+(?: \\d{1,2}(?:, \\d{4})?)?|this \\w+|last \\w+|in \\w+)";
// The thing, the figure and what joins it to the rest of the sentence. The first that fits wins: hours are sleep only where she says so.
const FIGURES = [
  ["sleep", `(${CLOCKED})( )(of sleep(?: a night|, ${WHEN}).*)`],
  ["water", `((?:About |about )?${WATER})( )((?:of water|a day).*)`],
  ["weight", `(${HEAVY} (?:less|more)|No change)(:? )((?:\\w.*: )?from ${HEAVY} .+ to ${HEAVY} .+)`], ["weight", `(${HEAVY})(,? )((?:on average.*|${WHEN}(?:\\.| Now it is ${HEAVY}\\.)*))`],
  ["pressure", `(${N} over ${N}(?:, pulse ${N})?)(,? )((?:on average.*|${WHEN}(?:\\.| Now it is ${N} over ${N}(?:, pulse ${N})?\\.)*))`],
  ["sugar", `(${N} (?:mg/dL|mmol/L))(,? )((?:on average.*|${WHEN}(?:\\.| Now it is ${N} (?:mg/dL|mmol/L)\\.)*))`],
  ["exercise", `(${MOVES})( )((?:\\([^()]+\\) )?(?:since|${WHEN}).*)`], ["exercise", `(Once|Twice|${N} times)( )([^:]+: ${MOVES}.*)`],
].map(([thing, form]) => [thing, new RegExp(`^${form}$`, "u")]);
/** One sentence as { thing, parts }: the figure, what joins it, and the rest. Joined they are the sentence again. */
export function readFigure(text) {
  if (!/\.$/.test(text) || text.length > 260) return null;
  for (const [thing, form] of FIGURES) { const found = form.exec(text); if (found) return { thing, parts: [part("most", found[1]), part("mark", found[2]), part("rest", found[3])] }; }
  return null;
}

// "What did I do yesterday": what begins each line, and whose it is.
const DAY = [["journal", "In your journal", ": "], ["exercise", "You moved", ": "], ["sleep", "You slept", " "], ["water", "You drank", " "], ["medicine", "You took", " "], ["weight", "Weight", ": "], ["pressure", "Blood pressure", ": "], ["sugar", "Blood sugar", ": "]];
const SHORT = 26;
/** One line of a day as { thing, parts }: what it is, and the figure at the right when it is short, below when it is not. */
export function readDay(line) {
  const spent = /^(You spent)( )(\p{Sc}[\d,.]*\d(?: and \p{Sc}[\d,.]*\d)*)(: | (?=for ))?(.*)$/u.exec(line); if (spent) return { thing: "money", parts: [part("name", spent[1]), part("mark", " "), part("price", spent[3]), ...(spent[4] ? [part("mark", spent[4]), part("when", spent[5])] : [])] };
  for (const [thing, name, join] of DAY) {
    if (!line.startsWith(name + join)) continue; const said = line.slice(name.length + join.length); if (!said) return null;
    // "You took your vitamins at 12:05 pm": one box has its hour at the right.
    const took = thing === "medicine" && /^(your (?:(?! at \d).)+)( )(at \d{1,2}:\d\d [ap]m)$/.exec(said); if (took) return { thing, parts: [part("name", `${name} ${took[1]}`), part("mark", " "), part("price", took[3])] };
    return { thing, parts: [part("name", name), part("mark", join), part(thing !== "journal" && said.length <= SHORT ? "price" : "when", said)] };
  }
  return null;
}
/** "Yesterday: Good walk at the lake": an entry of the journal with its day. */
export function readEntry(line) { const found = /^((?:Today|Yesterday|\w+day|\w+ \d{1,2}(?:, \d{4})?))(: )(.+)$/u.exec(line); return found && { parts: [part("when", found[1]), part("mark", found[2]), part("name", found[3])] }; }

/**
 * @param {Element} node her answer as it was drawn
 * @param {{ thing: (kind: string, words: string) => string, show: Function }} by the picture of a kind, and how one is laid on a line
 * @returns {boolean} whether it looks different now
 */
export function dressTrack(node, { thing, show }) {
  const document = node.ownerDocument, [first, list, more] = node.children ?? [], only = part => part.childNodes?.length === 1 && part.firstChild.nodeType === 3 ? part.textContent : null;
  // What she says here stands in English in every language so far, so no piece of it may be taken for a word of the app.
  const lay = (place, parts, kind) => place.replaceChildren(...parts.map(({ kind: of, text }) => { const made = document.createElement("span"); made.className = `${of === "mark" ? "money" : kind}-${of}`; made.textContent = text; made.translate = false; return made; }));
  const head = first?.tagName === "P" ? only(first) : null; if (!head || more) return false;
  if (!list) {
    const read = readFigure(head); if (!read) return false;
    first.classList.add("figure-card"); first.toggleAttribute("data-long", read.parts[0].text.length > 20); lay(first, read.parts, "figure"); show(first, "", thing(read.thing, head)); return true;
  }
  const day = /^This is what you wrote down .+:$/.test(head), journal = /(?:from|in) your journal:$/i.test(head); if (list.tagName !== "UL" || !day && !journal) return false;
  const items = [...list.children], rows = items.map(item => { const line = only(item); return line && (day ? readDay : readEntry)(line); }); if (!items.length || rows.some(row => !row)) return false;
  list.classList.add("money-list"); rows.forEach((row, at) => { items[at].classList.add("money-row"); items[at].dataset.kind = day ? "day" : "journal"; lay(items[at], row.parts, "money"); if (day) show(items[at], "", thing(row.thing, items[at].textContent)); }); return true;
}
