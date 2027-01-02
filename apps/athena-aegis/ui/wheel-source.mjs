/**
 * WHEEL-1: "Spin the wheel: pizza, tacos or sushi", "make a wheel with Anna,
 * Ben and me", "yes or no wheel", "spin it again". Only whole sentences about a
 * wheel to spin; the wheel of a car or of a potter goes on as before.
 */
import { RegExp } from "./kept-pattern.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { MOST, cleanEntry } from "./wheel-logic.mjs";

/** Wheels that are ready, by what they are for. The words are put into the owner's language where they are used. */
export const READY = Object.freeze({
  yesno: Object.freeze(["Yes", "No"]),
  dinner: Object.freeze(["Pizza", "Pasta", "Tacos", "Soup", "Salad", "Burgers", "Curry", "Leftovers"]),
  numbers: Object.freeze(Array.from({ length: 10 }, (_, at) => String(at + 1))),
});

const COURTESY = /^(?:(?:hey|hi|ok|okay|so|well|now|um|uh)[, ]+)*(?:athena[,:]? )?(?:(?:(?:can|could|would|will|shall) (?:you|we|i)|let's|let us|i want to|i'd like to|we want to|i want you to|help me(?: to)?) )?(?:please )?/i, TAIL = /(?:,? (?:please|for (?:me|us)|now|athena|por favor|bitte|per favore|s'il te plaît))*[.?!\s]*$/iu;
const tidy = content => String(content ?? "").replace(/[‘’]/g, "'").replace(/\s*\n\s*/g, ", ").replace(/([:,]),/g, "$1").replace(/\s+/g, " ").trim().replace(/^[¡¿]/, "").replace(COURTESY, "").replace(TAIL, "");

const KIND = "(?:(?:spinning|spinner|spin|decision|choice|prize|raffle|lucky|random|names?|picker|picking|yes(?:,| or|\\/)? ?(?:and )?no|dinner|lunch|food|number|random name) )";
const WHEEL = `(?:${KIND}*wheel(?: of (?:names|choices|decisions|luck|prizes))?(?: spinner)?|(?:random )?name (?:picker|spinner))`;
const SPIN = "spin|turn|roll|give", MAKE = "make|create|build|set up|start|use|do|try|get|show|open|bring up|pull up|give|need|i need|i want|want|draw";
const ASK = new RegExp(`^(?:(${SPIN}|${MAKE})(?: (?:me|us))? )?(?:(?:the|a|an|my|our|that|this|your) )?(${WHEEL})( (?:once )?(?:again|once more|one more time))?(?:(?: (with|of|for|from|between|among|on|using|and pick(?: from| between)?|to (?:pick|choose|decide)(?: from| between| among)?)| ?[:,]| -)(?: (.+)|$))?$`, "i");
/** "to see who goes first: Anna, Ben" and "to decide who cooks between Anna and Ben": what it is about isn't on the wheel. */
const ABOUT = /^(.*?wheel) (?:to|and) (?:see|decide|find out|choose|pick|tell (?:me|us)) (?:who|what|which|where|whose)[^:,]*?(?::| between| from| among|,) (?=.*(?:,| or | and ))/i;
const PUT = new RegExp(`^(?:put|write|place) (.+?) (?:on|onto|into|in) (?:a|the|my|our) (?:new )?${KIND}*wheel(?: and spin(?: it)?)?$`, "i"), ADD = new RegExp(`^add (.+?) (?:to|on|onto) (?:the|my|our) ${KIND}*wheel$`, "i");
const LET = new RegExp(`^let (?:the|a) ${KIND}*wheel (?:decide|choose|pick)(?:(?: (?:between|from|among|for me)|[:,])+ (.+))?$`, "i");
const AGAIN = /^(?:spin|turn)(?: it)?(?: (?:again|once more|one more time)|, again)$|^(?:another|one more) spin$/i;
// "Make a wheel with spokes and a rim" is about making one, and "turn the wheel left" about driving.
const NO_CHOICE = /\b(?:spokes?|rims?|hubs?|tires?|tyres?|axles?|rubber|wood|clay|cardboard|lego|blender|css|javascript|python|html|code)\b/i;
const OTHER = [
  /^(?:(?:gira|girar|haz girar|abre|abrir|usa|pon)(?: la)? |la )?(?:ruleta|rueda de (?:nombres|la suerte))(?:(?: con(?: los nombres)?| entre| ?[:,]) (.+))?$/iu,
  /^(?:(?:fais|faire) tourner |(?:tourne|lance|ouvre) )(?:la |une )?roue(?:(?: avec| entre| ?[:,]) (.+))?$/iu,
  /^(?:(?:dreh|drehe|öffne|starte)(?: am| das| ein)? )?(?:glücksrad|namensrad|zufallsrad)(?:(?: mit| zwischen| ?[:,]) (.+))?$|^(?:dreh|drehe) (?:am|das) rad(?:(?: mit| zwischen| ?[:,]) (.+))?$/iu,
  /^(?:(?:gira|fai girare|apri) )(?:la )?ruota(?: dei nomi| della fortuna)?(?:(?: con| tra| ?[:,]) (.+))?$/iu,
  /^(?:(?:gire|gira|girar|abra|abre|use)(?: a)? )(?:roleta|roda)(?: de nomes| da sorte)?(?:(?: com| entre| ?[:,]) (.+))?$/iu,
];
// What joins a list, the words that separate choices before those that only add.
const JOINS = { en: [/ or /i, / (?:and|&) /i], other: [/ (?:o|ou|oder) /iu, / (?:y|e|et|und) /iu] }, LEAD = /^(?:and|or|&|y|e|o|et|ou|und|oder) /iu;
const cutOnce = (text, join) => { const hit = join.exec(text); return hit ? [text.slice(0, hit.index), text.slice(hit.index + hit[0].length)] : [text]; };

// Single words that are a choice each: "pizza tacos and burgers", typed or heard without a comma, are three.
const ALONE = /^(?:pizza|tacos?|burgers?|sushi|wings|pasta|salad|soup|steak|sandwich(?:es)?|ramen|curry|burritos?|nachos|bbq|seafood|pancakes|waffles|chinese|mexican|thai|italian|indian|japanese|greek|korean|vietnamese|american|red|blue|green|yellow|orange|purple|pink|black|white|brown|mon|tues|wednes|thurs|fri|satur|sun)(?:day)?$/i;
/** "Anna, Ben and me" as entries, or null where it is no list. "Mac and cheese, pizza or tacos" keeps its first one whole. */
export function readList(text, joins = JOINS.en) {
  const said = String(text ?? "").trim().replace(/^(?:either|between|from|these(?: names| choices| options)?|the (?:names|choices|options|following))\b:? ?/i, "");
  const parts = said.split(/\s*[,;]\s*/).filter(Boolean), last = parts.pop() ?? "", join = joins.find(each => each.test(last));
  // After a comma only the end of the list is joined by a word, and only once.
  const end = !join ? [last] : !parts.length ? last.split(new RegExp(join, `${join.flags}g`)) : LEAD.test(last) ? [last] : cutOnce(last, join);
  if (!parts.length && end.length > 1 && / /.test(end[0]) && end[0].split(" ").every(word => ALONE.test(word))) end.splice(0, 1, ...end[0].split(" "));
  const all = [...parts, ...end].map(part => part.trim().replace(LEAD, "")).filter(Boolean);
  return all.length < 2 || all.some(part => part.length > 60 || part.split(" ").length > 7) ? null : all.map(cleanEntry);
}

/** "the numbers 1 to 30" */
function readRange(text) {
  const hit = /^(?:the )?(?:numbers? )?(?:from |between )?(\d{1,4}) ?(?:to|through|and|-|–) ?(\d{1,4})$/i.exec(text); if (!hit) return null;
  const low = Number(hit[1]), high = Number(hit[2]); if (high <= low) return null;
  return high - low >= MOST ? { limits: true } : { items: Array.from({ length: high - low + 1 }, (_, at) => String(low + at)) };
}
const DINNER = /^(?:(?:what(?:'s| is| to (?:eat|cook|have|make))?|where to eat|food|dinner|lunch|supper|a meal)(?: (?:for )?(?:dinner|lunch|supper|tonight|today))*)$/i;
function readRest(rest, kind, joins) {
  const said = rest?.trim(); if (/yes|\bno\b/i.test(kind)) return said ? null : { ready: "yesno" };
  if (!said) return /dinner|lunch|food/i.test(kind) ? { ready: "dinner" } : /number/i.test(kind) ? { ready: "numbers" } : {};
  if (/^yes(?: or | and |, ?|\/)no$/i.test(said)) return { ready: "yesno" }; if (DINNER.test(said)) return { ready: "dinner" };
  const range = readRange(said); if (range) return range; if (NO_CHOICE.test(said)) return null;
  const items = readList(said, joins); return items && (items.length > MOST ? { limits: true } : { items });
}

// "Spin the wheel for dinner: pizza, tacos or sushi": dinner is what it is for, and no choice.
const MEAL = "(?:dinner|lunch|breakfast|brunch|supper|dessert|snacks?)", OCCASION = new RegExp(`^((?:.{1,30} )?wheel) for (?:(?:our|my|the|a) )?(?:(?:tonight's |today's |tomorrow's |family )?${MEAL}|(?:movie|game|date|family|girls|guys) night|takeout|the weekend)(?: tonight| today| tomorrow)?(?:[,:;-]+| with| between| from| among) (?!${MEAL}\\b)(?=\\S.*(?:,| or | and ))`, "i");
/**
 * @param last whether the wheel was the last thing talked about, so "spin again" means it
 * @returns {{ spin?, look?, items?, ready?, add?, limits? } | null} `look` opens the page and doesn't spin.
 */
export function parseWheelRequest(content, { last = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 2600) return null;
  const text = tidy(raw), safe = wish => wish && !screenInput(raw).length ? wish : null; if (text === "/wheel") return { look: true };
  if (AGAIN.test(text)) return last ? { spin: true } : null;
  const added = ADD.exec(text); if (added) { const items = readList(added[1]) ?? (added[1].split(" ").length < 6 && !NO_CHOICE.test(added[1]) ? [cleanEntry(added[1])] : null); return safe(items && { add: items }); }
  const put = PUT.exec(text); if (put) { const got = readRest(put[1], ""); return safe(got && { spin: true, ...got }); }
  const let_ = LET.exec(text); if (let_) { const got = readRest(let_[1], ""); return safe(got && { spin: true, ...got }); }
  const hit = ASK.exec(text.replace(OCCASION, "$1 with ").replace(ABOUT, "$1 with "));
  if (hit) {
    const [, verb = "", wheel, again, link = "", rest] = hit, named = /^wheel$/i.test(wheel) ? "" : wheel, got = readRest(rest, named); if (!got) return null;
    const full = got.items || got.ready || got.limits, spins = /^(?:spin|turn|roll)$/i.test(verb);
    // "Wheel" alone, "make a wheel" and "I need a wheel" say too little; "roll the wheel" is no order either.
    if (!full && !named && !/^spin$/i.test(verb)) return null;
    // "A wheel of cheese, crackers and wine" is something to eat.
    if (full && !named && (!verb || /^of$/i.test(link) && !/^spin$/i.test(verb))) return null;
    return safe(full ? { spin: true, ...got } : spins ? { spin: true } : again ? null : { look: true });
  }
  for (const form of OTHER) { const said = form.exec(text); if (said) { const got = readRest(said[1] ?? said[2], "", JOINS.other); return safe(got && { spin: true, ...got }); } }
  return null;
}

const HER = "(?:them|everybody|everyone|every one|all(?: of them)?|all the names|the names|(?:him|her|it))";
/** Words said while the page is open. @returns {{ spin } | { out } | { add } | { back } | wish | null} */
export function hearWheel(content) {
  const text = tidy(content); if (!text || text.length > 300) return null;
  if (/^(?:(?:spin|turn|go|start|again|once more|another one|one more|one more time|next|next one|another)(?: (?:it|the wheel))?(?: (?:again|once more|one more time))?|and again|gira|otra vez|de nuevo|nochmal|noch einmal|dreh(?: noch ?mal)?|encore|tourne|ancora|di nuovo|gire|outra vez)$/i.test(text)) return { spin: true };
  if (new RegExp(`^(?:put|bring|add) ${HER} back(?: (?:on|in|onto the wheel))?$|^(?:start over|everybody back|all back)$`, "i").test(text)) return { back: true };
  const out = /^(?:take|cross|leave) (?:out |off )?(.+?)(?: (?:out|off))?(?: (?:of|from)? ?the wheel)?$|^remove (.+?)(?: from the wheel)?$/i.exec(text), name = out && (out[1] ?? out[2]); if (name && (out[2] || /\b(?:out|off)\b/i.test(text))) return { out: cleanEntry(name) };
  const wish = parseWheelRequest(content, { last: true }); if (wish) return wish;
  const more = /^(?:add|put on) (.+?)$/i.exec(text); return more && !/ (?:to|on|in) (?:the|my|our) /i.test(more[1]) && more[1].split(" ").length < 12 ? { add: readList(more[1]) ?? [cleanEntry(more[1])] } : null;
}

/** "What's on the wheel?", "how many names are on the wheel?", with things on it: what she says, or null. */
export function wheelTold(content, items, listed = names => names.join(", ")) {
  const text = tidy(content); if (!items.length) return null;
  if (/^how many (?:people|names|choices|things|entries|options|slices)?(?: are| is)?(?: there)? ?(?:left )?on the (?:spinning )?wheel$/i.test(text)) return items.length === 1 ? "There is one thing on the wheel." : `There are ${items.length} things on the wheel.`;
  if (!/^(?:what|who)(?:'s| is| are|'re)?(?: all)?(?: there)?(?: left)? on the (?:spinning )?wheel$|^(?:read|tell|list|name)(?: me)? (?:what|who|everything|everyone|everybody|all the names|the names)(?:'s| is| are)? on the (?:spinning )?wheel$/i.test(text)) return null;
  return items.length < 7 ? `On the wheel: ${listed(items)}.` : `There are ${items.length} things on the wheel:\n\n${items.map(item => `- ${item}`).join("\n")}`;
}
/** "Take pizza off the wheel" names the wheel itself, so it needs no word about it before. */
export const offWheel = content => { const wish = /\bwheel\b/i.test(content) ? hearWheel(content) : null; return wish?.out ? wish : null; };

/** "Change sushi to ramen", with sushi on the wheel: { items, was, now }, or null. */
export function swapOnWheel(content, items) {
  const hit = /^(?:change|replace|swap|switch) (?:the )?(.{1,60}?) (?:to|with|for|into) (.{1,60})$/i.exec(tidy(content)), at = hit ? items.findIndex(item => item.toLowerCase() === hit[1].toLowerCase()) : -1, now = hit && cleanEntry(hit[2]);
  return at >= 0 && now ? { items: items.map((item, n) => n === at ? now : item), was: items[at], now } : null;
}

export const wheelAnswer = ({ limits, look, add, out, back, missing }, count = 0) => limits ? `Up to ${MOST} choices fit on the wheel.`
  : missing ? `“${missing}” is not on the wheel.` : look || count < 2 ? "Here is the wheel. Write what goes on it, one to a line, and press Spin."
    : out ? "It is off the wheel now." : back ? "Everyone is back on the wheel." : add ? "It is on the wheel now." : "The wheel is turning.";
/** Written in the chat once it stands still. @param names those it stopped at, in order  @param listed(names) "Anna and Ben" */
export const stoppedAt = (names, listed) => `The wheel stopped at ${listed(names)}.`;
