/**
 * EX-TALK-1 and SAY-SORRY-1: two things people say at night. Her 4B, 2027-01-01: "I wonder what my ex is doing": "I don't have that
 * information". "I don't know how to tell her I'm sorry": three times nearly the same sentence, and a cup of tea.
 *
 * An apology: what helps and what ruins it is from Roy Lewicki's study at Ohio State (2016): saying that it was your fault counts most, then
 * an offer to put it right; asking for forgiveness counts least.
 */
import { fromRows, nextOf, says } from "./heavy-words.mjs";

const EX = "(?:my ex|my ex ?(?:husband|wife|boyfriend|girlfriend)|my old (?:boyfriend|girlfriend))", WHOM = "(?:him|her|them|my (?:\\w+ )?\\w+|a friend|someone|somebody)";
const pron = said => /\b(?:her|wife|girlfriend|mom|mother|mum|sister|daughter|grandma|aunt|ex ?wife|ex ?girlfriend)\b/.test(said) ? ["her", "she"] : /\b(?:him|husband|boyfriend|dad|father|brother|son|grandpa|uncle|ex ?husband|ex ?boyfriend)\b/.test(said) ? ["him", "he"] : ["them", "they"];
const ROWS = [
  { // whether to write
    hears: says(`(?:should i|is it (?:ok|okay|a bad idea|a good idea|stupid) (?:to|if i)|i (?:really |so )?(?:want|wanna|am tempted)(?: to)?|im (?:so )?tempted to|im (?:about|going) to|im gonna) (?:just )?(?:text|call|message|write(?: to)?|contact|reach out to|see|meet(?: up with)?|get back (?:together )?with|unblock) ${EX}`),
    say: () => "Before you do, one question: **what do you hope comes back?** If it's \"I miss you too\", then not today. No answer would hurt you more than the silence does now.\n\nWrite it, all of it, but to me or in your notes, and don't send it. Read it again tomorrow at noon. What is still true in daylight, and would be fine without an answer, you can send.\n\nKids, money, a key: that's different. Short, friendly, only about that.\n\nWhat made you want to write today?",
    then: [[/^(?:i (?:already )?(?:sent it|did|texted|wrote|called)|too late|i already (?:did|sent it)).*$/, () => "Then it's done, and it's no disaster. You were honest for a moment, that's all.\n\nNow put the phone in another room for an hour, or you'll look at it every minute. Nothing else gets sent until there's an answer, no explanation and no \"never mind\".\n\nWhat did you write?"]],
  },
  { // seeing them with somebody
    hears: says(`(?:i (?:just )?(?:saw|found out|heard)(?: that)? )?${EX} (?:is |was |has been )?(?:with someone else|with somebody else|with (?:a|another) (?:new )?(?:guy|man|girl|woman)|seeing (?:someone|somebody)(?: else| new)?|dating(?: (?:someone|somebody)(?: else| new)?)?|has a new (?:boyfriend|girlfriend|partner)|moved on|is getting married|is engaged|got (?:married|engaged))`),
    say: () => "Ouch. Even when it's been over for long, that one goes right through.\n\nIt says nothing about you, though. Somebody new isn't somebody better, and you're comparing your worst evening with their best picture.\n\nDo yourself one favor tonight: mute or unfollow, so that you don't have to see it again by accident. You don't have to be big about it.\n\nHow did you find out?",
  },
  { // missing, wondering, looking
    hears: says(`i (?:really |still |just |kind of )*(?:miss|love|think about|dream about) ${EX}(?: so much| a lot)?`, `i cant (?:stop thinking about|get over|forget|let go of) ${EX}`, `(?:im|i am) (?:still )?not over ${EX}`, `i (?:just )?want ${EX} back`,
      `(?:i (?:just |always |keep )?(?:wonder|wondering)|im wondering) (?:what|how|where|if|whether|who) ${EX} .{2,40}`, `(?:does|did|do you think|you think) ${EX} (?:still |ever |even )?(?:thinks? about|miss(?:es)?|loves?|cares? about|thinking about|remembers?) me`, `i (?:keep|cant stop|always) (?:checking|looking at|stalking) ${EX}s? .{2,30}`),
    say: ({ said }) => `${/\b(?:wonder|does|did|think) /.test(said) && !/^i (?:cant|still think|think)/.test(said) ? "I can't know that, and not knowing is the worst part, because your head fills it in." : /checking|looking|stalking/.test(said) ? "You look for a second of closeness, and then you pay for it for an hour." : "Of course you do. You lost a person and all the small habits too, and those come up at night."}\n\nMissing somebody doesn't mean it was right, or that you should go back. It only means that it mattered.\n\nWhat helps most people is less of them, not more: no looking at their page for a month, the old chat out of sight, and the hour when it's worst filled with something that needs your hands or another person.\n\nHow long has it been?`,
    then: [[/^(?:its been |it has been |about |almost |nearly |like |only |over |more than |just )*(?:(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+|a few|a couple(?: of)?|couple) (?:days?|weeks?|months?|years?)|last (?:week|month|year)|yesterday)(?: ago| now| already)?$/, ({ said }) => /\byears?\b/.test(said) && !/\b(?:a|one|last) year/.test(said)
      ? "That's long, and it still has a grip on you. There's nothing wrong with you for that. But after so long it's often less about the person, and more about who you were then, or about something that is missing now.\n\nWhen you think back, what is it that you miss most? Not the name, the thing."
      : /\byear/.test(said) ? "A year is when everybody thinks you should be done, and hardly anybody is. All the dates have come around once now. The second time they're quieter.\n\nWhat brings it back the most: a place, a song, the evenings?"
        : "That's still fresh. Don't expect to be over it, only to get through this week. It doesn't get better evenly: two good days and then a bad one, and the bad one isn't a step back.\n\nIs there somebody you can be with this weekend, so that it isn't only you and the phone?"]],
  },
  { // saying sorry
    hears: says(`(?:(?:i dont|i do not) know|i have no idea|(?:can you |please )?(?:tell|show) me|whats the best way|help me) ?(?:how )?to (?:tell ${WHOM} (?:that )?(?:im|i am) (?:so |really )?sorry|say (?:im )?sorry(?: to ${WHOM})?|apologi[sz]e(?: to ${WHOM})?)(?: for .{3,50})?`, `how (?:do|can|should|would) i (?:tell ${WHOM} (?:that )?(?:im|i am) (?:so |really )?sorry|say (?:im )?sorry(?: to ${WHOM})?|apologi[sz]e(?: to ${WHOM})?)(?: for .{3,50})?`, `i (?:need|have|want|should|ought)(?: to)? (?:apologi[sz]e|say (?:im )?sorry) to ${WHOM}(?: for .{3,50})?`),
    say: ({ said }) => { const [o, s] = pron(said), has = s === "they" ? "they have" : `${s} has`; return `Short, and about ${o}, not about you:\n1. **Say what you did,** plainly. "I yelled at you in front of everyone."\n2. **Say that it was your fault.** That's the part people wait for.\n3. **Say what it did to ${o}.** "That must have been humiliating."\n4. **Say what will be different,** and mean it.\n\nTwo words ruin it: "but" and "if". "I'm sorry **if** you felt hurt" puts it on ${o}.\n\nThen let it stand. ${has[0].toUpperCase()}${has.slice(1)} a right to still be angry, and to need time. In person is best, a call is next, a letter if ${s} won't talk.\n\nWhat happened? Then I'll help you find the words.`; },
  },
];
/** The answer, or "". @param {string[]} earlier the owner's earlier lines @param {string} tag the language of the device */
export function exAndSorry(text, earlier = [], tag = globalThis.navigator?.language ?? "") {
  const said = String(text ?? "").toLowerCase().replace(/['’‘]/g, "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim(); if (!said || said.length > 120) return "";
  return fromRows(ROWS, said, earlier, tag) ?? nextOf(ROWS, said, earlier, tag) ?? "";
}
