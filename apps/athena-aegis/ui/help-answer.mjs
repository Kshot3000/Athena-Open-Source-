// HELP-CARD-1: when something is wrong, nobody reads a grey paragraph to its
// end. The sentence that says who to call stands large, a line that listens
// has its number on a card of its own, "call a doctor if" is set apart from the
// steps before it, and an amount of medicine has its figure, how often, and
// where it ends, each in its place.
// Only the look: she says the same words in the same order as before, letter
// for letter, and what fits no form stays as it was. Nothing blinks and
// nothing moves. The sentences: care.mjs, medicine-dose.mjs.
import { RegExp } from "./kept-pattern.mjs";
import { careAnswer, numbersFor } from "./care.mjs";
import { allAmounts, GROWN } from "./medicine-dose.mjs";

const part = (kind, text) => ({ kind, text }), bare = text => text.replaceAll("**", "");
// A telephone number with its country's 1 or without: it never breaks over two lines.
const PHONE = "(?<![\\d-])(?:(?:1-)?\\d{3}-|\\(\\d{3}\\) )\\d{3}-\\d{4}(?![\\d-])", EMERGENCY = "(?:911|999|112|000|111|192|193|190|your local emergency number)";

/** A text in its sentences, each with the space behind it. "1.5" and "findahelpline.com" are no end of one. */
export const sentences = text => text.match(/[^.?!]*(?:[.?!](?![\s\u00a0]|$)[^.?!]*)*[.?!]*[\s\u00a0]*/gu).filter(Boolean);

