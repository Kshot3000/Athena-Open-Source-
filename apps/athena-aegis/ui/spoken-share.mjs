// SPOKEN-SHARE-1: a long answer in a spoken conversation comes in two parts.
//
// "I can't sleep", said aloud, got five steps and three more sentences read out,
// over a minute, and the owner could only cut in or wait. A person who is asked
// gives the first part and looks up: "Shall I go on?" So does she now, once in an
// answer and only while she is being talked with. The whole answer stands on the
// screen from the start. "Yes" reads the rest, "no" ends it, and anything else is
// simply the next thing said.

import { splitSentences } from "./speech-stream.mjs";

/** What she asks after the first part. */
export const GO_ON = "Shall I go on?";
/** Letters before she may ask (about twenty-five seconds), and letters that must be left to make it worth asking. */
const FIRST_PART = 360, LOOK_ON = 200, WORTH_IT = 330;

// Asked for as a whole: a story cut in two is a story spoiled.
const AS_A_WHOLE = /\b(?:read|stor(?:y|ies)|tale|poem|poetry|song|lyrics|lullaby|recipe|cook|bake|everything|in (?:full|detail)|details?|whole|entire|complete|long(?:er)?|essay|speech|toast|eulogy|letter|email|script|monologue|joke|bedtime|meditat\w*|breath\w*|relax\w*|exercise|workout|stretch\w*|walk me through|step by step|brief(?:ing)?|news|headlines|teach|lesson|quiz|translate|write|draft|overflow\w*|flood\w*|leak\w*|fire|smoke|smell|bleed\w*|hurt|locked)\b/i;
// Something that must not wait for a "yes".
export const PRESSING = /\b(?:911|112|999|988|emergency|ambulance|poison|hospital|call (?:a|the|your) (?:doctor|vet|nurse|pharmacist)|right away|immediately|urgent|dangerous|don't (?:touch|move|drive|take)|stop taking|overdose|allerg\w*|dose|milligrams?|mg)\b/i;

/** A number to call for help: every word around it counts. */
export const HELPLINE = /\b1-\d{3}-|free, day and night|\bhotline\b/i;
const AT_ONCE = /\b(?:911|112|999|988|emergency|ambulance|poison|hospital|right away|immediately|urgent|right now|at once)\b/i;

/** DOSE-NEXT-1: a table by weight. Nobody finds a row by ear: aloud she asks for the weight (spoken-short.mjs). */
export const BY_WEIGHT = /^\| Weight in pounds \|/m;
/** ALLERGY-ALOUD-1: a menu for somebody with an allergy took 100 seconds aloud. The dishes are said, and where the danger stands (spoken-short.mjs). */
export const ALLERGY_MENU = /^\*\*[^*\n]+ with no [^*\n]+ in them\*\*, made at home/;
/** ALOUD-NO-1: where no checked answer about an allergy fits she says so, and names what she can be asked instead (allergy-meals.mjs). 100 seconds aloud. */
export const ALLERGY_NO = /^\*\*I won't make this one up\.\*\*/;
/** And "is rice fine with an egg allergy": how to tell, for a food that has no rule. */
export const ALLERGY_TELL = /^\*\*I can't promise that for any food\. This is how to tell\.\*\*/;
/** Whether this answer to `asked` may be halved at all. */
export const mayShare = (asked, answer) => BY_WEIGHT.test(String(answer ?? "")) || ALLERGY_MENU.test(String(answer ?? "")) || ALLERGY_NO.test(String(answer ?? "")) || ALLERGY_TELL.test(String(answer ?? "")) || !AS_A_WHOLE.test(String(asked ?? "")) && !PRESSING.test(String(asked ?? "")) && !PRESSING.test(String(answer ?? ""));

/**
 * HEAVY-ALOUD-1: "I have a gambling problem" got 72 seconds without a breath. A talk about something heavy is no first aid:
 * it ends with a question of hers, and nothing in its beginning sends for help at once. Such an answer may be said by the
 * gist of its points. Every number to call and every warning in it is said (spoken-short.mjs), and it is never cut in two.
 * What to do with a body or a hot stove stays whole: there the second sentence is the one that helps ("Then one small sip").
 */
export const mayGist = (asked, answer) => { const text = String(answer ?? "").trim(); return /\?["”')*]*$/.test(text) && !AS_A_WHOLE.test(String(asked ?? "")) && !AT_ONCE.test(text.slice(0, 260)) && (HELPLINE.test(text) || /\b988\b/.test(text) || !/\b(?:911|doctor|pharmacist|emergency|poison|vet)\b/i.test(text)); };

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

export const CALL = "(?:um+|uh+|oh|well|athena|please|and|then|so|ok|okay|alright|all right)";
const YES = "(?:yes|yeah|yep|yup|ya|sure(?: thing)?|of course|definitely|absolutely|certainly|go on|go ahead|go for it|continue|keep going|carry on|read on|more|(?:tell|give) me (?:more|the rest)|the rest|(?:yes )?(?:you )?(?:do|should|may|can)|please do|what else|i'm listening|let's hear it|why not|mm-?hmm+|uh-?huh|mhm)";
const NO = "(?:no|nope|nah|not (?:now|right now|really)|no need|that's (?:enough|all|fine|it|good|plenty)|that is (?:enough|all|fine)|i'm (?:good|fine|okay|ok|all set)|that'll do|that will do|enough|never ?mind|it's (?:okay|ok|fine)|(?:maybe )?later|(?:i )?(?:get|got) it|don't)";
export const THANKS = "(?:thanks(?: a lot)?|thank you(?: so much| very much)?)";
export const whole = (...words) => new RegExp(`^(?:(?:${words.join("|")})(?:[\\s,.!?…]+|$))+$`, "iu");
const ON = whole(CALL, YES, THANKS), OFF = whole(CALL, NO, THANKS), SAYS_YES = new RegExp(`(?:^|[\\s,.!?])${YES}(?=$|[\\s,.!?…])`, "iu"), JUST_OK = /^(?:ok|okay|alright|all right|please)[\s.!]*(?:please|athena)?[\s.!]*$/i;
/** What is said after her question: "on", "off", or null when it is about something else. */
export function goesOn(said) {
  const text = String(said ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ");
  if (!text || text.length > 60) return null;
  if (JUST_OK.test(text) || ON.test(text) && SAYS_YES.test(text)) return "on";
  return OFF.test(text) ? "off" : null;
}
