/**
 * NOTE-FIND-1: which words ask her to look for a kept note, or to change one
 * ("search my notes for wifi", "change my note about the gate code to 5544").
 * Her model has no tool for notes and is sent eight of them at most, so a
 * wording missed here ends in a guess. Pure reading: what is done with it
 * stands in note-find.mjs. English, like the other asks for a note.
 */
const LEAD = "^(?:(?:hey|ok|okay|so|and|please|athena)[,:]? )*(?:(?:can|could|would|will) you (?:please )?)?(?:please )?";
const NOTE = "(?:saved |kept |old )?(?:note|memo)", NOTES = `${NOTE}s?`;
const MINE = "(?:(?:all(?: of)? )?(?:my|your|our))", ANY = `(?:${MINE}|a|an|any|some|all)`;
const SAYS = "(?:mention(?:s|ing)?|says?|saying|(?:is|are|talks?) about|contain(?:s|ing)?|(?:has|have) (?:something |anything )?(?:about|on))";
const ABOUT = `(?:about|regarding|concerning|with|for|on|(?:that|which) ${SAYS}|mentioning|saying|containing)`;
// "Show me the notes for Für Elise" is music, so "the" needs a word that can only be about writing.
const THE = `the (?:${NOTES} (?:about|regarding|concerning|(?:that|which) ${SAYS}|mentioning|saying|containing)|${NOTE} with)`;
const WHICH = `(?:${ANY} ${NOTES} ${ABOUT}|${THE})`, X = "(.{1,120}?)";
const KEPT = "(?:write down|wrote down|jot(?:ted)? down|noted?(?: down)?|make a note of|made a note of|save a note|keep a note)";
// NOTE-SAY-1: "what did I write about the plumber". "On" could be the paper it was written on.
const WROTE = "(?:write|wrote|written|save|saved|put down)";
const TOLD = "(?:(?:ask|tell|want|asked|told|wanted) you to (?:remember|keep|note|save|write down))";
const rule = source => new RegExp(`${LEAD}${source}$`, "i");

const FIND = [
  rule(`(?:search|look|check|go|dig)(?: in| into| through| inside)? ${MINE} notes (?:for|about|on) ${X}`),
  rule(`(?:search|look|check|find)(?: up)?(?: for)? ${X} (?:in|from) ${MINE} notes`),
  rule(`(?:is|do i have|have i got|did i (?:write|save|keep|put))(?: there)? (?:anything|something) (?:about|on|for) ${X} in ${MINE} notes`),
  rule(`(?:is there )?anything in ${MINE} notes (?:about|on|for) ${X}`),
  rule(`(?:find|show|read|open|get|give|pull up|bring up|look up|look for|search for|see|tell)(?: me)?(?: out)? ${WHICH} ${X}(?: to me| out| aloud| out loud| back)?`),
  rule(`(?:do i have|have i got|is there|are there|did i (?:save|keep|make|leave|take|write)(?: you)?|have you got|do you have) ${WHICH} ${X}`),
  rule(`(?:which|what|how many)(?: of ${MINE})? ${NOTES} (?:do i have|have i (?:got|kept|saved)|did i (?:make|take|write|save|keep)|are there|do you have)? ?(?:about|on|for|with) ${X}`),
  rule(`(?:which|what)(?: of ${MINE})? ${NOTES} ${SAYS} ${X}`),
  rule(`what (?:do|does|did) (?:my|the|your|that) ${NOTES} (?:about|on|for) ${X} say`),
  rule(`what (?:do|does|did) ${MINE} notes say (?:about|on|for) ${X}`),
  rule(`what (?:did|have) i ${KEPT} (?:about|on|for|regarding) ${X}`),
  rule(`what (?:did|have|do) i (?:have )?(?:${WROTE}|written down|noted(?: down)?|saved) (?:about|regarding) ${X}`),
  rule(`(?:what's|what is|what was|what do i have|what have i got)(?: written| saved)? in ${MINE} notes (?:about|on|for) ${X}`),
  rule(`(?:do (?:i|we) have |have (?:i|we) got )?(?:any|some) ${NOTES} (?:about|regarding|concerning|on) ${X}`),
  rule(`what (?:did|have) i ${TOLD} (?:about|on|for|regarding) ${X}`),
  rule(`${MINE} ${NOTES} (?:about|regarding|concerning) ${X}`),
];

