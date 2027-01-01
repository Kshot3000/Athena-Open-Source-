/**
 * PLAIN-REPLY-1: on the phone, what she says to somebody who only tells something.
 *
 * Her small brain there takes up the mood of a line well and then asks the wrong thing: "my team lost the final" got
 * "Oh no, that sounds like a tough loss. Did you win the trophy?", "my sister moved to Spain" got "Did she miss
 * you?" (28 talks with the real 2B, 2027-01-01). More examples, a shorter prompt and a hint beside the line didn't
 * change that; only its questions for a yes or a no go wrong. So those go, with the comfort by rote around them, and
 * where nothing is asked any more, a question follows that fits whatever it was. Her own open questions stay.
 */
const flat = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/\s+/g, " ").trim();
const ASKS = /\?|^(?:(?:so|and|but|ok|okay|well|hey|athena|please|now|then|hmm?) )*(?:what|whats|how|hows|why|when|where|who|whos|which|should|shall|can|could|would|will|do|does|did|is|are|was|were|am i|have|has|any|tell|give|show|write|make|find|open|play|read|help|suggest|explain|list|say|sing|set|remind|add|call|search|look|let|lets|name|pick|guess|stop|remember|forget|translate|define|calculate)\b/;
const NEEDS = /\b(?:help me|i need (?:help|advice|ideas?|you)|any (?:ideas?|tips|advice)|what (?:do|should|can) (?:i|we)|tell me|dont know (?:what|how|if|whether)|wondering|i want to know|(?:im|were|kids are) (?:so |really )?(?:bored|hungry|thirsty)|looking for|trying to (?:find|figure|decide|fix)|cant (?:find|decide|figure)|thats (?:not|wrong)|^(?:you|youre|your|wrong)|athena)\b/;
const SMALL = /^(?:(?:ok|okay|yes|yeah|yep|no|nope|nah|thanks|thank you|thx|hi|hello|hey|bye|good ?night|good morning|lol|haha+|cool|great|nice|sure|maybe|never ?mind|idk|k) ?)+(?:athena|so much|then|it is|a lot|you)?$/;

/** Whether this line only tells something, and nothing was asked just before it. */
export const justTells = (text, before = []) => onlyTells(text) && before.slice(-3).every(line => onlyTells(line) || SMALL.test(flat(line)));
export function onlyTells(text) {
  const said = flat(text).replace(/[.!,;]+/g, " ").replace(/\s+/g, " ").trim();
  return said.length > 2 && said.length < 200 && !ASKS.test(said + (/\?/.test(text) ? "?" : "")) && !NEEDS.test(said) && !SMALL.test(said);
}

