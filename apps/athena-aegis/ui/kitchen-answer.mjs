// KITCHEN-CARD-1: "chicken was in the fridge 5 days raw, still ok?" is asked
// with the door of the fridge open. What to do with it stands large, with a
// tick or a cross on the food's own picture; raw and cooked stand side by side,
// each with its days; and how long the turkey takes is a figure, not a word in
// the middle of a paragraph.
// Only the look: she says the same words in the same order as before, letter
// for letter, nothing is worked out here, and what fits no form stays as it
// was. The sentences: food-keeps.mjs, cooking-times.mjs, kitchen-real.mjs.
import { RegExp } from "./kept-pattern.mjs";
import { sentences, take } from "./help-answer.mjs";

const part = (kind, text) => ({ kind, text }), full = parts => parts.filter(({ text, cell }) => text || cell), one = form => new RegExp(`^${form}$`, "su");
// Every answer of the kitchen names where its rule is from, or says one of these. Milk for a baby is the CDC's, and so is much that is no food.
const KITCHEN = /US food safety|foodsafety\.gov|USDA's rule|°F \(\d+°C\)|(?:^|[ ,])keeps?(?: about)? \d|Put it in the fridge|, put it in at \d|(?:breast milk|[Ff]ormula)\b.+the CDC\./s;
const SOURCE = /^(?:That is from the US food safety chart(?:, for a fridge at .+)?|The months are from the US food safety chart|That is the US food safety (?:rule|advice)|That is the USDA's rule|That is from the CDC|Times and temperatures are from foodsafety\.gov)\.$/;
const TIME = "\\d+(?: to \\d+)? (?:days?|weeks?|months?)";

// How an answer begins that says what to do: [form, "no" | "yes" | ""], in three parts: before it, the verdict, and what joins it to the rest.
const VERDICTS = [
  ["()(Throw it away|Better not|No(?! more than)|Not yet)(\\. |: )", "no"],
  ["()(Yes, but not in the shell|Yes, that is (?:fine|hot enough)|Yes|(?:It|They) should (?:still )?be fine|It is fine)(\\. |, | (?=if ))", "yes"],
  ["()(No more than two hours)(, )", ""],
  ["(If it (?:was longer than two hours|is something that spoils, such as [^.]+?))(, )(throw it away)(\\. )", "no"],
].map(([form, verdict]) => [new RegExp(`^${form}`, "u"), verdict]);
const EITHER = /^(If it is (?:raw|cooked))(, )(throw it away)(\. )(If it is (?:raw|cooked))(, )(it should still be fine today)(\. )/;
const BOTH = one(`(In the fridge)(, )(raw [a-z ]+?)( keeps )(${TIME})( and )(cooked [a-z ]+?)( )(${TIME})(\\. )(.+)`), KEEPS = one(`(.{3,60}? keeps?)( )(${TIME})( )(in the fridge\\. )(.+)`);
// The power went out: the fridge, a full freezer and a half-full one, each with its hours.
const OUT = one("(Keep the refrigerator and the freezer closed\\.|If the refrigerator stayed closed, the food in it is still safe\\.)( )((?:The refrigerator keeps food safe|It keeps) for about)( )(4 hours)( without power)?(, )(a full freezer for about)( )(48 hours)(,(?: and)? )(a half-full one for about)( )(24 hours)(\\.)");
// What stands before a figure she set in bold.
const BEFORE = [/^(?:An?|The) .{2,70} (?:takes|thaws in)(?: about)? $/, /^[\d.½ a-z]{3,40} of [a-z ]+ thaw in about $/, /^To eat at .{4,9}, put it in at $/, /^Count $/, /^A [a-z ]{4,14} steak is about $/, /^Bake (?:it|them whole) at $/, /^.{3,110}\bkeeps?(?: about)? $/];
const FIGURE = /^(?:\d|an? hour|[¼½¾])/;

// Raw and cooked have pictures of their own.
const MEATS = [[/(?:chicken|turkey|poultry|duck)/, "food/chicken", "dishes/roast"], [/ground/, "food/mince", "dishes/burger"], [/shrimp/, "food/shrimp", "plan/plate"], [/fish/, "food/fish", "dishes/fish"], [/./, "food/steak", "dishes/steak"]];
const meat = (words, cooked) => MEATS.find(([form]) => form.test(words))[cooked ? 2 : 1];

/** The rest of a paragraph: what she says, and below it where that is from. */
function rest(text) {
  const all = sentences(text), last = all.at(-1) ?? "";
  if (!SOURCE.test(last.trim())) return [part("rest", text)];
  const before = all.slice(0, -1).join(""), gap = /\s*$/u.exec(before)[0]; return full([part("rest", before.slice(0, before.length - gap.length)), part("mark", gap), part("note", last)]);
}
/**
 * A first paragraph as { verdict, parts } or null. A part is { kind, text } or a cell { cell, thing, verdict }. Joined they are the paragraph again.
 * @param {string} text
 * @param {[number, number] | null} strong from where to where its first bold words stand
 * @param {string} whole all she says in this answer
 */
export function readKitchen(text, strong = null, whole = text) {
  if (text.length > 620 || !KITCHEN.test(whole)) return null; let hit = BOTH.exec(text);
  if (hit) { const [, where, a, raw, b, days, c, cooked, d, long, e, more] = hit; return { verdict: "", parts: [part("lead", where), part("mark", a), { cell: [part("lead", raw), part("mark", b), part("most", days)], thing: meat(raw, false) }, part("mark", c), { cell: [part("lead", cooked), part("mark", d), part("most", long)], thing: meat(cooked, true) }, part("mark", e), ...rest(more)] }; }
  if ((hit = OUT.exec(text))) { const cell = (lead, join, most, thing) => ({ cell: [part("lead", lead), part("mark", join), part("most", most)], thing }); return { verdict: "", parts: full([part("head", hit[1]), part("mark", hit[2]), cell(hit[3], hit[4], hit[5], "food/milk"), part("mark", (hit[6] ?? "") + hit[7]), cell(hit[8], hit[9], hit[10], "food/ice"), part("mark", hit[11]), cell(hit[12], hit[13], hit[14], "food/ice"), part("mark", hit[15])]) }; }
  if ((hit = EITHER.exec(text))) {
    const [all, one, a, toss, b, two, c, fine, d] = hit, after = text.slice(all.length), cell = (lead, join, most, verdict) => ({ cell: [part("lead", lead), part("mark", join), part("most", most)], thing: meat(after, /cooked/.test(lead)), verdict });
    return { verdict: "", parts: [cell(one, a, toss, "no"), part("mark", b), cell(two, c, fine, "yes"), part("mark", d), ...rest(after)] };
  }
  for (const [form, verdict] of VERDICTS) {
    if (!(hit = form.exec(text))) continue; const [all, lead, ...found] = hit, [join, most, end] = lead ? found : ["", ...found];
    return { verdict, parts: full([part("lead", lead), part("mark", join), part("most", most), part("mark", end), ...rest(text.slice(all.length))]) };
  }
  if ((hit = KEEPS.exec(text))) return { verdict: "", parts: full([part("lead", hit[1]), part("mark", hit[2]), part("most", hit[3]), part("mark", hit[4]), ...rest(hit[5] + hit[6])]) };
  if (!strong) return null; const lead = text.slice(0, strong[0]), most = text.slice(...strong); if (!FIGURE.test(most) || !BEFORE.some(form => form.test(lead))) return null;
  const after = text.slice(strong[1]), join = /^(?:[.,:]? |\.$)/.exec(after)?.[0] ?? "", clock = /^(\d{1,2}):(\d{2}) [AP]M$/.exec(most);
  return { verdict: "", parts: full([part("lead", lead), part("most", most), part("mark", join), ...rest(after.slice(join.length))]), ...(clock && { clock: [Number(clock[1]) % 12 * 30 + Number(clock[2]) / 2, Number(clock[2]) * 6] }) };
}
/** "14 to 18 pounds: 3¾ to 4¼ hours", one line of a chart, as its parts or null. */
export function readLine(text) {
  const hit = /^(.*?\d+ (?:pounds|ounces))(: )(\d.*?(?:hours?|minutes|days))(?:(, )(or .+ in cold water))?$/u.exec(text);
  return hit && full([part("name", hit[1]), part("mark", hit[2]), part("price", hit[3]), part("mark", hit[4]), part("when", hit[5])]);
}

const CLASS = { mark: "money-mark", lead: "figure-lead", most: "figure-most", rest: "figure-rest", note: "kitchen-note", head: "kitchen-head" };
/**
 * @param {Element} node her answer as it was drawn
 * @param {{ thing: (words: string, cooked: boolean) => string, asked?: () => { text: string } | null, say?: (text: string) => string }} by
 *   the picture of a food, what was asked, and the owner's language: a sentence it has words for is left to it
 * @returns {boolean | "list"} whether it looks different now; "list" where a list below still waits for its pictures
 */
export function dressKitchen(node, { thing, asked = () => null, say = text => text }) {
  const document = node.ownerDocument, first = node.children?.[0]; if (!first || first.tagName !== "P") return false;
  const text = first.textContent, whole = node.textContent; if (!KITCHEN.test(whole) || say(text) !== text) return false;
  const url = name => `url("${name.startsWith("./") ? name : `./assets/${name}.webp`}")`, lay = (block, parts, names = CLASS) => parts.map(({ kind, text }) => take(block, text.length, names[kind] ?? `money-${kind}`));
  let done = false;
  for (const list of node.querySelectorAll(":scope>ul")) {
    const rows = [...list.children].map(item => readLine(item.textContent)); if (rows.length < 2 || rows.includes(null)) continue; done = true;
    list.classList.add("money-list", "kitchen-chart"); rows.forEach((row, at) => { list.children[at].classList.add("money-row"); list.children[at].replaceChildren(...lay(list.children[at], row)); });
  }
  const bold = first.querySelector("strong"), range = bold && document.createRange(); if (range) { range.setStart(first, 0); range.setEndBefore(bold); }
  const from = range?.toString().length ?? 0, read = readKitchen(text, bold && [from, from + bold.textContent.length], whole); if (!read) return done;
  // "Throw it away. Breast milk keeps:" leads to a list, which stays right below its own words.
  const last = read.parts.at(-1), lead = last.kind === "rest" && /:$/.test(last.text) && first.nextElementSibling ? read.parts.pop() : null;
  const most = read.parts.find(({ kind }) => kind === "most")?.text ?? "", cells = read.parts.some(({ cell }) => cell), pieces = read.parts.map(each => {
    if (!each.cell) return lay(first, [each])[0];
    const made = document.createElement("span"); made.className = "kitchen-cell"; made.style.setProperty("--thing", url(each.thing)); if (each.verdict) made.dataset.verdict = each.verdict; made.append(...lay(first, each.cell)); return made;
  });
  if (lead) { const more = document.createElement("p"); more.append(take(first, lead.text.length, "")); first.after(more); }
  first.replaceChildren(...pieces); first.classList.add("figure-card", "kitchen-card"); first.toggleAttribute("data-long", most.length > 20);
  // Beside a longer text the picture stands at its first line, next to the verdict.
  first.toggleAttribute("data-tall", !cells && read.parts.reduce((all, { text }) => all + text.length, 0) > 110);
  if (read.verdict) first.dataset.verdict = read.verdict;
  if (cells) first.dataset.pieces = read.parts.filter(({ cell }) => cell).length === 3 ? "three" : "true";
  else if (read.clock) { const face = document.createElement("span"); face.className = "exact-clock"; face.setAttribute("aria-hidden", "true"); face.style.setProperty("--hour", `${read.clock[0]}deg`); face.style.setProperty("--minute", `${read.clock[1]}deg`); first.prepend(face); }
  else { const cooked = /\b(?:[Cc]ooked|[Ll]eftovers?|takes|[Cc]ount|steak is)\b/.test(text); first.style.setProperty("--thing", url(thing(asked()?.text ?? "", cooked) || thing(text, cooked) || "plan/plate")); }
  // What to keep and what to throw out stands below as a list, with pictures of its own.
  return first.dataset.pieces === "three" ? "list" : true;
}
