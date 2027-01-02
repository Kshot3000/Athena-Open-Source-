/**
 * RESUME-TALK-1: the resume filled in by talking. "Add my job at Target from
 * 2019 to 2023", "cashier", "I stocked shelves and ran the register", "add
 * skills: Excel, customer service", "take out Excel", "save it as a PDF". Such
 * words are ordinary talk anywhere else, so they count only while the page is
 * open, right after she spoke of it, or where the resume is named.
 *
 * Pure logic, no DOM and no model. Only what was said goes in, worded as it was
 * said, and she says back what stands there now.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isFirstName } from "./proper.mjs";
import { startsOver } from "./page-next.mjs";
import { points } from "./resume-layout.mjs";
import { LIMITS, cleaned, isEmpty, newJob, newSchool } from "./resume-store.mjs";

const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim(), plain = text => flat(text).toLowerCase().replace(/'/g, ""), same = (a, b) => plain(a) === plain(b);
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|then|please|and|also|yes|yeah|sure|athena|actually|sorry|(?:can|could|would|will) you(?: please)?)[,.! ]+)*/i, END = /(?:[, ]+(?:please|thanks|thank you|too|as well|athena))*[.!\s]*$/i;
const NAMED = /,? (?:to|on|onto|in|into|from|off) (?:my|the) (?:r[ée]sum[ée]|cv)(?=$|[:,]| as\b)/i;
const capital = text => text.charAt(0).toUpperCase() + text.slice(1), listed = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
/** "target" as Target; what has a capital of its own stays as it was written. */
const title = text => /\p{Lu}/u.test(text) ? text : text.replace(/(^|[\s-])(\p{Ll})(?=\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase()).replace(/(?<=\S )(?:Of|The|And|At|In|For|De|La)\b/g, word => word.toLowerCase());
/** Names and papers that are written in capitals, however they were typed. */
const CAPITALS = /\b(?:ups|usps|cvs|ibm|kfc|nasa|hvac|cpr|cna|rn|lpn|cdl|ged|emt|osha|ncr|rei|bmw|at&t|gpa|cad|sql|html|css|it|hr|ymca|ems|tsa|dmv|er|icu)\b/gi;
export const inCapitals = text => text.replace(CAPITALS, word => /^(?:it|er|hr)$/i.test(word) && word !== word.toUpperCase() && !/^(?:it|er|hr)$/i.test(text.trim()) && !/\b(?:it (?:support|help|department|desk|specialist|technician)|the er)\b/i.test(text) ? word : word.toUpperCase());
export const SERVICE = { army: "U.S. Army", navy: "U.S. Navy", "air force": "U.S. Air Force", marines: "U.S. Marine Corps", "marine corps": "U.S. Marine Corps", "coast guard": "U.S. Coast Guard", "national guard": "National Guard", military: "U.S. Military" };
/** Shops as they write themselves, by how they are typed. */
const SHOPS = new Map("McDonald's|Wendy's|Denny's|Arby's|Macy's|Kohl's|Lowe's|Sam's Club|Applebee's|Chili's|Domino's|Papa John's|Papa Murphy's|Trader Joe's|Carl's Jr.|Hardee's|Popeyes|Chick-fil-A|FedEx|JCPenney|TJ Maxx|IHOP|7-Eleven|PetSmart|PetSmart|GameStop|AutoZone|O'Reilly|DoorDash|YouTube|Dick's|Zaxby's|Culver's|Kroger|BJ's|Bojangles|Dillard's|Ross|Jiffy Lube|Great Clips".split("|").map(name => [name.toLowerCase().replace(/[^a-z\d]/g, ""), name]));
/** "a warehouse" as Warehouse, "ups" as UPS, "the army" as U.S. Army. */
export const workplace = said => { const text = said.trim().replace(/^(?:an?|the|this|some|my|our) /i, "").replace(/ (?:in|on) the (?:mall|weekends?)$/i, ""); return SERVICE[text.toLowerCase()] ?? SHOPS.get(text.toLowerCase().replace(/[^a-z\d]/g, "")) ?? inCapitals(/\p{Lu}/u.test(text) ? text : text.split(" ").map((word, at) => at && /^(?:of|the|and|at|in|for|de|la)$/.test(word) ? word : capital(word)).join(" ")); };
const apart = text => flat(text).split(/\s*(?:[,;]\s*(?:and\s+)?|\s+and\s+|\s*&\s*)/i).map(one => one.trim()).filter(Boolean);

/* ---- From when to when ---- */
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|fall|autumn|winter)", DAY = `(?:${MONTH}\\.? (?:of )?)?(?:19|20)\\d\\d`, OPEN = "(?:now|today|the present|present|present day|currently|this year|right now)";
const SPAN = new RegExp(`(?:^|[,;]? \\(?)(?:from |between |for )?(${DAY}|${MONTH}) ?(?:to|until|till|through|and|-|–|—) ?(${DAY}|${OPEN})\\)?$`, "i"), SINCE = new RegExp(`(?:^|[,;]? \\(?)since (?:around )?(${DAY})\\)?$`, "i"), IN = new RegExp(`(?:^|[,;]? \\(?)(?:in |during |back in |class of |until )?(${DAY})\\)?$`, "i"), LONG = /(?:^|,? )for (?:about |almost |over )?((?:\d{1,2}|a|one|two|three|four|five|six|seven|eight|nine|ten) (?:years?|months?))$/i;
const dayOf = text => /^(?:now|today|the|present|currently|this|right)/i.test(text) ? "present" : text.replace(/\.? of /i, " ").replace(/^\p{L}/u, letter => letter.toUpperCase());
/** The time at the end of a sentence, and the sentence without it. */
export function takeWhen(text) {
  let hit; const cut = when => ({ text: text.slice(0, hit.index).replace(/[,\s]+$/, ""), when });
  if ((hit = SPAN.exec(text))) return cut(`${dayOf(hit[1])} – ${dayOf(hit[2])}`); if ((hit = SINCE.exec(text))) return cut(`${dayOf(hit[1])} – present`); if ((hit = IN.exec(text))) return cut(dayOf(hit[1])); if ((hit = LONG.exec(text))) return cut(hit[1].replace(/^(?:a|one) /i, "1 ").toLowerCase());
  // "I work at Target now": it still goes on.
  if ((hit = /(?<=\p{L}),? (?:right now|now|currently|at the moment)$/iu.exec(text))) return cut("present");
  return { text, when: "" };
}
const ending = when => /present/.test(when) ? 9999 : Number(when.match(/(?:19|20)\d\d/g)?.at(-1) ?? 0);