const LEAD = "(?:(?:so|and|but|oh|well|hey|okay|ok|now|ah|hm+|then|wow|ouch|no),? )*";
// A question that a yes or a no answers; "isn't it?" at the end of a sentence is none.
const CLOSED = new RegExp(`^${LEAD}(?:did|do|does|are|is|was|were|have|has|had|can|could|would|will|should|any|ready|dont|didnt|arent|isnt)\\b`);
const ROTE = new RegExp(`^${LEAD}(?:i hope|hopefully|dont worry|no worries|(?:just )?keep (?:going|it up|up|trying|looking|practicing)|make sure|(?:just )?remember\\b|im (?:always )?here|i am (?:always )?here|tell me (?:more|how|what|about)|let me know|feel free|i am thinking of you|im thinking of you|i cant tell you|i can tell you|take it (?:easy|one day|slow)|take (?:care|your time)|if you (?:want|need|ever|have|like)|you can (?:always )?(?:talk|tell)|ill be here|id love to|thank you for (?:sharing|telling)|thanks for (?:sharing|telling)|its (?:okay|ok|normal|completely normal|perfectly normal) (?:to|not)|i hear you)\\b`);
// "Maybe we should try a few more days at home": she isn't part of it.
// Said in her instructions as an example, and repeated to "my sister moved to Spain".
const SET_OFF = /\bset (?:that|this|it|him|her|them) off\b/, UPSET = /\b(?:mad|angry|upset|fight|fought|argu\w*|yell\w*|scream\w*|cry\w*|cried|furious|talking to me|speaking to me|ignor\w*|panic|attack|migraine|headache|tantrum|hate|stress\w*|jealous)\b/;
const WITH_HER = /\b(?:we (?:can|could|should|had|have|need|all|might|will|ll)|well get|i (?:can|could|will) (?:also |always )?(?:help|find|look|get|call)|our (?:time|talks?|friendship)|i (?:miss|remember|love) (?:you|when|our))\b/;
const HOME = /\b(?:home|house|apartment|move[ds]?|back|trip|vacation|landed|returned)\b/;
const BAD = /\b(?:ouch|oh no|oh dear|sorry|hard|tough|rough|hurts?|hurtful|sad|lonely|exhaust\w*|awful|terrible|frustrat\w*|painful|heavy|stress\w*|disappoint\w*|lost|died|sick|fight|fought|yelled|angry|mad|tired|worst|scared|afraid|nervous|worried|miss(?:es|ed)? (?:him|her|them|my|it|you)|cried|crying|alone|broke|broken|fired|failed|hate|cant|barks?|all night|stuck|cancell?ed)\b/;
const GOOD = /\b(?:congratulations|wonderful|great|amazing|lovely|fantastic|exciting|excited|proud|happy|finally|won|passed|got (?:the|a|an)|good news|nice|love|fun|beautiful|treasure|awesome|finished|quit (?:smoking|drinking|vaping)|stopped (?:smoking|drinking|vaping)|sober|cleaned|engaged|married|born|praised)\b/;
const AFTER = {
  bad: ["How are you doing with it?", "What's the hardest part of it?", "How are you right now?"],
  good: ["How does it feel?", "What was the best part?", "Who did you tell first?"],
  plain: ["How is that for you?", "What's on your mind about it?"],
};
const ALONE = { bad: "Oh, that's hard.", good: "Well, look at that!", plain: "I see." };
const sentences = text => text.match(/[^.!?]+(?:[.!?]+["”')]*\s*|$)/g) ?? [];

/**
 * Her answer to a line that only tells something, without what went wrong in it. `hers`: her last answers.
 * `done` false: while she writes, only whole sentences show.
 */
export function plainReply(text, said, hers = [], { done = true } = {}) {
  const whole = String(text ?? ""); if (!whole.trim() || whole.length > 700 || /\n\s*(?:[-*•\d#|]|```)|["“”]/.test(whole)) return whole;
  const parts = sentences(whole.replace(/\s*\n+\s*/g, " "));
  if (!done && parts.length && !/[.!?]["”')]*\s*$/.test(parts.at(-1))) parts.pop();
  const line = flat(said); let asked = false; const kept = [];
  for (const part of parts) {
    const now = flat(part).replace(/^[^\p{L}]+/u, "");
    if (/\?["”')]*\s*$/.test(part)) { if (asked || CLOSED.test(now) || SET_OFF.test(now) && !UPSET.test(line)) continue; asked = true; kept.push(part); continue; }
    if (ROTE.test(now) || WITH_HER.test(now) && !/\bwe\b/.test(line) || /^welcome (?:home|back)\b/.test(now) && !HOME.test(line)) continue;
    // Two sentences are a friend's answer; the third is where it begins to make things up.
    if (kept.length < 2) kept.push(part);
  }
  const out = kept.join("").trim();
  if (!done || asked && out) return out;
  // The mood of their own line first; what she made of it only where theirs says nothing.
  const heard = flat(out).replace(/\b(?:hard work|worked hard|working hard)\b/g, ""), mood = BAD.test(line) ? "bad" : GOOD.test(line) ? "good" : BAD.test(heard) ? "bad" : "plain";
  const before = hers.map(flat), next = AFTER[mood].find(q => !before.some(answer => answer.includes(flat(q))));
  if (!out) return `${ALONE[mood]} ${next ?? ""}`.trim();
  // Two questions in a row are enough, and where nothing says how it was for them, she only listens.
  const lately = before.length > 1 && before.slice(-2).every(answer => /\?$/.test(answer));
  return next && mood !== "plain" && !lately && out.split(/\s+/).length < 26 ? `${out} ${next}` : out;
}

// NOTE-UNSAID-1: the note beside a question says how to answer. Her 4B once began with it: "Two or three plain sentences as
// a good friend would: Start small ..." (a real PC, 2027-01-01). Only such a line at the very start goes.
const NOTE = /^\s*(?:answer (?:this|only this)(?: line)?(?: alone)?,? )?(?:in )?(?:two|three|four) (?:or|to) (?:three|four|five) (?:\w+,? ){0,3}sentences,? (?:as|like|the way) (?:a|an) (?:\w+ ){1,4}would\s*[:.]\s*/i;
export const withoutNote = text => String(text ?? "").replace(NOTE, "");
