/**
 * WALL-CAL-1: a calendar on paper. Which days a month has, what stands in them,
 * where everything lies on the sheet, and the painting of it. The screen and the
 * saved file are painted by the same code. A sheet is 1000 wide in its own units.
 */
import { aspectOf, cropOf } from "./collage-logic.mjs";
import { list as federal } from "./holidays.mjs";
import { nthWeekday } from "./named-days.mjs";

export const WALLCAL_KEY = "athena.wallcal.v1";
export const WIDE = 1000, MOST_WORDS = 6000;
export const LOOKS = Object.freeze({ picture: "Pictures", squares: "Big squares", year: "One page" });
export const PAPERS = Object.freeze({ letter: Object.freeze([612, 792]), a4: Object.freeze([595.28, 841.89]) });
export const FONTS = Object.freeze(["600 60px Cinzel", "500 20px \"DM Sans\"", "700 20px \"DM Sans\""]);
const FACE = "\"DM Sans\",system-ui,sans-serif", INK = "#27303f", SOFT = "#6a7687", LINE = "#d3dae3", REST = "#f3f6fa";

/* Days. A month is 0 to 11, a weekday 0 for Sunday. */
export const monthAt = ({ year, month }, plus) => { const all = year * 12 + month + plus; return { year: Math.floor(all / 12), month: all % 12 }; };
export const daysIn = (year, month) => new Date(year, month + 1, 0).getDate();
/** The month as weeks of seven, with null where no day of it lies. */
export function weeksOf(year, month, first = 0) {
  const before = (new Date(year, month, 1).getDay() - first + 7) % 7, days = [...Array(before).fill(null), ...Array.from({ length: daysIn(year, month) }, (_, at) => at + 1)]; while (days.length % 7) days.push(null);
  return Array.from({ length: days.length / 7 }, (_, at) => days.slice(at * 7, at * 7 + 7));
}
/** With the year nearly over, people want the next one. */
export const yearToBegin = now => ({ year: now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0), month: 0 });
/** Sunday comes first in the Americas and some other places, Monday nearly everywhere else. */
export const firstDay = tag => /^en$|-(?:US|CA|MX|BR|JP|KR|IL|IN|PH|ZA|CO|PE|VE|GT|HN|SV|NI|PA|PR|DO|TW|HK)$/i.test(String(tag ?? "")) ? 0 : 1;
export const isSouth = tag => /-(?:AU|NZ|ZA|AR|CL|UY|PY|BR|BO|PE|NA|BW|ZW|MZ)$/i.test(String(tag ?? ""));

/** Days that move with the year, or that everybody knows without a day off. */
const KNOWN = [["New Year's Eve", () => [11, 31]], ["Valentine's Day", () => [1, 14]], ["Halloween", () => [9, 31]], ["Mother's Day", year => { const day = nthWeekday(year, 5, 0, 2); return [day.getMonth(), day.getDate()]; }], ["Father's Day", year => { const day = nthWeekday(year, 6, 0, 3); return [day.getMonth(), day.getDate()]; }]];
/** The holidays of the United States: [{ month, day, words }]. */
export const holidaysOf = year => [...federal(year).map(({ name, on }) => ({ month: on.getMonth(), day: on.getDate(), words: name })), ...KNOWN.map(([words, when]) => { const [month, day] = when(year); return { month, day, words }; })];

