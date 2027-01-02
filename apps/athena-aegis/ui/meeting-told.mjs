/**
 * MEETING-TOLD-1: questions about meetings whose notes are written already.
 * "What did we decide in the last meeting" and "what does Maria have to do
 * from the budget meeting" stand in the notes, so they are read out of them at
 * once, without her model and from the meeting that was named. Anything else
 * about a named meeting goes to her, with that meeting. Fixed rules, no DOM.
 */
import { kept } from "./kept-pattern.mjs";
import { nameOf } from "./meeting-source.mjs";
import { dayName } from "./calendar-source.mjs";

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], KIND = "(?:meeting|call|lecture|interview|class|session|discussion|presentation)";
const WHEN = `(?: (?<day>yesterday|today|this morning|this afternoon|last night|(?:on |last )?(?:${DAYS.join("|")})))?`;
const NAMED = `(?:the|my|our|that|this|today's|yesterday's) (?:(?!(?:in|at|during|from|of|on|for|with|about|after|is|are|was|were|did|do|does|has|have|to) )[\\p{L}\\d'&-]+ ){0,6}?${KIND}(?: notes)?(?: (?:with|about|on|for) (?:the |my |our )?(?!(?:${DAYS.join("|")})$)[\\p{L}\\d' &-]{2,50}?)?`;
const TAIL = kept(`^(?<asked>.+?)(?:,? (?:in|at|during|from|of|on|for|after))? (?<which>${NAMED})${WHEN}$`, "iu");
const ABOUT = kept(`^(?:what (?:was|is) (?<which>${NAMED})${WHEN} (?:about|on)|how (?:did|was) (?<went>${NAMED})${WHEN.replace("day>", "day2>")}(?: go)?)$`, "iu");
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|athena|please)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:(?:tell|show|give|read|remind) me (?:of |again )?)?/i;
const ASKS = [
  ["decision", /^(?:(?:what|which things?) (?:did|have|had) (?:we|they|you all|you guys|everyone|i) (?:decided?|agreed?|settled?)(?: on| to do)?|what (?:was|were|got|has been) (?:decided|agreed|settled)(?: on)?|(?:what|which) (?:are|were) (?:the|our) decisions|(?:list |all )?(?:the |our )?decisions(?: made)?|what decisions (?:did we make|were made|have we made)|did we decide (?:on )?anything)$/i],
  ["todo", /^(?:(?:what|which) (?:are|were) (?:the|my|our) (?:open |new )?(?:to-?dos?|to do'?s|action items?|tasks|next steps|follow-?ups?|action points?)|(?:list |all )?(?:the |my |our )?(?:open )?(?:to-?dos?|to do'?s|action items?|tasks|next steps|follow-?ups?|action points?)|what (?:do|did) (?:i|we) (?:still )?(?:have|need) to do|what (?:is|was) left to do|who (?:has|have|had|needs) to do what|who (?:does|did|is doing) what)$/i],
  ["question", /^(?:(?:what|which) (?:are|were) (?:the|our) (?:open |unanswered )?questions|(?:list |all )?(?:the )?open questions|what (?:is|was|are) still (?:open|unclear|undecided)|what questions (?:are|were) (?:still )?open)$/i],
  ["summary", /^(?:sum(?:mari[sz]e| up)?|what happened|what (?:was|is) (?:said|discussed|talked about|it about)|what (?:did|have) (?:we|they) (?:talk(?:ed)? about|discuss(?:ed)?|cover(?:ed)?)|(?:(?:what are |list )?the )?(?:key|main) points|(?:the |a )?(?:recap|summary)|recap|about|what do you know about)$/i],
];
const DOES = /^what (?:(?:does|did|has|is) )?(?<who>[\p{L}'’-]+)(?: (?:still )?(?:have|has|need|needs|had)(?: got)? to do|(?: sa(?:y|id)| promised?| agreed?)(?: that)?(?: (?:he|she|they)(?:'d| would| will)| to) do|(?: going)? to do)$/iu;
const LIST = /^(?:(?:what|which) (?:meetings|calls) (?:do (?:i|you|we) have notes (?:of|from|on|for|about)|did you take notes (?:of|in|for|from)|have you (?:got )?notes (?:of|from|on|for))|how many (?:meetings|meeting notes)(?: do (?:i|you|we) have(?: notes (?:of|from|on|for))?| have you (?:got|taken) notes (?:of|from|in))?|(?:list|name) (?:all )?(?:my |the )?meeting notes)$/i;
const ALL = kept(`^(?<asked>.+?)(?: (?:in|from|of|for|at))? (?:all )?(?:of )?(?:my|our|the|all) (?:last |recent |past )?(?:meetings|calls)$`, "iu");

