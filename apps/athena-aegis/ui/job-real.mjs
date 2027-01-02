/**
 * JOB-TALK-1: what people say about a long job: "how far are you", "start it",
 * "stop it", "what did you find", "where did you get that", "also find out how
 * long the batteries last". Only reads the sentence: job-does.mjs does it.
 * English only. What is not surely about a long job is left to the others.
 */
import { RegExp, kept } from "./kept-pattern.mjs";

/* asked in English only */
const FRONT = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|actually|oh|now|alright|all right|please|then|and|but|athena|great|good|nice|cool|perfect|thanks|thank you)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?(?:just )?|please |just |i want you to |i'd like you to |i need you to )?/i;
const BACK = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|ok|okay|right now|now|then|again|real quick))*[.?!\s]*$/i;
const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim(), tidy = text => flat(text).replace(FRONT, "").replace(BACK, "").trim();
const is = (source, text) => kept(`^(?:${source})$`, "i").exec(text);

const WORK = "(?:(?:long |background |big |research )?(?:job|research|reports?|deep dive|investigation)|helpers|team)", MY = "(?:the |my |your |that |this |our )";
const IT = `(?:it|that|this|them|these|${MY}${WORK})`, YOU = "(?:you|they|she|your helpers|the helpers|the team|your team)", SOFAR = "(?: (?:so far|yet|already|by now|until now|up to now|at all|out there))*";
/** Reports of another kind: the weather's, a book's, a school's. */
const OTHER = /\b(?:weather|traffic|news|book|school|bug|crash|expense|credit|police|lab|medical|status|progress|spelling|grade|sales|tax|accident|annual|meeting|blood|doctor'?s?) reports?\b|\breport card\b|\breport (?:an?|this|it|him|her|them|my|to)\b/i;

const SMALL = /^(?:the|and|for|are|was|were|how|what|which|who|why|when|where|does|did|can|could|should|would|will|with|from|that|this|these|those|they|their|them|has|have|had|been|than|not|but|you|your|about|into|over|really|actually|exactly|much|many|long|there|know|say|says|said|best|good|ones?|thing|things|part|question|report|research|it's|its|any|all|some|more|most|lot|out|one|get|got|our|his|her|she|him|too|also|else|like)$/;
const SAME = [/^(?:pric|cost|expen|cheap|money|afford|dolla)/, /^(?:batte|range|charg)/, /^(?:probl|fail|wrong|issue|compl|downs|risk|dange)/, /^(?:warra|guara)/, /^(?:legal|law|laws|allow|rule)/];
const stem = word => { const short = word.length > 5 ? word.slice(0, 5) : word.replace(/s$/, ""), same = SAME.findIndex(one => one.test(word)); return same >= 0 ? `=${same}` : short; };
/** The words in a text that carry meaning, each cut to its stem. */
export const stemsOf = text => [...new Set((flat(text).toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'-]*[\p{L}\p{N}]/gu) ?? []).flatMap(word => [word, ...word.split("-").slice(word.includes("-") ? 0 : 1)]).filter(word => word.length > 2 && !SMALL.test(word)).map(stem))];
const holds = (text, wanted) => { const have = new Set(stemsOf(text)); return wanted.length > 0 && wanted.every(word => have.has(word)); };

/** The jobs a name fits: every word of the name that means something stands in the topic. */
export const namedJobs = (name, jobs) => { const wanted = stemsOf(name); return jobs.filter(job => holds(job.topic, wanted)); };
/** The question of a job that some words are about, or -1. */
export function partAbout(text, job, loose = false) {
  const own = new Set(stemsOf(job.topic)), wanted = stemsOf(text).filter(word => !own.has(word)); if (!wanted.length) return -1;
  const asked = job.parts.findIndex(part => holds(`${part.question} ${part.search}`, wanted)); if (asked >= 0) return asked;
  return loose ? job.parts.findIndex(part => part.text && holds(`${part.question} ${part.text}`, wanted)) : -1;
}
const NTH = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"], COUNT = ["one", "two", "three", "four", "five", "six", "seven", "eight"];
const WHICH = "(?:(?:the |question |number |no\\.? |#)*(first|second|third|fourth|fifth|sixth|seventh|eighth|last|one|two|three|four|five|six|seven|eight|\\d)(?: (?:one|question|search|report|job))?)";
function nth(word, count) { const low = word.toLowerCase(), at = low === "last" ? count - 1 : NTH.includes(low) ? NTH.indexOf(low) : COUNT.includes(low) ? COUNT.indexOf(low) : Number(low) - 1; return at >= 0 && at < count ? at : -1; }

/** "How long the batteries last", "if they are legal", "about battery life", as a question for a helper, with the words to look for. */
export function questionFrom(text) {
  let words = flat(text).replace(/^(?:a |the |another |one more )?(?:question )?(?:about|on|regarding|concerning|asking|for)(?= )/i, "about").replace(/^(?:a |the |another |one more )?question:? /i, "").replace(/^["']|["'.?!]+$/g, "").trim();
  const about = /^about (?!how |what |which |who |why |when |where |if |whether )(.+)$/i.exec(words)?.[1]; words = words.replace(/^about /i, "");
  if (about) return { question: `What is there to know about ${about}?`, about };
  const plain = words.replace(/^if /i, "whether "), asks = /^(?:how (?:much|many|long|far|often|big|fast|old|well|heavy|loud)?\s*(?:is|are|do|does|did|can|could|should|will)|(?:what|which|who|why|when|where)(?:'s| (?:is|are|do|does|did|can|could|should|will|\w+ (?:is|are|do|does)))|(?:is|are|do|does|can|could|should|will) (?:it|they|there|the|you|i|we|a|an|this|these|those))\b/i.test(plain);
  return { question: `${plain[0]?.toUpperCase() ?? ""}${plain.slice(1)}${asks ? "?" : ""}`, about: words.replace(/^(?:if|whether) /i, "") };
}

const ASK_TOPIC = is => is(`(?:do |start |run |help me with |i need |i want |let's do )?(?:some |a |an |a bit of |a little )?(?:deep |long |thorough |online |web |internet )*(?:research|deep dive|long job)(?: project| job)?(?: for me| on something| about something| something(?: for me)?| on a topic)?(?:,? (?:while i .{2,30}|overnight|tonight|in the background))?|(?:research|look into|investigate) (?:something|a topic|a few things)(?: for me)?(?:,? (?:while i .{2,30}|overnight|tonight|in the background))?|(?:write|make|prepare|i need|i want)(?: me)? a (?:research|web) report`);

/**
 * @param {{ near?: boolean, jobs?: any[], about?: string, asking?: boolean, sure?: any, which?: any }} [at] near: her last
 *   answer was about a long job, `about` its id. asking: she waits for a topic. sure: a yes does it. which: one of these
 * @returns {{ do: string, id?: string, [more: string]: any } | null}
 */
export function jobReal(content, { near = false, jobs = [], about = "", asking = false, sure = null, which = null } = {}) {
  const whole = String(content ?? "").trim(); if (!whole || whole.length > 400 || /[\n\r]/.test(whole)) return null;
  const line = flat(whole), text = tidy(line), low = text.toLowerCase(), bare = flat(line).replace(/[.?!\s]+$/, "").toLowerCase(); if (OTHER.test(line)) return null;
  const here = near ? jobs.find(job => job.id === about) ?? null : null, live = jobs.find(job => ["running", "planning"].includes(job.state)) ?? null, plan = here?.state === "plan" || here?.state === "planning";
  let m;

  // ── What she asked for just now ──
  if (sure) {
    if (is("yes|yeah|yep|yup|sure|ok|okay|do it|go ahead|please do|yes please|yes,? (?:do it|delete it|please|go ahead|you can)|you can|delete it|send (?:one|them|a helper)", bare || "ok")) return { do: "yes" };
    if (is("no|nope|nah|no thanks|no thank you|not (?:yet|now)|no,? (?:keep it|leave it|don't)|keep it|leave it|don't|never ?mind|cancel", bare)) return { do: "no" };
  }
  if (which) {
    const at = (m = is(WHICH, low)) ? nth(m[1], which.ids.length) : -1, found = at >= 0 ? [which.ids[at]] : low.split(" ").length <= 9 ? namedJobs(text, jobs.filter(job => which.ids.includes(job.id))).map(job => job.id) : [];
    if (found.length === 1) return { do: "this", id: found[0] }; if (is("none|neither|no|never ?mind|none of them|cancel|forget it", low)) return { do: "no" };
  }
  if (asking) {
    if (is("no|nope|nothing|never ?mind|forget it|cancel|not now|no thanks|later", low)) return { do: "no" };
    if (text.length > 2 && text.length <= 300 && text.split(" ").length <= 16 && !/\?$/.test(line) && !is("(?:hi|hello|thanks|thank you|yes|yeah|ok|okay|sure|i don't know|not sure|what|stop|open|close|play|remind|set|show|turn|call|write|read|tell|add|what's|who|why|when|where|how|you|i'm|i am)\\b.*", low)) return { do: "start", topic: text.replace(/^(?:research|look into|investigate|about|on|it's about|it is about|something (?:about|on)|maybe|how about|what about) /i, "") };
  }

  // ── A long job to begin ──
  if (ASK_TOPIC(source => is(source, text))) return { do: "ask" };
  m = is("(?:look into|investigate|dig into|read up on) (?!(?:my|your|his|her|the) (?:eyes?|soul|face|heart|files?|folders?|photos?|mirror|camera)\\b|it\\b|this\\b|that\\b|them\\b)(.{3,200})", text) ?? is("(?:find out|learn|gather|collect|dig up|tell me) (?:everything|all|as much as you can|all you can|all there is)(?: (?:you can(?: find)?|there is(?: to know)?|to know))? (?:about|on) (.{3,200})", text) ?? is("(?:i (?:need|want)|i'd like|get me|give me|write up|do)(?: a| an| me a)? (?:(?:full|detailed|long|short|good|proper|thorough|in-depth) )*(?:research )?report (?:about|on) (.{3,200})", text);
  if (m && !/\b(?:this|that|it)$/i.test(m[1]) && !/^(?:how (?:i'm|i am|we)|my |our |me\b|you\b|yourself)/i.test(m[1]) && !(/^tell me/i.test(text))) return { do: "start", topic: m[1] };
  if (m = is("compare (.{5,160}?),? (?:and|then|and then) (?:write (?:it|them|that|everything) (?:all )?up|write (?:me )?(?:a|the) report|(?:give|make|get) me a report|report back|(?:tell|show) me (?:what you find|in the morning|later|tonight))(?: .{0,30})?", text)) return { do: "start", topic: `${m[1]} compared` };

  // ── Which job is meant ──
  const named = name => { if (!name || is(IT, name)) return here ? { id: here.id } : {}; const found = namedJobs(name, jobs); return found.length === 1 ? { id: found[0].id } : found.length ? { ids: found.map(job => job.id) } : null; };
  // "the report on heat pumps", "the heat pump report", "my research", "it"
  const THING = `(?:(?:the |my |your |that |this |our )?${WORK}(?: (?:on|about|into|for) (.{2,60}?))?|(?:the |my |your |that )(.{2,50}?) (?:reports?|research|job)|(it|that|this))`;
  /** An order with its thing at the end: { id }, { ids }, {} for "the one there is", or null. */
  const order = (verb, after = "") => { const found = is(`(?:${verb}) ${THING}${after}`, text); if (!found) return null; if (found[3]) return here ? { id: here.id } : null; if (!jobs.length && !/research|long job|helpers/i.test(text)) return null; return named(found[1] ?? found[2] ?? ""); };
  const own = here ? { id: here.id } : null; let who;

  // ── The plan ──
  if (plan) {
    const GO_ON = "(?:yes|yeah|ok|okay|start|begin|go|go ahead|go for it|do it|do that|start (?:it|them|now|working|searching|the plan)|send (?:them|it|the helpers|your helpers)(?: out| off)?|(?:that |it |this )?(?:looks|sounds|is|seems) (?:good|great|fine|right|perfect|ok|okay|all right)(?: to me)?|that's (?:good|fine|great|perfect|right)|(?:i )?approve(?: it| the plan)?|approved|run it|let's go|let's do it|get (?:started|going|to work)|off you go|press start|i agree|you can start|go on|continue)"; if (is(`(?:(?:yes|yeah|yep|sure|ok|okay|alright|fine|great|perfect|good)[,.! ]+)?${GO_ON}(?:[,.! ]+(?:so |and |then |now |please )?${GO_ON}){0,2}`, bare.replace(/^(?:please |athena,? )+|(?:,? please|,? athena)+$/g, ""))) return { do: "approve", ...own };
    if (is("(?:start |do it |go |but |use |research )*(?:without (?:the )?(?:web|internet)|offline|no (?:web|internet)|(?:don't|do not) (?:use|go on|search) the (?:web|internet)|from what you (?:already )?know)", low)) return { do: "approve", web: false, ...own };
    if (is("(?:what(?:'s| is| are)|show me|read(?: me)?|tell me|list|give me|let me (?:see|hear)) (?:in )?(?:the |your |my )?(?:plan|questions?|searches|search words|list)(?: (?:again|like|you(?:'ll| will) ask|aloud))?|what (?:will|would|are|do) you (?:going to |gonna |want to |plan to )?(?:search(?: for)?|look (?:for|up|into)|ask|find out|do|send|research)(?: exactly| on the web)?|which (?:questions|searches)(?: .{0,20})?|(?:and )?(?:what|where) (?:goes|do you send|does it go|is sent) (?:out|where|anywhere)?", low)) return { do: "plan", ...own };
    if ((m = is(`(?:remove|delete|drop|skip|take out|leave out|cut|cross out|forget|lose|i don't (?:need|want|care about)|no need for|not) (?:question )?${WHICH}(?: (?:out|off|away))?`, text))) { const at = nth(m[1], here.parts.length); return { do: "dropq", at, ...own }; }
    if ((m = is("(?:remove|delete|drop|skip|take out|leave out|cut|cross out|forget about|i don't (?:need|want|care about)|no need for) (?:the (?:question|one|part|search) (?:about|on|with|for) )?(?:the )?(.{2,80}?)(?: (?:one|question|part|search))?", text)) && !is(IT, m[1])) { const at = partAbout(m[1], here); if (at >= 0) return { do: "dropq", at, ...own }; if (/question|search|part\b/i.test(text)) return { do: "dropq", at: -1, ...own }; }
    if ((m = is(`(?:change|make|turn|rewrite|replace|swap) (?:question )?${WHICH}(?: question)? (?:to|into|with|for)[: ]+(.{4,200})`, text))) return { do: "setq", at: nth(m[1], here.parts.length), text: m[2], ...own };
    if (is("never ?mind|forget it|cancel(?: (?:it|that|this|the (?:plan|research|report|job)))?|(?:discard|delete|drop|scrap|throw away|throw out|remove) (?:it|that|this|the (?:plan|research|report|job))|no|no thanks|(?:don't|do not) (?:start|do it|do that|bother)|stop(?: it| that)?|i changed my mind|not now", low)) return { do: "discard", ...own };
  }

  if (near && is("undo|undo (?:that|it)|put (?:it|that) back|bring (?:it|that) back|that was a mistake", low)) return { do: "undo", ...own };

  // ── Stop, go on, delete ──
  const STOP = "stop|cancel|pause|halt|end|quit|abort|hold|suspend|stop working on|stop with|call off|interrupt";
  if (who = order(STOP)) return here && is(`(?:${STOP}) (?:it|that|this)`, text) && here.state === "done" ? { do: "idle", ...own } : { do: "stop", ...who };
  if (here && here.state !== "done" && is("stop|pause|halt|cancel|hold on|hold it|wait|stop working|that's enough|enough|take a break|stop for now|pause for now|stop everything|never ?mind|forget it", low)) return { do: "stop", ...own };
  if (live && is("(?:stop|pause|call (?:off|back)) (?:your |the )?(?:helpers|team|researching|research)", low)) return { do: "stop", id: live.id };
  const GO = "continue|resume|go on with|carry on with|keep going with|keep working on|pick up|restart|finish|start|begin|run|go ahead with|continue with|continue working on|unpause";
  if (who = order(GO)) return { do: "go", ...who };
  if (here && is("continue|resume|go on|carry on|keep going|go ahead|keep at it|keep working|start(?: it| again)?|unpause|pick (?:it )?up(?: where you left off| again)?|(?:ok |okay )?go|finish it", low)) return here.state === "done" && !/continue|resume|finish|keep/.test(low) ? null : { do: "go", ...own };
  if (who = order("delete|remove|erase|get rid of|throw away|throw out|trash|clear", "(?: (?:from the list|completely|for good))?")) return { do: "delete", ...who };
  if (is("(?:delete|remove|clear|erase) (?:all |all of )?(?:my |the |your )?(?:(?:old |finished )?(?:reports|long jobs|research reports))", low)) return { do: "view", why: "delete" };

  // ── How it stands ──
  const HOWFAR = `how far(?: along)? (?:are|is) ${YOU}(?: (?:with (?:it|that|them)|along|now|in))*${SOFAR}|how much (?:longer|more)(?: (?:will it take|do you need|until .{2,30}|is left))?|how much is left|what's left(?: to do)?|(?:are|is) ${YOU} (?:almost |nearly |about )?(?:done|finished|ready|through)(?: with (?:it|that|them))?${SOFAR}|(?:are|is) ${YOU} still (?:working|searching|reading|at it|going|busy)(?: on (?:it|that))?|when (?:will|are|is) (?:it|you|they) (?:be )?(?:done|ready|finished)`;
  const other = !near && live && !here;
  if ((near || other) && is(HOWFAR, low)) return near || new RegExp(`\\b${YOU}\\b`, "i").test(low) ? { do: "progress", ...(!near && { loose: true }), ...(here && !(here.state === "done" && live) ? own : { id: live?.id ?? about }), ...(/how much longer|when|how much more|is left|what's left/.test(low) && { long: true }) } : null;
  if (near && is(`how(?:'s| is| are) (?:it|that|${YOU})(?: going| coming(?: along)?| doing| looking| getting on)?${SOFAR}|(?:any|is there) progress${SOFAR}|(?:what(?:'s| is) the )?(?:status|progress)|is it (?:almost |nearly )?(?:done|ready|finished)${SOFAR}|(?:still )?(?:working|busy)(?: on it)?|where are ${YOU}(?: (?:at|now))?|what(?:'s| is) (?:happening|going on|taking so long)|why (?:is it|does it|are you) (?:tak(?:e|ing)|so) (?:so |this )?(?:long|slow)`, low)) return { do: "progress", ...own, ...(/long|slow/.test(low) && { long: true }) };
  if (near && here?.state === "running" && is(`what(?:'s| is| are) ${YOU} (?:doing|up to|working on|searching(?: for)?|looking (?:at|for)|on)(?: (?:right )?now)?|what(?:'s| is| are) ${YOU} reading(?: (?:right )?now)?|(?:what|which) (?:pages?|sites?|websites?) (?:are|is) ${YOU} (?:reading|on|looking at)|who(?:'s| is) (?:working|doing what|on what|writing|reading)(?: on (?:it|what))?`, low)) return { do: "doing", ...own };
  if ((m = is(`(?:how(?:'s| is) |is |are )${THING}(?: (?:going|coming(?: along)?|doing|looking|ready|done|finished|complete))${SOFAR}`, text)) && !m[3] && jobs.length) { who = named(m[1] ?? m[2] ?? ""); if (who) return { do: "progress", ...who }; }
  if (is(`(?:what|which) (?:reports|research(?: reports)?|long jobs)(?: (?:do you have|have you (?:written|done|got)|are there|do i have|did you (?:write|do)))?|(?:list|read|name|tell me) (?:all )?(?:my |the |your )?(?:reports|long jobs|research reports)|(?:do you have|are there) any (?:reports|long jobs|research)|what (?:have you|did you) research(?:ed)?(?: (?:for me|so far|before))*`, low)) return { do: "list" };

  // ── What she found ──
  const FOUND = `what (?:did|have|has) ${YOU} (?:find|found|learn|learned|figure|figured|come up with|got|get|discover|discovered|dig up)(?: out)?`;
  if (m = is(`${FOUND}(?: (?:about|on|regarding) (.{2,80}?))?${SOFAR}`, text)) {
    if (m[1]) { const at = here ? partAbout(m[1], here, true) : -1; if (at >= 0) return { do: "part", at, text: m[1], ...own }; who = named(m[1]); if (who && (who.id || who.ids)) return { do: "found", ...who }; if (here) return { do: "part", at: -1, text: m[1], ...own }; }
    else if (near) return { do: "found", ...own }; else if (live && /\bso far\b/i.test(text)) return { do: "found", id: live.id };
  }
  if (is(`what (?:did|does|do|has|have) (?:your |the |my |that )(?:research|report|helpers|team) (?:find|found|say|says|show|conclude|come up with|come to|turn up|tell (?:us|me))(?: out)?${SOFAR}`, low)) return { do: "found", ...(own ?? {}) };
  if (near && is(`(?:so )?(?:what(?:'s| is| was) |give me |tell me |just |show me )?(?:the |your )?(?:short |quick |final |main )?(?:answer|results?|findings|conclusion|summary|verdict|outcome|upshot|bottom line|gist|short version)${SOFAR}|(?:so )?what(?:'s| is| does) it say(?: in short)?|(?:summarize|summarise)(?: (?:it|that|this|the report|everything))?(?: (?:for me|in short|briefly))?|sum (?:it|that) up|in short|(?:so |and )?what(?:'s| is) (?:it|the report) (?:say|about)|(?:any(?:thing)?|something) (?:good|interesting|useful|new|results?|news|yet|so far)${SOFAR}|(?:show|tell) me what ${YOU} (?:have|found|got)${SOFAR}|(?:so )?(?:what should i (?:buy|get|pick|choose|take)|which (?:one )?(?:should i (?:buy|get|pick|choose|take)|is (?:the )?best|do you recommend)|what do you recommend)`, low) && here && !plan) return { do: "found", ...own };
  if (who = order("read|read me|read out|read aloud|read to me|tell me|recite", "(?: (?:to me|aloud|out loud|out|all of it|in full|from the (?:start|top|beginning)))*")) { if (here || who.id || who.ids || jobs.length && /report|research/i.test(text) && !/\bmy report\b/i.test(text)) return { do: "whole", aloud: true, ...who }; }
  if (here && is("(?:tell me |give me |show me |i want )?(?:more|more about (?:it|that)|all of it|everything|(?:the |more )?details|the (?:whole|full|entire|complete) (?:thing|report|answer|story))|go into detail|what else(?: (?:did you find|does it say|is (?:there|in it)))?|(?:read|show|give|tell) (?:me |it )?(?:all of it|everything|the whole (?:thing|report)|the full report)(?: to me)?", low)) return { do: "whole", ...(/^read/.test(low) && { aloud: true }), ...own };
  if (here && here.state !== "planning" && here.state !== "plan" && (m = is(`what (?:does|did) (?:it|the report|the research|your research|your report) (?:say|tell us|tell me|find)(?: out)? (?:about|on|regarding) (.{2,80})`, text))) return { do: "part", at: partAbout(m[1], here, true), text: m[1], ...own };
  if (here && !plan && !/\bthe (?:weather|time|news)$/i.test(text) && (m = is("(?:(?:and )?(?:what|how) about|and|(?:tell me|read me|say)(?: more)? (?:about|on)|more about|what was (?:that|it) about|more on|explain|(?:read|tell|show|give)(?: me)? (?:the (?:part|bit|answer|question) (?:about|on|with)|question)|what (?:was|did you say|did it say) (?:about )?) (?:the )?(.{2,80})", text))) {
    const one = is(WHICH, m[1]), at = !one && /\d/.test(m[1]) ? -1 : one && /question|one|\d/i.test(text) ? nth(one[1], here.parts.length) : partAbout(m[1], here, true); if (at >= 0) return { do: "part", at, text: one ? "" : m[1], ...own };
  }
  // ── Where it comes from, and whether it holds ──
  if (here && !plan && is(`(?:where|how) (?:did|do|have) ${YOU} (?:get|got|find|found|read|take|know|see)(?: (?:that|this|it|all (?:that|this)|them|those (?:numbers|figures|prices)))?(?: from)?|where(?:'s| is| does) (?:that|this|it|all (?:that|this)) (?:from|come from|coming from)|(?:what(?:'s| are| is| were)|show me|list|give me|name|tell me|who are) (?:the |your |its )?(?:sources?|links?|references|pages|websites|sites)(?: (?:for (?:that|this|it)|again|you (?:used|read)))*|(?:how many|which|what) (?:web ?)?(?:pages|sites|websites|sources|articles) (?:did|have|were|are) ?(?:you|they|she|there|in it)?(?: (?:read|use|used|visit|visited|open|opened|look at))?(?: for (?:that|this|it))?|says who|sources\\??|can i see the (?:sources|pages|links)`, low)) return { do: "sources", ...own };
  if (here && !plan && is(`(?:are you|how) (?:really |so |that )?(?:sure|certain|confident)(?: (?:about|of) (?:that|this|it))?(?: are you(?: (?:about|of) (?:that|this|it))?)?|(?:is|are) (?:that|this|it|they|these|those) (?:really |all |actually )?(?:true|right|correct|accurate|reliable|trustworthy|up to date|real)|(?:can|should|do) (?:i|we) (?:really )?(?:trust|believe|rely on|count on) (?:it|that|this|you|them)|how (?:reliable|accurate|good|trustworthy|up to date) is (?:it|that|this|the report)|did (?:you|they|anyone|someone|themis) (?:check|verify|double[- ]check)(?: (?:it|that|this|them|all of it))?|(?:double[- ]?check|verify|fact[- ]?check)(?: (?:it|that|this))?|did you make (?:that|this|it|any of (?:it|that|this)) up`, low)) return { do: "trust", ...own };
  if (here && !plan && is(`what(?:'s| is| are)? (?:still )?(?:missing|open|unclear|unanswered|not (?:clear|known|answered|in it)|left open)(?: (?:in it|there|from (?:it|the report)))?|what (?:couldn't|could not|didn't|did not|can't|don't) (?:you|they) (?:find|find out|answer|know)|why (?:is|isn't|is it|isn't it|wasn't|was) (?:it |that |the report )?(?:not |in)?(?:complete|finished|incomplete|done)|why (?:is|are) (?:something|there|some|questions|one|answers) .{0,20}(?:missing|unanswered|without an answer)|(?:is|are) (?:anything|something|there any (?:gaps|questions)) (?:missing|open|left)?|what went wrong|why did (?:it|that|they) fail|what (?:about|happened to) the (?:missing|failed|other) (?:ones?|questions?|answers?)`, low)) return { do: "missing", ...own };

  // ── More of it ──
  if (here?.state === "done" && is("(?:try|do|search|look)(?: (?:it|that|them|for (?:it|them)))?(?: (?:again|once more|one more time))?|(?:try|look for|find|answer|do|redo|retry) (?:the |those |these )?(?:missing|failed|open|other|rest|unanswered)(?: (?:ones?|questions?|answers?|parts?))?(?: (?:again|once more))?|retry|(?:give it )?another (?:try|go)|one more try", bare.replace(/^(?:please |athena,? |ok(?:ay)?,? |can you |could you )+|(?:,? please| for me)+$/g, "")) && /again|missing|failed|once more|one more|retry|another|rest|unanswered/.test(bare)) return { do: "retry", ...own };
  if (here?.state === "done" && is("(?:try|do|search)(?: (?:it|that|them|the missing (?:ones|questions)))?(?: again)? (?:later|in (?:a (?:bit|while)|an hour|half an hour|\\d+ (?:minutes|hours))|tonight|when (?:it|the search) (?:works|is back))(?: again)?|later|not now,? later", low)) return { do: "retry", later: true, ...own };
  if (here?.state === "done" && is("(?:then )?(?:answer|do|write|try)(?: (?:it|that|them|those|the (?:missing|other) (?:ones?|questions?)|the rest))? (?:without the (?:web|internet)|offline|from what you (?:already )?know|yourself|from memory)|(?:just )?(?:use|tell me) what you (?:already )?know|without the (?:web|internet)", low)) return { do: "retry", web: false, ...own };
  if (here && is("(?:dig|go|look|research|search)(?: (?:it|this|that|a bit|a little|even|much))* (?:deeper|further|more)(?: into (?:it|that|this))?|(?:make|do) (?:it|this|that) (?:more )?(?:deep|deeper|thorough|detailed|in[- ]depth|longer)|(?:more )?(?:in[- ]depth|thoroughly|depth)|(?:find|look for|search for) (?:what(?:'s| is) missing|more)", low)) return { do: "deeper", ...own };
  // "Add" alone is the shopping list's and everybody's: only a question, or "to the report", is meant for a helper.
  const LOOK = "(?:find out|look (?:up|into|for)|research|check|search for|ask|see|figure out|look at|dig into|i(?:'d)? (?:want|need|like) to know)", ASKS = "(?:how|what|which|who|why|when|where|if|whether|about)\\b", PUT = "(?:add|include|cover|put in)";
  if (here && here.state !== "planning" && !/\b(?:list|calendar|notes?|cart|remind|reminders?|weather|e-?mails?|mail|timer|alarm|appointments?|you|to my)\b/i.test(text)) {
    const wanted = is(`(?:also|then also|and also) ${LOOK} (?:me )?(.{4,220})`, text) ?? is(`(?:${LOOK}|i (?:also )(?:want|need|would like) to know) (?:also )?(.{4,220}?),? (?:as well|too|also)`, text) ?? is(`i also (?:want|need|would like) to know (.{4,220})`, text) ?? is(`(?:also |and )?(?:send|have|get) (?:a|another|one|one more) helper (?:to )?(?:${LOOK}|after|on|for)? ?(.{4,220})`, text) ?? is(`(?:also )?(?:${PUT} (?:one more|another|a)|(?:ask|check|look up|find out) (?:one more|one last|another)|i have (?:one more|another)|one more|another) (?:thing|question)(?: to (?:look into|find out|ask))?[:,]? (.{4,220})`, text)
      ?? is(`(?:also )?${PUT} (?:something |a part |a section |a bit |a search |one more |another one |one )?(${ASKS} .{2,220}?)(?: to (?:it|the (?:plan|report|research|questions)))?`, text) ?? is(`(?:also )?${PUT} (.{3,200}) to (?:the )?(?:plan|report|research|questions)`, text) ?? (plan ? is(`(?:also )?${LOOK} (${ASKS} .{3,220})`, text) : null);
    if (wanted) { const about = wanted[1], question = is(`${ASKS} .*`, about) || /\?$/.test(line) || is(`.*\\b(?:question|thing)\\b.*`, text) || is(`.*\\b(?:${LOOK}|helper)\\b.*`, text) && !is(`.*\\b${PUT}\\b.*`, text); return { do: "more", text: question ? about : `about ${about}`, ...own }; }
  }
  if (here?.state === "done" && is(`(?:do|run|write|make|start|research) (?:it|that|this|${MY}(?:report|research)) (?:again|over|over again|once more|from scratch|anew|new)|(?:update|refresh|redo|renew) (?:it|that|this|${MY}(?:report|research))|start over`, bare.replace(/^(?:please |athena,? |can you |could you )+|(?:,? please)+$/g, ""))) return { do: "anew", ...own };

  // ── What to do with it ──
  if ((here || /report|research/i.test(text)) && (who = order("save|download|export|keep|store|make|turn|put|convert|write", "(?: (?:as|to|into|in|a|an|my|the|word|doc|docx|document|file|computer|pc|disk|phone|desktop|documents?|folder|microsoft|for me|please))*")) && !/\b(?:report|research) (?:on|about)\b/i.test(text.replace(/^(?:save|download|export|keep|store|convert|turn) .*/i, "")) && !/^(?:make|put|write|keep|turn) (?:it|that|this)$/i.test(text) && (here?.state === "done" || !here)) return /^(?:make|put|write|turn|convert)/i.test(text) && !/\b(?:word|docx?|document|file)\b/i.test(text) ? null : { do: "word", ...who };
  if (who = order("copy", "(?: (?:to (?:the |my )?clipboard))?")) return { do: "copy", ...who };
  if ((who = order("email|e-mail|mail|send", "(?: (?:to (?:me|my .{2,30}|.{2,40})|by e?-?mail|as an e?-?mail|in an e?-?mail))*")) && (/mail/i.test(text) || here && is(`send (?:it|that|this|${MY}report) to (?:me|my (?!phone|pc|computer|laptop|tablet|printer).{2,30}|[a-z]{2,20})`, low)) || (who = own && is("(?:e-?mail|send|mail) me (?:it|that|this|the report|a copy)", low) ? own : null)) return { do: "mail", ...who };
  if (who = order("print|print out", "(?: out)?")) return { do: "print", ...who };
  if ((who = order("open|show|show me|see|let me see|bring up|pull up|view|display|go to|take me to|find|look at|where is|where's", "(?: (?:again|on the screen))?")) || (near && is("open|show me|show it|where(?: is it| can i (?:see|read) it)?|let me see", low) && (who = own ?? {}))) return jobs.length ? { do: "view", ...who } : null;
  if (here?.state === "done" && is(`when (?:did|was|were) (?:you |it |that |this |the report |they )?(?:write|wrote|written|do|done|make|made|finish|finished|research|researched|ready)?(?: (?:it|that|this|the report))?|how (?:old|recent|fresh|new) is (?:it|that|this|the report)|how long did (?:it|that|you) (?:take|need)(?: (?:you|for (?:it|that)))?`, low)) return { do: "when", ...own };
  if (here && is("who (?:wrote|did|made|researched) (?:it|that|this|the report)", low)) return { do: "trust", ...own };

  // "How much do they cost", "are they legal on bike paths": a question of the report, in the owner's own words.
  if (here?.state === "done" && text.split(" ").length <= 14 && is("(?:what|how|which|who|where|when|why|is|are|do|does|did|can|could|will|would|should)(?:'s|'re)? .*", text) && (stemsOf(text).length > 1 || /\b(?:they|them|it|one|ones|these|those)\b/i.test(text)) && !/\b(?:did (?:i|we)|have (?:i|we)|my|our|today|tonight|tomorrow|outside|will it (?:be|rain|snow))\b/i.test(text)) {
    const at = partAbout(text, here, true); if (at >= 0) return { do: "part", at, text, ...own };
  }

  // ── How long jobs work ──
  const topic = near || /\b(?:research|long jobs?|helpers)\b|\ba report take\b/i.test(text); if (!topic) return null;
  if (is(`how long (?:does|will|would|do|is) (?:it|this|that|a (?:report|long job)|research|the (?:research|report)|${YOU})(?: (?:usually|normally|going to))? (?:take|need|be)(?: you)?(?: to (?:write|finish|do|get|make|research|prepare|answer) (?:it|that|this|them|all (?:that|this)|the (?:report|research|questions)|a report))?|will (?:it|this|that) take (?:long|a (?:while|long time))|does (?:it|this|research) take long`, low)) return { do: "howlong", ...(own ?? {}) };
  if (is(`(?:will|do|can|could) you (?:tell|let|notify|ping|call|warn|alert) me(?: know)?(?: (?:when|once|if|as soon as) .{2,40})?|(?:how )?(?:will|do) i (?:know|hear|find out|see)(?: (?:about it|when|once|if|that) ?.{0,40})?|(?:tell|let|notify|ping|alert) me(?: know)? (?:when|once|as soon as) (?:it|that|this|you|the (?:report|research)|they)(?:'s|'re| is| are)? ?(?:done|ready|finished|complete|there)?`, bare.replace(/^(?:ok(?:ay)?,? |please |athena,? |and )+|(?:,? please)+$/g, ""))) return near ? { do: "tell", ...(own ?? {}) } : null;
  const ME = "(?:the |my |this )?(?:app|pc|computer|laptop|phone|tablet|window|athena|program|screen)|you", asked = bare.replace(/^(?:ok(?:ay)?,? |and |so |but )+/g, "");
  if (is(`(?:(?:does|will|do|can|is|are) (?:it|this|that|you|they|the (?:research|report|helpers|team)) (?:still |also |even |keep |going to )*(?:work(?:ing)?|run(?:ning)?|go(?:ing)?(?: on)?|continue|research(?:ing)?|stop)(?: (?:on it|going|working|running|it))? (?:when|if|while|even when|even if|after|once)|what (?:if|happens (?:if|when))) (?:(?:i (?:close|shut|turn off|lock|quit|restart|leave) (?:${ME}|it))|(?:${ME}|it) (?:is|are|'s|goes|falls) (?:off|closed|asleep|to sleep|shut(?: down)?|locked|offline)|i(?:'m| am| go) (?:away|asleep|offline|out|to (?:bed|sleep)|sleeping)|there(?:'s| is) no internet|the internet (?:is|goes) (?:off|down|out|away))(?: .{1,25})?|(?:can|may|should) i (?:close|leave|shut|turn off|lock|quit|restart) (?:${ME}|it)(?: (?:down|off|on|open|running|now|meanwhile|while .{2,30}))*|(?:do|must) i (?:(?:have|need) to )?(?:keep|leave) (?:${ME}|it) (?:open|on|running)(?: .{1,25})?`, asked)) return { do: "closed" };
  if (near && here && here.state !== "done" && is("(?:can|may|could|should) (?:i|we) (?:still |keep |also )*(?:chat|talk|ask|use|chatting|talking|asking|using|do|write|type)(?:ing)?(?: (?:to|with|you|you something(?: else)?|something else|other things|things|athena|the app|questions))*(?: (?:meanwhile|while .{2,40}|in the meantime|now))?|(?:does|will) (?:it|that) (?:disturb|interrupt|bother) .{2,20}", low)) return { do: "chat" };
  if (near && is(`is (?:it|this|that) (?:private|anonymous${here?.state === "done" ? "" : "|safe|secure"})|(?:who|what) (?:sees|can see|knows) (?:this|that|it|about (?:this|it))|what (?:do you|does it) send(?: out| away| to .{2,20})?|what leaves (?:the|my|this) (?:pc|device|phone|computer)|does (?:anything|something|any of (?:this|it)) leave .{2,30}|where (?:do|does) (?:my|the) (?:searches|questions|search) go`, low)) return { do: "private", ...(own ?? {}) };
  return null;
}
/* for every language */
