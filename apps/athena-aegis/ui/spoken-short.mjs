// SPOKEN-SHORT-1: "I want to buy a house", said aloud, got the whole page read out, 32 seconds of it, and the question
// she ends with came last (2027-01-01: 27 seconds on average over 46 answers). Nobody talks like that. So in a spoken
// conversation an answer whose points each begin with their gist in bold is said as its gist: what leads into the list,
// the bold part of each point, and her question. The screen has all of it, and "tell me more" reads it out.
import { speechChunkPlan } from "./speech-stream.mjs";
import { BY_WEIGHT, CALL, THANKS, whole } from "./spoken-share.mjs";
import { speechText } from "./voice.mjs";

const ITEM = /^(?:\d{1,2}\.|[-*]) +(.*)$/, HEAD = /^\*\*(.+?)\*\*[ ]*(.*)$/;
// A number to call for help: every word around it counts.
const HELPLINE = /\b1-800-|free, day and night|\bhotline\b/i;
/** Letters an answer must have to be worth it (about nineteen seconds), and how much must be saved. */
const WORTH_SHORT = 280, SAVES = .82, SAVES_LONG = .88;
const sentencesIn = text => text.match(/[^.!?]+(?:[.!?](?!\s|["”')*]*(?:\s|$))[^.!?]*)*[.!?]*["”')*]*(?:\s+|$)/g)?.map(each => each.trim()).filter(Boolean) ?? [];
// The first sentence, and a quote to its end: "Not today, uncle Bob. Tell us about your trip."
const firstOf = text => { const all = sentencesIn(text); let one = all[0] ?? "", at = 1; while (at < all.length && (one.match(/"/g)?.length ?? 0) % 2) one += ` ${all[at++]}`; return one; };
// SPOKEN-SHORT-2: "I can't sleep" took 62 seconds aloud, because its points have no gist in bold. Their first sentence is
// one: "Turn the clock around." A question at the start ("Things going round in your head?") goes with what answers it.
// A point that warns is said to its end: what not to do must never be only on the screen.
const WARNS = /\b(?:never|danger\w*|careful|don't|not safe|unsafe|unless|except|but not|only if)\b/i;
function opening(item) {
  const all = sentencesIn(item); if (all.length < 2) return item;
  let one = firstOf(item), at = sentencesIn(one).length;
  while (at < all.length && (/[?:]["”')*]*$/.test(one) || one.split(" ").length < 3)) one += ` ${all[at++]}`;
  return WARNS.test(all.slice(at).join(" ")) ? item : one;
}
function gist(item) {
  const hit = HEAD.exec(item); if (!hit) return opening(item);
  const [, head, rest] = hit;
  // "**Give her room now.** Go to a friend" is whole without the rest. "**From your $20,000:** …" and "**Front only?** …" are not.
  // "**Batteries.**", "**Come early.**": two words alone say too little.
  if (/[.!]["”]?$/.test(head) && head.split(" ").length > 2) return head;
  const more = firstOf(rest); return more ? `${head}${/^[,;:.]/.test(more) ? "" : " "}${more}` : head;
}
/** The short form of an answer as a plan, or null. `more`: where the full text goes on for "tell me more", `short`: that it is one. */
export function shortPlan(answer, tells = false) {
  const text = spokenShort(answer, tells); if (!text) return null;
  const plan = speechChunkPlan({ text, gatePassed: true, persona: "athena" }), at = String(answer).search(/^(?:\d{1,2}\.|[-*]) /m), lead = at > 0 ? speechText(String(answer).slice(0, at)).text.length : 0;
  return plan.speakable ? { ...plan, more: lead ? lead + 1 : 1, short: true } : null;
}
/** The short form of an answer, for the ear. "" when it has none. `tells`: say once that there is more. */
export function spokenShort(answer, tells = false) {
  const text = String(answer ?? "").trim();
  // Eighty seconds of rows, and the one that counts has gone by. The weight, and she says that row alone (dose-next.mjs).
  if (BY_WEIGHT.test(text)) return `${text.slice(0, text.search(BY_WEIGHT)).trim().replace(/ ?By weight:$/, "").replace(/:$/, ".")} The table is on the screen. Or tell me how many pounds they weigh, and I say the amount.`; if (text.length < WORTH_SHORT || /^#|^\||^>|```|^\*[^*]/m.test(text) || HELPLINE.test(text)) return "";
  const parts = text.split(/\n{2,}/).map(part => part.split("\n").filter(line => line.trim())), out = []; let points = 0, listed = false;
  for (const [at, lines] of parts.entries()) {
    const plain = lines.filter(line => !ITEM.test(line)).join(" "), items = lines.filter(line => ITEM.test(line)).map(line => gist(ITEM.exec(line)[1]));
    if (items.includes(null)) return "";
    if (items.length) { listed = true; points += items.length; out.push([plain, ...items.map((item, n) => /^\d/.test(lines.find(line => ITEM.test(line))) ? `${n + 1}. ${item}` : `- ${item}`)].filter(Boolean).join("\n")); continue; }
    // Before the list everything stays. Behind it: what is in bold, and the end.
    if (!listed || plain.includes("**")) { out.push(plain); continue; }
    if (at < parts.length - 1) continue;
    if (plain.length <= 240) { out.push((tells ? "I can say more about each of them. " : "") + plain); continue; }
    const said = sentencesIn(plain), last = said.at(-1) ?? "", before = said.at(-2) ?? "";
    out.push((tells ? "I can say more about each of them. " : "") + (before && before.length + last.length < 150 ? `${before} ${last}` : last));
  }
  if (points < 2) return "";
  const short = out.join("\n\n"); return short.length <= text.length * (text.length > 480 ? SAVES_LONG : SAVES) ? short : "";
}
const REST = whole(CALL, "(?:go on|continue|keep going|carry on|(?:tell|give) me (?:more|the (?:rest|details))(?: about (?:it|that|them|each(?: (?:one|of them))?))?|more(?: details?)?|(?:the |read (?:me )?the )?(?:details|rest)|read (?:it|that|them|all of it|it all|everything)(?: (?:out|to me|aloud))?|say more(?: about (?:it|that|them|each(?: of them)?))?|explain (?:it|that|them)(?: to me)?|in detail|what(?:'s| is) the rest)", THANKS);
/** After the short form, "yes" answers her question. Only these words ask for the rest of it. */
export const wantsRest = said => { const text = String(said ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " "); return text.length > 0 && text.length <= 60 && REST.test(text) && !/^(?:ok|okay|alright|all right|please|well|so|then|and|oh|um+|uh+|thanks|thank you|athena)[\s.,!]*$/i.test(text); };
