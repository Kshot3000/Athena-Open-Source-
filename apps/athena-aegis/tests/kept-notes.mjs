// What an owner asked her to keep since November, for NOTES-REAL-1. Read by notes-real.test.mjs and notes-real-browser.mjs.
/** Tuesday, January 5, 2027, five past ten in the morning. */
export const NOW = new Date(2027, 0, 5, 10, 5);
// Year, month from 0, day, hour, minute, and the note.
const NOTES = [
  [2026, 10, 3, 9, 0, "The gate code is 4411."], [2026, 10, 9, 18, 0, "Jake wears size 9 shoes."], [2026, 10, 12, 10, 0, "The plumber is Dave, 555-0142."],
  [2026, 10, 20, 20, 0, "The wifi password at the cabin is bluebird42."], [2026, 10, 26, 12, 0, "Anna is allergic to walnuts."], [2026, 11, 1, 19, 0, "Mom wants a blue scarf for Christmas."],
  [2026, 11, 3, 8, 0, "The spare key is under the blue flower pot."], [2026, 11, 5, 15, 0, "Living room paint is Sherwin Williams Sea Salt."], [2026, 11, 7, 7, 0, "My locker number is 212."],
  [2026, 11, 10, 17, 0, "The car needs oil, 5W-30."], [2026, 11, 12, 11, 0, "Idea for the garden: raised beds along the south fence."], [2026, 11, 14, 21, 0, "Gift idea for Dad: a headlamp."],
  [2026, 11, 15, 16, 0, "The dentist said to come back in six months."], [2026, 11, 18, 22, 0, "Book to read: The Overstory."], [2026, 11, 20, 9, 0, "Trash goes out on Tuesday nights."],
  [2026, 11, 22, 13, 0, "Maya flies to Lisbon on March 14."], [2026, 11, 27, 20, 0, "Our anniversary dinner was at Luigi's, the corner table."], [2026, 11, 30, 10, 0, "The furnace filter is 16x25x1."],
  [2027, 0, 2, 22, 0, "Idea: start a podcast about old houses."], [2027, 0, 4, 14, 30, "The mechanic quoted 480 for the brakes."],
];
export const KEPT_NOTES = NOTES.map(([year, month, day, hour, minute, text], i) => Object.freeze({ id: `n${i}`, text, ts: new Date(year, month, day, hour, minute).toISOString() }));
export const notesStore = () => ({ "athena.memory.v1": JSON.stringify({ v: 1, notes: KEPT_NOTES }) });
