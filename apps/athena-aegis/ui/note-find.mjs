/**
 * NOTE-FIND-1: finds the kept notes somebody asks for and changes one, with
 * the day each was kept. Pure logic, no DOM; app.js stores what comes back.
 *
 * Words first: a note is found when every word looked for stands in it. Only
 * when none has them all are the nearest shown, and then she says so. A note is
 * changed only when the words fit exactly one.
 */
import { MEMORY_LIMITS, noteFromChat, planRemember, recallTerms } from "./athena-memory.mjs";
import { answerText } from "./answer-keep.mjs";
import { NEAR } from "./meaning.mjs";
import { statementDate } from "./earlier-chats.mjs";
import { keptOn } from "./memory-view.mjs";
import { FAMILY, saidOn } from "./told.mjs";

/** So many notes are read out; the rest stay in the Memory window. */
const MOST = 12, CLOSEST = 3, DAY = 86_400_000;
const bare = text => String(text).replace(/\.$/, "");

/** The words that count, "wi-fi" and "wifi" as one, "mum" as "mom". */
function wordsOf(text) {
  const joined = String(text ?? "").replace(/(\p{L})-(?=\p{L})/gu, "$1");
  return new Set([...recallTerms(joined), ...recallTerms(text)].map(word => FAMILY[word] ?? word));
}
const askedWords = query => [...new Set([...recallTerms(String(query ?? "").replace(/(\p{L})-(?=\p{L})/gu, "$1"))].map(word => FAMILY[word] ?? word))];
const holds = (words, asked) => words.has(asked) || asked.length > 3 && [...words].some(word => word.startsWith(asked));

/** The notes that hold every word of `query`; with no word that counts, those that hold it as it stands. */
export function notesWith(notes, query) {
  const asked = askedWords(query);
  if (!asked.length) { const plain = String(query ?? "").trim().toLowerCase(); return plain ? notes.filter(note => note.text.toLowerCase().includes(plain)) : []; }
  return notes.filter(note => { const words = wordsOf(note.text); return asked.every(word => holds(words, word)); });
}
/** The nearest few when no note holds every word: by shared words, and by meaning where the small model is there. */
function closest(notes, query, score) {
  const asked = askedWords(query);
  return notes.map(note => {
    const words = wordsOf(note.text), shared = asked.filter(word => holds(words, word)).length / (asked.length || 1), near = score?.(note.text) ?? 0;
    return { note, worth: Math.max(shared >= .5 ? shared : 0, near >= NEAR ? near : 0) };
  }).filter(each => each.worth > 0).sort((a, b) => b.worth - a.worth).slice(0, CLOSEST).map(each => each.note);
}

const midnight = (now, back = 0) => { const day = new Date(now); return +new Date(day.getFullYear(), day.getMonth(), day.getDate() - back); };
/** From when to when, and how she names it. Weeks begin on Sunday, as in her other answers. */
function daySpan(day, now) {
  const today = new Date(now), month = back => +new Date(today.getFullYear(), today.getMonth() - back, 1), end = +today + 1;
  if (/^(?:today|this morning)$/.test(day)) return [midnight(now), end, "today"];
  if (/^(?:yesterday|last night)$/.test(day)) return [midnight(now, 1), midnight(now), "yesterday"];
  if (day === "this week") return [midnight(now, today.getDay()), end, day];
  if (day === "last week") return [midnight(now, today.getDay() + 7), midnight(now, today.getDay()), day];
  if (day === "this month") return [month(0), end, day];
  if (day === "last month") return [month(1), month(0), day];
  const at = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(day.slice(0, 3)), back = (today.getDay() - at + 7) % 7 || 7;
  return [midnight(now, back), midnight(now, back - 1), `on ${day[0].toUpperCase()}${day.slice(1)}`];
}

