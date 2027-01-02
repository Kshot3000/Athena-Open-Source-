// WORD-CARD-1: what she says about words has a look of its own in the chat. What
// a word means stands on a leaf of the dictionary, rhymes and other words stand
// apart instead of behind commas, a spelling is laid in letters, and a phrase in
// another language stands large over how it is said, its strong parts in gold.
// As with money (money-answer.mjs) she says the same words as before, letter for
// letter: the parts are read from her own line, and what fits no form stays a
// sentence. The commas and dashes that the look stands for are still there for
// copying, for reading aloud and for a screen reader.
import { RegExp } from "./kept-pattern.mjs";

// A node here is { of: class name, tag, text } or { of, tag, kids }. Pure until dressWords.
const node = (of, text, tag = "span") => ({ of, tag, text }), mark = text => node("money-mark", text), box = (of, kids, tag = "span") => ({ of, tag, kids: kids.filter(kid => kid && (kid.kids || kid.text)) });
const BOLD = "\\*\\*[^*\\n]+\\*\\*", bare = text => text.replaceAll("*", "");
/** A sentence with its bold words, and with those in italics as something to say or to read. */
const sentence = text => text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/).filter(Boolean).map(piece => piece.startsWith("**") ? node("", bare(piece), "strong") : piece.startsWith("*") ? node("", bare(piece), "em") : node("", piece));

