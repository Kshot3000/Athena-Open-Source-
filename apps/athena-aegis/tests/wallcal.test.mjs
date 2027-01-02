// WALL-CAL-1: the words that start it, the days of a month, the owner's own days, and where all of it lies on the sheet.
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import test from "node:test";
import { SEASONS, pictureOf } from "../ui/wallcal-art.mjs";
import { LOOKS, WALLCAL_KEY, firstDay, fitWords, forget, holidaysOf, isSouth, keep, knownDays, layOut, linesIn, load, marksOf, monthAt, readLine, readOwn, sizeOf, weeksOf, yearToBegin } from "../ui/wallcal-logic.mjs";
import { parseWallcalRequest, wallcalAnswer } from "../ui/wallcal-source.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { toldDays } from "../ui/told.mjs";

const now = new Date(2026, 11, 26, 11), ask = (said, more) => parseWallcalRequest(said, { now, ...more }), year = (y, m = 0) => ({ start: { year: y, month: m }, count: 12 }), one = (y, m) => ({ start: { year: y, month: m }, count: 1 });

test("plain words start it, with the right months", () => {
  for (const said of ["make me a 2027 calendar", "Can you make a calendar for next year?", "print a calendar for 2027", "make a calendar", "I need a wall calendar for 2027 please", "create a printable calendar", "print me a calendar for the new year", "make a calendar to hang on the wall", "make a calendar with holidays", "make next year's calendar", "I'd like a calendar for the kitchen", "print my calendar with birthdays for 2027", "a printable 2027 calendar", "make a calendar for the whole year 2027 that I can print"]) assert.deepEqual(ask(said), year(2027), said);
  for (const [said, month] of [["print a calendar for January", 0], ["make a January 2027 calendar", 0], ["print next month's calendar", 0], ["make me a calendar for March", 2], ["give me a printable calendar of June 2027", 5]]) assert.deepEqual(ask(said), one(2027, month), said);
  assert.deepEqual(ask("print a monthly calendar"), one(2026, 11)); assert.deepEqual(ask("print a calendar for the next 12 months"), year(2026, 11));
  assert.deepEqual(ask("print a blank calendar for February"), { ...one(2027, 1), look: "squares" }); assert.deepEqual(ask("make a calendar with big squares"), { ...year(2027), look: "squares" });
  assert.deepEqual(ask("print 2027 calendar on one page"), { ...year(2027), look: "year" }); assert.deepEqual(ask("make a photo calendar"), { ...year(2027), photos: true });
  assert.deepEqual(ask("make a calendar with our family photos for 2028"), { ...year(2028), photos: true }); assert.equal(ask("make a calendar with this photo", { photo: true }).here, true);
});
test("in the app's other languages too", () => {
  for (const said of ["Haz un calendario de 2027", "Imprime un calendario para el año que viene", "Fais-moi un calendrier 2027", "Imprime un calendrier mural pour l'année prochaine", "Mach mir einen Kalender für 2027", "Druck mir einen Wandkalender fürs nächste Jahr".replace("fürs", "für das"), "Crea un calendario per il 2027", "Stampa un calendario da parete per l'anno prossimo", "Faça um calendário de 2027", "Imprima um calendário para o ano que vem"]) assert.deepEqual(ask(said), year(2027), said);
  assert.deepEqual(ask("Mach einen Fotokalender für 2027"), { ...year(2027), photos: true }); assert.deepEqual(ask("Imprime un calendario de marzo"), one(2027, 2)); assert.deepEqual(ask("Druck mir einen Kalender für März"), one(2027, 2));
});
test("what is about the owner's own days, or something else, stays what it was", () => {
  for (const said of ["open my calendar", "show me my calendar", "what's on my calendar", "show my calendar for January", "what's on my calendar in january", "add dentist to my calendar", "make a calendar event for Friday", "put lunch on the calendar", "who invented the calendar", "make a content calendar for my shop", "make me an advent calendar", "make a workout calendar", "calendar", "clear my calendar", "create a calendar app", "what is a leap year", "make a calendar invite for Sam", "how many days are in February", "open the calendar", "open the wall calendar", "crea un evento en el calendario", "Öffne meinen Kalender", "abre mi calendario", "haz un calendario de entrenamiento"]) assert.equal(ask(said), null, said);
});
test("she says what is there", () => {
  assert.match(wallcalAnswer(year(2027)), /for 2027\. Add your photos/); assert.match(wallcalAnswer({ ...year(2027), photos: true }), /Press Add photos/); assert.match(wallcalAnswer(one(2027, 0)), /January 2027 on a page/);
});

