/**
 * BREATHE-TALK-1: guided breathing, talked to as people do. "Slower", "how long
 * is this", "the 4 7 8 one", "make it 5 minutes", "stop", "I feel dizzy". Only
 * reads; views-does.mjs does it. Somebody who cannot breathe is never answered
 * here: that is for her, as it always was.
 */
import { RegExp } from "./kept-pattern.mjs";
import { plain } from "./graph-talk.mjs";
import { PATTERNS } from "./water-source.mjs";

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], N = `(\\d{1,2}|${NUMBERS.slice(1).join("|")})`;
const count = word => NUMBERS.indexOf(word) > 0 ? NUMBERS.indexOf(word) : Number(word), told = n => NUMBERS[n] ?? String(n);
const DO = { in: "In for", hold: "hold for", out: "out for", rest: "hold for" };
const HARD = /\b(?:can't|cannot|can not|trouble|hard to|hurts?|struggling|unable|chok\w+|wheez\w+|asthma|short of breath|inhaler|he|she|baby|son|daughter|husband|wife|mom|dad)\b/;
export const minutesSaid = n => n === 1 ? "one minute" : `${told(n)} minutes`;
/** A way to breathe with counts of its own, told as the others are. */
export function patternOf(steps, id = "own") {
  const same = PATTERNS.find(p => p.steps.length === steps.length && p.steps.every(([step, n], i) => step === steps[i][0] && n === steps[i][1])); if (same) return same;
  const words = steps.map(([step, n]) => `${DO[step]} ${told(n)}`).join(", "); return Object.freeze({ id, name: "", about: `${words[0].toUpperCase()}${words.slice(1)}.`, steps: Object.freeze(steps) });
}
/** One count more, or one less, in every step. Null when that is as far as it is good for anyone. */
export function paced(pattern, by) { const next = pattern.steps.map(([step, n]) => [step, n + by]); return next.some(([, n]) => n < 2 || n > 10) ? null : patternOf(next, pattern.id); }
/** The counts somebody gives: "in for 4 out for 8", "4 2 6", "five in five out". */
export function countsIn(text) {
  const low = text.toLowerCase(), parts = [...low.matchAll(new RegExp(`\\b(?:breathe |breath )?(in|inhale|hold|out|exhale)(?: (?:for|it|my breath|your breath))* ${N}\\b`, "g"))].map(hit => [hit[1], count(hit[2])]), turned = parts.length > 1 ? parts : [...low.matchAll(new RegExp(`\\b${N} (?:seconds? |counts? )?(in|hold|out)\\b`, "g"))].map(hit => [hit[2], count(hit[1])]);
  if (turned.length < 2 || turned.length > 4) return null; let out = false; const steps = turned.map(([word, n]) => { const step = /^in/.test(word) ? "in" : /^(?:out|ex)/.test(word) ? "out" : out ? "rest" : "hold"; if (step === "out") out = true; return [step, n]; });
  return steps[0][0] === "in" && steps.some(([step]) => step === "out") && new Set(steps.map(([step]) => step)).size === steps.length && steps.every(([, n]) => n > 1 && n <= 10) ? steps : null;
}
const WAYS = [["long", "(?:the )?(?:4|four)[- ,]*(?:7|seven)[- ,]*(?:8|eight)|(?:the )?long|(?:the )?one (?:for|to) (?:sleep(?:ing)?|fall(?:ing)? asleep|bed)"], ["box", "(?:the )?(?:box|square|navy seals?)"], ["slow", "(?:the )?(?:slow|normal|first|simple|easy|easier|basic|regular)"]];
const way = text => WAYS.find(([, words]) => new RegExp(`^(?:${words})(?: (?:one|breath(?:ing)?|way|method|exercise|technique|pattern))*$`).test(text))?.[0] ?? "";

/** What opens it in words its own reader does not know. @returns {{breathe, minutes, steps?}|null} */
export function waterStart(content) {
  const text = plain(content).toLowerCase(); if (!text || text.length > 140 || HARD.test(text)) return null;
  const long = new RegExp(`\\b${N}[- ]?(?:minutes?|mins?)\\b`).exec(text), minutes = long ? Math.min(10, count(long[1])) : 3, bare = text.replace(/^(?:i'm|i am|im|i feel|feeling) (?:so |very |really |a bit |a little |too )?(?:stressed|anxious|nervous|tense|upset|overwhelmed|worked up|wound up|angry|panicky|panicking|tired)(?: out)?[,.!]? (?:so |and |can (?:we|you) |could (?:we|you) |let's |please |i (?:want|need) to )*/, "").replace(new RegExp(` ?(?:for |of )?(?:a |an )?${N}[- ]?(?:minutes?|mins?)(?: of)?\\b ?`), " ").trim();
  const steps = /\bbreath/.test(text) || /^(?:in|inhale) /.test(bare) ? countsIn(text) : null; if (steps) return { breathe: "slow", minutes, steps };
  const asked = bare.replace(/^(?:let's |let us |can we |i want to |i need to )?(?:do|start|try|begin|open|practice|give me|show me|guide me through|teach me) (?:some |a |an |the )?/, ""), named = way(asked); if (named && (/\bbreath/.test(asked) || named === "long" && /\d|four/.test(asked) && /(?:^|\b)(?:do|start|try|begin|4|four)/.test(bare))) return { breathe: named, minutes };
  if (/^\W*(?:(?:hey|ok|okay|please|athena)[, ]+)*(?:let'?s|let us|can we|could we) (?:just )?breathe\b.{0,20}$/i.test(String(content))) return { breathe: "slow", minutes };
  if (/\ba deep breath$/.test(bare)) return null; return /^(?:let's |let us |can we |i want to |i need to |help me |can you help me )?(?:just )?(?:(?:do|try|have|take) )?(?:some |a few |a couple of |a )?(?:(?:guided|deep|slow|calm|calming|relaxing|breathing) )*(?:breathe|breathing|breaths?|breathing (?:exercises?|session|break|thing))(?: (?:together|with me|with you|for (?:a )?(?:bit|while|moment|minute)|slowly|exercises?|deeply))*$/.test(bare) && !/^(?:breathe|breaths?|breath|help me breathe|can you help me breathe|(?:just )?breathing)$/.test(bare) ? { breathe: "slow", minutes: /\bfor a minute\b/.test(text) ? 1 : minutes } : null;
}

/** @returns {{pace}|{pattern}|{steps}|{minutes}|{more}|{do}|{every}|{sea}|{ask}|{say, stop?}|null} */
export function waterTalk(content) {
  if (/\bathena\W*$|^\W*(?:and |very )?well done/i.test(String(content))) return null; const text = plain(content).toLowerCase().replace(/^(?:no,? |wait,? |hm+,? )/, ""); if (!text || text.length > 120) return null; const is = form => new RegExp(`^(?:${form})$`).test(text), get = form => new RegExp(`^(?:${form})$`).exec(text);
  // Only what fast breathing does by itself. A numb arm, a fall or a medicine is for her emergency answers.
  if (is("(?:now )?(?:i(?:'m| am| feel| got| get)|im|this (?:makes|is making) me|it(?:'s)? (?:makes|making|is making) me|feeling|getting)(?: (?:feeling|getting|a (?:bit|little)|kind of|kinda|so|really|very|now))* (?:dizzy|light[- ]?headed|faint|tingly)(?: (?:now|from (?:this|it|the breathing)))?|my (?:fingers|hands|lips)(?: (?:are|feel|feeling))* (?:tingl(?:y|ing)|numb)")) return { do: "stop", say: "Then stop here and breathe the way you normally do. Sit or lie down until it passes, it usually takes a minute or two. If it doesn't pass, or you have chest pain or pass out, get medical help." };
  if (/^(?:i )?(?:can't|cannot|can not) breathe|\bchest (?:hurts|pain)\b/.test(text)) return null;
  const steps = countsIn(text); if (steps) return { steps };
  if (is("(?:a (?:bit|little) |much |even |go |breathe |make it |that's |it's |this is |way |too |can it be |do it )*(?:slower|slow(?: it)? down|slowly|too fast|too quick|longer breaths)(?: (?:a (?:bit|little)|breaths?))?")) return { pace: 1 };
  if (is("(?:a (?:bit|little) |much |even |go |breathe |make it |that's |it's |this is |way |too |can it be |do it )*(?:faster|quicker|speed (?:it )?up|too slow|shorter breaths|too long to hold|too hard|easier)(?: (?:a (?:bit|little)|breaths?|to hold))?|i can't hold (?:it|my breath)(?: (?:that|so) long)?|the hold is too long")) return { pace: -1, held: /\bhold\b/.test(text) };
  const named = way(text.replace(/^(?:let's |can we |i want |i'd like )?(?:do|try|start|switch to|change (?:it )?to|use|go (?:back )?to|make it|what about|how about|give me|play) /, "")); if (named) return { pattern: named };
  if (is("(?:how (?:much )?long(?:er)?(?: (?:is (?:this|it)(?: going to (?:take|last))?|does (?:it|this) (?:take|last|go on)|will (?:it|this) (?:take|last)|left|to go|do we have(?: left)?|is left))?|how much (?:time|more)(?: (?:is )?left| is there| do we have(?: left)?| to go)?|(?:are we|is it) (?:almost |nearly )?(?:done|over|finished)(?: yet)?|how many (?:more )?(?:breaths|rounds|minutes)(?: (?:is (?:it|this)|are (?:there|left)|left|to go))?)")) return { ask: "time" };
  if (is("(?:stop|pause|end|quit|finish|cancel|enough|that's enough|hold on|wait|i'm done|i am done|done|that's (?:it|all)|close(?: it)?)(?: (?:it|this|that|breathing|the breathing|the exercise|here|for now))?")) return { do: "stop" };
  if (is("(?:go on|continue|resume|keep going|start|begin|i'm ready|ready|again|once more|do it again|let's go|go|one more time|start (?:over|again|it)|another (?:one|round)|repeat(?: it)?|play it)")) return { do: "start" };
  const more = get(`(?:give me |let's do |add |for |can we do )?(?:another |one more |a few more |${N} more )(?:minutes?|mins?)?|(?:go |make it |a (?:bit|little) |for )*longer`); if (more && (/minute|min\b|longer/.test(text))) return { more: more[1] ? Math.min(5, count(more[1])) : 1 };
  const long = get(`(?:make it |do |for |let's do |change (?:it )?to |can (?:it|we) (?:be|do) |only |just |set it to |i (?:only )?have |try )*(?:a |an )?${N}?[- ]?(?:minutes?|mins?)(?: (?:long|only|instead|please|of it))*`); if (long && (long[1] || /\ba minute\b/.test(text))) { const n = long[1] ? count(long[1]) : 1; return n > 10 ? { minutes: 10, cut: true } : { minutes: n }; }
  if (is("(?:make it |a (?:bit|little) |can it be )*shorter")) return { minutes: 1 };
  if (is("(?:say|tell me|call(?: out)?|count)(?: (?:it|every (?:breath|step)|each (?:breath|step)|them))?(?: (?:out loud|aloud|every time|all the time|for me|each time|with me))*|keep (?:talking|counting|saying it|telling me)|talk me through (?:it|the whole thing)|(?:i want to |can i )?close my eyes|(?:with|use) your voice|guide me(?: with your voice)?") && /loud|every|each|talk|keep|voice|eyes|guide|count|call/.test(text)) return { every: true };
  if (is("(?:be quiet|quiet|silent|no (?:talking|voice|words)|don't (?:talk|speak|say (?:it|anything))|stop talking|without (?:your |the )?(?:voice|talking)|shh+|just the (?:picture|ring))")) return { every: false };
  const sea = get("(?:(turn on|play|add|with|put on|start|give me|i want)|(turn off|stop|no|without|mute|take away)) (?:some |the |a )?(?:(?:sea|ocean|wave|water|background|relaxing|calming|nature)s? (?:sounds?|noises?|music|waves)|sounds?|waves|ocean|sea)(?: on| off)?|(?:sea|ocean|water|wave|background) (?:sounds?|noise|music)( off)?"); if (sea) return { sea: !(sea[2] || sea[3]) };
  if (is("(?:what(?:'s| is) (?:this|it|that) (?:good )?for|(?:does|will|how does) (?:this|it) (?:really |actually )?(?:work|help|do anything)|why (?:does|would) (?:this|it) (?:work|help)|what (?:does|will) (?:this|it) do(?: for me)?|is (?:this|it) (?:good|healthy|safe)(?: for me| for you)?)")) return { say: "Slow breaths with a long breath out let your heart slow down a little, and many people feel calmer after a few minutes. It is not a treatment for an illness. If you feel light-headed, breathe the way you normally do." };
  if (is("why (?:do i |should i |do you |do we )?(?:have to )?hold(?: (?:it|my breath|the breath))?|what(?:'s| is) the hold for|do i have to hold (?:it|my breath)")) return { say: "The hold only makes the whole breath slower. You can leave it out. Say “the slow one” and there is no hold." };
  if (is("(?:what (?:are|other) (?:the |my )?(?:other |different )?(?:ways|ones|options|kinds|exercises)(?: (?:are there|do you (?:have|know)))*|what else (?:is there|do you have)|(?:is there |do you have |give me )?(?:another|a different) (?:one|way|exercise|kind))")) return { say: "There are three. Slow: in for four, out for six. Box: in, hold, out, hold, four counts each. 4-7-8: in for four, hold for seven, out for eight, for winding down. Say which one, or give me your own counts, such as “in for 4, out for 8”." };
  if (is("how (?:do i|does (?:this|it)|should i|do you) (?:do (?:it|this)|work|breathe)|what do i do|(?:what|how) now")) return { say: "Follow the ring. When it grows, breathe in through your nose. When it gets smaller, breathe out slowly. The number is how many counts are left." };
  return null;
}
