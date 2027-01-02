/**
 * LEARN-REAL-1: what people say about their sets of cards while none of them is
 * asking: "ok quiz me", "which one should I do first", "how long will it take to
 * learn these", and the words that begin it all, "help me study for my biology
 * test". A wish is {say}, {do} for the page, or {words} for the older readers.
 */
import { NEW_A_DAY, midnight, nextDay, todays, whole } from "./flash-store.mjs";
import { TONGUES, readyFor } from "./flash-ready.mjs";
import { kept } from "./kept-pattern.mjs";
import { matchCourse, matchSubject } from "./lesson-courses.mjs";

const is = (pattern, text) => kept(`^(?:${pattern})$`, "i").test(text), many = (count, one) => `${count} ${one}${count === 1 ? "" : "s"}`;
const QUIZ = "(?:(?:quiz|test|drill|ask) (?:me|us)|(?:let's |lets )?(?:go|start|begin|study|practice|practise|learn|do it)|start (?:the quiz|learning|studying|quizzing(?: me)?)|i'm ready|im ready|ready|start)", THEM = "(?:(?:on|with|about) )?(?:it|this|that|these|those|them|all of (?:it|them|these|those)|(?:this|that|the|these|those) (?:set|deck|cards?|ones?|words?)|my (?:words|cards))";
const TEST = "(?:test|exam|quiz|final|finals|midterm|mid-term|class|course|homework|paper)";
/** "My biology test on Friday": the subject, without the day. */
const WHEN = /(?: (?:(?:on|this|next|for) )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|tonight|next week|this week)(?: (?:morning|afternoon|night))?| in (?:\d+|a|two|three|four|five|six) (?:days?|weeks?|hours?))$/i;
const subject = words => words.replace(WHEN, "").replace(/^(?:(?:my|the|a|an|our|his|her|this|big|some) )+/i, "").trim();