const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim(), plain = text => flat(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const SMALL = new Set("the my our that this today s yesterday last latest previous most recent newest with about on for notes a an and of".split(" ")), KINDS = new RegExp(`^${KIND}$`);
export const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
/** What somebody has to do. */
const has = (text, word) => ` ${plain(text)} `.includes(` ${plain(word)} `);
export const row = item => `${item.who && !has(item.text, item.who) ? `${item.who}: ` : ""}${item.text.replace(/[.\s]+$/, "")}${item.when && !has(item.text, item.when) ? ` (${item.when})` : ""}`;
export const kindOf = asked => ASKS.find(([, form]) => form.test(asked))?.[0] ?? null;

/** The meeting that was meant, newest first; undefined when none fits the name, null when it was only "the meeting". */
function meant(which, day, meetings, now) {
  const said = plain(which), words = said.split(" ").filter(word => !SMALL.has(word) && !KINDS.test(word)), when = /^yesterday s\b/.test(said) ? "yesterday" : /^today s\b/.test(said) ? "today" : (day ?? "").toLowerCase();
  let fit = meetings; if (words.length) fit = fit.filter(one => { const own = plain(one.title).split(" "); return words.every(word => own.some(each => each === word || word.length > 3 && (each === `${word}s` || word === `${each}s`))); });
  if (when) { const at = new Date(now), name = DAYS.findIndex(each => when.endsWith(each)); if (/yesterday|last night/.test(when)) at.setDate(at.getDate() - 1); else if (name >= 0) at.setDate(at.getDate() - ((at.getDay() - name + 7) % 7 || 7)); fit = fit.filter(one => sameDay(new Date(one.at), at)); }
  return words.length || when ? fit[0] : null;
}
/** "Yesterday", "on Tuesday", "on December 24": no more than is needed to know which one. */
export function dayOf(one, now) {
  const at = new Date(one.at), name = dayName(at, now), back = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000); if (back < 2 || !/^on /.test(name)) return name;
  return `on ${new Intl.DateTimeFormat("en-US", back < 7 ? { weekday: "long" } : { month: "long", day: "numeric", ...(back > 300 ? { year: "numeric" } : {}) }).format(at)}`;
}
export const titleOf = (one, now) => `“${nameOf(one)}”${one.title ? ` ${dayOf(one, now)}` : ""}`;
export const apart = given => [...given].sort((a, b) => !!a.ticked - !!b.ticked).filter((item, at, items) => items.findIndex(other => plain(other.text) === plain(item.text) && other.who === item.who) === at);

/** What the notes say. Null when nothing of that kind can be known yet. */
export function told(kind, one, now, who = "") {
  const of = name => apart(one.items.filter(item => item.kind === name)), ready = one.summary || one.items.length; if (!ready || !one.done) return null;
  if (kind === "summary") { const points = of("point"); return `${titleOf(one, now)}: ${one.summary || "no summary was written."}${points.length ? `\n\n${points.slice(0, 12).map(item => `- ${item.text}`).join("\n")}` : ""}`; }
  const items = of(kind).filter(item => !who || plain(item.who).split(" ").includes(plain(who))); if (who && !items.length) return null;
  const open = items.filter(item => !item.ticked), done = items.length - open.length, none = { decision: "No decision is", todo: "Nothing to do is", question: "No open question is" }[kind];
  if (!items.length) return `${none} in the notes of ${titleOf(one, now)}.`; if (!open.length) return `All of it is ticked off in the notes of ${titleOf(one, now)}.`;
  const head = { decision: "Decided in", todo: who ? `For ${open[0].who} from` : "To do from", question: "Still open from" }[kind], list = open.map(item => who ? row({ ...item, who: "" }) : row(item));
  return `${head} ${titleOf(one, now)}:\n\n${list.map(each => `- ${each}`).join("\n")}${done ? `\n\n${done === 1 ? "One more is" : `${done} more are`} ticked off.` : ""}`;
}

