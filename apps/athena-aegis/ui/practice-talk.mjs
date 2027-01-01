/**
 * PRACTICE-TALK-1: a job interview to practice, in the chat.
 *
 * "Ask me a question like they would", in the talk before a real interview: her model (4B, 2027-01-01) gave the
 * owner's own answer back to them, and so it did for "another one". Now she asks one of the questions that nearly
 * every interview has; her model says what was good in the answer and what would make it stronger; and the next
 * question follows. "I don't know what to say" gets an answer to build on, "that's enough" ends it.
 */
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
// [question, what makes an answer to it strong, a way to build one]
const ANY = [
  ["Tell me a little about yourself.", "end with why this job, now", "Three short pieces: who you are today, one thing you've done that fits this job, and why you want it. \"I'm [name]. For the last years I've [what you did], so I'm used to [what it taught you]. Now I'm looking for [this kind of work], and that's why I'm here.\" Under a minute."],
  ["Why do you want to work here?", "name one real thing about this place", "One thing about the place, one thing about you. \"I like that you [something from their website or a visit]. And I'm good at [what the job needs], so I think I'd fit in quickly.\" Look at their website for five minutes before you go."],
  ["What are you good at?", "one strength with one example, not a list", "Take one strength the job needs, and prove it. \"I stay organized. At [place] I kept [what] in order for [whom], and nothing got lost.\" One with a story beats four without."],
  ["Tell me about a time something went wrong. What did you do?", "what happened, what you did, how it ended", "Pick a small, true story and tell it in three steps: what happened, what you did, how it ended. \"We were short one person on a busy day. I asked who needed help first, we split the work, and everyone was served.\" It doesn't have to be from a job."],
  ["What is something you'd like to get better at?", "a real but small thing, and what you already do about it", "A true, small thing, and what you do about it. \"I used to say yes to everything and then run late. Now I write the day down in the morning and say when I can't.\" Not \"I work too hard\": they've heard it."],
  ["Do you have any questions for us?", "always have one or two", "Never say no. Two good ones: \"What does a good first month look like here?\" and \"What do you like about working here?\" Write them on a card and take it along; that looks prepared, not nervous."],
];
const PEOPLE = ["Somebody is angry about a mistake that wasn't yours. What do you do?", "stay calm, listen, say what you will do next", "\"I let them finish, and I say I'm sorry it happened. Then I tell them what I'll do about it and how long it takes. And I do it.\" If you have a story like that, tell the story instead."];
const WITH_PEOPLE = /\b(?:front desk|reception\w*|customers?|store|shop|retail|cashier|sales|restaurant|server|waiter|waitress|host|hostess|hotel|call center|barista|cafe|bank|teller|dentist|dental|doctors? office|clinic|support|pharmacy|salon|school|daycare|nurs\w*|caregiver)\b/;
const questionsFor = lines => lines.some(line => WITH_PEOPLE.test(line)) ? [...ANY.slice(0, 3), PEOPLE, ...ANY.slice(3)] : ANY;
const asked = content => { const text = String(content ?? ""); return [...ANY, PEOPLE].find(([question]) => text.trimEnd().endsWith(`**“${question}”**`)) ?? null; };

const LEAD = "^(?:(?:so|and|ok|okay|yes|yeah|sure|please|now|then|well|hey|athena|oh|great|good|thanks|cool|can you|could you|will you|would you|can we|could we|lets|i want to|i need to|id like to|help me) ?,? )*";
const whole = (...ways) => new RegExp(`${LEAD}(?:${ways.join("|")})(?: (?:please|now|with me|together|first))*$`);
const START = whole("ask me (?:a|an|one|some|another|the|a few|interview) ?(?:typical |common |practice |interview |tough |hard |easy )*questions?(?: (?:like )?(?:they|an interviewer|the interviewer|the boss|the manager) (?:would|might|could)(?: ask)?| (?:they|he|she) (?:might|would|could) ask(?: me)?| from the interview| for the interview| like in an interview)?",
  "(?:interview me|ask me like (?:they|an interviewer) would|quiz me|test me|practice|rehearse|do a (?:practice|mock|fake|test) (?:interview|run)|pretend (?:to be|youre|you are) (?:the|an|my) (?:interviewer|boss|manager|hiring manager))(?: (?:for )?(?:it|the interview|my interview|an interview|interviewing|a job interview|some questions|the questions))?", "(?:be|play) the interviewer");
const INTERVIEW = /\binterview(?:s|er|ing|ed)?\b/, NEXT = whole("(?:ask me )?(?:another|another one|one more|next|the next one|next one|next question|another question|a different one|skip(?: (?:it|that|this|that one|this one))?|pass|keep going|go on|continue|more)");
const STUCK = whole("i (?:dont|do not) know(?: what to (?:say|answer)| how to answer(?: (?:that|this|it))?)?", "no idea", "idk", "what (?:should|do|would|could|can) i (?:say|answer)(?: to (?:that|this|it))?", "how (?:should|do|would|can) i answer(?: (?:that|this|it|that one))?", "what(?:s| is| would be) a good answer(?: to (?:that|this|it))?", "give me an example", "help(?: me)?(?: with (?:that|this|it|that one))?", "what would you say", "not sure(?: what to say)?");
const DONE = new RegExp(`${LEAD}(?:(?:${["(?:thats |its )?(?:enough|all|it|good)(?: for (?:now|today))?", "stop", "no more", "im (?:done|good|ready)", "thanks?(?: you)?(?: (?:so much|a lot|that helps|that helped|i feel better))?", "lets stop(?: here)?", "no thanks?"].join("|")})(?:,? |$))+$`);
const WAS_GOOD = whole("(?:was|is) (?:that|it|this) (?:ok|okay|good|alright|all right|right|fine|bad|better)(?: enough)?", "how was (?:that|it)", "did i do (?:ok|okay|good|well|fine)", "how did i do");
const NOT_TAKEN = whole("what if (?:i dont|they dont|i do not) (?:get it|get the job|like me|want me|take me|hire me|pick me)");
const OTHER = /\?\s*$|^(?:what|whats|how|why|when|where|who|can|could|should|is|are|was|were|do|does|did|will|would|remind|set|open|play|show|write|make|tell me|give me|was that|make it)\b/i;

