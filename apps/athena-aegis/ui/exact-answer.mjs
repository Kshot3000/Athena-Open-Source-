// EXACT-CARD-1: what the app works out itself stands on a card like a night's
// sleep or a weight does (track-answer.mjs): the result large, the question it
// belongs to small above it, and a thing beside it. A coin lies on the side it
// fell on, each die shows the number that was rolled, a clock has its hands
// and a calendar leaf its date where her sentence says.
// She says the same words as before, letter for letter: the parts are read
// from her own line, nothing is worked out here, and what fits no form stays a
// sentence. So does all that is about an emergency or a medicine.
import { RegExp } from "./kept-pattern.mjs";
const N = "\\d[\\d,]*(?:\\.\\d+)?", CASH = `[-−]?[$€£]${N}`, part = (kind, text) => ({ kind, text }), one = form => new RegExp(`^${form}$`, "u");
// What is measured, and the thing that stands for it.
const KINDS = [
  ["exact/gauge", "(?:miles?|kilometers?) an hour|meters? a second|knots?|PSI|bar|kilopascals?|watts?|kilowatts?|horsepower"],
  ["exact/ruler", "millimeters?|centimeters?|kilometers?|meters?|inch(?:es)?|foot|feet|yards?|miles?|cm|mm|km|m|square [a-z]+|acres?|hectares?"],
  ["track/weight", "kilograms?|grams?|kg|g|pounds?|ounces?|stone|tons?"], ["exact/jug", "milliliters?|liters?|teaspoons?|tablespoons?|fluid ounces?|cups?|pints?|quarts?|gallons?"],
  ["toys/computer", "(?:kilo|mega|giga|tera)bytes?"], ["house/temperature", "°[FC]"],
].map(([thing, words]) => [thing, words, new RegExp(`^[-−]?${N} ?(?:${words})(?![a-z])`, "u")]);
const LASTS = "(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)", UNIT = `(?: (?:${[...KINDS].reverse().map(([, words]) => words).slice(1).join("|")}|${LASTS})|°[FC])`, AMOUNT = `[-−]?${N}${UNIT}`;
const LONG = `${N} ${LASTS}(?:(?:,| and|, and)? ${N} ${LASTS})*`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], DATE = `(?:\\w+day, )?(?:${MONTHS.join("|")}) \\d{1,2}, \\d{4}`, TIME = "\\d{1,2}:\\d{2} [AP]M";
const MONEY = "track/money", SUM = "exact/abacus", DAYS = "signs/calendar", TIMER = "clock/timer", LUCK = "signs/wheel";
const SIGNS = `(?:[\\d\\s.,+×÷^()$€£%−-]|plus|minus|of|off)+`;
/** The thing for an amount with its unit, or for a length of time. */
const thingOf = amount => new RegExp(`^${LONG}$`, "u").test(amount) ? /(?:day|week|month|year)/.test(amount) ? DAYS : TIMER : KINDS.find(([, , form]) => form.test(amount))?.[0] ?? SUM;
const cashed = lead => /[$€£]|% off /.test(lead) ? MONEY : SUM;
/** A date or a time in her words shows on the leaf and on the clock. */
const dated = text => { const found = new RegExp(`(${MONTHS.join("|")}) (\\d{1,2}), \\d{4}`, "u").exec(text); return found ? { leaf: [found[1].slice(0, 3), found[2]] } : {}; };
const timed = text => { const found = /(\d{1,2}):(\d{2}) [AP]M/.exec(text); return found ? { clock: [Number(found[1]) % 12 * 30 + Number(found[2]) / 2, Number(found[2]) * 6] } : {}; };

