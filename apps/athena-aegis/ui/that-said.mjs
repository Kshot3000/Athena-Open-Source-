/**
 * THAT-SAID-1: "I weigh 182 pounds", and then "log that". "I need to call the
 * bank tomorrow", and then "remind me of that at 9", which made a reminder
 * called "that". The second sentence names a tool, and the thing stands in the
 * one before it. Here both become the one sentence the tool already knows.
 * What is only told is still never kept by itself: the owner says so.
 */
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
const HEIGHT = /\b(?:i'm|i am|my height is|and)(?: about| around)? ((?:\d (?:foot|feet|ft|')(?: ?\d{1,2}(?: ?(?:inches|in|"))?)?)|\d{3} ?cm|1[.,]\d{2} ?m(?:eters)?)/i, BMI = /^(?:what(?:'s| is| would be)|calculate|work out|figure out|tell me) my bmi(?: then| now)?$/i;
const BIRTHDAY = /^(?:(my|our) )?(.{2,30}?)(?:'s|s') (birthday|b-?day|anniversary|graduation|wedding) is (?:on )?(.{3,30})$/i, BEFORE = /^remind me ((?:an? |one |two |three |\d{1,2} |a few |a couple of )?(?:days?|weeks?|months?)|the day|the week) (?:before|ahead of|in advance of)(?: (?:(?:her|his|their|that|the|my [a-z]+(?:'s)?|[a-z]+'s)(?: (birthday|b-?day|anniversary|graduation|wedding))?|then))?$/i;

/**
 * @param {string} text what was just said
 * @param {string[]} before the owner's messages before it, oldest first
 * @param {string} answer her last answer
 * @returns {{ say?: string, reply?: string } | null} the whole sentence to go on with, or what she says at once
 */
export function thatSaid(text, before = [], answer = "") {
  const said = bare(text), last = flat(before.at(-1)).replace(LEAD, ""); if (!said || said.length > 90 || !last || last.length > 200 || /\n/.test(String(before.at(-1)))) return null;
  const recent = find => { for (const each of before.slice(-12).reverse()) { const hit = find(flat(each).replace(LEAD, "")); if (hit) return hit; } return null; };
  let hit;
  if (LOG.test(said)) {
    if (/^Written down: /.test(answer)) return { reply: "That is written down already." };
    if ((hit = WEIGH.exec(last)) && (hit[2] || /weigh/i.test(last))) return { say: `log my weight ${hit[1]}${hit[2] ? ` ${hit[2]}` : ""}` };
    if ((hit = SLEPT.exec(last))) return { say: `log that i slept ${hit[1]}${hit[2]}` };
    return null;
  }
  if (BILL.test(said)) { for (const [form, name, price] of COSTS) if ((hit = form.exec(last)) && !/\b(?:salary|income|wage)\b/i.test(hit[name])) return { say: `add ${hit[name]} ${hit[price].replace(/,? (?:and )?(?:it's |it is |is )?(?:due )?(?=on the|the )/i, " ")} to my bills` }; return null; }
  if ((hit = LIST.exec(said))) {
    const there = /^I put (.{1,160}?) on your (shopping|to-do) list/.exec(answer), which = /shop|groc/i.test(hit[1] ?? "") ? "shopping" : /do|chore/i.test(hit[1] ?? "") ? "to-do" : ""; if (there && (!which || which === there[2])) return { reply: `${there[1].replace(/^\p{Ll}/u, letter => letter.toUpperCase())}: already there, on your ${there[2]} list.` };
    const duty = DUTY.exec(last), lack = LACK.exec(last); if (lack && which !== "to-do") return { say: `add ${lack[1]} to my shopping list` };
    return duty && which !== "shopping" ? { say: `add ${duty[1]} to my to do list` } : null;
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
    const errand = flat(before.slice(-4).findLast(each => !REMIND.test(bare(each)))).replace(LEAD, ""), owes = OWE.exec(errand), duty = DUTY.exec(errand), day = DAY.exec(duty?.[1] ?? "")?.[0] ?? "", when = (hit[1] ?? "").trim(); if (!owes && !duty) return null;
    const what = owes ? `pay ${owes[1]} ${owes[2]} back` : duty[1].replace(day, "").replace(/\s+/g, " ").trim().replace(/[ ,]+$/, "");
    return { say: `remind me to ${what} ${when ? ONLY_HOUR.test(when) && day ? `${day} ${when}` : when : day}`.trim() };
  }
  if ((hit = UNTIL.exec(said))) { const date = DATE.exec(last)?.[1]; return !date || /\b\d+ days\b/.test(answer) && hit[1] === "many days" ? null : { say: hit[1] ? `how ${/^(?:long|far)$/i.test(hit[1]) ? "many days" : hit[1]} until ${date}` : `what day is ${date}` }; }
  if (MY_AGE.test(said)) { const born = recent(each => BORN.exec(each)); return born ? { say: `how old is someone born ${/^\d{4}$/.test(born[1]) ? "in" : "on"} ${born[1]}` } : null; }
  if (THEIR_AGE.test(said)) { hit = THEIR_BIRTH.exec(last); return hit && /\d{4}/.test(hit[2]) ? { say: `how old is someone born ${/^\d{4}$/.test(hit[2]) ? "in" : "on"} ${hit[2]}` } : null; }
  if (BMI.test(said)) { const weight = recent(each => /\b(\d{2,3}(?:\.\d)?) ?(pounds?|lbs?|kilos?|kgs?)\b/i.exec(each)), tall = recent(each => HEIGHT.exec(each)); return weight && tall ? { say: `bmi ${tall[1]}, ${weight[1]} ${weight[2]}` } : null; }
  return null;
}
