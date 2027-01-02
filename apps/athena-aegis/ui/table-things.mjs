/**
 * TABLE-THINGS-1: a table in an answer, easier to take in. What the rows are about has its picture where most
 * of them have one, and amounts of one kind have a bar under them, all from the same start at nothing, so that
 * the longer one is the larger one. The words and numbers stay as she wrote them.
 */
import { RegExp } from "./kept-pattern.mjs";
const WORLDS = "mercury venus earth mars jupiter saturn uranus neptune pluto moon sun".split(" ");
const BEASTS = "airplane bear bee butterfly cat cow crocodile dog dolphin elephant frog giraffe hedgehog helicopter jellyfish kangaroo lion mosquito octopus owl penguin pig rabbit sailboat snail speedboat tiger train violin whale zebra".split(" ");
const LAST = new RegExp(`(?:^|\\s)(${BEASTS.join("|")})s?$`, "i");
/** The picture of what a row is about, or "". @param thing finds it among what the app knows */
export function rowThing(words, thing) {
  const name = String(words ?? "").trim(), world = name.toLowerCase().replace(/^the /, "").replace(/^(?:planet|dwarf planet) /, ""); if (!name || name.length > 40) return "";
  if (WORLDS.includes(world)) return `./assets/worlds/${world}.webp`;
  const beast = LAST.exec(name)?.[1].toLowerCase(); return beast ? `./assets/toys/${beast}.webp` : thing(name) || "";
}
// "$1,200.50", "95 mg", "~45%". What stands before and after the digits has to be the same in every row.
const AMOUNT = /^[~≈]?\s?([$€£¥]?)\s?(\d[\d.,\u00a0\u202f ]*)\s?(%|°[CF]?|€|\$|£|¥|[a-zA-Zµ]{1,3}[²³]?)?$/;
/** 1,200.50 and 1.200,50 and 1 200. A lone mark before three digits parts thousands. */
export function amountOf(text) {
  const found = AMOUNT.exec(String(text ?? "").trim()); if (!found) return null; let digits = found[2].replace(/[\s\u00a0\u202f]/g, ""); const mark = Math.max(digits.lastIndexOf(","), digits.lastIndexOf("."));
  if (mark >= 0) { const both = digits.includes(",") && digits.includes("."), many = digits.split(digits[mark]).length > 2, tail = digits.length - mark - 1; digits = (both ? true : !many && tail !== 3) ? `${digits.slice(0, mark).replace(/[.,]/g, "")}.${digits.slice(mark + 1)}` : digits.replace(/[.,]/g, ""); }
  const value = Number(digits); return Number.isFinite(value) ? { value, unit: `${found[1]}|${found[3] ?? ""}`, plain: !found[1] && !found[3] && /^\d+$/.test(found[2].trim()) } : null;
}
// Years, places in an order, rooms and steps are numbers, but not amounts.
const NO_AMOUNT = /\b(?:years?|born|founded|since|built|released?|rank|place|position|no|nr|number|step|page|room|day|week|chapter|code|zip|age|grade|level|jahr|platz|seite|tag|ano|année|anno|rang|puesto|°)\b|#/i;
/** How long the bar of each row is, from 0 to 1, or null when a column holds no amounts of one kind. */
export function barsOf(head, cells) {
  if (cells.length < 2 || NO_AMOUNT.test(head)) return null; const all = cells.map(amountOf); if (all.some(one => !one || one.unit !== all[0].unit || /°/.test(one.unit))) return null;
  const values = all.map(one => one.value), most = Math.max(...values), least = Math.min(...values); if (!(most > 0) || least / most > .92) return null;
  if (all.every(one => one.plain)) { if (values.every(value => value >= 1000 && value <= 2100)) return null; if (values.length > 2 && values.every((value, at) => value === values[0] + at)) return null; }
  return values.map(value => value / most);
}
/** @param how.thing from the words of a row to its picture  @param how.show puts that picture on a cell */
export function dressTables(node, { thing, show }) {
  for (const table of node.querySelectorAll(".md-table>table")) {
    const rows = [...table.querySelectorAll("tbody>tr")], heads = [...table.querySelectorAll("thead th")]; if (rows.length < 2 || rows.length > 40) continue;
    const firsts = rows.map(row => row.children[0]), things = firsts.map(cell => rowThing(cell?.textContent, thing)), known = things.filter(Boolean);
    if (known.length >= 2 && known.length >= rows.length * .6 && new Set(known).size > known.length / 2) { table.dataset.things = "true"; firsts.forEach((cell, at) => things[at] && show(cell, cell.textContent, things[at])); }
    heads.forEach((head, col) => { if (!col || !head.classList.contains("md-number")) return; const bars = barsOf(head.textContent, rows.map(row => row.children[col]?.textContent)); if (bars) bars.forEach((part, at) => { const cell = rows[at].children[col]; cell.classList.add("table-bar"); cell.style.setProperty("--part", part.toFixed(3)); }); });
  }
}
