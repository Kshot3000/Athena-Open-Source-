/**
 * SPEECH-1: a toast for a friend's wedding, a few words for dad's seventieth,
 * for a boss who retires, for grandma's funeral. Her small model filled such a
 * text with empty brackets ("[number] years of [adjective] love"), forgot the
 * name it had just been told, or made up what the two had been through. Here
 * the whole thing stands from the first line on, holds only what the person
 * told, in their own words, and is written again with every new thing they
 * tell. Fixed texts, English, nothing stored.
 */
import { RegExp, kept } from "./kept-pattern.mjs";
import { isFirstName, properName } from "./proper.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const up = text => text ? text[0].toUpperCase() + text.slice(1) : "";

// ── What for, and for whom ─────────────────────────────────────
const TEXT = "(?:toast|speech|eulogy|remarks|few words|something to say)";
const WRITE = new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|now|please|athena|um|uh|well|yes) )*(?:(?:can|could|would|will) you (?:please )?|i (?:need|want|would like|have) (?:you to |to |help (?:with |to )?)?|id like (?:you to |to )?|help me (?:to |with )?|need |please )*(?:(?:write|draft|make|make up|create|give me|do|come up with|prepare|get) (?:me |us )?)?(?:(?:a|an|my|the|some|short|quick|little|nice|funny|good|heartfelt|wedding|birthday|retirement|farewell|goodbye|going away|graduation|anniversary|best man|maid of honor|matron of honor|funeral) )*${TEXT}\\b`);
const SPEAKS = new RegExp(`\\b(?:(?:have|need|got|gotta|want|going|supposed|asked me|asked|im) (?:to )?(?:\\w+ )?(?:give|giving|make|making|write|writing|do|doing|hold|say|saying|speak|deliver)|(?:giving|writing|doing|making|working on)|what (?:do|should|can) i (?:say|write)) (?:(?:in|for|at|a|an|my|the|some|short|little|wedding|birthday|retirement|farewell|graduation|anniversary|best man|maid of honor) ){0,4}(?:${TEXT}|something|at|for)\\b`);
const NO_SPEECH = /\b(?:speech (?:therap\w+|impediment|delay|class|recognition|to text|bubble|language)|(?:french|avocado|cheese|cinnamon|garlic|burnt|milk|beans on) toast|toast(?:er|ed|s)?\b.{0,12}\b(?:bread|oven|bagels?|butter|eggs?|jam|sandwich)|climate|president\w*|school (?:project|assignment)|persuasive|informative|demonstrat\w+|debate|politic\w*|court|judge|class president|student council|sermon|pray\w*|blessing|free speech|what is an?|who (?:gave|gives)|how do you spell|my own (?:wedding|birthday|retirement|funeral)|my wedding|our (?:own )?(?:wedding|anniversary)|card|poem|email|text message|invitation|cake|gift|present|dress|suit|wear|song|sounds|went|wrong|finished|already)\b/;
// "My dad turns 60 and I want to do something special for him" got a toast until 0.1.8.
const DOES = /\b(?:do(?:ing)?|mak(?:e|ing)|giv(?:e|ing)|plan(?:ning)?|hold)(?: (?:him|her|them))? (?:something|anything)\b/, SAID_ALOUD = new RegExp(`\\b(?:${TEXT}|speech|speak|say)\\b`);
const OCCASION = [
  ["funeral", /\b(?:eulogy|funeral|memorial(?: service)?|celebration of life|wake)\b/],
  ["wedding", /\b(?:wedding|best man|(?:maid|matron|man) of hono(?:u)?r|bride|groom|rehearsal dinner|getting married|engagement party)\b/],
  ["anniversary", /\banniversary\b/],
  ["birthday", /\b(?:birthday|bday|\d\dth|turn(?:s|ing|ed)? \d\d|sweet sixteen|quinceanera)\b/],
  ["retirement", /\bretir\w+\b/],
  ["farewell", /\b(?:going away|farewell|good ?bye|leaving|last day|moving away)\b/],
  ["graduation", /\bgraduat\w+\b/],
  ["newyear", /\bnew years?(?: eve| day)?\b/],
  ["thanks", /\bthanksgiving\b/],
];
const occasionOf = lines => { for (const line of [...lines].reverse()) for (const [kind, form] of OCCASION) if (form.test(line)) return kind; return ""; };
const ROLE = "best friend|friend|buddy|little brother|big brother|older brother|younger brother|little sister|big sister|older sister|younger sister|twin brother|twin sister|brother in law|sister in law|mother in law|father in law|brother|sister|cousin|son|daughter|dad|father|mom|mother|grandpa|grandfather|grandma|grandmother|grandson|granddaughter|stepdad|stepmom|stepson|stepdaughter|uncle|aunt|nephew|niece|husband|wife|boss|manager|supervisor|coworker|co worker|colleague|teammate|teacher|coach|neighbor|neighbour|roommate|parents|grandparents|friends";
const roleIn = line => kept(`\\b(?:my|our) (?:(?:dear|old|oldest|good|favorite|late|wifes|husbands) )?(${ROLE})s?\\b`).exec(line)?.[1]?.replace("co worker", "coworker") ?? "";
const HE = /^(?:.*brother.*|son|dad|father.*|grandpa|grandfather|grandson|stepdad|stepson|uncle|nephew|husband)$/, SHE = /^(?:.*sister.*|daughter|mom|mother.*|grandma|grandmother|granddaughter|stepmom|stepdaughter|aunt|niece|wife)$/, KIN = { dad: "Dad", father: "Dad", mom: "Mom", mother: "Mom", grandpa: "Grandpa", grandfather: "Grandpa", grandma: "Grandma", grandmother: "Grandma", stepdad: "my stepdad", stepmom: "my stepmom" };

// ── What they tell ─────────────────────────────────────────────
// Illness, trouble and plans of the day have no place in a toast.
const NOT_FOR_IT = /\b(?:died|dead|dying|dies|passed away|passing|cancer|hospital|sick|ill|fever|hurt|hurts|bleeding|pain|divorc\w*|cheat\w*|affair|drunk|drinks|drugs?|overdos\w*|jail|arrested|police|fired|lawsuit|suicid\w*|kill\w*|hates? (?:me|him|her|us)|hit (?:me|him|her|us)|abus\w*|fight|fighting|argu\w*|scared|afraid|ex|throwing up|threw up|pregnant|wont (?:talk|speak|eat|sleep)|not (?:talking|speaking)|tonight|tomorrow|right now|just now|this (?:morning|afternoon|evening|week|weekend)|today|yesterday|at \d|\d ?[ap]m|needs? (?:a|to|some|help|me)|wants? (?:me|us|a|some|it)|asked (?:me|for|if)|says? (?:no|yes|its|it|i|that)|said (?:no|yes|its|it|i|that)|texted|emailed|dog|cat|baby|toddler|car wont|wifi|password|insurance|gun|allerg\w*|nuts|last night|last week|overdue|vet|went home|reminders?|loading|models?|list|prices?|percent|dollars|bucks|\$|%|recipe|dinner|lunch|breakfast|wifi|insurance|gun|allerg\w*|onions|nuts|last (?:night|week|month)|overdue|vet|went home|walked home|reminders?|loading|models?|lists?|prices?|percent|headaches?|cough\w*|stroke|accident|stopped|medicine|tumou?r|choking|angry|scream\w*|me crazy|my heart|cries when|cries all|crying|quiet while|laptop|diaper|moved it|calendar|robbed|ran out|were out|freezing|lost power|canceled|cancelled|stuck|gallons?|weighs|to him already|already|fell off|ring|ibuprofen|tylenol|bruises?|swollen|belly|address|eggs|beer|yelled at me|fell asleep|finally|pills?|cut (?:his|her|my)|discord|online|chewed|swallowed|wired them|money|daycare|nap|locked out|meeting|my order|mad|tired|(?:is|hes|shes) (?:\w+ )?late|fine|social security|papers?|lost our|shade|my number|begged|audacity|not to|moved to accounting|boyfriend|my (?:son|daughter|wife|husband) (?:had|has|just)|puppy|owner|tool|signed|broke up|dumped|owes?|lied|lying|movie|refs|gift card|groceries|is old|was old|hates it|uh huh|changed her|changed his)\b/;
const SPEAKER = new RegExp("^(?:and )?my name is ([a-z][a-z'-]{1,15})$");
const NAME = "([a-z][a-z'-]{1,15}(?: [a-z][a-z'-]{2,15})?)", COMMON = /^(?:a|an|the|my|our|his|her|their|is|are|was|so|very|really|nervous|scared|happy|great|good|nice|funny|kind|best|him|them|you|me|it|love|moving|leaving|going|getting|turning|retiring|from|in|on|at|with|like|not|always|never|just|also|still|called|named|one|who|what|smart|strong|tough|amazing|wonderful|awesome|sweet|quiet|loud|shy|brave|generous|crazy|hilarious|hard|old|young|tall|short|here|there|gone|late|early|beautiful|perfect|lovely|married|engaged|friends|family|speech|toast|wedding|\w+ing|\w+ed)$/i;
const asName = text => { const one = String(text ?? "").trim().split(" ").filter((word, i) => !i || !COMMON.test(word)); return one.length && !COMMON.test(one[0]) ? properName(one.join(" ").toLowerCase()).replace(/^(Mr|Mrs|Ms|Dr) /, "$1. ") : ""; };
const surely = text => { const one = asName(text); return one && isFirstName(one.split(" ")[0]) ? one : ""; };
/** { one, other, both } out of a line that names people, or null. */
function names(said, raw = "") {
  let m; if ((m = /^(?:(?:it's|it is|for|their names are|they're|the couple is) )?([A-Z][a-z'-]{1,15}) (?:and|&) ([A-Z][a-z'-]{1,15})$/.exec(raw.trim()))) return { one: m[1], other: m[2], both: true };
  if ((m = kept(`^(?:its |it is |their names are |theyre |they are |the (?:couple|bride and groom) (?:is|are) )?${"([a-z][a-z'-]{1,15})"} (?:and|marrying|is marrying|is getting married to) ([a-z][a-z'-]{1,15})$`).exec(said))) { const [a, b] = /names are/.test(said) ? [asName(m[1]), asName(m[2])] : [surely(m[1]), surely(m[2])]; if (a && b) return { one: a, other: b, both: true }; }
  if ((m = kept(`^(?:(?:his|her|their|the (?:groom|bride|other one|partner)s?|(?:his|her|their) (?:wife|husband|bride|groom|fiancee?|girlfriend|boyfriend|partner|new wife|new husband)s?) names?(?: is| was)?|(?:his|her|their) (?:wife|husband|bride|groom|fiancee?|girlfriend|boyfriend|partner) is(?: called| named)?|(?:hes|shes|theyre|he is|she is|they are|is) (?:marrying|getting married to)(?: an?| my)?(?: (?:\\w+ )?(?:guy|girl|man|woman|friend))?(?: (?:named|called))?) ${NAME}$`).exec(said))) { const one = asName(m[1]); return !one ? null : /marrying|married to|wife|husband|bride|groom|fianc|girlfriend|boyfriend|partner|other one/.test(said) && !/^(?:the (?:groom|bride)s? name)/.test(said) ? { other: one } : { one }; }
  if ((m = kept(`^(?:the )?(groom|bride) is (?:(?:my|our) (?:\\w+ ){1,3}?)?(?:(?:called|named) )?${"([a-z][a-z'-]{1,15})"}$`).exec(said))) { const one = surely(m[2]); return one ? { [m[1]]: one } : null; }
  if ((m = kept(`^(?:hes|shes|he is|she is|its|it is|for|and hes|and shes|theyre)?(?: called| named)? ?${"([a-z][a-z'-]{1,15})"}$`).exec(said))) { const one = surely(m[1]); return one ? { one, loose: /^(?:hes|shes|he is|she is)/.test(said) ? said.startsWith("s") ? "she" : "he" : "" } : null; }
  return null;
}
/** "My brother Tom", "my boss Linda and her team". */
function beside(said) {
  let m;
  if ((m = kept(`\\b(?:${ROLE}) ${"([a-z][a-z'-]{1,15})"}(?: and ([a-z][a-z'-]{1,15}))?(?:s\\b|$| (?:who|is|and|at|from|has)\\b)`).exec(said))) { const one = surely(m[1]) || surely(m[1].replace(/s$/, "")); return one ? { one, ...(m[2] && surely(m[2]) && { other: surely(m[2]) }) } : null; }
  return null;
}
const SUBJECT = "(?:he|she|we|they|i)", PAST = "(?:\\w{2,}ed|was|were|has|had|have|went|came|drove|gave|taught|took|brought|made|told|got|held|ran|stood|stayed|sat|let|kept|saw|found|built|broke|stole|ate|said|knew|slept|paid|bought|wrote|sang|fell|won|lost|met|flew|hid|swam|threw|left|read|cut|put|spent)";
const MOMENT = new RegExp(`^(?:(?:and|so|well|one time|once|one day|also|then|oh) )*(?:(?:when|the (?:time|day)|back (?:in|when)|in|that one time|last|every|after|on) .{2,60}? )?${SUBJECT} (?:\\w+ ){0,2}?${PAST}\\b.{6,}`);
// "I left the stove on" and "we watched a movie last night" are not about them. Whoever tells of himself has the other one in the sentence.
// Somebody who was there on a bad day: that is a story for a toast, hospital and all.
const THERE = /\b(?:drove|held|took|sat|stayed|came|visited|brought|flew|called|cooked|cared|looked|waited|slept|let)\b.{0,40}\b(?:me|my|us|our|i)\b/;
const ALWAYS = /^(?:(?:and|also|but) )*(?:(?:he|she|they) (?:always|never) \w+(?: .{2,})?|(?:hes|shes|theyre) (?:always|never) .{4,}|(?:everybody|everyone|people|the kids|the whole \w+) (?:\w+ )?(?:calls?|called|loves?|loved|knows?|knew|comes?|came|went|asks?|asked|trusts?|trusted|wanted) (?:to )?(?:him|her|them)\b.{0,60}|(?:his|her|their) (?!names?\b|(?:\w+ )?(?:phone|car|house|room|bed|fever|back|leg|arm|head|stomach)\b)(?:\w+ ){1,3}(?:is|was|were|are|could|would|always|never)\b.{3,}|(?:he|she|they) (?:treats?|treated) .{4,}|(?:he|she|they) (?:has|have|had) (?:a|an|the) (?:\w+ ){1,3}(?:heart|laugh|smile|voice|spirit|hug|sense of humor)\b.*)$/;
const HEART = /^(?:(?:and|also|but) )*(?:(?:i|we)(?:ll| will|re going to| are going to|m going to| am going to)? (?:really |always |already |so )?(?:miss|love|admire|look up to) (?:him|her|them)\b.{0,60}|(?:im|were|i am|we are) (?:so |really |very )?(?:proud of|lucky to have|grateful for|happy for) (?:him|her|them)\b.{0,60}|i couldnt (?:have asked for|imagine|ask for) .{6,80}|(?:he|she) means .{4,40})$/;
const BIO = /^(?:He|She|They|\p{Lu}\p{L}+) (?:was|is) (?:\d+|born\b|married\b|from\b|an? \w+)\b|^(?:He|She|They) had \w+ (?:kids|children|grand\w+|sisters|brothers)\b/u;
const MINE = /^(?:(?:and|so|well|one time|once|one day|also|then|oh) )*i\b(?!.*\b(?:he|she|they|him|her|them|his|their|we|us|our)\b)/, OURS = /^(?:(?:and|so|well|one time|once|one day|also|then|oh) )*we\b(?! (?:\w+ )?(?:used|always|never|both|got|drove|spent|built|stayed|sat|snuck|sneaked|stole|ran|laughed|talked|danced|shared|lived|played|won|lost|broke|hid|flew|swam|climbed|camped|slept|ate|sang|started|made|traveled|biked|hiked|fished|skipped|were|went)\b)/;
const TRAIT = /^(?:(?:and|also|but|oh) )*(?:(?:he|she|they) (?:(?:always|never|really|just|also|still|only|would|can|could|truly) )*(?:loves?|loved|likes?|liked|makes?|made|brings?|brought|knows?|knew|helps?|helped|takes?|took|gives?|gave|was|were|is|has|had|holds?|held|calls?|called|smiles?|smiled|drives?|drove|dances?|danced|visits?|visited|writes?|wrote|still \w+|collects?|collected|cooks?|cooked|bakes?|baked|sings?|sang|plays?|played|works?|worked|tells?|told|used to|talks?|believes?|believed|cares?|cared|laughs?|laughed|fixes|fixed|remembers?|remembered|shows? up|showed up|cries|cheers?|lights? up|puts?|hates?|hated|be)\b.{3,}|(?:hes|shes|theyre) (?:(?:always|never|really|just|also|still|so|very|super|the (?:\w+ )?(?:guy|person|woman|man|one|friend|boss|girl|dad|mom)|a (?:\w+ ){0,2}(?:guy|person|woman|man|friend|boss|dad|mom|fan|farmer|nurse|teacher|listener|cook|worker)|funny|kind|smart|generous|patient|loyal|honest|stubborn|strong|hardworking|great|like|there|my)\b.{0,}))$/;
const MET = /^(?:and )?(?:(?:we|they|i) (?:first )?(?:met|grew up|went to|worked|served|played|lived|studied)\b.{4,50}|(?:weve|we have|theyve|they have) (?:been|known)\b.{4,50}|(?:ive|i have) known (?:him|her|them)\b.{4,40})$/, SAYS = /^(?:and )?(?:he|she|they) (?:always|used to|would always|constantly|never) (?:said|say|says|tells? us|told (?:me|us)|stopped saying)(?: that)? (.{6,80})$/;
const NEXT = /^(?:and )?(?:(?:hes|shes|he is|she is|theyre) (?:going|moving|starting|heading|off|leaving)\b.{2,50}|(?:he|she|they) (?:wants? to|is going to|will|plans? to|got (?:a|an|into)|starts?) .{3,50})$/, YEARS = /\b(\d{1,2})(?:th|st|nd|rd)?\b(?: |-)?(years?|birthday|anniversary|bday)?/;
const NO_FACT = /^(?:can|could|how|what|when (?:is|should|do)|where|who|why|is|should|do|does|will|make|write|help|shorter|funnier|longer|too|no|yes|ok|okay|sure|thanks|thank you|i (?:dont|cant|need|want|hate|have to|am)|im (?:so |really |very )?(?:nervous|scared|worried))\b|\b(?:wedding|party|funeral|birthday|speech|toast) (?:is|was|starts)\b|\?/;
const ITEMS = /\b(?:ac|tv|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|january|february|april|june|july|august|september|october|november|december|christmas|easter|thanksgiving|american|english|spanish|french|navy|marines|denver|chicago|texas|florida|california|new york|boston|seattle|atlanta|houston|dallas|phoenix|miami|ohio|michigan|arizona|colorado|oregon|georgia|tennessee|nashville|austin|portland|vegas|las vegas|europe|italy|france|germany|spain|mexico|canada|japan|ireland)\b/gi;
const SHORT = { dont: "don't", didnt: "didn't", doesnt: "doesn't", cant: "can't", couldnt: "couldn't", wont: "won't", wasnt: "wasn't", isnt: "isn't", wouldnt: "wouldn't", hes: "he's", shes: "she's", theyre: "they're", ive: "I've", im: "I'm", weve: "we've", theyve: "they've", thats: "that's" };
/** The person's own words as a sentence: capitals, the "I", the apostrophes and the full stop, nothing else. */
export const tidy = line => {
  let text = String(line).replace(/[’‘]/g, "'").trim().replace(/^(?:(?:so|well|ok|okay|and|like|um|uh|oh|also|but|then|one time|once)[, ]+)+(?=when |he |she |we |they |i |he's |she's |hes |shes )/i, "")
    .replace(/\b(?:dont|didnt|doesnt|cant|couldnt|wont|wasnt|isnt|wouldnt|hes|shes|theyre|ive|im|weve|theyve|thats)\b/gi, word => SHORT[word.toLowerCase()]).replace(/\bi\b(?!')/g, "I").replace(/\bi'(?=m|ve|d|ll)/g, "I'")
    .replace(/^(when .{3,40}?),? (?=(?:he|she|we|they|I|my) )/i, "$1, ").replace(ITEMS, word => /^(?:ac|tv)$/i.test(word) ? word.toUpperCase() : word.replace(/(?<![\p{L}])\p{L}/gu, c => c.toUpperCase()).replace(/^Navy$|^Marines$/, one => one)).replace(/[.! ]+$/, "");
  if (!/\d{3}|:/.test(text)) text = text.replace(/(?<!\b(?:at|by|until|till|from|to|before|after|around|room|number|grade) )\b([2-9]|1[0-2])\b(?![:%/.,]\d| ?(?:am|pm)\b)/g, n => ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][+n - 2]);
  return `${up(text)}.`;
};
/** One line in its parts: "his name is mike and we met in the navy". */
const parts = raw => String(raw ?? "").trim().replace(/[.!]+$/, "").split(/(?:\. +|, (?:and )?|;? +and +)(?=(?:he|she|we|they|his|her|their|i've|ive|he's|hes|she's|shes|my name|i)\b(?! (?:and|are|is)\b))/i).map(one => one.trim()).filter(Boolean);
/** What a talk about a speech knows so far. Each line says whether it belonged. */
function listen(all) {
  // "Can you put in that we met in college" tells it like "we met in college".
  const raws = all.map((raw, i) => i ? String(raw ?? "").replace(/^(?:(?:and|also|oh|ok|okay|please|can you|could you)[, ]+)*(?:put in|add|include|mention|say|write)(?: in)?(?: there| it)?(?: also)?,? (?:that|how) (?=\S+ \S+)/i, "") : raw);
  const know = { kind: "", role: "", one: "", other: "", years: 0, he: "", met: "", next: "", moments: [], traits: [], heart: "", quote: "", me: "", title: "", writes: false, short: false, fun: false, plain: false }; let strange = 0, took = false, grew = false;
  raws.forEach((raw, i) => {
    took = false; grew = false;
    const whole = plain(raw), before = JSON.stringify(know);
    if (i && NOT_FOR_IT.test(whole) && !(THERE.test(whole) && MOMENT.test(whole)) && know.kind && !/^(?:newyear|thanks)$/.test(know.kind) && !(know.kind === "funeral" && /\b(?:dog|cat|baby|dinner|lunch|breakfast|died|passed away|dinner)\b/.test(whole) && !/\b(?:cancer|hospital|headache|weighs|allerg)/.test(whole))) { strange += 1; return; }
    if (!i) know.writes = WRITE.test(whole) || /\bwhat (?:do|should|can|could) i (?:say|write)\b/.test(whole);
    const role = roleIn(whole); if (role && (!i || !know.role && /^(?:(?:its|it is|for|at|hes|shes|he is|she is|the (?:groom|bride) is) )+(?:for |at )?(?:my|our)\b/.test(whole) || !know.role && whole.split(" ").length < 6 && /^(?:my|our) /.test(whole) && occasionOf([whole]))) know.role = role;
    know.title ||= /\b(best man|maid of honor|matron of honor)\b/.exec(whole.replace("honour", "honor"))?.[1] ?? ""; if (know.title === "best man") know.he ||= "he"; else if (know.title) know.he ||= "she";
    const kind = occasionOf([whole]); if (kind && (!know.kind || !i)) know.kind = kind;
    const years = YEARS.exec(whole); if (years && (!i || /^(?:its|it is|hes|shes|he is|she is|theyre|for|he|she|they|his|her|their|and|turning|\d)\b/.test(whole)) && (years[2] || know.kind === "birthday" && /\b(?:turn\w*|hes|shes|he is|she is|\d\dth)\b/.test(whole)) && !(know.years && i) && +years[1] > 1) { if (!/known|friends since|together|old\b/.test(whole) || /together|married/.test(whole) && know.kind === "anniversary") know.years = +years[1]; }
    if (ASK.short.test(whole)) know.short = true; if (i ? ASK.fun.test(whole) : /\b(?:funny|humorous|jokes?)\b/.test(whole)) { know.fun = true; know.plain = false; } if (ASK.plain.test(whole)) { know.fun = false; know.plain = true; }
    const turned = i && /^(?:(?:change|make|replace) )?([a-z'-]{2,15}) (?:to|with|not) ([a-z'-]{2,15})$|^its ([a-z'-]{2,15}) not ([a-z'-]{2,15})$/.exec(whole.replace(LEADS, ""));
    if (turned) { const [from, to] = turned[3] ? [turned[4], turned[3]] : [turned[1], turned[2]]; for (const key of ["one", "other"]) if (know[key].toLowerCase() === from && asName(to)) know[key] = asName(to); }
    const out = i && /^(?:take out|remove|drop|delete|leave out|cut|skip) (?:the )?(?:part|bit|line|sentence|story|thing)? ?(?:about|with|where|that)? ?(.{3,60})$/.exec(whole.replace(LEADS, ""))?.[1].split(" ").filter(word => word.length > 3 && !/^(?:part|about|that|with|they|when|being|her|his|the|she|him|you|say|says)$/.test(word)).map(word => word.replace(/(?:ing|ed|es|s)$/, ""));
    if (out?.length) { const stays = text => !out.every(word => text.toLowerCase().includes(word)); know.moments = know.moments.filter(stays); know.traits = know.traits.filter(stays); if (!stays(know.met)) know.met = ""; if (!stays(know.quote)) know.quote = ""; if (!stays(know.heart)) know.heart = ""; if (!stays(know.next)) know.next = ""; if (JSON.stringify(know) !== before) { grew = took = true; strange = 0; } else strange += 1; return; }
    const own = SPEAKER.exec(whole); if (own) know.me = properName(own[1]);
    for (const [at, part] of parts(raw).entries()) {
      // Of the first line itself only a name beside the person counts: "a toast for my brother Tom's wedding".
      const opening = !i && !at, said = plain(part), named = opening ? beside(said) : names(said, part) ?? (roleIn(said) === know.role && /^(?:(?:its|it is|for|my|the groom is|the bride is|hes|shes) )/.test(said) && said.split(" ").length < 7 ? beside(said) : null); if (opening && !named) continue;
      const his = /\b(?:his|hes|he|him)\b/.test(said), hers = /\b(?:her|shes|she)\b/.test(said), he = his && hers ? /^(?:and )?(?:his|her) /.test(said) ? said.replace(/^and /, "").startsWith("his") ? "he" : "she" : "" : his ? "he" : hers ? "she" : "";
      if (named && !own) {
        if (named.groom || named.bride) { const mine = /man of honou?r|best man|groom/.test(raws.map(plain).join(" ")) && !/maid|matron/.test(raws.map(plain).join(" ")) ? "groom" : "bride"; if (named[mine]) know.one = named[mine]; else if (know.one) know.other = named.groom ?? named.bride; else know.one = named.groom ?? named.bride; if (named.groom && mine === "groom") know.he ||= "he"; if (named.bride && mine === "bride") know.he ||= "she"; }
        else {
          const swapped = know.kind === "wedding" && named.one && know.one && !named.both && named.one !== know.one;
          const loose = know.kind === "wedding" && named.one && !know.one && he && GENDER(know.role) && GENDER(know.role) !== he;
          if (swapped || loose) know.other = named.one; else if (named.one) { know.one = named.one; if (he && !GENDER(know.role) && /^(?:his|her|hes|shes|he|she)\b/.test(said)) know.he ||= he; }
          if (named.other) { know.other = named.other; if (he) know.he ||= he; }
        }
        continue;
      }
      if (said.length < 8 || said.length > 220 || NO_FACT.test(said)) continue;
      if (HEART.test(said)) { know.heart = tidy(part); continue; }
      const quote = SAYS.exec(said);
      if (quote && !/^(?:his|her|their|the|goodbye|hi|hello|what|how|to|about)\b/.test(quote[1])) { know.quote = `${up(he || "they")} always said: "${tidy(part.replace(/^.*?\b(?:said|says|say|tells? us|told (?:me|us)|saying)(?: that)?[ ,:"“]+/i, "").replace(/["”]+$/, ""))}"`; know.he ||= he; continue; }
      if (MET.test(said)) { know.met = tidy(part); continue; }
      if (NEXT.test(said) && /^(?:farewell|graduation|retirement)$/.test(know.kind)) { know.next = tidy(part); know.he ||= he; continue; }
      if (YEARS.test(said) && /\b(?:worked|been|works)\b.{0,24}\byears?\b/.test(said) && /^(?:retirement|farewell)$/.test(know.kind)) { know.he ||= he; if (!know.years) know.years = +YEARS.exec(said)[1]; continue; }
      if (TRAIT.test(said) || ALWAYS.test(said)) { know.traits.push(tidy(part)); know.he ||= he; continue; }
      if (MOMENT.test(said) && said.length >= 16 && !MINE.test(said) && !OURS.test(said)) { know.moments.push(tidy(part)); know.he ||= he; }
    }
    grew = JSON.stringify(know) !== before; took = !i || grew || Object.values(ASK).some(form => form.test(whole)); strange = took ? 0 : strange + 1;
  });
  return { know, took, grew, strange };
}
const LEADS = /^(?:(?:ok|okay|so|and|but|now|please|no|oh|sorry|wait|actually|can you|could you) )+/;
const GENDER = role => HE.test(role) ? "he" : SHE.test(role) ? "she" : /s$/.test(role) && !/boss/.test(role) ? "they" : "";
const LEAD = "^(?:(?:ok|okay|so|and|but|now|well|great|cool|nice|thanks|thank you|i like it|i love it|perfect|um|uh|hmm|please|can you|could you|would you) )*";
/** A toast or a speech, and not a word about what for. */
const ASKED = new RegExp(`${LEAD}(?:help me (?:to |with )?|i (?:need|want|have) (?:to |help )?)?(?:(?:write|draft|make)(?: me)? (?:a|my) (?:toast|speech)|what (?:do|should) i say in (?:a|my) (?:toast|speech))$`);
const ASK = {
  good: new RegExp(`${LEAD}(?:(?:i (?:really )?(?:love|like) (?:it|this|that)|(?:thats|its|it is|this is) (?:so |really |just |absolutely )?(?:perfect|great|good|beautiful|lovely|wonderful|nice|awesome|amazing|exactly right|it)|perfect|beautiful|wonderful)(?: (?:thank you|thanks|so much|already))*)$`),
  short: new RegExp(`${LEAD}(?:make (?:it|that) (?:a (?:bit|little) |much )?shorter|(?:a (?:bit|little) )?shorter|(?:thats|its|it is) (?:way |a bit |a little )?too long|(?:a|the) short(?:er)? version|something short(?:er)?|keep it short|make it short)$`),
  long: new RegExp(`${LEAD}(?:make (?:it|that) (?:a (?:bit|little) |much )?longer|(?:a (?:bit|little) )?longer|(?:thats|its) (?:way |a bit |a little )?too short|add more(?: to it)?)$`),
  fun: new RegExp(`${LEAD}(?:make (?:it|that) (?:a (?:bit|little) |more |much )?(?:funn(?:y|ier)|fun)|funnier|(?:put|add) (?:in )?(?:a|some|another) (?:\\w+ )?(?:jokes?|humor)(?: (?:in|to it))?|something funn(?:y|ier)|it should be funny|i want (?:it to be funny|people to laugh))$`),
  plain: new RegExp(`${LEAD}(?:make (?:it|that) (?:a (?:bit|little) |more )?(?:serious|formal|less (?:funny|cheesy|corny)|heartfelt|emotional)|less (?:cheesy|funny|corny)|no jokes|without (?:the )?jokes?|more serious|(?:thats|its) (?:too )?(?:cheesy|corny))$`),
  time: new RegExp(`${LEAD}(?:how (?:long|many minutes)(?: (?:should|does|is|will|would) (?:it|this|that|i|my (?:toast|speech)|the (?:toast|speech|whole thing)|a (?:toast|speech|eulogy))(?: (?:be|take|talk|speak|last|go))?)?|(?:is )?(?:two|three|five|ten|\\d{1,2}) minutes(?: (?:ok|okay|enough|too (?:long|short)|good))*)$`),
  none: new RegExp(`${LEAD}(?:i (?:dont|do not|cant) (?:have|know|think of|remember) (?:any|a|what|anything)(?: (?:good |funny |real )?(?:stor(?:y|ies)|moments?|one|to (?:say|tell)|of))*|i (?:dont|do not|barely|hardly) (?:really )?know (?:him|her|them) (?:that |very |so )?well|nothing (?:comes to mind|special)|i have no (?:idea|stories|story))$`),
  give: new RegExp(`${LEAD}(?:write it(?: for me| out| down)?|(?:just )?write (?:me )?(?:something|one)|what (?:should|do|can|could) i (?:even )?(?:say|write)|help me(?: (?:write it|with it|start))?|how (?:do|should) i (?:start|begin)|where do i (?:start|begin)|can i (?:see|hear) it|(?:show|read|give|say) (?:it to me|me it|it|me the whole thing)|the whole thing|again|put it (?:all )?together|yes(?: please)?)$`),
  quote: new RegExp(`${LEAD}(?:add|put in|include|is there|do you have|i want|with) (?:in )?(?:a|some|another) (?:\\w+ )?(?:quotes?|sayings?|poems?|lines? from .{3,40})(?: (?:in|to it|for it))?$`),
  joke: new RegExp(`${LEAD}(?:add|put in|make|include) (?:in )?(?:a|another|some) (?:jokes?|something funny) about .{3,60}$`),
  end: new RegExp(`${LEAD}(?:how (?:do|should) i (?:end|finish|close)(?: it)?|whats a good (?:ending|last line))$`),
  when: new RegExp(`${LEAD}when (?:do|should) i (?:give|do|say|hold|make) (?:it|the (?:toast|speech)|my (?:toast|speech))$`),
  me: new RegExp(`${LEAD}(?:make it )?(?:sound )?(?:more )?(?:like me|personal|(?:it )?doesnt sound like me|thats not how i talk)$`),
  bye: new RegExp(`${LEAD}i (?:dont|do not) know how to (?:say goodbye|do this|get through (?:it|this|that))$`),
  nerves: new RegExp(`${LEAD}(?:i(?:m| am) (?:going to|gonna|afraid ill|scared ill|worried ill) (?:cry|mess (?:it |this )?up|forget (?:it|everything|my words))|i dont want to cry|what if i (?:cry|start crying|forget (?:it|everything|my words)|mess (?:it )?up)|im (?:so |really |very )?(?:nervous|scared|terrified)|i hate (?:public speaking|speeches|speaking in public|talking in front of people)|i get (?:so |really )?nervous)$`),
};

// ── The text ───────────────────────────────────────────────────
const round = n => n >= 10000 ? Math.floor(n / 1000) * 1000 : Math.floor(n / 100) * 100, comma = n => n.toLocaleString("en-US");
function written(know) {
  const { kind, role, moments, traits, met, quote, next, years, fun, short, other } = know, kin = KIN[role], who = (GENDER(role) === "they" ? "" : GENDER(role)) || know.he || "they", they = who === "they", him = { he: "him", she: "her" }[who] ?? "them", his = { he: "his", she: "her" }[who] ?? "their", isnt = they ? "aren't" : "isn't", is = they ? "are" : "is", s = they ? "" : "s";
  const one = know.one || (kin && !/^my /.test(kin) ? kin : ""), blank = `[${his} name]`, N = one || blank, me = know.me || "[your name]", mine = role && role !== "friends" ? `my ${role}` : "", two = know.other || "[the other name]";
  const title = /^(?:best man|maid of honor|matron of honor)$/.test(know.title) ? `, the ${know.title}` : "", am = `I'm ${me}${title}${mine && N !== kin ? `${title ? "." : ", and"} ${N} ${kind === "funeral" ? "was" : "is"} ${mine}` : ""}.`;
  // "He treats her like a queen" in a toast for a sister is about the other one.
  const others = text => who === "she" && /^He\b/.test(text) || who === "he" && /^She\b/.test(text), named = text => { const call = others(text) ? know.other : know.one; return call ? text.replace(/^(?:He|She|They)(?= )/, call).replace(/^(?:He's|She's)(?= )/, `${call} is`) : text; };
  const facts = [...traits.slice(-3), ...moments.slice(-2)], told = facts.map((fact, i) => i && !others(fact) ? fact : named(fact)).concat(quote || []).join(" "), few = facts.length + (quote ? 1 : 0), P = [];
  if (kind === "wedding") {
    P.push(`Good evening, everybody. ${am}${met ? ` ${met}` : ""}${fun ? ` I was asked to keep it short and clean, so nine of my ten stories are out.` : few ? ` I was told to keep it short, so I'll tell you only ${few > 1 ? "a little" : "one thing"}.` : ""}`);
    P.push(few ? told : short ? "" : `I was told to keep it short, so here it is in one sentence: my life is better because ${N} is in it, and I know I'm not the only one in this room.`);
    if (few && !short) P.push(moments.length ? `If you ever ask me who ${N} is, I don't need a long speech. I tell ${few > 1 ? "you exactly that" : "that story"}.` : `Everybody here who knows ${N} is nodding right now.`);
    if (know.heart) P.push(know.heart);
    P.push(`${two}, that's who you're marrying.${short ? "" : " I have a feeling you knew it before any of us had to tell you."}${fun ? " There are no returns, we checked." : ""}${short ? "" : ` And ${N}: be as happy as we are for you tonight.`}`);
    P.push(`Please raise your glasses. To ${N} and ${two}!`);
  } else if (kind === "birthday") {
    const age = years >= 10 ? years : 0, days = age ? comma(round(age * 365.25)) : "";
    P.push(`Good evening, everybody, and thank you for coming. ${N} ${kin === N ? "is" : is === "are" && one ? "is" : "is"} ${age ? `${age} today` : "a year older today"}, and ${mine && N !== kin ? know.plain ? `${they ? "they're" : `${who}'s`} ${mine}` : `I'm allowed to say that out loud, because ${they ? "they're" : `${who}'s`} ${mine}` : know.plain ? `we're all here because of ${him}` : "I'm allowed to say that out loud"}.${met ? ` ${met}` : ""}`);
    if (fun && age >= 30) P.push(`They say ${age} is the new ${age - 20}. I asked ${N}'s knees, and they've asked for a second opinion.`);
    P.push(few ? `${short ? "" : `${few > 1 ? `There are ${["", "", "two", "three", "four", "five", "six"][few] ?? "a few"} things` : "There's one thing"} you should know about ${him}. `}${told}` : age && !short ? `${age} years are more than ${days} days. I wasn't there for all of them. But the ones I was there for are better because of ${him}.` : `The years I've been part of are better because of ${him}.`);
    if (few && !short && !know.plain) P.push(`${age ? `${age} years are more than ${days} days, and I could tell you something about a good many of them. But I was told there's cake.` : "I could go on, but I was told there's cake."}`);
    if (know.heart) P.push(know.heart);
    P.push(`${N}, thank you. ${few ? "For that, and for everything I left out." : `For everything ${kin ? "you did when nobody was looking" : "you are to us"}.`} Please raise your glasses. To ${N}!`);
  } else if (kind === "anniversary") {
    const pair = know.one && know.other ? `${know.one} and ${know.other}` : role === "parents" ? "Mom and Dad" : role === "grandparents" ? "Grandma and Grandpa" : "[both names]";
    P.push(`Good evening, everybody. ${years ? `${years} years. That's more than ${comma(round(years * 365.25))} mornings of waking up next to the same person${know.plain ? "" : ", on purpose"}.` : `We're here because two people still like each other after all these years.`}`);
    if (fun) P.push("Most of us can't even agree with ourselves for that long.");
    if (met || few) P.push(`${met ? `${met}${short ? "" : " I don't think anybody there guessed what would come of it."}` : ""}${met && few ? " " : ""}${facts.concat(quote || []).join(" ")}`);
    if (!short) P.push(`What I learned from you two: it's less about the one big day, and more about all the ordinary ones after it.`);
    if (know.heart) P.push(know.heart);
    P.push(`Please raise your glasses. To ${pair}, and to ${years && years < 50 ? "the next ten years" : "every year that comes"}!`);
  } else if (kind === "retirement") {
    P.push(`Good afternoon, everybody. So it's true, ${N} is really going.${years >= 5 ? ` ${years} years are about ${comma(Math.round(years * 2.3) * 100)} working days.${fun ? ` And only a few of them were spent looking for the good stapler.` : ""}` : ""}`);
    P.push(few ? told : `Plans and lists get the work done. It gets good because of people, and ${N} is one of them.`);
    if (few && !short && facts.some(fact => /\b(?:always|never|brought|made|makes|taught|helped|gave|knew|fixed|remember\w*|listen\w*|stayed|covered|hired|open|laugh\w*)\b/.test(fact) && !BIO.test(fact))) P.push(`That's not in any job description, and it's what we'll miss most.`);
    if (next) P.push(next);
    if (know.heart) P.push(know.heart);
    P.push(`${N}, ${fun ? "tomorrow the alarm clock rings for the rest of us. Think of us for a second, and turn over." : "from tomorrow on your mornings belong to you. You've earned every one of them."} Thank you for everything. To ${N}!`);
  } else if (kind === "farewell") {
    const town = /\bmoving to (?:the )?([A-Z][\p{L}. ]{2,24}|[a-z]{3,15})\.?$/u.exec(next)?.[1]?.replace(/\.$/, "");
    P.push(`Hello, everybody. ${N} is leaving us${town ? ` and moving to ${properName(town)}` : ""}, and I was asked to say a few words. The first ones are: we don't like it.${fun ? " We looked for a rule against it. There isn't one." : ""}`);
    P.push(few ? told : `You notice who holds a place together when they start packing their desk.`);
    if (next && !town) P.push(`${next} They don't know yet how lucky they are.`); else if (town && !short) P.push(`${properName(town)} doesn't know yet how lucky it is.`);
    if (know.heart) P.push(know.heart);
    P.push(`${N}, thank you for the time with us. You know where to find us, and the door stays open. All the best!`);
  } else if (kind === "graduation") {
    P.push(`Hello, everybody. ${N} did it.${short || !/son$|daughter$|nephew|niece/.test(role) ? "" : ` It feels like last week that the backpack was bigger than ${who} ${they ? "were" : "was"}.`}`);
    P.push([few ? told : `What you see today is one paper. What you don't see are the evenings, the early alarms and the days when it was no fun at all, and ${who} went anyway.`, next ? `${next} I know who I'm betting on.` : ""].filter(Boolean).join(" "));
    if (fun) P.push("And for the first time in years, nobody in this family has homework.");
    if (know.heart) P.push(know.heart);
    P.push(`${N}, I'm proud of you. Not because of the paper, but because of everything you did to get it. To ${N}!`);
  } else if (kind === "funeral") {
    P.push(`Thank you all for coming. I'm ${me}${mine ? `, and ${know.one || `[${his} name]`} was ${mine}` : ""}.${met ? ` ${met}` : ""}`);
    P.push(few ? told : `I've thought for days about how to say who ${who} ${they ? "were" : "was"}, and I can't do it in a few minutes. So I'll tell you just a little.`);
    if (few && !short && facts.some(fact => !BIO.test(fact))) P.push(`That's how I'll remember ${him}.`); else if (!few && !know.heart) P.push(`[One small moment with ${him}, two or three sentences.]`);
    if (!short) P.push(`It's quiet without ${him}. But what ${who} gave us is still here: in the way we talk, in what we laugh about, and around every table we sit at together.`);
    if (know.heart) P.push(know.heart);
    P.push(`Thank you, ${kin && !/^my /.test(kin) ? kin : N}.`);
  } else if (kind === "newyear") return ["Good evening, everybody. Has everyone got something in their glass?", fun ? "This year I kept one resolution. I'm not saying which, because I made it up in October." : "Some of what we planned this year worked, and some of it didn't. And we're all here together anyway. That's the part I'd like to keep.", "To old friends, to new chances, and to everybody who can't be here tonight. Happy New Year!"];
  else return ["Before it gets cold, one minute.", `I'm thankful for this table, for everybody around it, and for the ones who cooked while the rest of us asked when it's ready.${fun ? " You know who you are, and so do the smoke alarms." : ""}`, "To all of you, and to the ones we miss today. Now please, somebody pass the potatoes."];
  return P.filter(Boolean);
}
const PROMPTS = (him, who, s) => `Everybody has one, it just doesn't feel like a story yet. Which of these makes you think of something?\n\n- **The first time** you saw ${him}.\n- **Something ${who} always say${s},** or always bring${s} along.\n- **A day something went wrong,** and ${who} ${who === "they" ? "were" : "was"} there.\n- **What you two laughed about** until it hurt.\n- **What you can do today** only because ${who} showed you.\n\nOne sentence is enough, as it comes. I'll put it in.`;

/** What she says in a talk about a speech for somebody, or null. `earlier`: the person's lines before. */
export function speech(text, earlier = []) {
  const said = plain(text); if (!said || said.length > 260) return null;
  const raws = [...earlier.slice(-10), text], lines = raws.map(plain);
  const opens = line => !NO_SPEECH.test(line) && !(DOES.test(line) && !SAID_ALOUD.test(line)) && (WRITE.test(line) || SPEAKS.test(line) || /\bim (?:the|a) (?:best man|(?:maid|matron) of hono)/.test(line)) && line.length < 200;
  let from = lines.findLastIndex(line => opens(line) && (!ASK.give.test(line) && (occasionOf([line]) || WRITE.test(line) || SPEAKS.test(line)))); if (from < 0) return null;
  // "I'm the best man", and then "I need to write a speech": one talk.
  while (from && opens(lines[from - 1]) && !(occasionOf([lines[from]]) && occasionOf([lines[from - 1]]))) from--;
  const talk = raws.slice(from), { know, took, grew, strange } = listen(talk);
  if (!know.kind && ASKED.test(said) && talk.length === 1) return `Gladly. What is it for, and who is it for? "My sister's wedding" or "my boss is retiring" is enough, and then you get a first version right away.`;
  if (!know.kind || !took || strange) return null;
  if (!talk.some(line => /\b(?:toast|speech|eulogy|remarks|words|speak|say|something)\b/.test(plain(line)))) return null;
  const last = talk.length - 1, first = !last, late = talk.slice(0, -1).some((_, i) => { const at = listen(talk.slice(0, i + 1)); return at.strange > 1; }); if (late) return null;
    const who = GENDER(know.role).replace("they", "") || know.he || "they", him = { he: "him", she: "her" }[who] ?? "them", his = { he: "his", she: "her" }[who] ?? "their", s = who === "they" ? "" : "s", sad = know.kind === "funeral", told = know.moments.length + know.traits.length + (know.quote ? 1 : 0), once = /^(?:newyear|thanks)$/.test(know.kind);
  if (!first && ASK.good.test(said)) return `Good. Press Print under it, in big letters, or Copy to take it along. Then read it aloud twice at home: what sounds like somebody else, say your way.`;
  if (!first && ASK.quote.test(said)) return `I'd leave somebody else's words out, nobody remembers them. What people remember is one sentence ${who} really said${sad ? "" : ", word for word"}. What ${sad ? "did" : who === "they" ? "do" : "does"} ${who} always say? I'll put that in instead.`;
  if (!first && ASK.joke.test(said)) return `Gladly, but it has to be a true one, then the whole room laughs and ${who} laugh${s} too. What happened? Tell me in one sentence, and I'll put it in the right place.\n\nOne rule: nothing about an ex, money or drinking, and nothing ${who} wouldn't tell ${his} grandma.`;
  if (!first && ASK.end.test(said)) return sad ? `With one short sentence to ${him}, as if ${who} ${who === "they" ? "were" : "was"} sitting there. "Thank you${KIN[know.role] ? `, ${KIN[know.role].replace(/^my /, "")}` : ""}." Then stop, fold the paper, and sit down. Nothing else is needed.` : "With the glass. Say the names, lift it, and wait a second until everybody stands or reaches for theirs. Then one sip, hug, sit down. Nothing after that, no \"yeah, that's it\".";
  if (!first && ASK.when.test(said)) return sad ? "Ask whoever leads the service, they'll call you up. Mostly it's after the opening words and the first song. Sit near the front and on the aisle, then the way is short." : "When everybody sits and has something in their glass: after the main course, before the cake. Tell the host or the DJ beforehand, so the music stops and you don't have to tap a glass. Not late in the evening, by then nobody listens.";
  if (!first && ASK.me.test(said)) return `Then tell me how you'd say it to a friend, without thinking about a speech: "${who === "they" ? "They're" : who === "he" ? "He's" : "She's"} the kind of person who ..." Write the rest as it comes, and I'll put it in word for word.\n\nAnd read it aloud once. Each place where you stumble, say it your way and write that down.`;
  if (sad && !first && ASK.bye.test(said)) return `Nobody does. You don't have to say it all up there, and you don't have to say it well.\n\nOne true thing about ${him} is enough, and then "thank you". If your voice goes, somebody else reads on, ask them today. What's the first thing you see when you think of ${him}?`;
  if (!first && ASK.nerves.test(said)) return sad ? `Then you cry, and nobody there will mind. Everybody will wait for you.\n\n- **Stop, breathe out slowly,** look at the paper, go on with the next line.\n- **Have a glass of water** up there. A sip gives you ten seconds.\n- **Print it big,** and give a copy to somebody who reads on if your voice goes.\n- **Read it aloud twice at home.** The hardest line gets easier the third time.\n\nIt doesn't have to go well. It only has to come from you.` : `Most people are, also the ones who look calm. Nobody there wants a good speaker, they want somebody who likes ${him}.\n\n- **Read it from a card,** in big letters.\n- **Say the first sentence by heart,** then the rest comes.\n- **Look at ${him},** not at the room.\n- Read it aloud three times at home.\n\nIt's about a minute, and it's over faster than you think.`;
  if (!first && ASK.time.test(said)) return know.kind === "wedding" && !know.writes ? null : sad ? "Three to five minutes, that's about a page in big letters. Shorter is fine too, nobody will look at a clock." : `${/\b(?:ten|1\d|[6-9]) minutes\b/.test(said) ? "That's too long, even for a good one. " : ""}One to three minutes. Nobody has ever complained that a toast was too short.\n\n${told ? "What you have is about a minute, read calmly." : "One true moment in it is worth more than three more minutes."} Read it aloud once with a clock, because standing there everybody gets faster.`;
  if (!first && ASK.none.test(said)) return PROMPTS(him, who, s);
  if (!first && ASK.long.test(said)) return `It only gets better with something true in it, not with more words. So tell me one more thing about ${him}: ${told ? `another moment, or what ${who} always say${s}` : "a small moment that only you know"}. One sentence is enough, and I'll put it in.`;
  if (first && !know.writes && sad) return `I'm sorry${know.role ? ` about your ${know.role}` : ""}. Shall we write it together?\n\nTell me one thing about ${him}, as it comes: what ${who} always said, what ${his} hands were always doing, or what you two laughed about. One sentence is enough, and I'll build the whole thing around it. Three minutes are plenty there, and nobody expects more.`;
  if (!first && sad && !know.writes && !told && !ASK.give.test(said)) return null;
  if (sad && !know.writes && !told) return null;
  if (!first && !grew && !Object.values(ASK).some(form => form.test(said))) return null;
  const P = written(know), body = P.map(p => `*${p}*`).join("\n\n"), words = P.join(" ").split(/\s+/).length, seconds = Math.round(words / 2.2 / 15) * 15, lasts = seconds < 50 ? "under a minute" : seconds < 80 ? "about a minute" : "a good minute";
  if (once) return `${body}\n\nThat's half a minute, and more isn't needed.${ASK.fun.test(said) ? "" : " Do you want it funnier?"}`;
  const blanks = /\[/.test(body), lead = sad ? first ? "I'm sorry. Here is something to begin with.\n\n" : "" : first ? "Here's one that works as it is, and it gets better with each thing you tell me.\n\n" : ASK.fun.test(said) ? "Lighter now:\n\n" : ASK.short.test(said) ? "The short one:\n\n" : ASK.plain.test(said) ? "Without the jokes:\n\n" : "";
  // The same question isn't asked twice in a row.
  const was = first ? null : listen(talk.slice(0, -1)).know, calm = !!was && was.moments.length + was.traits.length + (was.quote ? 1 : 0) === told && was.one === know.one && was.other === know.other || know.plain || know.short;
  const asks = !told ? `Now the part only you have: ${sad ? `what did ${who} always say, or what were ${his} hands always doing` : know.kind === "anniversary" ? "where did they meet, or what are they like together" : first || last % 3 === 0 ? `a small moment with ${him}, or what ${who} always do${who === "they" ? "" : "es"}` : `what did you two laugh about, or when did you need ${him} and ${who} ${who === "they" ? "were" : "was"} there`}? One sentence, as it comes.`
    : !know.one && !KIN[know.role] && know.kind !== "anniversary" ? `What's ${his} name?` : know.kind === "wedding" && !know.other ? `And who ${who === "they" ? "are they" : `is ${who}`} marrying?` : told < 2 && !calm ? `Is there a second thing${sad ? "" : ", a funny one"}? Tell me, and I'll put it in.` : `Say it aloud once. Where would you never talk like that? Change it there.`;
  const sized = first || ASK.short.test(said) || ASK.fun.test(said);
  return `${lead}${body}\n\n${sized ? `That's ${lasts}, read calmly.` : ""}${blanks ? " Put in what stands in brackets." : ""} ${asks}`.replace(/\n\n /, "\n\n");
}
