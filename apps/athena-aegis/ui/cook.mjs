/**
 * COOK-1: a recipe as something to do. Pure logic: what is a recipe and what
 * stands in it, what each step needs and how long it takes, and what somebody
 * with flour on their hands says to get on.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isGrocery } from "./list-aisles.mjs";
import { capital, flat, noAmount, stems } from "./list-words.mjs";
import { SPAN, spanMs } from "./reminder-times.mjs";
import { scaleRecipe, servingsOf } from "./recipe-scale.mjs";

const LIMIT = { needs: 60, steps: 60, step: 230, title: 60 };
const bare = line => flat(String(line).replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/(\*\*|__|`|~~)/g, "").replace(/(^|\s)[*_](\S[^*_]*)[*_](?=\s|$|[,.:;])/g, "$1$2"));
const NEEDS = /^(?:(?:the |all |main |your )?ingredients?\b|what you(?:'ll| will)? need\b|you(?:'ll| will)? need\b|shopping list\b)/i;
const HOW = /^(?:(?:cooking |step[- ]by[- ]step |baking )?(?:instructions?|directions?|method|procedure|steps?|preparation)\b(?! \d)|how to (?:make|cook|prepare|bake)\b|to (?:make|cook)\b|let's cook\b)/i;
const AFTER = /^(?:(?:pro |chef's |helpful |cooking |quick |extra )?tips?\b|notes?\b|serving (?:suggestions?|ideas)\b|to serve\b|storage\b|storing\b|leftovers\b|variations?\b|nutrition|substitut|equipment\b|why\b|make[- ]ahead\b|enjoy\b|optional\b|safety\b)/i;
// PLAIN-RECIPE-1, found on a real PC: her model writes a whole recipe without one mark, "Ingredients" alone on its
// line and "1 cup flour" without a bullet. Such a heading is the whole line, never the beginning of a sentence.
const MARKLESS = /^(?:(?:the |all )?ingredients?(?: list)?|what you(?:'ll| will)? need|(?:cooking |step[- ]by[- ]step |baking )?(?:instructions|directions|method|procedure|steps|preparation)|how to (?:make|cook|prepare|bake) (?:it|them)|(?:pro |chef's |helpful |cooking |quick )?tips?|notes?|storage|variations?|nutrition(?: facts)?|serving suggestions?)$/i;
// The same headings in the languages of her menus. A recipe that has both needs no English word in it.
const NEEDS_TOO = /^(?:zutaten|ingredientes|ingrédients|ingredienti)(?![\p{L}])/iu, HOW_TOO = /^(?:zubereitung|anleitung|so geht(?:'|’)?s|schritte|preparación|elaboración|instrucciones|pasos|préparation|étapes|procedimento|preparazione|istruzioni|passaggi|modo de preparo|preparo|instruções|passos)(?![\p{L}])/iu;
const COOKING = /\b(?:preheat|bake|boil|simmer|roast|fry|saut[eé]|stir|whisk|mix|chop|slice|dice|season|drain|melt|heat|grill|brown|knead|pour|combine|marinate|layer|sprinkle|cook|serve|chill|beat|fold|toss|spread|cover|rest|glaze|brush|shake|muddle|strain|garnish|blend)\b/i;

/** A long step is two things to do. It is cut between sentences, never inside one. */
function pieces(text) {
  if (text.length <= LIMIT.step) return [text];
  const out = []; for (const sentence of text.split(/(?<=[.!?])\s+(?=[\p{Lu}\d"“(])/u)) { const last = out.at(-1); if (last && last.length + sentence.length < LIMIT.step * .75) out[out.length - 1] = `${last} ${sentence}`; else out.push(sentence); }
  return out;
}
const closed = text => /[.!?:)]$/.test(text) ? text : `${text}.`;
const titled = words => capital(flat(words.replace(/[,(:–-]*\s*\b(?:serves|makes|feeds)\b.*$/i, "").replace(/^(?:recipe(?: for)?|how to (?:make|cook|bake|prepare)|dish)\s*:?\s+/i, "").replace(/^(?:an? |the |some )(?=\S)/i, "").replace(/\s*[([].*$/, "").replace(/\s+(?:recipe|for (?:\d+|two|four|six|one)(?: people)?)\b.*$/i, "").replace(/[:.!?]+$/, "")));
/** "1 cup flour", "Pinch of salt", "Butter": a line of the shopping, though no bullet stands before it. */
const isPlainNeed = words => /^(?:\d|[½⅓⅔¼¾⅕⅙⅛⅜⅝⅞]|(?:an?|one|two|three|four|half|some|(?:a )?(?:pinch|dash|handful|splash|knob|drizzle)) )/i.test(words) || isGrocery(noAmount(words)) || /\b(?:to taste|optional|for (?:serving|garnish|frying))\b/i.test(words);
/** "How do I make lasagna for 6" is about lasagna. */
export function dishOf(ask) {
  const said = flat(ask).replace(/[?.!]+$/, ""), m = /\b(?:recipe (?:for|of)|how (?:do|can|should|would) (?:i|you|we) (?:make|cook|bake|prepare|roast|grill|fry|glaze)|how to (?:make|cook|bake|prepare|roast|grill|fry|glaze)|(?:cook|bake|make|prepare)) (.{3,60})$/i.exec(said) ?? /^(?:(?:an? |the |give me |i need |i want |some |easy |simple |quick |good |best |your )+)?(.{3,50}?) recipe\b/i.exec(said);
  const dish = m && titled(m[1].replace(/\s+(?:for (?:\d+|two|three|four|five|six|eight|ten|christmas|dinner|lunch|tonight|the|my|a)\b.*|from scratch.*|with me.*|step by step.*|tonight|today|in (?:the|an|a|my) .*|together|please)$/i, ""));
  return dish && dish.length <= LIMIT.title ? dish : "";
}

/**
 * The recipe in a text, or null when there is none.
 * @param {string} text an answer of hers, or something the owner pasted
 * @param {string} ask what was asked, for its name and how many it serves
 * @param {{ needs: string[], serves: number|null }|null} instead the ingredients for more or fewer people, worked out by the app
 * @returns {{ title: string, serves: number|null, needs: string[], steps: { name: string, text: string, uses: string[], times: { label: string, ms: number }[] }[] } | null}
 */
export function readRecipe(text, ask = "", instead = null) {
  const needs = [], loose = [], groups = { how: [], other: [] }; let part = "", name = "", title = "", open = null, foreign = false;
  const step = (on, words, lead = "") => { on.push(open = { name: lead, text: words }); };
  // An older answer in the chat may still hold salt by the cup: the kitchen never cooks from that.
  for (const line of soundAmounts(text).split(/\r?\n/)) {
    if (!line.trim()) { continue; }
    const bullet = /^(\s*)[-*•+]\s+(?:\[[ xX]\]\s*)?(.+)$/.exec(line), numbered = !bullet && /^\s*(?:#+\s*)?(?:\*\*)?(?:step\s+)?(\d{1,2})[.):]\s*(.+)$/i.exec(line), alone = !bullet && !numbered && /^\s*(?:#+\s*)?(?:\*\*)?step\s+\d{1,2}(?:\*\*)?:?\s*$/i.test(line);
    const words = bare(bullet?.[2] ?? numbered?.[2] ?? line.replace(/^\s*#+\s*/, "")); if (!words && !alone) continue;
    const heading = !bullet && (/^\s*#/.test(line) || /^\s*\*\*[^*]+\*\*:?\s*$/.test(line) || !numbered && (/:\s*$/.test(line) && words.length < 60 || MARKLESS.test(words)));
    if (heading && !numbered && !alone) {
      const label = words.replace(/:$/, "");
      if (NEEDS.test(label) || NEEDS_TOO.test(label)) { part = "needs"; name = ""; foreign ||= NEEDS_TOO.test(label); } else if (HOW.test(label) || HOW_TOO.test(label)) { part = "how"; name = ""; } else if (AFTER.test(label)) part = "after";
      else if (!title && !needs.length && !groups.how.length && part === "") title = titled(label); else name = label;
      open = null; continue;
    }
    if (part === "after") continue;
    // "Ingredients: 2 eggs, 1 cup of milk" in one line.
    if (part === "" && /^ingredients?\s*:\s*\S/i.test(words)) { needs.push(...words.replace(/^[^:]*:\s*/, "").split(/\s*[,;]\s*/).filter(Boolean)); continue; }
    // Its name, on a line of its own at the top.
    if (part === "" && !title && !bullet && !numbered && !loose.length && words.length <= LIMIT.title && !/(?<!\bserves (?:\d+|\w+))[.!?:,]$|^(?:serves|makes|yields?|servings?|prep|cook|total|sure|here|of course|certainly)\b/i.test(words)) { title = titled(words); continue; }
    if (part === "needs") { if (bullet || numbered || words.length <= 60 && !/[.!?]$/.test(words) && !/^(?:serves|makes|yields?|servings?|prep|cook|total|(?:for|you|this|these|here|if) )/i.test(words) && isPlainNeed(words)) needs.push(words.replace(/[.;,]$/, "").replace(/^optional\s*:\s*(.+)$/i, "$1 (optional)")); else if (needs.length && COOKING.test(words) && words.length > 40) { part = "how"; step(groups.how, words); } continue; }
    const on = part === "how" ? groups.how : groups.other;
    if (alone) { step(on, "", ""); open.gathers = true; continue; }
    if (numbered) {
      const led = /^\s*(?:#+\s*)?(?:\*\*)?(?:step\s+)?\d{1,2}[.):]\s*\*{0,2}([^*:]{2,60}?)(?::\*\*|\*\*:?|:)\s+(.+)$/i.exec(line);
      // "### 1. Make the sauce" only names what follows.
      if (heading) { step(on, "", words.replace(/:$/, "")); open.gathers = true; } else if (led) step(on, bare(led[2]), bare(led[1])); else step(on, words, "");
      continue;
    }
    if (bullet) {
      if (open && (open.gathers || bullet[1].length || !open.text)) { open.text = flat(`${open.text && closed(open.text)} ${words}`); continue; }
      if (part === "how") { const led = /^([^:.]{3,40}):\s+(.{12,})$/.exec(words); step(on, led?.[2] ?? words, led?.[1] ?? name); } else loose.push(words.replace(/[.;,]$/, ""));
      continue;
    }
    if (open && (part === "how" || !open.text)) { if (open.gathers || /^\s/.test(line) || !open.text) { open.text = flat(`${open.text && closed(open.text)} ${words}`); continue; } }
    if (part === "how" && COOKING.test(words)) step(on, words, name);
  }
  if (!needs.length && loose.length > 1 && loose.filter(each => isGrocery(noAmount(each))).length * 2 >= loose.length) needs.push(...loose);
  const people = foreign ? Number(/(\d{1,2}) (?:person(?:en|as|nes|e)|portion(?:en|s)|porciones|raciones|porzioni|pessoas|porções)(?![\p{L}])/iu.exec(text)?.[1]) || null : servingsOf(text, ask);
  const written = (groups.how.length > 1 ? groups.how : needs.length ? groups.other.length ? groups.other : groups.how : []).filter(each => each.text || each.name);
  const seen = new Set(), things = (instead?.needs ?? needs).filter(each => !seen.has(each.toLowerCase()) && seen.add(each.toLowerCase())).slice(0, LIMIT.needs);
  if (written.length < 2 || things.length < 2 || !foreign && (written.filter(each => COOKING.test(`${each.name} ${each.text}`)).length * 2 < written.length || things.filter(each => isGrocery(noAmount(each))).length * 3 < things.length)) return null;
  const used = new Set(), steps = written.flatMap(each => pieces(closed(each.text || each.name)).map((words, at) => ({ name: each.text && !same(each.name, words) && !at ? each.name : "", text: words }))).slice(0, LIMIT.steps)
    .map(each => ({ ...each, uses: usedIn(each.text, things, used, foreign), times: timesIn(each.text), ...(instead && datedIn(each.text, needs) ? { dated: true } : {}) }));
  const unsaid = foreign ? [] : unsaidIn(steps.map(each => each.text).join(" "), things);
  return { title: title && title.length <= LIMIT.title ? title : dishOf(ask) || "Your recipe", serves: instead ? instead.serves : people, needs: things, steps, ...(unsaid.length ? { unsaid } : {}), ...(instead ? { from: people } : {}), ...(foreign ? { foreign } : {}) };
}
/** Whether a step names an amount of the list it was written with: "Add 2 cups of flour", where there are now 4. */
function datedIn(text, needs) {
  const said = ` ${flat(text).toLowerCase()} `;
  return needs.some(need => { const amount = /^[\d.,/ \u00bc-\u00be\u2150-\u215e–-]*[\d\u00bc-\u00be\u2150-\u215e] ?\p{L}+/u.exec(flat(need).toLowerCase())?.[0], thing = wordsOf(need).at(-1); return !!amount && !!thing && new RegExp(`(?<![\\d/.,\u00bc-\u00be\u2150-\u215e]\\s?)${amount.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(said) && stems(said).includes(thing); });
}
/**
 * KITCHEN-SIZE-1: the open recipe for more or fewer people. The app multiplies the amounts it was written with, so
 * doubling and halving again ends where it began. The steps stay as they are; one that names an old amount says so.
 * @param {object} recipe from readRecipe @param {object} asked from asksForSize
 * @returns {{ recipe: object, words: string } | null} null: her model is asked
 */
export function resized(recipe, asked) {
  const first = recipe.first ?? { needs: recipe.needs, serves: recipe.serves }, by = recipe.by ?? 1, serves = first.serves;
  if (asked.people && !serves) return { recipe, words: "This recipe does not say how many it is for. Say “double it” or “halve it”." };
  const target = asked.first ? 1 : asked.people ? asked.people / serves : by * asked.by[0] / asked.by[1], people = serves ? serves * target : null, whole = !people || Math.abs(people - Math.round(people)) < 1e-6;
  const now = people && whole ? Math.round(people) : null, count = now === 1 ? "1 person" : `${now} people`;
  if (Math.abs(target - by) < 1e-6) return { recipe, words: now ? `These amounts are for ${count}.` : "These are the amounts it was written with." };
  if (target > 60 || target < 1 / 60) return null;
  let needs = first.needs, tips = "";
  if (Math.abs(target - 1) > 1e-6) {
    const made = scaleRecipe(`Ingredients\n${first.needs.map(need => `- ${flat(need)}`).join("\n")}`, "", { by: [target, 1], words: "that is" }); if (!made) return null;
    needs = [...made.matchAll(/^[-*•] (.+)$/gm)].map(m => m[1]); if (needs.length !== first.needs.length) return null;
    tips = [/(?:One egg is|For part of an egg)[^.]*\./, /Use a (?:smaller|bigger) pan[^.]*\./].map(part => part.exec(made)?.[0]).filter(Boolean).join(" ");
  }
  const used = new Set(), from = recipe.from ?? serves, written = recipe.from && recipe.from !== serves;
  const steps = recipe.steps.map(({ dated, ...each }) => ({ ...each, uses: usedIn(each.text, needs, used, recipe.foreign), ...((written || needs !== first.needs) && (dated || datedIn(each.text, first.needs)) ? { dated: true } : {}) }));
  const next = { ...recipe, needs, steps, serves: now, first, by: target }; if (from) next.from = from;
  return { recipe: next, words: flat(`${now ? `Now for ${count}.` : target === 1 ? "These are the amounts it was written with." : target === 2 ? "Twice the amounts." : target === 3 ? "Three times the amounts." : target === .5 ? "Half the amounts." : "The amounts are changed."} ${tips}`) };
}
// "Preheat oven: Preheat the oven to 375°F" says it twice.
const same = (name, words) => { const said = stems(words); return !name || stems(name).every(word => said.slice(0, 9).includes(word)); };

/**
 * The newest recipe among these messages. Amounts she worked out for other
 * numbers of people afterwards (recipe-scale.mjs) take the place of its own.
 * @param {{ role: string, content: string, source?: string }[]} messages
 * @param {{ dish?: string, only?: boolean }} want `only` the last answer may be it
 */
export function recipeAmong(messages, { dish = "", only = false } = {}) {
  let instead = null;
  for (let at = messages.length - 1, seen = 0; at >= 0 && seen < 40; at--, seen++) {
    const { role, content, source } = messages[at]; if (only && role === "user") continue;
    if (source === "exact" && !instead) { const needs = [...content.matchAll(/^[-*•] (.+)$/gm)].map(m => m[1]), people = /^For (\d+) (?:person|people) instead/.exec(content); if (needs.length > 2) { instead = { needs, serves: people ? Number(people[1]) : null }; continue; } }
    if (role === "assistant" && source || !MAYBE.test(content)) { if (only && role === "assistant" && source !== "cook") return null; continue; }
    const recipe = readRecipe(content, role === "assistant" ? messages[at - 1]?.content : "", instead);
    if (recipe && (!dish || fitsDish(recipe.title, dish))) return recipe;
    if (only) return null;
  }
  return null;
}
const MAYBE = /^\s*(?:[-*•+]|\d+[.)])\s/m;
/** "Pancakes" is "Fluffy buttermilk pancakes", and "banana bread" isn't "Garlic bread". */
export function fitsDish(title, dish) { const has = stems(title), wants = stems(dish).filter(word => !KIND.has(word)); return wants.length > 0 && wants.every(word => has.includes(word)); }

// ── What a step needs ─────────────────────────────────────────
const KIND = new Set(stems("large medium small fresh dried ground unsalted salted all-purpose allpurpose purpose boneless skinless skin-on kosher extra virgin extra-virgin grated minced chopped sliced diced shredded whole can cans canned low sodium reduced-sodium cold warm hot room temperature softened melted ripe raw frozen plain clove cloves pinch dash bunch stick sprig sprigs heavy light finely roughly thinly more plus taste optional about pound cup"));
const HAS_AMOUNT = /[\d¼-¾⅐-⅞]|^(?:a|an|one|two|three|four|half) /i;
const wordsOf = need => { const all = stems(noAmount(need.replace(/\s*\([^)]*\)/g, ""))); const own = all.filter(word => !KIND.has(word)); return own.length ? own : all; };
// "1 Tasse Milch, lauwarm", "10 g de beurre": what it is comes last.
const lastOf = need => stems(need.replace(/\([^)]*\)|,.*$/g, "")).slice(-1);
/** The ingredients with an amount that a step is the first to use. `used` keeps what earlier steps took. */
function usedIn(text, needs, used, foreign = false) {
  const said = stems(text), taken = new Set(), hits = new Set(), list = needs.map((need, at) => ({ need, at, words: foreign ? lastOf(need) : wordsOf(need) })).filter(each => each.words.length).sort((a, b) => b.words.length - a.words.length);
  for (const { at, words } of list) for (let from = 0; from + words.length <= said.length; from++) if (words.every((word, i) => said[from + i] === word && !taken.has(from + i))) { words.forEach((_, i) => taken.add(from + i)); hits.add(at); }
  // "The chicken" is the chicken thighs, as long as no other thing could be meant.
  for (const { at, words } of list) if (!hits.has(at)) for (const word of new Set([words.at(-1), words[0]])) {
    if (word === "bak" || !isGrocery(word) || list.some(other => other.at !== at && other.words.includes(word))) continue;
    const from = said.findIndex((each, i) => each === word && !taken.has(i)); if (from >= 0) { taken.add(from); hits.add(at); break; }
  }
  return [...hits].sort((a, b) => a - b).filter(at => HAS_AMOUNT.test(needs[at]) && !used.has(at) && used.add(at)).map(at => needs[at]).filter(need => !text.toLowerCase().includes(need.toLowerCase().split(",")[0]));
}
// "Mix the dry ingredients", "add the vegetables", "season it": things without their own names.
const TOGETHER = /\b(?:ingredients?|everything|the (?:rest|others)|remaining|toppings?|garnish\w*|season\w*|spices?|herbs?|marinade|dressing|sauce|filling|glaze|frosting|icing|syrup|vegetables?|veggies|greens|meat|fish|seafood|pasta|noodles|cheeses?|beans|fruits?|berries|nuts|bread|buns?|rolls?|tortillas?|broth|stock|alcohol|wine|dough|crust)\b/gi;
const NOT_NEEDED = /\b(?:optional|to taste|for (?:serving|garnish\w*|dusting|greasing|frying|the pan|brushing|topping|decorat\w*)|to serve|as needed|if (?:you like|desired))\b/i;
/**
 * What the list asks for and no step uses: her small model forgets the sugar now
 * and then. Said only when it is sure, so a step that puts things together under
 * another name ("the vegetables") ends the search.
 */
function unsaidIn(text, needs) {
  const said = new Set(stems(text)), known = new Set(needs.flatMap(need => stems(need)));
  if ((text.match(TOGETHER) ?? []).some(word => !stems(word).every(each => known.has(each)))) return [];
  const missing = needs.filter(need => HAS_AMOUNT.test(need) && !NOT_NEEDED.test(need) && isGrocery(noAmount(need)) && !wordsOf(need).filter(word => word !== "bak").some(word => said.has(word)));
  return missing.length > 3 ? [] : missing.map(need => noAmount(need.replace(/\s*\([^)]*\)|,.*$/g, "")).trim()).filter(Boolean);
}
/** How much of it, in the words of the recipe: "butter" is "2 tbsp unsalted butter, melted". */
export function amountOf(what, needs) {
  const asked = stems(what).filter(word => !KIND.has(word)); if (!asked.length) return [];
  const whole = needs.filter(need => { const words = stems(need); return asked.every(word => words.includes(word)); });
  return whole.length ? whole : needs.filter(need => asked.includes(wordsOf(need).at(-1)));
}

// ── How long a step takes ─────────────────────────────────────
const RANGE = new RegExp(`(?:(\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)\\s*(?:-|–|—|to|or)\\s*)?(${SPAN})`, "gi"), NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
// "10 Minuten", "2 a 3 minutos", "1 Stunde".
const OTHERS = [[/(\d) ?(?:bis|à|a) ?(?=\d)/g, "$1 to "], [/(\d ?)(?:minuten|minutos?|minut[io])(?![\p{L}])/giu, "$1minutes"], [/(\d ?)(?:stunden?|horas?|heures?|or[ae])(?![\p{L}])/giu, "$1hours"], [/(\d ?)(?:sekunden?|segundos?|secondes?|second[io])(?![\p{L}])/giu, "$1seconds"]];
export function timesIn(text) {
  const out = [], said = OTHERS.reduce((all, [from, to]) => all.replace(from, to), String(text)).replace(/(\d) ?(?:½|1\/2)/g, "$1.5").replace(/(\d) ?(?:¼|1\/4)/g, "$1.25").replace(/½|1\/2/g, "0.5");
  for (const m of said.matchAll(RANGE)) {
    const before = said.slice(0, m.index).toLowerCase(), unit = /(sec|min|hour|hr|day|week)/i.exec(m[2])?.[1].toLowerCase(); if (!unit || unit === "day" || unit === "week") continue;
    // "Every 10 minutes", "the last 10 minutes", "10 minutes before it is done" are not a time to wait. "Rest for 2 minutes before serving" is.
    if (/\b(?:every|last|final|first|within|than|another day|up to \d+ days?|total(?: time)?:?)\s*$/.test(before) || /^\s*(?:ahead|earlier|per pound|a pound|per kg|old)\b/i.test(said.slice(m.index + m[0].length)) || !/\bfor\s*(?:about |at least |another )?$/.test(before) && /^\s*before\b/i.test(said.slice(m.index + m[0].length))) continue;
    const low = m[1] && (NUMBERS.includes(m[1].toLowerCase()) ? NUMBERS.indexOf(m[1].toLowerCase()) : Number(m[1])), ms = low ? low * ({ sec: 1000, min: 60_000 }[unit] ?? 3_600_000) : spanMs(m[2]);
    if (ms >= 15_000 && ms <= 24 * 3_600_000 && !out.some(each => each.ms === ms)) out.push({ label: flat(m[0]), ms });
  }
  return out.slice(0, 3);
}
/** "20:00", "1:05:00" */
export function clock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), two = n => String(n).padStart(2, "0"); return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}
const DOING = { bake: "baking", simmer: "simmering", boil: "boiling", roast: "roasting", rest: "resting", cool: "cooling", chill: "chilling", fry: "frying", cook: "cooking", marinate: "marinating", rise: "rising", brown: "browning", sear: "searing", steam: "steaming", grill: "grilling", toast: "toasting", knead: "kneading", soak: "soaking", broil: "broiling", stand: "standing", proof: "proofing" };
/** What a timer is for: "pasta" in "Boil the pasta for 9 minutes", "simmering" where more than one thing is in the pot. */
export function timerName(step, needs, label = "", title = "") {
  const at = Math.max(0, step.text.indexOf(label)), from = Math.max(step.text.lastIndexOf(". ", at), step.text.lastIndexOf("; ", at), step.text.lastIndexOf(", then ", at)) + 1, said = step.text.slice(from, at + label.length), foods = new Map(), own = new Set([...needs.map(need => wordsOf(need).at(-1)).filter(word => word && isGrocery(word)), stems(title).at(-1)]);
  for (const word of said.match(/\p{L}+/gu) ?? []) { const key = stems(word)[0]; if (own.has(key) && !/^(?:water|salt|pepper|oil|butt)/.test(key)) foods.set(key, word.toLowerCase()); }
  if (foods.size === 1) return [...foods.values()][0];
  const verb = [...said.matchAll(new RegExp(`\\b(${Object.keys(DOING).join("|")})\\b`, "gi"))].at(-1)?.[1].toLowerCase(); return verb ? DOING[verb] : "cooking";
}

// ── What is said with floury hands ────────────────────────────
const plain = text => flat(text).replace(/[’]/g, "'").toLowerCase().replace(/[?.!,\s]+$/, "").replace(/^(?:(?:hey|hi|ok|okay|alright|all right|right|so|um|uh|well|great|perfect|good|thanks|thank you|now|athena|please)[, ]+)+(?=\S)/, "").replace(/^(?:can|could|will|would) you (?:please )?/, "").replace(/(?<!^(?:what|and|then)),? (?:please|now|athena|for me|then)$/, "").replace(/[?.!,\s]+$/, "");
const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
const number = word => COUNT[word] ?? Number(word);
// "How many grams is 2 cups of flour" and "how many tablespoons in a cup" ask for a sum, not for what the recipe says.
const CONVERTS = /\d|\b(?:in|per) (?:a|an|one|each)\b|\b(?:is|are|equals?|makes?) (?:a|an|one)\b/;
const WORDS = [
  // The few that matter most, in the languages of her menus.
  [/^(?:weiter|(?:der )?nächste(?:r)? schritt|siguiente(?: paso)?|(?:el )?siguiente paso|próximo(?: passo)?|suivant|(?:l')?étape suivante|avanti|prossimo(?: passo)?|continua|continuer)$/, () => ({ do: "next" })],
  [/^(?:zurück|atrás|(?:paso )?anterior|retour|(?:étape )?précédente?|indietro|voltar|passo anterior)$/, () => ({ do: "back" })],
  [/^(?:noch ?mal|wiederhole(?:n)?|otra vez|repite|encore(?: une fois)?|répète|ancora|ripeti|de novo|repita|repete)$/, () => ({ do: "again", aloud: true })],
  [/^(?:(?:die )?zutaten|(?:l[oa]s |os )?ingredientes|(?:les )?ingrédients|(?:gli )?ingredienti)$/, () => ({ do: "needs" })],
  [/^(?:(?:starte? (?:den )?timer|timer starten)|(?:inicia|pon) el temporizador|(?:lance|démarre) le minuteur|avvia il timer|inicia o (?:timer|temporizador))$/, () => ({ do: "timer" })],
  [/^(?:(?:go to |on to |to |what(?:'s| is) |show me |read (?:me )?)?(?:the )?next(?: step| one| bit)?|next,? next|go on|carry on|continue|keep going|move on|what(?:'s| is)? next|what (?:do i do |comes |do we do )?(?:now|next|after that)|then what|and then|and now|done(?: with (?:that|this))?|(?:i(?:'m| am)|we(?:'re| are)|that(?:'s| is)|it(?:'s| is)) (?:done|ready|finished)(?: with (?:that|this))?|finished|ready|got it|i (?:did|have done) (?:it|that|this)|i(?:'ve| have) (?:done|finished) (?:it|that|this)|did (?:it|that)|check|skip(?: (?:it|this|that|ahead|(?:this|that) (?:step|one|bit)))?)$/, () => ({ do: "next" })],
  [/^(?:(?:go )?back(?: (?:one|a)(?: step)?| up)?|(?:go (?:back )?to |show me |read (?:me )?)?(?:the )?(?:previous|last|step before)(?: step| one)?|one (?:step )?back|what was (?:the )?(?:last|previous) (?:step|one))$/, () => ({ do: "back" })],
  [/^(?:(?:say|read)(?: me)? (?:it|that|this|the step)(?: to me)?(?: again| one more time| once more)?|(?:repeat|again|once more|one more time|come again|pardon(?: me)?|sorry|what|huh|what was that|what did you say|say again)(?: (?:it|that|this|the step))?|read (?:it |that |this )?(?:out loud|aloud)|what (?:do i|am i supposed to|should i) do(?: here)?|i didn't (?:hear|get|catch) (?:that|you|it))$/, m => ({ do: "again", aloud: /^(?:say|read|repeat|again|once more|one more time|come again|pardon|sorry|what$|huh|what was|what did|i didn't)/.test(m[0]) })],
  [/^(?:(?:what|which) step (?:am i|are we|is (?:this|that|it))(?: (?:on|at|in))?|where (?:am i|are we|were we|was i)(?: (?:now|at|up to))?|what step(?: is (?:this|that|it))?)$/, () => ({ do: "where" })],
  // Her reading along, by asking.
  [/^(?:(?:start |keep )reading(?: (?:aloud|out loud|along|to me|the steps(?: (?:aloud|out loud|to me))?))?|read (?:along|to me|(?:them|the steps|every step|each step|every one|everything|it all|them all)(?: (?:aloud|out loud|to me))?)(?: (?:from now on|each time|every time))?|(?:turn |switch )?(?:the |your )?voice on|turn (?:the |your )?voice on|turn on (?:the |your )?voice)$/, () => ({ do: "voice", on: true })],
  [/^(?:stop reading(?: (?:aloud|out loud|along|to me|it|them|the steps))*|(?:don't|do not|no need to) read(?: (?:it|them|that|the steps|everything))?(?: (?:aloud|out loud|to me))?|(?:be |stay |keep )?quiet|stop (?:talking|speaking)|shut up|shush|hush|sh+|mute|silence|silent|no voice|(?:turn |switch )?(?:the |your )?voice off|turn off (?:the |your )?voice)$/, () => ({ do: "voice", on: false })],
  [/^(?:start over|start again|(?:go )?(?:back )?to the (?:start|beginning|top)|from the (?:start|beginning|top))$/, () => ({ do: "to", at: 1 })],
  [/^(?:go (?:back )?to |jump to |show me |read (?:me )?|what(?:'s| is) )?(?:the )?(?:step (?:number )?(\w+)|(first|second|third|fourth|fifth) step)$/, m => { const at = number(m[1] ?? m[2]); return at > 0 ? { do: "to", at } : null; }],
  [/^(?:show(?: me)?|read(?: me)?|go (?:back )?to|what are|list|see|open)(?: (?:the|all the|my))? (?:ingredients|ingredient list|things i need)(?: again)?$|^(?:the )?ingredients$|^what (?:do i need|goes in(?:to)? (?:it|this|that))(?: for (?:this|it|that))?$/, () => ({ do: "needs" })],
  [new RegExp(`^(?:(?:start|set|begin|run|put on|give me|make)(?: me)?(?: up)? )?(?:the |a |an |my |that |this )?(?:(${SPAN})[ -]timer|timer(?: (?:for|to|of|on) (${SPAN}))?)(?: for (?:the |my )?(.{2,30}))?$`, "i"), m => ({ do: "timer", ...(m[1] ?? m[2] ? { ms: spanMs(m[1] ?? m[2]) } : {}), ...(m[3] ? { name: m[3] } : {}) })],
  [/^(?:start|set|begin|run) (?:the |a |my )?timer for (?:the |my )?([a-z][a-z' -]{1,28})$/, m => ({ do: "timer", name: m[1] })],
  [/^(?:time (?:it|this|that)|start (?:it|timing|the clock|the time|counting))$/, () => ({ do: "timer" })],
  [/^(?:how (?:long|much (?:time|longer)|many minutes)(?: (?:is|are|do i have|have i got|does it have|until|till))?(?: (?:left|to go|more|still|remaining|it's done|it is done|the timer))*(?: (?:on|for|in) (?:the |my )?(?:timer|it|that|.{3,25}))?|(?:how much )?time left|(?:check|what(?:'s| is)(?: on| left on)?|how(?:'s| is)|show me) (?:the |my )?timers?)$/, m => ({ do: "left", timer: /\b(?:timers?|left|to go|remaining|longer|more|still|until|till|time)\b/.test(m[0]) })],
  [new RegExp(`^(?:give (?:it|me|them|that) |add |i need |(?:it|they) needs? |leave (?:it|them)(?: in)?(?: for)? |another |for another )?(?:another |about |maybe )?(\\d{1,2}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|couple(?: of)?|a couple(?: of)?|a few) (?:more )?min(?:ute)?s?(?: more| longer| to (?:it|the timer))?$`), m => ({ do: "more", ms: ({ a: 1, an: 1, fifteen: 15, twenty: 20, "a few": 3 }[m[1]] ?? (/couple/.test(m[1]) ? 2 : number(m[1]))) * 60_000 })],
  [/^(?:(?:stop|cancel|end|kill|clear|turn off|switch off|silence|mute|shut off|delete)(?: (?:the|that|this|my))?(?: .{2,20})? ?(?:timers?|alarm|ringing|beeping|bell|noise))$/, () => ({ do: "quiet" })],
  [/^how (?:much|many)(?: of (?:the )?)? ?(.{2,40}?)(?: (?:do (?:i|we) (?:need|use|put|add|want)|does (?:it|this|that) (?:need|take|say)|should (?:i|we) (?:use|put|add|take)|(?:goes|go) in|was (?:it|that)|is (?:it|that|there)|did (?:it|you) say))?(?: (?:in|into|for|to)(?: (?:it|this|that|here|there|the .{3,20}))?)?(?: again)?$/, m => CONVERTS.test(m[1]) ? null : ({ do: "amount", what: m[1] })],
  [/^(?:wait|hold on|hang on|one (?:moment|second|minute|sec)|just a (?:moment|second|minute|sec)|give me a (?:moment|second|minute|sec)|not yet|pause|stop)$/, () => ({ do: "wait" })],
  [/^(?:(?:stop|finish|end|quit|exit|leave|close)(?: the)? (?:cooking|recipe|cook mode|kitchen|this (?:recipe|view|window))|(?:i(?:'m| am)|we(?:'re| are)) (?:done|finished) cooking|(?:close|exit|quit)(?: (?:it|this))?)$/, () => ({ do: "close" })],
];
/** An order while she cooks along, or null: a question for her, or talk in the kitchen. */
export function cookWords(text) {
  const said = plain(text); if (!said || said.length > 90) return null;
  for (const [pattern, make] of WORDS) { const m = pattern.exec(said), order = m && make(m); if (order) return order; }
  return null;
}
// "Did you feed the dog?", "Honey, are you coming?", "Who wants juice?"
const FAMILY = /^(?:(?:\p{L}+, )?(?:did|have|has|are|were|is|does) (?:you|he|she|they|we|mom|mommy|mama|dad|daddy|papa|grandma|grandpa|any(?:one|body)|every(?:one|body)|some(?:one|body))\b|(?:\p{L}+, )?(?:who(?:'s|se)?|where(?:'s| is| are)) |(?:\p{L}+, )?(?:do|would|will) (?:you|they) (?:want|like|need|have|come|help)\b)/u;
/** With the microphone open she hears the whole kitchen. This is meant for her. */
export function isForHer(text) {
  const said = flat(text).replace(/[’]/g, "'").toLowerCase();
  if (!/\bathena\b/.test(said) && FAMILY.test(said)) return false;
  return /\bathena\b/.test(said) || /\?\s*$/.test(said) || /^(?:(?:so|and|but|um|uh|ok|okay|well|hey|wait)[, ]+)*(?:what|how|can i|can we|can you|could|should|is it|is this|is that|are the|do i|do we|does|did i|why|when|where do|which|will it|would|i (?:don't|do not|didn't) have|i(?:'ve| have) (?:no|run out)|i(?:'m| am) (?:out of|missing)|i ran out|i (?:forgot|burned|burnt|added|put|used|spilled) |(?:it|this|that|they|the \w+)(?:'s| is| are|'re| looks?| smells?| tastes?| won't| isn't| aren't) |help\b|tell me|explain|convert)/.test(said);
}

// ── What the recipe itself answers ────────────────────────────
// KITCHEN-KNOWS-1: "how long do I cook them", "how hot", "how many steps are left" and "what goes in now"
// stand in the recipe. She answers those at once and in its own words; her model is asked the rest.
const ASKS_TIME = /^(?:and |so |but )?(?:for )?how (?:long|many (?:minutes|mins|hours|seconds)|much time)\b/, WHOLE_TIME = /\b(?:in total|altogether|all together|start to finish|whole (?:thing|recipe|dish|meal)|everything|overall|total|until (?:we|i) (?:can )?eat|(?:does|will|would|should) (?:it|this|that|the recipe|all (?:of )?(?:this|that)) (?:all )?take)\b/;
const NO_WORD = new Set(stems("how long many much minutes mins minute hours hour seconds time do does did should would will shall can could must i we you it they them this that these those there here now then again need needs have has had get got let leave keep stay go goes put take takes is are was be been am step for each every per about around roughly exactly more longer still supposed again please say said recipe one ones thing things stuff"));
const ASKS_HEAT = /^(?:and |so |but )?(?:(?:what|which)(?:'s| is| was)? (?:the )?(?:(?:oven |pan |stove |burner |cooking |baking |right )?(?:temperature|temp|heat|setting|flame)|oven|degrees)\b|how (?:hot|high|warm)\b|(?:what|which|how) (?:do|should|must) (?:i|we) (?:set|turn|heat|preheat|put) (?:the |my )?(?:oven|stove|burner|heat|pan|hob|flame)\b|(?:at )?what (?:temperature|temp|heat|degrees)\b|how many degrees\b)/;
const WARMTH = /(?<![\d.,/])\d{2,3} ?(?:°|º|degrees?)(?: ?(?:[FC]\b|[Ff]ahrenheit|[Cc]elsius))?(?: ?\((?:about )?\d{2,3} ?(?:°|º)? ?[FC]?\))?|(?<![\d.,/])\d{3} ?[FC]\b/g, FLAME = /\b(?:(?:very |medium[- ])?(?:low|high)|medium(?:[- ](?:low|high))?|gentle|moderate)(?:(?: to |[- ])(?:low|medium|high|medium[- ](?:low|high)))? heat\b|\bgas mark \d\b|\b(?:a |the )?(?:rolling |gentle |bare |low |full )?(?:boil|simmer)\b(?=[.,;]|$)/gi;
const INSIDE = /\b(?:internal|inside|in the middle|in the cent(?:er|re)|thermometer|registers?|reads?|reaches|core)\b/i;
const ASKS_LEFT = /^(?:and |so |but )?(?:how many more steps(?: (?:are|is))?(?: (?:left|to go|remaining|still|are there|after (?:this|that)(?: one)?))*|how many steps(?: (?:are|is))?(?: (?:left|to go|remaining|more|still|after (?:this|that)(?: one)?))+|how (?:much|many)(?: more)?(?: (?:is|are))? (?:left|to go|remaining)|how (?:much|many) more|how far (?:along )?(?:am i|are we)|(?:am i|are we) (?:almost|nearly|about|close to) (?:done|finished|there|ready|through)|is (?:this|that) the (?:last|final) (?:step|one)|what(?:'s| is) left(?: to do)?|(?:are there|is there) (?:many )?more(?: steps)?)$/, ASKS_COUNT = /^(?:and |so |but )?how many steps(?: (?:are there|is it|in total|in all|altogether|does (?:it|this|that|the recipe) have|has (?:it|this) got|are in (?:it|this|the recipe)))*$/;
const ASKS_USES = /^(?:and |so |but )?(?:(?:what|which)(?: (?:ingredients?|things?))? (?:do (?:i|we) (?:need|use|add|put in|want)|goes in|go in|am i adding|are we adding|comes in|should (?:i|we) (?:add|use|put in))(?: (?:now|here|next|first|for (?:this|that)(?: (?:step|one|part|bit))?|(?:in|at|on|to) (?:this|that)(?: (?:step|one|part|bit|point|stage))?|right now))+|(?:what|which) (?:ingredients?|things?)(?: (?:now|here|for (?:this|that)(?: (?:step|one))?|(?:in|at) this step))+|what(?:'s| is| are)(?: the)? (?:ingredients? )?(?:for|in) (?:this|that) step|what do (?:i|we) (?:add|put in)(?: (?:now|here|next))?)$/;
const ASKS_PEOPLE = /^(?:and |so |but )?(?:how many(?: (?:people|persons|servings|portions|of us))? (?:does|will|would|can|is|are) (?:it|this|that|the recipe|these amounts|those amounts)(?: (?:serve|feed|for|enough for|make for))?|how many (?:servings|portions|people)(?: (?:is (?:it|this|that)(?: for)?|does (?:it|this|that) (?:make|serve|feed|give)|are (?:there|these)))?|(?:for )?how many (?:people )?is (?:it|this|that|the recipe)(?: for)?|who is (?:it|this) for)$/;
const said = text => flat(text).replace(/[’]/g, "'").toLowerCase().replace(/[?.!,\s]+$/, "").replace(/^(?:(?:hey|hi|ok|okay|alright|so|um|uh|well|now|athena|please|wait|sorry)[, ]+)+(?=\S)/, "").replace(/,? (?:please|athena|again|exactly)$/, "");
const listed = things => things.length > 1 ? `${things.slice(0, -1).join(", ")} and ${things.at(-1)}` : things[0] ?? "";
/** The heat a step names, in its own words: "375°F", "medium-high heat". Never the warmth inside the meat. */
function heatIn(text) {
  const found = [];
  for (const m of text.matchAll(WARMTH)) { const from = Math.max(text.lastIndexOf(". ", m.index), text.lastIndexOf("; ", m.index)) + 1, to = text.indexOf(". ", m.index); if (!INSIDE.test(text.slice(from, to < 0 ? text.length : to))) found.push({ at: m.index, words: m[0], kind: "oven" }); }
  for (const m of text.matchAll(FLAME)) found.push({ at: m.index, words: m[0].replace(/^(?:a|the) /i, ""), kind: "flame" });
  return found.toSorted((a, b) => a.at - b.at);
}
/**
 * The answer that stands in the recipe, or "" when it says nothing sure: then her model is asked.
 * @param {string} question
 * @param {{ serves: number|null, needs: string[], steps: { text: string, uses: string[], times: { label: string, ms: number }[] }[] }} recipe
 * @param {number} at 0 before the first step, one past the last when all is done
 */
export function fromRecipe(question, recipe, at) {
  const ask = said(question), steps = recipe?.steps ?? [], last = steps.length, here = steps[at - 1]; if (!ask || ask.length > 90 || !last) return "";
  const where = (i, words) => i + 1 === at ? `${capital(words)}.` : `Step ${i + 1}: ${words}.`;
  if (ASKS_COUNT.test(ask)) return `This recipe has ${last} steps.`;
  if (ASKS_LEFT.test(ask)) return !at ? `This recipe has ${last} steps.` : at > last ? "Every step is done." : at === last ? "This is the last step." : last - at === 1 ? "One more step after this one." : `${last - at} more steps after this one.`;
  if (ASKS_PEOPLE.test(ask)) return !recipe.serves ? "" : recipe.serves === 1 ? "These amounts are for 1 person." : `These amounts are for ${recipe.serves} people.`;
  if (ASKS_USES.test(ask)) return here?.uses.length ? `${capital(listed(here.uses))}.` : "";
  if (ASKS_TIME.test(ask)) {
    if (WHOLE_TIME.test(ask)) return "";
    const timed = steps.map((each, i) => ({ i, words: new Set(stems(each.text)), times: each.times.filter(time => each.text.includes(time.label)) })).filter(each => each.times.length), named = stems(ask).filter(word => !NO_WORD.has(word));
    // "On each side" is answered only by a step that says so: two steps may each cook one side.
    const sides = /\b(?:each|per|a|both|either) sides?\b/, fits = timed.filter(each => named.every(word => each.words.has(word)) && (!sides.test(ask) || sides.test(steps[each.i].text.toLowerCase()))), mine = fits.find(each => each.i + 1 === at), tell = each => where(each.i, each.times.map(time => time.label).join(", then "));
    if (mine) return tell(mine);
    return named.length && fits.length && fits.length <= 2 ? fits.map(tell).join(" ") : "";
  }
  if (ASKS_HEAT.test(ask)) {
    if (/\b(?:done|cooked|safe|inside|internal|middle|meat|chicken|turkey|beef|pork|fish|salmon|burgers?|steaks?|eggs?|water|milk|butter|oil be)\b/.test(ask)) return "";
    // "What temperature" at the roasting step is the oven's, beside the pan it is the flame's.
    const OVEN = /\b(?:oven|bak\w+|roast\w*|degrees|broil\w*)\b/, STOVE = /\b(?:pan|stove|burner|flame|skillet|griddle|hob|pot|heat|high|fry\w*|fried|sear\w*|saut\w+|simmer\w*|boil\w*|stir\w*)\b/, doing = here?.text.toLowerCase() ?? "";
    const want = OVEN.test(ask) ? "oven" : STOVE.test(ask) ? "flame" : OVEN.test(doing) ? "oven" : STOVE.test(doing) ? "flame" : /\btemp/.test(ask) && steps.some(each => heatIn(each.text).some(heat => heat.kind === "oven")) ? "oven" : "";
    // This step first, then the ones before it from the nearest, then what comes.
    const order = [at - 1, ...Array.from({ length: Math.max(0, at - 1) }, (_, i) => at - 2 - i), ...Array.from({ length: last - Math.max(0, at) }, (_, i) => Math.max(0, at) + i)].filter(i => i >= 0 && i < last);
    for (const i of order) { const found = heatIn(steps[i].text).filter(each => !want || each.kind === want); if (found.length) return found.length > 3 ? "" : where(i, found.map(each => each.words).join(", then ")); }
  }
  return "";
}

/**
 * COOK-CHAT-1: the same questions in the chat, with the kitchen closed: "how many eggs", "how many people is that for".
 * `size` is what somebody's own question must name word for word, or "how much milk does a baby need" would get the pancakes' milk.
 * @returns {string} "" when her model is asked
 */
export function recipeSays(question, recipe) {
  const words = plain(question); if (!recipe || !words || words.length > 60) return "";
  const known = fromRecipe(words, recipe, 0); if (known) return known;
  const order = cookWords(words), what = order?.do === "amount" ? stems(order.what) : [];
  if (what.length) return !/^(?:is|are|was|were|does|do)\b/.test(order.what) && what.length < 4 && recipe.needs.some(need => { const has = stems(need); return what.every(word => has.includes(word)); }) ? `${amountOf(order.what, recipe.needs).join(", and ")}.` : "";
  if (order?.do === "needs") return `${recipe.needs.join(", ")}.`;
  return "";
}

// ── Asking for it ─────────────────────────────────────────────
// "Then cook it with me" was no order for the kitchen on a real PC: "then" was missing here, and her model answered instead.
const LEAD = "(?:(?:hey|hi|ok|okay|so|great|perfect|nice|yes|yeah|athena|please|now|alright|cool|thanks|thank you|good|sounds good|and|then|well|awesome|wonderful|lovely)[,.! ]+)*(?:(?:can|could|will|would) (?:you|we) (?:please )?)?(?:(?:let's|lets|let us|shall we|i want to|i wanna|i'd like to|i(?:'m| am) (?:going to|gonna|ready to)|ready to|time to|help me(?: to)?|please|start) )?";
const IT = "(?:it|this|that|them|this one|that one|(?:this|that|the|your|my) (?:recipe|dish|meal|dinner|one)(?: here| above| below)?)", WITH = "(?:with me|with you|together|along with me|step by step|now|then|tonight|today|please|right now|hands ?free)";
// Words that mean cooking whatever was said before, and words that only do right after a recipe.
const SURE = [new RegExp(`^${LEAD}cook(?:ing)?(?: ${IT})?(?: ${WITH})*$`, "i"), /^(?:(?:open|start|turn on|go into|show me|show|enter) )?(?:the )?(?:cook(?:ing)?|kitchen) (?:mode|view|with me|screen|along|helper)$/i, new RegExp(`^${LEAD}(?:walk|guide|talk|take|lead) me through (?:the |this |that )?(?:recipe|cooking(?: it| this| that)?|cooking steps)(?: ${WITH})*$`, "i")];
const ALONG = /^(?:koch(?:e)?|cocina|cuisine|cucina|cozinhe) (.{2,50}) (?:mit mir|conmigo|avec moi|con me|comigo)$/i, THAT = /^(?:das|es|dies(?:es)?|esto|eso|ça|cela|questo|quello|isso|isto)$/i;
const LOOSE = [new RegExp(`^${LEAD}(?:make|making|bake|baking|prepare|do) ${IT}(?: ${WITH})*$`, "i"), new RegExp(`^${LEAD}(?:walk|guide|talk|take|lead) me through (?:it|this|that|the steps)(?: ${WITH})*$`, "i"), /^(?:(?:ok|okay|great|yes)[, ]+)?(?:one step at a time|step by step|read me the steps)(?: please)?$/i];
const DISH = [new RegExp(`^${LEAD}(cook|bake|make|prepare|roast|grill) (.{3,60}?) (?:with me|together(?: with me)?|along with me|step by step(?: with me)?|hands ?free)(?: ${WITH})*$`, "i"), new RegExp(`^${LEAD}(?:walk|guide|talk|take|lead) me through (cooking|baking|making|preparing|roasting|grilling) (.{3,60}?)(?: ${WITH})*$`, "i")];
const MADE = /\b(?:soups?|stews?|pies?|cakes?|cupcakes|pancakes?|waffles?|crepes?|lasagn[ae]|pasta|spaghetti|risotto|curry|chil[il]i?|tacos?|burritos?|enchiladas?|quesadillas?|omelett?e?s?|frittata|quiche|pizzas?|burgers?|meatballs?|meatloaf|casserole|salads?|sandwich(?:es)?|stir[- ]fry|fried rice|roast|gravy|stuffing|dressing|sauce|salsa|guacamole|hummus|bread|rolls|biscuits|muffins?|cookies|brownies|fudge|pudding|custard|cheesecake|frosting|icing|dinner|breakfast|lunch|brunch|supper|dessert|gumbo|jambalaya|chowder|ramen|sushi|dumplings|pierogi|gnocchi|paella|falafel|kebabs?|ribs|brisket|wings|fries|mashed potatoes|mac and cheese|eggnog|latkes|tamales|scones|shakshuka|gazpacho|pesto|schnitzel|goulash|alfredo|carbonara|chicken parm|scampi|pad thai|masala|biryani|samosas?|gyros?|tzatziki|queso|fajitas?|carnitas|birria|pozole|ziti|[eé]touff[eé]e|grits|coleslaw|calzones?|churros?|buttercream|caramels?|tiramisu|cr[eè]me br[uû]l[eé]e|flan|smoothies?|milkshakes?|cold brew|margaritas?|mojitos?|old fashioned|sangria|stroganoff|wellington|ribeye|pork chops?|tenderloin|onion rings|hash ?browns|tater tots|nuggets|chicken tenders|(?:lo|chow) mein|pho|potstickers|gyoza|wontons?|minestrone|sloppy joes?|hamburgers?|corn ?dogs?|blts?|cheese ?steaks?|vinaigrette|bolognese|hollandaise|b[eé]chamel|kimchi|sauerkraut|applesauce|[ck]risp(?:ies|y) treats|puppy chow|jello shots|bangers|shortbread|gingerbread|snickerdoodles|macaro+ns?|eclairs?|baklava|spaetzle|challah|ratatouille|ravioli|charcuterie|arepas?|empanadas?|ceviche|chimichurri|oxtails?|plantains|fufu|injera)\b/i;
const isDish = words => MADE.test(words) || isGrocery(words);
const FOR_WHAT = / for (?:breakfast|brunch|lunch|dinner|supper|dessert|tonight|us|me|the (?:family|kids))$/i;
/**
 * "Cook this with me", "let's make it", "bake cookies with me".
 * @returns {{ do: "cook", dish?: string, loose?: boolean } | null} `loose` means it only when a recipe was just given
 */
export function parseCookRequest(text) {
  const said = flat(text).replace(/[’]/g, "'").replace(/[?.!\s]+$/, "").replace(FOR_WHAT, ""); if (!said || said.length > 130) return null;
  for (const pattern of DISH) { const m = pattern.exec(said), dish = m && m[2].replace(/^(?:some|an?|the|my|our)\s+/i, "").replace(FOR_WHAT, ""); if (dish && !new RegExp(`^${IT}$`, "i").test(m[2]) && (/^(?:cook|bak|roast|grill)/i.test(m[1]) || isDish(dish))) return { do: "cook", dish }; }
  // What the kitchen itself writes in the chat.
  const typed = /^cook with me: (.{2,120})$/i.exec(said); if (typed) return { do: "cook", dish: typed[1] };
  const along = ALONG.exec(said); if (along) return { do: "cook", ...(THAT.test(along[1]) ? {} : { dish: along[1] }) };
  if (SURE.some(ask => ask.test(said)) && !/^(?:cook|cooking)$/i.test(said)) return { do: "cook" };
  return LOOSE.some(ask => ask.test(said)) ? { do: "cook", loose: true } : null;
}

/** What was named when the kitchen asked "What are we cooking?", or "". */
export function dishSaid(text) {
  const said = flat(text).replace(/[’]/g, "'").replace(/[?.!\s]+$/, ""), dish = parseCookRequest(said)?.dish || dishOf(said);
  if (dish) return dish;
  const bare = said.replace(/^(?:(?:um|uh|ok|okay|well|athena|maybe|hey|hmm)[, ]+)*(?:(?:let's|we're|we are|i'm|i am|i want|i'd like|we want|how about|what about|can we|could we)(?: (?:to|going to|gonna))?(?: (?:make|making|cook|cooking|bake|baking|have|having|do))? ?)?(?:some |an? |the )?/i, "");
  return bare.length > 2 && bare.length <= 50 && !FAMILY.test(said.toLowerCase()) && (isDish(bare) || bare.split(" ").length <= 3) ? bare : "";
}

// ── A recipe worth cooking from ───────────────────────────────
const ASKS = [/\b(?:recipes?|rezept|receta|recette|ricetta|receita)\b/i, /^(?:.{0,24}\b)?how (?:do|can|should|would) (?:i|you|we) (?:make|cook|bake|prepare|roast|grill|fry|glaze|braise|smoke) (.{3,70})$/i, /^(?:.{0,12}\b)?how to (?:make|cook|bake|prepare|roast|grill|fry|glaze|braise) (.{3,70})$/i];
const NOT_ONE = /\b(?:recipes? (?:app|book|box|card|site|website|blog|ideas?|names?)|(?:\d+|some|a few|several|two|three|four|five|other|more) (?:\w+ ){0,3}recipes|recipes(?! for\b)|recipe (?:is|was|says|said|calls|makes|serves|needs)|(?:this|that|my|your|the|her|his|grandma's) recipe|lose|money|disaster|success|save|print|find my|how long|how much|how many|calories|temperature|online|search|website|link|ideas?|what can i (?:make|cook)|something|anything|wine|pie charts?|(?:bread|cake|cookie|pizza) (?:box|stand|topper|jar|cutter|oven)|sandwich board|candles?|soaps?|shampoo|gingerbread house|friends|sense|bed|time for)\b/i;
/** Does this ask for one recipe? Several, or a question about one, is something else. */
export function asksForRecipe(text) {
  const said = flat(text).replace(/[’]/g, "'").replace(/[?.!\s]+$/, ""); if (!said || said.length > 240 || NOT_ONE.test(said)) return false;
  if (ASKS[0].test(said)) return true;
  return ASKS.slice(1).some(ask => { const m = ask.exec(said); return m && isDish(m[1].replace(/\b(?:for|with|in|on) .*$/i, "").replace(/^(?:an?|the|some|my|good|easy|simple|homemade|perfect|fluffy|crispy|quick|classic) /gi, "")); });
}
/**
 * How to write it. Asked for "fluffy pancakes" her small model answers in two
 * sentences without an amount in them. Only her model hears this.
 */
export const RECIPE_WAY = "Write one full recipe for a home kitchen: its name as a heading, how many it serves, then \"Ingredients\" as bullets with an amount for each, then \"Instructions\" as numbered steps. One thing to do in each step, with the heat and the minutes where they matter. Use everything in the list and nothing that is not in it. No tips after it.";
/** `language` is the name of the menus' language, when that is not English. */
export const askForRecipe = (question, language = "") => `${question}\n\n${RECIPE_WAY}${language ? ` Write all of it in ${language}.` : ""}`;

// ── Amounts nobody could eat ─────────────────────────────────
// SOUND-AMOUNTS-1, found on a real PC: her small model wrote a lasagna with "1/2 cup salt" and
// "1/2 cup pepper", in the list and again in the steps. It fills in one amount for every line.
// What is seasoned by the pinch is never measured by the cup: such an amount becomes "to taste",
// which is true, where any figure of the app's own would be a guess.
const AMOUNT = "(?:\\d+(?:\\s+\\d+/\\d+|/\\d+|[.,]\\d+)?\\s*[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛]|an?|one|two|three|four|half an?|a half)", CUPS = "(?:cups?|c\\.)";
const SALT = "(?:(?:kosher|sea|table|fine|coarse|flaky|iodized|seasoned|garlic|onion|celery) )*salt(?!ed|y|[- ](?:free|pork|cod|fish|water|crust|dough))";
const PEPPER = "(?:(?:freshly |fresh )?(?:ground |cracked |coarse(?:ly ground)? )?(?:black |white |cayenne )?pepper)(?!s|corns?|[- ]?(?:jack|sauce|jelly|flakes|strips|rings|relish))";
// A herb counts only dried or ground: a cup of fresh basil is a pesto.
const DRIED = "(?:dried|ground|powdered) (?:oregano|basil|thyme|rosemary|sage|marjoram|parsley|dill|mint|tarragon|ginger|cumin|coriander|cinnamon|nutmeg|cloves|allspice|cardamom|turmeric|mustard|sumac)";
const SPICE = `(?:${DRIED}|cumin|turmeric|nutmeg|allspice|cardamom|cayenne|(?:garlic|onion|mustard|curry) powder|italian seasoning|vanilla (?:extract|essence))`;
// The name ends the thing: "cumin seeds", "pepper relish" and "salt water" are other things.
const NEXT = ["and", "or", "to", "for", "in", "into", "over", "with", "until", "then", "plus"], ENDS = new RegExp(`^[ \\t]*(?:$|[\\n,.;:()]|(?:${NEXT.join("|")})\\b)`);
const BY_THE_CUP = new RegExp(`(?<![\\w/.])(${AMOUNT})[ -]?${CUPS} (?:of )?(?:(${SALT}|${PEPPER})|(${SPICE}))(?![a-z])`, "gi");
// A brine, a cure, a salt crust and play dough do take salt by the cup.
const SALTY = /\b(?:brin(?:e|ed|ing)|cur(?:e|ed|ing)|pickl\w+|ferment\w*|sauerkraut|kimchi|salt[- ]crust\w*|salt[- ]baked|salt dough|play ?dough|preserved|gravlax|corned)\b/i;
const cupsOf = amount => { const said = amount.toLowerCase().trim(), parts = /^(\d+)?\s*(?:(\d+)\/(\d+))?\s*([½¼¾⅓⅔⅛])?$/.exec(said.replace(",", "."));
  if (/^(?:an?|one)$/.test(said)) return 1; if (/half/.test(said)) return 0.5; if (said === "two") return 2; if (said === "three") return 3; if (said === "four") return 4;
  if (/^\d+\.\d+$/.test(said.replace(",", "."))) return Number(said.replace(",", "."));
  return parts ? Number(parts[1] ?? 0) + (parts[2] ? parts[2] / parts[3] : 0) + ({ "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 }[parts[4]] ?? 0) : 1; };
/**
 * A recipe without salt, pepper or dry spices by the cup. Salt and pepper from a quarter cup on,
 * the other spices from half a cup on, become "to taste". Everything else stays as she wrote it,
 * also what rises a dough: "to taste" would be wrong for it, and a figure would be a guess.
 * English only: a recipe in another language is not looked at.
 * While she is still writing (`done` false) an amount at the very end waits for the next letters:
 * "1/2 cup salt" may go on as "salted butter".
 */
export function soundAmounts(text, { done = true } = {}) {
  const recipe = String(text ?? "");
  if (!/cups?\b|\bc\./i.test(recipe)) return recipe;
  const salty = SALTY.test(recipe);
  const sound = recipe.replace(BY_THE_CUP, (all, amount, seasoning, spice, at) => {
    const rest = recipe.slice(at + all.length);
    if (!done && !rest) return all;
    // Half a word at the very end counts when it can still become "and" or "to": the amount is gone a moment sooner.
    const begun = !done && /^[ \t]+([a-z]*)$/i.exec(rest);
    if (begun ? !NEXT.some(word => word.startsWith(begun[1].toLowerCase())) : !ENDS.test(rest)) return all;
    const cups = cupsOf(amount);
    if (seasoning) return cups >= 0.25 && !(salty && /salt/i.test(seasoning)) ? `${seasoning} to taste` : all;
    return cups >= 0.5 ? `${spice} to taste` : all;
  });
  // A line of the list begins with a capital letter, as her other lines do.
  return sound === recipe ? recipe : sound.replace(/^(\s*(?:[-*•]|\d+[.)])\s+(?:\*\*)?)([a-z])(?=[^\n]* to taste)/gm, (all, lead, letter) => lead + letter.toUpperCase());
}

// WHOLE-RECIPE-1, found on a real PC: once in a while her small model lists flour, milk and sugar twice
// and stops there. A list of things and nothing to do with them is no recipe, in any language.
/** True for a list with no step under it: neither a numbered line nor a sentence. */
export function onlyIngredients(text) {
  const lines = String(text ?? "").split("\n").map(line => line.trim()).filter(Boolean);
  const item = line => /^[-*•]\s+\S/.test(line) || /^[\d½¼¾⅓⅔](?![\d.]*[.)]\s)[\d\s/.,½¼¾⅓⅔-]*\p{L}/u.test(line);
  const first = lines.findIndex(item);
  if (first < 0 || lines.filter(item).length < 3) return false;
  return !lines.slice(first).some(line => /^(?:\*\*)?\d+[.)]\s+\S+\s+\S/.test(line) || line.replace(/^[-*•]\s+/, "").split(/\s+/).length > 3 && /[.!。]\**$/.test(line) || /[\u3040-\u30ff\u4e00-\u9fff].{12,}。$/.test(line));
}

// ── A change to the recipe she just wrote ─────────────────────
// RECIPE-CHANGE-1, found on a real PC: after a recipe, "add blueberries" got a sentence or a
// refusal for an answer, and "then cook it with me" opened the recipe without them, because
// the kitchen cooks from the newest answer it can read as a recipe. Asked for the whole recipe
// again, there is one with the change in it.
const OPENS = "(?:(?:ok(?:ay)?|great|nice|perfect|thanks|thank you|actually|oh|and|but|now|then|please)[,.!]? )*", YOU = "(?:can|could|would|will) (?:you|we) (?:please )?";
const THE_DISH = "(?:it|that|this|them|these|those|(?:the|this|that) recipe|the \\w+(?: \\w+)?)";
const KINDS = "vegan|vegetarian|gluten[- ]free|dairy[- ]free|lactose[- ]free|egg[- ]free|nut[- ]free|sugar[- ]free|low[- ]carb|keto|kosher|halal|healthier|lighter|spicier|milder|sweeter|hotter|richer|simpler|easier|quicker|faster|(?:less|more) \\w+";
const NOT_FOOD = "(?!.*\\b(?:list|calendar|cart|reminder|timer|note|notes|journal|memory|chat|word|file|slide|sheet)\\b)", NOT_IT = "(?!(?:it|that|this)$)";
const CHANGE = new RegExp(`^${OPENS}(${YOU})?(?:please |let's |i(?: would|'d) like (?:you )?to |i want (?:you )?to )?(?:${[
  `(?:add|include|put in|throw in|mix in|stir in|fold in) ${NOT_FOOD}${NOT_IT}.{2,60}`,
  `(?:leave out|skip|omit|remove|take out) ${NOT_FOOD}${NOT_IT}.{2,40}`,
  `(?:replace|swap|substitute|exchange) ${NOT_FOOD}.{2,40} (?:with|for|by) .{2,40}`,
  "use .{2,40} instead(?: of .{2,40})?",
  `(?:make|do|write|give me|try) ${THE_DISH}(?: again)?,? (?:(?:but )?with(?:out)?|using|${KINDS})\\b.{0,60}`,
  "(?:with|without) (?!(?:me|you|us|a doubt|pleasure)\\b).{2,40}",
].join("|")})$`, "i");
/** Said after a recipe: is this a change to it? "Add blueberries", "make it vegan", "use honey instead of sugar". */
export function changesRecipe(text) {
  const said = flat(text).replace(/[’]/g, "'").replace(/[.!\s]+$/, "").replace(/,? (?:please|too|as well)$/i, "");
  if (!said || said.length > 140) return false;
  // "Can you add blueberries?" asks for it. Any other question wants an answer, not a recipe.
  const asked = said.endsWith("?"), found = CHANGE.exec(asked ? said.slice(0, -1) : said);
  return !!found && !said.slice(0, -1).includes("?") && (!asked || !!found[1]);
}
/** Only her model hears this. A recipe with the change can be cooked from; a sentence about the change cannot. */
export const RECIPE_AGAIN = "Write the whole recipe again with that change in it, ready to cook from: its name as a heading, how many it serves, then \"Ingredients\" as bullets with an amount for each, then \"Instructions\" as numbered steps. One thing to do in each step, and every ingredient is used in a step. No tips after it.";
export const askForChange = (question, language = "") => `${question}\n\n${RECIPE_AGAIN}${language ? ` Write all of it in ${language}.` : ""}`;