/* The owner's own days, one to a line. */
const books = new Map();
function monthNames(locale) {
  if (books.has(locale)) return books.get(locale); const names = new Map();
  for (const place of ["en-US", locale]) for (const long of ["long", "short"]) for (const day of [undefined, "numeric"]) for (let at = 0; at < 12; at++) { const name = new Intl.DateTimeFormat(place, { month: long, day, timeZone: "UTC" }).formatToParts(Date.UTC(2001, at, 5)).find(({ type }) => type === "month").value.toLowerCase().replace(/\.$/, ""); if (/\p{L}/u.test(name)) names.set(name, at); }
  names.set("sept", 8); const any = [...names.keys()].sort((a, b) => b.length - a.length).join("|"), TH = "(?:st|nd|rd|th|er|º|°|\\.)?", TO = "\\s*(?:-|–|—|to|until|through|bis|al?|au|à|ao|até|hasta|e|y|et|und|and)\\s*", END = "(?![\\p{L}\\d])", YEAR = "(?:,? (?:de |of |del )?(20\\d\\d)(?!\\d))?";
  const made = { names, forms: [
    // [pattern, groups → { month, day, toMonth, to, year }]
    [new RegExp(`(?<![\\p{L}\\d])(${any})\\.? (?:the )?(\\d{1,2})${TH}(?:${TO}(?:(${any})\\.? )?(\\d{1,2})${TH})?${END}${YEAR}`, "iu"), m => ({ month: names.get(m[1].toLowerCase()), day: m[2], toMonth: m[3] && names.get(m[3].toLowerCase()), to: m[4], year: m[5] })],
    [new RegExp(`(?<![\\p{L}\\d])(\\d{1,2})${TH}(?: (?:de |of |di |d')?(${any})\\.?)?${TO}(\\d{1,2})${TH} (?:de |of |di |d')?(${any})\\.?${END}${YEAR}`, "iu"), m => ({ month: names.get((m[2] ?? m[4]).toLowerCase()), day: m[1], toMonth: names.get(m[4].toLowerCase()), to: m[3], year: m[5] })],
    [new RegExp(`(?<![\\p{L}\\d])(\\d{1,2})${TH} (?:de |of |di |d')?(${any})\\.?${END}${YEAR}`, "iu"), m => ({ month: names.get(m[2].toLowerCase()), day: m[1], year: m[3] })],
    [/(?<![\d/.-])(20\d\d)-(\d\d)-(\d\d)(?!\d)/u, m => ({ month: Number(m[2]) - 1, day: m[3], year: m[1] })],
    [/(?<![\d/.:-])(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4})|\.)?(?![\d:])|^(\d{1,2})-(\d{1,2})(?:-(\d{2,4}))?(?![\d:-])/u, all => { const m = all[1] ? all : [all[0], all[4], all[5], all[6]], order = new Intl.DateTimeFormat(locale, { day: "numeric", month: "numeric" }).formatToParts(0).map(({ type }) => type), dayFirst = order.indexOf("day") < order.indexOf("month"), [day, month] = dayFirst && Number(m[2]) <= 12 || Number(m[1]) > 12 ? [m[1], m[2]] : [m[2], m[1]]; return { month: Number(month) - 1, day, year: m[3] && (m[3].length === 2 ? `20${m[3]}` : m[3]) }; }],
  ] };
  books.set(locale, made); return made;
}
const fits = (month, day) => month >= 0 && month < 12 && day >= 1 && day <= daysIn(2024, month);
/** "March 3 Mom's birthday", "July 10-17 Vacation", "Dentist on 5/12" → { month, day, words, year?, until? }, or null. */
export function readLine(line, locale = "en-US") {
  const text = String(line ?? "").replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim(); if (!text) return null;
  for (const [form, use] of monthNames(locale).forms) {
    const hit = form.exec(text); if (!hit) continue; const found = use(hit), month = found.month, day = Number(found.day), year = found.year ? Number(found.year) : undefined; if (!fits(month, day)) continue;
    const words = `${text.slice(0, hit.index).replace(/(?:[\s:,;–—-]+|\s(?:is|on|the|am|ist|es|el|le|est|il|è|é|em|on the|:))+$/iu, "")} ${text.slice(hit.index + hit[0].length).replace(/^(?:[\s:,;.–—-]+|(?:is|ist|es|est|è|é)\s)+/iu, "")}`.trim(); if (!words) return null;
    const out = { month, day, words: words.slice(0, 80), ...(year && { year }) }; if (found.to) { const until = [found.toMonth ?? month, Number(found.to)]; if (!fits(...until) || found.toMonth === undefined && until[1] < day) return null; if (until[0] !== month || until[1] !== day) out.until = until; } return out;
  }
  return null;
}
/** @returns {{ days, odd }} `odd` are the lines without a day in them */
export function readOwn(text, locale) { const days = [], odd = []; for (const line of String(text ?? "").split("\n")) if (line.trim()) { const day = readLine(line, locale); if (day) days.push(day); else odd.push(line.trim()); } return { days, odd }; }

