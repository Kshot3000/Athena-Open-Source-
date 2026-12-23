/**
 * SHEET-SHAPE-1: the columns of the spreadsheets people ask for most.
 *
 * Left to choose, the small model turned a camping list on its side (one
 * column for the tent, one for the stove) and filled it with figures nobody
 * had given. The app knows what such a sheet looks like, so her model only
 * writes the rows. Columns in `blank` are the owner's to fill in.
 */
const SHAPES = [
  // A comparison has the things to compare across the top, and a plan of a trip is no packing list.
  [/\b(?:compar\w+|versus|vs\.?|pros and cons)\b/i, null],
  [/\bbudget\b/i, { columns: ["Category", "Planned", "Actual", "Left"], blank: ["Planned", "Actual"], formula: "Left = Planned - Actual", about: "one kind of cost" }],
  [/\b(?:expenses?|spending|what (?:i|we) spend|receipts|mileage)\b/i, { columns: ["Date", "What for", "Category", "Amount"], blank: ["Date", "Amount"], about: "one usual expense" }],
  [/\b(?:itinerary|day by day|daily plan|trip plan|travel plan|schedule for (?:a|our|my|the) trip)\b/i, { columns: ["Day", "Where", "What to do", "Booked"], blank: ["Booked"], about: "one day" }],
  [/\b(?:meal|menu|dinner) ?(?:plan\w*|prep)?\b(?=.*\b(?:plan\w*|week|prep|menu)\b)/i, { columns: ["Day", "Breakfast", "Lunch", "Dinner"], blank: [], about: "one day of the week" }],
  [/\b(?:work ?outs?|exercis\w+|gym|training|lifting|fitness)\b/i, { columns: ["Day", "Exercise", "Sets", "Reps", "Weight", "Done"], blank: ["Weight", "Done"], about: "one exercise on one day" }],
  [/\b(?:chores?|cleaning|housework)\b/i, { columns: ["Chore", "Who", "How often", "Done"], blank: ["Who", "Done"], about: "one job in the house" }],
  [/\b(?:guests?|rsvps?|invite(?:es)?|attendees|seating)\b/i, { columns: ["Guest", "Coming", "How many", "Food needs"], blank: ["Coming", "How many", "Food needs"], about: "one guest. Write Guest 1, Guest 2 and so on where no name was given" }],
  [/\b(?:grocer\w+|shopping|to buy|supplies|materials|parts list|party)\b/i, { columns: ["Item", "Quantity", "Price each", "Cost"], blank: ["Price each"], formula: "Cost = Quantity * Price each", about: "one thing to buy" }],
  [/\b(?:pack(?:ing)?|camping|hik(?:e|ing)|backpacking|trip|travel\w*|vacation|holiday|gear)\b/i, { columns: ["Item", "What it is for", "How many", "Packed"], blank: ["Packed"], about: "one thing to take along" }],
  [/\b(?:inventory|stock ?take|what (?:i|we) own|belongings|collection)\b/i, { columns: ["Item", "Where", "How many", "Worth"], blank: ["Where", "How many", "Worth"], about: "one thing" }],
];
/** { columns, blank, about, formula? } for a request, or null when her model should choose. */
export function sheetShape(brief) {
  const said = String(brief ?? "").replace(/[’]/g, "'");
  // Whoever names columns gets those.
  if (/\bcolumns?\b|\bwith (?:\w+, )+(?:and )?\w+\b/i.test(said)) return null;
  return SHAPES.find(([words]) => words.test(said))?.[1] ?? null;
}
/** Is the sheet the way it was asked for, and not on its side? */
export const hasShape = (sheet, shape) => !shape || shape.columns.filter(name => sheet.rows[0].some(cell => cell.trim().toLowerCase() === name.toLowerCase())).length >= shape.columns.length - 1;
/** Drops a row she wrote twice, and empties the owner's columns, except where the owner's own words fill them. */
export function leaveBlank(sheet, shape, said) {
  if (!shape) return sheet;
  const own = sheet.rows[0].map(name => shape.blank.some(each => each.toLowerCase() === name.trim().toLowerCase())), words = ` ${String(said).toLowerCase().replace(/[^\p{L}\p{N}.]+/gu, " ")} `;
  const seen = new Set(), rows = sheet.rows.filter(row => { const key = row.slice(0, 2).join("|").toLowerCase(); return !seen.has(key) && seen.add(key); });
  return { ...sheet, rows: rows.map((row, r) => row.map((cell, c) => r && own[c] && cell && !words.includes(` ${cell.toLowerCase().trim()} `) ? "" : cell)) };
}
