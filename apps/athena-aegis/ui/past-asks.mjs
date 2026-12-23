/**
 * PAST-ASKS-1: "what did I ask you yesterday?" is answered from the chats kept
 * on this device. Her model never sees other chats, and said that nothing was
 * there.
 */
const WHEN = "(?:earlier today|today|this morning|yesterday(?: (?:morning|afternoon|evening|night))?|last night|last week|this week|last time|the other day|recently|lately|earlier|before)";
const ASK = new RegExp(`^(?:(?:hey|ok|okay|so)[, ]+)*(?:athena[, ]+)?(?:(?:can|could) you (?:tell me|remind me) |tell me |remind me )?what (?:(?:did|have) (?:i|we) (?:ask(?:ed)?|talk(?:ed)?|sa(?:y|id)|chat(?:ted)?|discuss(?:ed)?|speak|spoken)|(?:i|we) (?:asked|talked|said|discussed|chatted)|were we (?:talking|chatting)|was i asking)(?: (?:you|to you|with you|you about|about|to you about|with you about))*(?: (${WHEN}))?[.?! ]*$`, "i");
/** "yesterday", "last week" and so on for such a question, "" with no time named, else null. */
export function parsePastAsk(text) {
  const m = ASK.exec(String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim());
  return m ? (m[1] ?? "").toLowerCase() : null;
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
export function pastReply(when, threads, { now, current = "", kept = true, private: hidden = () => false }) {
  const span = spanOf(when, now), all = threads.flatMap(t => t.messages.filter(m => m.role === "user" && m.content?.trim() && !hidden(m)).map(m => ({ text: short(m.content), ts: +new Date(m.ts), thread: t.id })))
    .filter(m => m.ts >= span.from && m.ts < span.to).sort((a, b) => b.ts - a.ts);
  // With no day named, the last time is the newest other chat.
  const last = all.find(m => m.thread !== current)?.thread, found = (span.name ? all : all.filter(m => m.thread === last)).filter((m, i, list) => list.findIndex(each => each.text.toLowerCase() === m.text.toLowerCase()) === i);
  const gone = kept ? "" : " Chats go when Athena closes, unless you turn on Keep conversations in Settings.";
  if (!found.length) return `${span.name ? `There is nothing from ${span.name.toLowerCase()} in the chats on this device.` : "There is no earlier chat on this device."}${gone}`;
  const shown = found.slice(0, ANOTHER).reverse(), more = found.length - shown.length;
  return `${span.name || "Last time"} you asked:\n\n${shown.map(m => `- ${m.text}`).join("\n")}${more ? `\n\nAnd ${more} more. Open Chats to read them all.` : ""}`;
}
