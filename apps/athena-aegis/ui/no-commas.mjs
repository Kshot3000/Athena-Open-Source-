/**
 * NO-COMMAS-1: things and names said one after another. Nobody says a comma:
 * "jake emma tyler and ava" are four guests, "balloons cups and a cake" three
 * things. Only words that are known stand apart; everything else stays one
 * thing, because "banana bread" and "Mary Ann" are one. Fixed rules, no DOM.
 */
import { isFirstName } from "./proper.mjs";

/** First names that are as often a last name: "emma james" may be one person. */
const LAST_TOO = /^(?:james|thomas|taylor|tyler|jordan|lee|kelly|allen|alan|scott|ryan|martin|henry|george|lewis|howard|carter|mason|parker|logan|morgan|blake|jackson|wayne|russell|bruce|craig|dean|douglas|dylan|earl|gary|keith|kent|leon|mitchell|nelson|oliver|owen|patrick|paul|reed|ross|simon|stanley|stewart|stuart|todd|victor|vincent|warren|wallace|ann|anne|lynn|rose|marie|jean|lou|beth|jo|mae|may|ray|joe|bob|sue|john|paul|michael|david)$/i;
/** "jake emma tyler" as three people, or null. */
export function namesIn(text) {
  const words = String(text ?? "").trim().split(/\s+/); if (words.length < 2 || words.length > 20 || !words.every(isFirstName)) return null;
  return words.length === 2 && LAST_TOO.test(words[1]) ? null : words;
}

/** What goes into a bag. Two words that are one thing come first: "phone charger". */
const PACK = /^(?:sun ?screen|(?:beach |bath )?towels?|swim ?suits?|bathing suits?|goggles|flip ?flops|sandals|(?:water |running |tennis |dress |hiking )?shoes|(?:hiking |rain |snow )?boots|socks|underwear|shirts?|t-?shirts?|pants|shorts|jeans|(?:rain |winter |life )?jackets?|sweaters?|(?:rain )?coats?|hats?|caps?|gloves|scarf|scarves|sunglasses|umbrellas?|tents?|sleeping bags?|flashlights?|batteries|lighter|matches|toothbrush(?:es)?|toothpaste|shampoo|soap|deodorant|razors?|(?:phone |laptop |camera )?chargers?|headphones|passports?|tickets?|cash|wallet|keys|medicine|pills|vitamins|snacks|water(?: bottles?)?|books?|toys?|diapers|wipes|blankets?|pillows?|cooler|(?:camping |beach |lawn )?chairs|camera|laptop|phone|pajamas|dress(?:es)?|ties?|suit|belt|makeup|bug ?spray|first ?aid kit|maps?|compass|rope|backpacks?)$/i;
/** What a party needs. */
const PARTY = /^(?:(?:birthday |water )?balloons|(?:birthday )?candles|(?:paper |party )?(?:plates|cups|napkins|hats)|streamers|forks|spoons|knives|straws|(?:birthday )?(?:cake|cupcakes)|ice cream|(?:goodie |goody |party |gift )?bags|(?:party )?favors|confetti|tablecloths?|decorations|invitations|drinks|chips|pizza|soda|juice ?boxes|ice|banners?|prizes|games)$/i;
/** Every word of it is a known thing: the things, or null. */
function known(words, form) {
  const out = [];
  for (let i = 0; i < words.length;) { const size = [3, 2, 1].find(n => i + n <= words.length && form.test(words.slice(i, i + n).join(" "))); if (!size) return null; out.push(words.slice(i, i + size).join(" ")); i += size; }
  return out.length > 1 ? out : null;
}
export const packed = text => known(String(text ?? "").replace(/,/g, " ").split(/\s+(?:and\s+)?/).filter(each => each && !/^and$/i.test(each)), PACK);
/** One part of a list, where no comma stood: its things, or null when it is one thing or not known. */
/** "Mow the lawn wash the car call grandma": a new one begins where a verb stands before its own "the". */
function choresIn(words) {
  if (!words.every(word => /^[a-z][a-z'’-]*$/i.test(word) && !/^(?:i|it|so|say|saying|while|can|when|if|because|then|short|back)$/i.test(word))) return null;
  const out = [[]]; words.forEach((word, at) => { const held = out.at(-1), next = words[at + 1] ?? "", before = words[at - 1] ?? ""; if (held.length > 1 && !/^(?:the|my|our|a|an|some|to|and|or|of|for|with|up|new|his|her)$/i.test(before) && (VERB.test(word) && /^(?:the|my|our|a|an|some|up|out|off|his|her)$/i.test(next) || /^(?:call|phone|email|visit)$/i.test(word) && !/^(?:video|phone|conference|zoom|an?)$/i.test(before) && /^[a-z]+$/i.test(next) && words.length - at < 4)) out.push([word]); else held.push(word); });
  return out.length > 1 && VERB.test(out[0][0]) && out.every(each => each.length > 1) ? out.map(each => each.join(" ")) : null;
}
const VERB = /^(?:call|phone|text|email|mail|pay|buy|get|pick|drop|return|clean|wash|vacuum|dust|sweep|mop|scrub|wipe|tidy|organize|sort|fold|iron|cook|bake|feed|walk|water|mow|rake|weed|plant|trim|paint|fix|repair|replace|change|fill|empty|book|renew|sign|print|finish|pack|visit|order|cut|take|make)$/i;
export function standApart(part) {
  const words = String(part ?? "").trim().split(/\s+/); if (words.length < 2 || words.length > 24 || /\d/.test(part)) return null;
  return choresIn(words) ?? namesIn(part) ?? known(words, PARTY) ?? known(words, PACK);
}
