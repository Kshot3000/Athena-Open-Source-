/**
 * BRIEFING-TALK-1: a morning briefing is changed, paused and asked about in
 * plain words, once she does one by herself.
 *
 *   "move my briefing to 7:30", "make my briefing half an hour earlier"
 *   "add sports to my morning briefing", "leave the news out of it"
 *   "skip my briefing tomorrow", "pause it for a week", "turn it back on"
 *   "what's in my morning briefing", "stop my morning briefing"
 *   "set up a morning briefing at 7 with the weather and my calendar"
 *
 * Pure logic, no DOM and no model. Her model holds no routines, so left to it
 * all of these were only promises. A briefing is an ordinary routine that asks
 * (ui/routines.mjs): what it may hold, its times and its days off stay there.
 */
import { RegExp } from "./kept-pattern.mjs";
import { LEAD, TAIL } from "./reminder-moves.mjs";
import { offDays } from "./reminder-mend.mjs";
import { digitClocks, spanMs } from "./reminder-times.mjs";
import { lengthOf } from "./timer-words.mjs";
import { ROUTINE_LIMITS, afterRoutine, asksIn, dayWords, findRoutines, knownPart, nextTimes, offWords, parseRoutineCommand, putSteps, routineLine, whatWords, whenWords } from "./routines.mjs";

const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim();
const PART = "(?:morning|evening|nightly|night|afternoon|midday|lunch(?:time)?|bedtime|wake-?up)", OFTEN = "(?:daily|weekday|weekend|weekly|usual|regular|own|new)";
const CLOCK = "(?:noon|midday|midnight|\\d{1,2}(?:[:.]\\d{2})?(?: ?[ap]\\.?m\\b\\.?)?)", ABOUT = "(?:weather|news|calendar|sports?|market|stock)";
const OWN = "(?:my|the|your|that|this|our)", QUALITY = `(?:(?:${PART}|${OFTEN}|${CLOCK}|${ABOUT}) )`;
// "My briefing", "the 7:30 briefing", "my daily update", "my morning routine".
// "Update", "report" and "summary" alone are about somebody's work.
const REF = new RegExp(`(?<![\\w'])(?:(?:${OWN}|(today|tomorrow|tonight|this morning|this evening)'?s) )?(?:(${QUALITY}*)(briefings?|rundown)|(${QUALITY}*(?:${PART}|daily|weekday) )(brief|update|report|summary|catch-?up)|(?<=(?:${OWN}) )(${QUALITY}*)(routines?))(?![\\w'-])`, "i");
const S = "§";

