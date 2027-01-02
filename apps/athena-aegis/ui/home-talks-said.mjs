// @ts-check
/** How the everyday talks of home-talks-days.mjs and home-talks-people.mjs hear their first sentence. */
import { RegExp } from "./kept-pattern.mjs";
import { bit as added } from "./home-talks-broken.mjs";

const LEAD = "^(?:(?:hey|so|ok|ugh|man|help|and|but|well|oh no|honestly|athena|i think|lately|apparently|today|because) )*";
const TAIL = "(?: (?:again|now|today|lately|all the time|right now|so much|really bad(?:ly)?|and i dont know what to do|what (?:do|should|can) i do(?: about it)?|any (?:tips|ideas|advice)|help|please))*$";
/** @param {...string} words the whole sentence; a few words before and after it are allowed */
export const line = (...words) => new RegExp(`${LEAD}(?:${words.join("|")})${TAIL}`);

// Words that are in half of all sentences: "at work" or "i have two kids" says something here, "my son starts soccer on Monday" is another subject.
const COMMON = /^(?:work|at work|job|boss|manager|coworkers?|meetings?|emails?|school|son|daughter|sons|daughters|kids?|child|children|baby|toddler|my (?:son|daughter|kid|child|toddler|mom|dad|grandma|grandpa|mother|father|car)|wife|husband|partner|boyfriend|girlfriend|mom|dad|mother|father|parents|family|everyone|everybody|people|friends?|him|her|guy|girl|dogs?|cats?|puppy|neighbors?|landlord|house|home|phone|dinner|lunch|breakfast|food|eat|cook\w*|make|milk|cookies|coffee|birthday|christmas|wedding|party|trip|flight|vacation|weekend|date|now|today|tonight|tomorrow|monday|next week|soon|days?|weeks?|months?|years?|hours?|minutes?|time|morning|evenings?|night|nights|last night|at (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)|late|early|nothing|hurts?|lost|broke|money|bills?|rent|old|new|again|always|keeps?|a lot|every (?:day|night)|read|sleep|stays?|coming|stay|gym|run|running|games?|play|music|movie|paint|quit|stopped|sick|scared|nervous|nice|tired|store|open|opens|behind|call|calls|back|fever|drink|drinking|help|paid|pay|rest|alone|drive|driving|door|keys|names?|talk to|cards?|cancel\w*|phone call|weight|lunch|green|blue|red|black|brown|white|cold|small|clean|get|check|smoking|asleep|dark|dying|sugar|raise|report|check|look|yard|garden|lawn|toilet|light|slow|numbers|loud|hot|sad|mean|test|forgot|skip|dont want|dont have|the same|too much|month|year|week|bring|appointment|burned|electric|fight|moving|trial|fine|parking|traffic|online|dad|in front of)$/;
// What may stand around such a word: "it's mostly for work", "with my two kids", "in the evening usually".
const SMALL = /^(?:(?:its|it|is|was|im|i|am|have|has|got|ive|we|were|are|theres|there|to|at|in|on|for|from|with|about|because|cause|of|by|over|after|before|when|during|until|since|between|around|only|just|mostly|mainly|usually|always|sometimes|often|really|very|so|too|also|even|especially|like|maybe|probably|i think|the|a|an|my|our|their|her|his|this|that|these|all|and|but|or|yeah|yes|no|oh|well|ok|one|two|three|four|five|\d+|few|couple|little|young|small|whole|next|last|every|each|day|night|time|morning|evening|week|month|months|weeks|years|ago|now|already|straight|long|almost|old|new|big|good|bad|something|things?|stuff|lot|lots|not|both|other|some|any|more|feel|dont|do|does|did|cant|get|gets|go|going|comes?|happens|makes|me|you|them|him|us|they|she|he|be|been|being|keeps?|work|home|kids?|cold|off|out|up|down|then|again|pm|am|oclock|guess|know|miss|need|needed|single|watching|taking care|yesterday|today|tomorrow|front|girl i like|guy i like|losing|lose|messed|front of|ill|id|ive|get fired|fire|they|theyre|sitting|working|taking|mine|says?|said|really|never|our|whos|which|rather|worst|biggest|thing|sick|pick|bring|tired|fault)(?: |$))*$/;
/** What is added in these talks: a word everybody uses counts only in a few words of its own. @param {RegExp} words @param {RegExp} [not] */
export const bit = (words, not) => {
  const base = added(words, not), each = new RegExp(words.source, "g");
  const fits = line => {
    if (!base.test(line)) return false;
    // "I don't drink" is no evening with drinks.
    const at = words.exec(line); if (at && /\b(?:dont|doesnt|never|not|no|without|wasnt|isnt|didnt|stopped|quit)(?: (?:really|even|have|any|like|a|an|the|my|on|in|at))* $/.test(line.slice(0, at.index))) return false;
    return [...line.matchAll(each)].some(({ 0: hit, index }) => !COMMON.test(hit) || SMALL.test(`${line.slice(0, index)} ${line.slice(index + hit.length)}`.trim()));
  };
  return { test: fits, exec: line => fits(line) ? words.exec(line) : null };
};

/** One row, heard in two ways. @param {{ test: Function, exec: Function }} first @param {RegExp} more */
export const or = (first, more) => ({ test: line => first.test(line) || more.test(line), exec: line => first.exec(line) ?? more.exec(line) });

// Said in the middle of such a talk, and it still belongs to somebody else: an animal that throws up, a car that knocks, an order to the app.
const FOREIGN = /\b(?:threw up|throw(?:s|ing)? up|vomit\w*|my car (?:makes|is making|has|sounds)|noise (?:coming )?from my car|from shoveling|pregnant and|hate (?:my(?:self| hair| body| life)|mondays|flying)|headache from|cry (?:\w+ )?(?:every (?:day|night|morning)|all)|stop crying|feel (?:so )?(?:empty|hopeless|worthless)|(?:no|any) friends|play (?:something|some|a|me))\b|^(?:(?:please|now|ok|and|then) )*(?:cancel|delete|move|change|review|bring|leave|save|log|remove|rename|undo|sort|switch|mark|check off|cross off|copy|send|share|record|count|calculate|define|compare|wake me|i want an? (?!new|other|puppy|kitten))\b/;
/** @param {any[]} row */
export const guarded = ([form, say, stays]) => { const test = line => !FOREIGN.test(line) && form.test(line); return [{ test, exec: line => test(line) ? form.exec(line) : null }, say, stays]; };
