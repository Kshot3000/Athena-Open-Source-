/**
 * WORKOUT-TALK-1: what people say about a workout: "how do I do a squat", "no
 * squats", "an hour workout", "what moves are in it", "write it down", "how many
 * calories was that", "something else". Only reads; workout-does.mjs does it.
 * English only, like its answers. Pain alone stays a question for her model.
 */
import { kept } from "./kept-pattern.mjs";
import { parseWorkoutFollow, parseWorkoutRequest } from "./workout-source.mjs";
import { LONGEST, MINUTES } from "./workout-plan.mjs";
import { MOVES } from "./workout-moves.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|um|uh|well|please|athena|now|then|yes|yeah|no|great|cool(?! down)|nice|thanks|alright|all right|just|but|or|oh|hmm|actually|wait|also)[, ]+)+(?=\S)/, ASK = /^(?:(?:can|could|would|will) you (?:please |just |maybe )?|(?:i want you to|i'd like you to) |do you know |tell me (?=(?:what|how|which)\b))/, TAIL = /(?:[, ]+(?:please|athena|for me|thanks|thank you|instead|then))+$/;
const flat = content => String(content ?? "").replace(/[’‘]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim().toLowerCase().replace(/[?.!,\s]+$/, "").replace(/\b(what|how|that)s\b(?= )/g, "$1's").replace(/\b(can|don)t\b/g, "$1't");
/** Small letters, no courtesy around it. `said`: with its first word, where "no" means something. */
const tidy = said => { const text = said.replace(ASK, "").replace(TAIL, ""), short = text.replace(LEAD, "").replace(ASK, "").trim(); return short || text; };
const is = (form, text) => kept(`^(?:${form})$`).test(text), cut = (form, text) => kept(`^(?:${form})$`).exec(text);

/** The moves by the names people have for them: [the one shown, the words, others that are left out with it, what it is only close to]. */
const NAMES = [
  ["jacks", "(?:jumping[- ]?)?jacks?|star jumps?"], ["steps", "step jacks?"],
  ["kneepush", "(?:knee|modified|half|kneeling) push[- ]?ups?|push[- ]?ups? on (?:my|your|the) knees"], ["pushup", "(?:regular |full |normal )?(?:push|press)[- ]?ups?", ["kneepush"]],
  ["situp", "(?:chair|box) squats?|sit[- ]to[- ]stands?|chair stands?"], ["squat", "(?:air |body ?weight |regular )?squats?|squatting"], ["lunge", "(?:reverse |backward )?lunges?|lunging"],
  ["taps", "shoulder taps?|plank (?:shoulder )?taps?"], ["plank", "(?:elbow |forearm |front )?planks?|planking", ["taps"]], ["climber", "mountain[- ]?climbers?"],
  ["bridge", "(?:hip|glute|butt) (?:bridges?|lifts?|raises?)|bridges?"], ["deadbug", "dead[- ]?bugs?"], ["knees", "high[- ]?knees?|(?:running|run) in place"], ["birddog", "bird[- ]?dogs?"],
  ["crunch", "standing crunch(?:es)?"], ["seatcrunch", "(?:seated|chair) crunch(?:es)?"], ["crunches", "(?:floor |ab |abdominal |regular )?crunch(?:es)?", ["crunch", "seatcrunch"]], ["crunches", "sit[- ]?ups?", ["crunch"], "sit-ups"],
  ["calves", "(?:standing )?calf raises?|heel raises?"], ["heels", "heel lifts?|seated (?:calf|heel) raises?"], ["punches", "(?:air )?punches|punches in the air|shadow ?boxing"],
  ["sidebend", "(?:standing )?side (?:stretch(?:es)?|bends?)"], ["fold", "(?:standing )?forward (?:folds?|bends?)|toe touch(?:es)?"], ["quad", "quad(?:riceps?)? stretch(?:es)?|(?:front )?thigh stretch(?:es)?"], ["hamstring", "hamstring stretch(?:es)?"],
  ["hipflexor", "hip (?:flexor )?stretch(?:es)?"], ["catcow", "cat[- ]?(?:and[- ])?cows?(?: (?:pose|stretch))?"], ["child", "child'?s pose"], ["circles", "arm circles?"], ["seatmarch", "seated march(?:es|ing)?|march(?:ing)? in (?:the|a) chair"], ["march", "march(?:es|ing)? in place"],
  ["neck", "neck (?:stretch(?:es)?|tilts?)"], ["legraise", "(?:lying )?leg raises?"], ["sideleg", "side leg (?:lifts?|raises?)"], ["kicks", "seated leg (?:lifts?|raises?)"], ["backlift", "supermans?|back (?:lifts?|extensions?)"], ["kickback", "donkey kicks?|glute kick ?backs?"],
  ["kneehug", "knees? to (?:my |your |the )?chest(?: stretch(?:es)?)?|knee hugs?"], ["across", "(?:cross[- ]?body |shoulder )(?:arm )?stretch(?:es)?"], ["opener", "chest (?:stretch(?:es)?|openers?)"],
];
const M = `(?:${NAMES.map(([, words]) => words).join("|")})`;
/** Words that stand for something else as well, when nobody spoke of exercise. */
const OTHER = /^(?:bridges?|jacks?|punches|planks?|dead[- ]?bugs?|bird[- ]?dogs?|supermans?)$/;
/** Moves that are done lying down or on hands and knees, and those on a knee. */
export const FLOOR = Object.freeze(["pushup", "climber", "plank", "bridge", "deadbug", "birddog", "kneepush", "catcow", "child", "crunches", "legraise", "backlift", "kickback", "kneehug", "taps", "hipflexor"]), KNEEL = Object.freeze(["kneepush", "birddog", "kickback", "catcow", "child", "hipflexor"]);
const moveOf = name => { const own = NAMES.find(([, words]) => is(words, name)); return own ? { id: own[0], all: [own[0], ...own[2] ?? []], ...(own[3] && { like: own[3] }) } : null; };

const FREE = "(?:(?:any(?:thing)?|nothing|stuff|moves|exercises|work)? ?(?:on|from) the (?:floor|ground)|(?:any )?floor (?:moves|exercises|work)|(?:getting|lying|going) (?:down )?(?:on )?(?:the (?:floor|ground)|down))", KNEES = "(?:(?:any )?kneeling|(?:being |going |getting )?(?:down )?on my knees)", LEFT = `(?:${M}|${FREE}|${KNEES}|jumping)`;
const LIST = `${LEFT}(?:(?:,? (?:and|or) |, )(?:with )?(?:no |any |the |without )?${LEFT})*`;
/** Which moves a list of names leaves out. `jump`: nothing with jumping either. */
function leftOut(list) {
  const out = new Set(); let jump = false, names = [];
  for (const part of list.split(/,? (?:and|or) |, /)) {
    const name = part.replace(/^(?:with )?(?:(?:no|any|the|without) )+/, ""), move = moveOf(name);
    if (name === "jumping") jump = true; else if (move) { move.all.forEach(id => out.add(id)); names.push(move.id); } else if (is(KNEES, name)) { KNEEL.forEach(id => out.add(id)); names.push("kneel"); } else if (is(FREE, name) || is(FREE, part)) { FLOOR.forEach(id => out.add(id)); names.push("floor"); } else return null;
  }
  return { without: [...out], names, jump };
}
const PAIN = /(?:,|;| -|\.)? (?:(?:because|since|as|cause|cuz|bc) )?(?:my [a-z ]{3,24} (?:hurts?|aches?|is (?:bad|sore|injured|hurt)|are (?:bad|sore|hurt))|i have (?:a )?(?:bad|sore|injured) [a-z]{3,12})$/;

const SECONDS = "(\\d{1,3}|ten|fifteen|twenty|thirty|forty[- ]?five|forty|sixty|ninety|a|one|two|three|half a)[- ]?(seconds?|secs?|minutes?|mins?)", COUNT = { ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, "forty-five": 45, "forty five": 45, fortyfive: 45, sixty: 60, ninety: 90, a: 1, one: 1, two: 2, three: 3, "half a": .5 };
const WELL = "(?: (?:properly|correctly|right|safely|well|the right way|with (?:good|proper|the right) form|again|exercise|pose|move))*", ONE = "(?:(?:an?|the|some|one|proper|good|perfect|correct|my) )*";
/** A sentence that names a move: how it goes, what it is good for, an easier one. */
function aboutMove(text, near) {
  let hit = cut(`(?:show me|let me see|can i see|i want to see|demonstrate)(?: how (?:to|you|i|do i|do you) (?:do|perform))? ${ONE}(${M})(?: (?:looks?|works?|goes|is done))?${WELL}|show me how ${ONE}(${M}) (?:looks?|works?|goes|is done|are done)`, text); const bare = word => near || !OTHER.test(word);
  if (hit) { const name = hit[1] ?? hit[2]; return bare(name) || /\bhow\b/.test(text) || /^planks?$/.test(name) ? { do: "show", ...moveOf(name) } : null; }
  if ((hit = cut(`(?:how (?:do|should|can|would) (?:i|you|we) (?:(?:properly|correctly) )?(?:do|perform)|how (?:to|does one) (?:(?:properly|correctly) )?(?:do|perform)|how (?:is|are)|(?:what(?:'s| is) )?the (?:right|correct|proper|best) (?:way to do|form (?:for|of))|what(?:'s| is) (?:good|proper) form (?:for|of)|(?:teach me|explain)(?: how)?(?: to do)?) ${ONE}(${M})(?: done)?${WELL}|what (?:do|does) ${ONE}(${M}) look like`, text))) return { do: "show", ...moveOf(hit[1] ?? hit[2]) };
  if ((hit = cut(`(?:what|which)(?: (?:muscles?|parts?|body parts?))? (?:do|does|is|are) ${ONE}(${M}) (?:work|works|train|use|target|hit|strengthen|stretch|good for|for|help with|do for (?:me|you)|working)(?: on| out)?`, text))) return bare(hit[1]) || /muscle|work|train|target/.test(text) ? { do: "works", ...moveOf(hit[1]) } : null;
  if ((hit = cut(`what(?:'s| is| are|'re) ${ONE}(${M})(?: (?:exercise|pose|move))?`, text))) return bare(hit[1]) || /(?:exercise|pose|move)$/.test(text) ? { do: "what", ...moveOf(hit[1]) } : null;
  if ((hit = cut(`(?:(?:is there|what(?:'s| is)|give me|show me|do you have) )?(?:an? |some )?easier (?:way to do|version of|kind of|type of|alternative (?:to|for)|ones? than|than|move than|exercise than) ${ONE}(${M})|what (?:can|could|should) i do (?:instead of|in place of) ${ONE}(${M})|i (?:can't|cannot|can not|can hardly|can barely) (?:really |even )?(?:do|manage) (?:any |a single )?${ONE}(${M})|${ONE}(${M}) (?:are|is) (?:too|so|way too) (?:hard|difficult|tough)(?: for me)?`, text))) { const name = hit.slice(1).find(Boolean); return bare(name) ? { do: "easier", ...moveOf(name) } : null; }
  if ((hit = cut(`(?:(?:do|let's do|hold|start|try|give me|time me for|time|i want to do) )?${ONE}${SECONDS}(?: of)? (${M})`, text))) { const most = (COUNT[hit[1]] ?? Number(hit[1])) * (/^m/.test(hit[2]) ? 60 : 1); return most >= 5 && most <= 300 ? { do: "hold", seconds: most, ...moveOf(hit[3]) } : null; }
  if ((hit = cut(`(?:(?:do|let's do|hold|just|only|try|i want to|i want to do) )*${ONE}(${M}) for ${SECONDS}(?: straight)?`, text))) { const most = (COUNT[hit[2]] ?? Number(hit[2])) * (/^m/.test(hit[3]) ? 60 : 1); return most >= 5 && most <= 300 ? { do: "hold", seconds: most, ...moveOf(hit[1]) } : null; }
  return null;
}

const EXERCISE = /\b(?:work ?outs?|exercis(?:e|es|ing)|stretch(?:es|ing)?|yoga|cardio|hiit|warm(?:ing)?[- ]?up|cool(?:ing)?[- ]?down|leg day|arm day|abs)\b/, N = "(?:\\d{1,3}|five|ten|fifteen|twenty)";
/** A wish for a workout in words the older reader lets go: what is left out of it, hours, a warm-up, "before my run". */
function wanted(text) {
  let out = null, said = text, warm = "", note = {};
  said = said.replace(/\bwith no jumping\b(?!,? (?:and|or)\b)/, "no jumping");
  const without = cut(`(.*?\\b(?:work ?outs?|exercises?|stretch(?:es|ing)?|stretch session|yoga|cardio|routine|day|minutes|one)\\b.*?)(?:,? (?:but|and))?,? (?:without|with no|no|minus|except(?: for)?|leaving out|skipping|with(?= nothing )) (?:any |the |doing )?(${LIST})((?: for)? (?:${N})[- ]?min(?:ute)?s?)?`, said);
  if (without) { const left = leftOut(without[2]); if (left && (left.without.length || !left.jump)) { out = left; said = without[1].trim() + (left.jump ? " no jumping" : "") + (without[3] ?? ""); } }
  if (/\bstanding(?: up| only)?\b/.test(said) && !/\bnot standing\b/.test(said)) { const rest = said.replace(/,? ?\b(?:only |all |while |completely )*standing(?: up| only)?\b/, "").replace(/\s+/g, " ").trim(); if (parseWorkoutRequest(rest) ?? (parseWorkoutRequest(said) && !/\bstanding\b/.test(rest))) { out = { without: [...new Set([...out?.without ?? [], ...FLOOR])], names: [...out?.names ?? [], "floor"] }; said = rest; } }
  said = said.replace(/\b(?:an? )?half[- ](?:an )?hour(?: long)?\b/, "30 minute").replace(/(?:^|\b(?:an?|one|1)[- ])hour(?:[- ]long)?\b/, "60 minute").replace(/\b(?:2|two)[- ]hours?(?:[- ]long)?\b/, "99 minute").replace(/\bminutes? of exercise\b/, "minute workout").replace(/\b(\d{3}) ?min/, "99 min")
    .replace(/\bflat (?:stomach|belly|tummy)\b/, "stomach").replace(/,? (?:before|after) (?:(?:my|a|the|i) )?(?:go for (?:a|my) )?(?:run|runs|running|shower|walk|jog|bike ride|ride|breakfast|lunch|dinner|work|school|the gym|gym|game|practice|church|start the day)$/, "").replace(/^(?:i want|i need|i'd like) (?:a |an )?(?=(?:\d|workout))/, "");
  const end = kept(`^(.+?),? (?:for )?((?:${N})[- ]?(?:minutes?|mins?))(?: long)?$`).exec(said); if (end && !/\d/.test(end[1]) && !/^(?:i (?:have|only)|for|make)/.test(end[1])) said = `${end[2]} ${end[1]}`;
  const LONG = `(?:(${N})[- ]?(?:minutes?|mins?) )?`, GO = "(?:(?:let's|let us|i want to|i need to|help me|do|start|lead|give me|i need|i want|time for|let's do|guide me through|lead me through) )*(?:an? |some |my |the )?(?:quick |short |good |little )?";
  let hit = cut(`${GO}${LONG}(?:warm(?:ing)?[- ]?up)(?: (?:with me|exercises|routine|workout|session|moves|together|first))*`, said); if (hit && text !== "warm up") return start({ kind: "gentle", minutes: minutes(hit[1], 5) }, { ...note, as: "warm" }, out);
  hit = cut(`${GO}${LONG}(?:cool(?:ing)?[- ]?down)(?: (?:with me|stretch(?:es|ing)?|exercises|routine|session|together))*`, said); if (hit && text !== "cool down") return start({ kind: "stretch", minutes: minutes(hit[1], 5) }, { ...note, as: "cool" }, out);
  hit = cut(`${GO}${LONG}(?:posture (?:exercises|workout|stretches)|exercises (?:for|to (?:improve|fix|help)(?: with)?) (?:my |a |better |good |bad )*posture)`, said); if (hit) return start({ kind: "gentle", minutes: minutes(hit[1], 5), parts: ["back"] }, note, out);
  hit = cut(`${GO}${LONG}(?:exercises?|stretches|workouts?) (?:for|at|in) (?:my |the |an? |people with an? )*(?:desk job|office job|work|desk|office|people who sit all day)`, said); if (hit) return start({ kind: "chair", minutes: minutes(hit[1], 5) }, note, out);
  hit = cut(`${GO}${LONG}(?:(?:kids?|children'?s?|family) (?:workout|exercises?)|(?:workouts?|exercises?) (?:for|with) (?:my |the |our |some )?(?:kids?|children|son|daughter|boys|girls|grandkids|grandchildren|whole family|family))`, said); if (hit) return start({ kind: "strong", minutes: minutes(hit[1], 5) }, note, out);
  const wish = parseWorkoutRequest(said), asked = Number(/\b(\d{1,2})[- ]?min/.exec(said)?.[1] ?? NaN); if (!wish || wish.look && !out) return null;
  if (asked > LONGEST) note.long = true; else if (asked < MINUTES[0]) note.short = true;
  return said !== text || note.long || note.short ? start(wish, note, out) : null;
}
const minutes = (word, usual) => word ? Math.min(LONGEST, Math.max(MINUTES[0], { five: 5, ten: 10, fifteen: 15, twenty: 20 }[word] ?? Number(word))) : usual;
const start = ({ look, ...wish }, note = {}, out = null) => ({ do: "start", wish: { ...wish, ...(out?.without.length && { without: out.without }) }, ...(out && { names: out.names }), ...note });

const YES = "(?:yes|yeah|yep|yup|sure|ok|okay|please|yes please|please do|do it|do that|go ahead|sounds good|why not|of course|yes do it|yes do that)", NO = "(?:no|nope|nah|no thanks|no thank you|never ?mind|not now|don't|maybe later)";
const LOG = "(?:(?:log|save|record|track|add|keep|note|write down|put down|enter)", THE = "(?:my|the|that|this|today's)", IN = "(?: (?:in|into|to|down(?: in)?) ?(?:(?:my|the) )?(?:keep track|log|exercise log|tracker|workout log|journal)?)?";
const PICK = "(?:pick|choose|suggest|recommend|select)", WHEN = "((?:every|each|daily|tomorrow|tonight|on|at|weekdays|in the)\\b.{0,50})";

/** A first sentence with none of these is about something else, and no pattern is built for it. */
const CUE = /\bwork(?:ed|ing)? ?out|exercis|stretch|\byoga|cardio|hiit|warm(?:ing)?[- ]?up|cool(?:ing)?[- ]?down|posture|routine|training|leg day|\babs?\b|squat|lung(?:e|ing)|push[- ]?up|press[- ]?up|sit[- ]?(?:up|to)|plank|jacks?\b|star jump|climber|bridge|(?:hip|glute|butt) (?:lift|raise)|dead[- ]?bug|knee|in place|bird[- ]?dog|crunch|(?:calf|heel|leg) (?:lift|raise)|calf|chair stand|taps?\b|punches|shadow ?box|side bend|forward (?:fold|bend)|toe touch|cat[- ]?(?:and[- ])?cow|child'?s pose|arm circle|march|neck tilt|superman|back (?:lift|ext)|kick|opener|pilates|zumba|tai chi|barre|dance|minutes? of/;
/**
 * @param {string} content
 * @param {{ near?: boolean, last?: any, about?: string, offer?: string, done?: any, tracked?: boolean, table?: number }} [at]
 *   `near`: the last answer was about workouts; `last`: the one on the page; `about`: the move the talk is about; `done`: the
 *   one that was done in the last hours; `tracked`: exercise is written down in Keep track; `table`: minutes of a plan in words
 * @returns {string | { do: string, [key: string]: any } | null} a sentence the older readers know, or what is wanted
 */
export function workoutReal(content, { near = false, last = null, about = "", offer = "", done = null, tracked = false, table = 0 } = {}) {
  const raw = flat(content); if (!raw || raw.length > 120 || /\n/.test(content)) return null; if (!near && !offer && !table && !CUE.test(raw)) return null; let text = tidy(raw), hit;
  if (offer) { if (is(YES, raw) || is(YES, text)) return { do: "yes" }; if (is(NO, raw)) return { do: "no" }; }
  if (table && is("(?:let's (?:do (?:it|that|this)|go|start)|start(?: it)?|(?:lead|guide|walk|take|talk) me through (?:it|that|this)|do (?:it|that|this) with me|lead (?:it|me)|i'm ready|go|begin)(?: (?:now|together))?", text)) return start({ kind: "strong", minutes: Math.min(LONGEST, table) }, { own: true });
  // "No squats, my knees hurt" leaves the squats out; "my knees hurt" alone is for her model.
  const sore = PAIN.test(raw) && raw.replace(PAIN, "") || "", cause = sore ? { sore: /\bknees?\b/.test(raw.slice(sore.length)) ? "knee" : "some" } : {}; if (sore) text = tidy(sore);
  const plain = sore || raw;
  if (near) {
    const given = is(`no thanks|no`, plain) ? null : cut(`(?:(?:ok|okay|but|and|please|again|now|same|the same|it|one) )*(?:(?:with)?out|(?=nothing )|with no|no|no more|skip|leave out|take out|remove|drop|cut|not|minus|lose|(?:i )?(?:don't|do not) want(?: to do)?|don't do)(?: (?:any|the|all|those|doing))*(?: |(?=nothing ))(${LIST})(?: (?:this time|again|please|from it|anymore|in it|today))*`, plain), left = given && leftOut(given[1]);
    if (left && left.names.length) return { do: "start", again: true, without: left.without, names: left.names, jump: left.jump, ...cause };
    if (is("(?:only |all |just )?standing(?: (?:up|only|moves|exercises))*|(?:i )?(?:can't|cannot|don't want to) (?:get|lie|go) (?:down )?(?:on |to )?the (?:floor|ground)|(?:can (?:i|we) )?stay (?:standing|on my feet)", text)) return { do: "start", again: true, without: [...FLOOR], names: ["floor"], ...cause };
    if ((hit = cut(`(?:swap|replace|switch|change)(?: out)? (?:the )?(${M})(?: (?:for|with|to) .{3,40})?`, text))) { const move = moveOf(hit[1]); return { do: "start", again: true, without: move.all, names: [move.id], swap: true }; }
    if ((hit = cut(`(?:i (?:hate|don't like|can't stand)|i'm sick of|i'm tired of) (?:the |doing )?(${M})`, text))) { const move = moveOf(hit[1]); return { do: "dislike", ...move }; }
    if ((hit = cut(`(?:(?:put|bring|add) (?:the )?(${M}) back(?: in)?|(?:with|add) (?:the )?(${M})(?: again)?)`, text)) && last?.without?.length) { const move = moveOf(hit[1] ?? hit[2]); return { do: "start", again: true, back: move.all, names: [move.id] }; }
    if (last?.without?.length && is("(?:with )?all (?:of )?(?:the |your )?moves(?: again)?|with everything(?: again)?|put (?:them|it|everything) back(?: in)?", text)) return { do: "start", again: true, back: last.without, names: [] };
    if ((hit = cut(`(?:just|only) (?:the )?(${M})`, text))) return { do: "only", ...moveOf(hit[1]) };
  }
  if (sore) return wanted(text) ? { ...wanted(text), ...cause } : null;
  const move = aboutMove(text, near); if (move) return move;
  if (about) {
    if (is("show me(?: (?:it|that|how|that one|again|how (?:it goes|it's done|to do (?:it|that))))*|(?:show (?:it|that) )?(?:again|once more)|let me see(?: it| that)?|how do (?:i|you) do (?:it|that|this)(?: one)?|how does (?:it|that) go", text)) return { do: "show", id: about };
    if (is("(?:what|which)(?: muscles?)? (?:does|is|do) (?:it|that|this|they) (?:work|train|good for|for|use|target|help with|strengthen)(?: on)?", text)) return { do: "works", id: about };
    if (is("(?:is there |what(?:'s| is) |show me |do you have )?(?:an )?easier (?:way|version|one|variation)(?: (?:of|to do) (?:it|that))?|(?:it|that)(?:'s| is| looks) (?:too )?hard|i can't do (?:that|it)", text)) return { do: "easier", id: about, all: NAMES.find(([id]) => id === about)?.[2] ? [about, ...NAMES.find(([id]) => id === about)[2]] : [about] };
    if ((hit = cut(`(?:(?:and|what about|how about) )*${ONE}(${M})`, text))) return { do: "show", ...moveOf(hit[1]) };
  }
  // ---- what is written down ----
  if (done && is(`${LOG} ${near ? "(?:it|that|this|them|" : "(?:"}${THE} (?:\\d+ minute )?(?:work ?out|exercise|training|stretch(?:es|ing)?|session|minutes))|write ${near ? `(?:it|that|this|${THE} work ?out)` : `${THE} work ?out`} down|put ${near ? `(?:it|that|this|${THE} work ?out)` : `${THE} work ?out`} (?:in|into) (?:my |the )?(?:keep track|log|tracker|journal))${IN}`, text)) return { do: "log" };
  if (near && is(`(?:(?:log|save|record|track) (?:it|that|this)|write (?:it|that|this) down)${IN}|${LOG} ${THE} work ?out)${IN}`, text)) return { do: "log" };
  if (is("(?:i |i've |i have )?(?:just )?(?:did|finished|completed|done with|done|got through) (?:my|the|that|a|today's) (?:work ?out|exercises|stretches|training)(?: (?:today|now|already))?|i (?:just )?(?:worked out|exercised|stretched)(?: (?:today|just now|with you))?", text) && (done || near)) return { do: "done" };
  if (!tracked && (hit = cut("(?:did|have) i (?:already )?(?:work(?:ed)? ?out|exercised?|do (?:my|a|any) (?:work ?out|exercises?)|done (?:my|a|any) (?:work ?out|exercises?))(?: yet)?( (?:today|yesterday|this week|this month|last week))?(?: yet)?", text))) return `how many workouts did I do${hit[1] ?? " today"}`;
  // ---- when ----
  if ((hit = cut(`(?:let's )?(work ?out|exercise|stretch|do (?:a |my )?(?:work ?out|stretches|yoga))(?: with me)? ${WHEN}`, text)) && /^(?:every|each|daily|tomorrow|tonight|weekdays|at \d|on (?:mon|tue|wed|thu|fri|sat|sun))/.test(hit[2]) && /with me|let's/.test(text)) return `remind me to ${hit[1]} ${hit[2].replace(/^daily/, "every day")}`;
  if (near && (hit = cut(`(?:let's |can we |i want to )?do (?:this|it|that|this one|the same)(?: (?:again|workout))? ${WHEN}|(?:the )?same (?:time |thing |one )?(tomorrow.{0,30}|every (?!time\b).{2,40})|remind me to do (?:this|it|that)(?: again)? ${WHEN}`, text))) return `remind me to ${last?.kind === "stretch" ? "stretch" : "work out"} ${(hit[1] ?? hit[2] ?? hit[3]).replace(/^daily/, "every day")}`;
  // ---- which one ----
  if (is("(?:what|which)(?: (?:kinds?|types?|sorts?) of)? (?:work ?outs|exercises|stretches|work ?out)(?: (?:do you have|do you know|can you (?:do|lead|show me)(?: with me)?|have you got|are there here|can we do|do you offer))", text) || near && is("(?:what|which) (?:else|others?|other (?:ones|kinds|work ?outs)|kinds)(?: (?:do you have|are there|is there|have you got))?|what (?:are )?the (?:others|choices|options)", text)) return { do: "kinds" };
  if (is("(?:do you (?:have|do|know|offer)|can you (?:do|lead|teach)|is there|are there)(?: (?:any|some|a))? (?:yoga|pilates|zumba|tai chi|barre|dance work ?outs?)(?: (?:class(?:es)?|work ?outs?|sessions?|poses|videos|here|with me))*", raw)) return { do: "class", what: /yoga/.test(raw) ? "yoga" : /pilates|zumba|tai chi|barre|dance/.exec(raw)[0] };
  if (is(`${PICK} (?:me )?(?:a|any|some|the|my|one) (?:random |good )?(?:work ?out|exercises?)(?: for (?:me|today|now))*|(?:surprise me with|give me|start|do|let's do) (?:a|any|some) (?:random|surprise) work ?out|you (?:pick|choose|decide on) (?:a|the|my) work ?out`, text)) return { do: "pick" };
  if (near) {
    if (is(`something (?:else|different|new)|(?:(?:a |an |do |let's do |give me |try )*(?:different|another|other|new)) (?:one|work ?out|kind|kind of work ?out|type)|surprise me|you (?:pick|choose|decide)|${PICK} (?:one|for me|something)(?: for me)?|(?:mix|switch|change) it up|i'm (?:bored|tired) (?:of|with) (?:this|it|that)(?: one| work ?out)?|i'm bored|(?:this|it|that)(?:'s| is| was) boring`, text) && !/\b(?:another|an other) one$/.test(text)) return { do: "pick" };
    if (is("(?:what|which)(?: (?:moves|exercises|ones))?(?: (?:are|is))?(?: (?:in|on|part of)) (?:it|this|that|there|the (?:work ?out|list|plan))|what(?:'s| is) in (?:it|this|that|the work ?out)|(?:what|which)(?: are)? the (?:moves|exercises)|(?:list|name|tell me|give me|read me) (?:all )?the (?:moves|exercises)|(?:what|which) (?:moves|exercises) (?:are (?:we|you) (?:doing|going to do)|(?:do|will|did) (?:we|i|you) do|does it have)|what (?:do|will|did) (?:we|i) do in it", text)) return { do: "moves" };
    if (is("how many (?:moves|exercises)(?: (?:are|is|does|do)(?: (?:there|in it|it have|we do|i do))*| in it)?", text)) return { do: "moves", many: true };
    if (is("how long (?:is|was|will|does) (?:it|this|that|the work ?out)(?: (?:take|last|be|going to (?:take|be)))?|how many minutes (?:is|was) (?:it|this|that)|how long does it take", text)) return { do: /was/.test(text) && done ? "did" : "long" };
    if (is("(?:how long did i (?:work ?out|exercise|stretch|go|do)|how many minutes did i (?:do|move|work out|exercise)|how did i do|how much did i do)", text)) return { do: "did" };
    if (is("(?:do i|will i|do we) need (?:any |some |a |an )?(?:equipment|weights?|dumbbells?|anything|mat|yoga mat|shoes|gear|special .{3,20})(?: for (?:it|this|that))?|what (?:do|will) i need(?: for (?:it|this|that))?|is (?:there|any) (?:any )?equipment needed", text)) return { do: "gear", mat: /\bmat\b/.test(text) };
    if (is("(?:what|which)(?: (?:muscles?|parts?|body parts?))? (?:does|is|do|will|did) (?:it|this|that|they)(?: (?:work|train|good for|for|use|target|help with|hit|strengthen))+(?: on| out)?|what(?:'s| is) (?:it|this|that) (?:good )?for", text)) return { do: "trains" };
    if (is("(?:is|was) (?:it|this|that) (?:hard|difficult|tough|easy|(?:good|ok|okay|right|suitable|fine) for (?:beginners|a beginner|me|seniors|older people)|for beginners)", text)) return { do: "level" };
    if (is("(?:let me see|show me)(?: (?:it|them|the (?:moves|exercises|page|work ?out)|what it looks like))?|what does (?:it|that) look like|open (?:it|the page)", text)) return { do: "look" };
    if (is("(?:that|it|this) was (?:(?:really|pretty|so|too|very|way too|kind of|quite|super|a bit|a little) )*(?:hard|tough|difficult|exhausting|intense|rough|a lot|much)|i(?:'m| am) (?:so |really |totally |completely )?(?:tired|exhausted|wiped(?: out)?|beat|worn out|sweating|sweaty|dead)(?: now)?|i barely made it|i (?:couldn't|could not|didn't) (?:finish|keep up|make it)(?: it)?", text) && (done || !/\btoo\b/.test(text))) return { do: "rate", how: "hard" };
    if (is("(?:that|it|this) was (?:(?:really|pretty|so|too|very|way too|kind of|quite|super) )*easy|i(?:'m| am) not (?:even )?tired", text) && done) return { do: "rate", how: "easy" };
    if (is("(?:that|it|this) (?:felt|feels) (?:so |really |very )?(?:good|great|nice|amazing)|(?:that|it|this) was (?:so |really |very )?(?:fun|good|great|nice|awesome|perfect|amazing)|i feel (?:so |much |really )?(?:good|great|better)(?: now)?|i(?:'m| am) (?:all )?(?:done|finished)|(?:all )?(?:done|finished)|i (?:did|finished|made) it", text) && !/\bwell done$/.test(raw)) return { do: "done" };
    if (is("what(?:'s| is| comes) next|what (?:now|should i do (?:next|now))|now what|what else should i do", text)) return { do: "next" };
    if (is("(?:a |do a |give me a )?(?:quick|quicker|short|shorter) one", text)) return { do: "start", again: true, minutes: Math.min(5, last?.minutes ?? 5) };
  }
  if ((near || done && /\b(?:burn|burned|workout|exercise)\b/.test(text)) && is(`(?:(?:about )?how many calories (?:did i|have i|does (?:it|this|that)|do i|will i|would (?:it|that)|was (?:it|that)|is (?:it|that)|did (?:it|that))(?: (?:burn|burned|use|lose))?(?: (?:in|with|doing|from|on) (?:it|this|that|(?:the|my|this|that) (?:work ?out|exercise)))?|calories burned|how many calories(?: (?:burned|is that|was that))?)`, text)) return { do: "calories" };
  if (near && last) {
    const part = text.replace(/^(?:(?:do|give me|let's do|how about|what about|now|and|maybe|i want|i need) )*(?:one|something|another one|another|some|stretches|a work ?out|exercises) (?=for )/, ""), next = part !== text ? parseWorkoutFollow(part, last) : null; if (next) return start(next);
    const long = cut("(?:make it |do |for |let's do )?(half an hour|an hour|one hour|(?:3[1-9]|[4-9]\\d|1\\d\\d) ?min(?:ute)?s?)(?: long)?", text); if (long) return { do: "start", again: true, minutes: LONGEST, ...(!/half/.test(long[1]) && { long: true }) };
  }
  return EXERCISE.test(text) || /\bstanding\b/.test(text) ? wanted(text) : null;
}

// ---- words for the answers ----
const USES = { legs: "legs", thighs: "thighs", calves: "calves", hamstrings: "the backs of your legs", hips: "hips", core: "abs", side: "sides", arms: "arms", chest: "chest", shoulders: "shoulders", back: "back", neck: "neck" };
export const listed = words => words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
/** "your legs and hips": what these muscles are called. */
export const usesOf = uses => `your ${listed([...new Set(uses)].map(each => USES[each] ?? each)).replace(/(^| )the backs of your/g, "$1the backs of your")}`.replace(/^your the/, "the");
/** "squats", "the plank": a move inside a sentence. */
export const callOf = id => { const name = MOVES[id].name.toLowerCase(); return /s$/.test(name) ? name : `the ${name}`; };
/** What somebody in the middle of a workout wants left out from now on: ids of moves, or null. "I can't do push-ups", "no more squats". */
export function leavesOut(content) {
  const text = tidy(flat(content)), raw = flat(content), hit = cut(`(?:no|no more|skip|leave out|without|i can't do|i cannot do|i don't want(?: to do)?|i hate|not)(?: (?:any|the|all|more))* (${LIST})`, raw) ?? cut(`(?:no more|skip|leave out|without|i can't do|i cannot do)(?: (?:any|the|all|more))* (${LIST})`, text), left = hit && leftOut(hit[1]);
  return left?.without.length ? left : null;
}
/** "squats and everything on the floor", from the names leftOut gives. */
export const outWords = names => listed([...new Set(names)].map(name => name === "floor" ? "everything on the floor" : name === "kneel" ? "what is done on your knees" : callOf(name)));
