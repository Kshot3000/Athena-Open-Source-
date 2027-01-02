/**
 * TOLD-LIFE-1: "we adopted a cat, her name is Olive" in one chat, "what's my cat's name" in the next, and she said
 * that nothing was saved about a cat (2026-12-31, the real app). These questions have one right answer and it was
 * told, so the app reads it from the notes and from what was said, with the day. It never guesses: with nothing
 * told the question goes on to her model. What holds a day of its own ("on monday") is read back in the owner's
 * words with the day it was said, because "on monday" means another Monday a week later.
 */
import { kept, keptAll, RegExp } from "./kept-pattern.mjs";
import { capital, flat, stems } from "./list-words.mjs";
import { isFirstName } from "./proper.mjs";
import { wellSpelled } from "./typing.mjs";

const plain = text => flat(text).replace(/[‘’]/g, "'");
// Always read with the i flag: there \p{Lu} means any letter in Chromium, but only a capital in WebKit (Linux).
const NAME = String.raw`\p{L}[\p{L}'-]{1,20}(?: \p{L}[\p{L}'-]{1,20})?`;
const SAME = { kitten: "cat", kitty: "cat", puppy: "dog", bunny: "rabbit", mum: "mom", mother: "mom", mommy: "mom", father: "dad", daddy: "dad", grandmother: "grandma", grandfather: "grandpa", neighbour: "neighbor", "co-worker": "coworker", colleague: "coworker", manager: "boss", supervisor: "boss", landlady: "landlord" };
const PETS = "cat|kitten|kitty|dog|puppy|rabbit|bunny|hamster|parrot|bird|horse|fish|turtle|guinea pig";
const FOODS = "(?:mushrooms?|onions?|olives?|cilantro|garlic|tomato(?:es)?|peppers?|spinach|broccoli|cauliflower|brussels sprouts|cabbage|eggplant|zucchini|beets|peas|beans|lentils|tofu|eggs?|cheese|mayo|mustard|ketchup|pickles|fish|seafood|shrimp|shellfish|salmon|tuna|anchovies|liver|lamb|pork|beef|chicken|spicy|sweets|chocolate|coconut|raisins|bananas?|avocados?|celery|kale|oatmeal|yogurt|coffee|tea|milk|beer|wine|pizza|pasta|sushi|tacos|rice|potatoes|ice cream|licorice|mint|ginger|curry|food|nuts|peanuts|gluten|dairy|meat|soup|salad|bread|cake)";
const KIN = `${PETS}|best friend|mother-in-law|father-in-law|brother-in-law|sister-in-law|boss|manager|supervisor|neighbou?r|doctor|dentist|vet|teacher|coach|landlord|landlady|babysitter|cousin|uncle|aunt|niece|nephew|co-?worker|colleague|therapist|roommate|stepson|stepdaughter|grandson|granddaughter|grandmother|grandfather|grandma|grandpa|brother|sister|son|daughter|baby|mom|mum|mother|dad|father|wife|husband|girlfriend|boyfriend|friend`;
const ELDER = "(?:(?:older|younger|oldest|youngest|little|big|new|old) )?";
const same = kin => SAME[kin.toLowerCase()] ?? kin.toLowerCase();
// What is asked, maybe, or not so, is nothing that was told.
const NOT_TOLD = /\?\s*$|\b(?:if|maybe|perhaps|might|suppose|imagine|pretend|wish|should|could|would|used to|no longer|any ?more|not)\b|n't\b/i;
const SELF = { i: "you", "i'm": "you're", "i've": "you've", my: "your", me: "you", mine: "yours", myself: "yourself", we: "you", "we're": "you're", "we've": "you've", our: "your", us: "you" };
const toYou = text => text.replace(/\b(do|does|did|ca|wo|is|are|was|have|has)nt\b/gi, "$1n't").replace(/\bi am\b/gi, "you are").replace(/(?<![\p{L}'])(?:i'm|i've|i|my|me|mine|myself|we're|we've|we|our|us)(?![\p{L}'])/giu, word => SELF[word.toLowerCase()]).replace(/\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/g, capital);
const PILL = /\b(?:pills?|tablets?|medicine|medication|meds|blood thinners?|insulin|metformin|warfarin|statins?|levothyroxine|lisinopril|antidepressants?|inhaler)\b/i;
const DAY = /\b(?:mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|today|tonight|tomorrow|next (?:week|month|year)|in (?:\d+|a|two|three|four|five|six) (?:days?|weeks?|months?)|\d{1,2}[/.]\d{1,2}|\d{1,2}(?:st|nd|rd|th)|at \d{1,2}(?::\d\d)?)\b/i;

