// ATHENA-MEANING-1: what the owner told her in earlier chats.
//
// Her notes hold what the owner asked her to keep. This finds the other
// things they mentioned along the way, in chats that are still on this
// device, when a question is about one of them. Pure logic, no DOM.
//
// - Only the owner's own statements about their life count: a sentence
//   with "I", "my", "we" or "our", never a question or a request, and
//   never anything from Aegis mode, a command or one of her answers.
// - Every statement passes the Aegis input screen and the credential
//   check, here and again natively (src-tauri/src/persona.rs).
// - No words are stored again. The chats are the only copy, so turning
//   off "Keep my chats" removes these too. When the owner says
//   "forget ...", the chats that mention it are put aside by id and never
//   looked at for this again.
// - Found by meaning only. Without the sentence model this stays quiet.

import { looksSecret } from "./athena-memory.mjs";
import { privateLine } from "./athena-brief.mjs";
import { deviceStorage } from "./device-storage.mjs";
import { stems } from "./list-words.mjs";
import { saysWho } from "./note-truth.mjs";
import { selfNamed } from "./proper.mjs";
import { namesIn } from "./told-life.mjs";

export const EARLIER_LIMITS = Object.freeze({
  /** Higher than for notes: nobody asked her to keep these. */
  near: 0.32,
  /** Statements read from the chats, newest first. */
  statements: 600,
  /** Sent with one question. */
  prompt: 3,
  promptBytes: 420,
  chars: 200,
  /** Longer messages are usually pasted text, not the owner talking. */
  messageChars: 1500,
});
/** Room for the sentence that introduces them in her prompt. */
export const EARLIER_RESERVE_TOKENS = 70;

const utf8 = new TextEncoder();
const FIRST_PERSON = /(?:^|[^\p{L}])(?:i|i'm|im|i've|ive|i'd|i'll|my|mine|we|we're|we've|weve|we'll|our|ours)(?![\p{L}'])/iu;
const REQUEST = /^(?:(?:hey|hi|hello|ok|okay|so|and|also|now|then|please|athena)[,:]?\s+)*(?:can|could|would|will|please|help|tell|show|write|make|give|find|explain|open|play|draw|list|search|look|check|read|fix|change|add|set|remind|remember|forget|stop|start|run|translate|summari[sz]e|compare|suggest|recommend|let's|what|what's|whats|who|who's|whos|when|when's|whens|where|where's|wheres|how's|hows|which|why|how|is|are|am|do|does|did|should|i want you|i need you|i'd like you|i would like you)(?![\p{L}'])/iu;

/**
 * QUIET-CHATS-1: one "I hate mushrooms" or "my car broke down" took the whole chat out of her memory, with the son's
 * name and the job in it, because the rule was made for the home screen, which anyone can read. Here:
 * - a chat with a secret, a surprise, an affair, violence or a very dark day stays out as a whole, because the lines
 *   around it ("her name is Sandra") give it away;
 * - in any other chat only the sore line itself stays out ("my mom has dementia"), and what goes on from it ("she
 *   forgets my name").
 */
