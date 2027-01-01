// CHATS-BY-DAY-1: the Chats window sorts what was kept under the day it was
// used last, says when, and shows the newest words of each chat. A long list
// of names with "2 messages" under every one told nobody which chat was which.
// No clock of its own: the app hands in the time.

const DAY = 86_400_000;
const dayStart = at => { const day = new Date(at); day.setHours(0, 0, 0, 0); return +day; };
/** How many nights lie between a moment and now. Daylight saving moves a midnight by an hour, hence the rounding. */
const nightsBack = (at, now) => Math.round((dayStart(now) - dayStart(at)) / DAY);

/** When a chat was used last, in milliseconds; 0 when nothing in it has a time. */
export const usedLast = thread => { const last = thread?.messages?.at(-1); return last ? +new Date(last.ts) || 0 : 0; };

export const DAYS = Object.freeze(["Kept at the top", "Today", "Yesterday", "Past 7 days", "Past 30 days", "Earlier"]);
/** The heading a moment stands under. */
export function dayOf(at, now = Date.now()) {
  if (!at) return "Earlier";
  const back = nightsBack(at, now);
  return back <= 0 ? "Today" : back === 1 ? "Yesterday" : back < 7 ? "Past 7 days" : back < 30 ? "Past 30 days" : "Earlier";
}

/** Chats under their headings, in the order they were handed in. Only headings that hold a chat. */
export function byDay(threads, now = Date.now()) {
  const groups = new Map(DAYS.map(name => [name, []]));
  for (const thread of threads) groups.get(thread.pinned ? DAYS[0] : dayOf(usedLast(thread), now)).push(thread);
  return DAYS.filter(name => groups.get(name).length).map(name => ({ name, chats: groups.get(name) }));
}

// Making a writer of dates takes far longer than writing one, and a long list asks for hundreds.
const writers = new Map();
function write(date, locale, options) {
  const name = `${locale}|${JSON.stringify(options)}`; let writer = writers.get(name);
  if (!writer) { try { writer = new Intl.DateTimeFormat(locale, options); } catch { writer = new Intl.DateTimeFormat("en-US", options); } writers.set(name, writer); }
  return writer.format(date);
}

/**
 * When, as short as it can be said: the time for today and yesterday, the
 * weekday within a week, then the date, with its year once it is another year.
 */
export function whenShort(at, now = Date.now(), locale = undefined) {
  if (!at) return "";
  const back = nightsBack(at, now), date = new Date(at);
  const say = options => write(date, locale, options);
  if (back <= 1) return say({ hour: "numeric", minute: "2-digit" });
  if (back < 7) return say({ weekday: "long" });
  return say(date.getFullYear() === new Date(now).getFullYear() ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
}

/** The same moment in full, for whoever points at the short form. */
export function whenFull(at, locale = undefined) {
  if (!at) return "";
  try { return write(new Date(at), locale, { dateStyle: "full", timeStyle: "short" }); } catch { return new Date(at).toString(); }
}

/** Written text as one plain line: no signs of formatting, no line breaks. */
export function plainLine(text, most = 140) {
  const line = String(text ?? "")
    .replace(/```[^\n]*\n?/gu, " ")                       // the fences of a block of code
    .replace(/!\[([^\]]*)\]\([^)]*\)/gu, "$1")             // a picture leaves its name
    .replace(/\[([^\]]+)\]\([^)]*\)/gu, "$1")              // a link leaves its words
    .replace(/^\s*\|?[\s:|-]*-{3,}[\s:|-]*$/gmu, " ")      // the rule under a table's head
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+(?:\[[ xX]\]\s+)?|\d{1,3}[.)]\s+)/gmu, "")
    .replace(/(\*\*|__|~~|`)/gu, "")
    .replace(/(^|[\s(])[*_](?=\S)([^*_\n]*[^*_\s])[*_](?=$|[\s).,;:!?])/gmu, "$1$2")
    .replace(/\s*\|\s*/gu, " ")
    .replace(/\s+/gu, " ").trim();
  if (line.length <= most) return line;
  const cut = line.slice(0, most), space = cut.lastIndexOf(" ");
  return `${(space > most * .6 ? cut.slice(0, space) : cut).replace(/[\s.,;:!?-]+$/u, "")}…`;
}

/** The newest words of a chat and who said them. */
export function newestWords(thread, most = 140) {
  for (let at = (thread?.messages?.length ?? 0) - 1; at >= 0; at--) {
    const message = thread.messages[at], words = plainLine(message?.content, most);
    if (words) return { by: message.role === "user" ? "You" : message.mode === "aegis" ? "Aegis" : "Athena", words };
  }
  return null;
}

/** A text in pieces, so the words that were looked for can be lit: [{ text, found }]. Only the first place is lit. */
export function litPieces(text, looked) {
  const whole = String(text ?? ""), words = String(looked ?? "").trim().replace(/\s+/gu, " ");
  if (!words) return whole ? [{ text: whole, found: false }] : [];
  const at = whole.toLowerCase().indexOf(words.toLowerCase());
  // Lower case can change how long a text is in a few languages; then nothing is lit, but nothing is cut wrongly.
  if (at < 0 || whole.toLowerCase().length !== whole.length) return whole ? [{ text: whole, found: false }] : [];
  return [{ text: whole.slice(0, at), found: false }, { text: whole.slice(at, at + words.length), found: true }, { text: whole.slice(at + words.length), found: false }].filter(piece => piece.text);
}

/** Whether a list that scrolls has more above or below what is seen. */
export function moreIn({ scrollTop = 0, scrollHeight = 0, clientHeight = 0 } = {}) {
  const above = scrollTop > 2, below = scrollHeight - clientHeight - scrollTop > 2;
  return above && below ? "both" : above ? "above" : below ? "below" : "";
}

/** Keeps data-more on a list that scrolls ("above", "below", "both" or nothing), so its edge can fade where more lies beyond. */
export function watchEdges(list) {
  const tell = () => { const more = moreIn(list); if ((list.dataset.more ?? "") !== more) { if (more) list.dataset.more = more; else delete list.dataset.more; } };
  list.addEventListener("scroll", tell, { passive: true });
  // It tells once by itself when the list is first laid out. Measuring here made the start lay everything out early.
  if (typeof ResizeObserver === "function") new ResizeObserver(tell).observe(list); else tell();
  if (typeof MutationObserver === "function") new MutationObserver(tell).observe(list, { childList: true });
  return tell;
}
