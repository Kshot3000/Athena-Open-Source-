/**
 * NOTE-TRUTH-1: what she keeps has to be clear and true a month later.
 *
 * Three things from one ordinary chat with the real 4B (2026-12-31):
 *  - "my sister Maria is coming", then "remember that she's allergic to cats" was
 *    kept as "She's allergic to cats". Nobody knows who, once the chat is gone.
 *  - "actually it's her husband Tom" got "I will remember that" from her model,
 *    and nothing was kept.
 *  - "I don't work nights anymore" left the note "I work nights as a nurse" as it was.
 *
 * Plain rules. Nothing here stores anything: the owner says "remember" or presses it.
 */
import { RegExp } from "./kept-pattern.mjs";
import { MEMORY_LIMITS, looksSecret, normaliseNote } from "./athena-memory.mjs";
import { stems } from "./list-words.mjs";
import { isFirstName } from "./proper.mjs";

const flat = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

// ── Who "she" is ─────────────────────────────────────────────
const SHE = "wife|sister|daughter|mom|mum|mother|grandma|grandmother|granny|aunt|niece|girlfriend|granddaughter|stepmom|stepmother|stepdaughter|girl|mother[- ]in[- ]law|sister[- ]in[- ]law|daughter[- ]in[- ]law";
const HE = "husband|brother|son|dad|father|grandpa|grandfather|uncle|nephew|boyfriend|grandson|stepdad|stepfather|stepson|boy|father[- ]in[- ]law|brother[- ]in[- ]law|son[- ]in[- ]law";
const ANY = "partner|fiancée?|child|baby|kid|cousin|friend|neighbou?r|boss|manager|coworker|co-worker|colleague|roommate|teacher|doctor|dentist|vet|therapist|nurse|landlord|landlady|dog|cat|puppy|kitten|horse|rabbit|bird";
const NAME = "[\\p{Lu}][\\p{L}'-]*[\\p{L}]";
const PERSON = new RegExp(`(?<![\\p{L}'])(?:my|our) (?:(?:older|younger|oldest|youngest|little|big|best|twin|new|old|ex)[ -]){0,2}(${SHE}|${HE}|${ANY})(?![\\p{L}'-])(?:,? (${NAME})(?![\\p{L}]))?`, "giu");
const kindOf = kin => new RegExp(`^(?:${SHE})$`, "i").test(kin) ? "she" : new RegExp(`^(?:${HE})$`, "i").test(kin) ? "he" : "any";
const NOT_A_NAME = /^(?:I|I'm|I've|Is|Was|Has|Will|And|But|Or|So|Who|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/;

/** The people and animals the owner spoke of, the newest last. A name said once goes with them after. */
function people(lines) {
  const found = [];
  for (const line of lines) for (const [whole, kin, name] of flat(line).matchAll(PERSON)) {
    // The flags make "Maria" and "maria" one, so the capital letter is looked at here.
    const named = name && /^\p{Lu}/u.test(name) && !NOT_A_NAME.test(name) ? name : "";
    const text = named ? whole.replace(/,(?= )/, "") : name ? whole.slice(0, whole.length - name.length).replace(/[ ,]+$/, "") : whole;
    const before = found.findIndex(each => each.kin === kin.toLowerCase());
    const old = before < 0 ? null : found.splice(before, 1)[0];
    found.push({ kin: kin.toLowerCase(), kind: kindOf(kin), text: old && !named ? old.text : text });
  }
  return found;
}

const VERB = { "'s": "is", "'ll": "will", "'d": "would" };
/**
 * "She's allergic to cats", with "my sister Maria is coming" said just before,
 * is "My sister Maria is allergic to cats". Only when one person fits.
 * @param {string[]} lines what the owner said in this chat, the newest last
 */
export function namedNote(note, lines = []) {
  const said = flat(note), m = /^(she|he|her|his)('s|'ll|'d)?(?= )/i.exec(said);
  if (!m) return note;
  const she = /^(?:she|her)$/i.test(m[1]), near = people(lines.slice(-6)).filter(each => each.kind === "any" || each.kind === (she ? "she" : "he"));
  // A sister fits "she" for certain, a friend may. Two sisters, or a friend and a neighbor, are a guess.
  const sure = near.filter(each => each.kind !== "any"), who = sure.length ? sure : near;
  if (who.length !== 1) return note;
  const name = who[0].text[0].toUpperCase() + who[0].text.slice(1), rest = said.slice(m[0].length);
  if (/^(?:her|his)$/i.test(m[1])) return `${name}'s${rest}`;
  // "She's been", "she's got": has.
  return `${name}${m[2] ? ` ${m[2].toLowerCase() === "'s" && /^ (?:been|got|had|never|always) /i.test(rest) && !/^ (?:never|always) \w+ing\b/i.test(rest) ? "has" : VERB[m[2].toLowerCase()]}` : ""}${rest}`;
}

// ── "His name is Biscuit" ────────────────────────────────────
/**
 * WHO-IS-HE-1: "my dog sat on my feet", and two lines on "his name is biscuit". She offered to keep "His name is
 * biscuit", and "what's my dog's name" in the next chat found nothing. What is told about "he" or "she" gets the
 * one person or animal of the owner's that the lines before spoke of. Two of them, somebody else's dog, a name
 * from a film or a loss in between: then it stays as it was said, and nothing is offered.
 */
const PETS = "dog|cat|puppy|kitten|horse|rabbit|bunny|bird|parrot|hamster|guinea pig|fish|goldfish|turtle|lizard|snake|ferret|chicken|goat|pony";
const ALL = `${SHE}|${HE}|${ANY}|${PETS}|twins?|man|woman|guy|lady|kids|people|actor|actress|singer|player|president`;
const KINS = new RegExp(`(?<![\\p{L}'])(?:${ALL})s?(?![\\p{L}-])`, "giu");
const MINE = new RegExp(`(?<![\\p{L}'])(?:my|our|(?:i|we)(?:'ve| have)?(?: just| finally| recently| also| now)*(?: got| have| adopted| bought| rescued)?(?: myself| ourselves| us)? an?) (?:(?:older|younger|oldest|youngest|little|big|best|twin|new|old|baby|rescue|three|four|five|six|seven|year|month)[ -]){0,3}(${SHE}|${HE}|${ANY}|${PETS})(?![\\p{L}'-]|s\\b)(?:,? (?:named |called )?(${NAME})(?![\\p{L}]))?`, "giu");
const GROWN = { puppy: "dog", kitten: "cat", bunny: "rabbit", kid: "child" };
const CAUTIOUS = /\b(?:died|dead|passed away|passed on|put (?:him|her|it) down|lost (?:him|her|it|my|our)|funeral|used to have|ex[- ](?:husband|wife|boyfriend|girlfriend)|my ex)\b/i;
const ALSO_A_WORD = /^(?:will|may|mark|art|bill|pat|rob|drew|hope|joy|grace|faith|june|april|august|rich|frank|dawn|summer|autumn|chase|hunter|jack|sue|gene|miles|olive|sandy|rose|christian|angel|early|young|guy|max|dean|ray|josh|skip|lance|cole|nick|penny|holly|robin|ivy|daisy|violet|amber|pearl|ruby)$/i;

/** The one of the owner's people or animals that "he" or "she" can only be, as [{ kin, kind, text }], or null. */
function meant(word, lines) {
  const fits = /^(?:he|his|him)$/i.test(word) ? ["he", "any"] : /^(?:she|her)$/i.test(word) ? ["she", "any"] : ["any"], own = [];
  let between = 0;
  for (const line of lines.slice(-6).reverse()) {
    const said = flat(line), mine = [...said.matchAll(MINE)], all = said.match(KINS) ?? [];
    if (CAUTIOUS.test(said) || said.length > 300) return null;
    const names = mine.map(each => each[2]).filter(name => name && /^\p{Lu}/u.test(name)).map(name => name.toLowerCase());
    const others = (said.match(/[\p{L}]+/gu) ?? []).filter((each, at) => (at ? /^\p{Lu}\p{Ll}/u.test(each) && !NOT_A_NAME.test(each) : false) || isFirstName(each) && !ALSO_A_WORD.test(each)).filter(each => !names.includes(each.toLowerCase()));
    if (mine.length) {
      const extra = all.length - mine.length, kins = mine.map(each => each[1].toLowerCase());
      if (extra && !all.every(each => kins.includes(each.toLowerCase())) || others.length || new Set(kins).size > 1) return null;
      own.push(mine.at(-1)); break;
    }
    if (all.length || others.length) return null;
    // A line about something else ends it; "it was so sweet" and "she's four" don't.
    if (!/\b(?:he|she|it|his|her|him|its)\b/i.test(said) && said.split(" ").length > 5 || ++between > 4) return null;
  }
  if (!own.length) return null;
  const [, kinSaid, nameSaid] = own[0], kin = kinSaid.toLowerCase(), pet = new RegExp(`^(?:${PETS}|baby)$`, "i").test(kin), kind = pet ? "any" : kindOf(kin);
  if (!fits.includes(kind) || /^its?$/i.test(word) && !pet) return null;
  const elder = /\b(?:older|younger|oldest|youngest|little|big|best|twin)[ -]$/i.exec(own[0][0].slice(0, own[0][0].toLowerCase().lastIndexOf(kin)))?.[0].toLowerCase() ?? "";
  return { text: `${/^(?:our|we)\b/i.test(own[0][0]) ? "Our" : "My"} ${elder}${GROWN[kin] ?? kin}`, name: nameSaid && /^\p{Lu}/u.test(nameSaid) && !NOT_A_NAME.test(nameSaid) ? nameSaid : "" };
}

const START = "^(?:(?:and|oh|so|yeah|yes|yep|well|btw|by the way|also|but|actually|um|uh)[, ]+)*", END = "(?:[, ]+(?:by the way|btw|haha|lol|actually|though))?[.! ]*$";
const CALLED = new RegExp(`${START}(?:(his|her|its) name(?:'s| is)|(he|she|it)(?:'s| is) (?:called|named)|(?:i|we) (?:named|called) (him|her|it)) ([\\p{L}][\\p{L}'-]{1,20}(?: [\\p{L}][\\p{L}'-]{1,20})?)${END}`, "iu");
const IS = new RegExp(`${START}((?:he|she|his|her)(?:'s)?) (.{1,160}?)${END}`, "iu");
const ONE_NAME = new RegExp(`^(?:(?:it's|its|he's|she's|his name is|her name is) )?([\\p{L}][\\p{L}'-]{1,20})${END}`, "iu");
const ASKS_NAME = /\b(?:what(?:'s| is| was) (his|her|its|their|(?:your|the) (?:new |little )?[a-z]+'s) name|what (?:do|did|will) you (?:call|name) (him|her|it|them|your [a-z]+|the [a-z]+)|does (he|she|it) have a name)\b[^?.!]*\?[^\p{L}]*$/iu;
const NO_CALL = /^(?:a|an|the|my|our|his|her|so|not|no|nope|nah|yes|yeah|yep|ok|okay|sure|idk|nothing|none|maybe|really|very|too|funny|weird|cute|silly|long|short|hard|nice|pretty|perfect|beautiful|terrible|ridiculous|different|great|awesome|unusual|common|important|unknown|taken|fine|good|bad|on|in|at|spelled|pronounced|also|like|something|what|why|who|thanks|stop|secret|guess|yet|names?|still|just|after|from|it|that|this|hm+|um+|uh+|lol|haha|chat|reminders?|good ?night|goodbye|bye|hello|hey|hi|shorter|longer|weather|time|news|music|timer|again|continue|help|games?|jokes?|cancel|done|next|home|settings|notes|calendar|lists?|cool|wow|aww+|true|right|vegetarian|vegan)$/i;
const cap = text => text.split(" ").map(word => /^\p{Ll}/u.test(word) ? word[0].toUpperCase() + word.slice(1) : word).join(" ");
const JUST_A = /^(?:is |'s )?(?:an? |the |my |our |so |such )(?!(?:vegetarian|vegan|diabetic|nurse|teacher|doctor|chef|cook|plumber|electrician|carpenter|mechanic|firefighter|paramedic|lawyer|engineer|farmer|pilot|dentist|vet|pharmacist|accountant|programmer|truck driver|bus driver|hairdresser|freshman|sophomore|junior|senior)\b)/i;
/**
 * What the owner told about "him", with who he is: "My dog's name is Biscuit". "" where nobody or more than one fits.
 * @param {string[]} lines what the owner said before, the newest last @param {string} [answer] what she said just before
 */
export function saysWho(text, lines = [], answer = "") {
  const said = String(text ?? "").length > 400 ? "" : flat(text); if (!said || said.length > 200 || said.endsWith("?") || !lines.length) return "";
  const asked = ASKS_NAME.exec(flat(String(answer ?? "").slice(-160))), one = asked && ONE_NAME.exec(said), called = CALLED.exec(said);
  if (called || one) {
    const name = called ? called[4] : one[1], word = called ? called[1] ?? called[2] ?? called[3] : /^(?:his|her|its|him|it|he|she)$/i.exec(asked[1] ?? asked[2] ?? asked[3])?.[0] ?? "";
    if (name.split(" ").some(each => NO_CALL.test(each))) return "";
    const who = word ? meant(word, lines) : ["it", "he", "she"].map(each => meant(each, lines)).find(Boolean);
    return who && !who.name ? `${who.text}'s name is ${cap(name)}` : "";
  }
  const is = IS.exec(said); if (!is || CAUTIOUS.test(said) || /^(?:he|she)/i.test(is[1]) && JUST_A.test(`${/'s$/.test(is[1]) ? "is " : ""}${is[2]}`)) return "";
  const who = meant(is[1].replace(/'s$/i, ""), lines); if (!who) return "";
  const full = namedNote(`${is[1]} ${is[2]}`, [`${who.text}${who.name ? ` ${who.name}` : ""}`]);
  return /^(?:he|she|his|her)\b/i.test(full) ? "" : full;
}

// ── "I will remember that" ───────────────────────────────────
const PROMISE = /(?:\b(?:okay|ok|sure|got it|yes|noted|understood)[,.!]? )?\bI(?:'ll| will|'ve| have)(?: now| also| always| just| gladly)? (?:remember(?:ed)?|kept?|keep|noted|saved?|stored?)(?: that (?!(?:time|day|days|night|moment|one|evening|feeling|for|down|in|next|too|as|and|when|if)\b)[a-zà-ÿ'-]+ [^.!?\n]{2,160}| (?:that|this|it)(?: (?:for you|down|in mind|for next time|for later))?(?:\s*:\s*[“"]([^”"\n]{3,200})[”"][^.!?\n]{0,80}|(?=[.!,]|$)))[.!,]*\s*/i;
/** Her model's "I will remember that": what she would keep, if she said it, and the answer without it. */
export function promisedNote(answer) {
  const text = String(answer ?? "").replace(/[’]/g, "'"), m = PROMISE.exec(text);
  if (!m || /\?\s*$/.test(m[0])) return null;
  // "If you tell me, I'll remember it" and "I have kept it in mind that ..." promise nothing yet.
  if (/\b(?:if|when|once|so)\b[^.!?\n]*$/i.test(text.slice(0, m.index))) return null;
  // Nor does "write \"remember that\" and tell me the date, and I will keep it": the app's own line came twice, in the middle of it.
  if (/\b(?:tell me|say|write|type|let me know|share)\b[^.!?\n]*$/i.test(text.slice(0, m.index))) return null;
  // "March 14th sounds lovely, and I'll remember it.": what stands before it is a sentence of its own.
  const head = String(answer).slice(0, m.index).replace(/(\p{L})[,;]?\s+(?:and|so|but)\s*$/iu, "$1. ");
  return { note: m[1]?.trim() ?? "", rest: (head + String(answer).slice(m.index + m[0].length)).replace(/ {2,}/g, " ").trim().replace(/(?:^|(?<=[.!?] ))[^.!?]*\b(?:anything else|(?:can|may|could|shall|should) i (?:help|do)|like me to|want me to)\b[^.!?]*\?\s*/gi, "").replace(/(?:^|(?<=[.!?] ))[^.!?]*\b(?:remember (?:that|this|it)|saved?|(?:my|your) notes?|write it down|keep (?:that|this|it))\b[^.!?]*[.!]+\s*/gi, "").trim() };
}

// ── What is no longer so ─────────────────────────────────────
const OVER = /\b(?:any ?more|any longer|no longer|not a .{2,40} now)\b|\b(?:i|we|he|she|they) (?:quit|stopped|gave up|used to)\b|\bquit (?:my|his|her|their)\b/i;
const EMPTY = new Set(stems("i am my our we you your he she his her they a an the is are was has have had do does did not no any more anymore longer now and but to of in on at as for with that it this before quit stop stopped used"));
const words = text => [...new Set(stems(flat(text).replace(/n't\b/g, " not")))].filter(word => word.length > 1 && !EMPTY.has(word));
/**
 * The note that "I don't work nights anymore" speaks of, and the words that
 * should stand in its place: the owner's own, with the old ones behind them.
 */
export function outdatedNote(said, notes = []) {
  const line = (flat(said).match(/[^.!?]+[.!?]*/g) ?? []).map(each => each.trim()).find(each => OVER.test(each) && !/\?$/.test(each));
  if (!line || looksSecret(line) || /\b(?:if|maybe|might|wish|remind|should)\b/i.test(line)) return null;
  const own = new Set(words(line));
  const near = notes.map(note => { const held = words(note.text), same = held.filter(word => own.has(word)).length; return { note, same, part: held.length ? same / held.length : 0 }; })
    .filter(each => each.same >= 2 || each.same === 1 && each.part >= 0.5).sort((a, b) => b.same - a.same || b.part - a.part);
  if (!near.length || near[1] && near[1].same === near[0].same && near[1].part === near[0].part) return null;
  const old = near[0].note, now = normaliseNote(line.replace(/^(?:actually|well|oh|so|and|but|btw|by the way|hey)[, ]+/i, ""));
  const both = `${now} Before that: ${old.text.replace(/ Before that: .*$/i, "")}`, note = both.length <= MEMORY_LIMITS.maxNoteChars ? both : now;
  return note.length <= MEMORY_LIMITS.maxNoteChars && note !== old.text ? { kind: "changed", note, old: old.id } : null;
}

/**
 * What was told in chats without the lines that a newer one has ended: "I work night shifts at the hospital" still
 * stood in "what do you know about me", right after "I don't work at the hospital anymore" (2027-01-01).
 * @param {{text: string, ts: string|number}[]} facts
 */
export function stillSo(facts) {
  const time = fact => new Date(fact.ts).getTime(), ended = facts.filter(fact => String(fact.text).length < 200 && OVER.test(flat(fact.text)) && !/\?/.test(fact.text) && !/\b(?:if|maybe|might|wish|should|almost)\b/i.test(fact.text)).map(fact => ({ at: time(fact), own: new Set(words(flat(fact.text))) })).filter(each => each.own.size);
  if (!ended.length) return facts;
  return facts.filter(fact => { if (String(fact.text).length > 120) return true; const at = time(fact), held = words(fact.text); return !ended.some(each => each.at > at && held.length && held.filter(word => each.own.has(word)).length >= Math.min(2, held.length) && !OVER.test(flat(fact.text))); });
}