const pose = ([question]) => `**“${question}”**`;
/** The question on the table: in her last words, or a little before, when something was asked in between. */
const open = messages => messages.filter(m => m?.role === "assistant" && typeof m.content === "string").slice(-3).map(m => asked(m.content)).findLast(Boolean) ?? null;
const lastOf = messages => messages.findLast(m => m?.role === "assistant" && typeof m.content === "string")?.content ?? "";
const said = messages => messages.filter(m => m?.role === "user" && typeof m.content === "string").map(m => plain(m.content.split("\n\n(")[0]));
/** The next question she hasn't asked in this talk, or null. */
function following(messages) {
  const texts = messages.filter(m => m?.role === "assistant").map(m => String(m.content ?? ""));
  return questionsFor(said(messages)).find(([question]) => !texts.some(text => text.includes(`“${question}”`))) ?? null;
}

/** What she says by herself in such a practice, or null. `messages`: the talk before this line, oldest first. */
export function practiceTurn(text, messages = []) {
  const line = plain(text); if (!line || line.length > 90) return null;
  const now = open(messages), lines = said(messages).slice(-20);
  if (NOT_TAKEN.test(line) && lines.some(one => INTERVIEW.test(one))) return NO_JOB;
  if (!now) {
    if (!START.test(line) || !INTERVIEW.test(line) && !lines.some(one => INTERVIEW.test(one))) return null;
    const first = following(messages); if (!first) return null;
    return `Good, let's do it. I'm the one across the table. Answer the way you'd say it out loud, and I'll tell you what works.\n\n${pose(first)}`;
  }
  // A question of something else came in between: "next" is still about the practice, "what should I say" and "thanks" are not.
  const still = now === asked(lastOf(messages));
  if (still && STUCK.test(line)) return `${now[2]}\n\nTry it in your own words, and say "next" for the next question.\n\n${pose(now)}`;
  if (still && WAS_GOOD.test(line)) return messages.filter(m => m?.role === "assistant" && asked(m.content)).length < 2 ? null : `Yes. It was in your own words, and that counts more than a perfect sentence. Say it once more out loud at home with the one change I named, and it sits.\n\n${pose(now)}`;
  if (NEXT.test(line)) { const next = following(messages); return next ? pose(next) : ENDED; }
  return still && DONE.test(line) ? "Good. You have words for the questions that come nearly every time, and that's most of what nerves are about. Say one of your answers out loud once more on the way there. You'll do fine." : null;
}
const NO_JOB = "Then you're where you are today, plus one real interview behind you, and the next one is easier for it. Mostly it isn't about you: somebody knew somebody, or had done exactly this job before.\n\nTwo things take the weight off. Send one more application before you hear back, so this isn't the only door. And if it's a no, write back one line: \"Thank you. Is there one thing I could do better next time?\" Some of them answer, and that's worth a lot.";
const ENDED = "That was the last one I have, and it's about what you'll hear there. Say your best two answers out loud once more, maybe in front of a mirror. You're more ready than most who walk in.";

/** Whether this line answers the question she just asked. */
export const answersPractice = (text, messages = []) => !!asked(lastOf(messages)) && String(text ?? "").trim().split(/\s+/).length > 2 && !OTHER.test(String(text).trim()) && !practiceTurn(text, messages);
/** What her model is told beside such an answer. */
export function withPractice(messages, question) {
  const last = messages.at(-1), before = messages.slice(0, -1); if (last?.role !== "user" || typeof last.content !== "string" || !answersPractice(question, before)) return messages;
  const [ask, strong] = asked(lastOf(before));
  return [...before, { ...last, content: `${last.content}\n\n(They practice for a job interview. You played the interviewer and asked: “${ask}” This is their answer. Talk to them as a friend who helps, in two or three short sentences: what is good in it, and the one thing that would make it stronger (${strong}). Stay with what they said, make nothing up about them, and ask no question.)` }];
}
/** Her model's words about the answer, with the next question after them. `done` false: while she still writes. */
export function thenNext(reply, text, messages = [], { done = true } = {}) {
  if (!answersPractice(text, messages)) return reply;
  const kept = String(reply ?? "").split(/(?<=[.!?]["”']?)\s+(?=[A-Z“"])/).filter(part => !/\?["”']?$/.test(part.trim())).join(" ").trim() || (done ? "That's a fair start. Say it once more with one real example in it." : "");
  if (!done) return kept;
  const next = following(messages);
  return `${kept}\n\n${next ? `Next one:\n\n${pose(next)}` : ENDED}`;
}