// Each form gives the lead, the figure, what joins it to the rest, and the rest. The first that fits wins.
const EXACT = [
  [`(It is |)(${TIME})()((?: on \\w+)?(?: in .+)?\\.)`, (lead, most) => timed(most)],
  [`(It is |That is today, |)(${DATE})(, |)(.*\\.)`, (lead, most) => dated(most)],
  [`()(${N} days?)(\\. )(It falls on ${DATE}\\.)`, (lead, most, rest) => dated(rest)],
  [`()(${LONG})(, |)((?:until ${TIME}|which is ${LONG}|)\\.)`, (lead, most, rest) => ({ thing: thingOf(most) })],
  [`((?:The square root of )?${SIGNS} is (?:about )?)([-−]?${N}|${CASH})(\\. ?)(.*)`, lead => ({ thing: cashed(lead) })],
  [`(An? ${N}% (?:tip|tax|sales tax) on ${CASH} is )(${CASH})(, )(so .+\\.)`, () => ({ thing: MONEY })],
  [`((?:.+\\. )?Each of the \\d+ pays )(${CASH})(\\. ?)(.*)`, () => ({ thing: MONEY })],
  [`((?:${N} (?:foot|×) ${N}(?: feet)?|${AMOUNT}(?: of \\w+(?: \\w+)?)?) (?:is|are|weighs?) (?:about )?)(${AMOUNT})(, |\\. ?)(.*)`, (lead, most) => ({ thing: thingOf(most) })],
  // EXACT-CARD-2: a yes or a no, pay for a year, the week, the clocks, somebody's age, the way of a marathon.
  [`()(Yes|No)(, )(${N} is (?:prime\\. Only 1 and ${N} divide it|[\\d ×]+)\\.)`, () => ({ thing: SUM })], [`()(Yes|No)(, )(February \\d{4} has 2[89] days\\.)`, () => ({ thing: DAYS })],
  [`()(About ${CASH} (?:a year|an hour))(, )(${CASH} .+ before tax\\.)`, () => ({ thing: MONEY })], [`()(Week \\d{1,2})( )(of \\d{4}, counting weeks from Monday\\.)`, () => ({ thing: DAYS })],
  [`(The clocks go (?:forward|back) .{3,24}? on )(${DATE})(, )(at .+\\.)`, (lead, most) => dated(most)],
  [`()(\\d{1,3})(, )(or \\d{1,3} if this year's birthday is still to come\\.)`, () => ({ thing: "plan/cake" })],
  [`((?:A|The|An|Half a) [a-z ]{3,24} is )(${N} miles)(, or )(${N} km\\.)`, () => ({ thing: "toys/shoe" })],
].map(([form, look]) => [one(form), look]);
const CARD = { ace: "A", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", jack: "J", queen: "Q", king: "K" }, SUITS = { hearts: "♥", diamonds: "♦", clubs: "♣", spades: "♠" };
const side = word => `exact/${word.toLowerCase()}`, sides = list => list.match(/heads|tails/gi).map(side);
/** Dice of six sides show what was rolled. She says so herself when they have more or fewer. */
const faces = (list, said) => { const rolls = list.match(/\d+/g).map(Number); return !/-sided/.test(said) && rolls.every(roll => roll > 0 && roll < 7) ? rolls.map(roll => `exact/die${roll}`) : ["signs/wheel"]; };
const ROLLS = `${N}(?:, ${N})*(?: and ${N})?`, SIDED = "(?: with (?:an? )?\\d+-sided (?:die|dice))?";
const CHANCE = [
  [`()(Heads|Tails)()(\\.)`, (lead, most) => ({ pieces: [side(most)] })],
  // The same two in the other languages (answer-abroad.mjs), and one die.
  ["()(Kopf|Cara|Face|Testa)()(\\.)", () => ({ pieces: ["exact/heads"] })], ["()(Zahl|Cruz|Pile|Croce|Coroa)()(\\.)", () => ({ pieces: ["exact/tails"] })], [`((?:Gewürfelt:|Ha salido|Vous avez fait|È uscito|Saiu) )(${N})()(\\.)`, (lead, most) => ({ pieces: faces(most, "") })],
  [`(Heads: |Tails: )(.+)()(\\.)`, lead => ({ pieces: [side(lead.slice(0, 5))] })],
  [`((?:[Hh]eads|[Tt]ails)(?:, (?:heads|tails))+\\. That is )(\\d+ heads? and \\d+ tails?)()(\\.)`, lead => ({ pieces: sides(lead) })], [`()(\\d+ heads? and \\d+ tails?)()(\\.)`, () => ({ pieces: ["exact/heads", "exact/tails"] })],
  [`(You rolled )(${N})()(${SIDED}\\.)`, (lead, most, rest) => ({ pieces: faces(most, rest) })], [`(You rolled ${ROLLS}${SIDED}(?:, (?:plus|minus) ${N})?\\. That is )(${N})()( in all\\.)`, lead => ({ pieces: faces(lead.replace(/ with .*|, (?:plus|minus).*|\. That is .*/, ""), lead) })],
  [`()((?:Ace|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Jack|Queen|King) of (?:hearts|diamonds|clubs|spades))()(\\.)`, (lead, most) => { const [rank, , suit] = most.toLowerCase().split(" "); return { card: [CARD[rank], SUITS[suit], suit] }; }],
  [`()(${N})(, |)((?:from 1 to 100)?\\.)`, () => ({ thing: LUCK })], [`()(.+)(\\. )(Picked at random from \\d+ choices\\.)`, () => ({ thing: LUCK })], [`()(\\p{L}+)()(\\.)`, () => ({ thing: LUCK })],
].map(([form, look]) => [one(form), look]);

// A figure she set in bold: "15 is **25%** of 60." The sentence round it may say anything, so it is read for what has no place on a card.
const STRONG = one(`(?:[Aa]bout )?(?:[-−]?${N}%?|${CASH}|${AMOUNT}(?: \\(${AMOUNT}\\))?|${LONG}|${TIME}|[MDCLXVI]+)`);
const GRAVE = /\b(?:911|doctors?|emergency|hospital|dos(?:e|es|age)|mg|fever|poison\w*|pharmac\w*|nurse|medicines?|tablets?|pills?|baby|babies|breath\w*|pain|sick|blood|drinks?|insulin|pregnan\w*|alcohol|drunk)\b/i;
const LONGEST = 240;

/**
 * Her sentence as { parts, thing | pieces | clock | leaf | card }, or null. Joined the parts are the sentence again.
 * @param {string} text
 * @param {string} source "exact" or "chance"
 * @param {[number, number]} strong from where to where it stands in bold
 */
export function readExact(text, source, strong = null) {
  if (text.length > LONGEST || GRAVE.test(text)) return null;
  if (strong) {
    const most = text.slice(...strong), figure = most.replace(/^about /i, ""); if (source !== "exact" || !STRONG.test(most)) return null;
    const after = text.slice(strong[1]), join = /^(?:\. |, |: )/.exec(after)?.[0] ?? "", parts = [part("lead", text.slice(0, strong[0])), part("most", most), part("mark", join), part("rest", after.slice(join.length))];
    return { parts: worded(parts), ...(timed(figure).clock ? timed(figure) : { thing: /^[-−]?[$€£]/.test(figure) ? MONEY : /[a-z°]/.test(figure) ? thingOf(figure) : SUM }) };
  }
  for (const [form, look] of source === "chance" ? CHANCE : EXACT) {
    const found = form.exec(text); if (!found) continue; const [, lead, most, join, rest] = found;
    return { parts: worded([part("lead", lead), part("most", most), part("mark", join), part("rest", rest)]), ...look(lead, most, rest) };
  }
  return null;
}
/** "15% is $7.80, $59.80 in all", one line of the tips on a bill. */
export const readTip = line => { const found = one(`(${N}%)( is )(${CASH})(, )(${CASH} in all)`).exec(line); return found && { parts: ["name", "mark", "price", "mark", "when"].map((kind, at) => part(kind, found[at + 1])) }; };
// A full stop alone is no line of its own, and no line begins with the space before it.
const worded = parts => parts.flatMap(({ kind, text }) => { const gap = kind === "rest" ? /^\s*/.exec(text)[0] : "", words = text.slice(gap.length); return [part("mark", gap), part(/^[.\s]*$/.test(words) ? "mark" : kind, words)]; }).filter(({ text }) => text);
/** "London: 11:30 PM on Friday", one line of several clocks. */
export const readPlace = line => { const found = one(`(.+?)(: )(${TIME}(?: on \\w+)?)`).exec(line); return found && { parts: [part("name", found[1]), part("mark", found[2]), part("price", found[3])], ...timed(found[3]) }; };

/**
 * @param {Element} node her answer as it was drawn
 * @param {string} source
 * @param {{ say?: (text: string) => string }} by the owner's language: a sentence it has words for is left to it
 * @returns {boolean} whether it is a card now
 */
export function dressExact(node, source, { say = text => text } = {}) {
  const document = node.ownerDocument, [first, more, end] = node.children ?? []; if (!first || end) return false;
  const make = (name, text = "") => { const made = document.createElement("span"); made.className = name; made.textContent = text; made.translate = false; return made; };
  const bold = place => { const strong = [...place.children]; if (strong.length > 1 || strong[0] && strong[0].tagName !== "STRONG") return undefined; const from = strong[0] ? (strong[0].previousSibling?.textContent ?? "").length : 0; return strong[0] ? [from, from + strong[0].textContent.length] : null; };
  const url = thing => `url("./assets/${thing}.webp")`;
  const clock = ([hour, minute]) => { const face = make("exact-clock"); face.setAttribute("aria-hidden", "true"); face.style.setProperty("--hour", `${hour}deg`); face.style.setProperty("--minute", `${minute}deg`); return face; };
  const lay = (place, parts, kind) => place.replaceChildren(...parts.map(({ kind: of, text }) => make(of === "mark" ? "money-mark" : `${kind}-${of}`, text)));
  const list = more ?? first;
  if (list.tagName === "UL" && source === "exact" && (!more || first.tagName === "P")) {
    const items = [...list.children], rows = items.map(item => bold(item) === undefined ? null : (more ? readTip : readPlace)(item.textContent)); if (rows.length < 2 || rows.includes(null)) return false;
    list.classList.add("money-list"); rows.forEach((row, at) => { items[at].classList.add("money-row"); items[at].dataset.kind = more ? "tip" : "clock"; lay(items[at], row.parts, "money"); if (row.clock) items[at].prepend(clock(row.clock)); }); return true;
  }
  if (more || first.tagName !== "P") return false; const text = first.textContent, strong = bold(first); if (strong === undefined || say(text) !== text) return false;
  const read = readExact(text, source, strong); if (!read) return false;
  first.classList.add("figure-card"); first.toggleAttribute("data-long", read.parts.find(({ kind }) => kind === "most").text.length > 20); lay(first, read.parts, "figure");
  // "8 in all.", "25% of 60.": a word or two go on beside the figure.
  const rest = read.parts.find(({ kind }) => kind === "rest")?.text ?? ""; first.toggleAttribute("data-beside", rest.length > 0 && rest.length < 12);
  const own = (name, of) => { const made = make(name); made.setAttribute("aria-hidden", "true"); Object.assign(made.dataset, of); first.prepend(made); return made; };
  if (read.clock) first.prepend(clock(read.clock)); else if (read.leaf) own("exact-leaf", { month: read.leaf[0], day: read.leaf[1] }); else if (read.card) own("exact-playing", { rank: read.card[0], suit: read.card[1], of: read.card[2] });
  else if (read.pieces?.length > 1) { const row = own("exact-pieces", {}); for (const piece of read.pieces) { const made = make("exact-piece"); made.style.setProperty("--thing", url(piece)); row.append(made); } first.dataset.pieces = "true"; }
  else { first.style.setProperty("--thing", url(read.pieces?.[0] ?? read.thing)); if (read.pieces?.[0].startsWith("exact/")) first.dataset.throw = read.pieces[0].startsWith("exact/die") ? "die" : "coin"; }
  return true;
}