const lines = (notes, now) => notes.slice(0, MOST).map(note => { const day = keptOn(note.ts, now, "en-US"); return `- ${bare(note.text)}${day ? ` (${/^\w+day$/.test(day) && !/^Today|^Yester/.test(day) ? day : day.replace(/^T|^Y/, first => first.toLowerCase())})` : ""}`; }).join("\n")
  + (notes.length > MOST ? `\n\nThe other ${notes.length - MOST} are in Memory.` : "");
const one = (note, now) => `“${bare(note.text)}.” You asked me to keep that ${saidOn(note.ts, new Date(now))}.`;
const HOW = "To keep one, say “take a note”, then the words.";
const newestFirst = notes => [...notes].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
/** "The wifi" is looked for as "wifi", and that is what she names. */
const named = query => String(query).replace(/^(?:the|my|our|your|a|an) /i, "");

/**
 * The answer to a search. `only` is the id of the one note it shows, so that
 * "forget that note" and "change it to ..." mean this one; `none` says that
 * nothing was found at all.
 * @param {{ now?: number, score?: ((text: string) => number)|null, said?: {text: string, ts: any}[] }} with `said` are the owner's own sentences in earlier chats
 */
export function findNotes(notes, { query, day, last }, { now = Date.now(), score = null, said = [] } = {}) {
  const all = newestFirst(notes);
  if (!all.length) return { none: true, reply: `You have no notes yet. ${HOW}` };
  const show = (found, head) => found.length === 1 ? { reply: one(found[0], now), only: found[0].id } : { reply: `${head}:\n\n${lines(found, now)}` };
  if (last) { const found = all.slice(0, last); return show(found, `Your newest ${found.length} notes`); }
  if (day) {
    const [from, to, name] = daySpan(day, now), found = all.filter(note => Date.parse(note.ts) >= from && Date.parse(note.ts) < to);
    return found.length ? show(found, `${found.length} notes from ${name.replace(/^on /, "")}`)
      : { reply: `You kept no note ${name}. The newest one is from ${keptOn(all[0].ts, now, "en-US").replace(/^(?:Today|Yesterday)$/, word => word.toLowerCase())}: “${bare(all[0].text)}.”`, only: all[0].id };
  }
  const found = notesWith(all, query), name = named(query);
  if (found.length) return show(found, `${found.length} notes about “${name}”`);
  const near = closest(all, query, score);
  if (near.length) return { reply: `No note has all of “${name}” in it. The closest ${near.length === 1 ? "is" : "are"}:\n\n${lines(near, now)}`, ...(near.length === 1 && { only: near[0].id }) };
  const once = notesWith(newestFirst(said.map(s => ({ ...s, ts: new Date(s.ts).toISOString() }))), query)[0];
  return { none: true, reply: `You have no note about “${name}”.${once ? ` But you said this in a chat on ${statementDate(Date.parse(once.ts))}: “${bare(once.text)}.”` : ""} ${HOW}` };
}

const START = /^(?:on|in|at|under|behind|beside|by|near|next to|above|below|with|the|a|an|my|our|from|until|after|before)\b/i, VERB = /\b(?:is|are|was|were|has|have|will|can|goes|lives|likes|wants|needs)\b|'s\b/i;
const count = text => text.split(" ").filter(Boolean).length;
/**
 * "To 5544" for "The gate code is 1234" means the end of the note, not all of
 * it. Null when only a piece was said and it is not clear which it replaces.
 */
export function newWords(old, now) {
  const piece = !VERB.test(now) && (count(now) < 3 || START.test(now) && count(now) < 6);
  if (!piece) return now;
  const numbers = bare(old).match(/\d+(?:[.:,]\d+)*/g) ?? [];
  if (/^\d+(?:[.:,]\d+)*$/.test(now)) return numbers.length === 1 ? bare(old).replace(numbers[0], () => now) : null;
  const m = /^(.*?(?:\b(?:is|are|was|were)|:|=) )(.+)$/i.exec(bare(old));
  return m && (count(m[2]) < 3 || START.test(m[2]) && count(m[2]) < 6) ? m[1] + now : null;
}

