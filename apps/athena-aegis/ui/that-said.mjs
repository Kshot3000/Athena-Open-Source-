/**
 * THAT-SAID-1: "I weigh 182 pounds", and then "log that". "I need to call the
 * bank tomorrow", and then "remind me of that at 9", which made a reminder
 * called "that". The second sentence names a tool, and the thing stands in the
 * one before it. Here both become the one sentence the tool already knows.
 * What is only told is still never kept by itself: the owner says so.
 */
import { RegExp } from "./kept-pattern.mjs";
import { parseCalendarAsk } from "./calendar-talk.mjs";
import { partySum } from "./party-sums.mjs";
import { moreSaid } from "./that-said-more.mjs";
import { plainOrder } from "./run-up.mjs";
import { parseTrackRequest } from "./track-words.mjs";

const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!\s]+$/, "");
const IT = "(?:that|it|this|those|these|them)", LEAD = /^(?:(?:yes|yeah|yep|sure|ok|okay|and|so|oh|well|please|now|then|great|can you|could you|would you|will you|go ahead and|just|athena),? )+/i, TAIL = /(?:,? (?:please|thanks|thank you|for me|athena))+$/i;
const bare = text => flat(text).replace(LEAD, "").replace(TAIL, "").replace(/\?$/, "");
const rule = words => new RegExp(`^(?:${words})$`, "i");