const same = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/** What stands in the squares of one month: day → [{ words, kind }], a holiday first, nothing twice. */
export function marksOf(year, month, { holidays = [], own = [], known = [] } = {}) {
  const marks = new Map(), put = (day, words, kind) => { const there = marks.get(day) ?? []; if (!there.some(mark => same(mark.words) === same(words))) marks.set(day, [...there, { words, kind }]); };
  for (const { month: at, day, words } of holidays) if (at === month) put(day, words, "holiday");
  for (const [days, kind] of [[own, "own"], [known, "known"]]) for (const one of days) {
    if (!one.until) { if (one.year && one.year !== year) continue; const leap = one.month === 1 && one.day === 29 && daysIn(year, 1) < 29; if (one.month === month) put(leap ? 28 : one.day, one.words, kind); continue; }
    // A time from one day to another may go over the end of the year.
    const [toMonth, to] = one.until, over = toMonth < one.month || toMonth === one.month && to < one.day;
    for (const from of one.year ? [one.year] : [year - 1, year]) { const start = new Date(from, one.month, one.day), end = new Date(from + (over ? 1 : 0), toMonth, to); for (let day = 1; day <= daysIn(year, month); day++) { const now = new Date(year, month, day); if (now >= start && now <= end) put(day, one.words, kind); } }
  }
  return marks;
}

/* The sheet. */
export const sizeOf = (look, paper) => { const [w, h] = PAPERS[paper]; return look === "squares" ? [WIDE, Math.round(WIDE * w / h)] : [WIDE, Math.round(WIDE * h / w)]; };
/** Where everything lies: { W, H, picture, title, head, cells: [{ day, x, y, w, h }] }, or { months } for a year on one page. */
export function layOut({ look, paper, year, month, first }) {
  const [W, H] = sizeOf(look, paper), edge = 44, wide = W - 2 * edge;
  if (look === "year") { const high = 262, top = edge + high + 104, gap = 34, w = (wide - 2 * gap) / 3, h = (H - top - edge) / 4; return { W, H, edge, picture: { x: edge, y: edge, w: wide, h: high }, title: edge + high + 66, cells: [], months: Array.from({ length: 12 }, (_, at) => ({ ...monthAt({ year, month }, at), x: edge + at % 3 * (w + gap), y: top + Math.floor(at / 3) * h, w, h: h - 14 })) }; }
  const picture = look === "picture" ? { x: edge, y: edge, w: wide, h: wide / 1.6 } : null, title = picture ? picture.y + picture.h + 62 : edge + 44, head = title + (picture ? 38 : 40), top = head + 12, weeks = weeksOf(year, month, first), w = wide / 7, h = (H - edge - top) / weeks.length;
  return { W, H, edge, picture, title, head, cells: weeks.flatMap((week, row) => week.map((day, at) => ({ day, weekday: (at + first) % 7, x: edge + at * w, y: top + row * h, w, h }))) };
}
/** "Mom's birthday" in lines no wider than a square; a long word is cut. */
export function linesIn(measure, words, wide) {
  const lines = []; let line = "";
  for (let word of words.split(" ")) { const next = line ? `${line} ${word}` : word; if (measure(next) <= wide) { line = next; continue; } if (line) lines.push(line); while (measure(word) > wide && [...word].length > 1) { let cut = [...word].length - 1; while (cut > 1 && measure(`${[...word].slice(0, cut).join("")}-`) > wide) cut--; lines.push(`${[...word].slice(0, cut).join("")}-`); word = [...word].slice(cut).join(""); } line = word; }
  if (line) lines.push(line); return lines;
}
/** The largest letters at which all of a day's words fit into its square; what is too much ends in "…". */
export function fitWords(measure, marks, wide, high) {
  let made; for (let size = 16.5; size >= 10.5; size -= .75) { const rows = marks.flatMap(({ words, kind }) => linesIn(text => measure(text, size), words, wide).map(text => ({ text, kind }))); made = { size, rows }; if (rows.length * size * 1.16 <= high) return made; }
  const most = Math.max(1, Math.floor(high / (made.size * 1.16))); return { size: made.size, rows: made.rows.slice(0, most).map((row, at) => at === most - 1 ? { ...row, text: `${row.text.replace(/.{0,2}$/u, "")}…` } : row) };
}

