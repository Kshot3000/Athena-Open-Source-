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
export function standApart(part) {
  const words = String(part ?? "").trim().split(/\s+/); if (words.length < 2 || words.length > 24 || /\d/.test(part)) return null;
  return namesIn(part) ?? known(words, PARTY) ?? known(words, PACK);
}
