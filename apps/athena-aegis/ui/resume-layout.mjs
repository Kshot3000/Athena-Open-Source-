/**
 * RESUME-1: where every word of the resume stands on the paper. The preview and
 * the PDF are both drawn from this one plan, so what is seen is what is saved.
 * No DOM: `measure(text, font, size)` gives the width of a text in points.
 */
export const PAPERS = Object.freeze({ letter: Object.freeze([612, 792]), a4: Object.freeze([595.28, 841.89]) });
/** The names of the parts, in English; `words` gives them in the app's language. */
export const PARTS = Object.freeze({ about: "Profile", jobs: "Experience", schools: "Education", skills: "Skills", languages: "Languages", more: "Additional information" });
export const LOOKS = Object.freeze({
  modern: Object.freeze({ family: "sans", ink: "#1d2733", soft: "#55626f", accent: "#1f5fa8", name: 27, middle: false }),
  classic: Object.freeze({ family: "serif", ink: "#161616", soft: "#3d3d3d", accent: "#161616", name: 26, middle: true }),
  bold: Object.freeze({ family: "sans", ink: "#1d2733", soft: "#55626f", accent: "#17375e", name: 29, middle: false, band: "#17375e" }),
});
const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
const listed = text => String(text ?? "").split(/[\n,;]+/).map(flat).filter(Boolean).join(", ");
/** One line for each thing, without the dash or dot somebody typed in front of it. */
export const points = text => String(text ?? "").split("\n").map(line => flat(line.replace(/^\s*(?:[-–—*•·‣▪●]+|\d{1,2}[.)](?=\s))\s*/u, ""))).filter(Boolean);