/** Puts new words in the place of a note. It gets a new id, so that a connected device drops the old one. */
export function replaceNote(notes, note, words, options = {}) {
  if (bare(note.text).toLowerCase() === bare(words).trim().toLowerCase() && bare(note.text) === bare(words).trim()) return { ok: true, notes, reason: "same", id: note.id, reply: "The note says that already." };
  const plan = planRemember(notes.filter(each => each !== note), words, options);
  if (!plan.ok) return { ...plan, notes };
  const text = plan.reason === "stored" ? plan.notes.at(-1) : null;
  return { ...plan, reason: "changed", id: text?.id, reply: text ? `Changed. The note now says: “${text.text}” Before, it said: “${note.text}”` : "Another note says that already, so I removed this one." };
}

const which = (hits, now) => ({ ok: true, unchanged: true, reply: `${hits.length} notes fit, so I changed none:\n\n${lines(hits, now)}\n\nSay it again with more words of the one you mean, or press Change beside it in Memory.` });
const SPLIT = /,? (?:to say|to read|to|so (?:that )?it (?:says|reads)|say)(?::| (?=\S))\s*|: /gi;
/**
 * NOTE-NEWS-1: "the gate code is now 5521", and a note says 4412. Said in passing it is not kept, so she asks.
 * @returns {string} her question, or ""
 */
export function noteNews(text, notes) {
  const said = String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim(); if (said.length > 120 || /\?\s*$/.test(said)) return "";
  const m = /^(?:(?:oh|btw|by the way|hey|athena|actually|also),? )*((?:the|my|our) .{2,40}?) (?:(?:is|are) (?:now|actually|really) |(?:has |have |was |were |got |just )*(?:been )?changed to |(?:is|are) (?=.* (?:now|these days)[.!]*$))(.{1,50}?)(?: now| these days)?[.!]*$/i.exec(said); if (!m) return "";
  const hits = notesWith(notes, m[1]), [note] = hits; if (hits.length !== 1) return "";
  const old = bare(note.text), now = m[2].trim(), thing = m[1].toLowerCase(); if (!new RegExp(`^${thing.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} (?:is|are) `, "i").test(old) || old.toLowerCase().endsWith(` ${now.toLowerCase()}`)) return "";
  return `Your note says “${old}.” Shall I change ${thing.replace(/^(?:my|our) /, "your ")} to ${now}?`;
}

/**
 * Decides a change: {ok, notes, reply, id} when it was made, {unchanged, reply}
 * when it was not, and `draft` with words for the Ask bar when the owner has
 * still to write the new ones.
 * @param {{ just?: string, now?: number, findings?: (text: string) => any[] }} options `just` is the note her last answer showed
 */