// An order with a day in it ("remind me of my surgery on monday") tells nothing.
const ASKED = /^(?:please |can you |could you )?(?:remind|set|add|put|tell|show|open|write|make|play|find|when|what|where|who|how|is|are|do|does)\b/i;
const KNOW = String.raw`(?:(?:do you (?:know|remember)|can you (?:tell me|remember)|tell me|remind me|i forgot|i forget) )?`;
const OF = `(?:my|our) ${ELDER}(${KIN})`;
const ASKS = [
  { kind: "name", re: new RegExp(`^${KNOW}(?:what(?:'s|s| is| was) )?${OF}(?:'s|s)? name(?: is| was)?$`, "i") },
  { kind: "name", re: new RegExp(`^${KNOW}(?:what(?:'s|s| is| was) )?the name of ${OF}$`, "i") },
  { kind: "name", re: new RegExp(`^${KNOW}(?:(?:what|how)(?: is|'s| do i call| did i (?:name|call))) ${OF}(?: (?:called|named))?$`, "i") },
  { kind: "name", re: new RegExp(`^${KNOW}who(?:'s|s| is| was) ${OF}$`, "i") },
  { kind: "home", re: /^(?:do you (?:know|remember) )?where (?:do|did) (?:i|we) live$/i },
  { kind: "lives", re: new RegExp(String.raw`^${KNOW}where (?:does |is |do )?(?:${OF}(?: [\p{L}'-]+)?|([\p{L}'-]{2,20})) (?:live|living|lives)(?: now| these days)?$`, "iu") },
  { kind: "work", re: /^(?:do you (?:know|remember) )?(?:where (?:do|did) i work|what(?:'s|s| is) my (?:job|work|profession)|what (?:do i do|is it i do)(?: for (?:work|a living|a job))|what (?:kind of )?(?:job|work) do i (?:have|do))(?: now)?$/i },
  { kind: "teach", re: /^(?:do you (?:know|remember) )?what (?:grade |subject |class )?do i teach$/i },
  { kind: "plays", re: new RegExp(String.raw`^${KNOW}(?:what (?:instrument |sport )?does (?:${OF}(?: [\p{L}'-]+)?|([\p{L}'-]{2,20})) play|does (?:${OF}(?: [\p{L}'-]+)?|([\p{L}'-]{2,20})) play (?:an instrument|a sport|any (?:sports?|instruments?)))$`, "iu") },
  { kind: "likes", re: /^(?:do i|do you (?:know|remember) if i) (?:like|love|hate|eat) ([a-z][a-z' -]{2,30})$/i },
  { kind: "foods", re: /^(?:do you (?:know|remember) )?what (?:foods? |kinds? of food )?(?:(do i (?:hate|dislike|not like))|(don't i like)|(do i (?:like|love)))(?: to eat| eating)?$/i },
  { kind: "with", re: /^(?:do you (?:know|remember) )?who (?:lives with (?:me|us)|do i live with)$/i },
  { kind: "pills", re: /^(?:do you (?:know|remember) )?(?:what|which) (?:pills?|medicines?|medications?|meds|tablets?) (?:do i take|am i (?:on|taking)|do i have to take)$/i },
  { kind: "car", re: /^(?:do you (?:know|remember) )?(?:what (?:kind of |sort of )?(?:car|truck) do (?:i|we) (?:drive|have|own)|what(?:'s| is) my car)$/i },
  { kind: "who", re: new RegExp(String.raw`^${KNOW}who(?:'s|s| is) ([\p{L}'-]{2,20})(?: to me)?$`, "iu") },
  { kind: "mine", re: /^(?:do you (?:know|remember) )?(?:what am i allergic to|(?:do i have|what are) (?:any |my )?allergies|what allergies do i have)$/i },
  { kind: "allergy", re: new RegExp(String.raw`^${KNOW}what (?:else )?(?:is|are|was) (?:${OF}(?: [\p{L}'-]+)?|([\p{L}'-]{2,20})) allergic to$`, "iu") },
  { kind: "allergy", re: new RegExp(String.raw`^${KNOW}(?:does|do) (?:${OF}(?: [\p{L}'-]+)?|([\p{L}'-]{2,20})) have (?:any |an )?allerg(?:y|ies)$`, "iu") },
  { kind: "about", re: new RegExp(String.raw`^[Ww]hat (?:else )?(?:did [iI] tell you|have [iI] told you|do you (?:know|remember)) about (?:${OF}(?: [\p{L}'-]+)?|(\p{Lu}[\p{L}'-]{1,20}))$`, "u") },
  { kind: "thing", re: /^what (?:else )?(?:did i tell you|have i told you|do you (?:know|remember)) about (?:my|our) ([a-z]{3,15}(?: [a-z]{3,15})?)$/i },
  { kind: "when", re: /^(?:do you (?:know|remember) )?when(?:'s|s| is| was| are| does| do| did) (?!.*\b(?:birthday|bday|anniversary|next|last|bill|rent|payday)\b)((?:my|our) .{3,50}|\p{Lu}[\p{L}'-]+ .{3,50})$/u },
  // "When did I change the furnace filter", "who's picking mom up on thursday", "when does she take the cholesterol one": read back as it was told.
  { kind: "did", re: new RegExp(`^${KNOW}when (?:did (?:i|we)(?: last)?|was the last time (?:i|we)) ([a-z]+ .{3,50}?)(?: last)?$`, "i") },
  { kind: "doer", re: /^who(?:'s|s| is| will be) ([a-z]+ing .{2,60})$/i },
  { kind: "takes", re: /^(?:when|what time) (?:do|does|should) (?:i|he|she|they|my [a-z]+|mom|dad|grandma|grandpa) (?:take|get|have) ((?:the|his|her|my|their) .{3,40})$/i },
  { kind: "piece", re: /^(?:what|when)(?:'s|s| is| was| are| were) (?:the|our|my) (?!(?:weather|time|date|day|news|plan|plans|score|temperature|name|next|last|point|matter|problem|best|capital)\b)([a-z]+(?: [a-z]+)?)$/i },
  // Typed small: counts only where somebody told about a "mateo".
  { kind: "about", small: true, re: new RegExp(String.raw`^${KNOW}(?:what (?:else )?(?:did i tell you|have i told you|do you (?:know|remember)) about|do you (?:know|remember)) (?:${OF}(?: [\p{L}'-]+)?|([\p{L}'-]{3,20}))$`, "iu") },
  { kind: "when", small: true, re: /^(?:do you (?:know|remember) )?(?:when(?:'s|s| is| was| does)|what day is) ((\p{Ll}[\p{Ll}-]{2,15}?)'?s? .{3,50})$/u },
];
const DONE = { buy: "bought", bring: "brought", pay: "paid", get: "got", put: "put", give: "gave", take: "took", see: "saw", go: "went", have: "had", send: "sent", sell: "sold", do: "did", make: "made", eat: "ate", drive: "drove", write: "wrote", cut: "cut", feed: "fed", find: "found", lose: "lost", leave: "left", meet: "met", start: "started", call: "called" };
/** What the question asks for, or null. */
export function lifeAsked(ask) {
  for (const { kind, re, small } of ASKS) { const m = re.exec(ask); if (m) return { kind, of: m.slice(1).filter(Boolean), small }; }
  return null;
}

const parts = text => wellSpelled(String(text ?? "")).replace(/\b(Dr|Mrs?|Ms|St)\.(?= )/g, "$1\u2024").match(/[^.!?\n]+[.!?]*/g)?.map(each => plain(each).replaceAll("\u2024", ".").trim()).filter(Boolean) ?? [];
const bare = text => text.replace(/^(?:(?:also|and|oh|btw|fyi|by the way|just so you know|so|well|actually|remember(?: that)?|hey|athena)[,:]? )+/i, "").replace(/[.! ]+$/, "");
/** A name typed small ("my wife's name is sarah") is one too. `sure` where the sentence says that it is a name ("our cat is called biscuit"). */
const NO_NAME = /^(?:a|an|the|my|our|so|very|not|and|but|is|was|in|on|at|from|after|for|really|like|who|what|same|just|here|there)$/i;
// Words of every day that are names as well: taken for one only right behind "my brother", with a verb after it.
const ALSO_NAMES = /^(?:mark|will|rose|grace|faith|hope|joy|frank|jack|bill|rob|pat|may|june|april|dawn|art|grant|chase|hunter|mason|carter|max|olive|sue|jo|dean|drew|ray|gene|josh|skip|lance|miles|cole|rich|nick|summer|autumn|ruby|pearl|amber|ivy|daisy|violet|heather|holly|robin|penny|carol|christian|angel|sandy|brook|wade|cliff|glen|chuck)$/i;
const placeSaid = text => { const said = String(text ?? "").trim(); return /^\p{Lu}/u.test(said) ? properly(said) ? said : "" : /^(?:an?|the|my|our|his|her|their|your|this|that|these|one|fear|peace|sin|same|another|town|there|here)\b/i.test(said) || said.split(" ").length > 3 || !/^[\p{L}' .-]+$/u.test(said) ? "" : said.split(" ").map(capital).join(" "); };
function nameSaid(text, sure = false) {
  const [first, next = ""] = String(text ?? "").replace(/'s$/, "").split(" "), upper = word => /^\p{Lu}/u.test(word); if (!first || NO_NAME.test(first)) return "";
  if (upper(first)) return properly(first) ? `${first}${upper(next) && !NO_NAME.test(next) ? ` ${next}` : ""}` : "";
  return isFirstName(first) || sure && first.length > 2 ? capital(first) : "";
}
const properly = name => /^\p{Lu}/u.test(name ?? "") && !/^(?:I|I'm|And|But|Is|Was|Has)$/.test(name);

/** Who is named in this sentence, as [{ kin, name }]. */
function named(said) {
  const found = [], add = (kin, text, sure) => { const name = nameSaid(text, sure); if (name) found.push({ kin: same(kin), name }); };
  for (const m of said.matchAll(keptAll(String.raw`\b(?:my|our) ${ELDER}(${KIN})(?:'s name is| is (?:called|named)|,? (?:called|named)) (${NAME})`, "giu"))) add(m[1], m[2], true);
  const pet = kept(String.raw`\ban? (?:new |little |baby |rescue )?(${PETS})(?:,? (?:and )?(?:(?:her|his|its|the) name is|(?:she|he|it)(?:'s| is) (?:called|named)|named|called)) (${NAME})`, "iu").exec(said); if (pet) add(pet[1], pet[2], true);
  for (const m of said.matchAll(keptAll(String.raw`\b(?:my|our) ${ELDER}(${KIN}),? (${NAME})(?!'s \p{Ll}+ is called)`, "giu"))) { const [first, next = ""] = m[2].split(" "); add(m[1], first, ALSO_NAMES.test(first) && /^(?:is|was|lives?|has|had|works?|likes?|loves?|moved|got|turns|and)$/i.test(next)); }
  for (const m of said.matchAll(keptAll(String.raw`(?<![\p{L}'])([\p{L}'-]{2,20}) is (?:my|our) ${ELDER}(${KIN})\b`, "gu"))) add(m[2], m[1]);
  for (const m of said.matchAll(keptAll(String.raw`\b(?:my|our) ${ELDER}(${KIN}) is (${NAME})$`, "giu"))) add(m[1], m[2]);
  return found;
}
/** The first names of the people and animals somebody told about, in small letters. */
export const namesIn = text => /\b(?:my|our|an?)\b/i.test(text) ? parts(text).filter(part => !NOT_TOLD.test(part)).flatMap(part => named(bare(part))).map(each => each.name.split(" ")[0].toLowerCase()).filter(name => name.length > 2) : [];
const PLACE = String.raw`(?:lives? in|moved to|is living in|is moving to) (\p{L}[\p{L}' .-]{1,40}?)(?:,? (?:last|in|a|this|now|recently|with|and|for|since|near) .*| now)?$`;

/** @returns {{ answer, from } | null} @param facts the newest first, { text, ts } @param saidOn told.mjs' words for a day */
export function lifeReply(ask, facts, now, saidOn) {
  const asked = lifeAsked(ask); if (!asked) return null;
  const told = []; for (const fact of facts) for (const part of parts(fact.text)) if (!NOT_TOLD.test(part)) told.push({ said: bare(part), from: fact.text, ts: fact.ts });
  const day = hit => `You told me that ${saidOn(hit.ts, now)}.`, as = (words, hit) => ({ answer: `${capital(words)}. ${day(hit)}`, from: hit.from });
  // "I don't like olives" holds a "not", and is told all the same.
  const disliked = () => facts.flatMap(fact => parts(fact.text).filter(part => !/\?$|\b(?:if|maybe|used to)\b/i.test(part)).map(part => ({ said: bare(part), from: fact.text, ts: fact.ts }))).filter(({ said }) => /^i (?:really |just |absolutely )?(?:hate|dislike|can't stand|cannot stand|don't (?:really )?(?:like|eat)|can't eat|do not like|am allergic to)\b|^i'm allergic to\b/i.test(said));
  // "my son mateo" is read back as "My son Mateo".
  const known = new Set(told.flatMap(fact => named(fact.said)).flatMap(each => each.name.toLowerCase().split(" "))), quote = text => capital(text.replace(/\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/g, capital).replace(/(?<![\p{L}'])\p{Ll}[\p{L}]+/gu, word => known.has(word) && !ALSO_NAMES.test(word) ? capital(word) : word));
  const { kind, of, small } = asked, read = hit => ({ answer: `You told me ${saidOn(hit.ts, now)}: “${quote(hit.said)}.”`, from: hit.from });
  const once = list => list.filter((hit, at, all) => all.findIndex(other => other.said.toLowerCase() === hit.said.toLowerCase()) === at);
  const list = hits => hits.length === 1 ? read(hits[0]) : hits.length ? { answer: `You told me this:\n${hits.slice(0, 6).map(hit => `- “${quote(hit.said)}” (${saidOn(hit.ts, now)})`).join("\n")}`, from: hits[0].from } : null;
  if (small) {
    // "When is mateos concert": only for somebody she was told about.
    const who = (kind === "when" ? of[1] : of[0]).toLowerCase(), names = new Set(told.flatMap(fact => named(fact.said)).map(each => each.name.toLowerCase().split(" ")[0]));
    if (!new RegExp(`^(?:${KIN})$`, "i").test(who) && !names.has(who) && !names.has(who.replace(/s$/, ""))) return null;
  }
  if (kind === "teach") { const hit = told.find(({ said }) => /^i teach .{3,50}$/i.test(said)); return hit ? read(hit) : null; }
  if (kind === "plays") {
    const who = of[0].toLowerCase(), kin = new RegExp(`^(?:${KIN})$`, "i").test(who) ? same(who) : "", people = told.flatMap(fact => named(fact.said)), own = kin ? people.filter(each => each.kin === kin).map(each => each.name.toLowerCase().split(" ")[0]) : [who];
    const kins = kin ? [kin] : people.filter(each => each.name.toLowerCase().split(" ")[0] === who).map(each => each.kin);
    const hits = once(told.filter(({ said }) => { const m = /^(.{2,40}?) (?:also |now |just )?(?:plays?|is learning(?: to play)?|started) (?:the )?[a-z]+/i.exec(said); if (!m || said.length > 120) return false; const words = m[1].toLowerCase().split(/[^\p{L}'-]+/u); return words.some(word => own.includes(word) || kin && same(word) === kin) || kins.length === 1 && words.length === 2 && same(words[1]) === kins[0]; }));
    return list(hits);
  }
  if (kind === "likes") {
    const want = stems(of[0]); if (!want.length) return null;
    const hit = told.find(({ said }) => said.length < 120 && /^(?:i|i'm|my favou?rite)\b.{0,30}\b(?:hate|love|like|adore|dislike|can't stand|don't like|can't eat|don't eat|allergic|favou?rite)\b/i.test(said) && want.every(word => stems(said).includes(word))) ?? disliked().find(({ said }) => want.every(word => stems(said).includes(word)));
    return hit ? read(hit) : null;
  }
  if (kind === "foods") {
    const no = !/^do i (?:like|love)/i.test(of[0]), food = new RegExp(String.raw`\b${FOODS}\b`, "i");
    return list(once((no ? disliked() : told.filter(({ said }) => /^i (?:really |just |absolutely )?(?:love|like|adore|enjoy)\b/i.test(said))).filter(({ said }) => said.length < 120 && food.test(said))));
  }
  if (kind === "with") return list(once(told.filter(({ said }) => said.length < 120 && (/^(?:my|our) .{3,40}\b(?:lives?|moved in|is living|is staying) (?:here )?with (?:me|us)\b/i.test(said) || /^i live (?:with|alone)\b/i.test(said) || /^my .{3,40} moved in\b/i.test(said)))));
  if (kind === "thing") {
    const want = stems(of[0]); if (!want.length) return null;
    return list(once(told.filter(({ said }) => said.length <= 200 && !ASKED.test(said) && /\b(?:my|our|i|i'm|we)\b/i.test(said) && want.every(word => stems(said).includes(word)))));
  }
  if (kind === "name") {
    const kin = same(of[0]), hits = [];
    for (const fact of told) for (const each of named(fact.said)) if (each.kin === kin && !hits.some(hit => hit.name === each.name)) hits.push({ ...fact, name: each.name });
    if (!hits.length) return null;
    const word = of[0].toLowerCase();
    return hits.length === 1 ? as(`your ${word}'s name is ${hits[0].name}`, hits[0]) : { answer: `You told me about ${hits.slice(0, 4).map(hit => hit.name).join(hits.length === 2 ? " and " : ", ")}. The last one, ${hits[0].name}, was ${saidOn(hits[0].ts, now)}.`, from: hits[0].from };
  }
  if (kind === "who") {
    const name = of[0].toLowerCase(), hit = told.find(fact => named(fact.said).some(each => each.name.toLowerCase().split(" ").includes(name)));
    if (!hit) return null; const each = named(hit.said).find(one => one.name.toLowerCase().split(" ").includes(name));
    return as(`${each.name} is your ${each.kin}`, hit);
  }
  if (kind === "home") {
    const hit = told.map(fact => ({ ...fact, m: new RegExp(String.raw`^(?:i|we)(?:'ve| have)? (?:just |recently )?(?:live in|moved to) (.{2,50}?)(?:,? (?:last|now|recently|since|with|and) .*)?$`, "iu").exec(fact.said) })).find(fact => fact.m);
    return hit ? as(`you live in ${placeSaid(hit.m[1]) || hit.m[1]}`, hit) : null;
  }
  if (kind === "lives") {
    const who = of[0].toLowerCase(), kin = new RegExp(`^(?:${KIN})$`, "i").test(who) ? same(who) : "";
    // "Where does Carla live" finds "my best friend moved to Denver" when Carla is the best friend.
    const person = kin ? null : told.flatMap(fact => named(fact.said)).find(each => each.name.toLowerCase().split(" ")[0] === who);
    let found = null;
    for (const fact of told) {
      const m = new RegExp(String.raw`^(?:(?:my|our) ${ELDER}(${KIN})(?:,? (?!(?:just|recently|has|still|now|lives?|moved|is) )(\p{L}[\p{L}'-]+),?)?|(\p{L}[\p{L}'-]+)) (?:just |recently |has |still |now )*${PLACE}`, "iu").exec(fact.said);
      const place = m && placeSaid(m[4]); if (!place) continue;
      const name = (m[2] ?? m[3] ?? "").toLowerCase(), theirs = m[1] ? same(m[1]) : "";
      if (kin ? theirs === kin : name === who || person && !name && theirs === person.kin) {
        // Two sisters: she doesn't pick one.
        if (found && found.name !== name) return null;
        found ??= { name, answer: as(`${kin ? `your ${who}${m[2] ? ` ${capital(m[2])}` : ""}` : capital(who)} lives in ${place}`, fact) };
      }
    }
    return found?.answer ?? null;
  }
  if (kind === "work") {
    // The newest word counts. "I don't work at the hospital anymore" ends the old job, "I start at a bakery on Monday" begins one.
    // "I got a new job im a principal now".
    const turned = told.map(fact => ({ ...fact, said: /^(?:.*\b(?:job|now|and|so|work),? )?(i'm an? [\p{L} -]{3,40}?) now$/iu.exec(fact.said)?.[1] ?? "" })).find(({ said }) => /\b(?:nurse|teacher|doctor|driver|cook|chef|waiter|waitress|plumber|electrician|carpenter|mechanic|engineer|lawyer|accountant|cashier|clerk|manager|programmer|developer|designer|farmer|firefighter|officer|pilot|pharmacist|cleaner|janitor|secretary|receptionist|writer|contractor|realtor|librarian|therapist|scientist|bartender|baker|principal|supervisor|coach|nanny|paramedic|professor)\b/i.test(said));
    const all = facts.slice(0, 200).flatMap(fact => parts(fact.text).map(part => ({ said: bare(part), from: fact.text, ts: fact.ts })));
    const ended = all.find(({ said }) => /\bi (?:(?:just |got |was )*(?:quit|fired|laid off|retired)|lost my job|don'?t (?:work(?= (?:at|for|there|in|as|any ?more)|$)|have a job)|no longer work)\b|\bi'?m retired\b/i.test(said)), later = (a, b) => !b || new Date(a.ts) > new Date(b.ts);
    const begun = told.find(({ said }) => /^i(?:'m| am|'ll| will)?(?: just| finally)? (?:start|starting|started|be starting|got a (?:new )?job|have a new job)(?: a new job| working| work)? (?:at|as|in|with|for) .{2,70}$/i.test(said));
    const hit = told.find(({ said }) => /^i teach (?!my|him|her|them|you|it|myself)[a-z]/i.test(said) && said.length < 60 && !/\b(?:today|tomorrow|tonight|this week)\b/i.test(said) || /^i (?:work|am working) (?:as|at|for|in|(?:\w+ ){1,3}(?:shifts?|hours) (?:as|at|for|in)|nights|days|evenings|weekends|part[- ]time|full[- ]time|from home|the \w+ shift) ?.{0,70}$/i.test(said) && !/\b(?:today|tomorrow|tonight|this week(?:end)?|on (?:my|the|a)|now)\b/i.test(said)
      || /^(?:i'm|i am) an? (?:\w+ ){0,3}(?:nurse|teacher|doctor|driver|cook|chef|waiter|waitress|plumber|electrician|carpenter|mechanic|engineer|lawyer|accountant|cashier|clerk|manager|programmer|developer|designer|farmer|firefighter|officer|pilot|pharmacist|dentist|hairdresser|barber|cleaner|janitor|secretary|receptionist|writer|journalist|painter|welder|builder|contractor|realtor|student|librarian|therapist|scientist|salesman|salesperson|bartender|baker|butcher|photographer|principal|coach|tutor|professor|superintendent|supervisor|musician|artist|nanny|caregiver|paramedic|soldier)\b.{0,50}$/i.test(said) || /^i(?:'ve| have)? got a (?:new )?job (?:at|as|with|in) .{2,50}$/i.test(said));
    if (turned && later(turned, ended) && later(turned, hit) && later(turned, begun)) return as(toYou(turned.said), turned);
    if (begun && later(begun, ended) && later(begun, hit)) return as(toYou(begun.said), begun);
    if (hit && later(hit, ended)) { const said = as(toYou(hit.said), hit); return /\bwhere\b/i.test(ask) && /^i teach/i.test(hit.said) && !/ (?:at|in) /i.test(hit.said) ? { ...said, answer: `${said.answer} At which school, you haven't told me yet.` } : said; }
    return ended && /\bany ?more\b|\bno longer\b/i.test(ended.said) ? { answer: `${capital(toYou(ended.said))}. ${day(ended)} Where you work now, you haven't told me yet.`, from: ended.from } : null;
  }
  if (kind === "pills") {
    const hits = told.filter(({ said }) => /\b(?:i|i'm) (?:\w+ ){0,3}(?:take|taking|on)\b/i.test(said) && PILL.test(said) && !/\b(?:today|forgot|this morning|just)\b/i.test(said)).slice(0, 4);
    return hits.length ? { answer: `You told me ${saidOn(hits[0].ts, now)}: “${capital(hits[0].said)}.”${hits.slice(1).map(hit => ` And ${saidOn(hit.ts, now)}: “${quote(hit.said)}.”`).join("")} For the full list, look at the boxes or ask your pharmacist.`, from: hits[0].from } : null;
  }
  if (kind === "mine") {
    const hits = told.filter(({ said }) => /^(?:i|i'm|i've|my)\b.{0,40}\ballerg(?:ic to|y|ies)\b/i.test(said) && !new RegExp(`\\bmy (?:${KIN}|kids?|child(?:ren)?)\\b`, "i").test(said)).filter((hit, at, all) => all.findIndex(other => other.said.toLowerCase() === hit.said.toLowerCase()) === at).slice(0, 5);
    return hits.length ? { answer: `${hits.map((hit, at) => `${at ? "And" : "You told me"} ${saidOn(hit.ts, now)}: “${quote(hit.said)}.”`).join(" ")} I only know what you told me.`, from: hits[0].from } : null;
  }
  if (kind === "did" || kind === "doer" || kind === "takes") {
    const words = of[0].toLowerCase(), verb = words.split(" ")[0], rest = stems(words.slice(kind === "takes" ? 0 : verb.length).replace(/\b(?:her|him|them|it|up|ones?|my|the|on)\b/g, " ")); if (!rest.length && !(kind === "doer" && /\b(?:her|him|them|it)\b/.test(words))) return null;
    const past = DONE[verb] ?? verb, acts = kind === "takes" ? /\b(?:takes?|gets?|has|have)\b.{0,60}(?:\d|\b(?:morning|noon|night|evening|bed(?:time)?|breakfast|lunch|dinner)\b)/i : kind === "doer" ? new RegExp(String.raw`^(?:\p{L}[\p{L}'-]+|(?:my|our) \p{L}+)(?:'s| is| will be) ${verb}\b`, "iu") : new RegExp(String.raw`^(?:i|we)(?:'ve| have)?(?: just| finally| already| last)? (?:${past}|${verb.replace(/e$/, "")}e?d|${verb.replace(/y$/, "ied")}|${verb}${verb.at(-1)}ed)\b`, "i");
    const hit = told.find(({ said }) => { if (said.length > 160 || ASKED.test(said) || !acts.test(said) || /^(?:who|what|it|that|she|he)\b/i.test(said) && kind === "doer") return false; const held = stems(said); return rest.every(word => held.includes(word)); });
    return hit ? { answer: `You told me ${saidOn(hit.ts, now)}: “${quote(hit.said)}.”`, from: hit.from } : null;
  }
  // "Take notes: client wants the blue version, budget is 12k, deadline Feb 10", and now only "what was the budget".
  if (kind === "piece") {
    for (const fact of facts) {
      const split = String(fact.text).split(/[,;\n]+| - /).map(each => each.trim()).filter(Boolean); if (split.length < 2 || split.some(each => each.length > 90)) continue;
      const hit = split.map(each => new RegExp(String.raw`^(?:and )?(?:the |our |my |new )?${of[0].replace(/[^a-z ]/gi, "")}(?: is| was| are|:| =)? (\S.{0,60})$`, "i").exec(each.replace(/[.! ]+$/, ""))).find(Boolean); if (hit && !/\?/.test(fact.text)) return as(hit[0].replace(/^and /i, ""), fact);
    }
    return null;
  }
  if (kind === "car") {
    const hit = told.map(fact => ({ ...fact, m: /^(?:(?:i|we) (?:drive|have|own|bought|got)|(?:my|our) (?:new )?(?:car|truck) is) an? (.{3,40})$/iu.exec(fact.said) })).find(({ m }) => m && /\b(?:19|20)\d\d\b|\b(?:honda|toyota|ford|chevy|chevrolet|nissan|hyundai|kia|subaru|mazda|volkswagen|vw|bmw|audi|mercedes|lexus|jeep|dodge|gmc|tesla|volvo|acura|buick|cadillac|chrysler|fiat|porsche|mitsubishi)\b/i.test(m[1]));
    return hit ? as(`you drive a ${hit.m[1]}`, hit) : null;
  }
  if (kind === "about" || kind === "allergy") {
    const who = of[0].toLowerCase(), kin = new RegExp(`^(?:${KIN})$`, "i").test(who) ? same(who) : "", people = told.flatMap(fact => named(fact.said));
    const names = new Set(kin ? people.filter(each => each.kin === kin).map(each => each.name.toLowerCase()) : [who]);
    // "Our cat Olive", then "Olive sleeps all day": both are about the cat.
    const hits = told.filter(({ said }) => !ASKED.test(said) && said.length <= 200 && (kind === "about" || /\ballerg(?:ic|y|ies)\b/i.test(said)) && said.toLowerCase().split(/[^\p{L}'-]+/u).some(word => names.has(word.replace(/'s$/, "")) || kin && same(word.replace(/'s$/, "")) === kin)).filter((hit, at, all) => all.findIndex(other => other.said.toLowerCase() === hit.said.toLowerCase()) === at);
    return hits.length ? { answer: hits.length === 1 ? `You told me ${saidOn(hits[0].ts, now)}: “${capital(hits[0].said)}.”` : `You told me this about ${kin ? `your ${who}` : capital(who)}:\n${hits.slice(0, 6).map(hit => `- “${quote(hit.said)}” (${saidOn(hit.ts, now)})`).join("\n")}`, from: hits[0].from } : null;
  }
  // When: every word of the thing, and a day, in one sentence. Read back as it was said.
  const want = stems(of[0].replace(/^(?:my|our) /i, "").replace(/\b(?:start|starts|begin|begins|due|scheduled|again)\b/gi, " ")); if (!want.length) return null;
  const hits = told.filter(({ said }) => { if (!DAY.test(said) || said.length > 160 || ASKED.test(said)) return false; const held = stems(said); return want.every(word => held.includes(word)); }).slice(0, 3);
  return hits.length ? { answer: hits.map((hit, at) => `${at ? "And" : "You told me"} ${saidOn(hit.ts, now)}: “${quote(hit.said)}.”`).join(" "), from: hits[0].from } : null;
}
