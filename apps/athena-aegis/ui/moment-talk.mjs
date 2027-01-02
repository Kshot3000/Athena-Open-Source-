/**
 * MOMENT-TALK-1: what is said a moment later, in words the tools know. "How
 * much is left" and "pause it" with a timer running, "turn them all off" after
 * the alarms, "how long do I have until then" after the dentist, "take off the
 * gas" after what was spent, "when is the next one" after the bills, "double
 * it" with a recipe in the chat. No rule read these, so they went to her model,
 * which holds none of it and says "done" all the same.
 *
 * Fixed rules, English, nothing stored, `now` is given.
 * @returns {string | { say: string, source?: string } | { parts: string[] } | { drop: string[] } | { ask: string } | null} a sentence for the readers after this one, several orders, reminders that go, a question for her own brain, or an answer
 */
import { kept } from "./kept-pattern.mjs";
import { dueLabel, isKind } from "./athena-reminders.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|oh|well|um|uh|no|yes|yeah|alright|wait|actually|now|then|athena)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:please )?(?:just )?/i, TAIL = /(?:,? (?:please|pls|thanks|thank you|for me|now|ok|okay|again))*[.!?\s]*$/i;
/** What a budget of a household is made of. */
const SPENT = /^(?:rent|mortgage|(?:car|truck)(?: payments?| loan| insurance)?|(?:health |home |life |renters )?insurance|grocer(?:y|ies)|food|eating out|dining out|restaurants|gas|fuel|electric(?:ity)?|power|water|utilities|internet|wi-?fi|cable|phones?|phone bill|cell phone|netflix|hulu|spotify|subscriptions?|gym|daycare|child ?care|school|tuition|savings?|loans?|student loans?|credit cards?|clothes|clothing|pets?|pet food|fun|entertainment|gifts|travel|transport(?:ation)?|bus|trash|hoa|taxes|property tax|salary|pay|paycheck|medicine|doctor)$/i;
const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/\b(what|how|who|where|when|that|it|there)s\b/gi, "$1's").replace(/\b(does|is|do|did|ca|wo)nt\b/gi, "$1n't").replace(/\bim\b/gi, "I'm");
const lower = text => text.replace(/^[A-Z](?![A-Z])/, letter => letter.toLowerCase());
const PLACE_ASK = /\b(?:where(?:'s| is)|what(?:'s| is) the (?:capital|population) of|(?:go|going|went|travel(?:ing)?|fly(?:ing)?|move|moving|trip|been) to|(?:live|lives|living|stay|staying|time is it|weather) in|tell me about|show me|visit(?:ing)?) (?:the )?([a-z][a-z .'-]{2,30}?)(?: (?:next|this|tomorrow|on|in|for|with|soon)\b.*)?[?.!]*$/i;

/**
 * @param {string} content
 * @param {object} on
 *   `source` of her last answer and `answer`, its words; `asks`, what the owner said, oldest first;
 *   `lately`, what the last answer about reminders was about, and `open`, the reminders and timers she holds;
 *   `timerNear`, a timer was spoken of and only her own brain answered since; `alarms`, those that repeat;
 *   `entry`, the calendar entry "it" means, and `entryNear`, the one spoken of a little earlier; `spent`, rows written down lately; `knows`, whether a place has a clock;
 *   `recipe`, one stands in the chat; `budget`, a budget is open in the Studio, and `budgeted`, one is kept for what is spent; `wheel`; `note`, the last note
 */
export function momentTalk(content, { source = "", answer = "", asks = [], lately = null, open = [], timerNear = false, alarms = [], entry = null, entryNear = null, spent = [], recipe = false, budget = false, budgeted = false, note = "", joke = false, knows = () => false } = {}, now = new Date()) {
  const text = flat(content).replace(LEAD, "").replace(TAIL, ""); if (!text || text.length > 120) return null;
  const is = form => kept(`^(?:${form})$`, "i").exec(text); let m;

  // ── Timers, reminders, alarms ──
  const timers = open.filter(r => isKind(r, "timer")), near = source === "reminder" || timerNear, ids = lately?.ids ?? [], just = ids.length === 1 ? open.find(r => r.id === ids[0]) : null;
  if (timers.length && near && (!just || isKind(just, "timer"))) {
    if (is("how much(?:'s| is)? (?:still )?left(?: on (?:it|that|the timer|there))?|what(?:'s| is) left(?: on (?:it|that|the timer|there))?|how much (?:more|does it have left|time does it have)|(?:is it|are we|is the timer) (?:almost |nearly )?(?:done|there|up|finished)(?: yet)?|how(?:'s| is) (?:the timer|my timer) (?:doing|going|looking)|how(?:'s| is) the time")) return "how much time is left on the timer";
    if (timers.length === 1 && (m = is("(add|plus|take off|subtract|minus) (\\d{1,3})(?: more)?"))) return /^(?:add|plus)/i.test(m[1]) ? `add ${m[2]} minutes to the timer` : `take ${m[2]} minutes off the timer`;
    if (timers.length === 1 && source !== "reminder") {
      if (is("(?:pause|hold) (?:it|that|the time)|pause")) return "pause the timer"; if (is("(?:resume|unpause|continue|start) (?:it|that)|resume|unpause|go on|keep going")) return "resume the timer"; if (is("(?:stop|cancel|end|kill) (?:it|that)|turn (?:it|that) off|turn off (?:it|that)|i don't need it(?: any ?more)?")) return "cancel the timer";
    }
  }
  const asked = asks.at(-1) ?? "", alarmTalk = alarms.length > 0 && (/\balarms?\b/i.test(asked) || /\byour alarm\b/i.test(answer)) && ["reminder", "routine"].includes(source);
  if (alarmTalk && is("(?:turn|switch|shut) (?:them all|all of them|them|all) off|(?:turn|switch|shut) off (?:all of them|them all|all|every one|everything)|(?:cancel|delete|remove|stop|clear|get rid of) (?:them all|all of them|them|all)")) return "turn off all my alarms";
  if (source === "reminder" && lately) {
    const SURE = "are you sure(?: about that)?|really|did (?:it|that) work|for sure";
    if (lately.kind === "dropped" && is(`(?:did|have) you (?:really )?(?:cancel|delete|remove|stop|drop|do)(?:led|d|ed|ped)? (?:it|that|them)(?: yet)?|(?:is|are) (?:it|that|they) (?:really )?(?:gone|off|cancell?ed|deleted)(?: now)?|so (?:it's|that's|it is) (?:gone|off|cancell?ed|deleted)|${SURE}`)) return { say: "Yes, it is gone. Say “put it back” if you want it again.", source: "reminder" };
    if (just && is(`(?:did|have) you (?:really )?(?:set|save|add|get|got|make|put|write)(?:d|ed)? (?:it|that)(?: down)?|is (?:it|that) (?:set|saved|on)(?: now)?|so (?:it's|that's|it is) set|(?:will you|you'll|you will)(?: really)? (?:remind|tell|wake) me|${SURE}`)) return { say: `Yes: ${dueLabel(new Date(just.due), now)}, ${lower(just.text)}.`, source: "reminder" };
    if (just && is("what (?:did|was it) i (?:just )?(?:ask|asked|tell|told|want|wanted)(?: you)?(?: to)?(?: be)? remind(?:ed)?(?: me)?(?: of| about)?|what (?:will|are) you (?:remind|reminding|going to remind) me(?: of| about)?|what(?:'s| is| was) (?:the reminder|it)(?: for| about)?|what (?:does|will) (?:it|the reminder) say")) return { say: `${dueLabel(new Date(just.due), now).replace(/^./, letter => letter.toUpperCase())}: ${just.text}.`, source: "reminder" };
  }
  // A reminder or an alarm she has just set: its hour, another hour, one more, the second of two.
  if (source === "reminder" && just && !isKind(just, "timer") && ["set", "moved"].includes(lately?.kind)) {
    const due = new Date(just.due), alarm = isKind(just, "alarm") || /^wake up$/i.test(just.text), clock = words => { const plain = /^(\d{1,2})([0-5]\d)$/.exec(words); return plain && words.length > 2 ? `${plain[1]}:${plain[2]}` : words; }, HOUR = "(\\d{1,4}(?::[0-5]\\d)?(?: ?[ap]\\.?m\\.?)?|noon)";
    if (is("(?:at |for )?(?:what time|when)(?: (?:was (?:it|that)|is that|is it for)(?: for)?|(?:'s| is) that)?|when is it|(?:tell me |say )?(?:again )?(?:when(?: (?:is|was) (?:it|that))?|what time(?: (?:was (?:it|that)|is that))?)(?: again)?|for when|what time did (?:you|i) say|what time (?:did you|you) set it(?: for)?")) return { say: `${dueLabel(due, now).replace(/^./, letter => letter.toUpperCase())}: ${just.text}.`, source: "reminder" };
    if (alarm && /^\W*(?:and|also|plus)\b/i.test(content) && (m = is(`(?:and |also |plus )?(?:another (?:one )?|one more |one )?(?:at |for )?${HOUR}(?: too| as well| also)?`)) && Number(/^\d+/.exec(clock(m[1]))?.[0] ?? 12) <= 23) return `${/^wake up$/i.test(just.text) ? "wake me up at" : "set an alarm for"} ${clock(m[1])}`;
    if (!/^\W*(?:and|also|plus)\b/i.test(content) && (m = is(`(?:no,? )?(?:at |make it |try |do |let's say |say |i meant |better )?(?:at )?${HOUR}(?: instead| is better| then| works)?`)) && Number(/^\d+/.exec(clock(m[1]))?.[0] ?? 12) <= 23) return `move it to ${clock(m[1])}`;
    if ((m = is("(?:make it |do it |try |move it to |change it to )?(?:in )?the (morning|afternoon|evening|night)(?: instead)?"))) return `move it to ${{ morning: "9 am", afternoon: "2 pm", evening: "7 pm", night: "9 pm" }[m[1].toLowerCase()]}`;
    if ((m = /(?:^|[,.;] ?|\b(?:so|then|but) )(?:try|make it|do(?: it)?|let's do|let's try|rather|better) (?:on )?((?:(?:this|next) )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|next week)(?: instead)?$/i.exec(text))) return `move it to ${m[1].toLowerCase()}`;
  }
  const two = source === "reminder" && /^(.+?) \(.+\)$/.exec(just?.text ?? "")?.[1], ringing = open.filter(r => two ? r.text === two || r.id === just.id : isKind(r, "alarm") || /^wake up$/i.test(r.text)).toSorted((a, b) => two ? (a.id === just.id) - (b.id === just.id) : Date.parse(a.due) - Date.parse(b.due));
  if (source === "reminder" && ringing.length) {
    if (is("which (?:ones?|alarms?)(?: (?:are|is|do i have)(?: (?:on|set|active|there))?)?|what(?:'s| is| are)? (?:on|set)|how many(?: alarms)?(?: (?:are (?:on|set|there)|do i have))?") && (/alarm|wake/i.test(asks.slice(-2).join(" ")))) return "what alarms do i have";
    if (ringing.length > 1 && (m = is("(?:turn off|switch off|cancel|delete|remove|stop) the (first|second|third|last|earlier|later)(?: one| alarm)?"))) { const at = { first: 0, earlier: 0, second: 1, third: 2, last: ringing.length - 1, later: ringing.length - 1 }[m[1].toLowerCase()], one = ringing[at]; if (one && two) return { drop: [one.id] }; if (one) { const due = new Date(one.due); return `cancel my ${due.getHours() % 12 || 12}:${String(due.getMinutes()).padStart(2, "0")} ${due.getHours() < 12 ? "am" : "pm"} alarm`; } }
  }
  // "Remind me a week before", with a day such as Christmas counted down just now and "it" in the questions since.
  if ((m = is("remind me (?:of it |about it |again )?((?:an?|one|two|three|a couple of|a few|\\d{1,2}) (?:day|week|month)s?|the (?:day|week|night)) (?:before|ahead|in advance|earlier)(?: (?:that|it|then))?")) && ["exact", ""].includes(source)) {
    for (const each of asks.slice(-4).reverse()) { const day = /(?:\b(?:till|until|til|before|when(?:'s| is)|what day (?:is|does)|what date is|how far(?: away| off)? is)|\bhow (?:many|long|far|much)\b.{0,30} to)(?: it)? (?:till |until |to )?((?:the )?(?!it\b|that\b|then\b|this\b|i\b|you\b|we\b)[a-z][a-z' ]{2,30}?)(?: (?:this year|next year|on|fall on))?[?.!]*$/i.exec(flat(each))?.[1]; if (day) return `remind me ${m[1].toLowerCase()} before ${day}`; if (!/\b(?:it|that|then|weeks?|days?)\b/i.test(each)) break; }
  }
  // A note with a day in it: "the plumber is coming Wednesday", "remind me the night before".
  if (note && source === "memory" && (m = is("(?:and )?remind me (?:of (?:it|that) |about (?:it|that) )?(?:the (night|evening|day|morning) before|(?:that|on the) (morning|day)|(?:on )?that day)(?: too| as well)?"))) {
    const day = /\b(?:on |this |next )?((?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i.exec(note)?.[1]; if (!day) return null;
    const names = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], at = (names.indexOf(day.toLowerCase()) + (m[1] ? 6 : 0)) % 7, hour = /night|evening/i.test(m[1] ?? "") ? "8 pm" : "9 am";
    return `remind me ${names[at]} at ${hour} that ${lower(note.replace(/[.\s]+$/, ""))}`;
  }

  // ── The calendar ──
  if (entry) {
    const title = lower(String(entry.title ?? "").trim()); if (!title) return null;
    if (is("how (?:long|much time|many days)(?: do i have| have i got| is (?:it|there|that)| are (?:there|left)| left)?(?: left)? ?(?:until|till|til|before|to) (?:then|that|it)|how far is (?:it|that) (?:away|off)|how far (?:away|off|out) is (?:it|that)|how many days is that|how (?:long|many days)(?: is| are)? left")) return `how long until the ${title.replace(/^(?:the|my) /, "")}`;
    const day = new Date(entry.start); if (Number.isNaN(+day)) return null; const date = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(day);
    if (is("what (?:else )?(?:do i have|have i got|is there|is|'s)(?: going on| on| planned| happening)?(?: else)? (?:that|the same) day|(?:do i have |is there )?anything else (?:on )?(?:that|the same) day|(?:am i|are we) (?:free|busy) (?:that day|the rest of (?:that|the) day)|what else (?:do i have )?(?:that day)")) return `what do i have on ${date}`;
    if (is("what (?:else )?(?:do i have|have i got|is there|is|'s)(?: going on| on| planned| happening)?(?: else)? (?:that|the same) week|(?:do i have |is there )?anything else (?:that|the same) week|(?:am i|are we) busy that week|what does that week look like")) return `what do i have the week of ${date}`;
  }

  if (entry) {
    if ((m = is("(?:(?:add|put in|write down) (?:the |its )?(?:address|place|location)(?: is|:)?|(?:the |its )(?:address|place|location) is)(?: at)? (.{4,80})")) && !/\b(?:book|password|envelope)\b/i.test(m[1])) return `it's at ${m[1]}`;
  } else if (entryNear && !["calendar", "reminder", "list", "track"].includes(source)) {
    const title = lower(String(entryNear.title ?? "").trim()).replace(/^(?:the|my) /, "");
    if (title && is("(?:cancel|delete) (?:it|that)|call (?:it|that) off|take (?:it|that) off(?: (?:my|the) calendar)?")) return `cancel the ${title}`;
    if (title && (m = is("(?:move|push|shift|reschedule|postpone) (?:it|that)(?: back)?((?: to| by)? .{1,30})")) && /\b(?:hours?|minutes?|days?|weeks?|later|earlier|noon|tomorrow|today|tonight|morning|afternoon|evening|[a-z]+day)\b|\bto \d|\d ?[ap]m\b/i.test(m[1])) return `move the ${title}${m[1]}`;
  }
  if ((entry ?? entryNear) && is("(?:invite|send an invite to|send an invitation to) (?:him|her|them|everyone|everybody)(?: too)?|let (?:him|her|them|everyone|everybody) know|send (?:him|her|them|everyone) (?:an )?(?:invite|invitation)")) { const one = entry ?? entryNear; return { say: `I can't send invitations out of the calendar. I can write the message: say “write a text about ${lower(String(one.title))}”, and you send it.`, source: "calendar" }; }

  // ── A list ──
  if (source === "list") {
    const fresh = /^I put\b/i.test(answer), put = /^I put (.{2,80}?) on your (.{2,40}?) list\b|^(.{2,60}?) (?:was|were) already on your (.{2,40}?) list\b/i.exec(answer.replace(/[*_]+/g, "")), things = put && lower(put[1] ?? put[3]), on = put && (put[2] ?? put[4]);
    if (things && !is(".{2,60} instead of .{2,60}") && (m = is("(?:add|put|get|make (?:it|that)|i meant|write) (.{2,40}?)(?: on (?:it|there|the list|my (?:shopping )?list))? instead")) && !/^(?:\d|say\b|a list|it\b|that\b)/i.test(m[1])) return `i meant ${m[1]} instead of ${things}`;
    if (fresh && is("undo (?:it|that)|undo")) return `take ${things} off my ${on} list`;
    if (things && is("(?:take|cross) (?:it|that|them|those) (?:off|out)(?: again)?|(?:remove|delete) (?:it|that|them|those)|(?:i )?(?:don't|do not) need (?:it|that|them|those)(?: after all)?|(?:we|i) (?:have|got) (?:it|that|them|those)(?: already)?")) return `take ${things} off my ${on} list`;
  }

  // ── What was written down and the bills ──
  if (source === "memory" && note) {
    if (is("what (?:did i|was it i|was that i|have i) (?:just )?(?:write|wrote|written|note|noted|save|saved|say|said|put)(?: down)?(?: just now)?|what(?:'s| is| was) (?:the|my|that) (?:last )?note|what does (?:it|the note|my note) say|read (?:it|that)(?: back)?(?: to me)?")) return { say: `Your last note: “${note}”`, source: "memory" };
  }
  // "You have not told me mom's birthday yet. Say …", and then the day alone.
  const birthday = /^You have not told me (.{2,40}?'s? birthday) yet\b/i.exec(answer.replace(/’/g, "'"))?.[1];
  if (birthday && (m = is("(?:(?:it's|it is|its|that's|on|hers is|his is) )?(?:on )?((?:the )?(?:\\d{1,2}(?:st|nd|rd|th)? of )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?(?: (?:the )?\\d{1,2}(?:st|nd|rd|th)?)?(?:,? \\d{4})?|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)")) && /\d/.test(m[1])) return `remember that ${birthday} is ${m[1]}`;
  // "15% of 80 is 12", and then "add that to 80".
  const sum = /^\W*[^.]{0,60}? (?:is|makes|=) (?:about )?([$€£]?[\d,]+(?:\.\d+)?)\W*$/.exec(answer.replace(/[*_]/g, "").split(/\. /)[0])?.[1];
  if (sum && (m = is("(add|subtract|take|plus|minus) (?:that|it) (?:to|from|off|plus) ([$€£]?[\\d,]+(?:\\.\\d+)?)(?: (?:dollars|bucks))?"))) return /^(?:add|plus)/i.test(m[1]) ? `${m[2]} + ${sum}` : `${m[2]} - ${sum}`;
  if (source === "track" && budgeted && is("(?:so )?(?:what(?:'s| is)|how much(?: is|'s)?|how much do i have)(?: still)? left(?: now| over| to spend| for the (?:week|month)| this (?:week|month))?")) return "how much is left of my budget";
  // "It is 2:41 PM on Saturday in London." and then "is it too late to call".
  const there = /\bIt is (\d{1,2}):(\d\d) ([AP])M(?: on \w+)? in ([^.]{2,40})\./.exec(answer.replace(/[*_]/g, ""));
  if (there && is("(?:is (?:it|that) |would (?:it|that) be )(?:too (?:late|early)|(?:ok|okay|a good time|fine|alright))(?: there)?(?: (?:to|for me to|if i) (?:call|ring|phone|text)(?: (?:now|them|him|her|there))*)?|(?:can|should) i (?:still )?call(?: (?:now|them|him|her|there))*|are they (?:awake|asleep|sleeping|up)(?: (?:now|there|yet|still))*")) {
    const hour = Number(there[1]) % 12 + (there[3] === "P" ? 12 : 0), clock = `${there[1]}:${there[2]} ${there[3]}M in ${there[4]}`;
    return { say: hour >= 9 && hour < 21 ? `That is a fine time to call: it is ${clock}.` : hour >= 21 && hour < 23 ? `It is getting late there: ${clock}. Send a message first if it can wait.` : hour >= 7 && hour < 9 ? `It is early there: ${clock}. Most people are up, but a message first is kinder.` : `Most people are asleep there: it is ${clock}. Better wait for their morning.` };
  }
  if (source === "calendar") {
    const before = /\b(?:on|in) my (?:calendar|schedule)\b|\bdo i have\b|\bam i (?:free|busy)\b/i.test(asks.at(-1) ?? ""), DAY = "tomorrow|today|tonight|(?:on |this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:the )?(?:day after tomorrow|weekend|rest of the week)|(?:this |next )?(?:week|weekend|month)";
    if (before && /^Nothing is on your calendar\b/.test(answer.replace(/[*_]/g, "")) && (m = is(`(?:and |what about |how about )?(${DAY})`))) return `what's on my calendar ${m[1]}`;
    const free = /\byou are (?:free|busy) (.{3,40}?)(?:[.,:]|$)/i.exec(answer)?.[1]; if (free && (m = is("(?:add|put|schedule|book|plan) (.{2,60}?) (?:then|at that time|there|for then|in that slot)")) && !/^(?:it|them|that|this)$|\b(?:list|on|to|in)$|\blist\b/i.test(m[1])) return `add ${m[1]} ${free}`;
  }
  if (source === "bills" && is("(?:what|which) other (?:bills|ones)(?: (?:do i have|are there|are due))?|(?:show|tell) me (?:all|the rest)(?: of (?:them|my bills))?|what else (?:do i (?:have to pay|owe)|is due)")) return "what are my bills";
  // "You should get up at 3 am", and then "set an alarm for that".
  if (!source && is("(?:set|make) (?:an |the |my )?alarm for (?:that|then|it)|wake me(?: up)? (?:then|at that time)")) { const named = [...new Set([...answer.matchAll(/\b(?:\d{1,2}(?::[0-5]\d)? ?[ap]\.?m\b\.?|noon)/gi)].map(hit => hit[0].toLowerCase().replace(/[ .]/g, "")))]; const own = named.filter(each => !asks.slice(-3).some(ask => ask.toLowerCase().replace(/[ .]/g, "").includes(each))); if (own.length === 1) return `set an alarm for ${own[0].replace(/(?=[ap]m$)/, " ")}`; }
  // "Definitely: D-E-F…", and then "use it in a sentence".
  const spelled = /^\W*([A-Z][a-z'-]+)\W*: ?[A-Z](?: ?- ?[A-Z']){1,}/.exec(answer)?.[1];
  if (spelled && is("(?:use|put) it in a sentence|(?:give me )?an? example(?: sentence)?|what(?:'s| does) it mean|define it|what(?:'s| is) (?:the|its) (?:meaning|definition)")) return /mean|defin/i.test(text) ? `what does ${spelled.toLowerCase()} mean` : { ask: `use ${spelled.toLowerCase()} in a sentence` };
  const voiced = /\bchange your voice\b/i.test(answer) || /\b(?:talk|speak|voice|talking|speaking)\b/i.test(asks.slice(-4).join(" ")) && /\b(?:voice|volume|loud(?:er)?|quiet(?:er)?)\b|\bI(?:'ll| will)? (?:speak|talk)\b/i.test(answer);
  if (voiced && (m = is("(?:and |a (?:bit|little) )?(?:make (?:it|that|you) |go |speak |talk )?(?:a (?:bit|little) )?(slower|faster|louder|quieter|softer)"))) return `speak ${m[1].toLowerCase()}`;
  if (voiced && is("(?:go )?back to normal|normal(?: speed)?|(?:make it |go |speak )?(?:like )?(?:normal|before)|reset(?: it)?")) return "speak normally";
  if (/^The text is at \d+%/.test(answer) && is("go back|(?:make it |put it |change it )?(?:back(?: to normal)?|normal|like before|how it was)|undo(?: (?:it|that))?|too (?:big|large|small)")) return /too small/i.test(text) ? "make the text bigger" : /too/i.test(text) ? "make the text smaller" : /normal/i.test(text) ? "make the text normal" : /\b(?:smaller|tiny)\b/i.test(asks.at(-1) ?? "") ? "make the text bigger" : "make the text smaller";
  if (/^Quite a lot, and it stays on this device/.test(answer) && (m = is("(?:show me|open|tell me about|what about) (?:the )?(music|calendar|photos?|maps?|books?|games?|weather|reminders?|lists?|notes?|files?|world|studio|translat(?:or|ing)|bills?)(?: (?:one|thing|part|tool|page))?"))) return `open ${m[1].toLowerCase()}`;
  // "Set an alarm for 6 30 every weekday": heard or typed without the colon.
  if (/\b(?:alarm|remind me|wake me)\b/i.test(text) && (m = /\b(at|for) (\d{1,2}) ([0-5]\d)\b(?= (?:every|on|each|daily|weekdays|am|pm)\b)/i.exec(text)) && Number(m[2]) < 24) return text.replace(m[0], `${m[1]} ${m[2]}:${m[3]}`);
  if (source === "" && /\b(?:store|supermarket|grocer(?:y|ies)|shopping|costco|walmart|target|aldi)\b/i.test(asks.at(-1) ?? "") && /^\W*(?:(?:ok|so|hey|alright)\W+)?(?:i'?m|i am|we'?re|we are|heading|going|off) (?:at|in|going|heading|off|to|on my way)\b/i.test(asks.at(-1) ?? "") && is("what (?:do|did) (?:i|we) (?:need|want)(?: (?:to (?:buy|get)|from there|again|to pick up))*|what (?:should|do) (?:i|we) (?:buy|get)|what(?:'s| is) (?:on )?(?:the|my) list")) return "what is on my shopping list";
  if ((/^\W*A (?:dog|cat) of [^.]{1,20} is about as old as a person/i.test(answer)) && (m = /^(?:what about |how about )?(?:my |our |the |a )?(dog|cat),? ?(?:(?:he|she|it)'?s|(?:he|she|it) is|is|of|who is|who's)? ?(\d{1,2})(?: years old)?$/i.exec(text))) return `how old is my ${m[1].toLowerCase()} in human years, it is ${m[2]}`;
  const warm = /\bis (?:about )?(-?[\d.]+) ?°([CF])\W*$/.exec(answer.replace(/[*_]/g, "").trim()); if (warm && (m = is("(?:and )?(?:now )?back to (celsius|fahrenheit|c|f)")) && m[1][0].toUpperCase() !== warm[2]) return `convert ${warm[1]} ${warm[2].toLowerCase()} to ${m[1][0].toLowerCase()}`;
  if (source === "recorder" && !/\bwell done\b/i.test(content) && is("(?:i'm |i am |all )?(?:done|finished)|that's (?:it|all)|that is (?:it|all)|(?:ok )?stop(?: now)?|end(?: it)?")) return "stop recording";
  const WHEN = "today|yesterday|this (?:week|month|year)|last (?:week|month|year)|so far(?: today| this week| this month)?";
  if ((m = is(`how many (push-? ?ups|sit-? ?ups|pull-? ?ups|squats|burpees|lunges|crunches|steps) (${WHEN})`))) return `how many ${m[1]} did i do ${m[2]}`;
  if ((m = is(`how many (miles|kilometers|km) (${WHEN})`))) return `how many ${m[1]} did i run ${m[2]}`;
  if ((m = is(`how (?:much|many hours of) sleep (${WHEN}|last night)`))) return `how much did i sleep ${m[1]}`;
  if ((m = is(`how (?:much|many glasses of|many cups of) water (${WHEN})`))) return `how much water did i drink ${m[1]}`;
  if ((m = is(`how much (?:money )?(?:on|for) ([a-z][a-z ]{2,24}?) (${WHEN})`))) return `how much did i spend on ${m[1]} ${m[2]}`;
  if (["list", ""].includes(source) && is("what (?:did i say|was it|was|were) (?:i was |i'm |i am |we were |we're |was i )?(?:out of|running (?:low|out)(?: of| on)?)")) return "what is on my shopping list";
  if (source === "music" && /^I (?:cannot|can't) play\b/.test(answer)) {
    if ((m = is("(?:play |try |maybe |how about )?something (slower|calm(?:er)?|soft(?:er)?|quiet(?:er)?|relaxing|mellow|slow|faster|happy|happier|upbeat|bright|lively)(?: then)?"))) return `play something ${/fast|happ|upbeat|bright|lively/i.test(m[1]) ? "happy" : "calm"}`;
    if (is("stop(?: it| that)?|never ?mind|forget it")) return { say: "All right. Nothing is playing.", source: "music" };
  }
  if (source === "track" && /^written down\b/i.test(answer.replace(/[*_]/g, "")) && (m = /^\W*(?:and|plus|also|and also) (?:(?:i )?(?:did|had|went on|went for) )?((?:an? )?(?:\d+(?:\.\d+)?|one|two|three|four|five|half)[ -](?:a )?(?:miles?|minutes?|hours?|km|kilometers?|k)[ -](?:of )?(?:run|walk|swim|bike ride|ride|hike|jog|running|walking|swimming|biking|yoga))$/i.exec(flat(content).replace(TAIL, "")))) return `log ${m[1].replace(/^an? /i, "")}`;
  const logTalk = asks.slice(-3).join(" ");
  if (source === "track" && /\b(?:weigh|weighed|weight)\b/i.test(logTalk)) {
    if ((m = is("(?:and )?what (?:was|were) (?:i|it|my weight) (last week|last month|yesterday|before|a week ago|a month ago)"))) return `what did i weigh ${m[1]}`;
  }
  const pills = ["track", "reminder"].includes(source) && /\b(?:took|take|taken) my (.{3,30}?)(?: (?:this|at|just|already|today|yesterday|now|again)\b.*)?[.!?]*$/i.exec(asks.findLast(each => /\b(?:took|take|taken) my\b/i.test(each)) ?? "")?.[1];
  if (pills) {
    if ((m = is("((?:did|have) i(?: already)?|when did i(?: last)?|what time did i) (take|taken) (?:it|them|those|that)( .{2,30})?"))) return `${m[1]} ${m[2]} my ${pills}${m[3] ?? ""}`;
    if ((m = is("remind me (?:again |about (?:it|them) |to take (?:it|them) )?(?:again )?((?:tonight|tomorrow|this (?:evening|afternoon)|at|in|every)\\b ?.{0,30})")) && !/\b(?:to|about|that|i|before|after|for)\b(?! \d)/i.test(m[1])) return `remind me ${m[1]} to take my ${pills}`;
  }
  if (source === "track" && spent.length && (m = is("(?:take|leave|cross) (?:off |out |away )?(?:the |my |that )?(.{2,30}?)(?: off| out| away| one)?|(?:remove|delete|scratch|forget|drop|erase|undo) (?:the |my |that )?(.{2,30}?)(?: one)?"))) {
    const name = (m[1] ?? m[2]).toLowerCase(), hits = spent.filter(row => String(row.text).toLowerCase().split(/\W+/).includes(name.replace(/^for /, "").replace(/ (?:money|one|entry)$/, ""))); if (hits.length === 1 && /^(?:take|leave|cross) .*(?:off|out|away)|^(?:remove|delete|scratch|forget|drop|erase|undo)/i.test(text)) return `delete the ${hits[0].value} for ${hits[0].text}`;
  }
  if (source === "track" && /\bundo\b/i.test(answer) && is("(?:put|bring|add) (?:it|that|them) back(?: in)?|(?:i )?(?:want|need) it back|no,? leave it")) return "undo";
  if (source === "bills") {
    if (is("(?:when|what|which)(?:'s| is)? (?:one )?(?:the |my )?next(?: (?:one|bill|payment))?(?: due)?|what(?:'s| is) (?:coming up|due) next|which (?:one )?(?:is|comes) (?:first|next)")) return "when is my next bill";
    if (is("(?:what(?:'s| is) |what are )?(?:the |my )?total(?: (?:each|a|per|every) month| monthly| for (?:the|each) month| of (?:all|everything))?|how much (?:is|does|do) (?:that|it|they|everything|all of (?:it|them)|this)(?: (?:come|add up) to| cost(?: me)?| all)?(?: (?:each|a|per|every) month| altogether| in all| in total| together)?|what (?:does|do) (?:that|it|they) (?:come|add up) to(?: .{2,20})?|add (?:them|it|that)(?: all)? up")) return "how much are my bills each month";
  }

  // ── Cooking, the budget, jokes ──
  if (recipe && ["cook", "", "exact"].includes(source) && (m = is("(double|triple|halve) (?:it|that|this|everything)|make (?:it )?(double|half)(?: (?:of )?(?:it|that))?|(?:make )?(twice|half) (?:as much|the amount)|cut (?:it|that) in half")) && !/^\W*-?\d[\d.,]*\W*$/.test(answer) && !/^\D{0,40}\d[\d.,]*\s*(?:is|=|÷|×)/.test(answer)) return /tripl/i.test(text) ? "triple the recipe" : /hal[fv]/i.test(text) ? "halve the recipe" : "double the recipe";
  if (budget && source === "studio") {
    if ((m = is("(?:i |we )(?:make|earn|get|bring home|take home|get paid)(?: about| around)? \\$?([\\d,.]+k?)(?: dollars| bucks)?(?: (?:a|per|each|every) month| monthly)?(?: after tax(?:es)?)?"))) return `my income is ${m[1]}`;
    if ((m = is("(?:the |my |our )?([a-z][a-z ]{2,24}?)(?:'s| is| are| costs?| runs?)(?: about| around| me)? \\$?([\\d,.]+)(?: dollars| bucks)?(?: (?:a|per|each|every) month| monthly)?")) && !/^(?:it|that|this|income|what|how)$/i.test(m[1]) && (/[$]|\b(?:dollars|bucks|month|monthly)\b/i.test(text) && !/ (?:and|when|a) /i.test(m[1]) || SPENT.test(m[1]))) return `set ${m[1]} to ${m[2]}`;
    if (is("(?:what(?:'s| is)|how much(?: is|'s)?|how much (?:do|will) i have) (?:still )?left(?: over)?(?: (?:after that|then|now|at the end|each month))?|how much can i (?:save|spend)(?: (?:then|now|a month|(?:on|for) .{2,24}))?")) return "what is left over";
  }
  if (joke && is("(?:an?|tell me an?|got an?|how about an?|do an?) (?:clean|funnier|better|shorter|short|good|different|new|other|nicer|quick|sillier|silly)(?: one| joke)?|(?:one|a joke) (?:for|that) (?:(?:my |the )?kids?|a (?:kid|child)|(?:is )?clean|i can tell (?:my|the) kids?)|(?:a )?(?:funnier|better|clean|cleaner|new) one")) return "another one";

  if (source === "roomplan" && (m = is("(?:it's|it is|the room is|my room is|that room is|it measures|its size is|about|roughly) (?:about |around |roughly )?(\\d{1,2}(?:\\.\\d)?) ?(?:by|x|×) ?(\\d{1,2}(?:\\.\\d)?)(?: ?(?:feet|ft|foot))?"))) return `make the room ${m[1]} by ${m[2]}`;
  if (source === "flash" && is("(?:(?:give|show|ask) me )?(?:some |a few |a bit |much )?(?:harder|easier|tougher|simpler|more difficult)(?: (?:ones?|cards?|questions?|words?))?|make (?:it|them) (?:a bit |much )?(?:harder|easier)|something (?:harder|easier)")) return { say: "The set stays as it is, but it learns with you: what you know comes back later and later, what you miss comes back soon. For other cards, say “quiz me on” and a subject.", source: "flash" };

  // ── "There": the place the owner named a moment ago ──
  if (!["world", "map", "sky", "solar"].includes(source) && /\bthere\b/i.test(text) && (m = is("(?:and )?(what time is it|what(?:'s| is) the time|what(?:'s| is) the weather(?: like)?|how(?:'s| is) the weather|is it (?:raining|cold|hot|warm|snowing|sunny|dark|day|night)) (?:over |out )?there(?: (?:now|right now|today))?"))) {
    for (const each of asks.slice(-3).reverse()) { const place = PLACE_ASK.exec(flat(each))?.[1]?.trim(); if (place && knows(place)) return `${/time/i.test(m[1]) ? "what time is it" : /weather/i.test(m[1]) ? "what is the weather" : lower(m[1])} in ${place.replace(/(^|[\s-])[a-z]/g, letter => letter.toUpperCase())}`; }
  }
  // ── A code for the wifi that was spoken of ──
  if (/\bwi-?fi\b/i.test(asks.slice(-3).join(" ")) && is("(?:make|create|give me|show me)(?: me)? (?:a |the )?(?:qr )?(?:qr|code)(?: code)? (?:for|of|with|to) (?:it|that|this)")) return "make a qr code for my wifi";
  if ((m = is("how (?:much|many \\w+) (?:do|would|am) i(?: weigh)? in (kilos?|kilograms?|kgs?|pounds|lbs|stone) if (?:i'm|i am|i weigh) ([\\d.]+) ?(pounds?|lbs?|kilos?|kgs?|stone)"))) return `what is ${m[2]} ${m[3]} in ${m[1]}`;
  return null;
}