test("every month of forty years has its days in the right columns", () => {
  for (let y = 2020; y < 2060; y++) for (let m = 0; m < 12; m++) for (const first of [0, 1]) {
    const weeks = weeksOf(y, m, first), days = weeks.flat().filter(Boolean); assert.equal(days.length, new Date(y, m + 1, 0).getDate()); assert.ok(weeks.length >= 4 && weeks.length <= 6);
    weeks.forEach(week => { assert.equal(week.length, 7); week.forEach((day, at) => { if (day) assert.equal(new Date(y, m, day).getDay(), (at + first) % 7); }); });
  }
  assert.deepEqual(monthAt({ year: 2026, month: 11 }, 1), { year: 2027, month: 0 }); assert.deepEqual(monthAt({ year: 2027, month: 0 }, -1), { year: 2026, month: 11 });
  assert.equal(yearToBegin(now).year, 2027); assert.equal(yearToBegin(new Date(2027, 3, 1)).year, 2027); assert.equal(firstDay("en-US"), 0); assert.equal(firstDay("de-DE"), 1); assert.equal(isSouth("en-AU"), true); assert.equal(isSouth("en-US"), false);
});
test("the holidays are on their days", () => {
  const on = Object.fromEntries(holidaysOf(2027).map(({ month, day, words }) => [words, `${month + 1}-${day}`]));
  assert.deepEqual([on["Martin Luther King Jr. Day"], on["Presidents' Day"], on["Memorial Day"], on["Labor Day"], on.Thanksgiving, on["Mother's Day"], on["Father's Day"], on["Independence Day"]], ["1-18", "2-15", "5-31", "9-6", "11-25", "5-9", "6-20", "7-4"]);
});
test("own days are read as people write them", () => {
  const read = (line, locale) => { const got = readLine(line, locale); return got && [got.month + 1, got.day, got.words, ...(got.year ? [got.year] : []), ...(got.until ? [got.until.map((n, at) => at ? n : n + 1).join("-")] : [])]; };
  for (const [line, want] of [["March 3 Mom's birthday", [3, 3, "Mom's birthday"]], ["Mom's birthday is on March 3rd", [3, 3, "Mom's birthday"]], ["Sept. 9: Ben", [9, 9, "Ben"]], ["3 March - Mom", [3, 3, "Mom"]], ["3/14 Pi day", [3, 14, "Pi day"]], ["25/12 Dinner", [12, 25, "Dinner"]], ["July 10-17 Vacation", [7, 10, "Vacation", "7-17"]], ["Dec 28 to Jan 3 At Grandma's", [12, 28, "At Grandma's", "1-3"]], ["May 5, 2027 Dentist at 3", [5, 5, "Dentist at 3", 2027]], ["2027-06-01 Move", [6, 1, "Move", 2027]], ["May 5 May's party", [5, 5, "May's party"]], ["Feb 29 Leo", [2, 29, "Leo"]], ["March 3 5pm dinner", [3, 3, "5pm dinner"]]]) assert.deepEqual(read(line), want, line);
  assert.deepEqual(read("3 de marzo Cumpleaños de Ana", "es"), [3, 3, "Cumpleaños de Ana"]); assert.deepEqual(read("3. März Mama", "de"), [3, 3, "Mama"]); assert.deepEqual(read("10.-17. Juli Urlaub", "de"), [7, 10, "Urlaub", "7-17"]); assert.deepEqual(read("3.4. Oma", "de"), [4, 3, "Oma"]); assert.deepEqual(read("1er août Congé", "fr"), [8, 1, "Congé"]);
  for (const line of ["Mom's birthday", "February 30 Nobody", "March 3", "Marching 3 miles", "13/13 Never", "at 5 o'clock"]) assert.equal(readLine(line), null, line);
  const { days, odd } = readOwn("March 3 Mom\n\nnothing here\nApril 1 Joke"); assert.equal(days.length, 2); assert.deepEqual(odd, ["nothing here"]);
});
test("each day holds what belongs there, nothing twice", () => {
  const own = readOwn("July 4 Picnic\nMarch 3 Mom's birthday\nDec 28 to Jan 3 Away\nFeb 29 Leo\nMay 5, 2027 Dentist").days, all = { holidays: holidaysOf(2027), own, known: [{ month: 2, day: 3, words: "Mom’s Birthday" }, { month: 6, day: 9, year: 2026, words: "Old" }] };
  assert.deepEqual(marksOf(2027, 6, all).get(4), [{ words: "Independence Day", kind: "holiday" }, { words: "Picnic", kind: "own" }]); assert.equal(marksOf(2027, 2, all).get(3).length, 1); assert.equal(marksOf(2027, 6, all).has(9), false);
  assert.deepEqual([...marksOf(2027, 0, { own }).keys()], [1, 2, 3]); assert.deepEqual([...marksOf(2027, 11, { own }).keys()], [28, 29, 30, 31]); assert.ok(marksOf(2027, 1, { own }).has(28)); assert.ok(marksOf(2028, 1, { own }).has(29)); assert.equal(marksOf(2028, 4, { own }).has(5), false);
});
test("what she knows already comes along", () => {
  const told = [{ text: "Mom's birthday is May 3.", ts: 0 }, { text: "I like tea.", ts: 0 }, { text: "My sister Anna was born on June 5, 1990.", ts: 0 }].flatMap(toldDays), days = knownDays({ told, events: [{ title: "Trip", start: new Date(2027, 5, 1), end: new Date(2027, 5, 4) }], people: [{ first: "Rose", born: "1932-03-12" }, { first: "Karl", born: "1930-01-01", gone: true }, { first: "Eva", born: "1950" }] });
  assert.deepEqual(days.map(({ words }) => words), ["Trip", "Mom's birthday", "Sister Anna's birthday", "Rose's birthday"]); assert.deepEqual(days[0].until, [5, 3]);
  assert.equal(knownDays({ told: [{ who: [], kind: "birthday", month: 1, day: 2 }] })[0].words, "My birthday");
});

