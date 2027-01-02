/**
 * TIME-LINE-1: a list that goes by time, years of a story, the days of a trip or the hours of a day, stands on one
 * line of light, with the time of each point in gold in front of it. Her words stay as they are; the colon
 * after the time is only out of sight.
 */
import { RegExp } from "./kept-pattern.mjs";
const MONTH = "jan(?:uary|uar)?|feb(?:ruary|ruar)?|mar(?:ch|z)?|märz|apr(?:il)?|may|mai|june?|juni|july?|juli|aug(?:ust)?|sept?(?:ember)?|o[ck]t(?:ober)?|nov(?:ember)?|de[cz](?:ember)?|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|janvier|février|mars|avril|juin|juillet|août|septembre|octobre|novembre|décembre|gennaio|febbraio|aprile|maggio|giugno|luglio|settembre|ottobre|dicembre|janeiro|fevereiro|março|maio|junho|julho|setembro|outubro|novembro|dezembro";
const DAYS = "mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun", WEEK = `(?:${DAYS})(?:day)?s?|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|lunes|martes|miércoles|jueves|viernes|sábado|domingo|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|segunda|terça|quarta|quinta|sexta`;
const ERA = "(?:\\s?(?:bc|bce|ad|ce|v\\. ?chr\\.|a\\. ?c\\.|d\\. ?c\\.))?", YEAR = `(?:c(?:a|irca)?\\.? |about |around |early |mid[- ]|late )?(?:\\d{1,4}s?${ERA}|\\d{1,3},\\d{3}\\s?(?:bc|bce|v\\. ?chr\\.))`, CLOCK = "\\d{1,2}(?:[:.]\\d{2})?\\s?(?:[ap]\\.?m\\.?)?(?: uhr|h)?";
const ONE = [`(?:${MONTH})\\.?(?: \\d{1,2}(?:st|nd|rd|th)?)?(?:,? \\d{3,4})?`, `\\d{1,2}\\.? (?:${MONTH})(?: \\d{3,4})?`, `(?:${WEEK})(?: (?:morning|afternoon|evening|night))?`, "(?:early |late |mid[- ]?)?(?:morning|noon|midday|lunch ?time|afternoon|evening|night|midnight)", "(?:the )?\\d{1,2}(?:st|nd|rd|th) century" + ERA,
  "(?:day|week|month|year|tag|woche|monat|jahr|día|semana|mes|año|jour|semaine|mois|année|giorno|settimana|mese|anno|dia|mês|ano)s? (?:\\d{1,3}|one|two|three|four|five|six|seven)", "(?:before|after|first|next|last)(?: the)?(?: first| next)? (?:\\d{1,3} )?(?:minutes?|hours?|days?|weeks?|months?|years?)"];
const SPAN = "(?:\\s?(?:[-–—]|to|until|bis|a|à|al)\\s?", whole = one => `(?:${one})${SPAN}(?:${one}|\\d{1,4}|today|now|present|heute))?`;
const WHEN = new RegExp(`^(?:${[...ONE, YEAR, CLOCK].map(whole).join("|")})(?: \\([^()]{2,24}\\))?$`, "iu");
// A bare number may be anything: a list of them goes by time only if each is a year, or has the look of a clock.
const BARE = /^\d{1,3}$/;
/** Whether these few words name a time: "1969", "May 1940", "Day 2", "8:00 am to 9:30 am". */
export const isWhen = words => { const text = String(words ?? "").trim(); return !!text && text.length <= 34 && !BARE.test(text) && WHEN.test(text); };
/** What stands in front of the colon of a point, as [time, how many letters with the colon], or null. */
export function leadOf(words) {
  // "8:00 am: coffee" has a colon of its own, "1914 – 1918: war" a dash.
  const text = String(words ?? "");
  for (const mark of text.matchAll(/\s?:(?=\s|$)|\s[-–—](?=\s)/gu)) { if (mark.index > 36) break; const time = text.slice(0, mark.index).trim(), rest = text.slice(mark.index + mark[0].length); if (isWhen(time) && !isWhen(rest.split(/:\s/u)[0])) return [time, text.length - rest.trimStart().length]; }
  return null;
}
/** What a numbered list names rather than tells to do one after the other: "Here are five favorites". */
const PICKS = /\b(?:favou?rites?|places|spots|ideas|options|choices|picks|reasons|ways|books|movies|films|shows|songs|games|gifts|dishes|meals|recipes|restaurants|sights|cities|breeds|tips|things|suggestions|recommendations|examples|kinds|types|benefits|hobbies|activities|questions|apps|tools|lieblings\w*|orte|ideen|gründe|tipps|lugares|ideas|razones|consejos|opciones|lieux|endroits|idées|raisons|conseils|luoghi|idee|motivi|consigli|ideias|razões|dicas)\b/iu, INORDER = /\b(?:steps?|how to|in (?:this )?order|first|then|schritte?|pasos|étapes|passaggi|passos)\b/iu;
/**
 * PICKS-1: a list of things that each have a bold name and a sentence: the name stands over its sentence on one card.
 * A numbered list only when the line before it says that these are picks; steps keep the path they follow.
 */