export function paintPhoto(c, photo, { x, y, w, h }) {
  const crop = cropOf(photo, w, h), by = w / crop.w; c.save(); c.translate(x - crop.x * by + crop.W * by / 2, y - crop.y * by + crop.H * by / 2); c.rotate((photo.turn ?? 0) * Math.PI / 2); c.scale(by, by); c.drawImage(photo.image, -photo.width / 2, -photo.height / 2, photo.width, photo.height); c.restore();
}
/** A painted picture, or a part of it with the same middle, as something cropOf() can read. */
export const asPhoto = canvas => ({ image: canvas, width: canvas.width, height: canvas.height, turn: 0, zoom: 1, x: .5, y: .56 });
export { aspectOf };

/**
 * One sheet, painted in its own units.
 * @param page { look, paper, year, month, first }  @param photo what lies in the picture's place
 * @param about { locale, accent, marks(year, month) }
 */
export function paintPage(c, page, photo, { locale, accent, marks }) {
  const plan = layOut(page), { W, H, edge, picture, title, head, cells, months } = plan, right = W - edge, name = (year, month, how) => { const said = new Intl.DateTimeFormat(locale, { ...how, timeZone: "UTC" }).format(Date.UTC(year, month, 15)); return said[0].toLocaleUpperCase(locale) + said.slice(1); };
  const weekday = (day, how) => new Intl.DateTimeFormat(locale, { weekday: how, timeZone: "UTC" }).format(Date.UTC(2023, 0, 1 + day));
  c.save(); c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); c.textBaseline = "alphabetic"; c.imageSmoothingQuality = "high";
  if (picture) { c.save(); c.beginPath(); c.roundRect(picture.x, picture.y, picture.w, picture.h, 10); c.clip(); c.fillStyle = "#dfe6ee"; c.fillRect(picture.x, picture.y, picture.w, picture.h); if (photo) paintPhoto(c, photo, picture); c.restore(); }
  const write = (text, x, y, font, color, align = "left", most) => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(text, x, y, most); };
  if (months) {
    const { year, month } = page, last = monthAt(page, 11), whole = month === 0 ? String(year) : `${name(year, month, { month: "long", year: "numeric" })} – ${name(last.year, last.month, { month: "long", year: "numeric" })}`;
    write(whole, W / 2, title, `600 ${month === 0 ? 74 : 40}px Cinzel,serif`, accent, "center", W - 2 * edge);
    for (const box of months) {
      const step = box.w / 7, weeks = weeksOf(box.year, box.month, page.first), row = (box.h - 54) / 6, dates = marks(box.year, box.month); write(name(box.year, box.month, { month: "long" }), box.x + step * .28, box.y + 18, `600 21px Cinzel,serif`, accent);
      for (let at = 0; at < 7; at++) write(weekday((at + page.first) % 7, "narrow"), box.x + step * (at + .5), box.y + 41, `600 12px ${FACE}`, SOFT, "center");
      weeks.forEach((week, down) => week.forEach((day, at) => { if (!day) return; const x = box.x + step * (at + .5), y = box.y + 54 + row * (down + .5), mark = dates.get(day); if (mark) { c.fillStyle = mark[0].kind === "holiday" ? accent : "#d9a62e"; c.beginPath(); c.arc(x, y, Math.min(row, step) * .47, 0, Math.PI * 2); c.fill(); } write(String(day), x, y + 5.4, `${mark ? 700 : 500} 15px ${FACE}`, mark ? "#fff" : (at + page.first) % 7 % 6 ? INK : SOFT, "center"); }));
    }
    c.restore(); return plan;
  }
  write(name(page.year, page.month, { month: "long" }), edge, title, `600 ${picture ? 58 : 54}px Cinzel,serif`, accent, "left", 650); write(String(page.year), right, title, `600 ${picture ? 42 : 38}px Cinzel,serif`, SOFT, "right");
  const w = cells[0].w, dates = marks(page.year, page.month); cells.slice(0, 7).forEach(({ weekday: day, x }) => write(weekday(day, w > 125 && page.look === "squares" ? "long" : "short"), x + w / 2, head, `600 15px ${FACE}`, SOFT, "center", w - 6));
  for (const { day, weekday: at, x, y, w: wide, h } of cells) {
    if (!day) continue; if (at % 6 === 0) { c.fillStyle = REST; c.fillRect(x, y, wide, h); }
    const mark = dates.get(day) ?? [], holiday = mark.some(({ kind }) => kind === "holiday"); write(String(day), x + 9, y + 25, `${holiday ? 700 : 600} 21px ${FACE}`, holiday ? accent : INK);
    if (!mark.length) continue; const { size, rows } = fitWords((text, big) => { c.font = `600 ${big}px ${FACE}`; return c.measureText(text).width; }, mark, wide - 15, h - 37); rows.forEach(({ text, kind }, row) => write(text, x + 9, y + 34 + size * (.86 + row * 1.16), `600 ${size}px ${FACE}`, kind === "holiday" ? accent : INK));
  }
  // Lines only around days, so the corners before the first and after the last stay free.
  c.strokeStyle = LINE; c.lineWidth = 1.3; for (const { day, x, y, w: wide, h } of cells) if (day) c.strokeRect(x, y, wide, h);
  c.restore(); return plan;
}