/* ---- The sentences ---- */
const FIELDS = { name: "name|full name", email: "e-?mail(?: address)?", phone: "(?:phone|cell|mobile|telephone)(?: number)?|number", place: "(?:home )?address|city|town|location", web: "website|web ?site|web address|site|linkedin(?: page| profile)?|portfolio", title: "job title|title|headline" }, fieldOf = word => Object.keys(FIELDS).find(field => new RegExp(`^(?:${FIELDS[field]})$`, "i").test(word)), WORDS = { name: "name", email: "email address", phone: "phone number", place: "address", web: "website", title: "title" };
const LINE = new RegExp(`^(?:(?:change|correct|update|set|put|add|make) )?(?:my|the) (${Object.values(FIELDS).join("|")})(?:'s| is| to|:| as)? (?:now )?(.+)$`, "i");
const NOT_AT = /^(?:home|night|nights|it|that|this|there|all|once|noon|work|the moment|my best|\d.*|him|her|me|you)$/i, ROLE = "(?:an? |the )?(?<role>[^,]{2,60}?)", AT = "(?<at>[^,]{2,70}?)";
const JOBS = [
  new RegExp(`^(?:add|put(?: in| down)?|include|enter|write(?: down)?) (?:(?:my|a|an|the|another) )?(?:(?:old|new|last|current|first|other|previous) )?(?:job|work|position|experience)(?: as ${ROLE})?(?:,|:)? (?:at|for|with) ${AT}(?:(?: as|,)(?: an?| the)? (?<role2>[^,]{2,60}))?$`, "i"),
  new RegExp(`^(?:i|we) (?:also )?(?:worked|work|have worked|'ve worked|used to work|have been working|'ve been working|am working|'m working)(?: there)?(?: as ${ROLE})? (?:at|for|with) ${AT}(?: as(?: an?| the)? (?<role2>[^,]{2,60}))?$`, "i"),
  new RegExp(`^i (?:was|am|'m|have been|'ve been|used to be) (?:also )?(?:an? |the )?(?<role>[^,]{2,60}?) (?:at|for|with) ${AT}$`, "i"),
  new RegExp(`^(?:add|put(?: in| down)?|include) (?:an? |the )?(?<role>[^,]{2,60}?) (?:at|for) ${AT}$`, "i"),
];
const PLACE_TO_LEARN = "[^,]*\\b(?:school|college|university|academy|institute|high|elementary|tech|polytechnic|seminary|conservatory|uni|community college)\\b[^,]*|(?:[A-Z]{3,5}|MIT)";
const SCHOOLS = [
  new RegExp(`^(?:add|put(?: in| down)?|include) (?:(?:my|a|the) )?(?:school|education|college|university|high school|degree|diploma)(?:,|:)? (?<what>)(?<at>.{2,90})$`, "i"),
  new RegExp(`^(?:i )?(?:also )?(?:graduated|graduate|got my diploma)(?: from| at)? (?<at>${PLACE_TO_LEARN})(?: with (?:an? |my )?(?<what>[^,]{2,80}))?$`, "i"),
  new RegExp(`^i (?:also )?(?:went to|attended|attend|go to|am at|'m at|finished|studied at) (?<at>${PLACE_TO_LEARN})(?: (?:for|and studied|studying|and got (?:an? |my )) ?(?<what>[^,]{2,80}))?$`, "i"),
  new RegExp(`^i (?:studied|study|am studying|'m studying|majored in) (?<what>[^,]{2,80}?) at (?<at>[^,]{2,80})$`, "i"),
  new RegExp(`^(?:i (?:also )?(?:have|got|earned|hold|did|'ve got|received)|add) (?:an? |my )?(?<what>[^,]*\\b(?:degree|diploma|ged|bachelor'?s?|master'?s?|associate'?s?|certificate|certification|license|phd|doctorate|mba|course)\\b[^,]*?)(?: (?:from|at) (?<at>[^,]{2,80}))?$`, "i"),
];
const LISTS = [["languages", /^(?:add|include|put) (.+?) (?:to|under|in|into) (?:my |the )?languages$/i], ["skills", /^(?:(?:add|include|put in|put|write|list)(?: the| my| these| some| a)? skills?(?: too)?|(?:my|the) skills (?:are|include)|skills?)(?::|,| like| such as)? (.+)$/i], ["skills", /^(?:add|include|put) (.+?) (?:as (?:an? |my )?(?:new )?skills?|(?:to|under|in|into) (?:my |the )?skills)$/i], ["skills", /^i(?:'m| am) (?:really |very |also |pretty )?(?:good|great|skilled|experienced|strong) (?:at|with|in) (.+)$/i],
  ["languages", /^(?:(?:add|include|put in|put)(?: the| my)? languages?|(?:my|the) languages (?:are|include)|languages?)(?::|,)? (.+)$/i], ["languages", /^i (?:also )?speak (.+)$/i]];
const ABOUT = /^(?:(?:add|write|put(?: in)?|use) )?(?:(?:a|an|my|the|this(?: as my)?) )?(?:summary|profile|about me|objective|introduction)(?: is)?(?::| that says| saying)? (.{8,})$/i, MORE = /^(?:and|also|plus|add|add also|include)[ :]+(.+)$/i;
const BACK = /^(?:undo|undo (?:that|it|this)|take (?:that|it) back|scratch that|put (?:it|that) back)$/i, OUT = /^(?:remove|delete|take out|take off|take|drop|erase|get rid of) (?:(?:my|the) )?(.+?)(?: (?:out|off|away))?$/i;
const TELL = /^(?:what(?:'s| is| do i have| have (?:i|we|you)(?: got)?)(?: written)?(?: (?:on|in))? (?:it|there|(?:my|the) (?:resume|cv))(?: so far| now)?|what(?:'s| is) (?:on|in) (?:it|there)(?: so far| now)?|read (?:it|(?:my|the) (?:resume|cv))(?: back)?(?: to me)?|what do we have(?: so far)?|what(?:'s| is) (?:still )?missing(?: (?:on|in|from) it)?|what else(?: do (?:you|we|i) need)?|what(?:'s| is) next)\??$/i;
const SAVE = /^(?:(?:save|download|export|print|store|turn|make|give me|send me)(?: (?:it|this|that|(?:my|the) (?:resume|cv)|a copy))?|i(?:'d like| want| need)(?: it)?)(?: (?:as|in|into|to|for))?(?: (?:a|an))?(?: (pdf|word|word document|word file|docx|document|file))?(?: file| format| document)?$/i, LOOK = /^(?:make it(?: look)?|use(?: the)?|change it to|change the (?:look|style|design|template) to|try(?: the)?|switch to(?: the)?|i (?:want|like) the)(?: more| a bit more)? (modern|classic|bold|strong)(?: (?:look|style|design|one|template))?$/i, SHOW = /^(?:show(?: me)?|open|let me see|see)(?: (?:it|that|my resume|the resume|the page))?$/i;
const DID = /^(?:there,? |at (?<at>[^,]{2,60}?),? )?(?:i|we) (?:also |mostly |mainly |usually )?(?!(?:'m|am|was|were|think|want|need|wanna|don'?t|didn'?t|love|like|hate|guess|mean|know|can'?t|have|had|would|will|could|should|feel|just|forgot|live|speak|went|got)\b)(?<did>\p{L}.+)$/iu, WORK = /^(?:\p{L}+(?:ed|ing)|ran|sold|led|kept|made|built|took|taught|drove|wrote|did|gave|held|cut|set|met|oversaw|brought|bought|found|won|grew)\b/iu;

/** "stocked shelves, trained new people and ran the register" as single lines */
function lines(text) { const said = flat(text).replace(/[.\s]+$/, ""); return (/[,;.]/.test(said) ? said.split(/\s*[,;.]\s*(?:and\s+)?/i).flatMap((one, at, all) => at === all.length - 1 ? one.split(/\s+and (?:i )?(?=\p{L}+(?:ed|ing)\b|ran |sold |led |kept |made |built |took |taught )/iu) : [one]) : said.split(/\s+and (?:i )?(?=\p{L}+(?:ed|ing)\b|ran |sold |led |kept |made |built |took |taught )/iu)).map(one => one.replace(/^i /i, "").trim()).filter(Boolean).map(capital); }

/**
 * What a sentence says about the resume, or null.
 * @param {object} resume what stands in it now
 * @param {{ list?: string, job?: number, ask?: string, last?: object, before?: object }|null} lately what her last answer about it was
 */
export function parseResumeTalk(content, resume, lately) {
  if (!Array.isArray(resume?.jobs)) return null;
  const raw = flat(content); if (!raw || raw.length > 900) return null; const named = NAMED.test(raw) || /\b(?:my|the) (?:r[ée]sum[ée]|cv)\b/i.test(raw) || !isEmpty(cleaned(resume)) && /^(?:please )?(?:add|put|include|take|remove|delete) .*\b(?:to|under|in|into|off|from|out of) my (?:skills|job skills|languages)\b[^a-z]*$/i.test(raw), here = lately ?? (named ? {} : null); if (!here) return null;
  // "At Target from 2019 to 2023 as a cashier" and "5 years as a nurse at City Hospital": the time goes to the end.
  const text = raw.replace(NAMED, "").replace(/ (?:from|off|out of) my (?:job )?(?:skills|languages)(?=[.! ]*$)/i, "").replace(START, "").replace(/^(?:add|put|write|say|include|mention)(?: down| in)? that (?=(?:i|i'm|i've|my)\b)/i, "").replace(END, "").replace(/^(i (?:also )?(?:worked|work|was|have worked|'ve worked) .*?),? ((?:from|since|between|in|for|during) (?=[^,]*(?:\d|years?|months?))[^,]{2,40}?) (as (?:an? |the )?[^,\d]{2,60})$/i, "$1 $3 $2").replace(/^(i (?:also )?(?:worked|have worked|'ve worked|was)) (?:for )?((?:\d{1,2}|an?|one|two|three|four|five|six|seven|eight|nine|ten) (?:years?|months?)) ((?:as|at|for|with|an?) .+)$/i, "$1 $3 for $2").trim(); if (!text) return null; let m;
  // "Start over" is no job title, and "delete my resume" no line on it.
  if (startsOver(text) && (named || lately)) return { do: "fresh" };
  if (BACK.test(text)) return here.before ? { do: "undo" } : null; if (TELL.test(text) || TELL.test(raw.replace(START, ""))) return { do: "tell", missing: /missing|else|next/i.test(text) }; if ((m = LOOK.exec(text))) return { do: "look", look: m[1].toLowerCase().replace("strong", "bold") }; if (SHOW.test(text)) return { do: "show" };
  if ((m = SAVE.exec(text)) && (m[1] || /^(?:save|download|export|print)/i.test(text))) return { do: "save", kind: /^(?:word|docx|document)/i.test(m[1] ?? "") ? "word" : "pdf" };
  if (/\?$/.test(raw) || /^(?:who|how|what|when|where|why|which|is|are|does|do|did|can|could|remind|set|play|call|open|tell|show|search|find|look|turn)\b/i.test(text)) return null;

  // Several of the lines at the top in one breath: "my email is … and my phone number is …".
  const parts = text.split(/(?:,| and|, and|\.) (?=(?:my|i live in|the) (?!skills))/i), rows = parts.map(part => lineOf(part, here)); if (rows.every(Boolean)) return { do: "lines", rows };
  for (const [list, shape] of LISTS) if ((m = shape.exec(text))) { const items = itemsOf(m[1]); if (items) return { do: "list", list, items }; }
  if ((m = ABOUT.exec(text))) return { do: "about", text: capital(m[1]) };

  const { text: rest, when } = takeWhen(text);
  for (const shape of SCHOOLS) if ((m = shape.exec(rest))) { let { what = "", at = "" } = m.groups; const cut = !what && /^(.*?),? (?:from|at) (.+)$|^(.+?), (.+)$/i.exec(at); if (cut && !new RegExp(`^(?:${PLACE_TO_LEARN})$`).test(at)) [what, at] = cut[1] ? [cut[1], cut[2]] : [cut[4], cut[3]]; if (!NOT_AT.test(at)) return { do: "school", what: capital(inCapitals(what.trim())), at: at ? title(at.replace(/^the /i, "")) : "", when }; }
  for (const shape of JOBS) if ((m = shape.exec(rest))) { const { at, role = m.groups.role2 ?? "" } = m.groups, plain = role || m.groups.role2 || ""; if (!NOT_AT.test(at) && !/\b(?:list|calendar|reminders?|cart)\b/i.test(at)) return { do: "job", role: capital(inCapitals(plain.trim())), at: workplace(at), when }; }

  // What she asked for just now.
  const job = resume.jobs[here.job];
  if (job && here.ask === "role" && !ORDER.test(text) && (m = /^(?:(?:i was|i am|i'm|it was|as|my (?:job|title|role) was) )?(?:an? |the )?([\p{L}][\p{L} '&/-]{2,50})$/iu.exec(text)) && m[1].split(" ").length < 6 && !/^(?:no|nope|nothing|skip|later|thanks|never mind|not now|yes|okay)\b/i.test(m[1])) return { do: "role", at: here.job, role: capital(m[1]) };
  if (job && !rest && when) return { do: "when", at: here.job, when };
  if (job && (m = /^(?:change (?:it|that|the dates?|the years?) to|it was|make it|no,?) ?(.*)$/i.exec(rest)) && !m[1] && when) return { do: "when", at: here.job, when };
  if ((m = /^(?:change|make) (?:my|the) (?:job|title|role|position)(?: (?:at|for) (.+?))? to (?:an? )?(.{2,60})$/i.exec(text))) { const at = m[1] ? resume.jobs.findIndex(one => same(one.at, m[1])) : here.job; if (resume.jobs[at]) return { do: "role", at, role: capital(m[2]) }; }
  if (!JUST_NOW.test(text) && !OWN_LIFE.test(text) && (m = DID.exec(text) ?? (here.ask === "did" && !ORDER.test(text) && WORK.test(text) ? { groups: { did: text } } : null))) { const at = m.groups.at ? resume.jobs.findIndex(one => same(one.at, m.groups.at)) : here.job; if (resume.jobs[at] && WORK.test(m.groups.did)) return { do: "did", at, lines: lines(m.groups.did) }; }
  if (here.list && (m = MORE.exec(raw.replace(END, "")))) { const items = itemsOf(m[1]); if (items) return { do: "list", list: here.list, items }; }
  if ((m = OUT.exec(text))) { const what = /^(?:it|that|this|that one)$/i.test(m[1]) ? here.last : find(resume, m[1]); return what ? { do: "out", what } : named ? { do: "nothing", name: m[1] } : null; }
  return null;
}
/** "Toledo Ohio" as Toledo, Ohio. */
const STATE = /(?<=\p{L}) (Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|(?<!West )Virginia|West Virginia|(?<!New )Washington|Wisconsin|Wyoming)$/u, townOf = text => text.replace(STATE, ", $1");
/** Told about oneself and no work on a resume: "I took too many pills", "I twisted my ankle", "I make 22 an hour", "I met my wife at work". */
export const OWN_LIFE = /[?/]|\b(?:my (?:\p{L}+ )?(?:wife|husband|girlfriend|boyfriend|ex|dog|cat|puppy|ankle|arm|hand|leg|foot|feet|head|back|neck|finger|thumb|toe|knee|elbow|shoulder|eye|ear|tooth|nose|lunch|dinner|breakfast|bills?|rent|taxes|mind|phone|password|social security|keys|wallet|meds|medicine)|pills?|doses?|too (?:much|many)|hurts?|ached?|bled|bleeding|swollen|infected|burned (?:my|myself)|swallowed|choked|relapsed|cheated|drank|slept|dream(?:ed|t)|threw up|passed out|fell|fainted|myself|too deep|used again|(?:took|taken) (?:an? (?:shower|bath|walk|break|look|whole|bunch|few|couple|benadryl|edible)|\d+|out a loan)|tylenol|advil|ibuprofen|aspirin|edible|melatonin|ran out|ran into|parked|burn(?:ed|t) the|(?:gained|lost) \d+|cried|smoked|vaped|stepped on|locked out|someone online|my life|netflix|by accident|everywhere|to bed|(?:oven|fridge|kettle|shower)|push-?ups|steps|miles|gave up|give up|got lost|beer|wine|a nap|(?:\d[\d,.]*k?|dollars|bucks) (?:an?|per|each|every) (?:hour|day|week|month|year)|\d+ miles|(?:a|per) month)\b/iu;
/** A word about the day, and not about a job: "I made dinner tonight". */
export const JUST_NOW = /\b(?:tonight|today|yesterday|this (?:morning|afternoon|evening)|last night|just now|a minute ago)\b/i;
/** What is to be done with the page, and not what was done in a job: "update my resume", "take off the waitress job". */
export const ORDER = /^(?:(?:add|delete|remove|undo|edit|update|correct|show|save|print|download|export|apply|look|e-?mail|move|spell)\b|(?:take (?:off|out|it|that|away)|put (?:it|that|my|me)|send (?:it|this|that)|make (?:it|this|me|my|the|an?)|change (?:it|that|this|my|the)|write (?:it|me|my|an? (?:cover|summary|letter|e-?mail|poem|story|note|text))|do (?:it|my|that)|start over|help me|go (?:back|on)|use (?:the|another)|build (?:my|a|me)|keep (?:it|that))\b|.*\b(?:my resume|cover letter)\b)/i;
function lineOf(part, here) {
  let m; const said = part.trim();
  if ((m = /^(?:my email(?: address)?(?: is|:)? )?([^\s@,]+@[^\s@,]+\.[^\s@,.]{2,})$/i.exec(said))) return { field: "email", value: m[1] };
  if ((m = /^i (?:live|am living|'m living|am based|'m based) in (.{2,80})$/i.exec(said))) return { field: "place", value: townOf(title(m[1])) };
  if ((m = /^(?:i'm|i am) (?:applying|looking) for (?:an? |the )?(.{2,60}?)(?: (?:job|position|role))$/i.exec(said))) return { field: "title", value: capital(m[1]) };
  if ((m = LINE.exec(said))) {
    const field = fieldOf(m[1]); let value = m[2].trim().replace(/^(?:called|named) /i, ""); if (/^(?:is|was|not|the same|at|in|on|very|so|too|right|wrong|missing)\b/i.test(value)) return null;
    if (field === "email" && !/^\S+@\S+\.\S{2,}$/.test(value = value.replace(/ at /i, "@").replace(/ dot /gi, ".").replace(/\s+/g, ""))) return null; if (field === "phone" && value.replace(/\D/g, "").length < 7) return null; if (field === "web" && !/\w\.\w/.test(value)) return null;
    if (field === "name" && (value.split(" ").length > 5 || /\d/.test(value))) return null; return { field, value: field === "name" || field === "place" ? title(value) : field === "title" ? capital(value) : value };
  }
  // "I'm mike and I worked at ...": typed small, and a name people have.
  if ((m = /^(?:i'm|i am) (\p{L}[\p{L}'-]+(?: \p{L}[\p{L}'-]+){0,2})$/iu.exec(said)) && isFirstName(m[1].split(" ")[0]) && m[1].split(" ").length < 3) return { field: "name", value: title(m[1]) };
  return here.ask === "name" && (m = /^(?:i'm |i am |it's )?(\p{L}[\p{L}'.-]+(?: \p{L}[\p{L}'.-]*){0,3})$/iu.exec(said)) && (/^\p{Lu}/u.test(m[1])) ? { field: "name", value: title(m[1]) } : null;
}
function itemsOf(text) { const items = apart(text).map(one => one.replace(/^(?:an? |the |some |my )/i, "")).filter(one => one.length > 1 && one.length < 60); return items.length && items.length < 25 && !items.some(one => /^(?:to|that|it|this|not|i|you|we)\b/i.test(one)) ? items.map(one => capital(one)) : null; }
const entries = text => String(text ?? "").split(/[\n,;]+/).map(flat).filter(Boolean);
/** What is meant by "Excel", "the Target job" or "my phone number". */
function find(resume, said) {
  const word = flat(said).replace(/^(?:my|the) /i, ""), bare = word.replace(/ (?:job|position|one|skill|school|language)$/i, ""), field = fieldOf(word);
  for (const list of ["skills", "languages"]) { const hit = entries(resume[list]).find(one => same(one, bare)); if (hit) return { list, value: hit }; }
  for (const [list, keys] of [["jobs", ["at", "role"]], ["schools", ["at", "what"]]]) { const hits = resume[list].filter(one => keys.some(key => one[key] && same(one[key], bare))); if (hits.length === 1) return { list, at: resume[list].indexOf(hits[0]) }; }
  if (/^(?:summary|profile|about me)$/i.test(word) && resume.about) return { field: "about" }; return field && resume[field] ? { field } : null;
}

/* ---- Doing it ---- */
/** A job in one line: "Cashier at Target, 2019 – 2023", "Babysitter for neighbors". */
export const jobLine = one => (/^for /i.test(one.at) ? [one.role, one.role ? one.at.replace(/^F/, "f") : one.at].filter(Boolean).join(" ") : [one.role, one.at].filter(Boolean).join(" at ")) + (one.when && !one.role && !one.at ? one.when : "") + (one.when && (one.role || one.at) ? `, ${one.when}` : ""), schoolLine = one => [one.what, one.at].filter(Boolean).join(", ") + (one.when ? `, ${one.when}` : "");
const written = one => Object.values(one).some(value => value.trim());
/** A job that still goes on stands above those that are over. @returns the jobs, and where this one stands now */
export function lifted(jobs, at) { const on = one => /present/.test(one.when), over = jobs.findIndex(one => written(one) && !on(one)); return on(jobs[at]) && over >= 0 && over < at ? [[...jobs.slice(0, over), jobs[at], ...jobs.slice(over).filter(one => one !== jobs[at])], over] : [jobs, at]; }
/** Newest first, as a resume is read; an empty card gives way. @returns the list and where the new one stands */
function placeIn(list, one) { const kept = list.filter(written), end = ending(one.when), at = end ? kept.findIndex(each => ending(each.when) && ending(each.when) < end) : -1, spot = at < 0 ? kept.length : at; return [[...kept.slice(0, spot), one, ...kept.slice(spot)], spot]; }

/**
 * @param store createResume()'s
 * @returns {{ text: string, open?: boolean, save?: string, lately: object }}
 */
export function answerResumeTalk(wish, store, { owner = "", lately = null } = {}) {
  const was = store.now, base = !was.name.trim() && owner && wish.do !== "undo" ? { ...was, name: owner } : was; let kept = true;
  const keep = next => { kept = store.keep({ ...base, ...next }); }, told = (text, more = {}) => ({ text: kept ? text : `${text} There is no room to keep it. Save it as a file before you close Athena.`, lately: { ...(store.now === was ? {} : { before: was }), ...more } });
  /** What is still missing on one job, as one question at a time. */
  const next = (at, job) => !job.role ? [" What was your job there?", "role"] : !job.did.trim() ? [" What did you do there? Say it in your own words.", "did"] : ["", ""];
  switch (wish.do) {
    case "fresh": if (isEmpty(was)) return { text: "Your resume is empty already.", lately: {} }; store.keep({ look: was.look, jobs: [newJob()], schools: [newSchool()] }); return { text: "Your resume is empty again. Say “undo that” to have it back.", lately: { before: was } };
    case "undo": store.keep(lately.before); return { text: "Taken back.", lately: {} };
    case "show": return { ...told(isEmpty(was) ? "Here is your resume page." : "Here is your resume, as it stands."), open: true };
    case "save": { if (!base.name.trim()) return told("First your name. What should stand at the top?", { ask: "name", then: wish.kind }); if (isEmpty({ ...base, name: "" })) return told("There is only your name on it so far. Tell me where you worked, for example “I was a cashier at Target from 2019 to 2023”."); if (base !== was) keep({}); return { ...told(`Here it is as a ${wish.kind === "pdf" ? "PDF" : "Word file"}. Read it once before you send it.`), open: true, save: wish.kind }; }
    case "look": keep({ look: wish.look }); return { ...told(`It has the ${wish.look === "bold" ? "strong" : wish.look} look now.`), open: true };
    case "tell": {
      // A long one is read on its page; here stands what it holds.
      const { jobs, schools } = was, long = jobs.reduce((sum, { did }) => sum + did.length, 0) > 900, filled = jobs.filter(written), learned = schools.filter(written), missing = [!was.name.trim() && "your name", !was.phone.trim() && !was.email.trim() && "a phone number or an email address", !filled.length && "a job", !learned.length && "your school", !was.skills.trim() && "skills"].filter(Boolean);
      if (wish.missing && !isEmpty(was)) return told(missing.length ? `Still missing: ${listed(missing)}.` : "Nothing a resume needs is missing. Read it once, then say “save it as a PDF”.", { ask: was.name.trim() ? "" : "name" });
      if (isEmpty(was)) return told("Your resume is still empty. Tell me your name, where you worked and what you can do, one sentence at a time."); const rows = [[was.name, was.title].filter(Boolean).join(", "), [was.email, was.phone, was.place, was.web].filter(Boolean).join(", "), ...filled.map(one => `${jobLine(one)}${one.did.trim() && !long ? `: ${points(one.did).map(point => /[.!?]$/.test(point) ? point : `${point},`).join(" ").replace(/,$/, "")}` : ""}`), ...learned.map(schoolLine), was.skills && `Skills: ${entries(was.skills).join(", ")}`, was.languages && `Languages: ${entries(was.languages).join(", ")}`].filter(Boolean);
      return told(`On your resume:\n\n${rows.map(row => `- ${row}`).join("\n")}${long ? "\n\nWhat you did at each job is on the page. Say “open my resume” to see it." : ""}${missing.length ? `\n\nStill missing: ${listed(missing)}.` : ""}`, { ask: was.name.trim() ? "" : "name" });
    }
    case "lines": { keep(Object.fromEntries(wish.rows.map(({ field, value }) => [field, value]))); if (lately?.then && store.now.name) return answerResumeTalk({ do: "save", kind: lately.then }, store); return told(wish.rows.length > 1 ? `On your resume now: ${listed(wish.rows.map(({ field }) => store.now[field]))}.` : `Your ${WORDS[wish.rows[0].field]} on your resume: ${store.now[wish.rows[0].field]}.`, { last: { field: wish.rows.at(-1).field } }); }
    case "about": keep({ about: wish.text }); return told("That stands at the top of your resume now, as your profile.", { last: { field: "about" } });
    case "list": { const had = entries(base[wish.list]), fresh = wish.items.filter(one => !had.some(each => same(each, one))), all = [...had, ...fresh].join(", "); if (!fresh.length) return told(`${listed(wish.items)} ${wish.items.length === 1 ? "is" : "are"} on your resume already.`, { list: wish.list }); if (all.length > LIMITS.list) return told(`There is no more room under ${capital(wish.list)}. Take something out first.`, { list: wish.list }); keep({ [wish.list]: all }); return told(`Under ${capital(wish.list)}: ${all}.`, { list: wish.list, last: { list: wish.list, value: fresh.at(-1) } }); }
    case "job": {
      const { role, at, when } = wish, open = base.jobs.findIndex(one => same(one.at, at) && (!one.role || !role || same(one.role, role)) && (!one.when || !when || one.when === when || /^\d{1,2} (?:years?|months?)$/.test(one.when)));
      if (open >= 0) { const one = { ...base.jobs[open], ...(role && { role }), ...(when && { when }) }; keep({ jobs: base.jobs.map((each, nr) => nr === open ? one : each) }); const [more, ask] = next(open, one); return told(`On your resume now: ${jobLine(one)}.${more}`, { job: open, ask, last: { list: "jobs", at: open } }); }
      if (base.jobs.filter(written).length >= LIMITS.jobs) return told(`A resume here holds ${LIMITS.jobs} jobs. Take one out first.`); const one = { ...newJob(), role, at, when }, [jobs, spot] = lifted(...placeIn(base.jobs, one)); keep({ jobs }); const [more, ask] = next(spot, one); return told(`On your resume now: ${jobLine(one)}.${more}`, { job: spot, ask, last: { list: "jobs", at: spot } });
    }
    case "role": case "when": { const one = { ...base.jobs[wish.at], [wish.do]: wish[wish.do] }, [jobs, spot] = lifted(base.jobs.map((each, nr) => nr === wish.at ? one : each), wish.at); keep({ jobs }); const [more, ask] = next(spot, one); return told(`On your resume now: ${jobLine(one)}.${more}`, { job: spot, ask, last: { list: "jobs", at: spot } }); }
    case "did": { const one = base.jobs[wish.at], did = [...points(one.did), ...wish.lines].join("\n"); if (did.length > LIMITS.did) return told("There is no more room under that job."); keep({ jobs: base.jobs.map((each, nr) => nr === wish.at ? { ...one, did } : each) }); return told(`Under ${/^for /i.test(one.at) && one.role || one.at || one.role}: ${points(did).join(", ")}. On the page, “Word it better” polishes it.`, { job: wish.at, ask: "did", last: { list: "jobs", at: wish.at } }); }
    case "school": { const one = { ...newSchool(), what: wish.what, at: wish.at, when: wish.when }, open = base.schools.findIndex(each => each.at && same(each.at, one.at) && (!each.what || !one.what || same(each.what, one.what))); if (open >= 0) { const whole = { ...base.schools[open], ...(one.what && { what: one.what }), ...(one.when && { when: one.when }) }; keep({ schools: base.schools.map((each, nr) => nr === open ? whole : each) }); return told(`On your resume now: ${schoolLine(whole)}.`, { last: { list: "schools", at: open } }); } if (base.schools.filter(written).length >= LIMITS.schools) return told(`A resume here holds ${LIMITS.schools} schools. Take one out first.`); const [schools, spot] = placeIn(base.schools, one); keep({ schools }); return told(`On your resume now: ${schoolLine(one)}.`, { last: { list: "schools", at: spot } }); }
    case "nothing": return told(`I found no ${wish.name} on your resume.`);
    case "out": { const { list, field, at, value } = wish.what; if (field) { keep({ [field]: "" }); return told(`Your ${WORDS[field] ?? "profile"} is off your resume.`); } if (value) { keep({ [list]: entries(base[list]).filter(one => !same(one, value)).join(", ") }); return told(`${value} is off your resume.`, { list }); } const gone = base[list][at]; if (!gone) return told("That is not on your resume any more."); keep({ [list]: base[list].filter((_, nr) => nr !== at) }); return told(`${list === "jobs" ? jobLine(gone) : schoolLine(gone)}: that is off your resume.`); }
  }
  return told("");
}

/** RESUME-TOLD-1: everything told with the wish itself: "my name is Ana Lopez, I worked at Target from 2019 to 2023 and I speak Spanish". What fits nowhere is said back, never lost quietly. */
const factsIn = facts => flat(facts).replace(/[.!\s]+$/, "").split(/(?:[,;]|[.!](?= ))?\s+(?:and |also |then )*(?=(?:i|i'm|i've|my|we) )|[.;!] +/i).map(part => part.replace(/^(?:and|also|then) /i, "").trim()).filter(Boolean), TOLD = ["lines", "about", "list", "job", "role", "when", "did", "school"];
/** Whether anything in these words belongs on a resume. */
/** "How long did I work at the food bank", "what's the phone number on my resume": read off it, or null. */
const ON_IT = new RegExp(`^(?:what(?:'s| is)?|which) (?:the |my )?(${Object.values(FIELDS).join("|")})(?: (?:is|do i have))?(?: (?:on|in))? (?:my|the) (?:r[ée]sum[ée]|cv)$`, "i"), AT_WORK = /^(how long|when|from when|what years?) (?:did i work|was i|have i (?:been|worked)|did i start|did i leave) (?:(?:working |employed )?(?:at|for|with) )?(?:the )?(.{3,60})$/i, WORK_AS = /^what (?:was|is) my (?:job|job title|title|role|position) at (?:the )?(.{3,60})$/i;
export function askResume(content, resume) {
  if (!Array.isArray(resume?.jobs)) return null; const text = flat(content).replace(START, "").replace(END, "").replace(/\?$/, ""); let m;
  if ((m = ON_IT.exec(text))) { const field = Object.keys(FIELDS).find(key => new RegExp(`^(?:${FIELDS[key]})$`, "i").test(m[1])), value = resume[field]?.trim(); return value ? `Your resume says ${value}.` : `There is no ${m[1].toLowerCase()} on your resume yet.`; }
  const asked = (m = AT_WORK.exec(text))?.[2] ?? (m = WORK_AS.exec(text))?.[1]; if (!asked) return null; const fits = one => one.at.trim() && ` ${flat(one.at).toLowerCase()} `.replace(/[^\p{L}\d]+/gu, " ").includes(` ${asked.toLowerCase().replace(/[^\p{L}\d]+/gu, " ").trim()} `), jobs = resume.jobs.filter(fits); if (!jobs.length) return null;
  const long = ({ when }) => { const [from, to = /present/i.test(when) ? String(new Date().getFullYear()) : ""] = when.match(/(?:19|20)\d\d/g) ?? []; return from && to && to > from ? `about ${to - from} year${to - from === 1 ? "" : "s"}` : ""; };
  const rows = jobs.map(one => [jobLine(one), /^how long/i.test(text) && long(one)].filter(Boolean).join(", ")); return rows.length > 1 ? `On your resume:\n\n${rows.map(row => `- ${row}`).join("\n")}` : `On your resume: ${rows[0]}.`;
}
export const tellsResume = facts => factsIn(facts).some(part => TOLD.includes(parseResumeTalk(part, { jobs: [], schools: [] }, {})?.do));
export function tellResume(facts, store, { owner = "" } = {}) {
  const parts = factsIn(facts), lost = [], was = store.now; let lately = {}, done = 0;
  for (const part of parts) { const wish = parseResumeTalk(part, store.now, lately); if (!wish || !TOLD.includes(wish.do)) { lost.push(part); continue; } lately = answerResumeTalk(wish, store, { owner, lately }).lately; done++; }
  if (!done) return null; const told = answerResumeTalk({ do: "tell" }, store, { owner, lately });
  return { text: `${told.text}${lost.length ? `\n\nI did not know where this goes: “${lost.join("”, “")}”. Write it on the page, or tell me another way.` : ""}`, lately: { ...lately, before: store.now === was ? undefined : was } };
}
