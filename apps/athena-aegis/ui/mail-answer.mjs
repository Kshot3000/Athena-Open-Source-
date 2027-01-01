// MAIL-CHAT-1: her answers about email look like the letters they are about. A
// list of letters is one card, each with the wax seal of who wrote, as in
// Email; a letter that is shown is a sheet of paper under its stamp.
// What she said stays word for word in the page, signs and all: copying,
// reading aloud and printing find the same text as before. So the parts are
// read from her own line (headLine in mail-source.mjs), never guessed: what
// does not fit it stays as it was.
import { signOf, whoWords } from "./mail-source.mjs";

const WHEN = "\\d{1,2}:\\d\\d\\s[AP]M|Yesterday|(?:Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day|[A-Z][a-z]{2} \\d{1,2}(?:, \\d{4})?|";
const LINE = new RegExp(`^(?:(?:\\d+\\.|-) )?\\*\\*(.+?)\\*\\*: (.*?) \\((${WHEN})\\)(?:: (.*))?$`), END = new RegExp(`^ \\((${WHEN})\\)(?:: (.*))?$`), AGAIN = new RegExp(` \\((?:${WHEN})\\)(?:: |$)`);
const plain = text => text.replace(/([\\`*_[\]<>#|~])/g, "\\$1"), bare = text => text.replace(/\\([\\`*_[\]<>#|~])/g, "$1");
/**
 * One line of an answer as { who, subject, when, gist }, or null. A stranger wrote the subject: one that is made to look
 * like the end of a line must not pass for what Athena says of the letter. With the letter itself (`head`) it is known
 * where the subject ends; without it such a line is not taken apart.
 */
export function readLine(line, head = null) {
  const found = LINE.exec(line); if (!found) return null;
  if (!head) return found[4] !== undefined && AGAIN.test(` ${found[4]}`) ? null : { who: bare(found[1]), subject: bare(found[2]), when: found[3], gist: found[4] ?? "" };
  const who = whoWords(head.from[0]), subject = head.subject || "No subject", start = `**${plain(who)}**: ${plain(subject)}`, rest = line.replace(/^(?:\d+\.|-) /, ""), end = rest.startsWith(start) && END.exec(rest.slice(start.length));
  return end ? { who, subject, when: end[1], gist: end[2] ?? "", head } : readLine(line);
}
/** The letters an answer names, and whether it shows one of them ("one") or lists them. */
export function readLetters(content, about = null) {
  const rows = String(content ?? "").split("\n"), first = /^\*\*/.test(rows[0]) && readLine(rows[0], about?.heads[about.at ?? 0]);
  if (first) return { one: true, letters: [first] };
  return { one: false, letters: rows.filter(row => /^(?:\d+\.|-) /.test(row)).map((row, at) => readLine(row, about?.heads[at])) };
}

/**
 * @param {Element} node her answer as it was drawn
 * @param {string} content what she said
 * @param {{ heads: object[], at: number|null }|null} about the letters themselves, while they are known
 * @param {(head: object) => void} open shows a letter in Email
 */
export function dressLetters(node, content, about, open) {
  const document = node.ownerDocument, { one, letters } = readLetters(content, about); if (!letters.length || letters.includes(null)) return;
  const make = (tag, className, text) => { const made = document.createElement(tag); made.className = className; if (text !== undefined) made.textContent = text; return made; };
  // Somebody's own words: the page translation leaves them alone.
  const own = part => { part.translate = false; return part; }, mark = text => make("span", "letter-mark", text);
  const write = (place, letter) => {
    const head = letter.head, from = head ? head.from[0] : { name: letter.who, address: letter.who }, seal = make("i", "letter-seal"), { letter: first, color } = signOf(from);
    seal.dataset.letter = first; seal.dataset.color = String(color); seal.setAttribute("aria-hidden", "true"); if (head?.unread) place.dataset.unread = "true";
    const subject = make("span", "letter-subject", letter.subject); if (letter.subject !== "No subject") own(subject);
    place.replaceChildren(seal, letter.who === "Unknown sender" ? make("strong", "", letter.who) : own(make("strong", "", letter.who)), mark(": "), subject, mark(" ("), make("time", "", letter.when), mark(letter.gist ? "): " : ")"));
    if (letter.gist) { const gist = make("span", "letter-gist", letter.gist); place.append(/^\(not read: /.test(letter.gist) ? gist : own(gist)); }
    if (head && open) { const go = make("button", "letter-open"); go.type = "button"; go.setAttribute("aria-label", `Open the letter from ${letter.who}`); go.addEventListener("click", () => { delete place.dataset.unread; open(head); }); place.append(go); }
  };
  if (one) {
    const line = node.querySelector(":scope>p"); if (!line || line !== node.firstElementChild) return;
    const quote = line.nextElementSibling?.matches("blockquote") ? line.nextElementSibling : null, sheet = make("div", quote ? "letter-sheet" : "letter-list"), more = quote ? [quote] : [...node.children].slice(1);
    if (!quote && more.some(part => part.tagName !== "P")) return;
    line.before(sheet); line.classList.add("letter-row"); sheet.append(line, ...more); if (quote) own(quote);
    write(line, letters[0]); return;
  }
  const items = [...node.querySelectorAll(":scope>:is(ol,ul)>li")]; if (items.length !== letters.length) return;
  for (const list of new Set(items.map(item => item.parentElement))) list.classList.add("letter-list");
  items.forEach((item, at) => { item.classList.add("letter-row"); write(item, letters[at]); });
}