export function dressPicks(node) {
  for (const list of node.querySelectorAll(":scope>:is(ul,ol):not(.md-tasks,[data-things],[data-side],[class])")) {
    const points = [...list.children], lead = list.previousElementSibling?.textContent ?? ""; if (points.length < 3 || points.length > 15 || list.tagName === "OL" && (!PICKS.test(lead) || INORDER.test(lead))) continue;
    const letters = points.map(point => { const name = point.firstChild?.nodeName === "STRONG" ? point.firstChild.textContent : "", rest = firstWords(point).slice(name.length), mark = /:\s*$/u.test(name) ? /^\s*/u.exec(rest) : /^\s?[:–—-]\s+/u.exec(rest); return name.trim().length > 1 && name.length <= 44 && mark && rest.length > mark[0].length + 2 ? name.length + mark[0].length : 0; });
    if (letters.some(each => !each) || points.reduce((sum, point) => sum + point.textContent.length, 0) / points.length < 34) continue;
    list.classList.add("pick-list");
    points.forEach((point, at) => { const name = node.ownerDocument.createElement("span"), what = node.ownerDocument.createElement("div"); name.className = "pick-name"; what.className = "pick-what"; split(point, letters[at], name); hideMark(name, node.ownerDocument); what.append(...point.childNodes); point.append(name, what); });
  }
}

/** The lines of a paragraph, each as the nodes it is made of; what ends a line stays with it. */
function linesOf(paragraph) {
  for (const each of [...paragraph.childNodes]) if (each.nodeType === 3) { let rest = each, at; while ((at = /\n\s*(?=\S)/u.exec(rest.data))) rest = rest.splitText(at.index + at[0].length); if (/^\n\s*$/u.test(rest.data) && rest !== each) break; }
  const lines = [[]]; for (const each of paragraph.childNodes) { lines.at(-1).push(each); if (each.nodeName === "BR" || each.nodeType === 3 && /\n\s*$/u.test(each.data)) lines.push([]); }
  return lines.filter(line => line.some(each => each.textContent.trim()));
}
/** How many letters the bold name in front of a line has, with its colon, or 0: "**Price:** ten dollars". */
function namedBy(line) {
  const [first] = line; if (first?.nodeName !== "STRONG") return 0;
  const name = first.textContent, all = line.map(each => each.textContent).join(""), own = /:\s*$/u.test(name), rest = all.slice(name.length);
  return name.trim().length > 32 || !own && !/^\s?:\s/u.test(rest) || !rest.replace(/^\s?:/u, "").trim() ? 0 : name.length + (/^\s?:?\s*/u.exec(rest)[0].length);
}
/**
 * FACT-ROWS-1: lines that each begin with a bold name and a colon, in one paragraph or one below the other, are rows
 * of one card, and days or hours among them get the line of light. Her words and their order stay.
 */
export function dressRows(node) {
  const doc = node.ownerDocument, runs = []; let run = null;
  for (const each of [...node.children]) {
    const lines = each.tagName === "P" && !each.className && !each.querySelector("img,pre") && each.textContent.length <= 1600 ? linesOf(each) : [];
    if (lines.length && lines.every(line => namedBy(line) && line.reduce((sum, part) => sum + part.textContent.length, 0) <= 260)) { if (!run) runs.push(run = []); run.push({ paragraph: each, lines }); } else run = null;
  }
  for (const found of runs) {
    const lines = found.flatMap(each => each.lines); if (lines.length < 3 || lines.length > 24) continue;
    const list = doc.createElement("ul"), leads = lines.map(line => leadOf(line.map(each => each.textContent).join(""))), timed = leads.every(Boolean), letters = lines.map(namedBy);
    found[0].paragraph.before(list); for (const line of lines) { const point = doc.createElement("li"); point.append(...line); list.append(point); } for (const { paragraph } of found) paragraph.remove();
    if (timed) continue;
    list.className = "fact-rows";
    [...list.children].forEach((point, at) => { const name = doc.createElement("span"), what = doc.createElement("div"); name.className = "fact-name"; split(point, letters[at], name); hideMark(name, doc); what.append(...point.childNodes); point.append(name, what); });
  }
}

/** @param node an answer of hers in her own words */
export function dressTime(node) {
  for (const list of node.querySelectorAll(":scope>:is(ul,ol):not(.md-tasks,[data-things],[data-side],[class])")) {
    const points = [...list.children]; if (points.length < 3 || points.length > 40) continue;
    const leads = points.map(point => point.querySelector(":scope>p") ? null : leadOf(firstWords(point))); if (leads.some(lead => !lead)) continue;
    const { ownerDocument: doc } = node; list.classList.add("time-line");
    points.forEach((point, at) => { const when = doc.createElement("span"), what = doc.createElement("div"); when.className = "time-when"; what.className = "time-what"; split(point, leads[at][1], when); hideMark(when, doc); what.append(...point.childNodes); point.append(when, what); });
  }
}
const firstWords = point => { let words = ""; for (const each of point.childNodes) { if (each.nodeType === 1 && /^(?:UL|OL|PRE|DIV)$/.test(each.tagName)) break; words += each.textContent; if (words.length > 80) break; } return words; };
/** Moves the first `letters` letters of a point, with what they stand in, to another place. */
function split(point, letters, to) {
  let left = letters;
  while (left > 0 && point.firstChild) { const first = point.firstChild, { length } = first.textContent; if (length <= left) { to.append(first); left -= length; continue; } if (first.nodeType === 3) { first.splitText(left); to.append(first); left = 0; } else { to.append(first); left = 0; } }
}
function hideMark(when, doc) {
  const walker = doc.createTreeWalker(when, 4); let last = null, at; while ((at = walker.nextNode())) if (at.data.trim()) last = at;
  const mark = last && /\s?[:–—-]\s*$/u.exec(last.data); if (!mark) return; const tail = last.splitText(mark.index), cover = doc.createElement("span"); cover.className = "money-mark"; tail.before(cover); cover.append(tail);
}
