/**
 * NOTE-SAY-1: the polite and the pointing ways to ask for a note ("can you
 * remember that I parked on level 3", "save that as a note", "add that to my
 * notes", "delete all my notes"). Her model has no tool for notes, so each of
 * these ended in a promise and nothing kept. Pure reading; athena-memory.mjs
 * asks here after its own wordings. English, like the other asks for a note.
 */
import { RegExp } from "./kept-pattern.mjs";
const HELLO = /^(?:(?:hey|hi|hello|ok|okay|alright|so|and|also|well|please|athena)\b[,.!:]? *)+/i;
const ASKS = /^(?:can|could|would|will) you (?:please |also |just |quickly )*(?!not\b)/i, WANTS = /^i(?: (?:want|need|would like)|'d like) you to (?:please |also |just )*/i;
const MYSELF = /^(?:(?:i (?:want|need|would like|have)|i'd like) to|let me|let's|can i|could i|may i) (?=(?:make|take|start|write|add|create|save|leave) (?:down )?(?:(?:a|an|another|myself a) )?(?:new |quick )*(?:note|memo)\b|(?:write|note|jot) (?:something|this|that) down\b)/i;

// "Can you remember that I ..." asks to keep it; "can you remember that movie" and "can you remember my birthday" ask her something.
const FACT = /^(?:remember|don't forget|keep in mind)(?:(?: that|:) (?:i|i'm|i've|i'd|i'll|my|we|we're|we've|our|he|he's|she|she's|they|they're|his|her|their|the|there|it's|its)\b|(?: that)? (?:my|our) (?:[\w'-]+ ){1,5}(?:is|are|was|were|has|have|likes?|needs?|starts?|ends?|comes?|lives?)\b| that (?!(?:time|day|night|guy|man|woman|movie|film|song|book|place|one|thing|show|game|word|name|story|joke)\b)(?:[\w'-]+ ){1,4}(?:is|are|was|were|has|have|likes?|loves?|hates?|needs?|starts?|ends?|comes?|lives?)\b)/i;
const OPEN = /^(?:remember|forget)\b/i, NAMED = /^(?:forget|remember) (?:(?:that|this|it)(?: for (?:me|later))?(?: please)?$|(?:that|this|the|my) (?:last )?(?:note|memo)\b|(?:everything|all)\b|(?:what|your) )/i;

/**
 * What stands behind "can you", "I need you to" or "hey Athena", or null when
 * nothing was in front of it, or when it is a question to her after all.
 */
export function politely(flat) {
  const said = flat.replace(HELLO, ""), ask = ASKS.exec(said), want = ask ? null : WANTS.exec(said), me = ask || want ? null : MYSELF.exec(said);
  const head = (ask ?? want ?? me)?.[0] ?? "";
  if (!head && said === flat) return null;
  // The question mark belongs to "can you"; one inside the note is a question of its own.
  const rest = (head ? said.slice(head.length).replace(/\s*\?+$/, "") : said).replace(/^(?:write|take|make|keep) me (?=a )/i, word => word.split(" ")[0] + " ");
  if (!rest || ask && OPEN.test(rest) && !FACT.test(rest) && !NAMED.test(rest)) return null;
  return rest;
}

const IT = "(?:that|this|it|that one|all (?:of )?(?:that|this))", SAID = "(?:you (?:just |have just )?(?:said|told me|wrote|answered)|you've just (?:said|told me|written))";
const HERS = `(?:what ${SAID}|(?:your|that|this|the)(?: last| latest| whole)? (?:answer|reply|response))`, MINE = "(?:what i (?:just )?(?:said|told you|wrote))";
// "Save the recipe as a note": what she has just written, by its name. Files and pictures are not words.
const THING = "(?:(?:the|that|this|those|these) (?!.*\\b(?:picture|photo|image|screenshot|file|page|website|site|link|pdf|document|video|song|chat|conversation|list|event|email|letter)s?\\b)(?:[a-z'-]+ ){0,2}[a-z'-]+)";
const WORDS = `(${HERS})|(${MINE})|(${IT})|(${THING})`, KEEP = "(?:save|keep|store|add|put|write|copy|pop|stick|jot|note|make|turn)(?: down)?", NOTEBOOK = "(?:my|your|our|the) (?:saved )?(?:notes|memory)";
const TAIL = "(?:,? (?:please|for me|for later|thanks|thank you))*[\\s.!]*$";
const shape = source => new RegExp(`^(?:please )?${source}${TAIL}`, "i");
const POINTS = [
  shape(`${KEEP} (?:${WORDS})(?: down)? (?:(?:as|into|in) )?(?:a|an) (?:new |quick )*(?:note|memo)`),
  shape(`${KEEP} (?:${WORDS})(?: down)? (?:to|in|into|on|with|under|as) (?:${NOTEBOOK}|notes)`),
];
const ABOUT_WORDS = [
  shape(`(?:make|take|write|save|keep) (?:a|another) (?:new |quick )*(?:note|memo) (?:of|from|with|out of) (?:(${HERS})|(${MINE}))`),
  shape(`(?:remember|note|write down|jot down|note down) (?:(${HERS})|(${MINE}))`),
];

const INTO = `(?:to|in|into|on|under) ${NOTEBOOK}`;
const TO_NOTES = shape(`(?:save|store|add|put|write|copy|pop|stick|jot|note|keep)(?: down)? ([\\s\\S]{1,400}?) ${INTO}`);
const NOTES_TO = shape(`(?:save|add|put|write|jot|note|keep)(?: down)?(?: it| this)? ${INTO}(?:\\s*[:,]| that|:? that) ([\\s\\S]{1,2000}?)`);
// Something she would have to write first is not a note yet: "add a summary to my notes".
const TO_WRITE = /^(?:(?:a|an|some|another|the|my|\d+) )?(?:\w+ )?(?:summar(?:y|ies)|poems?|stor(?:y|ies)|recipes?|jokes?|tables?|lists?|pictures?|photos?|images?|files?|pages?|links?|documents?|ideas?|tips|facts|examples?|essays?|quotes?|definitions?|explanations?|translations?|lyrics|steps)\b(?! (?:is|are|was|were)\b)/i;
// "Write down my locker number is 212", but "write down the lyrics to Hello" is work for her.
const DOWN = shape("(?:write|jot|note) down ([\\s\\S]{1,300}?)");
const STATES = /^(?:my|our|the|[a-z]+'s) .*\b(?:is|are|was|were)\b|\b(?:number|code|plate|size|address|extension|combination|model)[: ]+\S*\d\S*$/i, OPEN_WORDS = /\b(?:what|who|how|why|when|where|which)\b/i;

const REMOVE = "(?:forget|delete|remove|erase|clear|wipe|empty|drop|get rid of|throw away)(?: out)?";
const EVERY = shape(`(?:yes,? )?${REMOVE} (?:(?:all|every one)(?: of)? (?:(?:my|your|our|the|these|those) )?|(?:my|your|our) |every (?:single )?)(?:saved |kept )?(?:notes?|memos?)(?: (?:about|on) me| you (?:have|hold|keep)(?: (?:about|on|for) me)?)?`);
const SOME = shape(`${REMOVE} (?:all )?(?:of )?(?:(?:the|my|your|our|that|a|any|every) )?(?:notes?|memos?) (?:about|regarding|that says?|that mentions?|saying|with|for) (?!me\\b)([\\s\\S]{1,400}?)`);

const last = m => ({ action: "remember", from: m[1] ? "answer" : m[2] ? "said" : m[3] ? "either" : "answer" });
/** One of these asks as a command for handleMemoryCommand in app.js, or null. */
export function parseNoteSay(flat) {
  let m;
  for (const each of POINTS) if ((m = each.exec(flat))) return last(m);
  for (const each of ABOUT_WORDS) if ((m = each.exec(flat))) return last(m);
  if (EVERY.test(flat)) return { action: "forget_notes", ...(/^(?:please )?yes\b/i.test(flat) && { sure: true }) };
  if ((m = SOME.exec(flat))) return { action: "forget", query: m[1].replace(/[.?!]+$/, "").trim(), note: true };
  if (/\?/.test(flat) || /\bremind me\b/i.test(flat)) return null;
  const keep = words => ({ action: "remember", note: words.replace(/^that (?=\w)/i, "").replace(/[\s.,]+$/, "").trim() });
  if ((m = NOTES_TO.exec(flat))) return keep(m[1]);
  if ((m = TO_NOTES.exec(flat))) return TO_WRITE.test(m[1]) || /^(?:this|these|those|a note|notes?)\b/i.test(m[1]) || OPEN_WORDS.test(m[1].split(" ")[0]) ? null : keep(m[1]);
  if ((m = DOWN.exec(flat)) && STATES.test(m[1]) && !OPEN_WORDS.test(m[1]) && !TO_WRITE.test(m[1])) return keep(m[1]);
  return null;
}

/** "Yes" right after she asked whether all the notes may go. */
export const saysYes = text => /^(?:(?:yes|yeah|yep|yup|sure|ok|okay|please|do it|go ahead|delete them(?: all)?|forget them(?: all)?|remove them(?: all)?|i'm sure|i am sure|confirm)\b[,.! ]*)+$/i.test(String(text ?? "").replace(/[‘’]/g, "'").trim());

// KEEP-YES-1: "Shall I keep that?" was answered with "yes", and she told them to say "remember that" (2026-12-31).
const YES = /^(?:(?:yes|yeah|yep|yup|ya|sure|ok|okay|please|absolutely|definitely|of course|go ahead|do it|do that|do|si|sì|sí|claro|certo|oui|bien sûr|ja|gerne|bitte|sim|athena)\b[,.! ]*)+$/iu, YES_MARK = /^(?:s[ií]|sì)[,.! ]*(?:por favor|per favore)?[.! ]*$/iu;
const KEEP_IT = /^(?:(?:yes|yeah|yep|sure|ok|okay|please|and|athena)\b[,.! ]*)*(?:(?:can|could|would) you )?(?:please )?(?:keep|remember|save|note|store) (?:it|that|this|them)(?: (?:for me|please|then|down|too))*[.!? ]*$/i;
const NOT_KEPT = /^(?:(?:no|nope|nah|não|nao|non|nein|athena)\b[,.! ]*)+(?:thanks|thank you|thats ok|that's ok|not (?:necessary|needed|now)|(?:you )?(?:dont|don't|do not) (?:have|need) to|(?:dont|don't|do not) (?:keep|remember|save)(?: (?:it|that))?|gracias|grazie|merci|danke|obrigad[oa])?[,.! ]*$|^(?:dont|don't|do not|please don't|please dont) (?:keep|remember|save) (?:it|that|this)[.! ]*$/iu;
/** What this says to her offer to keep a note: "yes", "no" or "". `asked`: her last words were the question itself. */
export function keepsOffer(text, asked = false) {
  const said = String(text ?? "").replace(/[’‘]/g, "'").trim(); if (!said || said.length > 60) return "";
  if (KEEP_IT.test(said) || asked && (YES.test(said) || YES_MARK.test(said))) return "yes";
  return asked && NOT_KEPT.test(said) || /^(?:please )?(?:don't|dont|do not) (?:keep|remember|save) (?:it|that|this)\b/i.test(said) ? "no" : "";
}
/** Whether a bare "yes" can only mean the note: she asked just that, or nothing that a yes would answer ("How's work going?"). */
export function yesMeansKeep(answer, ask) {
  const text = String(answer ?? "").replace(/[’‘]/g, "'").trim(); if (text.endsWith(String(ask).replace(/[’‘]/g, "'"))) return true;
  const asked = text.match(/[^.!?\n]+\?/g) ?? [];
  return asked.every(each => /^[\s"“]*(?:(?:so|and|but|oh|well|now|then),? )*(?:how|what|when|where|who|why|which)\b/i.test(each) && !/^\s*(?:how about|what about|why not|why don't)\b/i.test(each) && !/\bor\b/i.test(each));
}
