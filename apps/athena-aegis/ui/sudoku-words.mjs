/**
 * SUDOKU-1: a hint in words. Whole sentences with only numbers put into them,
 * so each can be translated (ui/lang).
 */
import { colOf, rowOf } from "./sudoku-logic.mjs";

const kind = house => house < 9 ? 0 : house < 18 ? 1 : 2, nr = house => house % 9 + 1;
/** Where to look, without the answer. */
export function whereToLook(hint) {
  if (hint.kind === "wrong") return "One number is not right yet. It is lit up.";
  if (hint.kind === "last") return "Look at the lit square. Which numbers can still go there?";
  const { number, house } = hint; return [`Look at row ${nr(house)}. Where can the ${number} go?`, `Look at column ${nr(house)}. Where can the ${number} go?`, `Look at box ${nr(house)}. Where can the ${number} go?`][kind(house)];
}
function because(step) {
  const { house, number: n, numbers: [a, b, c] = [] } = step, h = nr(house ?? 0), at = kind(house ?? 0);
  if (step.kind === "cross") {
    const o = nr(step.other);
    if (at === 2) return kind(step.other) === 0 ? `In box ${h}, the ${n} must be in row ${o}, so it goes nowhere else in that row.` : `In box ${h}, the ${n} must be in column ${o}, so it goes nowhere else in that column.`;
    return at === 0 ? `In row ${h}, the ${n} must be in box ${o}, so it goes nowhere else in that box.` : `In column ${h}, the ${n} must be in box ${o}, so it goes nowhere else in that box.`;
  }
  if (step.kind === "set" && c) return [`In row ${h}, three squares share ${a}, ${b} and ${c}, so no other square there can have them.`, `In column ${h}, three squares share ${a}, ${b} and ${c}, so no other square there can have them.`, `In box ${h}, three squares share ${a}, ${b} and ${c}, so no other square there can have them.`][at];
  if (step.kind === "set") return [`In row ${h}, two squares can only be ${a} or ${b}, so no other square there can have them.`, `In column ${h}, two squares can only be ${a} or ${b}, so no other square there can have them.`, `In box ${h}, two squares can only be ${a} or ${b}, so no other square there can have them.`][at];
  if (step.kind === "pair") return [`In row ${h}, ${a} and ${b} fit only in the same two squares, so nothing else goes there.`, `In column ${h}, ${a} and ${b} fit only in the same two squares, so nothing else goes there.`, `In box ${h}, ${a} and ${b} fit only in the same two squares, so nothing else goes there.`][at];
  const [one, two] = step.houses.map(nr), [three, four] = step.others.map(nr);
  return step.houses[0] < 9 ? `In rows ${one} and ${two}, the ${n} fits only in columns ${three} and ${four}, so it goes nowhere else in those columns.` : `In columns ${one} and ${two}, the ${n} fits only in rows ${three} and ${four}, so it goes nowhere else in those rows.`;
}
/** The reason, with the answer. A step the app has no reason for (there is none today) still says only what is true. */
export function why(hint) {
  const { number, house } = hint;
  if (hint.kind === "wrong") return `I took out the ${number}. It belongs somewhere else.`;
  const last = hint.kind === "last" ? `Row ${rowOf(hint.at) + 1}, column ${colOf(hint.at) + 1} can only be ${number}.${hint.first.length ? "" : " All the other numbers are already in its row, column or box."}` : [`In row ${nr(house)}, the ${number} fits in only one place.`, `In column ${nr(house)}, the ${number} fits in only one place.`, `In box ${nr(house)}, the ${number} fits in only one place.`][kind(house)];
  return [...hint.first.map(because), last].join(" ");
}