const WEEKDAY = "(?:sun|mon|tues|wednes|thurs|fri|satur)day";
const DAY = `(today|this morning|yesterday|last night|this week|last week|this month|last month|(?:on |last )?${WEEKDAY})`;
const BY_DAY = [
  rule(`(?:find|show|read|open|get|give|list|tell|see|go through)(?: me)? ${MINE} notes (?:from |of |i (?:made|took|wrote|saved) )?${DAY}`),
  rule(`(?:what|which|how many) notes (?:did i (?:make|take|write|save|keep|give you)|have i (?:made|taken|saved)|do i have)(?: from)? ${DAY}`),
  rule(`what did i (?:${KEPT}|${TOLD}|${WROTE}) ${DAY}`),
  rule(`(?:(?:show|read|give|tell|get|find)(?: me)? )?(?:the |all (?:the )?)?notes (?:from|of) ${DAY}`),
  rule(`(?:do i have any|are there any|did i (?:make|take|save) any) notes (?:from )?${DAY}`),
];
const NEWEST = "(?:last|latest|newest|most recent)";
const LAST = [
  rule(`(?:what(?:'s| is| was| were| are)|show(?: me)?|read(?: me)?|tell me|give me|repeat) ${MINE} ${NEWEST} (?:(two|three|four|five|six|seven|eight|nine|ten|\\d{1,2}) )?${NOTES}(?: say| about)?`),
  rule("what(?:'s| is| was) the (?:last|latest|newest) (?:thing i (?:asked|told) you to remember|note(?: i (?:made|took|saved|gave you))?)"),
];
const ALL = rule(`(?:(?:what|which) notes (?:do i have|have i (?:got|made|taken|saved)|are there|do you have)|(?:show|see|list)(?: me)? (?:all )?(?:of )?(?:my|your) (?:saved )?notes|do i have (?:any )?(?:saved )?notes|(?:what's|what is|what do i have|what have i got) in (?:my|your) (?:saved )?notes|what do my notes say|what (?:did|have) i (?:write|wrote|written|noted?|jot(?:ted)?) down(?: so far)?|where are my (?:saved )?notes|search (?:in |through )?my notes|(?:all )?my notes)`);

const ALL_OUT = rule("(?:summari[sz]e|sum up|go through|read(?: me| out)?(?= .*(?:out loud|aloud)$)|e-?mail|mail|share|copy|export|send)(?: me| over)? (?:all )?(?:of )?my (?:saved )?notes(?: (?:to (?:me|myself|my \\p{L}+|\\p{L}+)|out|out loud|aloud|by e-?mail))*");

const CHANGE = rule(`(?:change|update|edit|correct|fix|rewrite|reword|make) (?:my|the|your|that|our) ${NOTE} (?:about|on|for|with|(?:that|which) says|saying) (.{1,400}?)`);
const INSIDE = rule(`(?:change|replace|correct) (.{1,120}?) (?:to|with|by) (.{1,200}?) in (?:my|the|your|that|our) ${NOTE} (?:about|on|for|with) ${X}`);
const INSIDE_FIRST = rule(`in (?:my|the|your|that|our) ${NOTE} (?:about|on|for|with) ${X},? (?:change|replace|correct) (.{1,120}?) (?:to|with|by) (.{1,200}?)`);
const ADD = rule(`add (.{1,200}?) to (?:my|the|your|that|our) ${NOTE} (?:about|on|for|with) ${X}`);
const ADD_FIRST = rule(`add to (?:my|the|your|that|our) ${NOTE} (?:about|on|for|with) ${X}(?:\\s*[:,]| that) (.{1,300}?)`);
const CHANGE_IT = rule("(?:change|update|edit|correct|fix) (?:(?:that|this|the) (?:note|memo)|it|that)(?: to say| to read| to|:) (.{1,300}?)");

