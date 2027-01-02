/**
 * DAY-TALK-1: a whole day of talk, as a parent, a student or a handyman has
 * it. "Morning, what have I got today", "set bedtime reminder for 10", "how
 * much is 12 by 14 feet in square yards", "at 32 dollars a yard", "write that
 * up as an estimate", "make the same list for the mountains", "it's on
 * photosynthesis". Each of these went to her model, which keeps no calendar,
 * no list and no books, and said "done" all the same.
 *
 * Read after moment-talk.mjs, with the same facts. Fixed rules, English,
 * nothing stored, `now` is given.
 * @returns {string | { as: string } | { say: string, source?: string } | { parts: string[], one?: true } | null} a sentence for the readers after this one (`as`: also for those that read the words as typed), an answer, or several orders
 */
import { packed } from "./no-commas.mjs";
import { kept } from "./kept-pattern.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|but|oh|well|um|uh|no|yes|yeah|alright|wait|actually|now|then|athena)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:please )?(?:just )?/i, TAIL = /(?:,? (?:please|pls|thanks|thank you|now|ok|okay))*[.!?\s]*$/i;
const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/\b(what|how|who|where|when|that|it|there)s\b/gi, "$1's").replace(/\b(does|is|do|did|ca|wo)nt\b/gi, "$1n't");
const read = said => Number(String(said).replace(/,/g, "")), round = value => Math.round(value * 100) / 100, show = value => round(value).toLocaleString("en-US"), coins = value => `$${round(value).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(round(value)) ? 0 : 2, maximumFractionDigits: 2 })}`;
const plainOf = words => String(words ?? "").replace(/\*\*/g, ""), up = text => text.replace(/^./, letter => letter.toUpperCase());
/** The answer to "who is it for" is a name, and the answer to "what is the test on" a subject: no order, no question, no small talk. */
const ORDER = /^(?:what|how|when|where|who|whose|why|which|is|are|was|were|am|do|does|did|can|could|would|will|should|have|has|had|i|i'm|i've|i'll|i'd|you|you're|we|we're|lets?|let's|a|an|ready|he|she|they|there|there's|this|that|that's|no|nope|yes|yeah|yep|ok|okay|sure|thanks?|hi|hey|hello|bye|good|great|nice|cool|wow|sorry|maybe|please|never|nothing|stop|cancel|start|go|open|close|show|play|pause|resume|set|add|put|take|make|create|write|read|tell|give|get|find|search|look|call|text|send|email|print|save|delete|remove|clear|undo|change|move|turn|switch|draw|paint|scan|translate|say|speak|remind|wake|log|track|check|mark|count|convert|solve|calculate|explain|define|spell|quiz|teach|help|skip|next|back|again|more|less|another|watch|buy|book|order|use|try|pick|choose|clean|share|copy|download|install|connect|link|sync|plan|flip|roll|spin|sort|sing|hum|lock|unlock|dim|my|our|your|it|and|or|but|if|not|don't|forget|remember|zoom|scroll|louder|quieter|slower|faster|bigger|smaller|shorter|longer|up|down|left|right|on|off|in|at|to|with|from|every|today|tomorrow|tonight|yesterday|summarize|list|name|happy|feeling|learn|study|talk|all|some|any|just|so|then|well|oh|um|hmm)\b/i;
const CHATTY = /\b(?:is|are|was|were|am|i|i'm|you|me|my|your|it|that|this|please|timer|list|reminder|calendar|alarm|song|music|weather|minutes?|hours?|o'clock|today|tomorrow|tonight)\b/i;
function aName(text) { const m = /^((?:it's |it is |his name is |her name is |the name is )?(?:for |to )?)([\p{L}][\p{L}'.&-]*(?: [\p{L}&][\p{L}'.&-]*){0,3})$/iu.exec(text); return m && !ORDER.test(m[2]) && !CHATTY.test(m[2]) && (m[1] || m[2].split(" ").length < 4) ? m[2] : ""; }
function aSubject(text) { const m = /^((?:it's |it is |it'll be |it will be |it covers |mostly |all )*(?:on |about |over )?)([\p{L}\d].{2,58})$/iu.exec(text); return m && !/[?:;]/.test(m[2]) && (m[1] ? !/^(?:what|how|when|where|who|why|it|that)\b/i.test(m[2]) : !ORDER.test(m[2]) && !CHATTY.test(m[2]) && m[2].split(" ").length < 6) ? m[2] : ""; }
/** The hour of a bedtime, a dinner or a wake-up, when no "am" or "pm" was said. */
const halfOf = (what, hour) => /bed ?time|sleep|dinner|supper/i.test(what) ? hour === 12 ? "am" : hour < 4 ? "am" : "pm" : /wake|breakfast/i.test(what) ? "am" : "";
const clock = said => { const m = /^(\d{1,2})(?::?([0-5]\d))?(?: ?([ap])\.?m\.?)?$/i.exec(said.trim()); return m && Number(m[1]) <= 23 ? { hour: Number(m[1]), words: `${m[1]}${m[2] ? `:${m[2]}` : ""}`, half: m[3] ? `${m[3].toLowerCase()}m` : "" } : null; };
const HOUR = "(\\d{1,2}(?::?[0-5]\\d)?(?: ?[ap]\\.?m\\.?)?)", NUM = "([$]?\\d[\\d,]*(?:\\.\\d+)?)";
const FAR = { moon: [238900, "the Moon"], sun: [92960000, "the Sun"], mars: [140000000, "Mars"], venus: [67000000, "Venus"], jupiter: [444000000, "Jupiter"] };
function driving(name) { const [miles, called] = FAR[name], hours = miles / 60, days = hours / 24, long = days < 400 ? `about ${Math.round(days)} days, nearly ${Math.ceil(days / 30.4)} months` : `about ${Math.round(days / 365.25).toLocaleString("en-US")} years`; return { say: `At 60 miles an hour, without a single stop: ${long}. It is ${miles >= 1e6 ? `about ${Math.round(miles / 1e6)} million` : miles.toLocaleString("en-US")} miles to ${called} on average.`, source: "solar" }; }

/**
 * @param {string} content
 * @param {object} on as in moment-talk.mjs, and `list` ({ name, things }) her last answer was about, `lists` ([{ name, left }]),
 *   `events` of today and tomorrow ({ title, start, allDay, place }), `bills`, the names of those she holds, `playing`, music plays
 */
export function dayTalk(content, { source = "", answer = "", asks = [], open = [], lately = null, entry = null, list = null, lists = [], events = [], bills = [], playing = false } = {}, now = new Date()) {
  const text = flat(content).replace(LEAD, "").replace(TAIL, ""); if (!text || text.length > 140) return null;
  const is = form => kept(`^(?:${form})$`, "i").exec(text), hers = plainOf(answer), asked = flat(asks.at(-1)).replace(TAIL, ""); let m;

  // ── The day ──
  if ((m = is("(?:good )?(?:morning|afternoon|evening)[,.! ]+(?:athena[,.! ]+)?((?:what|what's|do i|did|how|is|when|any|will|show|read|remind)\\b.{4,100})"))) return m[1];
  if ((m = is(`when (?:do|should|must) (?:i|we) (?:need to |have to |got to )?(?:leave|go|head out|get going|set off)(?: the house| home)? (?:for|to get to|to make|to be on time for) (?:the |my |our )?(.{2,40})`))) {
    const at = clock(m[1].replace(/ ?o'? ?clock$| (?:one|appointment|thing)$/i, "")), event = at ? events.find(each => !each.allDay && each.start.getHours() % 12 === at.hour % 12) : events.find(each => !each.allDay && m[1].toLowerCase().split(" ").some(word => word.length > 3 && each.title.toLowerCase().includes(word)));
    if (event) return { say: `${event.title} is ${event.start.getDate() === now.getDate() ? "today" : "tomorrow"} at ${hourWords(event.start)}. How long is the way there? Say “20 minutes”, and I remind you when it is time to go.`, source: "calendar" };
    if (at) return { say: `Nothing is on your calendar at ${at.words}. Tell me what it is, such as “dentist at ${at.words}”, and I keep it.`, source: "calendar" };
  }
  if (/How long is the way there\?/.test(hers) && (m = is("(?:it's |it takes |about |around |maybe |like |say )*(\\d{1,3}|an?|half an?) ?(minutes?|mins?|hours?)(?: (?:away|drive|by car|or so|to get there))?"))) {
    const title = /^(.+?) is (today|tomorrow) at /.exec(hers), event = title && events.find(each => each.title === title[1]), minutes = (/^half/i.test(m[1]) ? .5 : /^an?$/i.test(m[1]) ? 1 : Number(m[1])) * (/^h/i.test(m[2]) ? 60 : 1); if (!event || minutes > 300) return null; if (event.start.getTime() - minutes * 6e4 <= now.getTime()) return { say: `Then it is time to go now: ${event.title} is at ${hourWords(event.start)}.`, source: "calendar" };
    return `remind me ${title[2]} at ${hourWords(new Date(event.start.getTime() - minutes * 6e4))} to leave for ${event.title}`;
  }
  if (is("(?:who|does anyone|does anybody|who all|anyone)(?:'s| has| have| got)?(?: an?| any| their)? birthdays?(?: (?:coming up|soon|this month|this week|next month|today|next))*")) return "whose birthday is coming up";
  if ((m = is("(?:i have|i've got|i got|there's|we have|we've got) (an?|another|one more) (customer|client|patient|job|showing|delivery|pick-?up|tour|estimate)(?: (?:coming|booked|scheduled))?(?: (?:in|over|by))?((?: (?:today|tomorrow|tonight|on \\w+day|(?:next |this )?\\w+day))?(?: at)? \\d.*| (?:today|tomorrow|on \\w+day|(?:next |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)\\b.*)"))) return `i have ${/^(?:customer|client|patient)$/i.test(m[2]) ? `an appointment with a ${m[2].toLowerCase()}` : `a ${m[2].toLowerCase()} appointment`}${m[3].replace(/ (?:on|over on|in) (?=(?:\d+ )?[\w .]+ (?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|boulevard|blvd|court|ct|way|highway|hwy)$)/i, " at ")}`;
  if (entry && (m = is("(?:move|push|change|bump|switch|put) (?:him|her|them) (?:back |up )?(?:to |until |till )((?:\\d|noon|tomorrow|today|next|the \\d|mon|tues|wednes|thurs|fri|satur|sun).{0,28})"))) return `move it to ${m[1]}`;
  if (entry && is("what(?:'s| is| was) (?:the|his|her|their|that) (?:address|place|location)(?: again)?|where (?:is|was) (?:it|that)(?: again)?|where(?:'s| is) (?:he|she|that one)")) { const place = entry.place || / at ((?:\d+ )?[\w .]*(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|boulevard|blvd|court|ct|way|highway|hwy))$/i.exec(entry.title)?.[1]; return { say: place ? `${up(place)}, for “${entry.title}”.` : `No address is written down for “${entry.title}”. Say “add the address 45 Main Street”, and it is.`, source: "calendar" }; }

  // ── Reminders and timers ──
  if ((m = is(`(?:set|make|create|add|put)(?: up)?(?: me)?(?: an?| my)? (.{3,24}?) (?:reminder|alarm) (?:for|at|to) ${HOUR}(?: (every (?:day|night)|tonight|tomorrow))?`)) && !/\b(?:timer|new|daily|another|alarm)\b/i.test(m[1])) {
    const at = clock(m[2]), half = at && (at.half || halfOf(m[1], at.hour)); if (!at) return null;
    return `remind me ${m[3] ? `${m[3]} ` : ""}at ${at.words}${half ? ` ${half}` : ""} ${/^bed ?time$/i.test(m[1]) ? "to go to bed" : /^(?:wake ?-?up|waking up)$/i.test(m[1]) ? "to wake up" : /^(?:medicine|meds?|pills?|medication|vitamins?)$/i.test(m[1]) ? `to take my ${m[1].toLowerCase()}` : `about ${m[1].toLowerCase()}`}`;
  }
  const just = (lately?.ids ?? []).length === 1 ? open.find(each => each.id === lately.ids[0]) : null;
  if (just && source === "reminder" && (m = is(`(?:make|do|set|put) (?:that|it)(?: at| to| for)? ${HOUR} (?:on|for|at) (?:the )?(weekends|weekdays|weeknights)`))) { const at = clock(m[1]), pm = new Date(just.due).getHours() >= 12; return at ? `remind me every ${/end/i.test(m[2]) ? "weekend" : "weekday"} at ${at.words} ${at.half || (pm ? "pm" : "am")} to ${just.text.replace(/^[A-Z](?![A-Z])/, letter => letter.toLowerCase())}` : null; }
  if (!open.length && (is("(?:is )?the timer(?: still)? (?:on|running|going)") || ["reminder", ""].includes(source) && /\btimer\b/i.test(asks.slice(-3).join(" ")) && is("how much time(?: is| do i have)?(?: left)?|how much longer|how long(?: is)? left"))) return { say: "No timer is running. Say “set a timer for 25 minutes”, and I count it down.", source: "reminder" };

  // ── Lists ──
  if (list) {
    if (!/^(?:add|put|take|remove|check|cross|did|do|is|are|what|how)\b/i.test(text)) { const things = packed(text); if (things && !/,/.test(content)) return `add ${things.slice(0, -1).join(", ")} and ${things.at(-1)}`; }
    if ((m = is("(?:make|start|create|give me|i need|do) (?:me )?(?:the same|a copy of (?:it|that|this)|another one|one|the same one)(?: list| one)?(?: like (?:it|that|this))? (?:for|called|named) (?:the |our |my )?(.{2,30})")) && /\b(?:same|copy|like)\b/i.test(text) && list.things.length) { const name = / for .+$/i.test(list.name) ? list.name.replace(/ for .+$/i, ` for ${m[1]}`) : `${up(m[1])} ${list.name.toLowerCase().replace(/ list$/, "")}`; return { as: `make a list called ${name} with ${list.things.length > 1 ? `${list.things.slice(0, -1).join(", ")} and ${list.things.at(-1)}` : list.things[0]}` }; }
    if ((m = is("(?:text|send|message|read) (?:that|this|it|them|the list)(?: list)? to (?:my |our )?([\\w' -]{2,25})")) && !/^read/i.test(text) && !/\b(?:phone|pc|computer|laptop|tablet|printer|kitchen|list|e-?mail|calendar|notes?)\b/i.test(m[1]) && list.things.length) return { say: `I can't send texts. Here it is to copy:\n\n“${/^shopping/i.test(list.name) ? "We need" : list.name}: ${list.things.map((each, i) => i || /^shopping/i.test(list.name) ? each.replace(/^[A-Z](?![A-Z])/, letter => letter.toLowerCase()) : each).join(", ")}”`, source: "list" };
  }
  if ((m = is("(?:which|what)(?: of (?:my|the))? lists?(?: of mine)? (?:is|has) (?:the )?(longer|longest|shorter|shortest|biggest|most(?: on it)?)|which (?:one )?is (longer|shorter)")) && (m[1] || list) && lists.filter(each => each.left).length > 1) { const rows = lists.filter(each => each.left).toSorted((a, b) => b.left - a.left), at = /short/i.test(m[1] ?? m[2]) ? rows.at(-1) : rows[0]; return { say: rows[0].left === rows.at(-1).left ? `They are the same: ${rows[0].left} each.` : `${up(at.name)}, with ${at.left}.\n\n${rows.slice(0, 6).map(each => `- ${up(each.name)}: ${each.left}`).join("\n")}`, source: "list" }; }

  // ── Money and the books ──
  if ((m = is("(?:bill|invoice|charge) (him|her|them) (.{2,80})"))) return { say: `Who is it for? Say “bill Dave ${m[2]}”, with the name, and the invoice is made.`, source: "invoice" };
  if ((m = /^Who is it for\? Say “bill Dave (.+?)”/.exec(hers)) && aName(text)) return { as: `bill ${aName(text).replace(/(^| )\p{Ll}/gu, letter => letter.toUpperCase())} ${m[1]}` };
  if (is("how(?:'s| is| am i| are we) (?:my sleep|doing (?:on|with) (?:my )?sleep)(?: (?:lately|going|doing|this week|looking))?")) return "how did i sleep this week";
  if (source === "track" && /\$|\bspen(?:d(?:ing)?|t)\b/i.test(`${hers} ${asked}`)) {
    const empty = /^Nothing is written down yet/.test(hers), span = /\b(this (?:week|month|year)|today)\b/i.exec(`${asked} ${hers}`)?.[1].toLowerCase() ?? "this week";
    if (is("(?:on what|what on|for what|where(?= did))(?: did (?:it|that|the money|all that) go)?(?: mostly| mainly| the most)?|mostly on what|what (?:was|is) the most(?: of it)?(?: on| for)?|what was (?:it|that) (?:mostly )?(?:on|for)(?: mostly)?")) return empty ? { say: "Nothing is written down yet, so I can't tell. Say “I spent 40 on gas” when you pay for something, and soon I can.", source: "track" } : `what did i spend the most on ${span}`;
    if ((m = is("(?:is|was) (?:that|it|this) (?:more|less|higher|lower|better|worse)(?: or less)? than (last (?:week|month|year)|yesterday)|(?:how (?:does|did) (?:that|it) compare|compared) (?:to|with) (last (?:week|month|year)|yesterday)"))) return empty ? { say: "Nothing is written down yet, so there is nothing to compare. Tell me what you spend, and next week I can.", source: "track" } : `did i spend more than ${m[1] ?? m[2]}`;
  }
  if ((m = is("(?:i |we )?(?:just )?paid (?:the|my|our) ([\\w ]{3,24}?) bill(?: today| yesterday| this morning)?")) && !/ and /i.test(m[1]) && !bills.some(name => name.toLowerCase().includes(m[1].toLowerCase().split(" ").at(-1)))) return { say: `Good, one thing less. The ${m[1].toLowerCase()} bill isn't among your bills here yet. Say “${m[1].toLowerCase()} bill 80 on the 5th of every month”, with your own numbers, and I tell you before the next one is due.`, source: "bills" };

  // ── Work miles: counted in the journal (track-real.mjs) ──
  if ((m = is("how many (?:miles|work miles) (?:did|have|do) (?:i|we) (?:drive|driven|drove|put on|do)(?: for (?:work|business|my job))?((?: (?:so far|today|yesterday|this (?:week|month|year)|last (?:week|month|year)))*)"))) return `how many work miles did i drive${m[1]}`;
  if (/\bmiles\b.*\bwork\b|\bwork miles\b/i.test(`${hers} ${asks.slice(-3).join(" ")}`)) {
    if ((m = is("how many((?: (?:so far|in all|in total|today|this (?:week|month|year)|last (?:week|month|year)))+)"))) return `how many work miles did i drive${m[1].replace(/ in (?:all|total)/, "")}`;
    if ((m = is(`(?:what(?:'s| is| would) (?:that|it|this)(?: be)?(?: worth)?|how much (?:is|would) (?:that|it)(?: be)?(?: worth)?|(?:and )?times)?(?: ?at| times)? ${NUM}(?: ?(cents?|¢|dollars?))? (?:a|per) mile`))) { const miles = read(/(\d[\d,.]*) (?:work )?miles/i.exec(hers)?.[1] ?? /(\d[\d,.]*) miles/i.exec(asks.slice(-3).join(" "))?.[1] ?? 0), each = read(m[1].replace("$", "")) / (/cent|¢/i.test(m[2] ?? "") || !/\$|dollar/i.test(`${m[1]}${m[2] ?? ""}`) && read(m[1]) > 5 ? 100 : 1); if (miles) return { say: `**${coins(miles * each)}**, for ${show(miles)} miles at ${coins(each)} a mile.`, source: "exact" }; }
  }

  // ── A floor, its price, and the estimate ──
  const size = `${NUM} ?(?:feet|foot|ft|')? ?(?:by|x|×) ?${NUM} ?(feet|foot|ft|'|meters?|m|yards?|yds?)`;
  if ((m = is(`(?:how (?:much|many|big) (?:is|are) |what(?:'s| is) )?(?:a |an )?(?:room |floor )?(?:that is |that's |of )?${size}(?: room| floor)? (?:in|is how many|to|into) (?:sq(?:uare)?\\.? ?)?(yards?|yds?|feet|foot|ft|meters?|metres?|m)`) ?? is(`how many (?:sq(?:uare)?\\.? ?)(yards?|yds?|feet|ft|meters?) (?:is|are|in) (?:a |an )?(?:room |floor )?(?:that is |that's |of )?${size}(?: room| floor)?`))) {
    const back = /^(?:y|f|m)/i.test(m[1]), [a, b, from, to] = back ? [m[2], m[3], m[4], m[1]] : [m[1], m[2], m[3], m[4]], foot = /^m/i.test(from) ? 10.7639 : /^y/i.test(from) ? 9 : 1, feet = read(a) * read(b) * foot, yards = /^y/i.test(to), meters = /^m/i.test(to), square = yards ? feet / 9 : meters ? feet / 10.7639 : feet;
    if (square > 0) return { say: `**${show(square)} square ${yards ? "yards" : meters ? "meters" : "feet"}**. ${show(read(a))} × ${show(read(b))} ${/^m/i.test(from) ? "meters" : /^y/i.test(from) ? "yards" : "feet"}${!yards && !meters ? "" : foot === 1 ? ` is ${show(feet)} square feet` : ""}${yards ? ", and a square yard is 9 square feet" : ""}.`, source: "exact" };
  }
  if (source === "exact" || source === "") {
    const area = /(\d[\d,]*(?:\.\d+)?) square (yards?|feet|foot|meters?)/gi, areas = [...hers.matchAll(area)], sum = /\$(\d[\d,]*(?:\.\d+)?)/.exec(String(answer).match(/\*\*[^*]*\$[^*]*\*\*/)?.[0] ?? "")?.[1];
    if (areas.length && (m = is(`(?:and )?(?:(?:what(?:'s| is) (?:that|it)|how much (?:is|would) (?:that|it)(?: be| cost)?|it's|it costs|carpet is|if it's|that's)(?: at)? |at )${NUM}(?: ?(dollars?|bucks|cents?))? (?:a|per|each) (?:sq(?:uare)?\\.? ?)?(yard|foot|meter|ft|yd)`))) {
      const unit = /^y/i.test(m[3]) ? "yard" : /^m/i.test(m[3]) ? "meter" : "foot", hit = areas.find(each => unit === "yard" ? /^y/i.test(each[2]) : unit === "meter" ? /^m/i.test(each[2]) : /^f/i.test(each[2])) ?? (unit === "yard" ? areas.filter(each => /^f/i.test(each[2])).map(each => [0, String(read(each[1]) / 9)])[0] : unit === "foot" ? areas.filter(each => /^y/i.test(each[2])).map(each => [0, String(read(each[1]) * 9)])[0] : null); if (!hit) return null;
      const many = round(read(hit[1])), price = read(m[1].replace("$", "")) / (/cent/i.test(m[2] ?? "") ? 100 : 1); return { say: `**${coins(many * price)}**, for ${show(many)} square ${unit === "foot" ? "feet" : `${unit}s`} at ${coins(price)} each.${/with 10% (?:more )?for|10% for/i.test(hers) ? " That has 10% for waste in it already." : ""}`, source: "exact" };
    }
    if ((sum || areas.length) && (m = is(`(?:add|plus|and|with|and add) (?:another |an extra |a )?${NUM} ?(?:%|percent|pct)(?: (?:more|extra))?(?: (?:for|of) (waste|scrap|cuts|cutting|tip|tax|sales tax|profit|markup|labor|overhead))?|(?:(?:add|plus|and|with)(?: a| the)? )?(?:sales )?(tax|tip|waste|markup)(?: (?:of|at|is))? ${NUM} ?(?:%|percent)?|(?:(?:add|plus|and|with) )?${NUM} ?(?:%|percent) (?:sales )?(tax|tip|waste|markup)`))) {
      const part = read(m[1] ?? m[4] ?? m[5]), why = (m[2] ?? m[3] ?? m[6] ?? "").toLowerCase(), was = sum ? read(sum) : read(areas[0][1]), held = /^waste|^scrap|^cut/.test(why) && /for waste in it already/.test(hers);
      if (held) return { say: `The 10% for waste is in it already. Say “add ${show(part)} percent” if you want that much more on top.`, source: "exact" };
      const unit = sum ? "" : ` square ${/^y/i.test(areas[0][2]) ? "yards" : /^m/i.test(areas[0][2]) ? "meters" : "feet"}`, put = sum ? coins : show; if (part > 200) return null; if (!sum && /tax|tip|markup/.test(why)) return { say: "For that I need the price first. Say “at 32 dollars a yard”, for example.", source: "exact" };
      return { say: `**${put(was * (1 + part / 100))}${unit}**. The ${show(part)}%${why ? ` for ${why}` : ""} is ${put(was * part / 100)}${unit}, on top of ${put(was)}${unit}.`, source: "exact" };
    }
    if (sum && (m = is("(?:write|make|turn|put) (?:that|it|this)(?: up)? (?:as|into|in) an? (estimate|invoice|quote|bill)(?: for (.{2,40}))?"))) { const what = /\b(carpet(?:ing)?|flooring|tiles?|paint(?:ing)?|fenc(?:e|ing)|deck|sod|lawn|concrete|roof(?:ing)?|drywall)\b/i.exec(asks.join(" "))?.[1].toLowerCase() ?? "work", kind = /^(?:estimate|quote)$/i.test(m[1]) ? "estimate" : "invoice"; return m[2] ? `make an ${kind} for ${m[2]} for ${what} ${read(sum)}` : { say: `Who is the ${kind} for? It will say: ${what}, ${coins(read(sum))}.`, source: "invoice" }; }
  }
  if ((m = /^Who is the (estimate|invoice) for\? It will say: (.+?), \$([\d,.]+\d)/.exec(hers)) && aName(text)) return { as: `make an ${m[1]} for ${/^(?:for )?the /i.test(text) ? "the " : ""}${aName(text).replace(/^the /i, "")} for ${m[2]} ${read(m[3])}` };

  // ── Studying ──
  if ((m = is("(?:help me )?(?:to )?(?:study|prepare|get ready|review|cram)(?: with me)? for (?:my |a |an |the |our )?(\\w+ )?(?:test|exam|quiz|final|midterm)(?: (?:on |this |next )?(?:\\w+day|tomorrow|week|today))?|i (?:have|got) an? (\\w+ )?(?:test|exam|quiz) (?:(?:on |this |next )?(?:\\w+day|tomorrow|week|today))[, ]+(?:and |so )?(?:help me|can you help me|i need to) study"))) { const name = (m[1] ?? m[2] ?? "").trim().toLowerCase(); return /^(?:driving|driver'?s|permit|citizenship|history)$/.test(name) ? null : { say: `Gladly. What is the ${name ? `${name} ` : ""}test on? Say it in a few words, such as “photosynthesis” or “the French Revolution”. Then I go through it with you, with a question after each step. Flash cards are good for the evening before.`, source: "learn" }; }
  if (/^Gladly\. What is the .*?test on\?/.test(hers) && aSubject(text)) return { as: `teach me about ${aSubject(text)}` };
  const topic = () => { for (const each of asks.toReversed()) { const hit = /\b(?:teach me about|(?:it's|test is|quiz is|lesson) (?:on|about)|flash ?cards (?:on|about)|learn about|quiz me (?:on|about)) (.{3,50})$/i.exec(flat(each).replace(TAIL, ""))?.[1]; if (hit && !/^(?:it|that|this|them)\b/i.test(hit)) return hit; } return ""; };
  if (is("(?:make|create|give|write|do)(?: me)?(?: some| a few| a set of)? (?:flash ?)?cards (?:for|on|about|from|of) (?:it|that|this)") && topic()) return { as: `make flash cards about ${topic()}` };
  if (source === "flash" && /\bwriting the cards|making the cards/i.test(hers)) { if ((m = is("(?:only|just|make it|make only|no,? )?(?: ?(?:about|like))? ?(\\d{1,2})(?: (?:cards|of them|is enough|are enough))?")) && Number(m[1]) >= 2 && topic()) return { as: `make ${m[1]} flash cards about ${topic()}` }; if (is("(?:what(?:'s| is) )?(?:the )?first(?: one| card)|start|let's start|let's go|ready|i'm ready")) return { as: "quiz me" }; }

  // ── A fraction ──
  const part = /^(?:(?:so )?exact|)$/.test(source) && (/(?:= ?|\bso )(\d{1,4}\/\d{1,4})(?=[\s.,]|$)/.exec(hers) ?? /^(\d{1,4}\/\d{1,4})\.?\s*$/.exec(hers))?.[1];
  if (part) { if (is("(?:and )?(?:what(?:'s| is) (?:that|it) )?(?:as|in) (?:an? )?(percent(?:age)?|decimal)|what percent(?:age)? is (?:that|it)")) return `what is ${part} as a ${/decimal/i.test(text) ? "decimal" : "percent"}`; if ((m = is(`what(?:'s| is) (?:that|it) of ${NUM}|(?:and )?of ${NUM}`))) return `what is ${part} of ${m[1] ?? m[2]}`; if (is("show me how|how(?: did you get (?:that|it)| do (?:you|i) do (?:it|that)| come)?|explain(?: it| that)?|why") && /Give both|bottom number|tops/i.test(hers)) return { say: `${hers.replace(/^.*?=[^.\n]*\n*/s, "").trim()}\n\nThe bottom number says how big a piece is. Only pieces of the same size can be counted together, so first both get the same bottom number. Then only the tops are counted.`, source: "exact" }; }

  // ── The sky, games, music, pages ──
  if ((m = is("how long (?:would|does|will|did) it take(?: (?:me|us|you))? to drive (?:to (?:the )?(moon|sun|mars|venus|jupiter)|(there))"))) { const name = (m[1] ?? (/^(?:solar|sky)$/.test(source) ? /\b(moon|sun|mars|venus|jupiter)\b/i.exec(`${asks.slice(-3).join(" ")} ${hers}`)?.[1] : "") ?? "").toLowerCase(); if (FAR[name]) return driving(name); }
  if (/\bfull moon\b/i.test(hers) && is("when(?:'s| is) (?:the )?next(?: one| full one)?|when(?:'s| is) it full(?: again)?|when will it be(?: full)?")) return "when is the next full moon";
  if (source === "chess") { if (is("(?:another|a new|one more|new)(?: (?:one|game|round))? (?:but |and )?(?:an? )?(?:easier|easy)(?: one| game| this time)?|(?:an )?easier (?:one|game)")) return { parts: ["new game", "make it easier"], one: true }; if (is("(?:another|a new|one more|new)(?: (?:one|game|round))? (?:but |and )?(?:a )?harder(?: one| game| this time)?|(?:a )?harder (?:one|game)")) return { parts: ["new game", "make it harder"], one: true }; if (is("(?:i'm|im|i am|i'll be|i want|i'll take) (white|black)")) return `i want to play ${/black/i.test(text) ? "black" : "white"}`; }
  if (playing && is("off|turn off|music off|enough(?: music)?|that's enough(?: music)?")) return "stop the music";
  if (source === "music" || playing) { if ((m = is("(?:what|how) about (?:some |the )?((?:rain|ocean|sea|wave|waves|wind|forest|bird|birds|river|fire|fireplace|thunder|storm|night|cricket|crickets|white|brown|pink)(?: (?:sounds?|noise|forest))?)"))) return `play ${m[1]}`; }
  if (source === "poster" && is("(?:use|try|pick|give (?:it|me)|make it) (?:an?|some) (?:different|other|another|new) colou?rs?|(?:use |try )?another colou?r|(?:change|switch) the colou?rs?|different colou?rs?|i don't like the colou?rs?")) { const all = ["green", "blue", "red", "purple"], had = all.findIndex(each => kept(`\\b${each}\\b`, "i").test(hers)); return `make it ${all[(had + 1) % all.length]}`; }

  return null;
}
function hourWords(at) { const hour = at.getHours(), minute = at.getMinutes(); return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour < 12 ? "am" : "pm"}`; }
