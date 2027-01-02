/**
 * KIDS-1: when somebody wants the kids' corner, and what she says. Teaching a
 * subject ("teach me about volcanoes") belongs to Lessons; this takes the first
 * things a child learns: letters, numbers, shapes, colors, writing and drawing.
 */
import { RegExp } from "./kept-pattern.mjs";
import { DRAWINGS } from "./kids-drawings.mjs";
import { SHAPES, cleanName } from "./kids-strokes.mjs";

const WHO = "(?:(?:my|our|a|the|these|this|some|little|young|small|two|three|four|five|six|seven|\\d{1,2})[- ])*(?:years?[- ]olds? ?)?(?:kids?|child(?:ren)?|toddlers?|preschoolers?|kindergart[en]+ers?|sons?|daughters?|boys?|girls?|grand ?(?:kids?|sons?|daughters?|child(?:ren)?)|nephews?|nieces?|little (?:one|brother|sister|boy|girl)s?|year[- ]olds?|babies|baby)";
const TOPICS = [
  ["name", "(?:(?:to |how to )?(?:write|writing|spell|trace|tracing) )(?:his|her|their|my|your|its) (?:own )?(?:first )?name"],
  ["draw", "(?:to |how to )?draw(?:ing)?(?: (?:pictures|things|animals|simple things))?"],
  ["numbers", "(?:to |how to )?(?:(?:write|writing|trace|tracing|read|recognize) )?(?:the |his |her |their |my )?(?:numbers|numerals|123'?s?)|(?:to |how to )?count(?:ing)?(?: (?:up )?to (?:ten|twenty|10|20))?"],
  ["shapes", "(?:the |his |her |their |my )?(?:basic )?shapes"],
  ["colors", "(?:the |his |her |their |my )?colou?rs(?: and mixing)?"],
  // "Learn to write" and "letters and numbers" begin with the letters.
  ["letters", "(?:to |how to )?(?:(?:write|writing|trace|tracing|read|recognize|say|sing) )?(?:the |his |her |their |my )?(?:abc'?s?|a b cs?|alphabet|letters?)(?: and (?:the |his |her |their |my )?(?:numbers|shapes))?|(?:to |how to )?(?:write|writing|handwriting|trace|tracing)(?: letters and numbers)?"],
];
const ANY = "(" + TOPICS.map(([, words]) => words).join("|") + ")";
const topicOf = words => TOPICS.find(([, own]) => new RegExp(`^(?:${own})$`, "i").test(words))?.[0];
const whole = pattern => new RegExp(`^(?:${pattern})$`, "i");

const CORNER = whole("(?:(?:open|show|show me|go to|start|launch|pull up|take (?:me|us) to) )?(?:the |your |my )?(?:kid'?s?'?|children'?s?|child'?s?|toddlers?'?) (?:corner|page|learning(?: (?:tool|page|corner|games?))?|lessons?|school|stuff|area|section|activities)|(?:something|activities|a (?:learning )?game|learning games?|games)(?: to learn)? for " + WHO);
const TEACH = [
  whole(`(?:teach|help|show) ${WHO}(?: with)?(?: (?:to )?(?:learn|practi[cs]e|understand))?(?: about)? ${ANY}`),
  whole(`(?:let's |we want to |i want to )?(?:learn|practi[cs]e|do|work on|go over)(?: about)? ${ANY} with ${WHO}`),
  whole(`${ANY} (?:for|with) ${WHO}`),
  whole(`(?:let's )?(?:practi[cs]e|trace) ${ANY}`), whole(`(?:open |show me |start )?${ANY} (?:practice|tracing|game)`),
];
// Without a child in the sentence only what nobody else has a page for.
const MINE = whole("(?:teach me|help me (?:learn|with|practi[cs]e)|let's (?:learn|practi[cs]e|do|sing|say)|i want to learn|i'm learning) ((?:the |my |our )?(?:abc'?s?|a b cs?|alphabet)|my (?:letters|numbers|shapes|colou?rs)|to count|to (?:write|trace) (?:my name|(?:my |the )?(?:letters|numbers|abc'?s?)))");
const HOW = "(?:how (?:do|can|would) (?:you|i|we)|(?:show|teach) (?:me|us|" + WHO + ")(?: how)?(?: to)?|help (?:me|us|" + WHO + ")(?: (?:to )?(?:learn(?: how)? )?to)?|let's|let me|how to|i want to(?: learn(?: how)? to)?|practi[cs]e)";
const LETTER = whole(`(?:${HOW} )?(?:writ(?:e|ing)|trac(?:e|ing)) (?:the |a |an )?(?:(?:capital|big|small|little|uppercase|lowercase|upper case|lower case) )?(?:letter )?([a-zñäöü])(?: by hand)?`);
const NUMBER = whole(`(?:${HOW} )?(?:writ(?:e|ing)|trac(?:e|ing)) (?:the |a |an )?number (\\d{1,2}|[a-z]+)`);
const DRAW = whole(`${HOW} draw(?:ing)? (?:an? |the )?([a-z ]{3,14}?)(?: step by step| in steps| with ${WHO}| for (?:kids|${WHO}))?`);
const SHAPE = whole(`${HOW} (?:draw|trace|make) (?:an? |the )?([a-z]+)(?: shape)?|trace (?:an? |the )?([a-z]+)(?: shape)?`);
const COUNTED = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
const SAME = { kitty: "cat", kitten: "cat", puppy: "dog", doggy: "dog", sailboat: "boat", ship: "boat", "rocket ship": "rocket", "space rocket": "rocket", rhombus: "diamond" };

