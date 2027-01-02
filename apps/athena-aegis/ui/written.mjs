/**
 * WRITTEN-1: what she writes for somebody looks written. A letter lies on paper, with what is still to be filled in marked;
 * a poem has a page of its own; a quote stands large above the one who said it. Every word stays, in its order.
 */
const plain = words => String(words ?? "").replace(/[’‘]/g, "'").trim();
const HELLO = /^(?:dear|hi|hello|hey|good (?:morning|afternoon|evening)|to whom it may concern|liebe[rs]?|sehr geehrte[rs]?|hallo|querid[oa]s?|estimad[oa]s?|hola|cher|chère|chers|bonjour|car[oaie]|gentile|ciao|prezad[oa]s?|olá)\b[^.?!\n]{0,60}[,:!]?$/iu;
const SUBJECT = /^(?:subject|betreff|asunto|objet|oggetto|assunto)\s*:\s*\S[^\n]{0,140}$/iu;
const BYE = /^(?:(?:with )?(?:all my |much |lots of )?love(?: always)?|(?:with )?(?:my |our )?(?:very )?(?:best|kind|kindest|warm|warmest|many)(?: (?:regards|wishes|thanks))?|regards|(?:yours )?(?:sincerely|truly|faithfully|respectfully)(?: yours)?|yours|cheers|thanks(?: again| so much)?|thank you(?: again)?|with (?:gratitude|thanks|appreciation|sympathy|warm wishes)|take care|see you soon|hugs|(?:viele|liebe|herzliche|beste|mit (?:freundlichen|besten|lieben|herzlichen)) grüße[n]?|alles liebe|(?:un )?(?:abrazo|saludo)s?(?: cordial(?:es)?)?|saludos|atentamente|con cariño|cordialement|bien à vous|amicalement|affectueusement|bisous|cordiali saluti|distinti saluti|con affetto|un abbraccio|atenciosamente|abraços?|com carinho)[,.!]?$/iu;
/** Where a letter stands among these paragraphs: [first, last], or null. `kinds` are their tag names. */
export function letterAt(texts, kinds = []) {
  const at = texts.findIndex((words, i) => (kinds[i] ?? "P") === "P" && HELLO.test(plain(words).split("\n")[0]) && (plain(words).includes("\n") || /[,:!]$|^to whom/iu.test(plain(words)))); if (at < 0) return null;
  for (let end = texts.length - 1; end > at; end--) {
    if ((kinds[end] ?? "P") !== "P") continue; const lines = plain(texts[end]).split("\n").map(line => line.trim()).filter(Boolean), bye = lines.findIndex(line => BYE.test(line));
    if (bye < 0 || lines.length - bye > 5 || end - at < 2) continue;
    // "Warm regards," and the name in a paragraph of its own.
    const next = plain(texts[end + 1]), name = bye === lines.length - 1 && (kinds[end + 1] ?? "P") === "P" && next && next.length <= 48 && !/[.?!:]$/.test(next);
    if (kinds.slice(at, end + 1).some(kind => !/^(?:P|UL|OL)$/.test(kind))) return null;
    return [at > 0 && SUBJECT.test(plain(texts[at - 1])) ? at - 1 : at, name ? end + 1 : end];
  }
  return null;
}
const verse = words => { const lines = plain(words).split("\n").map(line => line.trim()).filter(Boolean); return lines.length > 1 && lines.every(line => line.length <= 72 && !/^(?:\d|[-*•$#]|subject\b)|:\s|:$|\d{3}/iu.test(line) && /\p{L}/u.test(line)) ? lines : null; };
/** Where a poem stands: paragraphs of short lines, four lines or more, most of them longer than two words. */
export function poemAt(texts, kinds = []) {
  for (let at = 0; at < texts.length; at++) {
    const lines = []; let end = at; while (end < texts.length && (kinds[end] ?? "P") === "P") { const own = verse(texts[end]); if (!own) break; lines.push(...own); end++; }
    if (lines.length >= 4 && lines.filter(line => line.split(/\s+/).length > 2).length >= lines.length * .75 && lines.filter(line => /[,.;!?—]["”']?$/.test(line)).length >= lines.length * .3 && !lines.some(line => BYE.test(line) || HELLO.test(line) && /,$/.test(line))) return [at, end - 1];
    if (end > at) at = end - 1;
  }
  return null;
}
/** The one who said it: "— Steve Jobs". */
export const sayer = words => /^[—–-]{1,2}\s*(?=\p{Lu})[^\n]{2,80}$/u.test(plain(words)) && !/[.?!]$/.test(plain(words).replace(/\b(?:\p{Lu}|Jr|Sr|St|Dr)\.$/u, ""));
const quoted = words => /^["“„«][^"“”„«»]{8,320}["”“»][.]?$/u.test(plain(words));

/** @param node an answer of hers */
export function dressWritten(node) {
  const all = [...node.children]; if (!all.length || all.some(each => each.tagName !== "HR" && each.className && !/^(?:sign-line)$/.test(each.className))) return;
  const { ownerDocument: doc } = node, kinds = all.map(each => each.tagName === "P" && each.firstChild?.nodeName === "STRONG" && each.childNodes.length > 1 ? "NAMED" : each.tagName), texts = all.map(each => each.textContent);
  const wrap = (name, from, to) => { const sheet = doc.createElement("div"); sheet.className = `written ${name}`; all[from].before(sheet); sheet.append(...all.slice(from, to + 1)); return sheet; };
  const letter = letterAt(texts, kinds);
  if (letter) { const sheet = wrap("written-letter", ...letter); if (SUBJECT.test(plain(texts[letter[0]]))) all[letter[0]].classList.add("written-subject"); markGaps(sheet); return; }
  const poem = poemAt(texts, kinds);
  if (poem) {
    const over = all[poem[0] - 1], titled = over && !/[.:?!]$/.test(plain(over.textContent)) && plain(over.textContent).length <= 64 && (/^H\d$/.test(over.tagName) || over.children.length === 1 && /^(?:STRONG|EM)$/.test(over.firstElementChild.tagName) && over.firstElementChild.textContent.length === over.textContent.length);
    const page = wrap("written-poem", poem[0] - (titled ? 1 : 0), poem[1]); if (titled) page.firstElementChild.classList.add("written-title"); return;
  }
  for (let at = 0; at < all.length - 1; at++) if ((kinds[at] === "BLOCKQUOTE" || kinds[at] === "P" && quoted(texts[at])) && kinds[at + 1] === "P" && sayer(texts[at + 1])) { wrap("written-quote", at, at + 1); all[at + 1].classList.add("written-sayer"); at++; }
}
/** "[your name]" in a letter: what somebody still has to fill in. */
function markGaps(sheet) {
  const walker = sheet.ownerDocument.createTreeWalker(sheet, 4), found = []; let each; while ((each = walker.nextNode())) if (each.data.includes("[")) found.push(each);
  for (let text of found) for (let hit; (hit = /\[[^[\]\n]{2,120}\]/.exec(text.data));) { const gap = text.splitText(hit.index), rest = gap.splitText(hit[0].length), mark = sheet.ownerDocument.createElement("mark"); mark.className = "written-gap"; gap.before(mark); mark.append(gap); text = rest; }
}
