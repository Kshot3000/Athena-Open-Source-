/**
 * TIMER-REAL-1: timers and alarms as they are in real life. "I put a pizza in
 * the oven, tell me in 12 minutes", "set a 20 min timer and a 45 min timer",
 * "which one goes off first", "did my tea timer go off", "set a timer for that"
 * right after the eggs, "set my alarm an hour earlier tomorrow". No rule read
 * these, so they went to her model, which holds no timer, or a wrong alarm was
 * set.
 *
 * Most of it becomes a sentence the timers know already, and they still say back
 * what they set. Fixed rules, English, nothing stored, `now` is given.
 * @returns {string | { parts: string[] } | { drop: string[] } | { say: string, about?: object } | null}
 */
import { kept, keptFor, RegExp } from "./kept-pattern.mjs";
import { dueLabel, isKind } from "./athena-reminders.mjs";
import { lasted, nameOf } from "./clocks.mjs";
import { stems } from "./list-words.mjs";
import { SPAN, spanMs } from "./reminder-times.mjs";
import { lengthOf, timerOrder } from "./timer-words.mjs";

const MINUTE = 60_000, flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also|oh|well|um|uh|no|yes|yeah|alright|athena)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:please )?/i, TAIL = /(?:,? (?:please|pls|thanks|thank you|for me|now|ok|okay))*[.!?\s]*$/i;
const whole = source => kept(`^(?:${source})$`, "i"), has = (word, source) => keptFor(word, `^(?:${source})$`);
const LONG = `(?:${SPAN}|(?:an? )?half (?:an )?hour|an hour(?: and a half)?|\\d{1,3} ?m(?:in)?)`, CLOCK = "\\d{1,2}(?::[0-5]\\d)?(?: ?[ap]\\.?m\\.?| o'?clock)?|noon|midnight";
const capital = text => text[0].toUpperCase() + text.slice(1), hour = date => `${date.getHours() % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")} ${date.getHours() < 12 ? "am" : "pm"}`;
const own = timer => nameOf(timer.text).replace(/^your /i, "").replace(/ ?timer$/i, "").toLowerCase();
/** "The tea timer", or "the 20 minute timer" for one without a name. */
const called = timer => own(timer) ? `the ${own(timer)} timer` : `the ${lasted(Math.round((Date.parse(timer.due) - Date.parse(timer.set)) / 1000) * 1000).replace(/(minute|hour|second)s\b/g, "$1")} timer`;
const left = (timer, now) => lasted(Math.ceil(Math.max(0, Date.parse(timer.due) - now) / (Date.parse(timer.due) - now < 600_000 ? 1000 : MINUTE)) * (Date.parse(timer.due) - now < 600_000 ? 1000 : MINUTE));
const since = (timer, now) => capital(lasted(Math.max(1000, now - Date.parse(timer.set))));
const fits = (name, text) => { const asked = stems(name), has = stems(text); return asked.length > 0 && asked.every(word => has.includes(word)); };
const SMALL = /^(?:it|that|this|them|me|us|he|she|i|we|you|they|the|there|one|all|everything|both|time|long|much)$/i;

