// SPOKEN-SHORT-1: "I want to buy a house", said aloud, got the whole page read out, 32 seconds of it, and the question
// she ends with came last (2027-01-01: 27 seconds on average over 46 answers). Nobody talks like that. So in a spoken
// conversation an answer whose points each begin with their gist in bold is said as its gist: what leads into the list,
// the bold part of each point, and her question. The screen has all of it, and "tell me more" reads it out.
import { speechChunkPlan } from "./speech-stream.mjs";
import { ALLERGY_MENU, ALLERGY_NO, ALLERGY_TELL, BY_WEIGHT, CALL, HELPLINE, PRESSING, THANKS, whole } from "./spoken-share.mjs";
import { speechText } from "./voice.mjs";

const ITEM = /^(?:\d{1,2}\.|[-*]) +(.*)$/, HEAD = /^\*\*(.+?)\*\*[ ]*(.*)$/;
// HEAVY-ALOUD-1: in a heavy talk a point with a number, a word of warning or a time that counts is said to its end.
const TO_THE_END = /\b(?:911|988|211|741741)\b|\d-\d{3}-\d|\bhotline\b|\b(?:today|tonight|right now|at once|never|don't|doesn't|careful|unless|except|only|dangerous|worse|forbidden|must|not (?:for|if|with|when))\b/i;
/** Letters an answer must have to be worth it (about nineteen seconds), and how much must be saved. */
const WORTH_SHORT = 280, SAVES = .82, SAVES_LONG = .88;
const SHOPPING = /^\*\*Shopping list\*\*([^:\n]*):\n+(?:- .*(?:\n|$)){7,}/m;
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
function gist(item, heavy = false) {
  if (heavy && TO_THE_END.test(item)) return item;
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
// "Is rice fine with an egg allergy?": how to tell stays whole, and what hides where goes to the screen.
const tellShort = text => { const parts = text.split(/\n{2,}/), kinds = HIDDEN(text); return kinds.length ? [...parts.slice(0, 2), ...parts.filter(part => part.startsWith("**About ")), canHide(kinds, `. Read every label, every time. Say "tell me more", and I read you the list.`)].join("\n\n") : ""; };
// The dishes by name, every word about a food she cannot vouch for, and where to look before shopping. What hides where is
// forty foods long: half of it remembered is worse than the list read, so aloud she sends to the list and offers to read it.
function menuShort(text) {
  const [menu, hides = ""] = text.split(/\n+\*\*Where it hides:\*\*\n+/), [head, ...rest] = menu.split(/\n{2,}/), dishes = rest[0].split("\n").map(line => HEAD.exec(ITEM.exec(line)?.[1] ?? "")?.[1]);
  const kinds = HIDDEN(hides); if (!kinds.length || dishes.includes(undefined)) return "";
  return [head, dishes.map(dish => `- ${dish.replace(/[.,]$/, "")}.`).join("\n"), ...rest.slice(1), canHide(kinds, `: look at it before you shop, and read every label, every time. Say "tell me more", and I read it to you.`)].join("\n\n");
}
// ALOUD-NO-1: that she does not make it up, what she cannot vouch for, and the question that has a checked answer. What
// hides where goes to the screen like above, and "every label, every time" is said.
const HIDDEN = text => [...text.matchAll(/^- \*\*(.+?)\*\* hides in/gm)].map(([, kind], n) => n ? kind.toLowerCase() : kind);
const canHide = (kinds, then = "") => kinds.length ? `${kinds.length > 1 ? `${kinds.slice(0, -1).join(", ")} and ${kinds.at(-1)}` : kinds[0]} can hide in foods where nobody expects ${kinds.length > 1 ? "them" : "it"}. That list is on the screen${then}` : "";
function noShort(text) {
  const parts = text.split(/\n{2,}/), kinds = HIDDEN(text), ask = /^- \*([^*\n]+)\*/m.exec(text)?.[1];
  return ["I won't make this one up. A wrong ingredient is dangerous here, so about an allergy I only give answers that were checked beforehand.", ...parts.filter(part => /^(?:\*\*About |Tell me which food)/.test(part)),
    ask ? `Ask me for "${ask}", and the answer is a checked one.` : "", [canHide(kinds, "."), /Food from [^.]*restaurants is a known risk\./.exec(text)?.[0]].filter(Boolean).join(" "), `Read every label, every time.${kinds.length ? " Say \"tell me more\", and I read you the list." : ""}`].filter(Boolean).join("\n\n");
}
/** The short form of an answer, for the ear. "" when it has none. `tells`: say once that there is more. */
export function spokenShort(answer, tells = false) {
  // Nobody shops by ear: twenty-eight things and how much of each took half a minute after the seven dinners.
  const full = String(answer ?? "").trim(), text = full.replace(SHOPPING, (_, people) => `**The shopping list${people} is on the screen.**\n`);
  if (ALLERGY_MENU.test(text)) return menuShort(text);
  if (ALLERGY_NO.test(text)) return noShort(text);
  if (ALLERGY_TELL.test(text)) return tellShort(text);
  // Eighty seconds of rows, and the one that counts has gone by. The weight, and she says that row alone (dose-next.mjs).
  if (BY_WEIGHT.test(text)) return `${text.slice(0, text.search(BY_WEIGHT)).trim().replace(/ ?By weight:$/, "").replace(/:$/, ".")} The table is on the screen. Or tell me how many pounds they weigh, and I say the amount.`; if (text.length < WORTH_SHORT || /^#|^\||^>|```|^\*[^*]/m.test(text)) return "";
  const heavy = HELPLINE.test(text) || PRESSING.test(text);
  const parts = text.split(/\n{2,}/).map(part => part.split("\n").filter(line => line.trim())), out = []; let points = 0, listed = false, shorter = false;
  for (const [at, lines] of parts.entries()) {
    const plain = lines.filter(line => !ITEM.test(line)).join(" "), items = lines.filter(line => ITEM.test(line)).map(line => gist(ITEM.exec(line)[1], heavy));
    if (items.includes(null)) return "";
    if (items.length) { listed = true; shorter ||= lines.filter(line => ITEM.test(line)).some((line, n) => items[n].length < ITEM.exec(line)[1].replace(/\*\*/g, "").length - 4); points += items.length; out.push([plain, ...items.map((item, n) => /^\d/.test(lines.find(line => ITEM.test(line))) ? `${n + 1}. ${item}` : `- ${item}`)].filter(Boolean).join("\n")); continue; }
    // Before the list everything stays. Behind it: what is in bold, and the end.
    if (!listed || heavy || plain.includes("**")) { out.push(plain); continue; }
    if (at < parts.length - 1) continue;
    if (plain.length <= 240) { out.push((tells ? "I can say more about each of them. " : "") + plain); continue; }
    const said = sentencesIn(plain), last = said.at(-1) ?? "", before = said.at(-2) ?? "";
    out.push((tells ? "I can say more about each of them. " : "") + (before && before.length + last.length < 150 ? `${before} ${last}` : last));
  }
  // Points that are short already: then only a paragraph would be missing, often the one that helps ("it can be treated").
  if (points < 2 || !shorter) return "";
  const short = out.join("\n\n"); return short.length <= full.length * (full.length > 480 ? SAVES_LONG : SAVES) ? short : "";
}
const REST = whole(CALL, "(?:go on|continue|keep going|carry on|(?:tell|give) me (?:more|the (?:rest|details))(?: about (?:it|that|them|each(?: (?:one|of them))?))?|more(?: details?)?|(?:the |read (?:me )?the )?(?:details|rest)|read (?:it|that|them|all of it|it all|everything)(?: (?:out|to me|aloud))?|say more(?: about (?:it|that|them|each(?: of them)?))?|explain (?:it|that|them)(?: to me)?|in detail|what(?:'s| is) the rest)", THANKS);
/** After the short form, "yes" answers her question. Only these words ask for the rest of it. */
export const wantsRest = said => { const text = String(said ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " "); return text.length > 0 && text.length <= 60 && REST.test(text) && !/^(?:ok|okay|alright|all right|please|well|so|then|and|oh|um+|uh+|thanks|thank you|athena)[\s.,!]*$/i.test(text); };
