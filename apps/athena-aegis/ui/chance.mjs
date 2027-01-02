// CHANCE-1: coins, dice and picks. A language model asked to flip a coin only
// writes a likely-looking result, so the app draws it, from the device's own
// secure random numbers. Pure logic; tests pass their own `below`.
import { kept } from "./kept-pattern.mjs";
import { screenInput } from "./aegis-screen.mjs";

/** A whole number from 0 up to, but not including, n; every one equally likely. */
export function randomBelow(n) {
  // Numbers past the last full round of n would favour the low results.
  const limit = 2 ** 32 - 2 ** 32 % n, draw = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(draw); while (draw[0] >= limit);
  return draw[0] % n;
}

const COUNTS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const COUNT = `(?:an?|the|\\d{1,3}|${COUNTS.slice(1).join("|")}|a couple(?: of)?|a pair of)`;
const countOf = word => /^(?:an?|the)$/i.test(word ?? "a") ? 1 : /^a (?:couple|pair)/i.test(word) ? 2 : /^\d/.test(word) ? Number(word) : COUNTS.indexOf(word.toLowerCase());
const MOST = 100, SHOWN = 20;
const joined = list => list.length < 3 ? list.join(" and ") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;

function shuffled(list, below) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = below(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

// "Pick one of the planets and describe it" is a task, not a list.
const NOT_A_CHOICE = /^(?:for|in|to|with|at|on|about|then|that|which|what|why|how|where|when|who|if|because|tell|explain|describe|give|write|make|say|show|draw|name|compare|summari[sz]e|the (?:list|above|following))\b|\byour?\b.|.\b(?:it|them|why)$/i;
/** Said back to the owner, "me" is "you". */
const turned = part => /^(?:me|i|myself)$/i.test(part) ? "you" : /^(?:you|athena)$/i.test(part) ? "me" : part;
const first = text => `${text[0].toUpperCase()}${text.slice(1)}`;

/** "Sam, Ann and Joe" as its parts, or null when it isn't a plain list. */
export function choices(text) {
  const parts = String(text ?? "").trim().replace(/^(?:(?:either|between|from|(?:these|the following|this|my|the)(?: (?:names|list|people|options|choices|ones))|these|the following|among)\b:? ?)+/i, "").split(/\s*,\s*(?:and|or)\s+|\s*[,;]\s*|\s+(?:and|or|vs\.?|versus)\s+/i).map(part => part.trim()).filter(Boolean);
  // A long part is a sentence, and that wants thought and not luck.
  return parts.length > 1 && parts.length <= MOST && parts.every(part => part.length <= 40 && part.split(" ").length <= 5 && !NOT_A_CHOICE.test(part)) ? parts.map(turned) : null;
}

const PICK_A_PLACE = /^(?:pick|choose|decide on) (?:a |an |some )?(?:restaurant|place to eat|place for (?:dinner|lunch))(?: (?:for (?:tonight|dinner|lunch|us|me)|tonight))*$/i;

const TIMES = { once: 1, twice: 2, thrice: 3 };
function coins(ask, below) {
  // "Flip a coin: heads pizza, tails tacos", "heads I cook, tails you cook".
  const sides = /^(?:(?:flip|toss|throw) a coin[:,.;]? )?(?:if )?heads(?: is| means| for| it's| it is|,|:)? (.{1,60}?)[,;.]?(?: and| if)? tails(?: is| means| for| it's| it is|,|:)? (.{1,60})$/i.exec(ask);
  if (sides && !/^(?:or|and)\b/i.test(sides[1])) { const up = below(2) === 0; return `${up ? "Heads" : "Tails"}: ${sides[up ? 1 : 2]}.`; }
  const said = kept(`^(?:(?:flip|toss|throw) (${COUNT}) (?:fair )?coins?|(?:do )?(?:a )?coin (?:flip|toss)|heads or tails)(?:,? (?:(once|twice|thrice)|(${COUNT}) times?))?(?:,? heads or tails)?$`, "i").exec(ask);
  if (!said) return null;
  const n = countOf(said[1]) * (TIMES[said[2]?.toLowerCase()] ?? countOf(said[3]));
  if (n < 1) return null;
  if (n > MOST) return `I can flip up to ${MOST} coins at once.`;
  const up = Array.from({ length: n }, () => below(2) === 0), heads = up.filter(Boolean).length;
  if (n === 1) return up[0] ? "Heads." : "Tails.";
  const names = up.map(side => side ? "heads" : "tails").join(", "), total = `${plural(heads, "head")} and ${plural(n - heads, "tail")}`;
  return n > SHOWN ? `${total}.` : `${first(names)}. That is ${total}.`;
}

function dice(ask, below) {
  const said = kept(`^(?:roll|throw) (?:(?:(${COUNT}) )?(?:(\\d{1,4})[- ]sided |six[- ]sided )?(?:dice|die)|(?:(an?|the) )?(\\d{1,3})? ?d(\\d{1,4})(?: ?([+-]) ?(\\d{1,3}))?)(?:,? (?:(once|twice|thrice)|(${COUNT}) times?))?$`, "i").exec(ask);
  if (!said) return null;
  const sides = Number(said[2] ?? said[5] ?? 6), n = Number(said[4] ?? countOf(said[1])) * (TIMES[said[8]?.toLowerCase()] ?? countOf(said[9]));
  if (n < 1 || sides < 2) return null;
  if (n > MOST) return `I can roll up to ${MOST} dice at once.`;
  const rolls = Array.from({ length: n }, () => below(sides) + 1), extra = said[6] ? Number(said[6] + said[7]) : 0, all = rolls.reduce((a, b) => a + b, extra);
  // EXACT-CARD-1: a 4 of twenty sides is another roll than a 4 of six, and the card shows a die only for six.
  const with_ = sides === 6 ? "" : n === 1 ? ` with ${/^(?:8|11|18)$|^8\d$|^8\d\d$/.test(sides) ? "an" : "a"} ${sides}-sided die` : ` with ${sides}-sided dice`;
  if (n === 1 && !extra) return `You rolled ${rolls[0]}${with_}.`;
  const added = extra ? `, ${extra > 0 ? "plus" : "minus"} ${Math.abs(extra)}` : "";
  return n > SHOWN ? `${n} dice${with_ && ` with ${sides} sides`}${added} come to ${all}.` : `You rolled ${joined(rolls)}${with_}${added}. That is ${all} in all.`;
}

function numbers(ask, below) {
  if (/^(?:(?:give me|pick|choose|generate) )?(?:a |any )?random number$/i.test(ask)) return `${below(100) + 1}, from 1 to 100.`;
  const said = /^(?:(?:give me|pick|choose|generate) )?(?:a |any )?(random )?(?:whole )?number (?:between|from) (-?\d[\d,]{0,12}) (?:and|to) (-?\d[\d,]{0,12})$/i.exec(ask);
  // "Number between 1 and 10" alone may be the middle of another question.
  if (!said || !said[1] && !/^(?:give|pick|choose|generate)/i.test(ask)) return null;
  const [low, high] = [said[2], said[3]].map(text => Number(text.replaceAll(",", ""))).sort((a, b) => a - b);
  return high - low < 1 || high - low >= 2 ** 32 ? null : `${(low + below(high - low + 1)).toLocaleString("en-US")}.`;
}

const SUITS = ["hearts", "diamonds", "clubs", "spades"], RANKS = ["ace", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "jack", "queen", "king"];
const WINNER = "(?:one|any one|a (?:winner|name|person|random one|random name|random person)|someone|who (?:goes|plays|starts|is) first)";
const COLORS = ["red", "orange", "yellow", "green", "blue", "purple", "pink", "brown", "black", "white", "gray", "turquoise"];
const LUCKY = "(?: at random| randomly| for me)?";
function picks(ask, below) {
  const any = /^(?:pick|choose|give me|name|say) (?:an?|any|a random) (?:random )?(letter|(?<=random )colou?r|day|month)(?: of the (?:alphabet|week|year|rainbow))?(?: at random)?$/i.exec(ask)?.[1].toLowerCase();
  if (any) return `${any === "letter" ? String.fromCharCode(65 + below(26)) : any === "day" ? ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][below(7)] : any === "month" ? ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][below(12)] : first(COLORS[below(COLORS.length)])}.`;
  // She knows no restaurant the owner likes, so she says how to have one picked.
  if (PICK_A_PLACE.test(ask)) return "Name the ones you like, and I pick: “pick one: tacos, pizza or sushi”. Or ask for restaurants near you.";
  if (/^(?:pick|deal(?: me)?|draw) (?:a|any|a random) (?:playing )?card(?:,? any card| from (?:a|the) deck)$|^(?:pick|deal me|choose) a (?:random )?card$/i.test(ask)) {
    const card = below(52), rank = RANKS[card % 13];
    return `${first(rank)} of ${SUITS[Math.floor(card / 13)]}.`;
  }
  const order = /^(?:shuffle|randomi[sz]e)(?: these| the names)?:? (.+)$|^(?:put|sort|list) (.+?) in (?:a )?random order$|^(?:a )?random order (?:for|of):? (.+)$/i.exec(ask), queue = order && choices(order[1] ?? order[2] ?? order[3]);
  // "Shuffle rock and roll" is music.
  if (queue && (queue.length > 2 || !/^shuffle/i.test(ask))) return `In random order: ${joined(shuffled(queue, below))}.`;
  const teams = kept(`^(?:split|divide|sort|put) (.+?) (?:up )?(?:in|into|in to) (${COUNT}) (?:random )?(?:teams|groups)(?: at random| randomly)?$`, "i").exec(ask), makes = kept(`^(?:make|pick|create) (${COUNT}) (?:random )?(?:teams|groups) (?:from|of|out of|with):? (.+)$`, "i").exec(ask);
  // "Sort my photos, videos and files into 3 groups" is about real things.
  const players = (teams || makes) && !/(?:^|, |\band )(?:my|our|the|these|this|all) /i.test(teams?.[1] ?? makes[2]) && choices(teams?.[1] ?? makes[2]), many = players && countOf(teams?.[2] ?? makes[1]);
  if (players && many > 1 && many <= players.length) {
    const mixed = shuffled(players, below), sides = Array.from({ length: many }, (_, i) => mixed.filter((_, at) => at % many === i));
    return sides.map((side, i) => `Team ${i + 1}: ${joined(side)}.`).join(" ");
  }
  // "Choose between leasing and buying" wants a reason, so luck must be asked
  // for: "pick one", "pick a winner", "at random" or "who goes first".
  const from = optionsIn(ask); return from ? `${first(from[below(from.length)])}. Picked at random from ${plural(from.length, "choice")}.` : null;
}
/** What there is to pick from in "pick one: tacos, pizza or sushi", "who goes first, me or Sam", or null. */
export function optionsIn(ask) {
  const luck = LUCKY, named = kept(`^(?:pick|choose|select|draw|decide)${luck} (${WINNER})${luck}((?: (?:from|of|out of|between|among))?(?: (?:an? |the |my )?(?:hat|bowl|bag|cup))?[:,]?|,) (.+?)${luck}$`, "i").exec(ask);
  // "Pick a name for my cat" and "pick a name from Greek and Roman myths" ask for ideas.
  const surely = named && (named[2] ? !/(?:name|person)$/i.test(named[1]) || /,| or /i.test(named[3]) : / or /i.test(named[3]));
  const one = (surely ? [named[0], named[3]] : null)
    ?? /^(?:pick|choose|decide) for (?:me|us)[:,]? (.+)$/i.exec(ask)
    ?? /^(?:randomly (?:pick|choose|select)|(?:pick|choose|select) (?:at random|randomly))(?: (?:from|between|among|one of))?:? (.+)$/i.exec(ask)
    ?? /^(?:pick|choose|select)(?: (?:from|between|among))?:? (.+?) (?:at random|randomly)$/i.exec(ask)
    ?? /^who (?:(?:goes|plays|starts|should go|should start) first[:,]?|(?:goes|plays|starts)[:,]) (.+)$/i.exec(ask)
    // "Who picks first, me or my wife", "who pays, Tom or me".
    ?? /^who (?:should |gets to |has to |will )?(?:goes|go|plays first|play first|starts|start|picks|pick|chooses|choose|drives|drive|pays|pay|cooks|cook|cleans|clean|deals|deal|begins|begin|rolls|roll|serves|serve|sits|sit)(?: (?:first|tonight|today|next|up front|in front|the bill|the dishes))*[:,]? ((?:(?:me|you|i|us|them|him|her|my [a-z]+|\p{Lu}[\p{L}'-]+)(?:, | or |, or )?){2,10})$/u.exec(ask)
    // "Who's doing the dishes, me, Tom or Anna", also after "we need to decide".
    ?? /^(?:(?:we (?:need|have|want) to |help (?:me|us) |can't |let's )*(?:decide|pick|choose|figure out) )?who(?:'s|s| is| gets to| has to| will| should)? (?:do(?:es|ing)?|wash(?:es|ing)?|tak(?:e|es|ing)|clean(?:s|ing)?|cook(?:s|ing)?|driv(?:e|es|ing)|pay(?:s|ing)?|go(?:es|ing)?|get(?:s|ting)?|walk(?:s|ing)?|feed(?:s|ing)?)(?: (?:the|out|for|up|to)| (?!(?:me|i)\b)[a-z]+){0,4}(?:[,:] | (?=me[ ,]))((?:(?:me|i|you|my [a-z]+|(?!or |and )[\p{L}'-]+)(?:, or |, | or )){1,8}(?:me|you|my [a-z]+|[\p{L}'-]+))$/iu.exec(ask.replace(/(?<= me) (?=[\p{L}'-]+ or )/iu, ", "))
    // "Pick a movie: Alien, Jaws or Up" and "you choose: beach or mountains": the ones to pick from stand right there.
    ?? /^(?:pick|choose|decide on|select) (?:an?|our|my|the|tonight's|some) (?:[\p{L}'-]+ ){0,2}[\p{L}'-]+: (.+)$/iu.exec(ask)
    ?? /^(?:pick|choose|decide on|select) (?:an?|our|my|tonight's) (?:[\p{L}'-]+ ){0,2}[\p{L}'-]+, (.+(?:, .+)? or .+)$/iu.exec(ask)
    ?? /^(?:you|athena,? you) (?:choose|pick|decide)[:,] (.+ or .+)$/i.exec(ask);
  return one ? choices(one[1]) : null;
}

const ONCE_MORE = /^(?:(?:and|ok|okay)[, ]+)?(?:(?:(?:flip|toss|throw|roll|pick|choose|draw|deal|shuffle|spin|try|do|go)(?: (?:it|them|one|that|the (?:dice|die|coin)|a coin))? )?again|(?:another|one more) (?:one|roll|flip|toss|throw|pick|card|number|go))$/i;
export const isOnceMore = text => ONCE_MORE.test(tidy(text));
const tidy = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(/^(?:(?:hey|hi|ok|okay)[, ]+)?(?:athena[,:]? )?(?:(?:can|could|would|will) you )?(?:please )?/i, "").replace(/[?.!\s]+$/, "").replace(/,? (?:please|athena|for (?:me|us))$/i, "").trim();

/** Her words for a flip, a roll or a pick, or null. `before` is what was asked last, for "again". */
export function parseChance(text, before = "", below = randomBelow) {
  // Names pasted one to a line are a list too.
  const ask = tidy(String((isOnceMore(text) ? before : text) ?? "").trim().replace(/([:,])\s*\n\s*/g, "$1 ").replace(/\s*\n\s*/g, ", "));
  if (!ask || isOnceMore(ask) || ask.length > 2000) return null;
  // "Pizza, tacos or sushi", right after "pick a restaurant" had nothing to pick from.
  if (/^[^?]+(?:,| or )/i.test(ask) && / or |,.*,|, and /i.test(ask) && PICK_A_PLACE.test(tidy(before))) { const named = choices(ask); if (named && !screenInput(ask).length) return `${first(named[below(named.length)])}. Picked at random from ${plural(named.length, "choice")}.`; }
  const said = coins(ask, below) ?? dice(ask, below) ?? numbers(ask, below) ?? picks(ask, below);
  // Names go back out as she says them, so they pass the gate first.
  return said && !screenInput(ask).length ? said : null;
}