export function wrap(text, width, fits) {
  const lines = []; let line = "";
  for (let word of flat(text).split(" ").filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (fits(next) <= width) { line = next; continue; }
    if (line) lines.push(line);
    // A web address longer than the line is cut where it must be.
    while (fits(word) > width && [...word].length > 1) { const letters = [...word]; let cut = letters.length - 1; while (cut > 1 && fits(letters.slice(0, cut).join("")) > width) cut--; lines.push(letters.slice(0, cut).join("")); word = letters.slice(cut).join(""); }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

/** PALE-1: what belongs where nothing is written yet, in the words of the fields themselves. */
export const HINTS = Object.freeze({
  name: "Your name", title: "What you do, or want to do", email: "Email", phone: "Phone number", place: "City", about: "About you, in two or three sentences",
  jobs: [{ role: "Your job there", at: "Company", when: "2022 – 2026", did: "What you did there: one thing on each line" }], schools: [{ what: "What you learned", at: "Where", when: "2019" }], skills: "What you are good at, with commas between",
});
const WHO = Object.freeze({ name: ["name"], title: ["title"], reach: ["email", "phone", "place", "web"] }), BODY = Object.freeze(["about", "jobs", "schools", "skills"]);
const bare = value => Array.isArray(value) ? !value.some(one => Object.values(one).some(flat)) : !flat(value);
/**
 * A resume that has no more than its first lines, with the hints where the rest will stand, for the screen only.
 * From the first job, school or sentence about the person on, the page is what will be saved and nothing else.
 * @returns { resume, pale } `pale` names the parts that are hints
 */
export function withHints(resume, words = text => text) {
  if (!["about", "jobs", "schools"].every(field => bare(resume[field]))) return { resume, pale: [] };
  const said = value => Array.isArray(value) ? value.map(one => Object.fromEntries(Object.entries(one).map(([key, text]) => [key, /\d/.test(text) ? text : words(text)]))) : words(value);
  const pale = [...Object.entries(WHO).filter(([, fields]) => fields.every(field => bare(resume[field]))).flatMap(([part, fields]) => [[part, fields]]), ...BODY.filter(field => bare(resume[field])).map(field => [field, [field]])], given = {};
  for (const [, fields] of pale) for (const field of fields) if (HINTS[field]) given[field] = said(HINTS[field]);
  return { resume: { ...resume, ...given }, pale: pale.map(([part]) => part) };
}

function place(resume, { look, paper, measure, words, pale = [] }, scale) {
  const [W, H] = PAPERS[paper], style = LOOKS[look], margin = 54 * (.5 + scale / 2), wide = W - 2 * margin, pages = [[]], lead = 1.36;
  let y = margin, faint = false;
  const put = op => pages.at(-1).push(faint ? { ...op, pale: true } : op), s = size => size * scale;
  const room = height => { if (y + height <= H - margin || y <= margin) return; pages.push([]); y = margin; };
  /** One line of text; y is the top of the line. */
  const write = (text, { font = "regular", size = 10.5, color = style.ink, x = margin, right = false, middle = false } = {}) => {
    const w = measure(text, font, s(size)); put({ t: "text", text, font, size: s(size), color, w, x: right ? x - w : middle ? (W - w) / 2 : x, y: y + s(size) * .98 });
  };
  const paragraph = (text, { size = 10.5, x = margin, width = wide, mark = "", keep = 0, ...how } = {}) => {
    const lines = wrap(text, width, part => measure(part, how.font ?? "regular", s(size)));
    lines.forEach((line, at) => { room(s(size) * lead + (at ? 0 : keep)); if (mark && !at) write(mark, { size, x: x - s(11), color: style.accent }); write(line, { size, x, ...how }); y += s(size) * lead; });
  };
  const rule = (color, height = .8) => { put({ t: "rect", x: margin, y, w: wide, h: height, color }); y += height; };

  // Who it is, and how to reach them.
  const top = style.band ? "#ffffff" : style.accent, under = style.band ? "#dce8f6" : style.soft;
  if (style.band) y = margin * .78;
  faint = pale.includes("name"); if (flat(resume.name)) paragraph(resume.name, { font: "bold", size: style.name, color: top, middle: style.middle });
  faint = pale.includes("title"); if (flat(resume.title)) { y += s(1); paragraph(resume.title, { size: 13, color: style.band ? "#ffffff" : style.ink, middle: style.middle, font: style.family === "serif" ? "italic" : "regular" }); }
  const reach = [resume.email, resume.phone, resume.place, resume.web].map(flat).filter(Boolean), dot = "  |  ", rows = [];
  for (const one of reach) { const next = rows.length ? `${rows.at(-1)}${dot}${one}` : one; if (rows.length && measure(next, "regular", s(9.8)) <= wide) rows[rows.length - 1] = next; else rows.push(one); }
  faint = pale.includes("reach"); if (rows.length) y += s(4);
  // Two spaces beside the bar stay two, so these lines are written as they are.
  for (const row of rows) if (measure(row, "regular", s(9.8)) > wide) paragraph(row, { size: 9.8, color: under, middle: style.middle }); else { write(row, { size: 9.8, color: under, middle: style.middle }); y += s(9.8) * 1.45; }
  faint = false; if (style.band) { y += margin * .42; pages[0].unshift({ t: "rect", x: 0, y: 0, w: W, h: y, color: style.band }); y += s(6); }

  const part = (id, inside) => {
    faint = pale.includes(id);
    // A heading never stands alone at the foot of a page.
    y += s(13); room(s(66)); write(words(PARTS[id]).toLocaleUpperCase(), { font: "bold", size: 10.5, color: style.accent, middle: false }); y += s(15);
    rule(style.family === "serif" ? "#161616" : "#b9c9da", style.family === "serif" ? .9 : .7); y += s(6.5); inside();
  };
  const entries = (list, head) => list.forEach((one, at) => {
    if (at) y += s(8);
    const title = flat(one[head]) || flat(one.at), where = flat(one[head]) ? flat(one.at) : "", when = flat(one.when), did = points(one.did), beside = when ? measure(when, "regular", s(10)) + s(16) : 0;
    room(s(15) + (where ? s(14) : 0) + (did.length ? s(16) : 0));
    if (when) write(when, { size: 10, color: style.soft, x: W - margin, right: true });
    if (title) paragraph(title, { font: "bold", size: 11, width: wide - beside }); else y += s(15);
    if (where) paragraph(where, { size: 10.5, color: style.soft, font: "italic" });
    if (did.length) y += s(2);
    for (const line of did) { paragraph(line, { x: margin + s(13), width: wide - s(13), mark: "•" }); y += s(1.6); }
  });
  const some = list => list.filter(one => Object.values(one).some(value => flat(value)));
  if (flat(resume.about)) part("about", () => String(resume.about).split(/\n+/).filter(flat).forEach(text => paragraph(text)));
  if (some(resume.jobs).length) part("jobs", () => entries(some(resume.jobs), "role"));
  if (some(resume.schools).length) part("schools", () => entries(some(resume.schools), "what"));
  if (listed(resume.skills)) part("skills", () => paragraph(listed(resume.skills)));
  if (listed(resume.languages)) part("languages", () => paragraph(listed(resume.languages)));
  if (points(resume.more).length) part("more", () => { for (const line of points(resume.more)) { paragraph(line, { x: margin + s(13), width: wide - s(13), mark: "•" }); y += s(1.6); } });
  return pages;
}

/**
 * The pages, each a list of { t: "text" | "rect", ... } in points from the top left.
 * A resume a little too long for one page is drawn a little smaller before it takes a second one.
 */
export function layoutResume(resume, { paper = "letter", measure, words = text => text, pale = [] } = {}) {
  const how = { look: LOOKS[resume.look] ? resume.look : "modern", paper, measure, words, pale }, first = place(resume, how, 1);
  if (first.length === 2) for (const scale of [.96, .92, .88]) { const smaller = place(resume, how, scale); if (smaller.length === 1) return smaller; }
  return first;
}