// ── How it sounds ───────────────────────────────────────────────
/** "buh-NAN-uh": the strong part is the one in capitals. */
const beats = (text, tag = "span") => box("term-beats", text.split(/([\s-]+)/).filter(Boolean).map(piece => node(/^[^a-z]*[A-Z]{2}[^a-z]*$/.test(piece) ? "term-beat" : "", piece)), tag);
const SOUND = "[\\p{L}\\p{M}'’]+(?:[-, ]+[\\p{L}\\p{M}'’]+)*[?.!]?", isSound = text => /^[A-Za-z'’ -]+$/.test(text) && /[a-z]/.test(text) && (/[A-Z]{2}/.test(text) || /-/.test(text));

// ── A spelling ──────────────────────────────────────────────────
const SPELT = "\\p{L}(?:-\\p{L})*(?:, \\p{L}(?:-\\p{L})*)*";
/** "N-E-C": one tile for each letter. Two words have a gap between them. */
const tiles = text => box("term-tiles", text.split(", ").flatMap((word, at) => [at ? mark(", ") : null, { ...box("term-tile-row", word.split("-").flatMap((letter, i) => [i ? mark("-") : null, node("term-tile", letter)])), long: word.length > 23 }]));
const lettersOf = text => text.toUpperCase().replace(/[^\p{L}]/gu, "");
const SPELLINGS = [
  // "Necessary: N-E-C-E-S-S-A-R-Y."
  [new RegExp(`^()(\\p{L}[\\p{L}' -]*)(: )(${SPELT})(\\.)()$`, "u")],
  // "**Gracias** is spelled G-R-A-C-I-A-S."
  [new RegExp(`^()(${BOLD})( is spelled )(${SPELT})(\\.)()$`, "u")],
  // "“recieve” is not in my dictionary. The closest is **receive**: R-E-C-E-I-V-E. It could also be relieve."
  [new RegExp(`^(“[^”]+” is not in my dictionary\\. The closest is )(${BOLD})(: )(${SPELT})(\\.)((?: It could also be .+\\.)?)$`, "u")],
];
function spelling(text) {
  for (const [form] of SPELLINGS) {
    const found = form.exec(text); if (!found) continue; const [, lead, word, join, spelt, stop, rest] = found;
    // Only letters that are those of the word.
    if (lettersOf(bare(word)) !== lettersOf(spelt) || lettersOf(spelt).length < 2) return null;
    return [box("term-card term-spelt", [node("figure-lead", lead), node("term-of", bare(word)), mark(join), tiles(spelt), mark(stop), ...after(rest)], "p")];
  }
  return null;
}
/** The rest of a sentence, without the space or the sign before it. */
const after = text => { const gap = /^(?:[.,:] ?|\s+)?/.exec(text)[0], rest = text.slice(gap.length); return /^[.\s]*$/.test(rest) ? [mark(text)] : [mark(gap), box("figure-rest", sentence(rest))]; };

// ── What a word means: a leaf of the dictionary ─────────────────
const KIND = "(?:noun|verb|adjective|adverb)", HEAD = new RegExp(`^(${BOLD})(, )(${KIND})(: |:)(.*)$`, "u"), FORM_OF = new RegExp(`^(“[^”]+” is a form of ${BOLD}\\.)( ?)(.*)$`, "su");
const sense = (text, tag) => { const found = /^(.+?)(\. For example: )(“.+”)$/.exec(text); return box("term-sense", found ? [node("term-means", found[1]), mark(found[2]), node("term-example", found[3])] : [node("term-means", text)], tag); };
const ENDS = /^(?:(Similar)(: )([^.]+(?:\.[^ ][^.]*)*)(\. ?))?(?:(Opposite)(: )([^.]+(?:\.[^ ][^.]*)*)(\. ?))?(The Dictionary page has .+ more meanings?\.)?$/;
function meaning(blocks) {
  const kids = [], form = FORM_OF.exec(blocks[0].text ?? ""); let at = 0, entries = 0; if (form && !form[3]) { kids.push(box("term-from", sentence(form[1]), "p")); at = 1; }
  for (; at < blocks.length; at++) {
    const { text, items, ordered } = blocks[at]; if (items) return null; const head = HEAD.exec(text);
    if (head) {
      const [, word, comma, kind, colon, rest] = head, list = !rest && blocks[at + 1]?.items; if (!rest && (!list || !blocks[at + 1].ordered)) return null;
      kids.push(box("term-head", [node("term-name", bare(word), "strong"), mark(comma), node("term-kind", kind), mark(colon), ...(rest ? [sense(rest)] : [])], "p")); entries++;
      if (list) { kids.push(box("term-senses", list.map(item => sense(item, "li")), "ol")); at++; } continue;
    }
    const end = entries && at === blocks.length - 1 && text && ENDS.exec(text); if (!end || ordered) return null;
    const row = (name, colon, words, stop) => name ? [box("term-near", [node("term-label", name), mark(colon), node("term-list", words)]), mark(stop)] : [];
    kids.push(box("term-ends", [...row(...end.slice(1, 5)), ...row(...end.slice(5, 9)), node("term-more", end[9] ?? "")], "p"));
  }
  return entries ? [box("term-leaf", kids, "div")] : null;
}
/** Sentences with the word in them, as somebody wrote them. */
function examples(blocks) {
  const [only, more] = blocks, lines = only.items && !only.ordered ? only.items : only.text ? [only.text] : []; if (more || !lines.length || lines.some(line => !/^“[^“”]+”$/.test(line))) return null;
  return [box("term-leaf term-quotes", only.items ? [box("term-senses", lines.map(line => box("term-sense", [node("term-example", line)], "li")), "ul")] : [box("term-sense", [node("term-example", lines[0])], "p")], "div")];
}

// ── Rhymes and other words: a field of words ────────────────────
const WORDY = "[\\p{L}\\d][\\p{L}\\d' .’/-]*", LIST = `(?:${WORDY}|\\*\\*${WORDY}\\*\\*)(?:, (?:${WORDY}|\\*\\*${WORDY}\\*\\*))*`;
const some = text => box("term-some", text.split(", ").flatMap((word, at) => [at ? mark(", ") : null, node("term-one", bare(word))]));
const FIELDS = [
  new RegExp(`^(Rhymes with ${BOLD})(: )(${LIST})(\\.)$`, "u"), new RegExp(`^(Other words for ${BOLD})(: )(${LIST})(\\.)$`, "u"), new RegExp(`^((?:[\\p{L}\\d]+-letter words|Words) that (?:start|end) with ${BOLD})(: )(${LIST})(\\.)$`, "u"),
  new RegExp(`^((?:More|Finer|Simpler|Shorter|Longer|Stronger|Other) words for ${BOLD}(?: that start with ${BOLD}| with [a-z]+ letters)?|(?:More|[A-Z][a-z]+-syllable) rhymes with ${BOLD}|(?:Good|More good) words about a person that start with ${BOLD}|[A-Z][a-z]+ that start with ${BOLD})(: )(${LIST})(\\.)$`, "u"),
  new RegExp(`^(Close, but not a full rhyme|With all the letters|(?:No word I know uses all the letters\\. )?Shorter ones|No word in my dictionary rhymes fully with ${BOLD}\\. These come close)(: )(${LIST})(\\.)$`, "u"),
];
const TITLES = new RegExp(`^(Rhymes with ${BOLD}|Other words for ${BOLD}, by what it means|The opposite of ${BOLD} depends on what you mean)(:)$`, "u");
const ROWS = [
  [new RegExp(`^\\*\\*([^*:]+)(:)\\*\\*( )(${LIST})$`, "u"), ([, label, colon, gap, words]) => [node("term-label", label), mark(colon + gap), some(words)]],
  [new RegExp(`^\\*\\*(${LIST})\\*\\*(, when it means: |: )(.+)$`, "u"), ([, words, join, means]) => [some(words), mark(join), node("term-means", means)]],
];
function field(blocks) {
  const kids = []; let at = 0, from = null;
  for (; at < blocks.length; at++) {
    let { text, items, ordered } = blocks[at];
    if (items) { const rows = !ordered && at && items.map(item => { for (const [form, look] of ROWS) { const found = form.exec(item); if (found) return box("term-group", look(found), "li"); } return null; }); if (!rows || rows.includes(null)) return null; kids.push(box("term-groups", rows, "ul")); continue; }
    if (!at) { const form = FORM_OF.exec(text); if (form?.[3]) { from = form; text = form[3]; } }
    const lead = from && !at ? [box("term-from", sentence(from[1])), mark(from[2])] : [], title = TITLES.exec(text); if (title) { if (!blocks[at + 1]?.items) return null; kids.push(box("term-top", [...lead, box("", sentence(title[1])), mark(title[2])], "p")); continue; }
    const found = FIELDS.map(form => form.exec(text)).find(Boolean); if (!found) return null;
    kids.push(box(at ? "term-top term-also" : "term-top", [...lead, box("", sentence(found[1])), mark(found[2]), some(found[3]), mark(found[4])], "p"));
  }
  return [box("term-field", kids, "div")];
}

// ── One word as the answer: the card of a figure ────────────────
const BOOK = "signs/books", MARBLES = "signs/words", VOICE = "signs/voice", LETTERS = "signs/guess", GLOBE = "signs/language";
const RESULT = `(?:an? )?(${BOLD}(?:(?:, | or | and |, and )(?:an? )?${BOLD})*)`, FACTS = [
  [new RegExp(`^(.*?The (?:opposite|nearest to an opposite) of ${BOLD} is )${RESULT}(.*)$`, "su"), MARBLES],
  [new RegExp(`^(${BOLD} is said )${RESULT}(.*)$`, "su"), VOICE], [new RegExp(`^(${BOLD} has )(\\*\\*[\\d or]+ syllables?\\*\\*)(.*)$`, "su"), VOICE], [/^()(\*\*\d+ syllables?\*\*)( in all: .*)$/su, VOICE],
  [new RegExp(`^(${BOLD} makes )${RESULT}(\\.)$`, "u"), LETTERS],
  [new RegExp(`^()(${BOLD}, ${BOLD}, ${BOLD})(\\.)$`, "u"), BOOK],
  [new RegExp(`^((?:${BOLD}|“[^”]+” is a form of ${BOLD}, which) (?:is|can be) (?:an? )?)${RESULT}((?:, most often the first)?\\.)$`, "u"), BOOK],
  [new RegExp(`^((?:“[^”]+” is a form of ${BOLD}\\. )?The (?:plural|singular|past tense|past participle)(?: of ${BOLD})? is (?:the same: )?)${RESULT}(.*)$`, "su"), BOOK], [new RegExp(`^(${BOLD} is already the plural\\. One of them is an? )${RESULT}(\\.)$`, "u"), BOOK],
];
/** Too long for the largest letters. Signs of Japanese and Chinese are twice as wide. */
const wide = text => text.replace(/[\u3000-\u9fff\uac00-\ud7af]/g, "##").length;
const thing = name => ({ name: "--thing", value: `url("./assets/${name}.webp")` });
function fact(text) {
  for (const [form, picture] of FACTS) {
    const found = form.exec(text); if (!found) continue; const rest = found.at(-1), most = found[2], lead = text.slice(0, text.length - rest.length - most.length);
    const said = picture === VOICE && most.split("**").filter((_, at) => at % 2).every(isSound) ? box("figure-most", most.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(piece => piece.startsWith("**") ? beats(bare(piece)) : node("term-or", piece))) : box("figure-most", most.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(piece => piece.startsWith("**") ? node("", bare(piece)) : node("term-or", piece)));
    const split = /^: (.+)\.$/.exec(rest), sounds = split && split[1].split(" or ").every(isSound) && split[1].split(/( or )/);
    return [{ ...box("figure-card", [box("figure-lead", sentence(lead)), said, ...(sounds ? [mark(": "), box("figure-rest", sounds.map(piece => piece === " or " ? node("term-or", piece) : beats(piece))), mark(".")] : after(rest))], "p"), style: thing(picture), long: wide(bare(most)) > 20 }];
  }
  return null;
}

// ── Words of another language ───────────────────────────────────
const SAY = new RegExp(`^(Written \\*[^*]+\\*\\. )?(Say it: )\\*(${SOUND})\\*$`, "u");
const SAID = [new RegExp(`^(In [\\p{L} ]+)(: )(${BOLD})()$`, "u"), new RegExp(`^(In [\\p{L} ]+ it is written)(: )(${BOLD})()$`, "u"), new RegExp(`^(“[^”]+” is [\\p{L}, ]+ for )()(${BOLD}(?: or ${BOLD})*)(\\.?)$`, "u"), new RegExp(`^()()(${BOLD})()$`, "u")];
function phrase(blocks) {
  if (blocks.some(({ items }) => items)) return null; const found = SAID.map(form => form.exec(blocks[0].text)).find(Boolean); if (!found || !found[1] && !SAY.test(blocks[1]?.text ?? "")) return null;
  const [, lead, join, most, stop] = found;
  return [{ ...box("figure-card term-phrase", [box("", [node("figure-lead", lead), mark(join), box("figure-most", most.split(/( or )/).map(piece => node(piece === " or " ? "term-or" : "", bare(piece)))), mark(stop)], "p"),
    ...blocks.slice(1).map(({ text }) => { const say = SAY.exec(text); return say ? box("term-say", [...(say[1] ? [box("term-written", sentence(say[1]))] : []), node("", say[2]), beats(say[3], "em")], "p") : box("figure-rest", sentence(text), "p"); })], "div"), style: thing(GLOBE), long: wide(bare(most)) > 15 }];
}
const PHRASE = new RegExp(`^(?:([^*]+?)(: | )(?<=: |\\? ))?(${BOLD})(?:(, say )\\*(${SOUND})\\*)?$`, "u");
function phrases(blocks) {
  const [first, second, more] = blocks, list = first.items ? first : second, head = first.items ? null : /^(In [\p{L} ]+)(:)$/u.exec(first.text); if (more || !list?.items || !first.items && !head || first.items && second) return null;
  const rows = list.items.map(item => { const found = PHRASE.exec(item); if (!found || !list.ordered && !found[1]) return null; const [, means, join, said, say, sound] = found;
    return box("term-row", [...(means ? [node("term-means", means), mark(join)] : []), node("term-said", bare(said)), ...(say ? [mark(say), beats(sound, "em")] : [])], "li"); });
  return rows.includes(null) ? null : [box("term-field", [head && box("term-top", [node("", head[1]), mark(head[2])], "p"), { ...box("term-rows", rows, list.ordered ? "ol" : "ul") }], "div")];
}

/** Her answer as paragraphs and lists: [{ text }, { items, ordered }], bold and italics still marked. */
export const blocksOf = text => text.split("\n\n").map(part => { const lines = part.split("\n"), ordered = /^\d+\. /.test(lines[0]), form = ordered ? /^\d+\. / : /^- /; return lines.every(line => form.test(line)) ? { items: lines.map(line => line.replace(form, "")), ordered } : { text: part }; });
/**
 * @param {{ text?: string, items?: string[], ordered?: boolean }[]} blocks
 * @param {string} source "words" or "sayin"; any other answer may only be a spelling or, in a child's profile, a word
 * @returns the nodes of the card, or null when it stays as it is
 */
export function readWords(blocks, source) {
  const [first, second] = blocks, alone = first?.text && !second ? first.text : ""; if (!first) return null;
  const spelt = alone && spelling(alone); if (spelt) return spelt;
  if (source === "sayin") return phrases(blocks) ?? phrase(blocks);
  if (source === "words") return meaning(blocks) ?? examples(blocks) ?? field(blocks) ?? (alone ? fact(alone) : null);
  return source === "exact" ? field(blocks) ?? (alone ? fact(alone) : null) : null;
}

/** The blocks of an answer that was drawn, or null when something stands in it that is no plain text. */
function drawn(place) {
  const line = part => { let text = ""; for (const each of part.childNodes) { const own = each.textContent, sign = each.nodeType === 3 ? "" : { STRONG: "**", EM: "*" }[each.tagName]; if (sign === undefined || own.includes("*") || sign && each.children.length) return null; text += sign + own + sign; } return text; };
  const blocks = []; for (const part of place.children ?? []) {
    if (part.tagName === "P") blocks.push({ text: line(part) }); else if (/^[OU]L$/.test(part.tagName)) blocks.push({ items: [...part.children].map(line), ordered: part.tagName === "OL" }); else return null;
    if (blocks.at(-1).text === null || blocks.at(-1).items?.includes(null)) return null;
  }
  return blocks;
}
/**
 * @param {Element} place her answer as it was drawn
 * @param {string} source
 * @returns {boolean} whether it looks different now
 */
export function dressWords(place, source) {
  const document = place.ownerDocument, blocks = drawn(place), read = blocks?.length ? readWords(blocks, source) : null; if (!read) return false;
  // An English dictionary stays English: a pack made "coins made von silver" of "coins made of silver".
  const make = ({ of, tag, text, kids, style, long }) => { const made = document.createElement(tag); if (of) made.className = of; made.translate = false; if (style) made.style.setProperty(style.name, style.value); if (long) made.dataset.long = "true"; if (kids) made.append(...kids.map(make)); else made.textContent = text; return made; };
  place.replaceChildren(...read.map(make)); return true;
}