/** Over the page of the sets, its last page, or right after an answer about cards. */
export function aroundCards(raw, text, { near = false, on = false, pairs = false, added = false, stands = {}, sets = [], now = new Date() } = {}) {
  if (!near && !on || stands.asking) return null; const here = on ? sets.find(set => set.id === stands.open) ?? (stands.page === "end" ? sets.find(set => stands.sitting?.includes(set.id)) : null) ?? null : null, filled = sets.filter(set => set.cards.some(whole)), ready = filled.map(set => ({ set, count: (({ due, fresh }) => due.length + fresh.length)(todays([set], now)) })).sort((a, b) => b.count - a.count);
  // The last page: all cards were gone over.
  if (stands.page === "end") {
    if (is("(?:some |ten |10 )?more(?: (?:cards|new ones|please))?|(?:give me |show me )?(?:more|another|new ones)|keep going|go on|continue|next|i want more|another one|resume|i'm back|im back|carry on", text)) return { on: "flash", do: "resume" };
    if (is("(?:do|go over|practice|practise|repeat|try|start|begin|go through)? ?(?:them|it|that|this|those|these|all)? ?(?:all )?(?:again|over|over again|once more|one more time|from the (?:top|beginning|start))|restart|another round|one more round", text)) return { on: "flash", do: "over" };
    if (is("how (?:did i do|many did i (?:get|know)|did it go|was i|was that)(?: (?:right|wrong|so far|today))*|(?:what's |what is )?my score|did i do (?:well|good|ok(?:ay)?)", text)) { const all = stands.knew + stands.hard + stands.again; return { on: "flash", say: all ? `You went over ${many(all, "card")} and knew ${stands.knew === all ? "all of them" : stands.knew}.` : "You haven't gone over any card yet." }; }
    if (is("(?:show|tell|which|what).{0,30}(?:miss(?:ed)?|wrong|didn't know|mistakes).{0,8}", text)) return { on: "flash", say: stands.missed.length ? `You missed: ${stands.missed.slice(0, 12).map(one => `${one.front.split("\n")[0]}, ${one.back.split("\n")[0]}`).join("; ")}.` : "You missed none." };
    if (is("(?:(?:just|only|do|go over|practice|repeat|again|try|redo|quiz me on)(?: me)? )+(?:the ones|those|the (?:hard|wrong|missed) ones|my mistakes).{0,24}", text)) return stands.missed.length ? { on: "flash", do: "deal" } : { on: "flash", say: "You missed none." };
  }
  if (is(`(?:ok |okay )?${QUIZ}(?: ${THEM})?(?: then)?`, text)) {
    const ids = here?.cards.some(whole) ? [here.id] : THEM && near && filled[0] && /\b(?:it|this|that|these|those|them|set|deck)$/.test(text) ? [filled[0].id] : filled.map(set => set.id);
    return ids.length ? { on: "flash", do: "study", ids } : { on: "flash", say: "There are no cards to ask from yet. Tell me what you want to learn, for example “flash cards about the planets”, or give me a card: “osmosis = water moving through a membrane”.", pairs: true };
  }
  if (is("(?:show me|what are|list|see|open|which|what|read me)(?: all)?(?: my| the)? (?:sets|decks)(?: do i have| have i got| are there)?", text)) return { on: "flash", open: true, say: sets.length ? `You have ${many(sets.length, "set")}: ${sets.slice(0, 12).map(set => `${set.name} (${set.cards.length})`).join(", ")}.` : "You have no sets yet. Tell me what you want to learn." };
  if (is("(?:which|what)(?: one| set| deck)? (?:should|do|shall|must) i (?:do|start with|study|learn|begin with|practice|review|go over)(?: first| next| today| now)*|where (?:should|do) i (?:start|begin)", text)) {
    const best = ready[0]; if (!best) return { on: "flash", say: "You have no cards yet. Tell me what you want to learn, and we begin there." };
    return best.count ? { on: "flash", say: `${best.set.name}: ${many(best.count, "card")} for today. Shall we begin?`, offer: { on: "flash", do: "study", ids: [best.set.id] } } : { on: "flash", say: "You are done for today. Nothing is due." };
  }
  if (is("how long (?:will|does|would|is) (?:it|this|that)(?: going to)? take(?: me)?(?: to (?:learn|know|finish|get through|memorize) (?:them|these|those|it|this|all of (?:them|it)|the (?:set|deck|cards)))?(?: all)?|when will i (?:know|be done with|finish) (?:them|these|it|this)(?: all)?", text)) {
    const set = here ?? filled[0]; if (!set) return null; const unseen = set.cards.filter(card => whole(card) && !card.plan).length, days = Math.ceil(unseen / NEW_A_DAY);
    return { on: "flash", say: unseen ? `${set.name} has ${many(unseen, "card")} you haven't seen yet. At ${NEW_A_DAY} new ones a day, you have seen them all ${days === 1 ? "today" : `in ${days} days`}. After that they come back now and then, so they stay.` : `You have seen every card of ${set.name}. They come back now and then, so they stay.` };
  }
  if (stands.page !== "learn" && is("(?:turn|flip)(?: the)?(?: card| it| them)(?: over| around)?|(?:shuffle|mix)(?: up)?(?: the cards| them| it)?|(?:the )?next card|(?:show me )?the (?:other side|back)|give me a hint", text)) return { on: "flash", say: filled.length ? "No card is up just now. Say “quiz me” and we begin." : "There are no cards yet. Tell me what you want to learn." };
  if (is("(?:delete|remove|drop|take out) (?:the )?(?:last|latest|newest)(?: one)?", text)) return added ? { words: "delete the last card" } : { on: "flash", say: "Which one? Say what stands on it, for example “delete the card about Neptune”." };
  if (is("(?:make|write|create) (?:me )?(?:some|a few|cards|them|one|a set)(?: (?:for|of|from|with))? (?:my|these|some|the) (?:own )?(?:vocab(?:ulary)?|spelling)?(?: ?words| ?terms| ?list)?", text)) return { on: "flash", pairs: true, say: "Tell me the words with what they mean, one at a time: “osmosis = water moving through a membrane”. I make a card of each. A list with one on each line works too." };
  const about = /^(?:(?:add|make|write|create) )(?:me )?(?:one|a card|another|another one|one more|one more card)(?: more)? (about|on|for) (.{2,50})$/i.exec(text)?.slice(1); if (about && !(about[0] === "for" && (/^(?:make|write|create)/.test(text) || /\b(?:birthday|wedding|anniversary|mom|dad|friend)\b/.test(about[1])))) return { on: "flash", pairs: true, side: about[1], say: `What should stand on the back of “${about[1].replace(/^./, sign => sign.toUpperCase())}”?` };
  // "Osmosis: water moving through a membrane", "photosynthesis is how plants make food", while cards are being told.
  const card = /^(add |also |and )?([\p{L}][^:=?]{1,50}?)(?:\s*[:=]\s*|\s+[-–]\s+| (?:is|are|means) )([^?]{2,200})$/iu.exec(raw.replace(/[.!]+$/, "").trim());
  if (card && (pairs || card[1] && near) && (pairs || !/ (?:is|are) /.test(raw)) && !/\d:\d/.test(raw) && !/^(?:an? )?(?:bill|subscription|title|heading|password|skills?|expense|task|event|appointment|meeting|call|flight|name|date|place|address|phone|email|line|row|item|price)s?$/i.test(card[2].trim()) && !/^(?:it|that|this|he|she|they|we|i|you|there|what|who|when|where|how|why|which|the answer|a card|my)\b/i.test(card[2]) && !/\b(?:list|notes?|calendar|reminders?|set|deck|cards?)\b/i.test(card[2])) return { words: `add a card: ${card[2].trim()} = ${card[3].trim()}` };
  return null;
}

/** The words that bring the cards of a subject: those of a language are asked for by their name. */
export const quizOn = topic => Object.values(TONGUES).some(name => name.toLowerCase() === topic) ? `${topic} flash cards` : `quiz me on ${topic}`;