test("all of it lies on the sheet, whatever the look and the paper", () => {
  for (const look of Object.keys(LOOKS)) for (const paper of ["letter", "a4"]) for (let m = 0; m < 24; m++) {
    const at = monthAt({ year: 2026, month: 0 }, m), plan = layOut({ look, paper, ...at, first: m % 2 }), [W, H] = sizeOf(look, paper), boxes = [...plan.cells, ...plan.months ?? [], ...(plan.picture ? [plan.picture] : [])];
    for (const { x, y, w, h } of boxes) assert.ok(x >= 40 && y >= 40 && x + w <= W - 40 && y + h <= H - 40, `${look} ${paper} ${m}`); for (const { h } of plan.cells) assert.ok(h > 74, `${look} ${paper} ${m}: ${h}`); assert.equal(W > H, look === "squares");
  }
});
test("long words are cut, never lost over the edge", () => {
  const measure = (text, size = 10) => text.length * size * .55; assert.deepEqual(linesIn(measure, "Mom's birthday", 60), ["Mom's", "birthday"]); for (const line of linesIn(measure, "Donaudampfschifffahrt heute", 60)) assert.ok(measure(line) <= 60);
  const small = fitWords(measure, [{ words: "one two three four five six seven eight nine ten eleven twelve thirteen", kind: "own" }], 60, 40); assert.equal(small.rows.length, 3); assert.match(small.rows.at(-1).text, /…$/); assert.equal(fitWords(measure, [{ words: "Ben", kind: "own" }], 60, 40).size, 16.5);
});
test("only what was written or chosen is kept", () => {
  const box = new Map(), storage = { getItem: key => box.get(key) ?? null, setItem: (key, value) => box.set(key, value), removeItem: key => box.delete(key) }, fresh = load(storage);
  keep(storage, fresh); assert.equal(box.size, 0); keep(storage, { ...fresh, days: "March 3 Mom", first: 1 }); assert.equal(load(storage).days, "March 3 Mom"); assert.equal(load(storage).first, 1); assert.deepEqual(forget(storage), fresh); assert.equal(box.size, 0); box.set(WALLCAL_KEY, "{broken"); assert.deepEqual(load(storage), fresh);
});
test("twelve pictures, and closed to a child like the calendar and the family tree it reads", () => { assert.equal(SEASONS.length, 12); for (const { accent } of SEASONS) assert.match(accent, /^#[0-9a-f]{6}$/); const sizes = SEASONS.map((_, season) => statSync(new URL(pictureOf(season), new URL("../ui/", import.meta.url))).size); assert.ok(sizes.every(size => size > 40_000 && size < 260_000), String(sizes)); assert.ok(sizes.reduce((a, b) => a + b) < 2_800_000); assert.ok(!CHILD_SCREENS.includes("nav-wallcal")); });