// Meeting notes, files and what stands on the web have readers of their own.
const ELSEWHERE = /\b(?:meetings?|lectures?|online|on the (?:web|internet)|in the (?:calendar|file|pdf|document)|whiteboard|(?:my|the) (?:phone|computer|pc|laptop|desktop|screen|piano|guitar|fridge door))$|^(?:this|that|the|my|our|yesterday's|today's|last)? ?(?:\w+ )?(?:meetings?|lecture|call|page|pdf|document|file|article|video|book|chapter)$|^(?:chapter|page|unit|section|slide) \w+$|\.(?:txt|md|docx?|pdf|one)\b/i;
const NUMBER = Object.freeze({ __proto__: null, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 });
const tidy = said => said.replace(/(?:,? (?:please|again|thanks|thank you))?[\s?.!]*$/i, "");
const bare = text => text.trim().replace(/^["“]|["”]$/g, "").trim();

/**
 * What is asked of her notes, or null:
 * {action: "find", query} | {action: "find", day} | {action: "find", last: n} |
 * {action: "recall"} | {action: "change", rest} with the note and the new words
 * still in one piece, because only the notes tell where one ends |
 * {action: "change", query, was, now} | {action: "add", query, more}
 */
export function parseNoteAsk(text) {
  const said = String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
  if (!said || said.length > 460) return null;
  const ask = tidy(said);
  let m;
  if (/^(?:.* )?(?:change|replace|correct|add|update|edit|fix|rewrite|reword|make)\b/i.test(ask)) {
    if ((m = INSIDE_FIRST.exec(ask))) return { action: "change", query: bare(m[1]), was: bare(m[2]), now: bare(m[3]) };
    if ((m = ADD_FIRST.exec(ask))) return { action: "add", query: bare(m[1]), more: bare(m[2]) };
    if ((m = CHANGE.exec(ask))) return { action: "change", rest: m[1].trim() };
    if ((m = INSIDE.exec(ask))) return { action: "change", query: bare(m[3]), was: bare(m[1]), now: bare(m[2]) };
    if ((m = ADD.exec(ask))) return { action: "add", query: bare(m[2]), more: bare(m[1]) };
  }
  if (!/\bnotes?\b|\bmemos?\b|\bnoted?\b|\bremember\b|\bjot|\bwr(?:i|o)te down\b|\bi (?:have )?(?:write|written|saved?|put down)\b|\byou to (?:keep|save)\b/i.test(ask)) return null;
  if (ALL.test(ask)) return { action: "recall" };
  // With a paper in the chat, "summarize my notes" is about the paper: `paper` says so.
  if (ALL_OUT.test(ask)) return { action: "recall", paper: true };
  for (const shape of LAST) if ((m = shape.exec(ask))) return { action: "find", last: Math.max(1, NUMBER[m[1]?.toLowerCase()] ?? (Number(m[1]) || 1)) };
  for (const shape of BY_DAY) if ((m = shape.exec(ask))) return { action: "find", day: m.at(-1).toLowerCase().replace(/^(?:on|last) (?=\w+day$)/, "") };
  for (const shape of FIND) if ((m = shape.exec(ask))) return ELSEWHERE.test(m[1]) ? null : { action: "find", query: bare(m[1]) };
  return null;
}

/** "Change it to 5544", which is about a note only right after her answer showed one. */
const PUT_RIGHT = /^(?:(?:no|oops|wait|sorry|actually|i mean|well)[, ]+)+(?:it's|it is|that's|it should be|make (?:it|that)|i mean(?:t)?) (?:actually |really |now )?(?!(?:ok|okay|fine|good|great|right|wrong|not|all|a |an |the |too|so|very|just|time|raining)\b)(\S.{0,80}?)(?: now)?[.!]*$/i;
export function noteFollow(text) {
  const said = String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim(), m = CHANGE_IT.exec(tidy(said)) ?? PUT_RIGHT.exec(said);
  return m ? { action: "change", just: true, now: bare(m[1]) } : null;
}