// ── One sentence that is a whole order ──────────────────────────
const PLACE = "(?:oven|grill|stove|microwave|freezer|dryer|washer|washing machine|dishwasher|air ?fryer|slow cooker|smoker|toaster)";
const IN_IT = new RegExp(`^(?:i |we )?(?:(?:just|have|'ve|already) )*(?:put|got|stuck|threw|popped|placed|started|have|there's)? ?(?:the |a |an |my |some |our )?([a-z][a-z-]*(?: [a-z][a-z-]*){0,2}?)(?:'s| is| are| just went| went| goes)? (?:now )?(?:in|on|into) (?:the |my |our )?${PLACE}(?: now)?[,.;]? (?:and |so |for )?(.+)$`, "i");
const SAY_IN = whole(`(?:(?:tell|call|ping|alert|buzz|warn|nudge|remind) me|let me know|give me a (?:shout|ping|nudge)|(?:set |start )?(?:a |the )?timer(?: for)?|time it(?: for)?|check)?(?: (?:when it's done|to check(?: on)?(?: it| them)?|to take (?:it|them) out))?(?: (?:in|after|for))? ?(?:about )?(${LONG})(?: timer)?`);
// "I'm taking a nap, wake me in half an hour", "my laundry's done at 4, remind me at 4".
const TALK_FIRST = /^(?:i'm|im|i am|we're|we are|i'll be|i will be|i have|i've got|i got|i need to be up|i need|i gotta|i've) [^,.;]{3,50}[,.;] (?:so |and |please |can you |could you )*(?=(?:wake me|set (?:a|an|my) (?:timer|alarm)|timer for)\b)/i;
const WHY_LAST = new RegExp(`^(set (?:an?|my|the) (?:(?:loud|extra|early|quick|big|really|second|new|backup|back-up) )*alarm (?:for|at) (?:${CLOCK})(?: (?:tomorrow|tonight|today|in the morning|tomorrow morning|on \\w+day))?|wake me(?: up)? at (?:${CLOCK})(?: (?:tomorrow|tomorrow morning|in the morning))?)(?:,|\\.|;| because| cause| cuz| bc| since| as)? (?:i|i'm|im|i've|we|we're|my|our|it's|there's|the) (?!want|mean).{3,70}$`, "i");
const SPOKEN = { half: "30 minutes" };
const sized = words => { const said = flat(words).toLowerCase(); return /^(?:an? )?half (?:an )?hour$/.test(said) ? SPOKEN.half : /^an hour and a half$/.test(said) ? "90 minutes" : /^an hour$/.test(said) ? "1 hour" : lengthOf(said); };
const timerFor = (length, name = "") => `set a timer for ${length}${name ? ` for the ${name}` : ""}`;
const minutesOf = length => { const ms = spanMs(length); return ms ? ms / MINUTE : 0; };

function fullOrder(text, now) {
  let m = IN_IT.exec(text);
  if (m && !/^(?:what|how|when|where|why|who|is|are|can|do|does|did|put|set|remind|add|turn|check)\b/i.test(text) && !SMALL.test(m[1])) {
    const when = SAY_IN.exec(m[2].replace(TAIL, "")), length = when && sized(when[1]), name = m[1].replace(/^(?:put|got|just|have|the|a|an|my|some) /i, "");
    if (length) return timerFor(length, name);
    // "The laundry is in the dryer, remind me in 40 minutes to fold it" is a reminder already.
  }
  if (TALK_FIRST.test(text)) return text.replace(TALK_FIRST, "");
  if ((m = WHY_LAST.exec(text))) return m[1].replace(/\b(an?|my|the) (?:(?:loud|extra|early|quick|big|really|second|new|backup|back-up) )+alarm/i, "an alarm");
  if (/^(?:set |start )?(?:an? |my )?(?:(?:loud|extra|early|really|backup) )+alarm (?:for|at) /i.test(text)) return text.replace(/^(?:set |start )?(?:an? |my )?(?:(?:loud|extra|early|really|backup) )+alarm/i, "set an alarm");
  if ((m = has(/alarm/i, `alarm (?:for |at )?((?:${CLOCK})(?: .{2,50})?)`).exec(text))) return `set an alarm for ${m[1]}`;
  if ((m = has(/timer/i, `(?:set |start )?(?:a |the |my )?(?:([a-z]+) )?timer (?:that (?:goes off|ends|rings|is done|stops)|to go off|going off|ending|to end|to ring) at (${CLOCK})`).exec(text))) return `remind me about your ${m[1] ? `${m[1]} ` : ""}timer at ${m[2]}`;
  if (/^(?:wake me(?: up)?|set (?:an?|my) alarm) (?:at|for) (?:sun ?rise|dawn|sun ?up|first light)(?: tomorrow)?$/i.test(text)) return { say: "An alarm needs a time on the clock. Ask me “what time is sunrise tomorrow”, then say “wake me up at” with that time." };
  if (/^(?:set |start |give me |i need |run |do )?(?:an? |the |my )?(?:interval|tabata|hiit|round)s? (?:timer|training timer)\b/i.test(text) || /\btimer\b.{0,40}\b(?:\d{1,2} (?:rounds|sets|times)|seconds on\b.{0,20}\boff)\b/i.test(text)) return { say: "My timers ring one time each, so I can't count rounds. The stopwatch runs beside you and shows the seconds: say “start a stopwatch”." };
  // "Timer 25 minutes laundry", "10 min timer eggs".
  m = has(/timer/i, `(?:set |start )?(?:a )?timer,? (?:for )?(${LONG}),? ([a-z][a-z-]*(?: [a-z][a-z-]*)?)`).exec(text) ?? has(/timer/i, `(?:set |start )?(?:a )?(${LONG})[ -]timer,? ([a-z][a-z-]*(?: [a-z][a-z-]*)?)`).exec(text);
  if (m && !/\b(?:from|until|till|now|later|today|tonight|tomorrow|please|and|or|then|at|in|on|for|to|when|if|after|before|every|long|left|more|less|each|per|my|the|is|was|with|that|instead|app|page|called|named|label\w*)\b/i.test(m[2])) { const length = sized(m[1]); if (length) return timerFor(length, m[2]); }
  m = has(/timer/i, `(?:set |start )?(?:a |the )?(?:timer for (${LONG})|(${LONG})[ -]timer) (?:called|named|labell?ed|and call it|and name it) (?:the |my )?([a-z][a-z' -]{1,30})`).exec(text);
  if (m) { const length = sized(m[1] ?? m[2]); if (length) return timerFor(length, m[3]); }
  // "A 5 minute timer, then another one for 3 minutes after that": the second rings three minutes after the first.
  m = has(/timer/i, `(?:set |start )?(?:a |an )?(?:timer (?:for )?(${LONG})|(${LONG})[ -]timer),? (?:and )?then (?:another |a second |a |one )?(?:one |timer )?(?:for |of )?(?:another )?(${LONG})(?: timer| one)?(?: (?:after that|after it|after the first(?: one)?|right after|afterwards))?`).exec(text);
  if (m) { const first = sized(m[1] ?? m[2]), second = sized(m[3]), sum = first && second ? minutesOf(first) + minutesOf(second) : 0; if (sum && Number.isInteger(sum) && sum < 1440) return { parts: [timerFor(first), timerFor(`${sum} minutes`, "second part")] }; }
  // "A 20 min timer and a 45 min timer": each of them is one by itself.
  if (/^(?:set|start|give me|i need|make|run)?\b.*\btimers?\b.*(?:,| and )/i.test(text) && (text.match(/\btimers?\b/gi) ?? []).length > 1) {
    const pieces = text.split(/,? and (?:also )?(?!a half\b|a quarter\b)|, /i), orders = pieces.map(piece => timerOrder(piece));
    if (pieces.length > 1 && pieces.length < 6 && orders.every(Boolean)) return { parts: orders };
  }
  // "… for the chicken, and remind me to baste it every 10 minutes": the basting ends with the timer.
  m = /^(.*\btimer\b.*?),? and (?:then )?(?:remind|tell) me (?:to |about )?(.{2,60}?) every (\d{1,2}|ten|fifteen|five|twenty) ?min(?:ute)?s?$/i.exec(text) ?? null;
  if (m) { const order = timerOrder(m[1]), length = order && /^set a timer for (.+?)(?: for the .+)?$/.exec(order)?.[1], every = minutesOf(lengthOf(m[3])), all = minutesOf(length ?? ""); if (order && every && all > every) return { parts: [order, `remind me every ${every} minutes until ${hour(new Date(+now + all * MINUTE))} to ${m[2]}`] }; }
  // "Every 10 minutes for half an hour to baste it" kept "half an hour to baste it" as the thing to do.
  m = has(/every/i, `(remind me|tell me|alert me) (?:(?:to |about )(.{2,60}?) )?every (${LONG}|\\d{1,2} ?min) for (?:the next )?(${LONG})(?: (?:to |about )(.{2,60}))?`).exec(text);
  if (m && (m[2] || m[5])) { const length = sized(m[4]), end = length && new Date(+now + minutesOf(length) * MINUTE); if (end && end.getDate() === now.getDate()) return `remind me every ${sized(m[3]) ?? m[3]} until ${hour(end)} to ${m[2] || m[5]}`; }
  return null;
}

// ── Sleep and the alarm ─────────────────────────────────────────
const WAKE_WHEN = /\b(?:what time|when) (?:should|do|would|must|would) i (?:have to |need to )?(?:set (?:my|an|the) alarm|wake up|get up|be up)\b/i, SLEEPS = /\b(\d{1,2}(?:\.5| and a half)?|six|seven|eight|nine) hours\b/i, BED = /\b(?:bed|sleep|asleep|lie down) (?:at|by|around|about) ((?:\d{1,2}(?::[0-5]\d)?(?: ?[ap]\.?m\.?)?)|midnight)(?! hours)/i;
const NUMBERS = { six: 6, seven: 7, eight: 8, nine: 9 };
/** A bedtime: 8 to 11 are the evening, 12 to 4 the night. */
function bedAt(words) { const m = /^(?:about )?(\d{1,2})(?::([0-5]\d))? ?([ap])?\.?m?\.?(?: tonight| at night)?$/i.exec(flat(words)) ?? (/^midnight/i.test(words) ? ["", "12", "00", "a"] : null); if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return null; const at = Number(m[1]) % 12, late = m[3] ? /p/i.test(m[3]) : at >= 7; return (at + (late ? 12 : 0)) * 60 + Number(m[2] ?? 0); }
const onClock = minutes => { const at = (minutes % 1440 + 1440) % 1440; return `${Math.floor(at / 60) % 12 || 12}:${String(at % 60).padStart(2, "0")} ${at < 720 ? "am" : "pm"}`; };
function sleepSum(text) {
  const many = WAKE_WHEN.test(text) && SLEEPS.exec(text)?.[1].toLowerCase(), at = many && BED.exec(text)?.[1]; if (!at) return null;
  const hours = NUMBERS[many] ?? Number(many.replace(" and a half", ".5")), bed = bedAt(at); if (bed === null || !(hours >= 3 && hours <= 14)) return null;
  const up = onClock(bed + hours * 60), slack = onClock(bed + hours * 60 + 15);
  return { say: `For **${up}**. That is ${hours} hours after ${onClock(bed)}. Most people need 15 minutes or so to fall asleep, so ${slack} gives you all ${hours}. Shall I set it for ${up}?`, about: { kind: "offer", order: `set an alarm for ${up}` } };
}

// ── What leans on her last answer ───────────────────────────────
const YES = /^(?:(?:yes|yeah|yep|sure|ok|okay|please|great|perfect)[,.! ]*)+(?:(?:do|set) (?:it|that)|please)?$|^(?:do it|set it|set (?:the|that|an) alarm|go ahead|sounds good)$/i;
const FIRST = /^(?:which(?: (?:one|timer|of them))? (?:is|comes|goes off|rings|ends|is done|finishes|will go off|will ring|is up)|what (?:goes off|rings|ends|is done|finishes|will go off|will ring)) (?:first|next|sooner|soonest|earlier|earliest)$|^which (?:one |timer )?is (?:the )?(?:shorter|shortest)(?: one)?$/i;
const ONE_OF = /^(stop|cancel|end|kill|turn off|delete|pause|resume) the (shorter|longer|(\d{1,3}|five|ten|fifteen|twenty|thirty)[ -]?(?:min(?:ute)?|hour)s?)(?: one| timer)?$/i;
const OTHER = /^(?:how (?:long|much(?: time| longer)?)|what|what's|whats)(?: is| are)?(?: left)?(?: (?:on|for|about|until))? the other(?: one| timer)?(?: (?:left|has|have|got|is at|at))*$|^(?:and|what about|how about) the other(?: one| timer)?$/i;
const BOTH = /^(?:how (?:long|much(?: time| longer)?)|what|what's|whats)(?: is| are| do| have)?(?: left)? (?:on|for|until) (?:both|all|each|all of them|both of them|each one)(?: (?:left|have|got|of them))*$/i;
const PASSED = /^how (?:much time|long) (?:has|have|is|'s)?(?: (?:passed|gone by|elapsed|gone))(?: (?:so far|already|on (?:it|that|the timer|my timer)))*$|^how long has (?:it|the timer|my timer|that) been (?:running|going|on)(?: for)?$/i;
const BEEN_IN = /^how long (?:has|have|is|are) (?:the |my |our )?([a-z][a-z '-]{1,30}?) (?:been )?(?:in|on|cooking|baking|going|in there|in the oven|on the (?:grill|stove)|boiling|drying|washing|running)(?: (?:the )?[a-z]+)?(?: for| now| already)*$/i;
const WENT = /^(?:did|has) (?:my |the |that )?(?:([a-z][a-z '-]{1,30}?) )?(timer|alarm) (?:go off|gone off|went off|ring|rung|rang|end|ended|finish|finished)(?: yet| already| today)?$|^is (?:my |the )([a-z][a-z '-]{1,30}?) timer (?:done|over|up|finished)(?: yet)?$/i;
const NAME_LEFT = /^(?:how much|how many|what)(?: more)? ([a-z][a-z'-]*(?: [a-z][a-z'-]*)?) time (?:is |do i have |have i got |does (?:it|he|she) have )?(?:left|remaining)$/i;
const DONE = /^(?:it's|its|it is|they're|they are|the \w+(?:'s| is| are)) (?:done|ready|finished|cooked|out)(?: already| now| early)?,? (?:so |you can |and )?(?:please )?((?:stop|cancel|turn off|kill|end) (?:the|my|that) (?:\w+ )?timer)$/i;
const WHEN = /^(?:and )?(?:when|what time) (?:will|does|is|would) (?:it|that|this|the timer)(?: (?:go off|ring|end|be done|be up|be over|done|over|up|finish))$/i;
const AM_PM = /^(?:no,? )?(?:i mean[t]? |make it |in the |at |it's |that's )?(am|a\.m\.|pm|p\.m\.|morning|evening|afternoon|at night|night)(?:,? (?:not|please) ?.*)?$/i;
const SHORTER = new RegExp(`^(?:make it |actually )?(${LONG}) (shorter|less|longer)$`, "i");
const EARLIER = new RegExp(`^(?:set|move|make|put|change|push) (?:my|the) (?:wake[- ]up )?alarm (?:for |to |to go off |ring )?(${LONG}|an hour|half an hour) (earlier|later|sooner|ahead|back)(?: (?:for )?(tomorrow|tonight|today))?$|^(?:set|move|make|put|change) (?:my|the) (?:wake[- ]up )?alarm (?:for )?(tomorrow|today) (${LONG}|an hour|half an hour) (earlier|later|sooner)$`, "i");
const THAT = /^(?:(?:set|start|put on|give me|run|do)(?: me)? (?:a |the )?timer|time it|time that|timer)(?: (?:for|on) (?:that|it|this|that long|that time|those|them|the time|as long))?$/i;
const REST = /^(?:(?:set|start|give me|run) (?:a |the )?)?timer (?:for|on) (?:the )?((?:step )?[a-z0-9][a-z0-9 '-]{0,30})$/i;
const STOPPED = { shorter: -1, less: -1, sooner: -1, earlier: -1, ahead: -1, longer: 1, later: 1, back: 1 };
/** The lengths of time an answer names, as the timers write them. */
function lengthsIn(text) {
  const asked = /\bsay [“"]?set a timer for ([^”".]{3,30})/i.exec(String(text ?? "").replace(/[*_]+/g, ""))?.[1]; if (asked) return [sized(asked)].filter(Boolean);
  const seen = []; for (const m of String(text ?? "").replace(/\*\*/g, "").matchAll(/\b(\d{1,3}(?: ?(?:to|-|–) ?\d{1,3})?) ?(?:more )?(minutes?|hours?)\b/gi)) { const each = `${m[1].replace(/ ?[-–] ?/, " to ")} ${m[2].toLowerCase()}`; if (!seen.includes(each)) seen.push(each); }
  return seen;
}
const ask = (say, what = "") => ({ say, about: { kind: "open", open: { kind: "timer", what } } });

function leansOn(text, { open = [], lately = null, just = null, alarms = [], answer = "", recipe = null, told = [], watch = null }, now) {
  const timers = open.filter(r => isKind(r, "timer") && !r.paused && Date.parse(r.due) > now).toSorted((a, b) => Date.parse(a.due) - Date.parse(b.due)), one = just && isKind(just, "timer") && timers.find(r => r.id === just.id) || (timers.length === 1 ? timers[0] : null);
  let m;
  if (lately?.kind === "offer" && YES.test(text)) return lately.order;
  const tell = timer => `${capital(called(timer))}: ${left(timer, now)} left, until ${hour(new Date(timer.due))}.`;
  if (timers.length && FIRST.test(text)) return { say: timers.length === 1 ? `Only one is running. ${tell(timers[0])}` : `${capital(called(timers[0]))}, in ${left(timers[0], now)}. Then ${timers.slice(1).map(timer => `${called(timer)}, in ${left(timer, now)}`).join(", and ")}.`, about: { kind: "when", ids: [timers[0].id] } };
  if (timers.length && (m = ONE_OF.exec(text))) {
    const span = m[3] && sized(m[2].replace(/-/g, " ").replace(/\bmin$/i, "minutes")), hit = span ? timers.filter(t => Math.abs(Date.parse(t.due) - Date.parse(t.set) - spanMs(span)) < 2000) : timers.length === 2 ? [/^shorter/i.test(m[2]) ? timers[0] : timers[1]] : [];
    if (hit.length === 1) return /^(?:pause|resume)$/i.test(m[1]) ? (own(hit[0]) ? `${m[1].toLowerCase()} the ${own(hit[0])} timer` : null) : { drop: [hit[0].id] };
  }
  if (timers.length && BOTH.test(text)) return { say: timers.length === 1 ? `Only one is running. ${tell(timers[0])}` : timers.map(timer => `- ${tell(timer)}`).join("\n"), about: { kind: "timers", ids: timers.map(r => r.id) } };
  if (timers.length && lately && OTHER.test(text)) { const rest = timers.length === 1 ? timers : timers.filter(r => !(lately?.ids ?? []).includes(r.id)); return rest.length ? { say: rest.map(tell).join("\n"), about: { kind: "when", ids: rest.map(r => r.id) } } : null; }
  if (!watch && one && PASSED.test(text)) return { say: `${since(one, now)} so far. ${tell(one)}`, about: { kind: "when", ids: [one.id] } };
  if ((m = BEEN_IN.exec(text)) && !SMALL.test(m[1])) { const hit = timers.filter(r => fits(m[1], own(r))); if (hit.length === 1) return { say: `${since(hit[0], now)} since you set the timer. ${tell(hit[0])}`, about: { kind: "when", ids: [hit[0].id] } }; }
  if ((m = WENT.exec(text))) {
    const name = m[1] ?? m[3] ?? "", kind = (m[2] ?? "timer").toLowerCase(), rows = open.filter(r => isKind(r, kind) && !r.paused), hit = name ? rows.filter(r => fits(name, r.text)) : rows, rang = told.filter(each => isKind(each, kind) && (!name || fits(name, each.text))).at(-1);
    if (rang && (!hit.length || !name)) return { say: `Yes, at ${hour(new Date(rang.ts))}.`, about: null };
    if (hit.length === 1) return { say: kind === "timer" ? `Not yet. ${tell(hit[0])}` : `Not yet. It is set for ${dueLabel(new Date(hit[0].due), now)}.`, about: { kind: "when", ids: [hit[0].id] } };
    if (!hit.length) return { say: `I have no ${name ? `${name} ` : ""}${kind} set, and none rang in this chat.` };
    return kind === "alarm" ? { say: `None rang in this chat. ${hit.length} are set, the next one for ${dueLabel(new Date(Math.min(...hit.map(r => Date.parse(r.due)))), now)}.` } : null;
  }
  if ((m = NAME_LEFT.exec(text))) { const hit = timers.filter(r => fits(m[1], own(r))); if (hit.length === 1) return `how much time is left on the ${own(hit[0])} timer`; }
  if ((m = DONE.exec(text)) && timers.length) return m[1];
  if (WHEN.test(text) && one) return { say: `${capital(hour(new Date(one.due)))}. ${capital(left(one, now))} left.`, about: { kind: "when", ids: [one.id] } };
  if (just && !isKind(just, "timer") && (m = AM_PM.exec(text))) {
    const due = new Date(just.due), late = !/^(?:a|m)/i.test(m[1]), is = due.getHours() >= 12, clock = `${due.getHours() % 12 || 12}:${String(due.getMinutes()).padStart(2, "0")} ${late ? "pm" : "am"}`;
    return is === late ? { say: `Yes, it is for ${dueLabel(due, now)}.`, about: { kind: "when", ids: [just.id] } } : `make it ${clock}`;
  }
  if (just && (m = SHORTER.exec(text))) { const length = sized(m[1]); if (length) return STOPPED[m[2].toLowerCase()] < 0 ? `take ${length} off` : `add ${length}`; }
  if ((m = EARLIER.exec(text))) {
    const length = sized(m[1] ?? m[5]), way = STOPPED[(m[2] ?? m[6]).toLowerCase()], day = (m[3] ?? m[4] ?? "").toLowerCase(), tomorrow = day === "tomorrow" ? 1 : 0; if (!length) return null;
    const on = new Date(now.getFullYear(), now.getMonth(), now.getDate() + tomorrow), same = date => date.toDateString() === on.toDateString(), once = open.filter(r => isKind(r, "alarm") || /^wake up$/i.test(r.text)).filter(r => !day || same(new Date(r.due)));
    const again = alarms.filter(each => !day || each.days.includes(on.getDay()));
    // The one her last answer was about is the one that is meant.
    if (just && once.some(r => r.id === just.id)) return `${way < 0 ? "take" : "add"} ${length}${way < 0 ? " off" : ""}`;
    if (once.length === 1 && !again.length) return day ? `move my alarm ${length} ${way < 0 ? "earlier" : "later"}` : null;
    // One that comes every weekday stays as it is: that day is skipped, and a single one rings instead.
    if (!once.length && again.length === 1 && day && again[0].times.length === 1) return { parts: [`skip my alarm ${day}`, `set an alarm for ${onClock(again[0].times[0] + way * minutesOf(length))} ${day}`] };
    if (!once.length && !again.length) return { say: `I have no alarm${day ? ` for ${day}` : ""} to move. Tell me the time, such as “set an alarm for 6:30${day ? ` ${day}` : ""}”.` };
    const times = [...once.map(r => new Date(r.due)).map(date => date.getHours() * 60 + date.getMinutes()), ...again.flatMap(each => each.times)].toSorted((a, b) => a - b), first = times[0];
    return day ? { say: `There are ${times.length} alarms for ${day}: ${times.map(onClock).join(", ").replace(/, ([^,]*)$/, " and $1")}. Tell me which one, such as “move my ${onClock(first)} alarm to ${onClock(first + way * minutesOf(length))}”.` } : null;
  }
  // "Set a timer for that", right after "7 minutes for a runny middle".
  if (THAT.test(text) && /\b(?:that|it|this|those|them|the time|as long)\b/i.test(text)) {
    const named = lengthsIn(answer), exact = named.filter(each => !/ to /.test(each));
    if (named.length === 1 && exact.length === 1) return timerFor(sized(exact[0]));
    if (named.length) return ask(`For how long? I named ${named.length > 1 ? `${named.slice(0, 3).join(", ").replace(/, ([^,]*)$/, " and $1")}` : named[0]}.`);
  }
  if (recipe?.steps?.length && (m = REST.exec(text)) && !/\d ?(?:min|hour|sec)|^\d+$/i.test(m[1])) {
    const nth = /^step (\d{1,2})$/i.exec(m[1]), timed = recipe.steps.map((step, i) => ({ step, i })).filter(({ step, i }) => step.times.length && (nth ? i + 1 === Number(nth[1]) : fits(m[1], step.text)));
    if (timed.length === 1 && timed[0].step.times.length === 1) { const { label, ms } = timed[0].step.times[0]; return timerFor(sized(label) ?? `${Math.round(ms / MINUTE)} minutes`, nth ? `step ${nth[1]}` : m[1]); }
    if (nth && recipe.steps[nth[1] - 1] && !timed.length) return ask(`Step ${nth[1]} names no time. How long should it run?`, `step ${nth[1]}`);
  }
  return null;
}

/** What `said` asks of the timers and alarms, or null for everything else. `on`: what runs, and what her last answer was about. */
export function timerReal(said, on = {}, now = new Date()) {
  const text = flat(said).replace(LEAD, "").replace(TAIL, ""); if (!text || text.length > 170) return null;
  return leansOn(text, on, now) ?? sleepSum(text) ?? fullOrder(text, now);
}
