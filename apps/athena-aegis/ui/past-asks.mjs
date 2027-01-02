import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
/**
 * PAST-ASKS-1: "what did I ask you yesterday?" is answered from the chats kept
 * on this device. Her model never sees other chats, and said that nothing was
 * there.
 */
const WHEN = "(?:earlier today|today|this morning|yesterday(?: (?:morning|afternoon|evening|night))?|last night|last week|this week|last time|the other day|recently|lately|earlier|before)";
const ASK = new RegExp(`^(?:(?:hey|ok|okay|so)[, ]+)*(?:athena[, ]+)?(?:(?:can|could) you (?:tell me|remind me) |tell me |remind me )?what (?:(?:did|have) (?:i|we) (?:ask(?:ed)?|talk(?:ed)?|sa(?:y|id)|chat(?:ted)?|discuss(?:ed)?|speak|spoken|tell|told(?= you))|(?:i|we) (?:asked|talked|said|discussed|chatted)|were we (?:talking|chatting)|was i asking)(?: (?:you|to you|with you|you about|about|to you about|with you about))*(?: (${WHEN}))?[.?! ]*$`, "i");
const ONE = new RegExp(`^(?:(?:hey|ok|okay|so)[, ]+)*(?:athena[, ]+)?(?:(?:can|could) you (?:tell me|remind me) |tell me |remind me )?(?:what(?:'?s| is| was| were)? )?(?:the|my) (?:very )?(first|last)(?: (?:thing|question|message))?(?: that)?(?: (?:i|we) (?:asked|said|wrote|typed|talked about|told|sent)(?: (?:you|to you))?(?: about)?)?(?: (?:in |of )?(?:(${WHEN})|(this chat|here)))?[.?! ]*$`, "i");
const LEAD = /^(?:(?:hey|ok|okay|so)[, ]+)*(?:athena[, ]+)?(?:(?:can|could) you (?:tell me|remind me) |tell me |remind me |do you (?:remember|know) (?=when|if|what))?(?:if |whether )?/i, TALKED = "(?:talk(?:ed)?|spoken?|speak|chat(?:ted)?)(?: (?:to|with) (?:you|each other))?", ON = "(?: about| on| of)";
const TOPIC = new RegExp(`^(?:(when) (?:we|i) (?:last )?(?:${TALKED}|asked you|discussed)${ON}?|(when) (?:did|was it that|was the last time|have) (?:we|i) (?:(?:ever|last|first) )?(?:${TALKED}|ask(?:ed)? you|discuss(?:ed)?|mention(?:ed)?)${ON}?|(?:did|have) (?:we|i) (?:ever |already |once )?(?:${TALKED}${ON}|ask(?:ed)? you${ON}|discuss(?:ed)?)|(?:we|i) (?:${TALKED}${ON}|ask(?:ed)? you${ON}|discussed)|what (?:did|have) (?:we|i) (?:ask(?:ed)?(?: you)?|${TALKED}|sa(?:y|id)(?: to you)?)${ON}) (.{2,70}?)(?: (?:before|already|once|recently|lately|in (?:an|another|some) (?:other |earlier )?chat|in the past))?[.?! ]*$`, "i");
const NO_TOPIC = new RegExp(`^(?:it|that|this|them|these|those|something|anything|everything|him|her|${WHEN})$|\\b(?:meeting|call|interview|lecture)$`, "i"), COUNTS = /^how many (?:chats|conversations|talks) (?:do|have|did) (?:we|i|you)(?: (?:have|had|got|saved?|kept?|keep))*(?: (?:so far|now|together|here|on this device))?[.?! ]*$/i;
/** { when, pick }: "yesterday" or "" with no time named, and "first" or "last" when only that one is wanted. Null for anything else. */
export function parsePastAsk(text) {
  const said = String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim(), all = ASK.exec(said);
  const count = said.replace(LEAD, ""); if (COUNTS.test(count)) return { count: true };
  const topic = TOPIC.exec(count); if (topic && !NO_TOPIC.test(topic[3]) && !topic[3].includes("?")) return { topic: topic[3], first: !!(topic[1] ?? topic[2]), ...(/^what /i.test(count) ? { sure: true } : {}) };
  if (all) return { when: (all[1] ?? "").toLowerCase(), pick: "" };
  const done = keptForm(`^(?:show me |tell me )?what (?:did|have) (?:we|i) (?:do|done)(?: here| together)? (${WHEN})[.?! ]*$`, "i").exec(said) ?? keptForm(`^(?:show me |tell me )what (?:we|i) did(?: here| together)? (${WHEN})[.?! ]*$`, "i").exec(said); if (done && !/^(?:earlier|before|recently|lately)$/i.test(done[1])) return { when: done[1].toLowerCase(), pick: "" };
  const one = ONE.exec(said);
  // "What was the first thing" alone is about something else.
  if (!one || !/\b(?:i|we) (?:asked|said|wrote|typed|talked|told|sent)\b|\bmy (?:very )?(?:first|last) (?:question|message)\b/i.test(said)) return null;
  return { when: one[3] ? "here" : (one[2] ?? "").toLowerCase(), pick: one[1].toLowerCase() };
}
const dayStart = (now, back = 0) => { const day = new Date(now); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - back); return +day; };
/** From when to when, and how she names it. */
export function spanOf(when, now) {
  if (/today|this morning/.test(when)) return { from: dayStart(now), to: +now, name: "Today" };
  if (/yesterday|last night/.test(when)) return { from: dayStart(now, 1), to: dayStart(now), name: "Yesterday" };
  if (when === "this week") return { from: dayStart(now, now.getDay()), to: +now, name: "This week" };
  if (when === "last week") return { from: dayStart(now, now.getDay() + 7), to: dayStart(now, now.getDay()), name: "Last week" };
  return { from: 0, to: +now, name: "" };
}
const short = text => { const words = String(text).replace(/\s+/g, " ").trim(); return words.length > 110 ? `${words.slice(0, 109).replace(/\s\S*$/, "")}…` : words; };
const ANOTHER = 6, SMALL = new Set("the a an my our your of on in at to for and or with about some any is are was were do did how what why when where who i we you it that this".split(" "));
const wordsOf = text => String(text).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean), stem = word => word.length > 4 ? word.replace(/(?:ies|ing|es|ed|s|y|e)$/, "") : word;
/** The last time something came up in any chat, asked by the owner or answered by her. */
function topicReply({ topic, first, sure }, threads, { now, hidden, gone }) {
  const wanted = [...new Set(wordsOf(topic).filter(word => !SMALL.has(word)).map(stem))], holds = text => { const has = new Set(wordsOf(text).map(stem)); return wanted.every(word => has.has(word)); };
  if (!wanted.length) return null;
  const all = threads.flatMap(t => t.messages.map(m => ({ m, thread: t.id }))).filter(({ m }) => m.content?.trim() && !hidden(m) && (m.role === "user" || m.role === "assistant" && !m.source) && holds(m.content)).map(({ m, thread }) => ({ asked: m.role === "user", text: short(m.content), ts: +new Date(m.ts), thread })).filter(({ ts }) => ts < +now).sort((a, b) => b.ts - a.ts);
  // "What did I say about mom" may stand in her notes: then those answer.
  if (!all.length && sure) return null;
  if (!all.length) return `${first ? "" : "No, "}${first ? "There" : "there"} is nothing about ${topic} in the chats on this device.${gone}`;
  const day = ts => ts >= dayStart(now) ? "today" : ts >= dayStart(now, 1) ? "yesterday" : `on ${new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", ...(new Date(ts).getFullYear() !== now.getFullYear() && +now - ts > 3e10 ? { year: "numeric" } : {}) }).format(ts)}`;
  const hit = all.find(({ asked }) => asked) ?? all[0], chats = new Set(all.map(({ thread }) => thread)).size - 1;
  return `${first ? "The last time was" : sure ? "It last came up" : "Yes,"} ${day(hit.ts)}. ${hit.asked ? `You asked: “${hit.text}”.` : `It came up in one of my answers.`}${chats ? ` It came up in ${chats === 1 ? "one other chat" : `${chats} other chats`} too.` : ""} Say “open the chat about ${topic}” to read it.`;
}
/**
 * @param {{id:string, messages:{role:string, content:string, ts:Date|number}[]}[]} threads
 * @param {{now:Date, current:string, kept:boolean, private:(m)=>boolean}} about `private` leaves a message out of the list
 */