export function planNoteChange(notes, command, { just = "", now = Date.now(), findings = () => [] } = {}) {
  let { query = "", was = "", now: words = "" } = command, hits;
  if (command.just) hits = notes.filter(note => note.id === just);
  else if (command.rest) {
    // "The trip to Rome to we leave on Friday": the longest beginning that fits one note names it,
    // but in "Maya to Maya flies to Rome" the new words begin where the name comes again. A colon settles it.
    const ways = [...command.rest.matchAll(SPLIT)].map(cut => ({ query: command.rest.slice(0, cut.index), words: command.rest.slice(cut.index + cut[0].length).trim(), colon: cut[0].includes(":") })).filter(way => way.query && way.words)
      .map(way => ({ ...way, hits: notesWith(notes, way.query) }));
    const repeats = way => { const asked = askedWords(way.query), words = wordsOf(way.words); return asked.length > 0 && asked.every(word => words.has(word)); };
    const clear = ways.find(way => way.colon) ?? ways.find(way => way.hits.length && repeats(way));
    ways.reverse();
    const way = clear ?? ways.find(each => each.hits.length === 1) ?? ways.find(each => each.hits.length) ?? ways.at(-1);
    query = way?.query ?? command.rest; words = way?.words ?? ""; hits = way?.hits ?? notesWith(notes, query);
  } else hits = notesWith(notes, query);
  if (!hits.length) {
    const near = closest(notes, query);
    return { ok: true, unchanged: true, reply: `You have no note about “${named(query)}”, so I changed nothing.${near.length ? ` The closest ${near.length === 1 ? "is" : "are"}:\n\n${lines(near, now)}` : ` ${HOW}`}` };
  }
  if (hits.length > 1) return which(hits, now);
  const [note] = hits, old = bare(note.text), screened = text => ({ findings: findings(text), now });
  if (command.action === "add") {
    const more = `${old}. ${command.more[0].toUpperCase()}${command.more.slice(1)}`;
    return more.length >= MEMORY_LIMITS.maxNoteChars ? { ok: true, unchanged: true, reply: `With that the note would be too long for one. Say “take a note”, then the new words, and I keep it beside it.` } : replaceNote(notes, note, more, screened(more));
  }
  if (was) {
    const at = old.toLowerCase().indexOf(was.toLowerCase());
    if (at < 0) return { ok: true, unchanged: true, reply: `That note has no “${was}” in it, so I changed nothing. It says: “${note.text}”` };
    const next = old.slice(0, at) + words + old.slice(at + was.length);
    return replaceNote(notes, note, next, screened(next));
  }
  const next = words && newWords(old, words);
  if (!next) return { ok: true, unchanged: true, id: note.id, draft: `Change my note about ${named(query) || "this"} to: ${old}`, reply: `It says: “${note.text}” I put it in the Ask bar. Change the words there and send it.` };
  return replaceNote(notes, note, next, screened(next));
}

const ASKING = /^(?:(?:hey|ok|okay|please|athena)[,.!]? )*(?=(?:what|who|whose|when|where|why|how|which|is|are|was|were|do|does|did)(?:'s|'re)?\b)/i;
/**
 * NOTE-SAY-1: the words that "save that as a note" points at. "answer" is her
 * last answer, "said" the owner's last sentence, "either" that sentence when it
 * states something and else her answer. A short answer goes with its question,
 * since "8,849 m" alone says nothing a month later.
 * Returns {note}, {draft, reply} when the answer is too long for one note, or null.
 */
export function noteMeant(messages, from, isErrand = () => false) {
  const own = from === "answer" ? null : noteFromChat(messages, isErrand);
  if (own || from === "said") return own ? { note: own } : null;
  const at = (messages ?? []).findLastIndex(m => m.role === "assistant"), said = messages?.[at];
  // What she says about the notes themselves is no news to keep.
  if (!said || said.cut || said.source === "memory") return null;
  const flat = text => String(text ?? "").replace(/\s+/g, " ").trim(), answer = flat(answerText(said.content));
  if (!answer) return null;
  const before = flat(messages.slice(0, at).findLast(m => m.role === "user")?.content).replace(/’/g, "'"), asked = ASKING.test(before) ? before.replace(ASKING, "").replace(/[\s?.!]*$/, "?") : "";
  const whole = asked ? `${asked[0].toUpperCase()}${asked.slice(1)} ${answer}` : answer;
  const room = MEMORY_LIMITS.maxNoteChars - 1;
  if (whole.length <= room) return { note: whole };
  if (answer.length <= room) return { note: answer };
  // Whole sentences as far as they go, or else whole words.
  let start = "";
  for (const [sentence] of answer.matchAll(/.+?(?:[.!?](?= |$)|$) ?/g)) { if ((start + sentence).trimEnd().length > room) break; start += sentence; }
  start = start.trim() || answer.slice(0, room).replace(/\s+\S*$/, "");
  return { draft: `Take a note: ${start}`, reply: "My answer is too long for one note. I put the beginning in the Ask bar: change it to what you want to keep and send it. To keep all of it, press Save under the answer." };
}