const LOG = rule(`(?:log|write|note|jot|track|record|mark|put|keep track of) ${IT}(?: down)?(?: (?:in|on|under|to) (?:my )?(?:log|keep track|tracker|weight|sleep)(?: log)?)?`);
const WEIGH = /^(?:(?:this morning|today|yesterday),? )?(?:i (?:weigh(?:ed)?|am|was)|i'm|my weight (?:is|was)|i (?:weigh(?:ed)? in at|am down to|got down to))(?: myself at)?(?: (?:about|around|only|now|down to|up to|exactly|at))* (\d{2,3}(?:\.\d)?) ?(pounds?|lbs?|kilos?|kgs?|kilograms?)?\b/i;
const SLEPT = /^(?:last night )?i (?:only |just )?(?:slept|got|had)(?: for| about| around| only| maybe| like)* ((?:\d{1,2}(?:\.\d)?|\w+)(?: and a half)?)( hours?)(?: of sleep)?(?: last night| tonight)?$/i;

const BILL = rule(`(?:add|put|keep|save|track|write|note|log) ${IT}(?: down)? (?:to|in|on|under|with|into) (?:my |the |our )?(?:bills?|subscriptions?|expenses)(?: list)?`);
const PRICE = "[$€£]?\\d[\\d,]*(?:\\.\\d{1,2})?(?: ?(?:dollars?|bucks?|euros?|pounds?))?", EACH = "(?: (?:a|per|each|every) (?:month|week|year|quarter)| monthly| weekly| yearly| (?:every|each) (?:\\d{1,2}|two|three|six) (?:weeks|months))", DUE = "(?:,? (?:and )?(?:it's |it is |is )?(?:due )?(?:on |every |by )?the (?:\\d{1,2}(?:st|nd|rd|th)|first|last|fifteenth)(?: of (?:the|every|each) month)?)?";
const COSTS = [[new RegExp(`^(?:my |our |the )?(.{2,40}?)(?: bill| payment| subscription)?(?:'s| is| costs?(?: me| us)?| runs(?: me| us)?| went up to| is now) (${PRICE}${EACH}?${DUE})$`, "i"), 1, 2], [new RegExp(`^(?:i|we)(?:'m| am| are)? pay(?:ing)? (${PRICE}${EACH}?) (?:for|on|to) (?:my |our |the )?(.{2,40}?)$`, "i"), 2, 1], [new RegExp(`^(?:i|we)(?:'m| am| are)? pay(?:ing)? (?:my |our |the )?(.{2,40}?) (${PRICE}${EACH}${DUE})$`, "i"), 1, 2]];

const LIST = new RegExp(`^(?:add|put|write) ${IT}(?: down)? (?:to|on|in) (?:my |the |our |a )?((?:shopping|grocery|groceries|to[- ]?do|todo|chores?) ?)?list$`, "i");
const DUTY = /^(?:i|we)(?:'ve| have)? (?:really |still |also )*(?:need to|have to|got to|gotta|must|should|ought to|want to|better|can't forget to|mustn't forget to|have got to) (.{3,80})$/i, LACK = /^(?:i|we)(?:'re| are| am|'m)? (?:really |still |also |almost |nearly )*(?:out of|need|needs|running low on|low on|could use|ran out of) (?!to\b)(.{2,80}?)(?: too| again)?$/i;

const CALENDAR = rule(`(?:add|put|write|save|enter|mark) ${IT}(?: down)? (?:to|on|in|into) (?:my |the |our )?calendar`), TURNS = /^(my |our )?(.{2,30}?)(?:'s| is| are| will be)? (?:turning|turns|gonna be|going to be) (\d{1,3})(?: years old)? (on .{3,30}|next \w+|tomorrow|this \w+)$/i;
const MOVED = /^(?:my |our |the )?(.{2,40}?)(?:'s| is| was| got| has been| has| been)+ (?:moved|changed|pushed(?: back)?|rescheduled|switched|shifted|postponed|scheduled|set)(?: up)? (?:to|for|until) (.{3,40})$/i;

const REMIND = /^remind me(?: (?:of|about|to do) (?:that|it|this)| (?:that|it))?(?: ((?:(?:on|at|in|by|this|next|tomorrow|tonight|today|every|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b).{0,40}))?$/i, DAY = /\b(?:today|tonight|tomorrow(?: (?:morning|afternoon|evening|night))?|(?:on |next |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|this (?:morning|afternoon|evening|weekend)|next week|on the \d{1,2}(?:st|nd|rd|th)|(?:on )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(?:st|nd|rd|th)?)\b/i, ONLY_HOUR = /^(?:at|by) (?:\d{1,2}(?::\d{2})?(?: ?[ap]\.?m\.?)?|noon|midnight)$/i;
const OWE = /^i (?:still )?owe (?!(?:you|an?|the)\b)(.{2,40}?) ([$€£]?\d[\d.,]*(?: ?(?:dollars?|bucks?|euros?|pounds?))?)(?: for .{2,40})?$/i;

const DATE = /\b(?:on |by |until |from )?((?:the )?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?) \d{1,2}(?:st|nd|rd|th)?(?:,? \d{4})?|the \d{1,2}(?:st|nd|rd|th)(?: of [a-z]+)?|\d{1,2}(?:st|nd|rd|th)? (?:of )?(?:january|february|march|april|june|july|august|september|october|november|december)|next (?:mon|tues|wednes|thurs|fri|satur|sun)day|christmas|thanksgiving|halloween|easter|new year's(?: eve| day)?)\b/i;
const UNTIL = /^(?:how (many (?:days|weeks|months|sleeps)|long|far) (?:(?:is|are) (?:that|it|there)(?: (?:until|till|to) (?:then|that))?|(?:do i have )?(?:until|till|to|before) (?:then|that|it)|away is (?:that|it)|(?:is )?left|from (?:now|today)(?: is (?:that|it))?|off is (?:that|it))|(what day(?: of the week)?|when exactly) is (?:that|it)|(what day(?: of the week)?) does (?:that|it) fall on)$/i;
const BORN = /^(?:i was|i'm|i am) born (?:in|on) (.{2,30})$/i, MY_AGE = /^(?:so )?how old (?:am i|does that make me|is that|would that make me)(?: now| today| then)?$/i;
const THEIR_BIRTH = /^(?:my |our )?(.{2,30}?) was born (?:in|on) (.{2,30})$/i, THEIR_AGE = /^(?:so )?how old (?:is|are|does that make|would that make) (?:he|she|they|him|her|them|that)(?: now| today| then)?$/i;
const HEIGHT = /\b(?:i'm|i am|my height is|and)(?: about| around)? ((?:\d (?:foot|feet|ft|')(?: ?\d{1,2}(?: ?(?:inches|in|"))?)?)|\d{3} ?cm|1[.,]\d{2} ?m(?:eters)?)/i, BMI = /^(?:what(?:'s| is| would be)|calculate|work out|figure out|tell me) my bmi(?: then| now)?(?:,? (?:(?:if|and|when) )?(?:i'm|i am|my height is) .{2,24})?$/i;
const BIRTHDAY = /^(?:(my|our) )?(.{2,30}?)(?:'s|s') (birthday|b-?day|anniversary|graduation|wedding) is (?:on )?(.{3,30})$/i, BEFORE = /^remind me ((?:an? |one |two |three |\d{1,2} |a few |a couple of )?(?:days?|weeks?|months?)|the day|the week) (?:before|ahead of|in advance of)(?: (?:(?:her|his|their|that|the|my [a-z]+(?:'s)?|[a-z]+'s)(?: (birthday|b-?day|anniversary|graduation|wedding))?|then))?$/i;

// THAT-SAID-2: an ordinary day, told over several sentences: a day after a day, a bill, a pill, a walk, a packing list.
const DAYS = "(?:today|tonight|tomorrow(?: (?:morning|afternoon|evening|night))?|the day after tomorrow|(?:this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:this|next) (?:week|weekend|month)|yesterday|last (?:week|weekend|month))", DAY_NEXT = new RegExp(`^(?:(?:what|how) about|and|and (?:what|how) about|and (?:for|on)|(?:so )?what(?:'s| is)(?: on)?) (?:for |on )?(${DAYS})$`, "i");
const SPENT = /^(?:Written down: [$€£]|Changed to [$€£]|Nothing is written down yet about spending|[$€£][\d.,]+ (?:today|yesterday|this|last|in)\b)/, HOW_MUCH = new RegExp(`^(?:how much (?:is|was|does|did) (?:that|it)(?: (?:come to|make|add up to|all together|altogether))?|what(?:'s| is| does) (?:that|the total|my total)(?: (?:come to|make|add up to))?)(?: (?:for )?(today|yesterday|this week|this month|this year|last week|last month))?(?: so far| in total| altogether| all together)?$`, "i");
const BILLED = /^(?:(.{1,60}?) is one of your bills already|Added to your bills: (.{1,60}?), [$€£]|Paid: (.{1,60}?), [$€£]|(.{1,60}?), [$€£][\d.,]+,? (?:is|was) due )/, IT_DUE = /^(?:when(?:'s| is) (?:it|that|that one)(?: (?:due|due again|next due))|when do i (?:have to |need to )?pay (?:it|that)|when(?:'s| is) (?:the )?(?:next one|next payment)(?: due)?)$/i, PAID_IT = /^(?:i(?:'ve| have)? (?:just |already )?paid (?:it|that)(?: (?:today|already|just now))?|mark (?:it|that) (?:as )?paid|(?:it|that)(?:'s| is| was| has been) paid(?: already)?|paid (?:it|that))$/i;
const MEDS = /\b(?:took|take|taken|had|have) (my (?:[a-z]+ ){0,3}?(?:pills?|meds|medicines?|medications?|vitamins?|tablets?|antibiotics?|insulin|inhaler|iron|melatonin|supplements?|drops))\b/i, TOOK = /^(?:when did i (?:last )?(?:take|have) (?:it|that|them|those|one)(?: last)?|(?:did|have) i (?:already )?(?:take|taken|took|have|had) (?:it|that|them|those)(?: (?:today|already|yet|this morning))*|when was the last (?:time|one))$/i;
const PRESSURE = /^(?:(?:log|write down) )?(?:my |the |his |her |(?:my )?[a-z]+'s )?(?:blood pressure|bp)(?: reading)?(?: (?:is|was|just now|today|this morning|came out at|reads?|at))* (\d{2,3}) ?(?:over|\/) ?(\d{2,3})\b/i, SUGAR = /^(?:my |the )?(?:blood sugar|blood glucose|glucose)(?: level)?(?: (?:is|was|just now|today|this morning|at))* (\d{1,3}(?:\.\d)?)(?: ?(mg\/?dl|mmol(?:\/l)?))?(?:,? (?:today|this (?:morning|afternoon|evening)|just now|before (?:breakfast|lunch|dinner)|after (?:breakfast|lunch|dinner)))?$/i;
const FINE = /^(?:is (?:that|it|this) (?:ok|okay|good|bad|normal|high|low|too high|too low|fine|healthy|dangerous|a problem)(?: for me)?|should i (?:be worried|worry)(?: about (?:that|it))?|what does (?:that|it) mean)$/i, LAST_TIME = /^(?:what (?:was|were) (?:it|that|they|my last one|the last one)(?: (?:last time|before(?: that)?|the last time|last week|yesterday))|(?:and )?(?:the )?last time|show me the (?:others|last ones|other ones))$/i;
const WALK = /\bwalk(?:ed|ing)?(?: for| about| around| a| like)* ((?:\d+(?:\.\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten)(?: and a half)?) ?(miles?|km|kilomet(?:er|re)s?)\b/i, BURNS = /^how many calories (?:is|was|are|did|does|do|would) (?:that|it|i|this)(?: (?:burn|use|burned|burnt))?(?: (?:with|doing) (?:that|it))?$|^(?:what|how much) did (?:that|i) burn$/i;
const COST = /^(?:the |my |our )?(.{2,40}?) (?:was|were|cost(?: me| us)?|came to) ([$€£] ?\d[\d,]*(?:\.\d{1,2})?|\d[\d,]*(?:\.\d{1,2})? ?(?:dollars?|bucks?|euros?))$/i;
const AS_LIST = /^(?:(?:put|add|write|save) (?:that|it|this|those|these|them|all (?:that|of that|of it|of those))(?: all)?(?: down)? (?:on|to|in|into|as) a (?:new )?(?:check)?list|(?:make|create|write|give)(?: me)? a (?:check)?list (?:of|from|out of|with) (?:that|it|this|those|these|them|all (?:that|of that|of it))|(?:turn|make) (?:that|it|this|those) into a (?:check)?list)$/i;
const AS_WELL = /^remind me to (.{3,100}?),? (?:too|as well|also)$/i, AT_THAT = /^I will remind you ((?:today|tonight|tomorrow|on [A-Z][\w ,]{3,30}?) at \d{1,2}(?::\d{2})? ?[ap]m)\b/;
const ERRAND = /^remind me (?:about|of) (?:it|that|this)(?: (.{2,40}))?$/i, NOTED = /^(?:(?:take|make|write|add) (?:a )?note(?: down)?(?: that|:|,)? |note(?: down)?(?: that|:|,)? |remember(?: that|:|,)? |write down(?: that|:)? )/i, NO_NEWS = /^(?:what|when|where|who|why|how|which|is|are|am|do|does|did|can|could|would|will|should|tell|show|give|play|open|set|make|add|put|start|stop|turn|read|find|search|remind|cancel|delete|draw|write|create|design|explain|describe|translate|calculate|convert|help|plan|suggest|recommend|compare|summari[sz]e|spell|define|pick|choose|sing|log|i (?:feel|love|hate|think|like)|i'm|thanks?|no|yes)\b/i;
const PLAN = [[/^(?:i|we)(?:'m|'re| am| are) (?:having|inviting|hosting) (.{2,50}?)(?: (?:over|coming))+ for (?:a |an )?(\w+(?: \w+)?)$/i, m => `${m[2]} with ${m[1]}`], [/^(?:i|we)(?:'m|'re| am| are) (?:having|hosting|throwing|going to|attending) (?:an? |the )?(?!to\b)(.{3,50})$/i, m => m[1]], [/^(?:i|we)(?:'m|'re| am| are) ((?:meeting|seeing|visiting|flying|driving) .{2,50})$/i, m => m[1]], [/^(?:i|we)(?:'ve| have)? (?:got|have) (?:an? |my |the )?(?!to\b|been\b)(.{3,50})$/i, m => m[1]], [/^(?:my |our |the )?(.{3,40}?)(?:'s| is| are)$/i, m => m[1]]];
const PLAN_DAY = /\b(?:on |this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day(?: (?:morning|afternoon|evening|night))?\b|\b(?:tomorrow|today|tonight)(?: (?:morning|afternoon|evening|night))?\b|\b(?:on )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(?:st|nd|rd|th)?\b/i, PLAN_HOUR = /\b(?:at )(?:\d{1,2}(?::\d{2})?(?: ?[ap]\.?m\b\.?)?|noon|midnight)|\b\d{1,2}(?::\d{2})? ?[ap]m\b/i, ON_CALENDAR = new RegExp(`^(?:add|put|write|save|enter|mark) ${IT}(?: down)? (?:to|on|in|into) (?:my |the |our )?calendar(?: (?:for )?(.{2,40}))?$`, "i");
const DAY_BEFORE = /^(remind me to .{3,80}? (?:the )?(?:day|night|evening|(?:two|2|three|3|four|4|five|5) days|a week)) before$/i;
const PEOPLE = /\b(\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty) (?:people|guests|friends|adults|kids|of us|folks|relatives)\b/i, NEEDED = /^how (?:much|many) ((?!more\b|time\b|money\b|days\b|does\b|is\b|do\b)[a-z][a-z ]{2,30}?)(?: (?:do|should|would|will) (?:i|we)(?: \w+)?|(?: is| are)? needed| for (?:that|them|it|everyone|everybody|that many(?: people)?))*$/i;
const ROOM = /\b(\d{1,3}(?:\.\d)?) ?(?:by|x|×) ?(\d{1,3}(?:\.\d)?)\b(?! ?(?:x|by|×) ?\d)(?: ?(?:foot|feet|ft|meters?|m)\b)?/i, FOR_ROOM = /^(how (?:much|many) (?:gallons of |boxes of )?(?:paint|primer|flooring|carpet|wallpaper|drywall|tiles?|trim|baseboard|laminate|hardwood|mulch|gravel|concrete|sod)\b.*?)(?: (?:for|in|to cover|to paint)? ?(?:it|that|this|there|that room|the room|this room))?$/i;
const EACH_AT = /^(?:(?:and|so) )?(?:how much (?:is|does|would|will) (?:that|it)(?: be| cost| come to)?|what(?:'s| is| does) (?:that|it)(?: cost| come to)?|(?:that|it)(?:'s| is)?)?(?: ?(?:at|if (?:it|a \w+|one)(?:'s| is| costs?)))? ?\$?(\d{1,4}(?:\.\d{1,2})?)(?: dollars| bucks)? (?:a|an|per|each|for a|for one) ?(\w+)?$/i, MANY = /^(?:About |That is |You need )?(?:about )?(\d{1,4}) ([a-z]+(?: [a-z]+)?)/i;
const keeps = said => { const rows = parseTrackRequest(said)?.rows; return rows?.length && rows.every(row => row.kind !== "journal") ? said : ""; };

/**
 * @param {string} text what was just said
 * @param {string[]} before the owner's messages before it, oldest first
 * @param {string} answer her last answer
 * @returns {{ say?: string, reply?: string } | null} the whole sentence to go on with, or what she says at once
 */
export function thatSaid(text, before = [], answer = "") {
  // "Your note says 4412. Shall I change the gate code to 5521?", "yes".
  const asked = /^Your note says “.+” Shall I change (.{3,60}?) to (.{1,50})\?$/s.exec(answer); if (asked && /^(?:yes|yeah|yep|sure|ok|okay|please|please do|do it|go ahead|yes please|change it|yes change it|correct)$/i.test(flat(text).replace(/,/g, ""))) return { say: `change ${asked[1].replace(/^your /, "my ")} to ${asked[2]}` };
  const said = bare(text), last = flat(before.at(-1)).replace(LEAD, ""); if (!said || said.length > 90 || !last || last.length > 200 || /\n/.test(String(before.at(-1)))) return null;
  const recent = find => { for (const each of before.slice(-12).reverse()) { const hit = find(flat(each).replace(LEAD, "")); if (hit) return hit; } return null; };
  const more = moreSaid(said.replace(/\?$/, ""), last.replace(/[?.!]+$/, ""), before, answer); if (more) return more;
  let hit;
  if (LOG.test(said)) {
    // "My blood pressure was 128 over 82", "is that ok", "log that": a question about it stands between.
    const last = before.slice(-3).map(each => flat(each).replace(LEAD, "")).findLast(each => !FINE.test(each.replace(/\?$/, "")) && !BMI.test(each.replace(/\?$/, "")) && !BURNS.test(each.replace(/\?$/, ""))) ?? "";
    if (/^Written down: /.test(answer)) return { reply: "That is written down already." };
    if ((hit = WEIGH.exec(last)) && (hit[2] || /weigh/i.test(last))) return { say: `log my weight ${hit[1]}${hit[2] ? ` ${hit[2]}` : ""}` };
    if ((hit = SLEPT.exec(last))) return { say: `log that i slept ${hit[1]}${hit[2]}` };
    if ((hit = PRESSURE.exec(last))) return { say: `log my blood pressure ${hit[1]} over ${hit[2]}` };
    if ((hit = SUGAR.exec(last))) return { say: `log my blood sugar ${hit[1]}${hit[2] ? ` ${hit[2]}` : ""}` };
    if ((hit = COST.exec(last))) return { say: `log ${hit[1]} ${hit[2]}` };
    const done = /^i (?:just )?(.+)$/i.exec(last), say = done && keeps(`log that i ${done[1]}`); return say ? { say } : null;
  }
  if ((hit = DAY_NEXT.exec(flat(text).replace(/\?$/, "").replace(TAIL, "")))) {
    // "What do I have today", "what about tomorrow", "and Friday".
    const base = [...before].reverse().find(each => !DAY_NEXT.test(flat(each).replace(/\?$/, ""))), ask = base && parseCalendarAsk(plainOrder(base)); if (!ask || !["look", "free", "slots"].includes(ask.do)) return null;
    // "What's on Friday" asks for what is there, also after "am I busy today". "And Friday" asks the same again.
    const looks = [text, ...[...before].reverse().slice(0, [...before].reverse().indexOf(base))].some(each => /^(?:so )?what(?:'s| is)\b/i.test(flat(each))), same = looks ? "what do i have" : ask.do === "free" ? `am i ${ask.busy ? "busy" : "free"}` : ask.do === "slots" ? "when am i free" : "what do i have"; return { say: `${same} ${hit[1]}` };
  }
  // "What did I spend this week", "average per day", "compare this week and last week".
  if ((SPENT.test(answer) || /\b(?:spend|spent|expenses?|bought|buy)\b/i.test(last)) && (hit = /^(?:(?:and |so )?(?:what(?:'s| is) )?(?:the |my )?average|how much is (?:that|it)|(?:and )?what(?:'s| is) that)(?: spending)? (?:per|a|each|every) (day|week|month)$/i.exec(said))) return { say: `how much do i spend a ${hit[1].toLowerCase()}` };
  if ((SPENT.test(answer) || /\b(?:spend|spent|expenses?|bought|buy)\b/i.test(last)) && (hit = /^compare (?:(?:this|it|that)(?: (?:week|month|year))?|last (?:week|month|year)) (?:and|to|with|against|vs) (?:this|last) (week|month|year)$/i.exec(said))) return { say: `did i spend more than last ${hit[1].toLowerCase()}` };
  // "Change it to 20 pages", "make it weekdays only", right after a habit.
  const habit = /^Your new habit: (.+?)\. /.exec(answer)?.[1] ?? /^Changed: (.+?)\. .*The days you did it stay\.$/s.exec(answer)?.[1];
  if (habit && (hit = /^(change|make|set|switch|rename|call) (?:it|that)(?: to| into)? (.{2,60})$/i.exec(said))) return { say: `${/^(?:rename|call)$/i.test(hit[1]) ? "rename" : "change"} my ${habit} habit to ${hit[2]}` };
  // A second thing for the note just kept is a note of its own, and an entry of the calendar has no room for one.
  if (/^I will remember that: “/.test(answer) && (hit = /^(?:add|put) (?:to|on|in) (?:that|it|this|that note|the note|the same note)(?: that|:|,)? (.{4,200})$/i.exec(said))) return { say: `note that ${hit[1]}` };
  if (/\bcalendar\b/.test(answer) && (hit = /^(?:add|put|make|write) (?:an? )?note (?:to|on|for|in) (?:it|that|this|the .{2,30}?)(?: (?:saying|that says|that|to say)|:|,)? (.{3,120})$/i.exec(said))) return { reply: `An entry in your calendar has a title, a time and a place, and no room for a note. Say “rename it to”, and put the words in the title.` };
  // After her list: what else is on it, and whether all of it is done.
  if (/\b(?:shopping|grocery|to-do) list\b|\bon your .{2,30} list\b/i.test(answer) && /^(?:what else (?:do i need|is there|is on (?:it|there|the list))|did i (?:finish|get|do|buy) (?:everything|it all|all of (?:it|them))|(?:is|was) (?:everything|that all|it all) (?:done|crossed off|on it)|am i done)$/i.test(said)) return { say: "what's left" };
  if (/\bI will remind you\b|\breminders?\b/.test(answer) && /^(?:and )?what(?:'s| is|s) (?:next|the next one|coming up(?: next)?)$/i.test(said)) return { say: "when is my next reminder" };
  if (/\bcalendar\b|^You have .{1,40} (?:this week|today|tomorrow)/.test(answer) && /^(?:and )?what(?:'s| is|s) (?:next|the next one)$/i.test(said)) return { say: "what's my next appointment" };
  if (SPENT.test(answer) && (hit = HOW_MUCH.exec(said))) return { say: `how much did i spend ${hit[1] ?? "today"}` };
  if ((hit = BILLED.exec(answer)) && (IT_DUE.test(said) || PAID_IT.test(said))) { const name = hit[1] ?? hit[2] ?? hit[3] ?? hit[4]; return { say: IT_DUE.test(said) ? `when is my ${name} bill due` : `i paid my ${name} bill` }; }
  // "Cancel the one for the kids", among the reminders of this talk.
  if ((hit = /^(?:cancel|delete|remove) the (?:one|other one) (?:for|about|to|with) (?:the |my )?(.{2,40})$/i.exec(said))) return recent(each => /^remind me\b/i.exec(each)) ? { say: `cancel the reminder about ${hit[1]}` } : null;
  // "Set an alarm for 7", "and another at 7:30".
  if (/: your alarm\b/.test(answer) && (hit = /^(?:set )?(?:another|one more|a second)(?: one| alarm)? (?:at|for) (\d{1,2}(?::\d{2})?(?: ?[ap]\.?m\.?)?|noon|midnight)$/i.exec(said))) return { say: `set an alarm for ${hit[1]}` };
  // "I parked on level 3", "where did I park", "remember that".
  if (/^(?:remember|keep|save|note|write down|don't forget) (?:that|this|it)(?: down)?$/i.test(said) && NO_NEWS.test(last) && !/^I will remember/.test(answer)) { const told = flat(before.at(-2)).replace(LEAD, ""); return told.split(" ").length > 2 && told.length < 140 && !NO_NEWS.test(told) && !/\?$/.test(told) ? { say: `remember that ${told}` } : null; }
  // "Remind me every day at 8 to take my pill", and at eight: "I took it".
  if (/^(?:(?:yes|ok|okay|yep),? )?(?:i )?(?:just |already )?(?:took|have taken|had|'ve taken) (?:it|them|that|those|one|mine)(?: (?:now|just now|already|today|this morning|tonight))*$/i.test(said) && !/^Written down/.test(answer)) { const mine = recent(each => /\b(?:take|took|taken|have|had) (my (?:[a-z]+ ){0,3}?(?:pills?|meds|medicines?|medications?|vitamins?|tablets?|antibiotics?|insulin|inhaler|iron|melatonin|supplements?|drops))\b/i.exec(each))?.[1].toLowerCase(); return mine ? { say: `i took ${mine}` } : null; }
  // "Move groceries to tomorrow", from a to-do list, which holds no days: a reminder does.
  if ((hit = /^(?:move|push|put|do) (.{2,40}?) (?:to|off (?:to|until|till)|until|till) (tomorrow(?: morning| night| evening)?|(?:next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)$/i.exec(said)) && /\bto-do list\b/.test(answer) && answer.toLowerCase().includes(`“${hit[1].replace(/^(?:the|my) /i, "").toLowerCase()}”`)) return { say: `remind me ${hit[2]} about ${hit[1].toLowerCase()}` };
  if (TOOK.test(said)) { const mine = recent(each => MEDS.exec(each))?.[1].toLowerCase(); return mine ? { say: /^(?:did|have)/i.test(said) ? `did i take ${mine} today` : `when did i last take ${mine}` } : null; }
  if (FINE.test(said)) return (hit = PRESSURE.exec(last)) ? { say: `is a blood pressure of ${hit[1]} over ${hit[2]} normal` } : null;
  if (LAST_TIME.test(said)) { const which = before.slice(-3).reverse().map(each => flat(each).replace(LEAD, "")).find(each => PRESSURE.test(each) || SUGAR.test(each) || WEIGH.test(each) && /weigh/i.test(each)); return which ? { say: /^show/i.test(said) ? `show me my ${PRESSURE.test(which) ? "blood pressure" : SUGAR.test(which) ? "blood sugar" : "weight"}` : `what was my ${PRESSURE.test(which) ? "blood pressure" : SUGAR.test(which) ? "blood sugar" : "weight"} last time` } : null; }
  if (BURNS.test(said)) { hit = recent(each => WALK.exec(each)); return hit ? { say: `how many calories did i burn walking ${/^an?$/i.test(hit[1]) ? "1" : hit[1]} ${hit[2]}` } : null; }
  if (AS_LIST.test(said)) return (String(answer).match(/^\s*(?:[-*•]|\d{1,2}[.)]) \S/gm) ?? []).length > 2 ? { say: "save it as a list" } : null;
  if ((hit = AS_WELL.exec(said))) { const then = AT_THAT.exec(answer)?.[1]; return { say: `remind me to ${hit[1]}${then && !DAY.test(hit[1]) && !/\b(?:at|in|when) /i.test(hit[1]) ? ` ${then}` : ""}` }; }
  if (BILL.test(said)) { for (const [form, name, price] of COSTS) if ((hit = form.exec(last)) && !/\b(?:salary|income|wage)\b/i.test(hit[name])) return { say: `add ${hit[name]} ${hit[price].replace(/,? (?:and )?(?:it's |it is |is )?(?:due )?(?=on the|the )/i, " ")} to my bills` }; return null; }
  if ((hit = LIST.exec(said))) {
    const there = /^I put (.{1,160}?) on your (shopping|to-do) list/.exec(answer), which = /shop|groc/i.test(hit[1] ?? "") ? "shopping" : /do|chore/i.test(hit[1] ?? "") ? "to-do" : ""; if (there && (!which || which === there[2])) return { reply: `${there[1].replace(/^\p{Ll}/u, letter => letter.toUpperCase())}: already there, on your ${there[2]} list.` };
    // "I need an oil change", "where is the nearest place", "add that to my list": a question may stand between.
    const near = before.slice(-3).reverse().map(each => flat(each).replace(LEAD, "")), duty = near.map(each => DUTY.exec(each)).find(Boolean), lack = near.slice(0, 1).map(each => LACK.exec(each)).find(Boolean); if (lack && which !== "to-do") return { say: `add ${lack[1]} to my shopping list` };
    return duty && which !== "shopping" ? { say: `add ${duty[1]} to my to do list` } : null;
  }
  // "I also need to mail a package", "add that too", after something else went on the list.
  if (/^(?:add|put) (?:that|it|this)(?: on(?: there)?)?(?: too| as well| also)?$/i.test(said) && (hit = DUTY.exec(last)) && before.slice(-5, -1).some(each => LIST.test(bare(each)) || /\bto[- ]?do list\b/i.test(each))) return { say: `add ${hit[1]} to my to do list` };
  if (CALENDAR.test(said) && (hit = /^(?:I put it|It is|That is already) on your calendar: (.+?)\.(?: |$)/.exec(answer))) return { reply: `That is on your calendar already: ${hit[1]}.` };
  if ((hit = ON_CALENDAR.exec(said))) {
    // "I'm having 8 people over for dinner Saturday", "put it on my calendar at 6".
    const told = [last, ...before.slice(-5, -1).reverse().map(each => flat(each).replace(LEAD, ""))].find(each => PLAN_DAY.test(each) && !/^(?:what|when|how|is|are|do|does|remind|add|put)\b/i.test(each)), day = told && PLAN_DAY.exec(told)[0], rest = told?.replace(day, " ").replace(PLAN_HOUR, " ").replace(/\s+/g, " ").trim().replace(/[ ,]+$/, "").replace(/ (?:on|at|for)$/i, ""), extra = hit[1] ?? "";
    if (told && !MOVED.test(told) && !TURNS.test(told)) for (const [form, title] of PLAN) { const got = form.exec(rest); if (!got) continue; const hour = PLAN_HOUR.exec(extra)?.[0] ?? PLAN_HOUR.exec(told)?.[0] ?? ""; return { say: `add ${title(got)} to my calendar ${PLAN_DAY.exec(extra)?.[0] ?? day}${hour ? ` ${hour}` : ""}` }; }
  }
  if ((hit = DAY_BEFORE.exec(said))) {
    const day = recent(each => /^remind me\b/i.test(each) ? null : DATE.exec(each) ?? /\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow)\b/i.exec(each));
    // Of two things told at once, told-dates.mjs knows which one is meant.
    if (day && (day.input.match(new RegExp(DATE.source, "gi"))?.length > 1 || /Shall I put (?:it|them) on your calendar\?$/.test(answer))) return null;
    return day ? { say: `${hit[1]} before ${day[1] ?? day[0]}` } : null;
  }
  if ((hit = ERRAND.exec(said)) && !DUTY.test(last) && !OWE.test(last) && !/^(?:before|when|if)\b/i.test(hit[1] ?? "") && (!hit[1] || /\d|noon|day|tomorrow|tonight|morning|evening|week|month|\bin\b/i.test(hit[1]))) {
    const noted = NOTED.test(last), news = last.replace(NOTED, "").replace(/^(?:to|that) /i, ""); if (news.split(" ").length > 2 && news.length < 100 && !NO_NEWS.test(news)) return { say: `remind me ${hit[1] ? `${hit[1]} ` : ""}${noted && /^(?:note|take|make|write|remember).{0,14} to /i.test(last) ? "to" : "that"} ${news}` };
  }
  if ((hit = NEEDED.exec(said)) && !/\b(?:for|per) \d/.test(said)) { const people = recent(each => PEOPLE.exec(each)), full = people && `how much ${hit[1]} do i need for ${people[1]} people`; if (full && partySum(full)) return { say: full }; }
  if ((hit = FOR_ROOM.exec(said)) && !/\d/.test(said)) { const room = recent(each => ROOM.exec(each)); return room ? { say: `${hit[1]} for a ${room[1]} by ${room[2]} ${/\d ?(?:m|meters?)\b/i.test(room[0]) ? "meter" : "foot"} room` } : null; }
  if ((hit = /^(?:what (?:if|about)|how about|and|if) ?(?:(?:it's|it is|i do|we do|i need|for|with) )?(?:only )?(\d|an?|one|two|three) coats?$/i.exec(said))) { const room = recent(each => ROOM.exec(each)); return room && recent(each => /\bpaint\b/i.exec(each)) ? { say: `how much paint do i need for a ${room[1]} by ${room[2]} ${/\d ?(?:m|meters?)\b/i.test(room[0]) ? "meter" : "foot"} room with ${/^an?$/i.test(hit[1]) ? "one" : hit[1]} coat${/^(?:an?|one|1)$/i.test(hit[1]) ? "" : "s"}` } : null; }
  if ((hit = EACH_AT.exec(said)) && Number(hit[1])) {
    const told = MANY.exec(String(answer).replace(/\*\*/g, "")), one = (hit[2] ?? "").toLowerCase().replace(/s$/, ""); if (told && (!one || one === "one" || told[2].toLowerCase().split(" ").some(word => word.replace(/s$/, "") === one))) return { reply: `${told[1]} ${told[2].split(" ")[0]} at $${Number(hit[1]) % 1 ? Number(hit[1]).toFixed(2) : hit[1]} each come to **$${(told[1] * hit[1]).toFixed(2).replace(/\.00$/, "")}**.` };
  }
  if (CALENDAR.test(said)) {
    if ((hit = TURNS.exec(last))) return { say: `add ${hit[2].replace(/^(?:my|our) /i, "")}'s ${hit[3]}${/1[1-3]$/.test(hit[3]) ? "th" : { 1: "st", 2: "nd", 3: "rd" }[hit[3].at(-1)] ?? "th"} birthday ${hit[4]} to my calendar` };
    return (hit = MOVED.exec(last)) ? { say: `put ${hit[1]} on my calendar ${hit[2]}` } : null;
  }
  if ((hit = BEFORE.exec(said))) {
    const about = (hit[2] ?? "").toLowerCase().replace(/^b-?day$/, "birthday"), known = recent(each => { const got = BIRTHDAY.exec(each); return got && (!about || got[3].toLowerCase().replace(/^b-?day$/, "birthday") === about) ? got : null; });
    const named = /before (?:my )?([a-z]+)'s /i.exec(said)?.[1]; if (!known || named && !known[2].toLowerCase().split(" ").includes(named.toLowerCase())) return null;
    return { say: `${known[1] ? `${known[1].toLowerCase()} ` : ""}${known[2]}'s ${known[3]} is ${known[4]}, remind me ${hit[1]} before` };
  }
  if ((hit = REMIND.exec(said)) && !/ (?:to (?!\d)|about|that|and|if|when) ?|\bevery\b/i.test(hit[1] ?? "") && (hit[1] || / (?:of|about|that|it|this)\b/i.test(said))) {
    // "Remind me at 5", "remind me tomorrow as well": the errand stands before both.
    const told = before.slice(-4).map(each => flat(each).replace(LEAD, "")), errand = told.findLast(each => OWE.test(each) || DUTY.test(each)) ?? "", owes = OWE.exec(errand), duty = DUTY.exec(errand), day = DAY.exec(duty?.[1] ?? "")?.[0] ?? "", when = (hit[1] ?? "").trim(); if (!owes && !duty) return null;
    const what = owes ? `pay ${owes[1]} ${owes[2]} back` : duty[1].replace(day, "").replace(/\s+/g, " ").trim().replace(/[ ,]+$/, "");
    return { say: `remind me to ${what} ${when ? ONLY_HOUR.test(when) && day ? `${day} ${when}` : when : day}`.trim() };
  }
  if ((hit = UNTIL.exec(said))) { const date = DATE.exec(last)?.[1]; return !date || /\b\d+ days\b/.test(answer) && hit[1] === "many days" ? null : { say: hit[1] ? `how ${/^(?:long|far)$/i.test(hit[1]) ? "many days" : hit[1]} until ${date}` : `what day is ${date}` }; }
  if (MY_AGE.test(said)) { const born = recent(each => BORN.exec(each)); return born ? { say: `how old is someone born ${/^\d{4}$/.test(born[1]) ? "in" : "on"} ${born[1]}` } : null; }
  if (THEIR_AGE.test(said)) { hit = THEIR_BIRTH.exec(last); return hit && /\d{4}/.test(hit[2]) ? { say: `how old is someone born ${/^\d{4}$/.test(hit[2]) ? "in" : "on"} ${hit[2]}` } : null; }
  if (BMI.test(said)) { const weight = recent(each => /\b(\d{2,3}(?:\.\d)?) ?(pounds?|lbs?|kilos?|kgs?)\b/i.exec(each) ?? (/^(?:\w+ )?i weigh(?:ed)?\b/i.test(each) ? /\b(\d{2,3}(?:\.\d)?)()\b/.exec(each) : null)), tall = HEIGHT.exec(said) ?? recent(each => HEIGHT.exec(each)); return weight && tall ? { say: `bmi ${tall[1]}, ${weight[1]} ${weight[2] || (/foot|feet|ft|'/i.test(tall[1]) ? "pounds" : "kg")}` } : null; }
  return null;
}