/** The sentence with the briefing as "§", and which one it names: { text, query, noun, own }, or null. */
function refIn(text) {
  const hit = REF.exec(text); if (!hit) return null;
  const query = flat(hit[2] ?? hit[4] ?? hit[6]).toLowerCase().replace(new RegExp(`\\b${OFTEN}\\b`, "gi"), " "), noun = (hit[3] ?? hit[5] ?? hit[7]).toLowerCase();
  const day = hit[1] ? ` ${hit[1].toLowerCase()}` : "";
  return { text: `${text.slice(0, hit.index)}${S}${day}${text.slice(hit.index + hit[0].length)}`, query: flat(query), noun, many: /s$/.test(noun), sure: /^(?:my|your|our)\b/i.test(hit[0]) || new RegExp(`\\b(?:${PART}|daily)\\b`, "i").test(hit[0]), strong: /^(?:briefings?|rundown)$/.test(noun) };
}
/** "Brief me at 7 instead" names the briefing by what she does. */
const asNoun = text => text.replace(/\b(?:briefing|catching) me(?: up)?\b/i, "my briefing").replace(/^(only |just )?(?:brief|catch) me(?: up)? (only |just )?(?=(?:on |at )?(?:week|(?:sun|mon|tues|wednes|thurs|fri|satur)day))/i, (all, before, after) => before || after ? "only do my briefing " : all)
  .replace(/^(?:don't|do not) (?:brief|catch) me(?: up)?\b/i, "skip my briefing").replace(/^(?:brief|catch) me(?: up)? (at .+?) (?:instead|from now on)$/i, "move my briefing to $1");
const re = pattern => new RegExp(`^(?:${pattern})$`, "i");
const LATER = "(?: (?:please|now|again|too|also|as well|instead|from now on|every (?:day|morning|evening|night|time)))*", THING = "(.{2,60}?)", GOOD = "(?: (?:any ?more|any longer|for good|forever|completely|entirely|altogether|now|every (?:day|morning|evening|night)))*";

const ON = [re(`(?:resume|unpause|restart|reactivate|re-?enable|bring back|continue|unskip|don't skip|do not skip) ${S}${LATER}`), re(`(?:turn|switch) ${S} (?:back )?on${LATER}`), re(`(?:turn|switch) (?:back )?on ${S}${LATER}`), re(`start (?:doing )?${S} again`)];
const STOP = [re(`(?:stop|end|quit)(?: (?:doing|giving me|reading me|reading|showing me|with|sending me))? (?:all )?${S}${GOOD}`), re(`(?:cancel|delete|remove|turn off|switch off|shut off|disable|get rid of|scrap|kill|drop|end) (?:all )?${S}${GOOD}`), re(`(?:turn|switch|shut) ${S} off${GOOD}`), re(`i (?:don't|do not|no longer) (?:want|need|like)(?: to (?:hear|get|have|see))? ${S}${GOOD}`), re(`(?:no more|no) ${S}${GOOD}`)];
const OFF = re(`(skip|pause|suspend|hold|mute|silence|cancel|stop|no|turn off|switch off|leave out|don't (?:do|give me|run|play|read(?: me)?|start|show(?: me)?)|do not (?:do|give me|run|play|read(?: me)?|start|show(?: me)?)|i (?:don't|do not|won't) (?:need|want)) ${S}(?:,? (.+))?`);
const RUN = re(`(?:(?:run|start|play|do|begin|give me|read(?: me)?|show(?: me)?|tell me|let's (?:do|hear|have)|let me (?:hear|see|have)|i(?:'m| am) ready for|can i (?:get|have|hear|see)|i(?:'d like| want) to (?:hear|see)|time for) )?${S}(?: (?:now|right now|please|again|early|today|this morning|this evening|tonight))*`);
const WHAT = [re(`(?:what|which (?:things|parts))(?:'s| is| are| do i have| do you have| have i got)?(?: all)? (?:in|on|part of|included in|set up in) ${S}`), re(`what (?:does|do|will|is) ${S} (?:have|include|contain|cover|say|do|tell me|about|made of)(?: in it)?`), re(`what do (?:i|you) (?:get|have|tell me|say|read|do|cover) (?:in|for|on|during) ${S}`),
  re(`(?:when|what time|what days?|how often|at what time)(?:'s| is| does| do| will| are)?(?: i get| you do| you give me| it)? ?${S}(?: (?:come|start|run|play|happen|set for|scheduled(?: for)?|be|coming|on|at|next|due|go off|set|again))*`), re(`when(?:'s| is) (?:the )?next ${S}`),
  re(`(?:do i (?:still )?have|have i got|is there|did (?:i|you) set up)(?: an?| any)? ?${S}(?: (?:set up|on|scheduled|running|now))*`), re(`(?:is|are) ${S} (?:still )?(?:on|off|paused|active|set|set up|running|working|scheduled)`), re(`(?:tell me (?:more )?about|check|describe|how is|how's) ${S}(?: set up)?`)];
const BY = new RegExp(`(?<=${S} )(back|up)(?: by)? (.+)$`, "i"); // "Push it back an hour" is later, "move it up an hour" earlier.
const TIMED = re(`(?:change|move|set|switch|reschedule|shift|push|bring|make|start|do|have|give me|run|play|put|adjust|i (?:want|need|would like)|i'd like) (?:the (?:time|days?) (?:of|for) )?${S}(?: time)?,? (?:(?:to be|to come|to start|to run|to|for|be|come|start|run|happen|back|forward|up) )*(.+)`), SHOULD = re(`${S} (?:should|needs to|has to|must|ought to) (?:be|come|start|run|happen)(?: only)? (.+)`), ONLY = [re(`(?:i )?(?:only|just) (?:do|give me|run|want|need|have|play|make)? ?${S} (?:on |to be on )?(.+)`), re(`${S} (?:only|just) (?:on )?(.+)`), re(`(?:do |give me |run |make |have )?${S} (?:on )?(.+?) only`)];
const HAS = [re(`(?:is|are) ${THING} (?:in|on|part of|included in) ${S}`), re(`(?:does|do|will) ${S} (?:have|include|contain|cover|tell me) ${THING}`)], MISSED = re(`(?:why (?:didn't|did not|don't|do not) (?:i|you) (?:get|give me|do|hear|read|run)|i (?:didn't|did not|never) (?:get|hear|have)|you (?:didn't|did not|forgot|never) (?:to )?(?:give me|gave me|do|did|read|run)|where(?:'s| is| was)|i missed|you missed|what happened to) ${S}(?: (?:today|yesterday|this morning|this evening|tonight|yet))*|why (?:didn't|did not|doesn't|does not) ${S} (?:run|come|start|play|work|happen)(?: (?:today|this morning|this evening))?`);
const JUST = [re(`(?:make|change|cut|keep) ${S}(?: down)?(?: to)? (?:only|just) ${THING}`), re(`(?:only|just) (?:give me|tell me|read me|have|put|keep|do|i want) ${THING} (?:in|on|for|during) ${S}`), re(`(?:i )?(?:only|just) want ${THING} (?:in|on|for|during) ${S}`)];
const EDIT = re(`(?:how (?:do|can|would) i |can i |(?:is it possible|how) to )?(?:change|edit|update|adjust|customi[sz]e|modify|fix|set up|reschedule|move|shorten|improve|stop|cancel) ${S}|what (?:else )?can (?:i|you) (?:put|have|add|get|do|include) (?:in|on|to|with) ${S}`), LENGTH = re(`(?:make|keep) ${S} (?:a (?:bit|little) )?(?:shorter|longer|short|quicker|briefer|simpler|better|smaller)|shorten ${S}|${S} is too (?:long|short|slow)`);
const FIRST = [re(`(?:put|move|have|play|do|read|give me) ${THING} (?:first|at the (?:start|beginning|top)|to the (?:start|beginning|top|front)|up front) (?:in|of|on) ${S}`), re(`(?:start|begin|open) ${S} with ${THING}`), re(`(?:put|add|move) ${THING} (?:to|at) the (?:start|beginning|top|front) of ${S}`)], LAST = [re(`(?:end|finish|close) ${S} with ${THING}`), re(`(?:put|move) ${THING} (?:last (?:in|on)|(?:to|at) the (?:end|bottom) of) ${S}`)];
const SWAP = [re(`(?:replace|swap|switch|exchange|change|trade)(?: out)? ${THING} (?:with|for|to|by) ${THING} (?:in|on|from) ${S}`), re(`(?:replace|swap|switch|exchange|change)(?: out)? ${THING} (?:in|on|from) ${S} (?:with|for|to|by) ${THING}`), re(`in ${S},? (?:replace|swap|change) ${THING} (?:with|for|to) ${THING}`)], INSTEAD = re(`(?:i want |put |have |give me |add |use )?${THING} instead of ${THING} (?:in|on) ${S}`);
const ADD = [re(`(?:add|put|include|get|throw in|squeeze in|have|i(?:'d| would)? (?:also )?(?:want|like|need)|also (?:add|include|put|give me|tell me)|give me|tell me) (?:also )?${THING} (?:to|in|into|on|onto|as part of|at the end of|to the end of|with|during) ${S}${LATER}`), re(`(?:have |make |let )?${S} (?:should |to |must |could |can )?(?:also )?(?:include|have|contain|cover|tell me|give me)(?: also)? ${THING}${LATER}`), re(`(?:expand|extend) ${S} with ${THING}`)];
const DROP = [re(`(?:remove|take|drop|delete|cut|leave|exclude|omit|skip|cancel|stop|get rid of|lose|keep)(?: out)? ${THING}(?: out| off| away)? (?:from|of|in|out of|off|on) ${S}${GOOD}`), re(`(?:stop|quit) (?:telling me|giving me|reading me|reading|showing me|including|doing)(?: about)? ${THING} (?:in|on|during|with) ${S}`), re(`(?:i (?:don't|do not) (?:want|need|like|care (?:for|about))|no more|no|don't (?:tell me|give me|read me|include|do)|do not (?:tell me|give me|read me|include|do))(?: to hear| any)?(?: about)? ${THING} (?:in|on|as part of|with|during) ${S}${GOOD}`), re(`(?:do |give me |make |have )?${S} without ${THING}`), re(`${S} (?:doesn't need|shouldn't (?:have|include)|does not need|should not (?:have|include)) ${THING}`)];
// "Stop giving me the news every morning": the part of a day says which one.
const NO_PART = re(`(?:stop|quit|don't|do not|no need to) (?:giv|tell|read|show|do)(?:e|ing)?(?: me)?(?: about)? ${THING} (?:(?:every|each) (?:day|weekday|${PART})|in the (?:morning|evening)s?|at night)${GOOD}`);

// Right after she spoke of one, "it" or nothing at all means that one.
const IT = /\b(?:it|that|this)\b/i, JUST_DROP = re(`(?:(?:and|but|no|ok|okay|actually)[, ]+)*(?:(?:leave|take|cut|keep) (.{2,40}?) out|(?:leave|take|cut) out (.{2,40}?)|(?:without|no|not|skip|drop|remove|no need for|i don't (?:want|need)) (.{2,40}?))`), JUST_ADD = re(`(?:(?:and|but|ok|okay|yes|actually)[, ]+)*(?:(?:also|and)(?: (?:add|include|give me|tell me))? (.{2,60}?)|(?:add|include|put in|throw in) (.{2,60}?)|with (.{2,60}?))${LATER}`);

// ---- a new one ----
const MAKE = re(`(set up|create|make(?: me)?|start(?: giving me| doing)?|schedule|add|give me|get me|i want|i need|i'd like|i would like|i'd love|build|have|turn on|switch on|do)? ?(?:to (?:get|have) )?(?:(?:an?|another|my|the) )?(?:new )?((?:${PART}|daily|weekday|weekend) )?(briefing|rundown|brief|update|catch-?up)(?: for me)?(?:,? (.+))?`);
const DAYS = "(?:(?:every|each) (?:single )?(?:day|morning|evening|afternoon|night|weekday|weekend|(?:(?:sun|mon|tues|wednes|thurs|fri|satur)day(?:,? and |, )?)+)|on (?:weekdays|weekends)|(?:on )?(?:(?:sun|mon|tues|wednes|thurs|fri|satur)days(?:,? and |, )?)+|weekdays|weekends|daily|in the mornings?|in the evenings?)";
const WHEN = re(`(?:(?:(?:for|at|around|by) ${CLOCK}|${DAYS})[, ]*)+`), HOLDS = new RegExp(`(?:^|[, ]+)(?:with|including|that (?:has|includes|covers|gives me|tells me|reads me)|(?:which|and) (?:has|includes)|containing|covering|to tell me|and tell me) (.+?)(?=,? (?:(?:for|at|around) ${CLOCK}|${DAYS})(?:[, ]|$)|$)`, "i");
/** "Set up a morning briefing at 7 with the weather" as the order the routines read, or null. */
function made(text, now) {
  const m = MAKE.exec(digitClocks(text)); if (!m) return null;
  const verb = (m[1] ?? "").toLowerCase(), part = flat(m[2]).toLowerCase(), holds = HOLDS.exec(m[4] ?? ""), when = flat(holds ? `${m[4].slice(0, holds.index)} ${m[4].slice(holds.index + holds[0].length)}` : m[4]).replace(/^,|,$/g, "").trim();
  if (!part && m[3].toLowerCase() !== "briefing" || when && !WHEN.test(when)) return null;
  // "Give me a morning briefing" is wanted now, once.
  if (!when && (!verb || /^(?:give|get|do|have|start$|make me|add)/.test(verb)) && !/^(?:daily|weekday|weekend)$/.test(part)) return null;
  const asks = holds && asksIn(holds[1]); if (holds && !asks) return null;
  const days = new RegExp(DAYS, "i").exec(when)?.[0], clock = new RegExp(`(?:for|at|around|by) (${CLOCK})`, "i").exec(when)?.[1];
  const said = !days ? `every ${{ "": "morning", daily: "morning", weekday: "weekday morning", weekend: "weekend morning", nightly: "night", midday: "day at noon", lunch: "day at noon", lunchtime: "day at noon", bedtime: "night", "wake-up": "morning", wakeup: "morning" }[part] ?? part}` : days.replace(/^in the (morning|evening)s?$/i, "every $1").replace(/^on /i, "").replace(/ single /i, " ").replace(/^(?=\w+days)(?!week)/i, "every ").replace(/(?<=(?:sun|mon|tues|wednes|thurs|fri|satur)day)s\b/gi, "");
  // "A morning briefing every weekday at 6" is at six in the morning, and so is one that names no part of the day.
  const hours = /\b(?:morning|evening|afternoon|night)\b/i.test(said) || / at noon$/.test(said) ? said : `${/^daily$/i.test(said) ? "every day" : said} ${/evening|afternoon/.exec(part)?.[0] ?? (/night|bed/.test(part) ? "night" : "morning")}`;
  const order = `${clock ? hours.replace(" at noon", "") : hours}${clock ? ` at ${clock}` : ""} brief me`, command = parseRoutineCommand(order, now);
  return command?.action === "add" && command.kind === "ask" ? { do: "make", command: asks ? { ...command, steps: asks.steps } : command, ...(asks?.never ? { never: true } : {}) } : null;
}

// ---- reading ----
const first = (forms, text) => { for (const form of forms) { const hit = form.exec(text); if (hit) return hit; } return null; };
const bare = thing => flat(thing).replace(/^(?:the )?(?:part|section|bit) (?:about|with|on) /i, "").replace(/ (?:part|section|bit)$/i, "");
/** What is asked of the briefing "§", whatever it may hold. */
function wishIn(said) {
  let m; const text = said.replace(BY, (all, way, span) => (lengthOf(span) || /^an? hour$/i.test(span) ? `${span} ${/back/i.test(way) ? "later" : "earlier"}` : all));
  if (first(WHAT, text) || first(HAS, text)) return { do: "what" };
  if (MISSED.test(text)) return { do: "missed" };
  if ((m = first(JUST, text)) && partsOnly(m[1])) return { do: "just", in: bare(m[1]) };
  if (first(ON, text)) return { do: "on" };
  if (first(STOP, text)) return { do: "stop", end: /^(?:stop|end|quit) /i.test(text) };
  if (LENGTH.test(text)) return { do: "size" };
  if ((m = first(SWAP, text))) return { do: "swap", out: bare(m[1]), in: bare(m[2]) };
  if ((m = INSTEAD.exec(text))) return { do: "swap", out: bare(m[2]), in: bare(m[1]) };
  if ((m = first(FIRST, text))) return { do: "add", in: bare(m[1]), at: "first" };
  if ((m = first(LAST, text))) return { do: "add", in: bare(m[1]), at: "last" };
  if ((m = OFF.exec(text)) && !(m[2] && / (?:in|from|of) /.test(m[2]) && !/^in the/i.test(m[2]))) return { do: "off", verb: m[1].toLowerCase(), when: m[2] ?? "" };
  if ((m = first(DROP, text))) return { do: "drop", out: bare(m[1]) };
  if (RUN.test(text)) return { do: "run", early: true };
  if ((m = first(ONLY, text))) return { do: "time", to: `only ${m[1]}` };
  if ((m = first(ADD, text))) return { do: "add", in: bare(m[1]) };
  if (EDIT.test(text)) return { do: "edit" };
  if ((m = TIMED.exec(text) ?? SHOULD.exec(text))) return { do: "time", to: m[1], verb: text.split(" ")[0].toLowerCase() };
  return null;
}
const partOf = minutes => (minutes >= 240 && minutes < 780 ? "morning" : minutes < 1020 && minutes >= 780 ? "afternoon" : "evening");
/** The routines that look things up which those words point at. */
function pick(asks, { query, strong }) {
  if (asks.length < 2 && !query) return asks;
  const part = /morning|wake/.test(query) ? "morning" : /afternoon|midday|lunch/.test(query) ? "afternoon" : /evening|night|bedtime/.test(query) ? "evening" : "", rest = flat(query.replace(new RegExp(PART, "gi"), " "));
  let rows = part ? asks.filter(r => r.times.some(at => partOf(at) === part || part === "afternoon" && at === 720)) : asks;
  if (rest) rows = findRoutines(rows, rest, "ask");
  // "My briefing" is the one that tells several things, beside "show me the sky at 9".
  const many = rows.length > 1 && strong ? rows.filter(r => r.steps.length > 1) : []; return many.length ? many : rows;
}

/**
 * What a message asks of her briefing, or null for everything else.
 * @param {{ routines?: object[], routine?: object|null, lately?: object|null, speaking?: boolean }} ctx
 *   what she does by herself (unknown when left out), the one her last answer was
 *   about, what that answer asked, and whether she is telling something just now
 */
export function parseBriefingAsk(said, now = new Date(), ctx = {}) {
  const text = asNoun(flat(said).replace(/[.?!\s]+$/, "").replace(LEAD, "").replace(TAIL, "").replace(/^(today|tomorrow|tonight),? (.+)$/i, "$2 $1"));
  if (!text || text.length > 200) return null;
  const asks = ctx.routines?.filter(r => r.kind === "ask") ?? null, lately = ctx.lately, one = ctx.routine?.kind === "ask" ? ctx.routine : null;
  if (lately?.kind === "briefing_which") {
    const among = (asks ?? []).filter(r => lately.ids.includes(r.id)), at = /^(?:the )?(first|second|third|last)(?: one)?$/i.exec(text)?.[1]?.toLowerCase(), query = text.replace(/^(?:the|my) /i, "").replace(/ (?:one|briefing|routine)$/i, "").toLowerCase();
    const hit = at ? [at === "last" ? among.at(-1) : among[["first", "second", "third"].indexOf(at)]].filter(Boolean) : query.length < 40 ? pick(among, { query }) : []; if (hit.length === 1) return { ...lately.wish, id: hit[0].id };
  }
  // She asked at what time.
  if (lately?.kind === "briefing_time" && one && new RegExp(`^(?:at )?${CLOCK}$|^(?:.{1,20} )?(?:earlier|later)$`, "i").test(digitClocks(`at ${text.replace(/^at /i, "")}`))) return { do: "time", to: text, id: one.id };
  const none = asks && !asks.length;
  const ref = refIn(text);
  // Not known what she holds: "cancel my morning routine" is read by the routines too.
  if (ref && (asks || ref.strong)) {
    const wish = wishIn(ref.text), named = { query: ref.query, strong: ref.strong };
    // "The briefing" alone may be the one World is giving.
    if (wish && !(wish.do === "stop" && wish.end && !ref.sure && ctx.speaking) && !(wish.do === "run" && (!ref.sure || !asks))) {
      if (none) {
        if (ref.noun === "routines" && ["off", "stop", "on"].includes(wish.do)) return { ...wish, ...named, all: true };
        // Without one she says so. "Add the numbers to my daily report" is about somebody's work.
        if (!ref.strong || !ref.sure) return null;
        if (wish.do === "on" || wish.do === "time" || wish.do === "add" || wish.do === "edit" || wish.do === "run") { const fresh = made(text, now); if (fresh) return fresh; }
        return wish.do === "run" ? { do: "now" } : { ...wish, ...named };
      }
      // Life has routines too: "add stretching to my morning routine".
      if (!ref.strong && [wish.in, wish.out].some(thing => thing && !partsOnly(thing))) return null;
      if (ref.noun !== "routines" || ["off", "stop", "on"].includes(wish.do)) return { ...wish, ...named, ...(ref.many ? { all: true } : {}) };
      return null;
    }
    return made(text, now);
  }
  const part = NO_PART.exec(text);
  if (part && asks?.some(r => r.steps.some(step => isPart(step, bare(part[1]))))) return { do: "drop", out: bare(part[1]), query: "", orStop: true };
  if (!one) return null;
  if (IT.test(text) && !/^what(?:'s the)? (?:time|day|date|year)\b/i.test(text)) {
    const wish = wishIn(text.replace(IT, S));
    if (wish && ["what", "on", "off", "swap", "size", "just"].includes(wish.do) || wish?.do === "drop" && isIn(one, wish.out) || wish?.do === "add" && partsOnly(wish.in) || wish?.do === "time" && moved(one, wish.to)) return { ...wish, id: one.id };
  }
  const out = JUST_DROP.exec(text), thing = out && bare(out[1] ?? out[2] ?? out[3]); if (thing && isIn(one, thing)) return { do: "drop", out: thing, id: one.id };
  const more = JUST_ADD.exec(text), extra = more && bare(more[1] ?? more[2] ?? more[3]); if (extra && partsOnly(extra)) return { do: "add", in: extra, id: one.id };
  if (/^(?:skip|not|pause)\b/i.test(text)) { const off = offDays(text.replace(/^(?:skip|not|pause)(?: it)? /i, ""), now); if (off) return { do: "off", verb: "skip", when: text.replace(/^(?:skip|not|pause)(?: it)? /i, ""), id: one.id }; }
  return null;
}

/** "Move my briefing to 8 and add the scores to it" as two orders, one after the other, or null. */
export function briefingApart(said, now, ctx) {
  const text = flat(said), one = ctx.routine?.kind === "ask" ? ctx.routine : ctx.routines.find(r => r.kind === "ask"); if (!one || text.length > 200) return null;
  for (const joint of text.matchAll(/,? and (?:then )?(?=(?:also )?(?:add|put|include|take|leave|remove|drop|move|make|change|skip|pause|replace|swap) )/gi)) {
    const parts = [text.slice(0, joint.index), text.slice(joint.index + joint[0].length)]; if (parseBriefingAsk(parts[0], now, ctx) && parseBriefingAsk(parts[1], now, { ...ctx, routine: one })) return parts;
  }
  return null;
}

// ---- its parts ----
const pieces = said => flat(said).split(/, and |, | and | & | or | plus /i).map(bare).filter(Boolean);
const partsOnly = said => pieces(said).every(knownPart);
function isPart(step, said) {
  const known = knownPart(said), label = step.label.toLowerCase(); if (known && (known.ask === step.ask || label.startsWith(`${known.label} in `))) return true;
  const words = said.toLowerCase().replace(/^(?:the|my|your|an?) /, "").split(" "); return words.join("").length > 2 && words.every(word => new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/s$/, "")}`, "iu").test(label));
}
const isIn = (routine, said) => { const all = pieces(said); return all.length > 0 && all.every(piece => routine.steps.some(step => isPart(step, piece))); };
const list = items => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`), capital = text => text[0].toUpperCase() + text.slice(1), are = words => (/^(?:the scores|the markets|world events|your .*s$)/.test(words) || / and /.test(words) ? "are" : "is");

// ---- its time ----
/** What "7:30", "an hour earlier" or "only on weekdays" changes in it, or null. */
function moved(routine, to, now = new Date()) {
  const said = flat(to).replace(/^(?:at|to|for) /i, ""), step = /^(?:(?:by )?(.+?) )?(earlier|sooner|later)(?: by (.+))?$/i.exec(said);
  if (step) {
    const span = flat(step[1] ?? step[3]).toLowerCase(), much = /^(?:an|one) hour$/.test(span) ? 60 : Math.round(spanMs(lengthOf(span) ?? "") / 60_000); if (!much) return null;
    const times = routine.times.map(at => at + (/later/i.test(step[2]) ? much : -much)); return times.every(at => at >= 0 && at < 1440) ? { action: "change", id: routine.id, times } : null;
  }
  // "8 on weekdays" and "6am every day" as the days and then the hour.
  const both = re(`(?:only )?(?:at )?(${CLOCK}) (${DAYS})`).exec(digitClocks(`at ${said}`)) ?? re(`(?:only )?(?:at )?(${CLOCK}) (${DAYS})`).exec(said);
  if (both) return moved(routine, `only ${both[2]} at ${both[1]}`, now);
  const words = said.replace(/^only (?:on )?/i, ""), only = words !== said, not = /^(?:not|except)\b/i.test(said);
  for (const each of not ? [said] : only ? [`only on ${words}`, `only ${words}`] : [`make it ${digitClocks(`at ${said}`)}`, `make it ${said}`, `only on ${said}`]) { const change = afterRoutine(each, routine, now); if (["change", "end"].includes(change?.action)) return change; }
  return null;
}

// ---- carrying it out ----
const NONE = "I give you no briefing by myself yet. Say “every morning at 7 brief me” and I will: the weather, your calendar and the news.";
/** Its days and time, what it tells and when it comes next. */
function stands(routine, now) {
  const next = nextTimes(routine, now, 1)[0], away = offWords(routine, now); return `${capital(whenWords(routine))}: ${whatWords(routine)}.${away ? ` ${capital(away)}.` : ""}${next ? ` The next time is ${dayWords(next, now)}.` : ""}`;
}
/**
 * Decide what a wish does. Returns { reply, ok?, routines?, routine?, was?, about? }, or
 * what others carry out: { command } for the routines, { mend } for days off.
 */
export function planBriefing(routines, wish, now, { running = null } = {}) {
  const no = (reply, more = {}) => ({ ok: false, routines, reply, ...more }), asks = routines.filter(r => r.kind === "ask");
  if (wish.do === "make") {
    if (wish.never) return { command: { action: "add", reason: "never" } };
    // The same hour twice would tell everything twice.
    const there = asks.find(r => r.steps.length > 1 && r.days.some(day => wish.command.days.includes(day)) && partOf(r.times[0]) === partOf(wish.command.times[0]));
    return there ? no(`You have one already. ${stands(there, now)} Say “move it to ${there.times[0] === 450 ? "8" : "7:30"}” or “add the scores to it” to change it.`, { routine: there }) : { command: wish.command };
  }
  if (wish.all && !asks.length) return wish.do === "stop" ? { command: { action: "cancel_all" } } : { mend: { action: wish.do, all: true, kind: "reminder", ...(wish.do === "off" ? days(wish, now) : {}) } };
  if (!asks.length) return no(NONE);
  if (wish.all) {
    if (wish.do === "stop") return { command: { action: "cancel_all" } };
    return { mend: { action: wish.do, ids: asks.map(r => r.id), ...(wish.do === "off" ? days(wish, now) : {}) } };
  }
  let rows = wish.id ? asks.filter(r => r.id === wish.id) : pick(asks, { query: "", ...wish });
  if (wish.orStop || rows.length > 1 && wish.out) { const having = rows.filter(r => isIn(r, wish.out)); if (having.length) rows = having; }
  if (!rows.length) return no(wish.id ? "That one is gone already." : `I do nothing like that by myself. ${asks.length > 1 ? `These I do:\n${asks.map(r => `- ${routineLine(r, now)}`).join("\n")}` : `This I do. ${stands(asks[0], now)}`}`, asks.length === 1 ? { routine: asks[0] } : {});
  if (rows.length > 1) return wish.do === "what" ? no(rows.map(r => `- ${routineLine(r, now)}`).join("\n")) : no(`Which one do you mean?\n${rows.map(r => `- ${routineLine(r, now)}`).join("\n")}`, { about: { kind: "briefing_which", ids: rows.map(r => r.id), wish } });
  const [routine] = rows, next = nextTimes(routine, now, 1)[0], change = `Say “add the scores to it”, “leave out the news”, “move it to ${routine.times[0] === 450 ? "8" : "7:30"}” or “not on weekends”.`;
  if (wish.do === "what") return no(`${stands(routine, now)}`, { routine });
  if (wish.do === "edit") return no(`${stands(routine, now)} What should I change? ${change} “Cancel it” ends it.`, { routine });
  if (wish.do === "missed") return no(`${stands(routine, now)} I have to be open for it, and I wait while you type or use a screen. If I was closed, I do it when you open me later that day. Say “run my briefing” to hear it now.`, { routine });
  if (wish.do === "size") return no(`It tells you ${whatWords(routine)}. Say “leave out” or “add” and the part, and I change it.`, { routine });
  if (wish.do === "run") return { command: { action: "run", id: routine.id } };
  if (wish.do === "on" && !offWords(routine, now)) return no(`It is on. ${stands(routine, now)}`, { routine });
  if (wish.do === "on") return { mend: { action: "on", ids: [routine.id] } };
  if (wish.do === "stop") return wish.end && running ? no(`Stopped for now.${next ? ` It comes again ${dayWords(next, now)}.` : ""} To end it for good, say “cancel it”.`, { routine }) : { command: { action: "cancel", id: routine.id } };
  if (wish.do === "off") {
    // "No briefing on weekends" is for always, "no briefing this weekend" for once.
    const gone = /^(?:on )?(?:(?:the )?weekends|(?:(?:sun|mon|tues|wednes|thurs|fri|satur)days?(?:,? and |, )?)+|weekdays)$/i.test(wish.when) && /s$/i.test(wish.when), never = gone && moved(routine, `not ${/^on /i.test(wish.when) ? "" : "on "}${wish.when}`, now); if (never) return { command: never };
    if (gone) return no(`It stays as it is. ${stands(routine, now)}`, { routine });
    const off = days(wish, now); if (off.off || !wish.when || /^(?:until|till|til|while|when|for)\b/i.test(wish.when)) return { mend: { action: "off", ids: [routine.id], ...off } };
    return no(`I did not get which days. ${stands(routine, now)} Say “skip it tomorrow”, “pause it for a week” or “not on weekends”.`, { routine });
  }
  if (wish.do === "time") {
    const command = moved(routine, wish.to, now); if (command) return { command };
    if (/^(?:a (?:bit|little) )?(?:earlier|later|sooner)$|^another time$|^a different time$/i.test(wish.to)) return no(`It comes ${whenWords(routine)}. At what time do you want it?`, { routine, about: { kind: "briefing_time" } });
    return no(`I did not get what to change. ${stands(routine, now)} ${change}`, { routine });
  }
  // Its parts: some go, some come.
  let steps = wish.do === "just" ? [] : [...routine.steps];
  if (wish.out) {
    const absent = pieces(wish.out).filter(piece => !steps.some(step => isPart(step, piece)));
    if (absent.length) return no(`${capital(list(absent.map(piece => knownPart(piece)?.label ?? piece)))} ${absent.length > 1 ? "are" : are(knownPart(absent[0])?.label ?? absent[0])} not in it. It tells you ${whatWords(routine)}.`, { routine });
    steps = steps.filter(step => !pieces(wish.out).some(piece => isPart(step, piece)));
  }
  if (wish.do === "drop") {
    if (!steps.length) return wish.orStop ? { command: { action: "cancel", id: routine.id } } : no("Then nothing would be left in it. To end it, say “cancel it”.", { routine });
    return putSteps(routines, routine, steps, now);
  }
  const asked = asksIn(wish.in, true); if (!asked) return no(`I can't put that in. ${change}`, { routine });
  if (asked.never) return { command: { action: "add", reason: "never" } };
  const same = step => steps.find(held => held.ask === step.ask), fresh = asked.steps.filter(step => !same(step));
  if (!fresh.length && !wish.at && !wish.out) return no(`${capital(list(asked.steps.map(step => step.label)))} ${are(list(asked.steps.map(step => step.label)))} in it already. It tells you ${whatWords(routine)}.`, { routine });
  if (wish.at) { const others = steps.filter(step => !asked.steps.some(({ ask }) => ask === step.ask)); steps = wish.at === "first" ? [...asked.steps, ...others] : [...others, ...asked.steps]; }
  // What takes the place of something stands where that stood.
  else if (wish.out) { const at = routine.steps.findIndex(step => pieces(wish.out).some(piece => isPart(step, piece))); steps = [...steps.slice(0, at), ...fresh, ...steps.slice(at)]; }
  else steps = [...steps, ...fresh];
  if (steps.length > ROUTINE_LIMITS.steps) return no(`It can hold ${ROUTINE_LIMITS.steps} things, and it tells you ${whatWords(routine)}. Leave one out first.`, { routine });
  return putSteps(routines, routine, steps, now);
}
function days(wish, now) {
  const off = wish.when ? offDays(wish.when, now) : null; return off ? { off, single: off[0] === off[1] } : wish.when || !/^(?:skip|no|don't|do not|i )/.test(wish.verb) ? {} : { next: true };
}