/** Said anywhere: how the cards are going, and what begins to be learned. */
export function aroundSets(raw, text, { sets = [], now = new Date() } = {}) {
  const filled = sets.filter(set => set.cards.some(whole));
  // "Quiz me on Spanish" wants to be asked. A course would teach it from the beginning.
  const tongue = /^(?:quiz|test|drill) (?:me|us) (?:on|in|with) (?:my |some |the )?([a-z]+)(?: (?:phrases|words|vocab(?:ulary)?|language))?$/.exec(text)?.[1]; if (tongue && quizOn(tongue).startsWith(tongue)) return { words: quizOn(tongue) };
  const practised = /^(?:practi[cs]e|study|do|learn|review|work on|go over|try|start|open)(?: with)? (?:my |some |the )?([a-z ]{3,30}?) (?:flash ?-?)cards$/.exec(text)?.[1], own = practised && readyFor(practised); if (own && !filled.some(set => set.name.toLowerCase().includes(practised))) return { words: own in TONGUES ? `${practised} flash cards` : `quiz me on ${practised}` };
  if (filled.length) {
    if (is("how did i do (?:on|with) (?:my |the )?(?:flash ?-?)cards(?: today| so far)?|did i (?:do|study|learn|practice) (?:my |the )?(?:flash ?-?)cards (?:today|already)", text)) {
      const seen = filled.flatMap(set => set.cards).filter(card => card.plan?.[1] >= midnight(now)), { due, fresh } = todays(filled, now), left = due.length + fresh.length;
      return { on: "flash", say: `${seen.length ? `You went over ${many(seen.length, "card")} today.` : "You haven't gone over any cards today."}${left ? ` ${many(left, "card")} ${left === 1 ? "waits" : "wait"} for you.` : " You are done for today."}` };
    }
    if (is("when is my next (?:review|study session|session|study day)|when (?:do|should) i (?:study|review|practice) (?:next|again)", text)) { const days = nextDay(filled, now), { due, fresh } = todays(filled, now), left = due.length + fresh.length; return { on: "flash", say: left ? `Today: ${many(left, "card")} ${left === 1 ? "waits" : "wait"} for you.` : days === null ? "Nothing is planned yet." : `The next cards come back ${days === 1 ? "tomorrow" : `in ${days} days`}.` }; }
    if (is("what do i keep (?:getting wrong|missing|forgetting)|what am i (?:bad at|getting wrong)", text)) return { words: "which cards do i keep getting wrong" };
  }
  if (is("(?:can you |could you )?(?:help (?:me )?(?:to )?(?:study|learn something|revise)|quiz me|test me|(?:give|ask) me a (?:quiz|test))(?: on something)?|i (?:need|have|want) to study|(?:can|will) you (?:quiz|test) me", text)) return { say: "What shall it be? I have cards ready for state capitals, world capitals, times tables, the presidents, the planets, the elements and phrases in twelve languages. For anything else, name it and I make a lesson.", topic: "quiz me on", on: "" };
  const study = kept(`^(?:help (?:me )?(?:to )?(?:study|prepare|get ready|review|revise|cram|learn)|i (?:need|have|want|am trying|'m trying) to (?:study|prepare|cram|review)|quiz me|test me|study|prepare me)(?: for| on)? (.{2,60}?) ${TEST}$`, "i").exec(text.replace(WHEN, ""))?.[1];
  if (study) { const what = subject(study); return what && !is("next|first|last|big|final|new|driving|driver'?s?(?: license)?|permit|eye|blood|drug|pregnancy|covid", what) ? { words: `teach me ${what}` } : null; }
  const soon = kept(`^i(?:'ve| have|'ve got)?(?: got)? (?:a|an|my|the) (?:(?:big|final|huge|important) )?(.{0,40}?) ?${TEST}(.{0,60})$`, "i").exec(text);
  if (soon && !/ and |\d+ ?%/.test(soon[1] + soon[2]) && !/\d/.test(soon[1])) { const about = / (?:on|about|over|covering) ((?!(?:mon|tues|wednes|thurs|fri|satur|sun)day|the \d)(?:the )?.{3,50})$/i.exec(soon[2].replace(WHEN, ""))?.[1] ?? soon[1], what = about && (/^the /.test(about) ? about : subject(about)); return what && !is("blood|eye|drug|pregnancy|covid|stress|hearing|allergy|driving|road|sleep|urine|lab|medical|physical|skin|cooking|yoga|dance|gym|research|white|toilet|wrapping|news", what) ? matchSubject(what) || matchCourse(what) ? { say: `Good luck with it. Shall we go over ${what} together?`, offer: `teach me ${what}`, on: "" } : { say: `Good luck with it. Shall I make you flash cards about ${what}?`, offer: `make flash cards about ${what}`, on: "" } : null; }
  return null;
}
