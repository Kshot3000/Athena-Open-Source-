// SPOKEN-SHARE-1: a long answer in a spoken conversation comes in two parts.
//
// "I can't sleep", said aloud, got five steps and three more sentences read out,
// over a minute, and the owner could only cut in or wait. A person who is asked
// gives the first part and looks up: "Shall I go on?" So does she now, once in an
// answer and only while she is being talked with. The whole answer stands on the
// screen from the start. "Yes" reads the rest, "no" ends it, and anything else is
// simply the next thing said.

import { speechChunkPlan, splitSentences } from "./speech-stream.mjs";
import { speechText } from "./voice.mjs";

/** What she asks after the first part. */
export const GO_ON = "Shall I go on?";
/** Letters before she may ask (about twenty-five seconds), and letters that must be left to make it worth asking. */
const FIRST_PART = 360, LOOK_ON = 200, WORTH_IT = 330;

// Asked for as a whole: a story cut in two is a story spoiled.
const AS_A_WHOLE = /\b(?:read|stor(?:y|ies)|tale|poem|poetry|song|lyrics|lullaby|recipe|cook|bake|everything|in (?:full|detail)|details?|whole|entire|complete|long(?:er)?|essay|speech|toast|eulogy|letter|email|script|monologue|joke|bedtime|meditat\w*|breath\w*|relax\w*|exercise|workout|stretch\w*|walk me through|step by step|brief(?:ing)?|news|headlines|teach|lesson|quiz|translate|write|draft|overflow\w*|flood\w*|leak\w*|fire|smoke|smell|bleed\w*|hurt|locked)\b/i;
// Something that must not wait for a "yes".
const PRESSING = /\b(?:911|112|999|988|emergency|ambulance|poison|hospital|call (?:a|the|your) (?:doctor|vet|nurse|pharmacist)|right away|immediately|urgent|dangerous|don't (?:touch|move|drive|take)|stop taking|overdose|allerg\w*|dose|milligrams?|mg)\b/i;

/** Whether this answer to `asked` may be halved at all. */
export const mayShare = (asked, answer) => !AS_A_WHOLE.test(String(asked ?? "")) && !PRESSING.test(String(asked ?? "")) && !PRESSING.test(String(answer ?? ""));

/**
 * The same plan, ending in her question after its first part, with `more`: how
 * many letters of the answer come before the rest. Null when it is short enough,
 * or has no good place to stop. `fixed`: the first passages that stay as they
 * are, because their sound may be made already.
 */
export function sharePlan(plan, fixed = 0) {
  if (!plan?.speakable || plan.open || plan.more) return null;
  const chunks = plan.chunks, start = plan.before ? plan.before.length + 1 : 0;
  const all = start + chunks.reduce((sum, { text }) => sum + text.length + 1, 0);
  let letters = start, best = null;
  const offer = (at, upTo, next) => {
    if (at - start < FIRST_PART || all - at < WORTH_IT || best && at > best.at + LOOK_ON) return;
    // A new item of a list is the best place to stop, then a new sentence.
    const item = /^(?:\d{1,2}[.)] |(?:First|Second|Third|Then|Next|Also|Finally)\b)/.test(next);
    if (!best || item && !best.item) best = { at, item, upTo };
  };
  for (const [index, { text }] of chunks.entries()) {
    if (index >= fixed) {
      let within = 0;
      const sentences = splitSentences(text);
      // A sentence she says in two breaths is not over at the end of the first one.
      if (sentences.join(" ") === text) for (const sentence of sentences) {
        if (within) offer(letters + within, { index, within }, sentence);
        within += sentence.length + 1;
      }
    }
    letters += text.length + 1;
    const next = chunks[index + 1]?.text;
    if (next && index + 1 >= fixed && /[.!?…]["')”]*$/.test(text)) offer(letters, { index: index + 1, within: 0 }, next);
  }
  if (!best) return null;
  const { index, within } = best.upTo;
  const said = chunks.slice(0, index).map(({ text }) => text);
  if (within) said.push(chunks[index].text.slice(0, within).trim());
  said.push(GO_ON);
  return { ...plan, chunks: said.map((text, index) => Object.freeze({ index, text, final: index === said.length - 1 })), more: best.at };
}

const CALL = "(?:um+|uh+|oh|well|athena|please|and|then|so|ok|okay|alright|all right)";
const YES = "(?:yes|yeah|yep|yup|ya|sure(?: thing)?|of course|definitely|absolutely|certainly|go on|go ahead|go for it|continue|keep going|carry on|read on|more|(?:tell|give) me (?:more|the rest)|the rest|(?:yes )?(?:you )?(?:do|should|may|can)|please do|what else|i'm listening|let's hear it|why not|mm-?hmm+|uh-?huh|mhm)";
const NO = "(?:no|nope|nah|not (?:now|right now|really)|no need|that's (?:enough|all|fine|it|good|plenty)|that is (?:enough|all|fine)|i'm (?:good|fine|okay|ok|all set)|that'll do|that will do|enough|never ?mind|it's (?:okay|ok|fine)|(?:maybe )?later|(?:i )?(?:get|got) it|don't)", THANKS = "(?:thanks(?: a lot)?|thank you(?: so much| very much)?)";
const whole = (...words) => new RegExp(`^(?:(?:${words.join("|")})(?:[\\s,.!?…]+|$))+$`, "iu");
const ON = whole(CALL, YES, THANKS), OFF = whole(CALL, NO, THANKS), SAYS_YES = new RegExp(`(?:^|[\\s,.!?])${YES}(?=$|[\\s,.!?…])`, "iu"), JUST_OK = /^(?:ok|okay|alright|all right|please)[\s.!]*(?:please|athena)?[\s.!]*$/i;
/** What is said after her question: "on", "off", or null when it is about something else. */
export function goesOn(said) {
  const text = String(said ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ");
  if (!text || text.length > 60) return null;
  if (JUST_OK.test(text) || ON.test(text) && SAYS_YES.test(text)) return "on";
  return OFF.test(text) ? "off" : null;
}

// SPOKEN-SHORT-1: "I want to buy a house", said aloud, got the whole page read out, 32 seconds of it, and the question
// she ends with came last (2027-01-01: 27 seconds on average over 46 answers). Nobody talks like that. So in a spoken
// conversation an answer whose points each begin with their gist in bold is said as its gist: what leads into the list,
// the bold part of each point, and her question. The screen has all of it, and "tell me more" reads it out.
const ITEM = /^(?:\d{1,2}\.|[-*]) +(.*)$/, HEAD = /^\*\*(.+?)\*\*[ ]*(.*)$/;
// A number to call for help: every word around it counts.
const HELPLINE = /\b1-800-|free, day and night|\bhotline\b/i;
/** Letters an answer must have to be worth it (about nineteen seconds), and how much must be saved. */
const WORTH_SHORT = 280, SAVES = .82;
const sentencesIn = text => text.match(/[^.!?]+(?:[.!?](?!\s|["”')*]*(?:\s|$))[^.!?]*)*[.!?]*["”')*]*(?:\s+|$)/g)?.map(each => each.trim()).filter(Boolean) ?? [];
// The first sentence, and a quote to its end: "Not today, uncle Bob. Tell us about your trip."
const firstOf = text => { const all = sentencesIn(text); let one = all[0] ?? "", at = 1; while (at < all.length && (one.match(/"/g)?.length ?? 0) % 2) one += ` ${all[at++]}`; return one; };
function gist(item) {
  const hit = HEAD.exec(item); if (!hit) return null;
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
  const text = String(answer ?? "").trim(); if (text.length < WORTH_SHORT || /^#|^\||^>|```|^\*[^*]/m.test(text) || HELPLINE.test(text)) return "";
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
  if (points < 3) return "";
  const short = out.join("\n\n"); return short.length <= text.length * SAVES ? short : "";
}
const REST = whole(CALL, "(?:go on|continue|keep going|carry on|(?:tell|give) me (?:more|the (?:rest|details))(?: about (?:it|that|them|each(?: (?:one|of them))?))?|more(?: details?)?|(?:the |read (?:me )?the )?(?:details|rest)|read (?:it|that|them|all of it|it all|everything)(?: (?:out|to me|aloud))?|say more(?: about (?:it|that|them|each(?: of them)?))?|explain (?:it|that|them)(?: to me)?|in detail|what(?:'s| is) the rest)", THANKS);
/** After the short form, "yes" answers her question. Only these words ask for the rest of it. */
export const wantsRest = said => { const text = String(said ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " "); return text.length > 0 && text.length <= 60 && REST.test(text) && !/^(?:ok|okay|alright|all right|please|well|so|then|and|oh|um+|uh+|thanks|thank you|athena)[\s.,!]*$/i.test(text); };