// Which sentence of an answer in care.mjs is the one to act on: the one with the emergency number, or the first.
const CALL = new Set(["urgent", "poison", "pills", "intruder", "followed", "swallowed", "chest"]), FIRST = new Set(["gas", "monoxide", "fire", "carfire", "pet"]);
// Here nobody is hurried: the people who listen stand on a quiet card.
const LISTEN = new Set(["self", "low", "means", "other", "now", "hurt", "assault", "child", "worn", "rest"]);
// "Call 911 now if it is strong", "Ruf jetzt 112 an, wenn", "Llama ahora al 112 si": what comes before the condition is large.
const UNLESS = /^(.{4,60}?)(,? )((?:if|even if|wenn|auch wenn|falls|si|aunque|même si|se|anche se|mesmo)[ '’].+)$/su;

/** The large sentence of a card: what to do, and on what condition. */
function told(sentence, kind) {
  const [, words, end] = /^(.*?)([\s\u00a0]*)$/su.exec(sentence), split = UNLESS.exec(words);
  return { card: kind, parts: [...(split ? [part("most", split[1]), part("mark", split[2]), part("rest", split[3])] : [part("most", words)]), part("mark", end)].filter(({ text }) => text) };
}
/** A sentence with a number to call, which is what somebody looks for in it. */
function line(sentence, number) {
  const at = sentence.indexOf(number); if (at < 0) return null;
  const lead = sentence.slice(0, at), [, end, rest, space] = /^([,.]?[\s\u00a0]*)(.*?)([\s\u00a0]*)$/su.exec(sentence.slice(at + number.length));
  return { card: "line", parts: [part("lead", lead), part("most", number), part("mark", end), part("rest", rest), part("mark", space)].filter(({ text }) => text) };
}
/**
 * One of the answers in care.mjs as [{ card, parts } or { text }], in her order, or null. In every language of the app.
 * @param {string} text her first paragraph
 * @param {string} kind which kind of trouble it is
 * @param {string[]} numbers who comes and who listens there
 */
export function readCare(text, kind, numbers = numbersFor(kind)) {
  const all = sentences(text), [emergency, listens] = numbers, found = [], digits = /^\d[\d ]*\d/.exec(listens)?.[0];
  // "988 (call or text)", or "988 (Anruf oder SMS)"; an address where there is no number.
  const lines = new RegExp(digits ? `(?<!\\d)${digits}(?!\\d)(?: \\([^()]+\\))?` : listens.replace(/[.()]/g, "\\$&"), "u");
  const main = CALL.has(kind) ? all.findIndex(each => each.includes(emergency)) : FIRST.has(kind) ? 0 : -1;
  all.forEach((each, at) => {
    const phone = new RegExp(PHONE, "u").exec(each)?.[0] ?? (LISTEN.has(kind) ? lines.exec(each)?.[0] ?? "" : "");
    // "Then call 911, or 988": both numbers are meant, so it stays one sentence.
    const made = at === main ? told(each, kind === "gas" || kind === "monoxide" || kind === "fire" || kind === "carfire" ? "out" : "now") : !phone ? null : each.includes(emergency) && kind === "now" ? { card: "line", parts: told(each).parts } : line(each, phone);
    // "They charge a fee." belongs to the number before it.
    const last = found.at(-1);
    if (!made && last?.card === "line" && at === all.length - 1 && each.length < 40 && !/[?]/.test(each) && !last.parts.some(({ kind }) => kind === "rest")) last.parts.push(part("rest", each));
    else if (made) found.push(made);
    else if (last && !last.card) last.text += each; else found.push({ text: each });
  });
  return found.some(({ card }) => card) ? found : null;
}

/** A chat that was kept does not say any more which answers were these. Her sentence does: the kind of trouble, or "". */
export const careKind = (text, say = each => each, tag) => text.length < 120 ? "" : [...CALL, ...FIRST, ...LISTEN].find(kind => text.startsWith(say(careAnswer(kind, { tag })[0]))) ?? "";

// When to get help, in her other answers. A paragraph that begins like this is set apart, and nothing else is.
const START = "(?:(?:Then|Please|Or) )?", SIGNS = [
  ["now", `${START}(?:[Cc]all |[Dd]ial )?(?:${EMERGENCY})(?= (?:now|right now|if|for|when|with|from|or|and)\\b|[:,.])`], ["now", `(?:Gave too much\\? )?(?:${START}[Cc]all )(?:Poison Help|your poison line)\\b`],
  ["go", `${START}(?:(?:[Gg]o|[Tt]ake (?:them|him|her|it)) (?:now |straight )?)?(?:[Tt]o )?(?:[Aa]n? |the (?:nearest )?)?[Ee]mergency (?:room|vet)\\b(?! (?:visits?|bills?|costs?|doctors?|nurses?|is|was)\\b)`], ["go", "Go now\\b"],
  ["doctor", `${START}(?:(?:[Cc]all|[Ss]ee) (?:the|your|a|their) (?:doctor|vet|dentist|midwife)\\b|[Hh]ave a doctor look\\b|(?:A|The) (?:doctor|dentist|vet) (?:today|now|if)\\b|[Gg]o to urgent care\\b)`],
].map(([kind, form]) => [kind, new RegExp(`^${form}`, "u")]);
/** "now" (call), "go" (to an emergency room), "doctor", or "" for every other paragraph. */
export const signOf = text => text.length > 560 || /:\s*$/.test(text) ? "" : SIGNS.find(([, form]) => form.test(text))?.[0] ?? "";

// What is said of an amount, and how the sentence falls apart. Only sentences the app itself wrote are known: a model's figure gets no card.
let amounts = null;
const AMOUNT = new RegExp("^([\\d.]+ mL)( )((?:of|is what) .+?)(, )(every .+? needed)(, )(never more than .+? 24 hours)(\\. )(.+)$", "su");
const TABLET = new RegExp("^(For a healthy grown-up, as the label says)(: )(1 tablet of 200 mg)( )(every 4 to 6 hours)(\\. )(If that doesn't help, 2 at a time\\.)( )(No more than 6 in 24 hours .+)$", "su"), KIND = new RegExp("^(.+? Strength, \\d+ mg)(: )(2 tablets|2 every \\d hours)( |, )(every .+? hours(?=,))?(, )?(no more than \\d+ in 24 hours)(\\.)$", "u");
/** A paragraph that names an amount: { parts, tail } or null. */
export function readDose(text) {
  amounts ??= allAmounts().map(bare);
  const own = amounts.find(each => text.startsWith(each)); // The table follows with "By weight:".
  if (own) { const [, most, gap, of, a, often, b, never, c, rest] = AMOUNT.exec(own.trimEnd()); return { parts: [part("most", most), part("mark", gap), part("rest", of), part("mark", a), part("often", often), part("mark", b), part("never", never), part("mark", c), part("rest", rest), part("mark", own.slice(own.trimEnd().length))].filter(({ text }) => text), tail: text.slice(own.length) }; }
  if (text !== bare(GROWN.ibu.split("\n\n")[0])) return null;
  const [, lead, a, most, b, often, c, more, d, never] = TABLET.exec(text);
  return { parts: [part("lead", lead), part("mark", a), part("most", most), part("mark", b), part("often", often), part("mark", c), part("more", more), part("mark", d), part("never", never)], tail: "" };
}
/** The two strengths of Tylenol, each with its own amount. */
export function readKind(text) {
  const own = GROWN.acet.split("\n").some(each => each === `- ${text}`) && KIND.exec(text); if (!own) return null;
  const [, lead, a, most, b, often = "", c = "", never, end] = own; return [part("lead", lead), part("mark", a), part("most", most), part("mark", b), part("often", often), part("mark", c), part("never", never), part("mark", end)].filter(({ text }) => text);
}

const CLASS = { mark: "money-mark", lead: "figure-lead", most: "figure-most", rest: "figure-rest" };
/** Takes the next letters of a block out of it, with all that is bold or a link in them, and lays them in a part of their own. */
export function take(block, length, name) {
  const document = block.ownerDocument, range = document.createRange(), walker = document.createTreeWalker(block, 4 /* NodeFilter.SHOW_TEXT */); let left = length, at = null;
  while (left > 0 && (at = walker.nextNode())) { if (at.data.length >= left) break; left -= at.data.length; }
  range.setStart(block, 0); if (at) range.setEnd(at, left); else range.setEndAfter(block.lastChild);
  const made = document.createElement("span"); if (name) made.className = name; made.translate = false; made.append(range.extractContents()); return made;
}
function lay(block, pieces) {
  const made = pieces.map(({ card, parts, text }) => {
    if (!card) return take(block, text.length, "help-said");
    const box = block.ownerDocument.createElement("span"), most = parts.find(({ kind }) => kind === "most")?.text ?? ""; box.className = "help-card"; box.dataset.help = card; box.toggleAttribute("data-long", most.length > 30);
    box.append(...parts.map(({ kind, text }) => take(block, text.length, CLASS[kind] ?? `dose-fact dose-${kind}`))); return box;
  });
  block.replaceChildren(...made); block.classList.add("help-words");
}
/** Every number to call keeps together and can be found at a glance. */
function numbers(block, more = []) {
  const document = block.ownerDocument, form = new RegExp([PHONE, ...more.filter(each => /^\d[\d ]*$/.test(each)).map(each => `(?<![\\d-])${each}(?![\\d-])`)].join("|"), "gu"), walker = document.createTreeWalker(block, 4), texts = []; let at;
  while ((at = walker.nextNode())) if (!at.parentElement.closest("a,code,pre,.help-number")) texts.push(at);
  for (const text of texts) for (let hit, rest = text; (hit = [...rest.data.matchAll(form)][0]);) { const number = rest.splitText(hit.index), made = document.createElement("span"); rest = number.splitText(hit[0].length); made.className = "help-number"; made.translate = false; number.replaceWith(made); made.append(number); }
}

/**
 * @param {Element} node her answer as it was drawn
 * @param {string} source "care", "exact" or nothing
 * @param {{ care?: string, say?: (text: string) => string }} by which kind of trouble care.mjs answered, and what turns its sentence into the owner's language
 * @returns {boolean} whether it looks different now
 */
export function dressHelp(node, source, { care = "", say } = {}) {
  const blocks = [...node.children ?? []], first = blocks[0]; if (!first) return false; let done = false;
  if (!source && first.tagName === "P") care ||= careKind(first.textContent, say);
  if (source === "care" || !source && care) {
    const who = numbersFor(care), read = first.tagName === "P" && care ? readCare(first.textContent, care, who) : null; if (read) lay(first, read);
    numbers(node, [who[0], who[1].replace(/ \(.*$/, "")]); return true;
  }
  for (const block of blocks) {
    const text = block.textContent;
    if (block.tagName === "UL" && !source) { const rows = [...block.children].map(item => readKind(item.textContent)); if (rows.length && !rows.includes(null)) { block.classList.add("dose-kinds"); rows.forEach((parts, at) => lay(block.children[at], [{ card: "dose", parts }])); done = true; } continue; }
    if (block.tagName !== "P") continue;
    const dose = source ? null : readDose(text); if (dose) { lay(block, [{ card: "dose", parts: dose.parts }, ...(dose.tail ? [{ text: dose.tail }] : [])]); done = true; continue; }
    const sign = signOf(text); if (!sign) continue; done = true;
    // An answer that opens with "Call 911 now." says it as large as the ones above.
    const head = block === first && sign !== "doctor" ? sentences(text) : [], opens = head.length && /\bnow\b/.test(head[0]) && head[0].trimEnd().length < 64;
    if (opens) lay(block, [told(head[0], "now"), ...(head.length > 1 ? [{ text: head.slice(1).join("") }] : [])]); else { block.classList.add("help-sign"); block.dataset.help = sign; }
    numbers(block, ["911", "988", "112", "999", "000"]);
  }
  if (new RegExp(PHONE, "u").test(node.textContent)) numbers(node);
  return done;
}