/* What Athena knows already. */
/** "Anna's birthday", or as the app's other languages say it. */
const birthdayOf = (name, translate) => { const plain = `Birthday of ${name}`, said = translate(plain); return said === plain ? `${name}'s birthday` : said; };
const upper = text => text.replace(/(^|[ -])\p{L}/gu, letter => letter.toUpperCase());
/**
 * Days from her calendar, from what the owner told her, and from the family tree.
 * @param events whole days, { title, start, end, every? }  @param told { who: [], kind, month, day }  @param people of the tree
 */
export function knownDays({ events = [], told = [], people = [] }, translate = text => text) {
  const days = [];
  for (const { title, start, end } of events) { const last = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1); days.push({ month: start.getMonth(), day: start.getDate(), year: start.getFullYear(), words: title, ...(last > start && { until: [last.getMonth(), last.getDate()] }) }); }
  for (const { who, kind, month, day } of told) { const name = upper(who.join(" ")); days.push({ month, day, words: kind === "birthday" ? name ? birthdayOf(name, translate) : translate("My birthday") : name && name !== "Wedding" ? `${name}: ${translate("Anniversary")}` : translate("Our anniversary") }); }
  for (const { first, born, gone } of people) { const hit = /^\d{4}-(\d\d)-(\d\d)$/.exec(born ?? ""); if (first && hit && !gone) days.push({ month: Number(hit[1]) - 1, day: Number(hit[2]), words: birthdayOf(first, translate) }); }
  return days;
}

/* What is kept: the days that were written, and how it looks. */
const START = { days: "", look: "picture", first: null, holidays: true, known: true };
export function load(storage) { try { const kept = JSON.parse(storage?.getItem(WALLCAL_KEY) ?? "null"); if (kept?.v !== 1) return { ...START }; return { days: String(kept.days ?? "").slice(0, MOST_WORDS), look: LOOKS[kept.look] ? kept.look : START.look, first: kept.first === 0 || kept.first === 1 ? kept.first : null, holidays: kept.holidays !== false, known: kept.known !== false }; } catch { return { ...START }; } }
/** Nothing is kept as long as nothing was written or chosen. */
export function keep(storage, { days, look, first, holidays, known }) { try { if (!days && look === START.look && first === null && holidays && known) storage.removeItem(WALLCAL_KEY); else storage.setItem(WALLCAL_KEY, JSON.stringify({ v: 1, days, look, first, holidays, known })); return true; } catch { return false; } }
export function forget(storage) { try { storage.removeItem(WALLCAL_KEY); } catch { /* nothing was kept */ } return { ...START }; }
