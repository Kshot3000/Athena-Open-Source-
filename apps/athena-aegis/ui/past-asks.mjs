/**
 * PAST-ASKS-1: "what did I ask you yesterday?" is answered from the chats kept
 * on this device. Her model never sees other chats, and said that nothing was
 * there.
 */
const WHEN = "(?:earlier today|today|this morning|yesterday(?: (?:morning|afternoon|evening|night))?|last night|last week|this week|last time|the other day|recently|lately|earlier|before)";
const ASK = new RegExp(`^(?:(?:hey|ok|okay|so)[, ]+)*(?:athena[, ]+)?(?:(?:can|could) you (?:tell me|remind me) |tell me |remind me )?what (?:(?:did|have) (?:i|we) (?:ask(?:ed)?|talk(?:ed)?|sa(?:y|id)|chat(?:ted)?|discuss(?:ed)?|speak|spoken)|(?:i|we) (?:asked|talked|said|discussed|chatted)|were we (?:talking|chatting)|was i asking)(?: (?:you|to you|with you|you about|about|to you about|with you about))*(?: (${WHEN}))?[.?! ]*$`, "i");
const ONE = new RegExp(`^(?:(?:hey|ok|okay|so)[, ]+)*(?:athena[, ]+)?(?:(?:can|could) you (?:tell me|remind me) |tell me |remind me )?(?:what(?:'?s| is| was| were)? )?(?:the|my) (?:very )?(first|last)(?: (?:thing|question|message))?(?: that)?(?: (?:i|we) (?:asked|said|wrote|typed|talked about|told|sent)(?: (?:you|to you))?(?: about)?)?(?: (?:in |of )?(?:(${WHEN})|(this chat|here)))?[.?! ]*$`, "i");
/** { when, pick }: "yesterday" or "" with no time named, and "first" or "last" when only that one is wanted. Null for anything else. */
export function parsePastAsk(text) {
  const said = String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim(), all = ASK.exec(said);
  if (all) return { when: (all[1] ?? "").toLowerCase(), pick: "" };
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
const ANOTHER = 6;
/**
 * @param {{id:string, messages:{role:string, content:string, ts:Date|number}[]}[]} threads
 * @param {{now:Date, current:string, kept:boolean, private:(m)=>boolean}} about `private` leaves a message out of the list
 */
export function pastReply({ when, pick = "" }, threads, { now, current = "", kept = true, private: hidden = () => false }) {
  const span = spanOf(when, now), all = threads.flatMap(t => t.messages.filter(m => m.role === "user" && m.content?.trim() && !hidden(m)).map(m => ({ text: short(m.content), ts: +new Date(m.ts), thread: t.id })))
    .filter(m => m.ts >= span.from && m.ts < span.to).sort((a, b) => b.ts - a.ts);
  const gone = kept ? "" : " Chats go when Athena closes, unless you turn on Keep conversations in Settings.";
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
