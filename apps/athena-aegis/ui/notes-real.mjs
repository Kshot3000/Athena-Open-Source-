/**
 * NOTES-REAL-1: notes as people really use them. "Start a note called packing
 * tips", then line after line; "they changed it, its 5522 now", right after she
 * read the gate code; "what did the mechanic say", "how much was it", "he came
 * down to 420"; "i finished it, take it off"; "what have I written down in the
 * last two weeks", "which of those are about the car". No rule read these, so
 * they went to her model, which can neither keep nor change a note and said
 * that it had.
 *
 * - The notes stay what they are: one line each, kept by memory and shown in
 *   Memory. Fixed rules, English, and nothing new is stored.
 * - An order is done and she says what the note says now. What is only told
 *   ("he came down to 420") is offered: "Shall I change it?", and "yes" does it.
 * - A question is answered with the note itself and the day it was kept, never
 *   with something made up from it. When the note doesn't say, she says so.
 * - What notes can't do (folders, pins, locks) she says, with what works.
 */
import { MEMORY_LIMITS, looksSecret, recallTerms } from "./athena-memory.mjs";
import { kept, RegExp } from "./kept-pattern.mjs";
import { inWords } from "./list-words.mjs";
import { newWords, notesWith, replaceNote } from "./note-find.mjs";
import { isFirstName } from "./proper.mjs";
import { FAMILY, saidOn } from "./told.mjs";

const MOST = 12, DAY = 86_400_000;
const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim(), bare = text => String(text).replace(/\.$/, "");
const up = text => text ? text[0].toUpperCase() + text.slice(1) : "", at = note => Date.parse(note.ts);
const whole = source => kept(`^(?:${source})$`, "i");
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also|oh|well|um|uh|alright|athena|oops|wait|actually|then|btw|no|yes|yeah|sure|cool|great|thanks|thank you|perfect)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:please )?/i, END = /(?:,? (?:please|pls|thanks|thank you|for me|though|lol))*[.!?\s]*$/i;
const ASKS = /^(?:what|who|whose|when|where|why|how|which|is|are|was|were|do|does|did|can|could|would|should|will|any|anything)(?:'?s|'re)?\b/i;
const YES = whole("(?:yes|yeah|yep|yup|sure|ok|okay|please do|do it|do that|go ahead|go for it|sounds good|yes please|(?:yes,? |sure,? )?(?:please )?(?:change|delete|remove|update|fix|keep|save|forget) (?:it|that|this)|that's right|correct)"), NO = whole("(?:no|nope|nah|no thanks|no thank you|not now|don't|no need|leave it(?: as it is)?|never ?mind|keep it(?: as it is)?)");
const NUMERIC = "(?:size |number |code )?[$€£]?\\d[\\d.,:/x-]*(?: \\d[\\d-]*){0,3}";
const IT = "(?:it|that|this|that one|this one|(?:that|this|the) (?:note|memo))", THEM = "(?:them|those|these|all of (?:them|those|these)|both(?: of (?:them|those))?|those notes|these notes)";

const quote = (note, now) => `“${bare(note.text)}.” You asked me to keep that ${saidOn(note.ts, new Date(now))}.`;
const real = (reply, more = {}) => ({ action: "real", reply, ...more });
const day = (note, now) => saidOn(note.ts, new Date(now)).replace(/ at \d.*$/, "").replace(/^on \w+, /, "").replace(`, ${new Date(now).getFullYear()}`, "");
const lines = (notes, now) => notes.slice(0, MOST).map(note => `- ${bare(note.text)} (${day(note, now)})`).join("\n") + (notes.length > MOST ? `\n\nThe other ${notes.length - MOST} are in Memory.` : "");
const newest = notes => [...notes].sort((a, b) => at(b) - at(a));
const show = (found, head, now) => found.length === 1 ? real(quote(found[0], now), { shown: found[0].id }) : real(`${head}:\n\n${lines(found, now)}`);

