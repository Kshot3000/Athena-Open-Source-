/**
 * BUDGET-TALK-1: a month's money told line by line. "I make 3200 a month", "rent
 * is 1100", "car is 340", "what's left": every line alone is no sum, and her
 * model lost count by the third. The owner's own lines of this chat are read
 * again each time and added up here. Nothing is kept anywhere, and a line that
 * is about something else changes nothing. Fixed rules, no model, no DOM.
 */
import { kept } from "./kept-pattern.mjs";
import { money, num } from "./told-figures.mjs";

const LEAD = /^(?:(?:ok|okay|so|well|athena|hey|now|alright|great|thanks|right|hm+|um|uh|yes|yeah|oh|and|then|also|plus|no|wait|actually|sorry|let's see|lets see)[, ]+)+/i;
const flat = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "").replace(LEAD, "").toLowerCase();
const M = "\\$?(\\d[\\d,]*(?:\\.\\d{1,2})?)(?: ?(?:dollars|bucks))?", PER = "(?: (?:a|per|every|each) (week|month|year|two weeks|2 weeks|other week)| (weekly|biweekly|monthly|yearly|annually))?";
const TIMES = { week: 52 / 12, weekly: 52 / 12, "two weeks": 26 / 12, "2 weeks": 26 / 12, "other week": 26 / 12, biweekly: 26 / 12, month: 1, monthly: 1, year: 1 / 12, yearly: 1 / 12, annually: 1 / 12 };
const START = /^(?:(?:can|could|will) you |please |i (?:need|want|'d like|would like) (?:to |you to )?|(?:let's|lets) )*(?:help me (?:with |make |do |set up |plan |figure out )?|make (?:me )?|do |set up |plan |figure out |work out |go over |work on )(?:my |our |a |the )?(?:monthly |household |family |home )?(?:budget|finances|money)(?: for the month| together| with me)?$/;
const ABOUT = "(?:about |around |roughly |like |maybe |probably |usually |another )?";
const NAME = "([a-z][a-z' ]{1,24}?)", NO_NAME = /\b(?:i|it|that|this|he|she|they|we|you|what|how|there|left|total|time|temperature|temp|weight|score|age|number|address|code|flight|room|bus|today|tomorrow|limit)\b/;
const IN = kept(`^(?:i|we|me and my (?:wife|husband|partner)|my (?:wife|husband|partner)(?: and i)?) (?:make|makes|earn|earns|bring home|brings home|take home|takes home|get|gets|get paid|gets paid|have coming in) ${ABOUT}${M}${PER}(?: after taxes?| before taxes?| take home)?$|^(?:my|our|the) (?:income|salary|pay|paycheck|take home(?: pay)?) is ${ABOUT}${M}${PER}(?: after taxes?)?$|^${M}${PER}(?: comes? in)?$`);
const OUT = [
  kept(`^(?:(?:my|the|our|for) )?${NAME}(?:'s| is| are| costs?| runs?(?: me)?| comes to| will be)? ${ABOUT}${M}${PER}$`),
  kept(`^(?:i |we )?(?:pay |spend |put |need )?${ABOUT}${M}${PER} (?:for|on|in|into|goes to|to|toward|towards) (?:my |the |our )?${NAME}${PER}$`),
];
const monthly = (amount, per) => num(amount) * (TIMES[per] ?? 1), whole = value => Math.round(value * 100) / 100, show = value => money(whole(value)).replace(/\.00$/, "");

/** What a month's money goes to. Any other name counts only after "help me with my budget": "my daughter is 7" is no payment. */
const PAYMENT = /(?:^| )(?:rent|mortgage|house|car|truck|insurance|food|groceries|gas|fuel|phones?|cell|internet|wi-?fi|cable|electric(?:ity)?|power|lights?|water|sewer|trash|heat(?:ing)?|utilities|bills?|payments?|loans?|debt|credit cards?|cards?|savings?|retirement|daycare|childcare|babysitter|preschool|school|tuition|lessons|sports|gym|netflix|hulu|spotify|disney|youtube|amazon|subscriptions?|streaming|clothes|clothing|eating out|dining|restaurants|takeout|fun|entertainment|hobbies|pets?|dog|cat|vet|medicine|meds|prescriptions|doctor|health|child support|alimony|taxes|hoa|parking|transit|bus|train|uber|tolls|cigarettes|beer|coffee|haircuts?|gifts|vacation|emergency|misc(?:ellaneous)?|everything else|other)$/, NO_PAYMENT = /^(?:remind|call|text|wake|set|play|open|show|add|turn|convert|buy|meet|see|go|timer|alarm|invoice|say|switch|skip|stop|change|bump|raise|tip|tipped|best|since|when|whats|what's|square|count|summarize|weather|blood|log)\b|\b(?:at|by|until|till|before|after|score|years?|old|to|from|of|in|on|the|for|times|was|were|not|half|gets|got|chapter|lesson|level|version|season|episode|page|went|goes|down|up|paid|pays|me|under|over|about|all|each|borrowed|lent|owes?|dollars|bucks|starts|ends|january|february|march|april|may|june|july|august|september|october|november|december)\b|^(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/;
/** One line of the owner's as what comes in or goes out, or null. */
function line(said, asked = false) {
  let m;
  if ((m = IN.exec(said)) && !/^\$?\d/.test(said)) { const amount = m[1] ?? m[4], per = m[2] ?? m[3] ?? m[5] ?? m[6]; if (!per && num(amount) >= 15000) return { in: num(amount) / 12, per: "year" }; return monthly(amount, per) < 200 ? null : { in: monthly(amount, per), per }; }
  const parts = said.split(/,(?!\d{3}) ?| and (?=(?:my |the )?[a-z' ]+ \$?\d|\$?\d)/).flatMap(part => part.split(/(?<=\d) (?=(?!(?:a|per|every|each|dollars|bucks|for|on|in|into|to|toward|towards|goes|monthly|weekly|yearly)\b)[a-z]+ (?:is |are )?(?:about )?\$?\d)/)), out = [];
  for (const part of parts) {
    const a = OUT[1].exec(part), b = a ? null : OUT[0].exec(part), name = (a ? a[4] : b?.[1])?.trim().replace(/^(?:my|the|our) /, ""); if (!name || NO_NAME.test(name) || name.split(" ").length > 3 || NO_PAYMENT.test(name) || !PAYMENT.test(name) && !(asked && /\$|\b(?:dollars|bucks)\b/.test(part))) return null;
    const amount = a ? a[1] : b[2], per = a ? a[2] ?? a[3] ?? a[5] ?? a[6] : b[3] ?? b[4]; if (a && / (?:in|into) /.test(part.slice(part.indexOf(amount))) && !PAYMENT.test(name) || /\b(?:dogs?|cats?|pets?)$/.test(name) && num(amount) < 30 && !/\$|dollars|bucks/.test(part)) return null;
    if (num(amount) < 5 && !/\$|dollars|bucks/.test(part) || num(amount) > 50000 || /^taxes? (?:19|20)\d\d$/.test(part)) return null; out.push([name, monthly(amount, per)]);
  }
  return out.length ? { out } : null;
}
const sameName = (a, b) => a.replace(/s$/, "") === b.replace(/s$/, "");
function put(state, [name, amount]) { const at = state.out.findIndex(([each]) => sameName(each, name)); if (at < 0) state.out.push([name, amount]); else state.out[at] = [name, amount]; }
/** What the lines so far say, from the newest beginning on: {in, out, asked} or null. */
function soFar(asks) {
  let state = null;
  for (const ask of asks) {
    const said = flat(ask).replace(/(?<=\w)[,;]? (?:and )?how (?:long|many months) .*$/, ""); if (START.test(said)) { state = { in: 0, out: [], asked: true }; continue; }
    const more = line(said, state?.asked), bare = state?.asked && !state.in && /^\$?\d/.test(said) ? IN.exec(said) : null;
    if (bare) state.in = monthly(bare[7], bare[8] ?? bare[9]); else if (more?.in) { if (state?.in && /\b(?:wife|husband|partner)\b/.test(said)) state.in += more.in; else state = state ? { ...state, in: more.in } : { in: more.in, out: [], asked: false }; }
    else if (more && state && num(more.out[0][1]) > 0) more.out.forEach(each => put(state, each));
    const off = state && /^(?:take (?:off|out)|remove|drop|forget|without|cancel) (?:the |my )?([a-z' ]{2,24}?)(?: again)?$/.exec(said); if (off) state.out = state.out.filter(([name]) => !sameName(name, off[1]));
  }
  return state;
}
const total = s => s.out.reduce((sum, [, each]) => sum + each, 0);
const left = s => { const rest = s.in - total(s); return rest >= 0 ? `**${show(rest)}** is left of ${show(s.in)} a month` : `That is **${show(-rest)} more** than the ${show(s.in)} a month that come in`; };
const listed = s => s.out.map(([name, each]) => `${show(each)} for ${name}`).join(", ");
const months = n => n < 24 ? `${n} months` : `${n} months, a little over ${Math.floor(n / 12)} years`;

/** Her answer to one line about the month's money, another wording for the older readers as {as}, or null. */
export function budgetTalk(content, earlier = [], source = "") {
  const said = flat(content); if (!said || said.length > 160) return null;
  if (START.test(said)) return { say: "Gladly. First tell me what comes in, such as “I make 3200 a month”. Then tell me what goes out, one by one: “rent is 1100”, “car is 340”. I add it up as you go.", source: "exact" };
  const before = soFar(earlier); if (!before) return null;
  // After a list, a bill or the calendar "what's left" is about that.
  if (/^(?:list|bills|track|calendar|reminder|recipe|cook|flash|now|music)$/.test(source) && !line(said, before.asked) && !START.test(said) && !/\b(?:money|month|budget|save|afford)\b/.test(said)) return null;
  const say = text => ({ say: text, source: "exact" }); let m;
  // "Put 400 a month in savings how long till 5000": a line and a question in one breath.
  const goal = new RegExp(`^(?:(.+?)[,;]? )?(?:how (?:long|many months)|when) (?:till|until|to|before|will it take(?: me)?(?: to)?|would it take(?: me)?(?: to)?|do i|will i|does it take)(?: (?:i|we|have|get to|get|reach|save|saved|hit|there|is|to|up))* ${M}$`).exec(said);
  if (goal) {
    const own = goal[1] ? line(goal[1]) : null, s = soFar([...earlier, ...(own ? [goal[1]] : [])]), saved = own?.out?.[0] ?? s.out.find(([name]) => /sav/.test(name)); if (!saved || goal[1] && !own) return null;
    const n = Math.ceil(num(goal[2]) / saved[1]); return n > 600 ? null : say(`**${months(n)}** at ${show(saved[1])} a month, without interest.${s.in ? ` ${left(s)}, with the savings taken off.` : ""}`);
  }
  if (!before.in) { const bare = before.asked && IN.exec(said), now = bare && soFar([...earlier, content]); return now?.in ? say(`${show(now.in)} a month comes in. What goes out? Start with the rent or the house payment.`) : null; }
  if (/^(?:(?:what|how much)(?:'s| is|s| do (?:i|we) have| will i have| does that leave)?(?: me)?(?: (?:left|left over|over|remaining))?(?: (?:with|over|now|then|after (?:that|all that|bills|everything)|a month|each month|per month))*|what(?:'s|s| is) left(?: over)?(?: (?:now|then|after (?:that|all that|bills|everything)|for (?:me|us|the month)|a month|each month|every month|per month|of (?:it|that|my money|the money)))*)$/.test(said) && /left|leave|over|remaining/.test(said)) return before.out.length ? say(`${left(before)}: ${listed(before)}.`) : null;
  if (/^(?:what(?:'s|s| is) (?:the |my )?total|how much (?:is|goes) (?:that|out|it)(?: (?:all together|altogether|in all|in total|a month))?|(?:what|how much) do i spend(?: (?:a month|in all|altogether))?|add (?:it|that|them)(?: all)? up)$/.test(said) && before.out.length) return say(`**${show(total(before))}** a month goes out: ${listed(before)}. ${left(before)}.`);
  if (/^(?:how much|what) (?:should|can|could) (?:i|we) (?:save|put away|set aside|put in savings)(?: (?:a|each|every|per) month)?$/.test(said)) {
    const fifth = before.in * .2, rest = before.in - total(before);
    return say(!before.out.length ? `A common rule is a fifth: about **${show(fifth)}** of ${show(before.in)} a month. Tell me what goes out, and I say whether that fits.` : rest <= 0 ? "Nothing yet: more goes out than comes in. Which of them could be smaller?" : rest >= fifth ? `A common rule is a fifth, so about **${show(fifth)}** a month. ${show(rest)} is left, so that fits and leaves ${show(rest - fifth)} for the rest.` : `A common rule is a fifth, about ${show(fifth)}, but only ${show(rest)} is left. Start with half of it, **${show(rest / 2)}** a month, and raise it when a payment ends.`);
  }
  if ((m = new RegExp(`^can (?:i|we) afford (?:a |an |the )?(?:${M} (?:a month )?(?:for )?(?:a |an )?([a-z ]{2,30}?)|([a-z ]{2,30}?) (?:for|at|of) ${M}(?: a month)?)$`).exec(said)) && before.out.length) {
    const cost = num(m[1] ?? m[4]), rest = before.in - total(before), after = rest - cost; if (cost > before.in) return null; return say(after < 0 ? `No, it would be ${show(-after)} a month too much: ${show(rest)} is left, and it costs ${show(cost)}.` : `It fits: ${show(rest)} is left now, and **${show(after)}** after it. ${after < before.in * .1 ? "That is tight, with little over for a surprise." : "Keep some of that for surprises."}`);
  }
  if ((m = /^(?:so |and )?(?:how much is (?:that|it) |what(?:'s|s| is) that |that's how much )?(?:a|per|each) (week|day)$/.exec(said)) && before.out.length && before.in > total(before)) { const rest = before.in - total(before); return say(`About **${show(Math.floor(m[1] === "week" ? rest * 12 / 52 : rest * 12 / 365))}** a ${m[1]}, when ${show(rest)} is for the month.`); }
  if (/^(?:make|draw|show|give|put) (?:me )?(?:(?:a|an|it|that|this|them) )?(?:(?:as|in|into) )?(?:(?:a|an) )?(?:pie )?(?:chart|graph|pie)(?: (?:of|for|with|from) (?:it|that|this|them|my budget|the budget))?$/.test(said) && before.out.length > 1) { const rest = before.in - total(before); return { as: `make a pie chart of ${[...before.out, ...(rest > 0 ? [["left over", rest]] : [])].map(([name, each]) => `${name} ${whole(each)}`).join(", ")}` }; }
  const off = /^(?:take (?:off|out)|remove|drop|forget|without|cancel) /.test(said), now = soFar([...earlier, content]);
  if (off) return now.out.length < before.out.length ? say(`Taken off. ${left(now)}.`) : null;
  const more = line(said, before.asked); if (!more) return null;
  // "$45 for gas" an hour later, or with only the pay told, is money spent today and goes to Keep track.
  if (!more.in && (!earlier.slice(-5).some(each => START.test(flat(each)) || line(flat(each), before.asked)) || !before.asked && !before.out.length && /^\$?\d/.test(said) && !/\b(?:month|week|year)\b/.test(said))) return null;
  if (more.in) return say(`${now.in !== more.in ? "Together that is" : "So"} ${show(now.in)} a month${now.out.length ? `. ${left(now)}` : " comes in. What goes out"}${now.out.length ? "." : "?"}`);
  const swapped = more.out.length === 1 && before.out.some(([name]) => sameName(name, more.out[0][0]));
  return say(`${left(now)}.${swapped ? ` I changed ${more.out[0][0]} to ${show(more.out[0][1])}.` : ""}`);
}