/**
 * @param meetings newest first  @param lately the id of the meeting her last answer was about
 * @returns {{ text, id } | { ask, id } | null} `ask` is a question for her about that one meeting
 */
export function tellMeeting(content, meetings = [], { now = new Date(), lately = "" } = {}) {
  const raw = flat(content); if (!raw || raw.length > 300 || !meetings.length) return null;
  const text = raw.replace(LEAD, "").replace(/[?.! ]+$/, ""), kept = meetings.filter(one => one.lines.length); if (!kept.length) return null;
  if (LIST.test(text)) return { id: "", text: `I have notes of ${kept.length === 1 ? "one meeting" : `${kept.length} meetings`}:\n\n${kept.map(one => `- ${nameOf(one)}${one.title ? `, ${dayOf(one, now).replace(/^on /, "")}` : ""}`).join("\n")}` };
  const all = ALL.exec(text); if (all && kindOf(all.groups.asked) === "todo") {
    const open = kept.map(one => [one, apart(one.items.filter(item => item.kind === "todo" && !item.ticked))]).filter(([, items]) => items.length); if (!open.length) return { id: "", text: "Nothing is left to do in your meeting notes." };
    return { id: "", text: `${open.slice(0, 5).map(([one, items]) => `To do from ${titleOf(one, now)}:\n\n${items.slice(0, 12).map(item => `- ${row(item)}`).join("\n")}`).join("\n\n")}${open.length > 5 ? `\n\nOlder meetings have more to do. Say “open my meeting notes” to see them.` : ""}` };
  }
  const about = ABOUT.exec(text), hit = about ?? TAIL.exec(text), which = hit?.groups.which ?? hit?.groups.went, asked = about ? "about" : hit ? hit.groups.asked : text, who = DOES.exec(asked)?.groups.who;
  const person = who && !/^(?:i|we|you|they|he|she|it|there)$/i.test(who) ? who : "", kind = kindOf(asked) ?? (person ? "todo" : null);
  if (!hit) { const one = lately && kind && kept.find(({ id }) => id === lately), words = one && told(kind, one, now, person); return words ? { id: one.id, text: words } : null; }
  const named = meant(which, hit.groups.day ?? hit.groups.day2, kept, now); if (named === undefined) return kind && /\b(?:meeting|call)\b/i.test(which) ? { id: "", text: `I have no notes of ${/^(?:yesterday|today)'s/i.test(which) ? `a meeting ${/^\w+/.exec(which)[0].toLowerCase()}` : "that meeting"}. Say “what meetings do I have notes of” to see them all.` } : null; const one = named ?? (lately && !/\b(?:last|latest|newest|most recent)\b/i.test(which) && kept.find(({ id }) => id === lately)) ?? null, it = one || kept[0];
  // "When is the team meeting" is a question for the calendar.
  if (!kind && /\b(?:is|are|was|will be|starts?)$|^(?:when|where|what time) (?:is|are|will|do|does)\b/i.test(asked)) return null;
  const words = kind && told(kind, it, now, person); if (words) return { id: it.id, text: words };
  // Her own words about a meeting that was named, and not the newest one by default.
  return named && /\b(?:did|was|were|said?|say|agreed|had|happened|promised|has|have)\b/i.test(asked) && !/\b(?:calendar|schedule|remind|reminders?|e-?mail|tomorrow|next)\b/i.test(asked) && /^(?:what|who|when|where|why|how|which|did|was|were|is|are|do|does|sum|about)\b/i.test(asked) ? { id: it.id, ask: raw } : null;
}