export function pastReply({ when = "", pick = "", topic = "", first = false, sure = false, count = false }, threads, { now, current = "", kept = true, private: hidden = () => false }) {
  if (count) { const many = threads.filter(t => t.messages.some(m => m.role === "user" && m.content?.trim())).length; return `${many === 1 ? "There is one chat" : `There are ${many} chats`} on this device${kept ? "" : ", and they go when Athena closes, unless you turn on Keep my chats in Settings"}.`; }
  if (topic) return topicReply({ topic, first, sure }, threads, { now, hidden, gone: kept ? "" : " Chats go when Athena closes, unless you turn on Keep my chats in Settings." });
  const span = spanOf(when, now), all = threads.flatMap(t => t.messages.filter(m => m.role === "user" && m.content?.trim() && !hidden(m)).map(m => ({ text: short(m.content), ts: +new Date(m.ts), thread: t.id })))
    .filter(m => m.ts >= span.from && m.ts < span.to).sort((a, b) => b.ts - a.ts);
  const gone = kept ? "" : " Chats go when Athena closes, unless you turn on Keep my chats in Settings.";
  if (pick) {
    // With no day named, the first one is this chat's, and the last one is the newest of all.
    const mine = when === "here" || !span.name && pick === "first" && all.some(m => m.thread === current) ? all.filter(m => m.thread === current) : all, hit = pick === "first" ? mine.at(-1) : mine[0];
    const fresh = hit?.ts >= dayStart(now), words = options => new Intl.DateTimeFormat("en-US", options).format(hit.ts).replace(/\u202f/g, " ");
    const time = hit && `${fresh ? "" : `on ${words({ weekday: "long", month: "long", day: "numeric" })} `}at ${words({ hour: "numeric", minute: "2-digit" })}`;
    if (hit) return `The ${pick} thing you asked${span.name ? ` ${span.name.toLowerCase()}` : mine === all ? "" : " in this chat"}, ${time}, was: “${hit.text}”.${gone && pick === "first" ? gone.replace("Chats go", "Older chats go") : ""}`;
  }
  // With no day named, the last time is the newest other chat.
  const last = all.find(m => m.thread !== current)?.thread, found = (span.name ? all : all.filter(m => m.thread === last)).filter((m, i, list) => list.findIndex(each => each.text.toLowerCase() === m.text.toLowerCase()) === i);
  if (!found.length) return `${span.name ? `There is nothing from ${span.name.toLowerCase()} in the chats on this device.` : "There is no earlier chat on this device."}${gone}`;
  const shown = found.slice(0, ANOTHER).reverse(), more = found.length - shown.length;
  return `${span.name || "Last time"} you asked:\n\n${shown.map(m => `- ${m.text}`).join("\n")}${more ? `\n\nAnd ${more} more. Open Chats to read them all.` : ""}`;
}