// CUE-FIRST-1: none of these patterns does without one of these words, and building them takes time.
const CUE = /kid|child|toddler|preschool|kindergart|years?[- ]old|little|name|sons?\b|daughter|boy|girl|nephew|niece|bab(?:y|ies)|grand|letter|num|123|\bmake\b|alphabet|a ?b ?c|count|draw|trac|shape|colou?r|writ/i;
export const cuedKids = () => [CORNER, LETTER, NUMBER, DRAW, SHAPE, ...TEACH, MINE].map(form => [CUE, form]);

/** @returns {{tab: "letters"|"numbers"|"shapes"|"colors"|"draw", item?: string, name?: boolean} | null} */
export function parseKidsRequest(content) {
  let said = String(content ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim(); if (!said || said.length > 110 || /[\n;:]/.test(said)) return null;
  said = said.replace(/[?.!\s]+$/, "").replace(/^(?:(?:hey|hi|ok(?:ay)?|so|well|please|athena)[, ]+)+/i, "").replace(/^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|please |i(?:'d| would) like (?:you )?to |i want you to |i need (?:you )?to )/i, "").replace(/,? (?:please|now|today|athena|thanks|thank you)$/i, "").trim();
  if (!CUE.test(said)) return null;
  if (CORNER.test(said)) return { tab: "letters", home: true };
  const small = /\b(?:small|little|lower ?case)\b/i.test(said) && !/\b(?:son|daughter|boy|girl|one)\b/i.test(said);
  const letter = LETTER.exec(said)?.[1];
  // "Write a" is the beginning of something else; the letter A is called one.
  if (letter && (/\bletter\b|\bcase\b|\bcapital\b/i.test(said) || /\btrac/i.test(said) || !/^[ai]$/i.test(letter) && /^(?:how|show|teach|help)/i.test(said))) return { tab: "letters", item: small ? letter.toLowerCase() : letter.toUpperCase() };
  const number = NUMBER.exec(said)?.[1]?.toLowerCase();
  if (number) { const value = /^\d/.test(number) ? Number(number) : COUNTED.indexOf(number); if (value >= 0 && value <= 20) return { tab: "numbers", item: String(value) }; }
  const picture = DRAW.exec(said)?.[1]?.toLowerCase(), drawn = picture && (SAME[picture] ?? picture);
  if (drawn && Object.hasOwn(DRAWINGS, drawn)) return { tab: "draw", item: drawn };
  const found = SHAPE.exec(said), shape = found && (found[1] ?? found[2]).toLowerCase(), own = shape && (SAME[shape] ?? shape);
  if (own && Object.hasOwn(SHAPES, own)) return { tab: "shapes", item: own };
  for (const pattern of [...TEACH, MINE]) {
    const topic = pattern.exec(said)?.[1], tab = topic && topicOf(topic); if (!tab) continue;
    return tab === "name" ? { tab: "letters", name: true } : { tab };
  }
  return null;
}
export const kidsAnswer = ({ tab, item, name, home } = {}) => name ? "Type the name once, then trace it letter by letter."
  : home ? "Here is the kids' corner: letters, numbers, shapes, colors and drawing."
    : item ? "Here is how it goes, step by step. Follow the light with a finger or the mouse."
      : { letters: "Here are the letters. Press one, hear it, and trace it with a finger or the mouse.", numbers: "Here are the numbers. Press one to count with me and trace it.", shapes: "Here are the shapes. Press one to trace it.", colors: "Here are the colors. Press one to see what it looks like.", draw: "Pick a picture and we draw it in small steps." }[tab];

export const KIDS_KEY = "athena.kids.v1";
/** What a child finished: "letters:A", "draw:cat"; and the name being practiced, "name:Mia". */
export function createKidsStars(storage) {
  let done; try { done = JSON.parse(storage?.getItem(KIDS_KEY) ?? "null")?.done; } catch { /* starts anew */ }
  done = (Array.isArray(done) ? done : []).filter(each => typeof each === "string" && /^(?:letters|numbers|shapes|colors|draw|name):.{1,20}$/u.test(each)).slice(0, 400);
  const save = () => { try { storage?.setItem(KIDS_KEY, JSON.stringify({ v: 1, done })); } catch { /* full: the stars last until the app closes */ } };
  return {
    has: id => done.includes(id), get count() { return done.filter(each => !each.startsWith("name:")).length; },
    add(id) { if (done.includes(id)) return false; done.push(id); save(); return true; },
    get name() { return cleanName(done.find(each => each.startsWith("name:"))?.slice(5)); },
    set name(text) { done = done.filter(each => !each.startsWith("name:")); if (text) done.push(`name:${text}`); save(); },
    forget() { done = []; storage?.removeItem(KIDS_KEY); },
  };
}
