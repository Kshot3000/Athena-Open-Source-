/**
 * One press takes back what her last answer changed on her calendar. Only the
 * entries of that change go back: what the owner did in between stays. Pure.
 */

/** What a change took away and brought, of two lists of frozen rows with an `id`. */
export const difference = (before, after) => ({ gone: before.filter(row => !after.includes(row)), came: after.filter(row => !before.includes(row)).map(row => row.id) });
/** The list as it was before that change. */
export const restored = (rows, { gone, came }) => [...rows.filter(row => !came.includes(row.id) && !gone.some(old => old.id === row.id)), ...gone];

const FIRST = "(?:(?:no|nope|oh|oops|wait|sorry|actually|ok|okay|please)[,.]? +)*", IT = "(?:it|that|this)";
const BACK = new RegExp(`^${FIRST}(?:undo(?: ${IT})?|never ?mind|nvm|i changed my mind|(?:put|bring|change|move|take|switch|get) ${IT} back(?: again| on(?: (?:my |the )?calendar)?)?)$`, "i");
const KEEP = new RegExp(`^${FIRST}(?:keep ${IT}|don'?t (?:cancel|delete|remove) ${IT}|leave ${IT}(?: on)?)$`, "i"), OFF = new RegExp(`^${FIRST}take ${IT} off(?: again)?(?: (?:my |the )?calendar)?$`, "i");
/** Whether these words take back her last change. `kind` is "add", "move" or "drop". */
export function asksBack(text, kind) {
  const said = String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!\s]+$/, "").replace(/,? (?:please|thanks|thank you)$/i, "");
  return BACK.test(said) || kind === "drop" && KEEP.test(said) || kind === "add" && OFF.test(said);
}
export const BACK_LABEL = { add: "Take it off", move: "Change it back", drop: "Put it back" };