const SECRET = /\b(?:suicid\w*|self[- ]harm|overdose|(?:want|wanted|going) to die|kill myself|hurt(?:ing)? myself|worthless|hopeless|abus(?:e|ed|es|ive|ing|er)|hits? me|hitting me|rap(?:e|ed|ist)|affair|cheat(?:s|ed|ing)? (?:on|with)|divorc\w*|break(?:ing)? up|broke up|sleeping with|sex\w*|naked|nudes?|i'?m (?:gay|trans|bi|lesbian|queer)|coming out|miscarr\w*|abortion|hiv|std|erectile|birth control|drunk|addict\w*|rehab|relaps\w*|bankrupt\w*|evict\w*|arrested|jail|prison|(?:private|intimate) (?:pics?|pictures?|photos?|videos?)|strangers? online|shooter|too many pills|(?:see|no) (?:the |a |any )?point (?:in|of|any ?more)|(?:want|wanna|like) to disappear|threat\w* to (?:post|share|send|leak|hurt|kill)|blackmail\w*|sextort\w*|extort\w*)\b|\b(?:dont|don't|do not|doesnt|doesn't|never) (?:\w+ ){0,3}(?:want|let|tell) (?:\w+ ){0,4}(?:to )?(?:know|find out|tell|see)|\b(?:dont|don't|do not|never) tell\b|\bbetween (?:us|you and me)\b|\bsecret(?:ly)?\b(?! santa)|\bsurprise\b|\bengagement ring\b|\bpropos(?:e|ing) to\b/i;
const KIN = String.raw`(?:wife|husband|girlfriend|boyfriend|partner|mom|mum|dad|son|daughter|sister|brother|kids?|grand\w+|friend|boss|fianc\w+|her|him)`;
const PRESENT = new RegExp(String.raw`\b(?:gifts?|presents?) (?:\w+ ){0,4}(?:for|to) (?:my |our )?${KIN}\b|\b(?:get|getting|got|buy|buying|bought|ordered) (?:my |our )?${KIN} (?:an?|some|something|the)\b|\b(?:get|getting|got|buy|buying|bought|ordered) (?:an?|some|something|the) (?:\w+ ){0,4}for (?:my |our )?${KIN}\b`, "i");
// Words that are sore in one sentence and plain in the next: "I hate mushrooms", "my car broke down", "drinking more water".
const PLAIN = /\bhates?\b(?! (?:my(?:self)?|me|him|her|them|living|life|being|you|this|it|everyone|everything)\b)|\bbroke(?= (?:down|my|his|her|the|a)\b)|\bdrinking(?= (?:more |enough )?(?:water|tea|coffee|milk|juice)\b)|\bperiod(?= of\b)|\bget (?=(?:my|our) \w+ (?:from|to|off|up|out|ready|there|home)\b)/gi;
const SORE = /\b(?:chemo\w*|radiation|hospice|tumou?r|biopsy|oncolog\w*|stroke|heart attack|seizures?|psychiatr\w*|antidepress\w*|bipolar|schizo\w*|death|bleeding|debts?|sad|lonely|depress\w*|grief)\b/i;
/** "He starts on monday", said right after such a line, belongs to it. */
const GOES_ON = /^(?:and |but |so )?(?:he|she|they|it|his|her|their|that|this|the doctors?)\b/i;
// Read after every answer, so each message is looked through once.
const looked = new WeakMap();
function look(message) {
  const text = String(message.content ?? ""), had = looked.get(message); if (had?.text === text) return had;
  const start = text.slice(0, 600), now = { text, secret: SECRET.test(start) || PRESENT.test(start), sore: quietLine(text.slice(0, 1500)), names: text.length < 600 ? namesIn(text) : [] };
  looked.set(message, now); return now;
}
/** A chat that is never looked at again. */
export const quietChat = thread => thread.messages.some(m => m.care || m.role === "user" && look(m).secret);
/** A line that stays where it was said. */
export const quietLine = text => { const said = String(text ?? "").replace(PLAIN, ""); return SORE.test(said) || privateLine(said); };

const flatten = text => String(text ?? "").replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();

/** One message as statements of at most 200 characters. Sentences that
 *  follow each other stay together, so "My sister is Maya. She flies on
 *  the 14th." is one memory and "she" keeps its meaning. */
export function statementsIn(message, names = null) {
  const raw = String(message ?? "");
  if (raw.length > EARLIER_LIMITS.messageChars || raw.includes("```")) return [];
  const out = [];
  let open = "";
  const close = () => { if (open.length >= 12 && (FIRST_PERSON.test(open) || names?.size && open.toLowerCase().split(/[^\p{L}]+/u).some(word => names.has(word))) || selfNamed(open) || /^(?:call me|my name) /i.test(open)) out.push(open); open = ""; };
  for (const part of raw.split(/(?<=[.!?])\s+|\n+/)) {
    const sentence = flatten(part);
    if (!sentence) continue;
    if (sentence.endsWith("?") || REQUEST.test(sentence) || sentence.length > EARLIER_LIMITS.chars) { close(); continue; }
    if (open && open.length + 1 + sentence.length > EARLIER_LIMITS.chars) close();
    open = open ? `${open} ${sentence}` : sentence;
  }
  close();
  return out;
}