// ── The words of a question ─────────────────────────────────────
const FILL = new Set("say said tell told ask call called name named keep remember write wrote written save saved put note thing something anything someone anyone everything again exactly suppose need still ever kind type sort brand go goe went come happen mean take use used wanted word line one bit stuff info information right last first old".split(" "));
const terms = text => [...new Set([...recallTerms(text)].map(word => FAMILY[word] ?? word))];
const holds = (words, asked) => words.includes(asked) || asked.length > 2 && words.some(word => word.startsWith(asked) && word.length <= asked.length + 3 || word.length > 3 && asked.startsWith(word) && asked.length <= word.length + 2 || word.endsWith(asked) && (asked.length > 3 || asked === "nut") && word.length <= asked.length + 4);
const COLOR = /\b(?:paint(?:ed)?|colou?rs?|red|blue|green|white|black|gr[ae]y|yellow|beige|brown|pink|purple|orange|tan|navy|teal|cream|ivory)\b/i, PHONE = /\+?\(?\d[\d() .-]{5,}\d/, WHEN = /\b(?:(?:sun|mon|tues|wednes|thurs|fri|satur)days?|january|february|march|april|may|june|july|august|september|october|november|december|today|tomorrow|tonight|noon|midnight|every|mornings?|evenings?|nights?|weeks?|months?|years?|\d{1,2}(?::\d\d)? ?[ap]\.?m|\d{1,2}:\d\d|\d{1,2}\/\d{1,2}|\d{1,2}(?:st|nd|rd|th)|(?:at|by|to|until|from|around|is) (?:1[0-2]|[1-9])(?::\d\d)?)(?![\w-])/i;
/** What a question wants, by its words, and how a note shows that it has it. */
const WANTS = [[/\b(?:colou?rs?|shade)\b/i, COLOR], [/\b(?:number|cell)\b/i, /\d/], [/\b(?:cost|price|how much)\b/i, /[$€£] ?\d|\d ?(?:dollars|bucks|euros|pounds)|\b(?:quoted?|costs?|price|paid|charged?|charges|wants|asks|asked|bid|offer(?:ed)?|budget|deposit|fee|rent)\b.*\d/i], [/\b(?:sizes?|codes?|combination|extension|pin)\b/i, /\d/], [/\bhow (?:many|old|long|far|tall|big)\b/i, /\d ?(?:x|by|feet|foot|ft|inch|in\b|cm|met(?:er|re)s?|m\b|miles?|km|years?|months?|weeks?|days?|hours?|minutes?|people|gallons?|quarts?|times|pounds|lbs?|kilos?|kg)|\b(?:two|three|four|five|six|seven|eight|nine|ten) [a-z]+s\b/i], [/\b(?:names?|called)\b/i, /. \p{Lu}|'s\b/u], [/\bwho\b/i, /. \p{Lu}/u], [/\b(?:when|what (?:day|time|date))\b/i, WHEN], [/\b(?:stores?|shop|place|restaurant|where|address)\b/i, /\b(?:at|in|on|to|from|under|behind|near|by|next to|inside) (?:(?:the|my|our|a|an|his|her) |\p{Lu})|\d+ \p{Lu}/u], [/\b(?:kind|type|sort|brand|make|model)\b/i, /./]];
const WANTED = /\b(?:colou?rs?|shade|phone|numbers?|sizes?|codes?|combination|extension|cost|price|names?|called|day|time|date|stores?|shop|place|restaurant|address|kind|type|sort|brand|model|much|many|long|far|tall|big)\b/gi;
const wants = said => WANTS.filter(([word]) => word.test(said)).map(([, has]) => has);
/** The notes that answer a question, newest first. */
function answering(said, notes) {
  const need = wants(said), all = terms(said).filter(word => !FILL.has(word)), core = terms(said.replace(WANTED, " ")).filter(word => !FILL.has(word)); if (!core.length) return [];
  const hits = notes.filter(note => { const words = terms(note.text); return all.every(word => holds(words, word)) || core.every(word => holds(words, word)) && need.length > 0 && need.every(has => has.test(note.text)); });
  // "What size does Jake wear": a newer note says "Jake changed to size 10", without "wear".
  const word = /\b(size|number|code|color|address|name|price)\b/i.exec(said)?.[1];
  if (hits.length && word && core.length > 1) for (const note of notes) if (!hits.includes(note) && at(note) > Math.min(...hits.map(at)) && note.text.toLowerCase().includes(word.toLowerCase()) && holds(terms(note.text), core[0])) hits.push(note);
  return newest(hits);
}

// ── Changing what a note says ───────────────────────────────────
const WEEKDAY = "(?:sun|mon|tues|wednes|thurs|fri|satur)day", MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december)", CLOCK = "\\d{1,2}(?::\\d\\d)? ?[ap]\\.?m\\b\\.?", NTH = "(?:st|nd|rd|th)";
const only = (text, source) => { const all = [...text.matchAll(new RegExp(source, "gi"))]; return all.length === 1 ? all[0] : null; };
const put = (text, hit, now) => text.slice(0, hit.index) + now + text.slice(hit.index + hit[0].length);
/** "The gate code is 4411" and "5522"; "Maya flies on March 14" and "the 16th"; "Trash goes out on Tuesday nights" and "Wednesday". Null when it is not clear what goes. */
export function swapped(old, piece, lost = "", strict = false) {
  const text = bare(old), now = flat(piece).replace(/[.!]+$/, "").replace(/^(?:now|on|at|to) (?=\S)/i, ""); let hit, m;
  if (!now || now.split(" ").length > 12) return null;
  if (whole(`${WEEKDAY}s?`).test(now)) return (hit = only(text, `\\b${WEEKDAY}(s?)\\b`)) ? put(text, hit, up(now.toLowerCase().replace(/s$/, "")) + hit[1]) : null;
  if ((m = whole(`(${MONTH}) (\\d{1,2})${NTH}?`).exec(now))) return (hit = only(text, `\\b${MONTH} \\d{1,2}(?:${NTH})?\\b`)) ? put(text, hit, `${up(m[1].toLowerCase())} ${m[2]}`) : null;
  if ((m = whole(`(?:the )?(\\d{1,2})${NTH}`).exec(now))) return (hit = only(text, `\\b(${MONTH} )\\d{1,2}(${NTH})?\\b`)) ? put(text, hit, hit[1] + m[1] + (hit[2] ? /\D+$/.exec(now)[0] : "")) : (hit = only(text, `\\b\\d{1,2}${NTH}\\b`)) ? put(text, hit, now.replace(/^the /i, "")) : null;
  if (whole(CLOCK).test(now)) return (hit = only(text, `\\b${CLOCK}`)) ? put(text, hit, now) : null;
  if ((m = whole("(?:size |number |code |no\\.? |#)?([$€£]?\\d[\\d.,:/x-]*)(?: (?:dollars|bucks))?").exec(now))) return (hit = only(text, "[$€£]?\\d[\\d.,:/x-]*\\d|[$€£]?\\d")) ? put(text, hit, (/^[$€£]/.test(hit[0]) && !/^[$€£]/.test(m[1]) ? hit[0][0] : "") + m[1]) : null;
  const ROAD = "\\d+ (?:[\\w.']+ ){1,3}(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|court|ct|way|boulevard|blvd|place|pl)\\b"; if (whole(ROAD).test(now)) return (hit = only(text, `\\b${ROAD}`)) ? put(text, hit, now) : null;
  // "Mom wants a blue scarf for Christmas": "make it a robe".
  if (!lost && whole("(?:an?|some) [a-z'-]+(?: [a-z'-]+)?").test(now) && !/\b(?:poems?|songs?|lists?|tables?|reminders?|habit|letter|email|story|documents?|word|pdf|card|question|double|file|text|title|joke)$/i.test(now) && (hit = only(text, "\\b(?:an?|some) (?:[a-z'-]+ ){0,2}?[a-z'-]+(?= (?:for|at|in|on|from|to|by)\\b|$|,)"))) return put(text, hit, now);
  // "Mom already has a scarf, change it to gloves".
  for (const word of terms(lost)) if ((hit = only(text, `\\b(?:(?:an?|some) )?(?:[a-z]+ ){0,2}?${word.replace(/[^\p{L}\p{N}]/gu, ".")}s?\\b`)) && /^(?:an?|some) /i.test(hit[0])) return put(text, hit, now);
  return strict ? null : newWords(old, now);
}
const DATED = /\b(today|this morning|this afternoon|tonight|yesterday|tomorrow)\b/gi;
/** "I changed it today" says nothing a month later. */
const dated = (text, now) => text.replace(DATED, word => { const shift = /yes/i.test(word) ? -1 : /tom/i.test(word) ? 1 : 0; return `on ${new Date(now + shift * DAY).toLocaleDateString("en-US", { month: "long", day: "numeric" })}`; });
const titled = text => { const title = bare(text); return title.split(" ").length < 7 && !/[,:;.]|\d|\b(?:is|are|was|were|has|have|will|can|need|needs|goes|likes|wants)\b/i.test(title); };
/** The note with more in it: "Packing tips: roll shirts. Put socks in the shoes". */
const longer = (note, more, now, open) => { const old = bare(note.text), next = dated(more.replace(/[\s.]+$/, ""), now); return open && titled(old) ? `${old}: ${next}` : `${old}. ${up(next)}`; };
/** So few words name this note and no other. */
export function handle(note, notes) {
  const own = terms(note.text).filter(word => !FILL.has(word) && !/^\d/.test(word)), said = word => bare(note.text).split(/[^\p{L}\p{N}'-]+/u).find(each => terms(each).includes(word)) ?? word;
  for (const word of own) if (notesWith(notes, word).length === 1) return said(word).toLowerCase();
  for (const a of own) for (const b of own) if (a !== b && notesWith(notes, `${a} ${b}`).length === 1) return `${said(a)} ${said(b)}`.toLowerCase();
  return "";
}

export function notesReal(text, { notes = [], seen = null, now = Date.now(), findings = () => [], journal = () => false, fresh = false } = {}) {
  const said = flat(text).replace(END, "").replace(/^(?:(?:no|ok|okay|actually)[, ]+)?(?:change|update|fix|correct) (?:that|it)[,:]? (?=(?:now )?(?:it'?s|it is|they'?re|they are) )/i, ""), ctx = { notes, seen, now, findings, fresh, change: /^(?:(?:no|ok|okay|actually)[, ]+)?(?:change|update|fix|correct) (?:that|it)\b/i.test(flat(text)), and: /^(?:(?:oh|ok|okay|yes)[, ]+)?(?:and|also|plus)\b/i.test(said) }; if (!said || said.length > 400) return null;
  const ask = said.replace(LEAD, "");
  // "What did I write yesterday" is about the journal when it has something of that day.
  const named = /^(?:(?:show|read|open|see|give|get)(?: me)?|what(?:'s| is) (?:in|on)) (?:my |the )?(.{3,40}?)(?: (?:note|memo))?$/i.exec(ask)?.[1].toLowerCase(), own = named && notes.filter(note => note.text.toLowerCase().startsWith(`${named}:`) || note.text.toLowerCase().startsWith(`${named}, part `) || bare(note.text).toLowerCase() === named); if (own?.length) return show(own, up(named), now);
  const wrote = /^what (?:all )?(?:did|have) i (?:write|wrote|written|save|saved|note|noted|put)(?: down)?(?: in my notes)? (yesterday|today|this morning|last night|this week|last week|on \w+day)$/i.exec(ask)?.[1].toLowerCase().replace(/^on /, "");
  if (wrote && notes.length && !journal()) return { action: "find", day: wrote };
  return offered(said, ctx) ?? begun(said, ask, ctx) ?? started(ask, ctx) ?? onList(ask, ctx) ?? about(said, ask, ctx);
}
/** What needs no answer about notes just before it. Asked late, when no other tool took the sentence. */
export function notesAsked(text, { notes = [], seen = null, now = Date.now(), findings = () => [], told = () => null } = {}) {
  const ctx = { notes, seen, now, findings }, said = flat(text).replace(END, ""); if (!said || said.length > 300) return null;
  const ask = said.replace(LEAD, "");
  return cant(ask, ctx) ?? edit(ask, ctx) ?? looked(ask, ctx) ?? (told() ? null : question(ask, ctx));
}

const write = (ctx, note, words, say = "") => {
  const plan = replaceNote(ctx.notes, note, words, { findings: ctx.findings(words), now: ctx.now }); if (!plan.ok) return real("", { refused: plan });
  return real(say && plan.reason === "changed" ? say : plan.reply, { notes: plan.notes, shown: plan.id ?? note.id });
};
const drop = (ctx, gone, say) => real(say ?? (gone.length === 1 ? `Forgotten. ${gone[0].text}` : `Forgotten, ${gone.length === 2 ? "both" : `all ${gone.length}`}:\n\n${gone.map(note => `- ${bare(note.text)}`).join("\n")}`) , { notes: ctx.notes.filter(note => !gone.includes(note)), gone: gone.map(note => note.text) });
const draft = (ctx, note) => { const name = handle(note, ctx.notes); return real(`It says: “${note.text}” I put it in the Ask bar. Change the words there and send it.`, { shown: note.id, draft: `Change my note about ${name || "this"} to: ${bare(note.text)}` }); };

/** "Yes" and "no" to what she offered. */
function offered(said, ctx) {
  const offer = ctx.seen?.offer; if (!offer) return null; const note = ctx.notes.find(each => each.id === offer.id);
  if (NO.test(said)) return real(offer.ids ? "All right, they all stay." : "All right, the note stays as it is.", { shown: offer.id });
  if (offer.ids) { const many = ctx.notes.filter(each => offer.ids.includes(each.id)); return many.length && YES.test(said) || many.length && whole("(?:yes,? )?(?:delete|remove|forget) (?:them|those|all of them|them all)|yes,? all(?: of them)?").test(said) ? drop(ctx, many) : null; }
  if (!note || !YES.test(said)) return null;
  return offer.drop ? drop(ctx, [note]) : write(ctx, note, offer.text);
}
const offers = (note, text) => bare(text) === bare(note.text) ? null : real(`Your note says: “${note.text}” Shall I change it to “${bare(text)}”?`, { shown: note.id, seen: { offer: { id: note.id, text } } });

const OTHER = /^(?:(?:set|start|stop|cancel|make|create) (?:an?|the|my) |remind me|open |play |pause |show |tell me|search |look up|google |turn (?:on|off|it|the)|translate |email |call |what|who|when|where|why|how|which|is |are |do |does |did |can |could |would |delete |remove |forget |read |change |undo|add .* to (?:my|the) |thanks|thank you|hello|hi\b|hey|good (?:morning|night))/i;
/** A note that was started: the next lines go in it until "done". */
function begun(said, ask, ctx) {
  const open = ctx.seen?.open; if (!open) return null;
  if (open === "words") {
    if (whole("(?:never ?mind|nothing|cancel(?: it| that)?|forget it|stop|no)").test(ask)) return real("All right, no note then.");
    const words = said.replace(/^(?:(?:sure|ok|okay|yes|yeah|so|um|uh|well)[,.! ]+)+/i, "").replace(/^(?:it'?s|it is|that) (?=(?:the|my|our|a|an|[a-z]+'s) )/i, ""); if (/\?\s*$/.test(words) || whole("(?:what|who|when|where|why|how) .*").test(words) || OTHER.test(words) && !/^(?:call|email|is|are|make|read|play|change) /i.test(words)) return null;
    return { action: "remember", note: words };
  }
  const note = ctx.notes.find(each => each.id === open); if (!note) return null;
  if (whole("(?:i'?m |we'?re |all )?(?:done|finished|that'?s (?:it|all|everything)|that is (?:it|all)|stop|the end|nothing else|no(?:pe)?(?: that's (?:it|all))?)").test(ask || said)) return real(`All right. It says: “${note.text}”`, { shown: note.id });
  if (/\?\s*$/.test(said) || OTHER.test(ask) || ask.length < 2) return null;
  const line = ask.replace(whole("(?:and |also |then |next )*(?:(?:add|write|note)(?: down| in)? (?:that |to (?:it|that)[:,]? )?|put (?:down|in|that) )?(.*)"), "$1"); if (!line) return null;
  return longerBy(ctx, note, line, { open: note.id });
}
function longerBy(ctx, note, more, seen = null) {
  const text = longer(note, more, ctx.now, !!seen || titled(note.text));
  // A note holds 200 characters, so a long one goes on in a second part.
  const title = seen && /^([^:]{2,60}):/.exec(note.text)?.[1]; if (title && text.length >= MEMORY_LIMITS.maxNoteChars) { const part = Number(/, part (\d+)$/.exec(title)?.[1] ?? 1) + 1, next = `${title.replace(/, part \d+$/, "")}, part ${part}: ${dated(more, ctx.now)}`; return { action: "remember", note: next, started: `That note is full, so I went on in a second one: “${next}”` }; }
  if (text.length >= MEMORY_LIMITS.maxNoteChars) return real("With that the note would be too long for one. Say “take a note”, then the new words, and I keep it beside it.", { shown: note.id });
  const done = write(ctx, note, text, "-"); if (done.reply !== "-") return done;
  const after = ctx.notes.length ? done.notes.at(-1) : null; return { ...done, reply: `Added. It says now: “${after.text}”`, ...(seen && { seen: { open: after.id } }) };
}

/** A note's own words that only stand for "a note": "make a note of the wifi here, cafe latte 9". */
const KEEP_IT = "(?:make|start|create|take|write|begin|open|add|keep|save)", ONE = "(?:a|an|another|one more|a new|a quick|a separate)(?: new| quick)?", CODE = "(?:number|code|pin|password|passcode|combination|plate|id|size|address|extension|login|username|zip)";
const TITLE = /\b(?:list|ideas?|tips|questions|notes|plans?|thoughts|things|topics|goals|rules|steps|reminders|names|quotes|stuff)$|^(?:movies|books|shows|songs|places|restaurants|people|things|gifts|stuff|recipes|words|games) /i;
function started(ask, ctx) {
  let m; const keep = note => ({ action: "remember", note });
  if (whole(`${KEEP_IT}(?: me)? ${ONE} (?:note|memo)|(?:i (?:want|need|have) to |let me |let's )?(?:${KEEP_IT} ${ONE} (?:note|memo)|(?:jot|write|note) something down)|(?:jot|write|note|take) (?:something|this|a note) down|new note|take a memo`).test(ask) || ctx.fresh && whole("(?:remember|note|save|keep) (?:this|something)").test(ask)) return real("What should I write down?", { seen: { open: "words" } });
  // "Start a note called packing tips", "new note: book club questions".
  m = whole(`(?:${KEEP_IT}(?: me)? )?(?:${ONE}|new) (?:note|memo) (?:called|named|titled|with the (?:title|name)|for) ("?)(?!me\\b|my(?:self)?\\b|later|(?:the|our|his|her) )(.{2,60}?)\\1`).exec(ask) ?? (/^(?:new note|(?:make|start|create) (?:a|an|another) (?:new )?note)\b/i.test(ask) ? whole(`(?:new|(?:make|start|create) (?:a|an|another)(?: new)?) note ?[:,-] ?()(.{2,40})`).exec(ask) : null);
  if (m && (/(?:called|named|titled|title|name) /i.test(ask) || TITLE.test(m[2])) && titled(m[2])) {
    const title = up(m[2].trim()), held = ctx.notes.find(note => bare(note.text).toLowerCase() === title.toLowerCase() || note.text.toLowerCase().startsWith(`${title.toLowerCase()}:`));
    if (held) return real(`You have that note already: “${held.text}” Tell me what to add to it.`, { shown: held.id, seen: { open: held.id } });
    return { action: "remember", note: title, started: `I started the note “${title}”. Tell me what goes in it, one thing at a time, and say “done” at the end.` };
  }
  // "Add a note under garden: tomatoes went in the third bed", "make a note about the car: new tires in May".
  m = whole(`${KEEP_IT}(?: me)? ${ONE} (?:note|memo) (?:under|about|on|for|in|regarding) (?:the |my )?([a-z' -]{2,30}?)(?:: ?| saying (?:that )?| that (?=(?:the|it|my|we|i|he|she|they) ))(.{3,300})`).exec(ask);
  if (m && !/^(?:self|myself|me|later)$/i.test(m[1])) return keep(new RegExp(`\\b${m[1].replace(/[^a-z ]/gi, ".")}\\b`, "i").test(m[2]) ? m[2] : `${up(m[1])}: ${m[2]}`);
  m = whole("new note ?[:,-] ?(.{3,300})").exec(ask); if (m) return keep(m[1]);
  // "Write down my shoe size, it's 11".
  m = whole("(?:write down|note|note down|jot down|save|remember|keep) ((?:my|our|the) .{2,40}?),? (?:it'?s|it is) (.{1,60})").exec(ask); if (m) return keep(`${m[1]} is ${m[2]}`);
  m = whole(`${KEEP_IT}(?: me)? ${ONE} (?:note|memo) with (?:the |my )?(.{3,300})`).exec(ask); if (m) return keep(m[1]);
  m = whole(`${KEEP_IT}(?: me)? ${ONE} (?:note|memo) of ((?:the|my|our|[a-z]+'s) .{3,300})`).exec(ask); if (m && /[,:]|\d| (?:is|are|was) /.test(m[1])) return keep(m[1]);
  m = whole(`(?:keep|save|hold on to|store|remember)(?: this| that)? for (?:later|me|another time) ?[:,-] ?(.{3,300})`).exec(ask); if (m) return keep(m[1]);
  // "One more idea, a booth at the flea market".
  m = whole(`(?:(add|write down|save|jot down|keep|note) )?(?:another|one more|a|an|this|a new|new) ((?:[a-z]+ )?idea)(?: to my notes)?(?: for (?:the |my )?([a-z]+(?: [a-z]+)?))? ?[:,-] ?(.{3,300})`).exec(ask); if (m && (m[1] || ctx.seen)) return keep(`${up(m[2])}${m[3] ? ` for ${m[3]}` : ""}: ${m[4]}`);
  // "I need to remember that Jake changed to size 10" asks for it; "I need to remember to call" is a thing to do.
  m = whole(`(?:i (?:need|have|want|got|gotta)(?: to)? |i must |help me |i(?:'ll| will) (?:need|want) to |i should )(?:remember|make a note|keep in mind|note|write down)(?: that|:) (?!one\\b|time\\b|day\\b)(.{6,300})`).exec(ask); if (m) return newer(m[1], ctx) ?? keep(m[1]);
  m = whole(`(?:save|store|keep|write down|note|note down|jot down|remember) (my|our|the|[a-z]+(?:'s| s)?) ((?:[a-z']+ ){0,3}${CODE}) ([^\\s]*\\d\\S*(?: \\S*\\d\\S*){0,4})`).exec(ask); if (m) return newer(`${m[1]} ${m[2]} is ${m[3]}`, ctx) ?? keep(`${m[1]} ${m[2]} is ${m[3]}`);
  m = whole("(?:remember|note|write down|jot down|make a note|take a note|don't forget)(?: that|:)? (.{6,300})").exec(ask); if (m && !/\?/.test(ask)) return newer(m[1], ctx);
  // "Jot down gate code 7719" and then "and the alarm is 1234".
  m = ctx.seen?.kept ? whole(`((?:the|my|our|his|her|[a-z]+'s) [a-z' ]{2,40} (?:is|are) (?:[a-z]+ )?\\S*\\d\\S*(?: \\S*\\d\\S*)*|(?:the |my |our )?(?:[a-z']+ ){0,3}${CODE} (?:[a-z]+ )?\\S*\\d\\S*(?: \\S*\\d\\S*)*)`).exec(ask) : null; if (m && ctx.and) return keep(m[1]);
  return null;
}
/** "Jake changed to size 10" and "the gate code is 7719", when one note says it of before. An order to keep it puts that note right. */
function newer(words, ctx) {
  const m = whole("(.{2,40}?) (?:has |have |is |are |was |just )*(?:changed|switched|moved|went up|went down) (?:it )?to (?:an? )?(.{1,40})").exec(words) ?? whole(`((?:(?:the|my|our) )?(?:[a-z']+ ){0,3}${CODE}) (?:(?:is|changed to|:) )?(?:now )?(\\S*\\d\\S*(?: \\d\\S*){0,3})`).exec(words); if (!m) return null;
  const word = new RegExp(`\\b${CODE}\\b`, "i").exec(m[2])?.[0] ?? "", hits = notesWith(ctx.notes, `${m[1].replace(/^(?:the|my|our) /i, "")} ${word}`); if (hits.length !== 1) return null;
  const note = hits[0]; if (!kept(`\\b${CODE}\\b`, "i").test(note.text)) return null;
  const next = swapped(note.text, m[2].replace(/^(?:size|number|code) /i, "").replace(/[,;:]+$/, "")); return next && next !== bare(note.text) ? write(ctx, note, next) : null;
}

/** "Put my gift ideas on a list": what the notes say goes to her lists. */
function onList(ask, ctx) {
  const m = whole(`(?:put|add|copy) (?:all )?(?:my|the|our) (.{2,30}?)(?: notes)? (?:on|to|into|in) (?:a|an|another|a new) list(?: called .*)?|(?:make|create|write) (?:me )?a list (?:of|from|out of|with) (?:all )?my (.{2,30}?)(?: notes)?`).exec(ask);
  if (m && !/^(?:notes?|saved|list|favorite)/i.test(m[1] ?? m[2])) { const words = m[1] ?? m[2], hits = notesWith(ctx.notes, words); if (hits.length && hits.length < 9) return `add ${inWords([...hits].sort((a, b) => at(a) - at(b)).map(note => (/: (.+)$/.exec(bare(note.text))?.[1] ?? bare(note.text)).replace(/,| and /g, " &")))} to my ${words.replace(/^(?:the|my) /i, "")} list`; }
  return null;
}
/** What only makes sense right after an answer about notes. */
function about(said, words, ctx) {
  const ask = words.replace(/,? (?:again|once more)$/i, "");
  const { seen, notes, now } = ctx, shown = (seen?.ids ?? []).map(id => notes.find(note => note.id === id)).filter(Boolean), one = shown.length === 1 ? shown[0] : null; let m; if (!seen) return null;
  // "Is it back", "did you save that".
  if (one && whole(`(?:is it (?:back|saved|there|still there|in there)|(?:did|have) you (?:save|saved|keep|kept|get|got|write|written|wrote|note|noted|change|changed)(?: down)? ${IT}(?: down)?|so you have it)`).test(ask)) return real(`Yes. It says: “${one.text}”`, { shown: one.id });
  if (seen.gone?.length && whole("(?:is it (?:gone|deleted)|did you (?:delete|remove|forget) (?:it|that))").test(ask)) return real("Yes, it is gone. Say “bring it back” if you need it after all.", { seen });
  if (shown.length && whole(`(?:read|say|repeat|show|tell me|give me)(?: me)? ${IT}(?: back)?(?: to me)?(?: again| now)?|read (?:me )?back|what does (?:it|${IT}) say(?: now| again)?|what (?:is|was) (?:it|that)(?: again)?|what did (?:it|that) say`).test(ask) && one) return real(quote(one, now), { shown: one.id });
  if (one) {
    const got = pointed(said, ask, one, ctx); if (got) return got;
  }
  if (one && whole(`(?:delete|remove|forget|get rid of|drop) ${THEM}`).test(ask)) return drop(ctx, [one]);
  // The first, the last, all of them.
  if (shown.length > 1) {
    m = whole(`(?:delete|remove|forget|get rid of|drop|take (?:off|out)) (?:${THEM}|all(?: \\w+)?)`).exec(ask); if (m && shown.length <= MOST) return drop(ctx, shown);
    m = whole("(?:(delete|remove|forget|get rid of|drop|read|show|change|edit)(?: me)? )?(?:the )?(first|second|third|fourth|fifth|last|top|bottom|1st|2nd|3rd)(?: one| note)?").exec(ask);
    const spot = m && { first: 0, top: 0, "1st": 0, second: 1, "2nd": 1, third: 2, "3rd": 2, fourth: 3, fifth: 4, last: shown.length - 1, bottom: shown.length - 1 }[m[2].toLowerCase()], note = shown[spot]; if (note && m) return /^(?:delete|remove|forget|get|drop)/i.test(m[1] ?? "") ? drop(ctx, [note]) : /^(?:change|edit)/i.test(m[1] ?? "") ? draft(ctx, note) : real(quote(note, now), { shown: note.id });
    m = whole("(?:(?:which|what|how many)(?: ones)? of (?:those|them|these)(?: ones)? (?:are|is|were|was|mention|say|have)(?: something)?(?: (?:about|for|on|with|in))?|(?:which|how many)(?: ones)? (?:mention|(?:are|is) (?:about|for))) (.{2,40})|(?:just|only)(?: show me)? the ones (?:about|for|with|on) (.{2,40})").exec(ask);
    if (m) { const word = (m[1] ?? m[2]).replace(/^(?:the|my|our) /i, ""), found = notesWith(shown, word); return found.length ? show(newest(found), `${found.length} of them`, now) : real(`None of those mentions “${word}”.`, { seen: { ids: seen.ids } }); }
  }
  // "And the garden one", "what about the house".
  m = ctx.and ? whole("(?:the|my|our) (.{2,30}?)(?: one| note)?").exec(ask) : null; if (m) { const found = notesWith(notes, m[1]); if (found.length === 1) return show(found, "", now); }
  m = whole("(?:what|how) about (?:the |my |our )?(.{2,40}?)(?: one| notes?)?|(?:is there |do i have )?(?:anything|something|any)(?: else)?(?: in (?:there|my notes))? (?:about|on|for) (?:the |my )?(.{2,40})").exec(ask);
  if (m) { const word = m[1] ?? m[2], found = newest(notesWith(notes, word)); if (/^(?:you|me|us|it|that|this|them|today|tomorrow|dinner|lunch)$/i.test(word)) return null; if (found.length) return show(found, `${found.length} notes about “${word}”`, now); if (word.split(" ").length < 3 && seen.find) return real(`You have no note about “${word}”.`); }
  m = whole("(?:and |also )*(?:delete|remove|forget|get rid of|drop|lose|toss|trash|take off|take out|cross off|i don't need) the (?:one (?:about|with|for|on|that says) (?:the |my )?(.{2,60}?)|(.{2,40}?) (?:one|note))(?: too| as well| anymore| any more| either)?").exec(ask);
  if (m) return gone(m[1] ?? m[2], ctx);
  // "Which idea was first".
  m = whole("which (.{2,20}?) (?:was|is|came) (?:the )?(oldest|first|earliest|newest|latest|last)").exec(ask); const kin = m ? newest(notesWith(notes, m[1])) : []; if (kin.length) { const note = /^(?:old|first|earl)/i.test(m[2]) ? kin.at(-1) : kin[0]; return real(quote(note, now), { shown: note.id }); }
  m = whole("(?:(?:show|read|tell|what(?:'?s| is| was)|which (?:one|note|idea)? ?(?:is|was))(?: me)? )?(?:the |my )?(oldest|first|earliest|newest|latest|last|most recent)(?: (?:one|note|idea))?").exec(ask);
  if (m && notes.length && (shown.length > 1 || seen.find || /^(?:what|which|show|read|tell)/i.test(ask) || ctx.and)) { const from = shown.length > 1 ? shown : notes, sorted = newest(from), note = /^(?:old|first|earl)/i.test(m[1]) ? sorted.at(-1) : sorted[0]; return real(quote(note, now), { shown: note.id }); }
  // "What else did I want to read".
  m = whole("(?:what|who|anything|is there anything|was there anything) else(?: (?:did|do|have) i (.{2,40})| (?:is|was) (?:there|on (?:it|there)))?(?: (?:about|on|for) (.{2,30}))?").exec(ask);
  if (m && !shown.length && seen.gone && m[1]) { const own = terms(m[1]).filter(word => !FILL.has(word)), found = own.length ? newest(notes.filter(note => own.every(word => holds(terms(note.text), word)))) : []; return found.length ? show(found, `${found.length} more`, now) : own.length ? real("Nothing else in your notes says so.", { seen }) : null; }
  if (m && shown.length && !(m[1] && !terms(m[1]).some(word => !FILL.has(word)))) { const own = terms(m[1] ?? m[2] ?? "").filter(word => !FILL.has(word)); if (own.length && !own.some(word => shown.some(note => holds(terms(note.text), word)))) return null; const base = own.length ? own : one ? terms(one.text).slice(0, 1) : [], found = base.length ? notes.filter(note => !shown.includes(note) && base.every(word => holds(terms(note.text), word))) : []; return found.length ? show(newest(found), `${found.length} more`, now) : real("That is all your notes say about it.", { shown: one?.id, seen: { ids: seen.ids } }); }
  return null;
}
/** "The one about the locker": one note goes, several are named. */
function gone(words, ctx) {
  const hits = notesWith(ctx.notes, words); if (!hits.length) return null;
  return hits.length === 1 ? drop(ctx, hits) : real(`${hits.length} notes fit, so I deleted none:\n\n${lines(newest(hits), ctx.now)}\n\nSay it again with more words of the one you mean.`, { seen: { ids: newest(hits).map(note => note.id) } });
}

const VERBS = /^(?:call|buy|pick|pay|email|send|ask|bring|get|return|book|schedule|take|fix|check|clean|order|renew|cancel|finish|write|text|water|feed|mail|visit|drop|print|sign|wash|move|change|replace|talk|look|go|make|turn|put|read|start|try|find|tell|give|update|submit|register|reply)\b/i;
/** About the one note she has just read, kept or changed. */
function pointed(said, ask, note, ctx) {
  const { now } = ctx, old = bare(note.text); let m;
  if (whole("when (?:was (?:it|that)|did i (?:say|write|note|keep|save|tell you|make|add)(?: (?:it|that))?(?: down)?|did you (?:save|keep|write) (?:it|that)(?: down)?)|how old is (?:it|that(?: note)?)|what day was (?:it|that)|what(?:'s| is) the date (?:on|of) (?:it|that(?: note)?)").test(ask)) return real(`You asked me to keep it ${saidOn(note.ts, new Date(now))}.${WHEN.test(old) ? ` It says: “${note.text}”` : ""}`, { shown: note.id });
  if (whole("how long ago (?:was|is) (?:it|that)|how long ago did i (?:write|say|note|keep|save) (?:it|that)(?: down)?").test(ask)) { const midnight = time => +new Date(new Date(time).getFullYear(), new Date(time).getMonth(), new Date(time).getDate()), days = Math.round((midnight(now) - midnight(at(note))) / DAY); return real(`You asked me to keep it ${saidOn(note.ts, new Date(now))}${days > 1 ? `, ${days} days ago` : ""}.`, { shown: note.id }); }
  // "I finished it, take it off", "I changed the oil, remove that note", "I don't need it anymore".
  if (whole(`(?:.{2,60}?[,.;!]+ (?:so )?(?:you can |please )?|(?:you can |i want to |let's )?)(?:(?:delete|remove|drop|lose|toss|trash|scratch|erase|get rid of) ${IT}|take ${IT} (?:off|out|down|away)(?: (?:the |my )?(?:list|notes))?|cross ${IT} (?:off|out))(?: now| then| too)?|i (?:don't|do not|no longer) need ${IT}(?: any ?more| any longer)?|(?:we|i) (?:don't|no longer) need (?:the|that|this) note(?: any ?more)?`).test(said.replace(/^(?:(?:ok|okay|and|so|oh|yes|yeah|well|actually)[, ]+)+/i, ""))) return drop(ctx, [note]);
  // "Turn that into a reminder", "remind me about it friday".
  m = whole(`(?:turn|make|change) ${IT} (?:(?:in)?to )?an? (reminder|alarm|to-?do|task)|(?:make|set|create|add) (?:me )?a reminder (?:for|about|of|from|out of) ${IT}()( .{2,40})?|remind me (?:about|of|to do) ${IT}()( .{2,40})?`).exec(ask);
  if (m) { const what = VERBS.test(old) ? `to ${old[0].toLowerCase()}${old.slice(1)}` : `about ${/^(?:the|my|our|a|an)\b/i.test(old) ? old[0].toLowerCase() + old.slice(1) : old}`; return /^t/i.test(m[1] ?? "") ? `add ${old[0].toLowerCase()}${old.slice(1)} to my to-do list` : `remind me ${what}${m[3] ?? m[5] ?? ""}`; }
  if (WHEN.test(old) && whole(`(?:put|add|write) ${IT} (?:on|to|in|into) (?:my |the |our )?calendar`).test(ask)) return `add ${old[0].toLowerCase()}${old.slice(1)} to my calendar`;
  const date = new RegExp(`\\b(${MONTH}) (\\d{1,2})`, "i").exec(old);
  if (date) {
    const from = new Date(at(note)), then = new Date(from.getFullYear(), MONTHS.indexOf(date[1].toLowerCase()), Number(date[2])); if (then < new Date(from.getFullYear(), from.getMonth(), from.getDate())) then.setFullYear(then.getFullYear() + 1);
    if (whole(`(?:is|was) (?:it|that|the \\d+\\w*) an? ${WEEKDAY}|what day (?:of the week (?:is|was) (?:it|that)|(?:is|was) that)|which day(?: of the week)? is (?:it|that)`).test(ask)) return real(`${up(date[1].toLowerCase())} ${date[2]}, ${then.getFullYear()} is a ${then.toLocaleDateString("en-US", { weekday: "long" })}. The note says: “${note.text}”`, { shown: note.id });
    m = whole("remind me (?:(?:the|a|one) (day|week)|(two|three|\\d) (days|weeks)) before(?: (?:it|that|then))?").exec(ask); if (m) { then.setDate(then.getDate() - (m[2] ? Number(NUMBERS[m[2].toLowerCase()] ?? m[2]) : 1) * (/^w/i.test(m[1] ?? m[3]) ? 7 : 1)); return `remind me on ${then.toLocaleDateString("en-US", { month: "long", day: "numeric" })} that ${/^(?:the|my|our|a|an)\b/i.test(old) ? old[0].toLowerCase() + old.slice(1) : old}`; }
  }
  m = whole(`translate (?:${IT}|the note) (?:in)?to ([a-z]+)|(?:what(?:'s| is)|say) ${IT} in (spanish|french|german|italian|portuguese|[a-z]+ese|[a-z]+ish)`).exec(ask); if (m) return `translate "${old}" to ${m[1] ?? m[2]}`;
  m = whole(`(?:put|add|move|copy|write) ${IT} (?:on|to|onto|in) (?:my |the |our )?((?:[a-z-]+ ){0,2}list)`).exec(ask); if (m) return `add ${/: (.+)$/.exec(old)?.[1] ?? old} to my ${m[1].replace(/^(?:an?|another|new)(?: new)? /i, "")}`;
  // An order with the new words in it.
  m = whole(`(?:(.{3,60}?)[,.;]+ (?:so )?(?:please )?)?(?:change|update|correct|switch|set) (?:it|that|this|the note|that note)(?: to(?: say| read)?|:) ()(?!(?:uppercase|lowercase|sentence case|spanish|french|german|italian|portuguese|a (?:list|poem|table|reminder))\\b)(.{1,120})`).exec(said.replace(LEAD, "")) ?? whole(`(?:(.{3,60}?)[,.;]+ (?:so )?)?(make) (?:it|that) (.{1,40})`).exec(said.replace(LEAD, "")) ?? whole(`(?:no[, ]+|sorry[, ]+|wait[, ]+)*()()(?:it should (?:be|say|read)|it's supposed to (?:be|say)|i meant) (.{1,120})`).exec(said);
  // "Mom already has a scarf, change it to gloves" is about the scarf, also right after another note.
  const lead = m?.[1] ? terms(m[1]).filter(word => !FILL.has(word)) : [], other = lead.length > 1 && !lead.some(word => holds(terms(old), word)) ? ctx.notes.filter(each => lead.filter(word => holds(terms(each.text), word)).length > 1) : [];
  if (other.length === 1) { const next = swapped(other[0].text, m[3], m[1]); return next ? write(ctx, other[0], next) : draft(ctx, other[0]); }
  if (m) { const strict = !!m[2] || /^(?:no[, ]+)*i meant/i.test(said), next = swapped(note.text, m[3], m[1] ?? "", strict); if (next && next !== old) return write(ctx, note, next); if (!strict) return draft(ctx, note); }
  m = whole(`(?:change|edit|fix|correct|rewrite|reword|shorten|update) ${IT}|(?:let me|i want to|i need to|can i) (?:change|edit|fix|correct|rewrite) ${IT}|make it shorter|(?:no[, ]+)?that'?s (?:wrong|not right|not (?:it|what i said)|backwards?)|(?:no[, ]+|actually[, ]+)*(?:it'?s )?the other way (?:a)?round|i got (?:it|that) (?:wrong|backwards?)`).exec(said.replace(/^(?:actually|no|oh|wait|oops)[, ]+/i, "")); if (m) return draft(ctx, note);
  // More words for it.
  m = whole(`(?:add|put|write|note|include|mention)(?: down)? (?:to|in) (?:it|that|there|the note|that note|this note)[:,]?(?: that)? (.{3,200})|(?:add|include|mention)(?: in there)? (?:that|also) (.{3,200})|(?:add|include) ((?:what|who|how|why|when|where|which|if|whether) .{3,200})|(?:add|put|write|include) (.{2,200}?) (?:to|in|into) (?:it|there|that|(?:the|that|this|my) note)(?: too| as well)?`).exec(ask);
  if (m) { m = [0, m[1] ?? m[2] ?? m[3] ?? m[4]]; if (/^(?:to|in|into|on|as|up) |^(?:that|this|it|them|too|also|an? note|notes)$| (?:to|on|in) (?:my|the|our) [\w' -]+$/i.test(m[1])) m = null; }
  if (m) return longerBy(ctx, note, m[1]);
  // "Add under the magnet", after "the wifi code is on the fridge".
  if ((m = whole("(?:and )?(?:add|put) (?:that )?((?:under|underneath|behind|next to|beside|above|below|near|inside|on|in) (?:the|my|our|a|an) .{2,80})").exec(ask)) && !/\b(?:list|calendar|diary|journal|whiteboard|note|notes)\b/i.test(m[1]) && /\b(?:is|are)\b/i.test(old)) return longerBy(ctx, note, `${/\bare\b/i.test(old) && !/\bis\b/i.test(old) ? "they are" : "it is"} ${m[1]}`);
  if (titled(old) && (m = whole("add (.{3,200})").exec(ask)) && !/ to (?:my|the) /i.test(ask)) return longerBy(ctx, note, m[1]);
  // "Call him Dave Johnson": a fuller name for the one in the note.
  m = whole("(?:call (?:him|her|it|them)|(?:his|her|its|the) (?:last |full |real |whole )?name(?:'s| is)) ([a-z][\\w'-]+(?: [a-z][\\w'-]+){1,2})").exec(ask);
  if (m) { const first = m[1].split(" ")[0], hit = only(old, `\\b${first}\\b`); if (hit && !old.toLowerCase().includes(m[1].toLowerCase())) return write(ctx, note, put(old, hit, m[1].split(" ").map(up).join(" "))); }
  return toldNow(said, note, ctx) ?? (/^(?:text|sms|whatsapp)\b/i.test(ask) ? sendIt(ask, note) : null) ?? further(ask, note, ctx);
}
/** "They changed it, its 5522 now", "he came down to 420", "she moved it to the 16th": told, so she offers. */
function toldNow(said, note, ctx) {
  if (/\?\s*$/.test(said) || ASKS.test(said)) return null; const old = bare(note.text), line = said.replace(/^(?:(?:oh|ok|okay|well|no|actually|so|but|and|wait|yeah)[, ]+)+/i, "").replace(/,? (?:this year|these days|as of (?:today|now)|from now on|again)$/i, "");
  const WHO = "(they|he|she|we|i|it|somebody|(?:the |my |our )?[a-z]+)", DID = "(?:just |has |have |had |was |got |is |'ve |'s )*";
  const m = whole(`${WHO} ${DID}(?:changed|moved|switched|updated|reset|raised|lowered|replaced|pushed|bumped)(?: (?:it|that|them|((?:the|his|her|their|my) [a-z]+)))?(?: again| back| up)?(?:,| and| so|;|\\.)* (?:(?:it'?s|it is|that'?s|now it'?s|is|now) (?:now )?|to )(.{1,60}?)(?: now| instead)?`).exec(line)
    ?? whole(`${WHO} ${DID}()(?:came|went|come|gone|go|dropped) (?:down |up |back )?to (.{1,40}?)(?: now)?`).exec(line) ?? whole("()()(?:it'?s|it is|that'?s|he'?s|she'?s|they'?re|now it'?s) (?:now |actually |really |at )?(.{1,40}?)(?: now| these days| instead)").exec(line) ?? whole("()()(?:it'?s|it is|now it'?s) (?:now|actually|really) (.{1,40})").exec(line) ?? whole(`()()(?:.{3,50}[,;] ?)?(?:and )?(?:it'?s|it is|that'?s) (${NUMERIC})`).exec(line);
  // "It's in the drawer now", about a note that says where something is.
  const spot = "(?:in|on|at|under|behind|by|next to|inside|above|with) ", moved = whole(`(?:(?:now )?(?:it'?s|it is|they'?re|they are)|now it'?s|i (?:put|moved) (?:it|them)) (now )?(${spot}.{2,40}?)( now| instead)?`).exec(line), where = moved && (moved[1] || moved[3] || ctx.change || /^(?:now|i) /i.test(line)) && whole(`(.{2,60}? (?:is|are|was|were|goes|go)) ${spot}.{2,60}`).exec(old);
  if (where) { const next = `${where[1]} ${moved[2]}`; return ctx.change ? write(ctx, note, next) : offers(note, next); }
  // "Netflix went up to 17.99" is not about the mechanic.
  const mine = terms(old), strange = words => !!words && terms(words.replace(/^(?:they|he|she|we|i|it|somebody|(?:the|his|her|their) (?:date|time|price|code|number|day|flight|trip|size))$/i, "")).some(word => !holds(mine, word));
  if (m && !strange(m[1]) && !strange(m[2])) { const next = swapped(note.text, m[3], "", true); if (next && next !== old && !looksSecret(next)) return offers(note, next); }
  const says = whole(`(?:he|she|they)(?:'?ll)? (?:said|says|wants|will do|will take|do it for|agreed to|agreed on|offered|quoted)(?: me| us| for| it'?s| it for)* (${NUMERIC})(?: (?:dollars|bucks))?(?: (?:is|was|would be) (?:fine|ok|okay|enough|good))?(?: now| instead)?`).exec(line), less = says && swapped(note.text, says[1], "", true); if (less && less !== old) return offers(note, less);
  if (/\b(?:lent|loaned|borrowed|owes?|owe)\b/i.test(old) && whole("(?:he|she|they|[a-z]+) (?:has |have |just )*(?:gave|given|brought|returned|paid)(?: (?:it|me|that))?(?: back)?|i (?:just )?(?:got|have) it back|i (?:gave|paid) (?:it|him|her|them) back").test(line)) return real(`Your note says: “${note.text}” Shall I delete it?`, { shown: note.id, seen: { offer: { id: note.id, drop: true } } });
  // "Anna can eat walnuts now, it was a mistake".
  const own = terms(note.text), shared = terms(line).filter(word => own.includes(word));
  if (whole("(?:.*[, ])?(?:it|that) (?:was|is|'s) (?:a mistake|my mistake|wrong|not true(?: any ?more)?|outdated|old news|over(?: now)?)|(?:that|it) ?(?:isn't|is not|'s not) (?:true|so|right|the case)(?: any ?more)?").test(line) && (shared.length || line.split(" ").length < 5)) return real(`Your note says: “${note.text}” Shall I delete it?`, { shown: note.id, seen: { offer: { id: note.id, drop: true } } });
  return null;
}
function sendIt(ask, note) {
  const m = whole(`(?:text|sms|whatsapp|message|send|share) ${IT} (?:to |with )(.{2,30})|(?:text|message) (.{2,20}) ${IT}`).exec(ask); if (!m || /@/.test(ask) || /^(?:my )?(?:printer|phone|pc|computer|email)$/i.test(m[1] ?? "")) return null;
  const part = PHONE.exec(note.text)?.[0].trim();
  return real(`I can't send texts from here. This is what the note says, ready to copy: “${part ?? bare(note.text)}”`, { shown: note.id });
}
const PRONOUN = /\b(?:it|that|this|he|she|him|her|his|hers|they|them|their|there|its|one)\b/i;
/** "How much was it", "what's his number", "where is she going": the note itself, or that it doesn't say. */
function further(ask, note, ctx) {
  if (!/^(?:what|which|who|whose|where|when|how (?:much|many|long|old|far|big|tall))(?:'?s|'re| |$)/i.test(ask) || ask.split(" ").length > 8) return null;
  const own = terms(note.text), left = terms(ask.replace(WANTED, " ")).filter(word => !FILL.has(word) && !holds(own, word)), points = PRONOUN.test(ask) || /^(?:which \w+|what (?:brand|colou?r|size|time|day|store|shop|place|number|name|kind|restaurant|address)|how (?:much|many)|when|where|who)$/i.test(ask) || terms(ask).some(word => holds(own, word)) || wants(ask).length && !left.length && /^(?:what|which)(?:'?s| is| was| are| were) the /i.test(ask);
  if (!points || left.length > 1 || left.length && !PRONOUN.test(ask) || /\b(?:weather|time is it|the time|should|you|your|mean|spell|capital|president)\b/i.test(ask) || /^(?:what|who) (?:is|was|'s) (?:a|an) /i.test(ask)) return null;
  // "What is it made of" is not in the note: her model may know.
  if (left.length && !/^(?:where|when|who|which)\b/i.test(ask)) return null;
  if (/^what an? |^what(?:'s| is)? (?:the |my )?(?:day|time|date|year|month)(?: is (?:it|today)| now)?$|\bhas it been\b|\b(?:how much|who|what|which) of\b|\bmy (?:phone|time)\b|\bqr\b|\b(?:is it noon|will (?:this|it|that) take)\b/i.test(ask)) return null;
  if (/\b(?:first|last|oldest|newest|latest|earliest)\b/i.test(ask)) return null;
  const need = wants(ask), old = bare(note.text), has = need.every(each => each.test(old)) && !left.length;
  if (has && /\b(?:phone|number)\b/i.test(ask) && PHONE.test(old)) return real(`${PHONE.exec(old)[0].trim()}. The note says: “${note.text}”`, { shown: note.id });
  // Nothing asked that a note could hold ("what now"), or nothing it would hold ("how old is he", of a gate code): not hers to answer from it.
  if (!need.length && !terms(ask).some(word => holds(own, word)) || !has && (!need.length || !/\b(?:when|where|stores?|shop|place|restaurant|number|address|name|called|brand|cost|price|who)\b|^what (?:time|day|colou?r|size)\b/i.test(ask) || left.length > 0 || !PRONOUN.test(ask) && !/^(?:what|which) /i.test(ask))) return null;
  return real(has ? `The note says: “${note.text}”` : `The note doesn't say. All it has is: “${note.text}”`, { shown: note.id });
}

// ── Looking, without an answer about notes before it ───────────
const MINE = "(?:my|our)", SPAN = "(?:the )?(?:last|past) (?:(\\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten|few|couple(?: of)?) )?(days?|weeks?|months?|years?)", NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, few: 3, couple: 2, "couple of": 2 };
/** From when to when: "the last two weeks", "since Christmas", "in December", "this year". */
function span(words, now) {
  const today = new Date(now), midnight = (back = 0) => +new Date(today.getFullYear(), today.getMonth(), today.getDate() - back); let m;
  if ((m = whole("(?:from |of )?(today|yesterday|last week|last month)").exec(words))) { const word = m[1].toLowerCase(), first = back => +new Date(today.getFullYear(), today.getMonth() - back, 1); return [...(word === "today" ? [midnight(), now + 1] : word === "yesterday" ? [midnight(1), midnight()] : word === "last week" ? [midnight(today.getDay() + 7), midnight(today.getDay())] : [first(1), first(0)]), word === "today" || word === "yesterday" ? word : `from ${word}`]; }
  if ((m = whole(`(?:in |over |during |from |within )?${SPAN}`).exec(words))) { const many = m[1] ? Number(NUMBERS[m[1].toLowerCase()] ?? m[1]) : 1, unit = m[2].toLowerCase(); return [unit[0] === "d" ? midnight(many - 1) : unit[0] === "w" ? midnight(many * 7) : unit[0] === "m" ? +new Date(today.getFullYear(), today.getMonth() - many, today.getDate()) : +new Date(today.getFullYear() - many, today.getMonth(), today.getDate()), now + 1, `in the last ${m[1] ? `${m[1]} ` : ""}${m[2]}`]; }
  if ((m = whole(`(in|from|since|during) (${MONTH})`).exec(words))) { const at = MONTHS.indexOf(m[2].toLowerCase()), year = at > today.getMonth() ? today.getFullYear() - 1 : today.getFullYear(); return [+new Date(year, at, 1), /since/i.test(m[1]) ? now + 1 : +new Date(year, at + 1, 1), `${m[1].toLowerCase() === "since" ? "since" : "in"} ${up(m[2].toLowerCase())}`]; }
  if ((m = whole(`since (${WEEKDAY}|christmas|yesterday|last week|last month|new year'?s?)`).exec(words))) { const word = m[1].toLowerCase(), back = /day$/.test(word) && word !== "yesterday" ? (today.getDay() - ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(word) + 7) % 7 || 7 : 0;
    return [word === "christmas" ? +new Date(today.getMonth() === 11 && today.getDate() >= 25 ? today.getFullYear() : today.getFullYear() - 1, 11, 25) : word.startsWith("new") ? +new Date(today.getFullYear(), 0, 1) : word === "yesterday" ? midnight(1) : word === "last week" ? midnight(today.getDay() + 7) : word === "last month" ? +new Date(today.getFullYear(), today.getMonth() - 1, 1) : midnight(back), now + 1, `since ${back || word === "christmas" ? up(word) : word}`]; }
  if ((m = whole(`(?:from )?(before|until|up to|older than|over) (?:(${MONTH})|(christmas|new year'?s?|this year|this month|this week|today)|(\\d{1,3}|an?|one|two|three|four|five|six|few|couple(?: of)?) (days?|weeks?|months?|years?)(?: old| ago)?)`).exec(words))) {
    const year = today.getFullYear(), name = (m[3] ?? "").toLowerCase(), many = Number(NUMBERS[m[4]?.toLowerCase()] ?? m[4]), unit = (m[5] ?? "").toLowerCase(), month = m[2] ? MONTHS.indexOf(m[2].toLowerCase()) : -1; if (!m[4] !== !/^(?:older|over)/i.test(m[1]) && !m[4]) return null;
    return [0, m[2] ? +new Date(month > today.getMonth() ? year - 1 : year, month, 1) : name === "christmas" ? +new Date(today.getMonth() === 11 && today.getDate() > 25 ? year : year - 1, 11, 25) : /year/.test(name) ? +new Date(year, 0, 1) : name === "this month" ? +new Date(year, today.getMonth(), 1) : name === "this week" ? midnight(today.getDay()) : name ? midnight() : unit[0] === "d" ? midnight(many) : unit[0] === "w" ? midnight(many * 7) : unit[0] === "m" ? +new Date(year, today.getMonth() - many, today.getDate()) : +new Date(year - many, today.getMonth(), today.getDate()), m[4] ? `older than ${m[4]} ${m[5]}` : `from before ${m[2] ? up(m[2].toLowerCase()) : name === "christmas" ? "Christmas" : name}`]; }
  if ((m = whole(`on (?:(christmas(?: eve| day)?|new year'?s?(?: eve| day)?)|(${MONTH}) (\\d{1,2})(?:${NTH})?|(${WEEKDAY}))`).exec(words))) {
    const year = today.getFullYear(), feast = (m[1] ?? "").toLowerCase(), day = feast ? (/^chr/.test(feast) ? [11, /eve/.test(feast) ? 24 : 25] : /eve/.test(feast) ? [11, 31] : [0, 1]) : m[2] ? [MONTHS.indexOf(m[2].toLowerCase()), Number(m[3])] : null;
    const from = day ? +new Date(+new Date(year, ...day) > now ? year - 1 : year, ...day) : midnight((today.getDay() - ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(m[4].toLowerCase()) + 7) % 7 || 7), to = new Date(from); to.setDate(to.getDate() + 1); return [from, +to, `on ${feast ? feast.replace(/\b[a-z]/g, up).replace(/'S/, "'s") : m[2] ? `${up(m[2].toLowerCase())} ${m[3]}` : up(m[4].toLowerCase())}`]; }
  if ((m = whole("(?:from |in )?(this|last) year").exec(words))) { const year = today.getFullYear() - (/last/i.test(m[1]) ? 1 : 0); return [+new Date(year, 0, 1), +new Date(year + 1, 0, 1), `${m[1].toLowerCase()} year`]; }
  return null;
}
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
function looked(ask, ctx) {
  const { notes, now } = ctx; if (!notes.length) return null; let m;
  if (whole(`how many (?:notes|memos|things) (?:do i have|have i (?:made|kept|saved|got)|are there|do you (?:have|hold|keep))(?: (?:saved|written down|in total|now|for me|in my notes))*`).test(ask)) { const last = newest(notes)[0]; return real(`You have ${notes.length} ${notes.length === 1 ? "note" : "notes"}. ${notes.length === 1 ? "It says" : "The newest one says"}: “${last.text}” ${notes.length > 1 ? "Say “read me my notes” and I read them out." : ""}`.trim(), { shown: last.id, seen: { ids: [last.id], find: true } }); }
  m = whole(`(?:(?:what|which) (?:notes )?(?:have|did|do) i (?:have )?(?:written|write|wrote|noted?|jot(?:ted)?|saved?|kept|keep|put|made|make|took|take|ask(?:ed)? you to (?:remember|keep)|tell you to remember|told you to remember)(?: down| in my notes)?|(?:show|read|give|tell)(?: me)? (?:my |the |all my )?notes|(?:is there |do i have )?(?:anything|something) in my notes|(?:my |any |the )?notes(?: i (?:made|took|wrote))?|what(?:'s| is) new in my notes)(?: that are)? (.{4,40})`).exec(ask);
  const when = m ? span(m[1], now) : null; if (when) { const found = newest(notes).filter(note => at(note) >= when[0] && at(note) < when[1]); return found.length ? { ...show(found, `${found.length} notes ${when[2]}`, now), ...(found.length > 1 && { seen: { ids: found.map(note => note.id), find: true } }) } : real(`You kept no note ${when[2]}. The newest one is from ${day(newest(notes)[0], now)}: “${newest(notes)[0].text}”`, { shown: newest(notes)[0].id }); }
  m = whole(`(?:(?:show|read|tell|what(?:'?s| is| was))(?: me)? )?(?:the |my |our )?(?:very )?(oldest|first|earliest|newest|latest|most recent|last(?= thing)) (?:note|memo|thing(?= i ))(?: i (?:wrote down|noted|saved|(?:asked|told) you to (?:remember|keep)|wrote)| i (?:made|wrote|have|kept|saved|took)| in (?:here|there|my notes))?`).exec(ask); if (m) { const sorted = newest(notes), note = /^(?:old|first|earl)/i.test(m[1]) ? sorted.at(-1) : sorted[0]; return real(quote(note, now), { shown: note.id }); }
  if (whole("what did i (?:save|keep|put away|store) for (?:later|another time)").test(ask)) { const note = newest(notes)[0]; return real(quote(note, now), { shown: note.id }); }
  m = whole("(?:read|show|tell|give)(?: me)? (?:my |the )?(?:last|latest|newest) (two|three|four|five|six|seven|eight|nine|ten|\\d{1,2}) (?:notes|memos)").exec(ask); if (m) return { action: "find", last: Number(NUMBERS[m[1].toLowerCase()] ?? m[1]) };
  m = whole("(?:which|what)(?: (?:ones|notes))? (?:of my notes )?(?:are|is) (?:the )?(?:old|oldest)(?: ones)?|which of my notes are (?:the )?(?:old|oldest)").exec(ask); if (m) { const found = newest(notes).reverse().slice(0, 5); return { ...show(found, `Your oldest ${found.length}`, now), seen: { ids: found.map(note => note.id) } }; }
  // What she looks for, and whether the sentence speaks of notes at all.
  const ABOUT = "(?:about|on|for|regarding|from|with)"; let sure = true;
  m = whole(`(?:did i|have i|do i(?: still)? have|have i got|is there|was there)(?: ever| already| still)?(?: (?:write|written|wrote|save|saved|note|noted|jot|jotted|put|keep|kept|say|said|tell you|told you))?(?: down)? (?:anything|something|stuff|notes?|(?:a|the|that|my) note)(?: in (?:there|my notes))?(?: (?:written|saved|noted|kept|jotted|put)(?: down| away)?)? ${ABOUT} (?:the |my |our )?(.{2,50})`).exec(ask)
    ?? whole("(?:i (?:can't|cannot|can not) find|i(?:'m| am) looking for|where(?:'s| is| did .{2,20} put)|what happened to) (?:my|the|that) notes? (?:about|on|for|with) (?:the |my )?(.{2,50})").exec(ask) ?? whole("(?:find|show|read|get|open)(?: me)? (?:my|the|that) notes? (?:about|on|for|with) (?:the |my )?(.{2,50})").exec(ask) ?? whole("find(?: me)? (?:anything|something|everything|all|what)(?: i (?:wrote|have|said|noted|saved)(?: down)?)? (?:about|on|for) (?:the |my )?(.{2,50})").exec(ask) ?? whole("what (?:was|is|were) (?:that|the) (?:thing|stuff|bit|part) (?:i (?:said|wrote|told you) )?(?:about|with) (?:the |my )?(.{2,40})").exec(ask)
    ?? whole(`what (?:did|have) i (?:say|said|tell you|tell myself|write to myself|told you|save|saved|put|put down|note|noted|write|written|keep|kept)(?: down)? (?:about|for|regarding) (?:the |my |our )?(.{2,50})`).exec(ask)
    ?? whole(`(?:show|read|give|find|pull up|open|see)(?: me)?(?: all)?(?: of)? (?:the |my |our |all )*(.{2,40}?) (?:notes?|memos?)(?: again| to me| out)?`).exec(ask) ?? whole(`(?:what(?:'s| is| are)(?: in)? |where(?:'s| is| are) )?(?:the |my |our )(.{2,40}?) notes?(?: say)?`).exec(ask) ?? whole("what (?:does|do|did) (?:the|my|our) (.{2,40}?) notes? say").exec(ask);
  if (!m) { sure = false; m = whole(`(?:show|read|give|tell|list)(?: me)?(?: all)?(?: of)? ${MINE} (.{2,40})`).exec(ask) ?? whole("(?:read|show) me (?:the )?((?:[a-z'-]+ ){1,3}[a-z'-]+)").exec(ask) ?? whole(`(?:all )?${MINE} ((?:[a-z]+ ){0,2}(?:ideas|tips|thoughts|quotes|questions|plans|goals|rules))`).exec(ask)
    ?? whole("(?:what|which|how many|what kind of) ((?:[a-z]+ ){0,3}(?:ideas?|tips|thoughts|quotes|questions|plans|goals|rules))(?: (?:do|did) i have(?: (?:left|saved|written down|so far))?| are left| have i got| (?:have|did) i (?:write|written|save|saved|note|noted)(?: down)?)").exec(ask) ?? whole("(?:do|did) i have (?:any |an? )?((?:[a-z]+ ){0,3}(?:ideas?|tips|quotes))").exec(ask) ?? whole("what (?:are|were|was|is) (?:the|my|our) ((?:[a-z]+ ){0,3}(?:ideas?|tips|thoughts|quotes|questions|plans|goals|rules))").exec(ask); }
  if (!m || /^(?:more|other|that|this|these|those|last|latest|newest|new|saved|all|meeting|sticky|music|piano|good|some|meal|dinner|it|them)$|\bnotes?\b/i.test(m[1])) return null;
  const words = m[1].replace(/^(?:all|of|the|my|our|saved|old) /gi, ""), found = newest(notesWith(notes, words.replace(/\b(?:notes?|saved|written|down|anymore|left)\b/gi, " "))); if (!terms(words).length) return null;
  if (!found.length && sure) found.push(...answering(`the ${words}`, notes).slice(0, 3));
  // Asked for a note, she says that there is none, or names the closest.
  if (!found.length && sure && words.split(" ").length < 5 && /^(?:did|do|have|is there|was there|what (?:did|have) i|find|i (?:can't|cannot|can not|am|'m)|i'm|where)\b/i.test(ask) && /\b(?:notes?|write|wrote|written|jot|jotted|noted)\b/i.test(ask) && !/\b(?:meeting|music|sheet|piano|sticky|chapter|page|voice|lecture|class)\b/i.test(words)) return { action: "find", query: words };
  if (!found.length || !sure && found.length > MOST) return null;
  // "Show me the garden" and "show me my room" are pages. A name with two words, or one of ideas and tips, is a note of theirs.
  if (!sure && terms(words).length < 2 && !TITLE.test(words) && !/idea$/i.test(words)) return null;
  return { ...show(found, `${found.length} notes about “${words.replace(/s$/i, "")}”`, now), ...(found.length > 1 && { seen: { ids: found.map(note => note.id), find: true } }) };
}
const KNOW = /^(?:do you (?:know|remember)|can you tell me|tell me|remind me|i forgot|i forget|i don't (?:know|remember)|any idea|did i (?:tell|say to) you)(?: that)? (?=(?:what|who|whose|when|where|which|how|if)\b)/i;
/** "When does Maya fly", "what did the mechanic say", "what size is the furnace filter". */
function question(ask, ctx) {
  const said = ask.replace(KNOW, "").replace(/^(?:do you have|have you got|can i (?:get|have)|i need|give me) (?=(?:the|my|our|[a-z]+'?s) .*\b(?:number|code|address|size|password|name|combination|price|color)\b)/i, "what is ").replace(/^(what|who|when|where|how)s\b/i, "$1 is").replace(/^(what|who|when|where|which .+?) (?:did|do) i (?:say|tell you|write|think) (?:that )?((?:the|my|our) .+?) (was|is|were|are)$/i, "$1 $3 $2"); if (!/^(?:what|who|whose|when|where|which|how (?:much|many|long|old|far|big|tall|often)|is|are|was|were|does|did|do)\b/i.test(said) || !ctx.notes.length || said.length > 90) return null;
  if (/^(?:what|who) (?:is|are|was|were) (?:an?|some) |^(?:is|are|was|were) (?:there|it|you|that|this|they|these|those)\b|\b(?:you|your|weather|news|score|capital|mean|spell|translate|recipe|should|average|usually|world|history|best|better|cheapest)\b|^(?:do|does|did) (?:people|you|we need)\b|\b(?:calendar|list|reminders?|appointments?|timer|alarm|bills?|spen[dt])\b/i.test(said)) return null;
  const have = whole("(?:do|did) (?:we|i) have (?:an? |any )?([a-z]+(?: [a-z]+)?)").exec(said)?.[1]; if (have) { const hits = ctx.notes.filter(note => new RegExp(`\\b${have}s? (?:is|are)\\b`, "i").test(note.text)); return hits.length === 1 ? real(quote(hits[0], ctx.now), { shown: hits[0].id }) : null; }
  const core = terms(said).filter(word => !FILL.has(word)), yesNo = /^(?:is|are|was|were|does|did|do)\b/i.test(said); if (core.length < (yesNo ? 2 : 1)) return null;
  // One word alone names a thing of theirs only with "the" or "my" before it: "what did the mechanic say".
  // "What's my shoe size" is not Jake's.
  const own = /\b(?:i|my|me)\b/i.test(said), need = wants(said), found = answering(said, ctx.notes).filter(note => { const first = note.text.split(/[ ']/)[0]; return !own || !isFirstName(first) || new RegExp(`\\b${first}`, "i").test(said); }); if (!found.length || found.length > 4) return null;
  if (terms(said.replace(WANTED, " ")).filter(word => !FILL.has(word)).length < 2 && (!/\b(?:the|my|our)\b|'s\b/i.test(said) || !need.length && !/^what (?:did|does) (?:the|my|our) /i.test(said) || need.length && !need.every(has => has.test(found[0].text)))) return null;
  return found.length === 1 ? real(quote(found[0], ctx.now), { shown: found[0].id }) : real(`Your notes say, the newest first:\n\n${lines(found, ctx.now)}`, { seen: { ids: found.map(note => note.id) } });
}

// ── Orders about a note that is named, and what notes can't do ──
function edit(ask, ctx) {
  const { notes } = ctx; if (!notes.length) return null; let m;
  const find = words => terms(words).length ? notesWith(notes, words.replace(/^(?:the|my|our) /i, "")) : [], which = hits => real(`${hits.length} notes fit, so I changed none:\n\n${lines(newest(hits), ctx.now)}\n\nSay it again with more words of the one you mean.`, { seen: { ids: newest(hits).map(note => note.id) } });
  m = whole("(?:i (?:don't|do not|no longer) need|(?:you can )?(?:delete|remove|forget|get rid of|drop|toss|trash|throw (?:out|away)|lose)) (?:the|my|that) (?:note|memo) (?:about|on|for|with|that says) (?:the |my )?(.{2,60}?)(?: any ?more| any longer| now)?").exec(ask) ?? whole("(?:i (?:don't|do not|no longer) need|(?:you can )?(?:delete|remove|forget|get rid of|drop|toss|trash|throw (?:out|away)|lose)) (?:the|my|that) (.{2,40}?) (?:note|memo)(?: any ?more| any longer| now)?").exec(ask);
  if (m && !/^(?:last|latest|newest|oldest|first|other|same|whole|(?:last|first|oldest|newest) \w+)$/i.test(m[1])) return gone(m[1], ctx);
  const last = ctx.seen?.ids?.length === 1 ? notes.find(note => note.id === ctx.seen.ids[0]) : null, sends = last && sendIt(ask, last); if (sends) return sends;
  // "Replace Dave with Mike in the plumber note", "add his cell to the plumber note", "the plumber is not Dave anymore, it's Mike".
  m = whole("(?:change|replace|swap|correct) (.{1,60}?) (?:to|with|by|for) (.{1,80}?) (?:in|on) (?:the|my) (.{2,40}?) note").exec(ask); if (m && find(m[3]).length) return { action: "change", query: m[3], was: m[1], now: /^\p{Lu}/u.test(new RegExp(`\\b${m[1].replace(/[^\p{L}\p{N} ]/gu, ".")}`, "i").exec(find(m[3])[0].text)?.[0] ?? "") ? up(m[2]) : m[2] };
  m = whole("(?:add|put|write) (.{2,150}?) (?:to|in|into|on) (?:the|my) (.{2,40}?) note").exec(ask); if (m && !/^(?:last|same|sticky)$/i.test(m[2]) && find(m[2]).length) { const hits = find(m[2]); return hits.length > 1 ? which(hits) : longerBy(ctx, hits[0], m[1].replace(/^that (?=\w)/i, "")); }
  m = whole("(?:add|put|write) (.{2,150}?) (?:to|in|into|on) (?:my |the )?(?:last|latest|newest) note").exec(ask); if (m) return longerBy(ctx, newest(notes)[0], m[1]);
  m = whole("((?:the|my|our) .{2,30}?) (?:is|are)(?: not|n't) (.{2,40}?)(?: any ?more| now)?(?:,|;|\\.)? ?(?:but |it'?s |now it'?s |(?:he|she)'?s )(?:now )?(.{2,40}?)(?: now)?").exec(ask); if (m) { const hits = find(m[1]), hit = hits.length === 1 ? only(bare(hits[0].text), `\\b${m[2].replace(/[^\p{L}\p{N} ]/gu, ".")}\\b`) : null; if (hit) return offers(hits[0], put(bare(hits[0].text), hit, /^\p{Lu}/u.test(hit[0]) ? up(m[3]) : m[3])); }
  // "Update my note about Jake to size 10", "make the gate code note say 5150".
  m = whole("(?:change|update|correct|fix|edit|set|make) (?:the|my) (?:note (?:about|on|for) (?:the |my )?(.{2,40}?)|(.{2,40}?) note) (?:to say |to |say )(.{1,80})").exec(ask); if (m) { const hits = find(m[1] ?? m[2]), next = hits.length === 1 && swapped(hits[0].text, m[3], "", true); if (next && next !== bare(hits[0].text)) return write(ctx, hits[0], next); }
  m = whole("(?:the |my |our )?new (.{2,30}?) is (?:now )?(.{1,40})").exec(ask); if (m) { const hits = find(m[1]), next = hits.length === 1 && swapped(hits[0].text, m[2], "", true); if (next) return offers(hits[0], next); }
  m = whole("add (?:(?:a|another|one more) (?:line|thing) )?to (?:the |my )?(?:note (?:about|on) (.{2,30}?)[:,]|(.{2,30}?) notes?[:,]?)(?: that)? (.{3,200})").exec(ask); if (m) { const hits = find(m[1] ?? m[2]); if (hits.length) return hits.length > 1 ? which(hits) : longerBy(ctx, hits[0], m[3]); }
  // The oldest, the last two, an idea by its name.
  m = whole("(?:delete|remove|forget|get rid of|erase) (?:my |the )?(oldest|first|newest|latest|last) (?:(two|three|four|five|six|\\d{1,2}) )?notes?").exec(ask); if (m && (m[2] || !/^(?:last|latest|newest)$/i.test(m[1]))) { const many = Number(NUMBERS[m[2]?.toLowerCase()] ?? m[2] ?? 1), sorted = newest(notes); return drop(ctx, /^(?:old|first)/i.test(m[1]) ? sorted.reverse().slice(0, many) : sorted.slice(0, many)); }
  m = whole("(?:delete|remove|scratch|drop|forget|cross off|get rid of|strike) (?:the|my) ((?:.{2,40} )ideas?)|(?:take|cross) (?:the |my )?(.{2,40}?) (?:off|from|out of) (?:my |the )?(?:ideas?|notes)(?: list)?").exec(ask); if (m) return gone(m[1] ?? m[2], ctx);
  // Many at once: she names them and asks.
  m = whole("(?:delete|remove|forget|clear|get rid of|erase) (?:all )?(?:of )?(?:my |the )?notes (?:that are )?(.{4,40})").exec(ask); const old = m ? span(m[1].replace(/^(?:from|made|of) (?=before|older|until)/i, ""), ctx.now) : null;
  const many = old ? newest(notes).filter(note => at(note) >= old[0] && at(note) < old[1]) : (m = whole("(?:delete|remove|forget|clear|get rid of|erase) (?:everything|all(?: (?:the |my )?notes)?|all of it) (?:about|on|for|regarding) (?:the |my )?(.{2,40})").exec(ask)) ? newest(find(m[1])) : null;
  if (many) return !many.length ? old ? real(`You have no notes ${old[2]}, so I deleted nothing.`) : null : many.length === 1 ? drop(ctx, many) : real(`That is ${many.length} notes:\n\n${lines(many, ctx.now)}\n\nShall I delete them?`, { seen: { ids: many.map(note => note.id), offer: { drop: true, ids: many.map(note => note.id) } } });
  m = whole("translate (?:the|my) (?:(.{2,30}?) note|note (?:about|on) (.{2,30}?)) (?:in)?to ([a-z]+)").exec(ask); if (m) { const hits = /^(?:last|latest|newest)$/i.test(m[1] ?? "") ? newest(notes).slice(0, 1) : find(m[1] ?? m[2]); return hits.length === 1 ? { ...real(""), turn: `translate "${bare(hits[0].text)}" to ${m[3]}` } : hits.length ? which(hits) : null; }
  m = whole("(?:and |also )*(?:delete|remove|forget|get rid of|toss|trash) the (?:one (?:about|that says|saying) (?:the |my )?(.{2,60}?))(?: too| as well)?").exec(ask); if (m) return gone(m[1], ctx);
  m = whole("(?:(?:can|could) i |how (?:do|can) i |i want to )?(?:share|send|text|forward) (?:the |my )?(.{2,40}?) (?:to|with) (?:my |the )?(?:[a-z]+)(?: [a-z]+)?").exec(ask); const sent = m && !/\b(?:wi-?fi|notes?|photos?|pictures?|files?|list|it|this|that|email|letter|invoice|money)\b/i.test(m[1]) ? find(m[1].replace(/\b(?:number|phone|address)\b/gi, " ").replace(/\bs\b/g, "")) : []; if (sent.length === 1 && terms(m[1].replace(WANTED, " ")).length) return sendIt("text it to them", sent[0]);
  if (whole("(?:make|create|write) (?:me )?(?:a )?list (?:of|from|out of|with) (?:all )?(?:of )?my notes").test(ask)) return real("Tell me which of them, for example “put my gift ideas on a list”. Say “read me my notes” to hear them all.");
  m = whole("(?:make|cut|shorten|edit|rewrite|reword|clean up|fix up|fix the (?:spelling|typos?|grammar) (?:in|of|on)|correct the spelling (?:in|of)) (?:the|my) (?:note (?:about|on) (?:the |my )?(.{2,40}?)|(.{2,40}?) note)(?: shorter| short| down| up)?").exec(ask);
  if (m) { const words = m[1] ?? m[2], hits = /^(?:last|latest|newest)$/i.test(words) ? newest(notes).slice(0, 1) : find(words); return hits.length === 1 ? draft(ctx, hits[0]) : hits.length ? which(hits) : null; }
  // "Combine the garden and podcast notes", "merge my two idea notes".
  m = whole("(?:merge|combine|join|put together) (?:the |my |those )?(?:two |both )?(.{2,30}?)(?: and (?:the |my )?(.{2,30}?))? (?:notes|ideas)(?: into one| together)?").exec(ask);
  if (m) {
    const both = m[2] ? [find(m[1]), find(m[2])] : [find(m[1])], hits = [...new Set(both.flat())]; if (!hits.length || both.some(each => !each.length)) return null;
    if (hits.length !== 2 || m[2] && both.some(each => each.length !== 1)) return hits.length === 1 ? real(`Only one note fits: “${hits[0].text}”`, { shown: hits[0].id }) : which(hits);
    const [a, b] = [...hits].sort((x, y) => at(x) - at(y)), text = `${bare(a.text)}. ${b.text}`; if (text.length >= MEMORY_LIMITS.maxNoteChars) return real("Together they are too long for one note, so I left both.");
    const plan = replaceNote(notes.filter(note => note !== b), a, text, { findings: ctx.findings(text), now: ctx.now }); return plan.ok ? real(`They are one note now: “${plan.notes.at(-1).text}”`, { notes: plan.notes, shown: plan.notes.at(-1).id }) : real("", { refused: plan });
  }
  return null;
}
function cant(ask, ctx) {
  let m; const { notes } = ctx;
  if (whole("(?:how many notes (?:can|could) (?:i|you) (?:have|keep|make|save|hold|store)|(?:is there|what(?:'s| is)) (?:a|the) (?:limit|maximum)(?: number)? (?:to|of|for|on) (?:my )?notes|how long can (?:a|my) notes? be)").test(ask)) return real(`Up to ${MEMORY_LIMITS.maxNotes.toLocaleString("en-US")} notes, each up to ${MEMORY_LIMITS.maxNoteChars} characters long.${notes.length ? ` You have ${notes.length} now.` : ""}`);
  if (whole("(?:do you|will you|does athena) (?:ever )?(?:delete|remove|lose|clear) (?:my )?(?:old )?notes(?: .{2,30})?|(?:do|will) (?:my |old )?notes (?:expire|disappear|get deleted|go away)(?: .{2,30})?|how long do you keep (?:my )?notes").test(ask)) return real("No. A note stays on this device until you delete it or ask me to forget it.");
  if (whole("(?:can (?:you|i) |do you )?(?:take|make|write|dictate|save) (?:a )?notes? (?:by voice|with my voice|by talking|by speaking)").test(ask)) return real("Yes. Press the orb and say “take a note”, then the words, just as you would type it. For a whole talk with several people there is Meeting notes.");
  if (whole("(?:do|can|will|are) (?:my |the )?notes (?:be )?(?:sync(?:ed)?|show up|shared?|get|go|on|available|also)(?: .{0,40})?(?:phone|computer|pc|devices?|laptop|tablet)|(?:can i (?:see|read|get|have) |how do i (?:get|see|sync) )my notes (?:on|to|with|from) (?:my )?(?:phone|other .{2,20}|computer|pc|tablet|laptop)").test(ask)) return real("They can, once you connect the two: open Memory in Settings on both devices and connect them over your own Wi-Fi. Until then each device has its own notes. Nothing goes through a cloud.");
  if (whole("(?:are|is) (?:a )?notes? (?:and|the same (?:thing )?as) (?:a )?lists? (?:the same(?: thing)?|different)?|what(?:'s| is) the difference between (?:a )?notes? and (?:a )?lists?").test(ask)) return real("No. A note is one thing you want me to remember, like “the gate code is 4411”. A list has lines to tick off, like groceries or a to-do list. Ask me for either one and I read it to you.");
  if (whole("(?:where|how) (?:do|can) i (?:see|find|get to|open|view|look at) (?:all )?(?:of )?my (?:saved )?notes").test(ask)) return real("In Settings, press Memory: all your notes are there, the newest on top. Or say “open my notes”.");
  if (whole("(?:save|keep|put|make|turn) (?:this|the|our|my)(?: whole| entire)? (?:conversation|chat)(?: (?:as|in|into|to) (?:a |my )?notes?)").test(ask)) return real(`A note holds ${MEMORY_LIMITS.maxNoteChars} characters, so a whole chat doesn't fit in one. Say “save your answer as a note” for my last answer, or press Save under it to keep all of it in a file.`);
  if (whole("(?:write|note|jot) (?:down )?everything (?:i|we) (?:say|tell you|talk about)(?: down)?|(?:take|make) notes of everything(?: .{2,30})?").test(ask)) return real("I don't write along by myself: a note is kept when you ask for it. Say “take a note”, then the words. For a whole talk, say “take meeting notes”.");
  if (whole("(?:make|create|start|add) (?:me )?(?:a |an |another |new |some )*(?:folder|category|section|tag|label|notebook)s?(?: (?:for|called|named) .{2,40})?(?: in my notes| for my notes)?").test(ask) && /\bnotes?\b/i.test(ask) || (m = whole("(?:tag|label|categori[sz]e|file) (?:the |my |that |this )?(.{2,40}?) note(?:s)? (?:as|under|with|to) (.{2,30})").exec(ask))) return real(`My notes have no folders or tags. A word in the note does the same: say “add ${m ? m[2] : "house"} to my note about ${m ? m[1] : "the paint"}”, and “notes about ${m ? m[2] : "house"}” finds all that have it.`);
  if (whole("(?:clean up|clean out|tidy(?: up)?|declutter|thin out) (?:my |the )?notes|(?:which|what) (?:of my )?notes (?:can|should) i (?:delete|remove|get rid of)|(?:remove|delete|find|are there|do i have)(?: any| the)? (?:duplicates?|duplicate notes|doubles)(?: (?:from|in) my notes)?").test(ask) && notes.length) { const found = newest(notes).reverse().slice(0, 5); return real(`${/dup|doub/i.test(ask) ? "I never keep the same note twice, so there are no duplicates. " : ""}These are your oldest, so some may be out of date:\n\n${lines(found, ctx.now)}\n\nSay “delete the first one” or “delete all of them”.`, { seen: { ids: found.map(note => note.id) } }); }
  m = whole("(?:put|add|save) (?:the |my )?(.{2,40}?) (?:in|to|into) (?:my )?(?:phone )?contacts").exec(ask); if (m) { const hits = notesWith(notes, m[1]); return hits.length === 1 ? real(`I can't reach your contacts. This is what your note says, ready to copy: “${bare(hits[0].text)}”`, { shown: hits[0].id }) : null; }
  if (whole("(?:sort|arrange|order|organi[sz]e|alphabeti[sz]e) (?:my |the |all my )?notes(?: .{2,30})?").test(ask)) return real("In Memory your notes stand with the newest on top, and they can't be put in another order. Say “notes about the car” or “notes from last week” and I pick out those.");
  if (whole("(?:pin|star|favou?rite|highlight|put|keep|move) (?:the |my )?(.{2,40}?)(?: note)?(?: (?:to|at|on) (?:the )?top of (?:my |the )?(?:notes|memory))").test(ask) || whole("(?:pin|star) (?:the |my |that |this )?(.{2,40})").test(ask) && notesWith(notes, ask.replace(/^\S+ (?:the |my |that |this )?/i, "").replace(/ note$/i, "")).length) return real("Notes can't be pinned. You don't need to look for one, though: ask me, for example “what's the gate code”, and I read it to you.");
  if (whole("(?:lock|hide|encrypt|password protect|protect) (?:the |my |that |this )?(?:notes?|memo)(?: .{2,50})?|(?:can i |how do i )?(?:lock|hide|password protect) (?:a|my|one of my) notes?").test(ask)) return real("A single note can't be locked. Notes stay on this device, and whoever can use this device can read them, so a password is better kept in a password manager.");
  return whole("(?:make|create) a (?:copy|duplicate) of (?:the|my) (.{2,40}?) note|(?:copy|duplicate) (?:the|my) (.{2,40}?) note").test(ask) ? real("A copy of a note would say the same thing twice, so I keep each one once. To have it somewhere else, say “put it on my to-do list” or “turn it into a reminder” right after I read it to you.") : null;
}
