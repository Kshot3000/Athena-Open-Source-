/**
 * BOOK-TALK-1: does what was said about a book, and answers from the book
 * itself: which chapter it is, how much is left, who wrote it. The sentence is
 * read in book-real.mjs, the page is book-view.mjs (`talk`). English only, like
 * its reader. Read with quick-answers.mjs.
 */
import { bookAlone, bookNext, findChapter, takes } from "./book-real.mjs";
import { famousBook, famousRead, libraryAnswer, readFamous } from "./library-source.mjs";
import { plain } from "./book-source.mjs";
import { GROUPS, KINDS } from "./library-catalog.mjs";
import { plainTrouble } from "./trouble.mjs";
import { booksNext } from "./view-next.mjs";

/* asked in English only */
// Words a minute: an adult who reads quietly, and a voice that reads aloud.
const QUIET = 240, VOICE = 160, TONGUES = { english: "en", spanish: "es", french: "fr", german: "de", italian: "it", portuguese: "pt", dutch: "nl", finnish: "fi", latin: "la", greek: "el", swedish: "sv", chinese: "zh", hungarian: "hu", polish: "pl", danish: "da", esperanto: "eo", "every language": "", "any language": "" };
const big = text => text.charAt(0).toUpperCase() + text.slice(1), percent = done => `${Math.min(100, Math.round(done * 100))}%`;
const by = book => `“${book.title}”${book.author ? ` by ${book.author}` : ""}`, many = (n, word) => `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;
const listed = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
const UNTIL = limit => limit?.chapters === 1 ? "until the end of this chapter" : limit?.chapters ? `until the end of ${limit.chapters === 2 ? "the next chapter" : `${limit.chapters} chapters`}` : limit ? `for ${limit.minutes % 60 ? many(limit.minutes, "minute") : many(limit.minutes / 60, "hour")}` : "";

/** The next three of the found books to name. Many are there in several editions, and one is enough to name. */
export function namesOf(found, told = []) { const known = new Set(told), fresh = []; for (const hit of found.hits) { const name = plain(by(hit)); if (!known.has(name)) { known.add(name); fresh.push(hit); } if (fresh.length === 3) break; } return fresh; }
/** What she says about the free books that were found. @param {{ many: number, wider: string, asking: string, hits: any[] }} found  @param {{ query?: string, kind?: string }} request */
export function foundWords(found, request = {}) {
  if (!found.many) return `There is no free book for “${request.query}” in the library. New books are seldom free. Try another word, or the name of the writer.`;
  const names = namesOf(found).map(by), kind = [...KINDS, ...GROUPS].find(({ id }) => id === request.kind)?.label, about = `${request.query ? ` for “${request.query}”` : ""}${kind && !found.wider ? ` under “${kind}”` : ""}`;
  if (found.many === 1) return `${found.wider ? `${found.wider} ` : ""}There is one${about}: ${names[0]}. Say “open it”, or press it.`;
  return `${found.wider ? `${found.wider} ` : ""}There are ${many(found.many, "free book")}${about}${names.length === 1 ? `, all of them ${names[0]}` : `, among them ${listed(names)}`}. Say “open the first one”, or press one.`;
}

/** @param {{ books: any, get heldOf(): (message: any) => any, get voice(): boolean }} app */
export function bookTalking(app) {
  const { talk } = app.books, done = (words, held = null, after = null) => ({ words, held, after });
  /** Opens the book there and tells where; she reads on from there when that was asked. */
  async function there(id, place, words, aloud, limit = null) {
    if (!await talk.to(id, place)) return done("This book did not open. The Library says why.");
    return done(words, { read: true, id }, aloud && app.voice ? () => talk.read(limit) : null);
  }
  const label = item => item.n && /^(?:\d+|[ivxlc]+)\W*$/i.test(item.label) ? `Chapter ${item.n}` : item.label;
  const lacks = chapters => { const last = chapters.main.at(-1); return !chapters.main.length ? "This book has no list of chapters." : `There is no such chapter. ${chapters.main[0].n && last.n > 1 && chapters.main.length === last.n ? `They go from ${chapters.main[0].n} to ${last.n}.` : `It has ${many(chapters.main.length, "chapter")}.`}`; };

  async function does(wish, held) {
    // ---- the free books that were found ----
    if (wish.do === "many") return done(`${big(many(talk.found.many, "book"))}.`, held);
    if (wish.do === "more") { const told = held.told ?? [], next = namesOf(talk.found, told); return next.length ? done(`There is also ${listed(next.map(by))}. Say “open the first one”, or the title.`, { found: true, named: next, told: [...told, ...next.map(each => plain(by(each)))] }) : done("There are no others to name. The page shows every edition.", held); }
    if (wish.do === "tongue") { const code = TONGUES[wish.tongue], request = { query: talk.found.asking }; if (code && !talk.tongues.includes(code)) return done(`The library has hardly any books in ${big(wish.tongue)}.`, held); const found = await talk.tongue(code); return found ? done(foundWords({ ...found, wider: found.wider && `None in ${big(wish.tongue)}. These are in other languages.` }, request), heldOf(found)) : null; }
    if (wish.do === "pick") { const words = plain(wish.name ?? "").split(" "), item = wish.item ?? talk.found.hits.find(hit => { const all = ` ${plain(hit.title)} ${plain(hit.author)} `; return words.every(word => all.includes(` ${word} `)); }); if (!item) return done(`None of the books on the page is by or called “${wish.name}”.`, held); const coming = talk.pick(item); return done(`I'm opening ${by(item)}.`, { read: true }, () => void coming.then(open => { if (open && wish.aloud && app.voice) void talk.read(); })); }
    // ---- a yes or a no ----
    if (wish.do === "no") return done("All right, it stays.", { read: true, id: held.offer.id });
    if (wish.do === "yes") { const book = talk.all().find(each => each.id === held.offer.id); if (!book) return done("It is gone already."); await talk.remove(book.id); return done(`I removed “${book.title}” from this device.`); }
    if (wish.do === "listen") { const last = talk.last(); if (!app.voice) return done("My voice is not available here, so I can't read aloud. Here are your books.", null, () => void app.books.open()); return last ? there(last.id, {}, `I'll go on with “${last.title}”. You are ${percent(last.done)} through it. For another one, say “show me my books”.`, true) : done("I can read any of your books aloud. Here they are: say “read me” and the title, or find a free one in the library.", null, () => void app.books.open()); }
    if (wish.do === "remove" && wish.missing) return done(`“${wish.missing}” is not on your shelf.`);
    const book = wish.id ? talk.all().find(each => each.id === wish.id) : held?.id && !talk.now.open ? talk.all().find(each => each.id === held.id) ?? talk.meant() : talk.meant();
    // A book on its way is no place to turn pages in; view-next.mjs waits for it.
    if (!book || talk.now.coming && !wish.id) return null;
    const stay = { read: true, id: book.id }, { reads } = talk;
    switch (wish.do) {
      case "have": return done(`Yes, “${book.title}” is on your shelf${book.read ? `, and you are ${percent(book.done)} through it` : ""}. Say “read it to me” or “open it”.`, stay);
      case "who": return done(book.author ? `“${book.title}” is by ${book.author}.` : `The file of “${book.title}” doesn't say who wrote it.`, stay);
      case "title": return done(`It is ${by(book)}.`, stay);
      case "mark": return done(`I keep your place in every book by myself. In “${book.title}” you are ${percent(book.done)} through. Say “keep reading my book” and it opens there.`, stay);
      case "within": return done("I can't look for words inside a book yet. I can go to a chapter by its number or its name.", stay);
      case "sofar": return done(`I can't sum up a whole book. I can tell you what happens in one chapter: say “sum up this chapter”.`, stay);
      case "finished": talk.finish(book.id); return done(`I marked “${book.title}” as finished. Ask me what to read next, or for a book in the library.`);
      case "remove": return book.own ? done(`Shall I remove “${book.title}” from this device? Your place in it goes too.`, { ...stay, offer: { id: book.id } }) : done(`“${book.title}” came with me, so it can't be removed.`, stay);
      case "stop": talk.stop(); return done(`I stopped. Your place in “${book.title}” is kept. Say “go on” when you want to hear more.`, stay);
      case "look": {
        if (!talk.now.open && !await talk.to(book.id)) return null;
        if (wish.press === "light") { if (wish.on === talk.lit) return done(wish.on ? "The page is light already." : "The page is dark already.", stay); talk.light(wish.on); return done(wish.on ? "Dark words on a light page now." : "Light words on a dark page now.", stay); }
        return done(talk.larger(wish.press === "larger" ? 1 : -1) ? `The letters are ${wish.press} now.` : `They are as ${wish.press === "larger" ? "large" : "small"} as they get.`, stay);
      }
      case "on": { const was = talk.limit, aloud = app.voice && (wish.aloud || talk.heard); return there(book.id, {}, aloud ? `I'll go on with “${book.title}”.` : `Here is “${book.title}”.`, aloud, was); }
      case "start": return there(book.id, { start: true }, `Here is “${book.title}” from the beginning.`, wish.aloud || reads);
      case "chat": { if (!talk.now.chat || !await talk.to(book.id)) return null; return { ask: talk.chapterFile() }; }
      default:
    }
    // From here on the book itself is asked.
    const seen = await talk.look(book.id); if (!seen) return null; const { chapters, now, next, part, left, whole } = seen, place = part ?? now, main = chapters.main;
    switch (wish.do) {
      case "where": { const at = main.findIndex(item => item.at === now?.at); return done(seen.read ? `You are ${place ? `in “${label(place)}”${at >= 0 && !main[at].n && main.length > 2 ? `, number ${at + 1} of ${main.length},` : ""} of` : "in"} “${book.title}”, ${percent(seen.done)} through. Say “read it to me” and I go on from there.` : `You have not begun “${book.title}” yet. Say “read it to me” or “open it”.`, stay); }
      case "left": {
        const piece = wish.of === "chapter", words = (wish.whole || !seen.read && !piece ? whole : left)[wish.of], what = piece ? now ? `“${label(now)}”` : "this chapter" : `“${book.title}”`, time = `${takes(words, QUIET)} to read quietly, ${takes(words, VOICE)} if I read it aloud`;
        if (!piece && seen.done >= 1 && !wish.whole) return done(`You have finished “${book.title}”.`, stay);
        return done(wish.whole || !seen.read && !piece ? `${big(what)} takes ${time}. That is ${many(Math.max(100, Math.round(words / 100) * 100), "word")}, more or less.` : `${piece ? `Left in ${what}` : `You are ${percent(seen.done)} through ${what}. What is left takes`}${piece ? ": " : " "}${time}.`, stay);
      }
      case "count": if (!main.length) return done(lacks(chapters), stay); return done(wish.left ? left.chapters ? `${big(many(left.chapters, "chapter"))} after this one.` : "This is the last chapter." : `“${book.title}” has ${many(main.length, "chapter")}.`, stay);
      case "contents": if (!main.length) return done(lacks(chapters), stay); return done(`“${book.title}” has ${many(main.length, "chapter")}:\n\n${main.slice(0, 30).map(item => `- ${label(item)}`).join("\n")}${main.length > 30 ? `\n\nAnd ${main.length - 30} more, under Contents on the page.` : ""}\n\nSay “go to chapter 2” or a name.`, stay);
      case "chapter": { const item = findChapter(chapters, wish, part?.at ?? now?.at ?? -1); if (!item) return wish.name ? null : done(lacks(chapters), stay); return there(book.id, { item }, `Here is “${label(item)}” of “${book.title}”.`, wish.aloud || reads); }
      case "step": { const at = now ? main.findIndex(item => item.at >= now.at) : -1, item = wish.step > 0 ? next && main.find(each => each.at >= next.at) : main[(at < 0 ? main.length : at) - 1]; if (!main.length) return null; return item ? there(book.id, { item }, `Here is “${label(item)}” of “${book.title}”.`, wish.aloud || reads) : done(wish.step > 0 ? "This is the last chapter." : "This is the first chapter.", stay); }
      case "again": { if (wish.what === "chapter") return now ? there(book.id, { item: now }, `“${label(now)}” from its beginning.`, true) : null; return there(book.id, { back: { that: 0, bit: 1, more: 4 }[wish.what] }, wish.what === "that" ? "Once more." : "I'll go back a little.", true); }
      case "until": {
        if (!app.voice) return done("My voice is not available here, so I can't read aloud.", stay);
        if (wish.off) return there(book.id, {}, "I'll read on and won't stop by myself.", true);
        const limit = wish.minutes ? { minutes: wish.minutes } : { chapters: wish.chapters };
        return there(book.id, {}, `I'll read “${book.title}” ${UNTIL(limit)}, then I stop${wish.minutes ? " at the end of a paragraph" : ""}.${wish.asleep ? " Say another time if you like, such as “stop in 15 minutes”." : ""}`, true, limit);
      }
      default: return null;
    }
  }

  const heldOf = found => { const named = namesOf(found); return { found: true, named, told: named.map(each => plain(by(each))) }; };
  return {
    /**
     * @param {any} last her last message  @param {boolean} child
     * @returns {Promise<{ words: string, held?: any, after?: () => void } | { say: string } | { ask: File } | null>}
     */
    async hear(content, said, last, child = false) {
      const held = last?.source === "books" ? app.heldOf(last) ?? null : null, now = talk.now, reading = talk.last(), shelf = talk.all(), near = !!held?.read || now.open && now.stage === "read" || last?.source === "books" && !!reading && !held?.found;
      const here = { held, near, last: reading, shelf }; let wish = bookNext(content, here) ?? (said && said !== content ? bookNext(said, here) : null);
      // "The second one" is the second she named.
      if (!wish && held?.named) { const nth = booksNext(content, { found: true }); if (held.named[nth?.pick - 1]) wish = { do: "pick", item: held.named[nth.pick - 1], aloud: nth.aloud }; }
      if (!wish) {
        if (!child && !famousRead() && /\b(?:do you have|have you got|do we have|can you (?:get|find)|is .+ (?:in|on) (?:the|your|my)|i want|i'?m looking for|get me|find me|download|can i (?:read|get))\b/i.test(content)) await readFamous();
        wish = bookAlone(content, { shelf, last: reading, famous: name => !child && !!famousBook(name) }) ?? null;
      }
      if (!wish) return null; if (wish.say) return child ? null : wish; if (child && ["remove", "chat"].includes(wish.do)) return null;
      try { return await does(wish, held); } catch (error) { return done(plainTrouble(error), held); }
    },
    /** A look through the library, and what it brought. @returns {Promise<{ words: string, held: any }>} */
    async find(request) { const found = await app.books.library(request).catch(() => null); return done(found ? foundWords(found, request) : libraryAnswer(request), found ? heldOf(found) : { found: true }); },
  };
}
/* for every language */