/** Every statement in the owner's chats, newest first, each text once. */
export function earlierStatements(threads, screen = () => [], { aside = new Set() } = {}) {
  // "Mateo has a concert friday" is about the son who was named before.
  const all = [], names = new Set(), open = threads.filter(thread => !aside.has(thread.id) && !quietChat(thread));
  for (const thread of open) for (const message of thread.messages) if (message.role === "user" && message.mode !== "aegis") for (const name of look(message).names) names.add(name.replace(/s$/, "")).add(name).add(`${name}s`);
  for (const thread of open) {
    let sore = false;
    for (const [at, message] of thread.messages.entries()) {
      // What was written down in the health diary is asked for there.
      if (message.role !== "user" || message.mode === "aegis" || thread.messages[at + 1]?.source === "track") continue;
      sore = look(message).sore || sore && GOES_ON.test(flatten(message.content)); if (sore) continue;
      // "His name is Biscuit", right after "my dog sat on my feet".
      const before = GOES_ON.test(flatten(message.content)) || String(message.content).length < 30 ? thread.messages.slice(Math.max(0, at - 12), at) : [];
      const whose = before.length ? saysWho(message.content, before.filter(each => each.role === "user").map(each => String(each.content ?? "")), before.at(-1).role === "assistant" ? before.at(-1).content : "") : "";
      for (const text of statementsIn(whose || message.content, names)) all.push({ text, ts: new Date(message.ts), threadId: thread.id, title: thread.title, message });
    }
  }
  all.sort((a, b) => b.ts - a.ts);
  const seen = new Set(), out = [];
  for (const item of all) {
    const key = item.text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (looksSecret(item.text) || screen(item.text).length) continue;
    out.push(item);
    if (out.length === EARLIER_LIMITS.statements) break;
  }
  return out;
}

export const statementDate = ts => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(ts);

/**
 * The few statements that bear on this question, closest first.
 * `score` comes from meaning.mjs; null means no model, so nothing.
 * The open chat is left out (she can already see it), and so is
 * anything her notes already say.
 */
export function pickEarlier(statements, score, { threadId, notes = [] } = {}) {
  if (!score) return [];
  const held = new Set(notes.map(n => flatten(n.text).toLowerCase().replace(/[.!]+$/, "")));
  const ranked = statements
    .filter(s => s.threadId !== threadId && !held.has(s.text.toLowerCase().replace(/[.!]+$/, "")))
    .map(s => ({ ...s, near: score(s.text) }))
    .filter(s => s.near >= EARLIER_LIMITS.near)
    .sort((a, b) => b.near - a.near || b.ts - a.ts);
  const picked = [];
  let used = 0;
  for (const s of ranked) {
    const price = promptBytes(s);
    if (picked.length === EARLIER_LIMITS.prompt) break;
    if (used + price > EARLIER_LIMITS.promptBytes) continue;
    picked.push(s);
    used += price;
  }
  return picked;
}

/**
 * EARLIER-STEADY-1: the lines that go with this question, given the ones that
 * went with the last (`last`). Her small model reads again everything after the
 * first thing that changed in a request, the whole chat included, so lines that
 * came and went with every question cost most of a minute each time on a PC
 * without a graphics card. While this question needs nothing new, the same lines
 * go again in the same order. A new one comes first, and the old ones stay as
 * far as there is room. A line that was forgotten, set aside, written down as a
 * note or said in the chat that is open now never goes again.
 */
export function steadyEarlier(fresh, last, statements, { threadId, notes = [] } = {}) {
  const same = a => b => a.threadId === b.threadId && +a.ts === +b.ts && a.text === b.text;
  const held = new Set(notes.map(n => flatten(n.text).toLowerCase().replace(/[.!]+$/, "")));
  const still = last.filter(s => s.threadId !== threadId && statements.some(same(s)) && !held.has(s.text.toLowerCase().replace(/[.!]+$/, "")));
  if (still.length === last.length && fresh.every(s => last.some(same(s)))) return last;
  const out = [...fresh];
  let used = fresh.reduce((sum, s) => sum + promptBytes(s), 0);
  for (const s of still) {
    if (out.length >= EARLIER_LIMITS.prompt) break;
    const price = promptBytes(s);
    if (out.some(same(s)) || used + price > EARLIER_LIMITS.promptBytes) continue;
    out.push(s);
    used += price;
  }
  return out;
}

/**
 * Those her answer really leans on. They stand under it as "From your earlier
 * chats", and a birthday party stood there under an answer about an umbrella.
 * Something of the statement has to come back in the answer that was not in
 * the question already.
 */
export function usedEarlier(recalled, answer, question) {
  // One word in common is chance: "onions" from an old chat stood under every lasagna. A long answer holds more of them.
  const said = new Set(stems(answer)), asked = new Set(stems(question)), least = said.size > 90 ? 3 : 2;
  return recalled.filter(s => { const own = [...new Set(stems(s.text))], fresh = own.filter(word => !asked.has(word) && word.length > 2); return fresh.length ? fresh.filter(word => said.has(word)).length >= Math.min(least, fresh.length) : own.some(word => said.has(word)); });
}

/** What one statement costs in her prompt ("\n- 3 December 2026: text"). */
export const promptBytes = s => utf8.encode(`\n- ${statementDate(s.ts)}: ${s.text}`).length;

const SAYS_WHAT = /^(?!.*\?\s*$)(?!\W*(?:what|who|where|when|why|how|is|are|was|does|did|do|forget|tell me)\b).{2,200}\b(?:is|are|was|were)\b/is;
const TO_KEEP = /^\W*(?:(?:please|athena|hey|ok|okay|can you|could you)[, ]+)*(?:note|remember|keep in mind|write down|save|make a note|don't forget)\b/i;
/** Ids of the chats where the owner said what she is now asked to forget. */
export function chatsMentioning(threads, query) {
  // "Forget the gate code" means "my gate code is 4412" too, and "note that the gate code is 4412".
  const q = flatten(query).toLowerCase().replace(/[.!?]+$/, "").replace(/^(?:(?:about|that|the|my|our|what i said about) )+(?=\S{3})/, "");
  if (q.length < 3) return [];
  return threads.filter(t => t.messages.some(m => m.role === "user"
    && [...statementsIn(m.content), ...(TO_KEEP.test(m.content) || SAYS_WHAT.test(m.content) ? [flatten(m.content)] : [])].some(text => text.toLowerCase().includes(q)))).map(t => t.id);
}

const SETTINGS_KEY = "athena.earlierChats.v1";
/** {on, aside}: whether she looks back at all, and the chats put aside.
 *  Settings that cannot be read mean off: a chat she was told to forget
 *  must not come back because a file was damaged. */
export function loadEarlierSettings(storage = deviceStorage()) {
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    if (raw == null) return { on: true, aside: new Set() };
    const data = JSON.parse(raw);
    if (typeof data?.on !== "boolean" || !Array.isArray(data.aside)) return { on: false, aside: new Set() };
    return { on: data.on, aside: new Set(data.aside.filter(id => typeof id === "string" && id.length <= 64)) };
  } catch { return { on: false, aside: new Set() }; }
}
export function saveEarlierSettings({ on, aside }, storage = deviceStorage()) {
  try { storage.setItem(SETTINGS_KEY, JSON.stringify({ on, aside: [...aside] })); return true; }
  catch { return false; }
}
