// PC-WORK-1: finding files, tidying folders and opening apps (pure logic, no DOM).
//
// This module turns the owner's words into one bounded request and turns what
// the native side reports back into words and cards. It never touches a file:
// src-tauri/src/pc_files.rs and pc_open.rs plan and run everything, and each
// move or open waits for the owner on a card listing exactly what will happen.

import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";

const DAY = 86_400_000;
const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const quiet = text => screenInput(text).length > 0 || looksSecret(text);

export const PLACES = Object.freeze({
  desktop: "Desktop", download: "Downloads", downloads: "Downloads", document: "Documents", documents: "Documents",
  picture: "Pictures", pictures: "Pictures", photos: "Pictures", video: "Videos", videos: "Videos", music: "Music",
});

const PHOTO = ["jpg", "jpeg", "png", "gif", "webp", "heic", "bmp", "tif", "tiff"];
const TYPES = [
  [/^(?:photos?|pictures?|pics?|images?)$/, PHOTO],
  [/^pdfs?$/, ["pdf"]],
  [/^(?:spreadsheets?|excels?)$/, ["xlsx", "xls", "xlsm", "ods", "csv"]],
  [/^(?:presentations?|powerpoints?|slides?|slideshows?|decks?)$/, ["pptx", "ppt", "odp"]],
  [/^(?:videos?|movies?|clips?|films?)$/, ["mp4", "mov", "mkv", "avi", "wmv", "webm", "m4v"]],
  [/^(?:songs?|audio|mp3s?|recordings?)$/, ["mp3", "wav", "flac", "m4a", "ogg", "aac", "wma"]],
  [/^(?:zips?|archives?)$/, ["zip", "rar", "7z", "tar", "gz"]],
  [/^(?:installers?)$/, ["exe", "msi", "msix"]],
];
const WORD_DOC = /\bword (?:docs?|documents?|files?)\b/;
const SCREENSHOT = /^screen(?:shots?|grabs?)$/;
// Said about any file, so they say nothing about this one.
const FILLER = new Set(("a an the my our your his her their i we you it its me us that this these those which what one ones some any all every " +
  "of for from in on at to with about by and or is are was were be been do did does have has had can could would will please " +
  "file files document documents doc docs paper papers folder folders thing things copy version pc computer laptop machine " +
  "called named titled name labeled labelled where when put save saved made make wrote written created create downloaded got get sent " +
  "took taken signed used opened edited worked working last recent recently latest newest new old ago since around during back time " +
  "there here somewhere think thought just ever may might must should talks says mentions containing contains inside show find look locate search open tell").split(" "));
const SYNONYMS = [["resume", "cv", "curriculum"], ["photo", "picture"], ["invoice", "bill"], ["contract", "agreement"], ["lease", "rental", "tenancy"],
  ["insurance", "policy"], ["tax", "1040", "w2"], ["passport"], ["budget", "expenses"], ["recipe", "recipes"], ["screenshot", "screen shot", "snip"]];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, couple: 2, few: 4 };
const SEASONS = { spring: 2, summer: 5, fall: 8, autumn: 8, winter: 11 };

/** "taxes" and "tax", "photos" and "photo" are one word; names match by prefix. */
function stem(word) {
  if (word.length > 4 && /(?:x|ch|sh|ss)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 4 && /ies$/.test(word)) return word.slice(0, -3);
  return word.length > 3 && /[^su]s$/.test(word) ? word.slice(0, -1) : word;
}

/** The dates a description names, and the text without them. */
function dates(text, now) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = (y, m, d = 1) => new Date(y, m, d).getTime();
  const [Y, M] = [now.getFullYear(), now.getMonth()];
  const week = new Date(Y, M, now.getDate() - (now.getDay() + 6) % 7);
  const shift = (base, days) => at(base.getFullYear(), base.getMonth(), base.getDate() + days);
  let range = null, year = null;
  const take = (pattern, make) => {
    if (range) return;
    const m = text.match(pattern);
    const made = m && make(m);
    if (made) { range = made; text = text.replace(m[0], " "); }
  };
  take(/\btoday\b/, () => [day.getTime(), null]);
  take(/\byesterday\b/, () => [shift(day, -1), day.getTime()]);
  take(/\bthis week\b/, () => [week.getTime(), null]);
  take(/\blast week\b/, () => [shift(week, -7), week.getTime()]);
  take(/\bthis month\b/, () => [at(Y, M), null]);
  take(/\blast month\b/, () => [at(Y, M - 1), at(Y, M)]);
  take(/\bthis year\b/, () => { year = String(Y); return [at(Y, 0), null]; });
  take(/\blast year\b/, () => { year = String(Y - 1); return [at(Y - 1, 0), at(Y, 0)]; });
  // "two weeks ago" is a rough memory, so it allows a margin either side.
  take(/\b(\d{1,2}|an?|one|two|three|four|five|six|(?:a )?couple(?: of)?|(?:a )?few) (day|week|month|year)s? ago\b/, m => {
    const n = Number(m[1]) || NUMBER[m[1].replace(/^a (?=c|f)| of$/g, "")];
    const span = { day: 1, week: 7, month: 30, year: 365 }[m[2]];
    const slack = Math.max(1, span * 0.6);
    return n && [now.getTime() - (n * span + slack) * DAY, now.getTime() - Math.max(0, n * span - slack) * DAY];
  });
  take(/\b(last|this|in|in the|from|from the)? ?(spring|summer|fall|autumn|winter)(?: (?:of )?(20\d\d|19\d\d))?\b/, m => {
    if (!m[1] && !m[3]) return null;
    const start = SEASONS[m[2]];
    let y = Number(m[3]) || Y;
    if (!m[3] && at(y, start) > now.getTime()) y--;
    if (!m[3] && m[1] === "last" && at(y, start + 3) > now.getTime()) y--;
    return [at(y, start), at(y, start + 3)];
  });
  const names = MONTHS.map(name => `${name}|${name.slice(0, 3)}`).join("|") + "|sept";
  take(new RegExp(String.raw`\b(?:(last|in|from|since|around|during|of|this) )?(${names})(?: (?:of )?(20\d\d|19\d\d))?\b`), m => {
    // "may" and "mar" are ordinary letters unless something makes them a month.
    if (!m[1] && !m[3] && m[2].length < 4) return null;
    const month = MONTHS.findIndex(name => name.startsWith(m[2].slice(0, 3)));
    let y = Number(m[3]) || Y;
    if (!m[3] && at(y, month) > now.getTime()) y--;
    return [at(y, month), m[1] === "since" ? null : at(y, month + 1)];
  });
  take(/\b(20\d\d|19\d\d)\b/, m => { year = m[1]; return [at(Number(year), 0), at(Number(year) + 1, 0)]; });
  return { text, after: range?.[0] ?? null, before: range?.[1] ?? null, year };
}

/**
 * "the lease pdf from March" as a native search: words with their synonyms,
 * file types, a date range and one place.
 */
export function describeFind(description, now = new Date()) {
  let text = flat(description).toLowerCase().replace(/\b([a-z])-(\d{1,2})\b/g, "$1$2").replace(/[’']s\b/g, "").replace(/[’']/g, "").slice(0, 300);
  let place = null;
  text = text.replace(/\b(?:in|on|from|inside) (?:my |the )?(desktop|downloads?|documents|pictures|videos|music)(?: folder)?\b/, (_, name) => { place = PLACES[name]; return " "; });
  const types = new Set(), words = [];
  text = text.replace(WORD_DOC, () => { ["docx", "doc"].forEach(t => types.add(t)); return " "; });
  const when = dates(text, now);
  for (const raw of when.text.match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (FILLER.has(raw)) continue;
    const type = TYPES.find(([pattern]) => pattern.test(raw))?.[1];
    if (type) { type.forEach(t => types.add(t)); continue; }
    if (SCREENSHOT.test(raw)) PHOTO.forEach(t => types.add(t));
    const word = stem(raw);
    const same = SYNONYMS.find(group => group.includes(word)) ?? [];
    const options = [...new Set([word, ...same.map(w => w.replace(/ /g, ""))])];
    if (!words.some(known => known[0] === word)) words.push(options);
  }
  return { words: words.slice(0, 12), types: [...types], after: when.after, before: when.before, year: when.year, place };
}
const says = find => find.words.length || find.types.length || find.after !== null || find.before !== null;

// ------------------------------------------------------------ plain words

const LEAD = String.raw`^(?:(?:hey |ok |okay )?athena[,:]? )?(?:please )?(?:(?:can|could|would|will) you )?(?:please )?`;
const END = String.raw`(?: for me)?(?:,? please)?[.!?]*$`;
const re = body => new RegExp(LEAD + body + END, "i");
const UNDO = re(String.raw`(?:(?:undo|reverse|take back) (?:(?:that|the|my|your|last|the last) )?(?:tidy|tidying|tidy up|clean ?up|sorting|sort|moves?|folder)|put (?:them|everything|(?:all )?(?:the|my) files|those files|it all)(?: all)? back(?: (?:where|how) (?:they|it) (?:were|was|came from))?)`);
const UNDO_BARE = re(String.raw`(?:undo(?: (?:that|it|this))?|put (?:it|that) back)`);
const TIDY = re(String.raw`(?:tidy|clean|organi[sz]e|sort|declutter)(?: up| out)? (?:up )?(?:my |the )?(.+?)(?: folder)?(?: (?:up|out))?(?: (?:by|into) (types?|kinds?|months?|dates?))?`);
const GATHER = re(String.raw`(?:put|move|gather|collect) (?:all |every )?(?:(?:of )?(?:my|the) )?(.+?) (?:from|in|on) (?:my |the )?(.+?)(?: folder)? (?:into|in|to) (?:an? |the |my )?(?:new )?(?:folder (?:called |named )?)?["“']?([^"”']+?)["”']?(?: folder)?`);
const OPEN = re(String.raw`(?:open|launch|start|run)(?: up)? (.+?)`);
const FIND = re(String.raw`(?:help me )?(?:find|locate|look for|search for|where(?:[’']s| is| are| did i (?:put|save|leave))) (.+?)`);
const FILE_NOUN = /\b(?:files?|documents?|docs?|papers?|pdfs?|spreadsheets?|excel|word doc\w*|presentations?|powerpoints?|slides|decks?|photos?|pictures?|images?|screenshots?|videos?|recordings?|resume|cv|invoices?|receipts?|contracts?|lease|essay|letter|notes|report|zip|tax(?:es| returns?| forms?)|w-?2s?|1099s?|(?:bank )?statements?|warrant(?:y|ies)|manuals?|report cards?|transcripts?|certificates?|diplomas?|(?:insurance )?polic(?:y|ies)|budget)\b/i;
const MINE = /\b(?:my|did i (?:put|save|leave)|that i|i (?:saved|downloaded|made|wrote|signed|got|took|put|had|was)|on (?:my|this|the) (?:pc|computer|laptop|desktop)|in (?:my )?(?:downloads|documents|pictures))\b|^(?:please )?(?:help me )?(?:find|locate|look for) the (?:pdf|file|document|spreadsheet|photo|picture|screenshot|letter|invoice|receipt|contract)s? (?:from|with|about|i)\b/i;
const ORDINAL = { first: 1, top: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, last: -1 };

/** "it", "the second one" or "number 3" as an index into the last results. */
function pick(what, count) {
  const m = what.toLowerCase().match(/^(?:(it|that|that one|that file|the file)|(?:the )?(first|top|second|third|fourth|fifth|sixth|seventh|eighth|last)(?: (?:one|file|result))?|(?:number |no\.? |#)?(\d))$/);
  if (!m || !count) return -1;
  const n = m[1] ? 1 : m[2] ? ORDINAL[m[2]] : Number(m[3]);
  const index = n < 0 ? count - 1 : n - 1;
  return index < count ? index : -1;
}

/**
 * What the owner asked for in plain words, or null for ordinary chat.
 * @param {object} ctx { folders: names she may work in, found: last results,
 *   tidied: the last answer was a tidy }
 */
export function parsePcRequest(content, { folders = [], found = [], tidied = false } = {}) {
  const text = flat(content);
  if (!text || text.length > 200 || /\n/.test(String(content).trim())) return null;
  if (UNDO.test(text) || tidied && UNDO_BARE.test(text)) return { action: "undo" };
  const folder = name => {
    const key = name.toLowerCase().replace(/^(?:my|the) /, "").replace(/ folder$/, "");
    return folders.find(f => f.toLowerCase() === key) ?? (Object.hasOwn(PLACES, key) ? PLACES[key] : null);
  };
  let m = text.match(TIDY);
  if (m && folder(m[1])) return { action: "tidy", folder: folder(m[1]), how: /^(?:month|date)/i.test(m[2] ?? "") ? "month" : "type" };
  m = text.match(GATHER);
  if (m && folder(m[2]) && says(describeFind(m[1]))) return { action: "tidy", folder: folder(m[2]), how: "match", files: m[1], into: tidyName(m[3]) };
  m = text.match(OPEN);
  if (m && m[1].length <= 80) {
    const index = pick(m[1], found.length);
    if (index >= 0) return { action: "open", what: found[index].path, sure: true };
    return { action: "open", what: folder(m[1]) ?? m[1], sure: false };
  }
  m = text.match(FIND);
  if (m && MINE.test(text) && FILE_NOUN.test(m[1]) && says(describeFind(m[1]))) return { action: "find", description: m[1] };
  return null;
}
const tidyName = raw => { const name = flat(raw).replace(/[.]+$/, ""); return name.charAt(0).toUpperCase() + name.slice(1); };

/** The same request in the shape the model's tool call has. */
export function pcCall(request, id = "pc") {
  const call = (name, args) => ({ id, name, arguments: JSON.stringify(args) });
  if (request.action === "find") return call("find_files", { description: request.description });
  if (request.action === "open") return call("open_on_pc", { what: request.what });
  return call("tidy_folder", { folder: request.folder, how: request.how, ...(request.how === "match" ? { files: request.files, into: request.into } : {}) });
}

// ------------------------------------------------------------ native steps

/** Refusals that need no disk. Returns a reason, or "". */
export function pcRefusal(name, args) {
  if (Object.values(args).some(value => typeof value === "string" && quiet(value)))
    return "Aegis refused: the request matches a known injection or secret pattern.";
  if (name === "find_files" && !says(describeFind(args.description)))
    return "Describe the file with a word from its name, its kind or when it was used.";
  if (name === "tidy_folder" && args.how === "match" && !(args.into?.trim() && args.files?.trim() && says(describeFind(args.files))))
    return "To gather files, say which files and the name of the folder they go into.";
  return "";
}

export async function runFind(invoke, args, now = new Date()) {
  const find = describeFind(args.description, now);
  const out = await invoke("tool_find_files", { request: find });
  const files = (Array.isArray(out?.files) ? out.files : []).filter(f => typeof f?.path === "string" && typeof f.name === "string")
    // A name can carry an instruction as easily as a page can.
    .filter(f => !quiet(f.path)).map(f => Object.freeze({ path: f.path, name: f.name, folder: String(f.folder ?? ""), modified: Number(f.modified) || 0, inside: f.inside === true }));
  return Object.freeze({ files: Object.freeze(files), total: Math.max(Number(out?.total) || 0, files.length), complete: out?.complete === true, exact: out?.exact === true });
}

export function dayOf(ms, now = new Date()) {
  if (!ms) return "date unknown";
  const d = new Date(ms), days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / DAY);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${d.getDate()} ${MONTHS[d.getMonth()].replace(/^./, c => c.toUpperCase())} ${d.getFullYear()}`;
}
const partial = found => found.complete ? "" : " There was too much to look through in one go, so I may have missed some. Naming a folder helps.";

/** For the model: the facts, one file per line. */
export function findText(found, now = new Date()) {
  if (!found.files.length) return `No file fits that description.${partial(found)}`;
  return [`${plural(found.total, "file")} fit${found.total === 1 ? "s" : ""}${found.exact ? "" : " only part of the description"}. Best first. Use the path with read_file or open_on_pc.`,
    ...found.files.map(f => `${f.path} (changed ${dayOf(f.modified, now)}${f.inside ? ", the words are inside it" : ""})`)].join("\n") + partial(found);
}
/** For the owner. The files themselves are on the card under the answer. */
export function findReply(found) {
  if (!found.files.length) return `I looked, and nothing fits that.${partial(found)} Try a word from its name, what kind of file it is, or roughly when you used it.`;
  const more = found.total > found.files.length ? ` These are the best ${found.files.length} of ${found.total}.` : "";
  const lead = !found.exact ? `Nothing fits all of that, but ${found.files.length === 1 ? "this is" : "these are"} close.`
    : found.files.length === 1 ? "I found it." : `I found ${found.total} that fit, best match first.`;
  return `${lead}${more}${partial(found)} Say “open ${found.files.length === 1 ? "it" : "the first one"}”, or press Open.`;
}

/** Plan a tidy, an undo or an open: what the card shows, and its ticket. */
export async function planPcStep(invoke, name, args, now = new Date()) {
  if (name === "open_on_pc") {
    const { place, ...search } = describeFind(args.what, now);
    const view = await invoke("pc_plan_open", { what: args.what, search: { ...search, place } });
    if (view?.kind === "choose") {
      const found = await runFind(async () => ({ files: view.choices, total: view.choices?.length, complete: true, exact: true }), { description: args.what }, now);
      return { choose: found };
    }
    if (!view?.ticket || typeof view.name !== "string") throw new Error("The app could not say what it would open.");
    return { ticket: view.ticket, name: view.name, kind: view.kind,
      preview: Object.freeze({ title: view.kind === "app" ? "Open this app on your PC?" : `Open this ${view.kind === "folder" ? "folder" : "file"} on your PC?`,
        body: view.place ? `${view.name}\nIn ${view.place}` : view.name, look: Object.freeze({ open: view.name, kind: view.kind, place: view.place ?? "" }) }) };
  }
  const view = name === "undo" ? await invoke("pc_plan_undo", {}) : await invoke("pc_plan_tidy", { request: {
    folder: args.folder, how: args.how, offset_minutes: -now.getTimezoneOffset(),
    ...(args.how === "match" ? { find: describeFind(args.files, now), into: args.into.trim() } : {}) } });
  if (!view?.ticket || !Array.isArray(view.groups)) throw new Error("The app could not list the moves.");
  const back = name === "undo";
  const body = view.groups.map(g => `${back ? "Back to " : ""}${g.folder}  (${g.files.length})\n${g.files.map(f => `   ${f}`).join("\n")}`).join("\n\n");
  const staying = [view.left > 0 && (back ? `${plural(view.left, "file")} moved since, so ${view.left === 1 ? "it stays" : "they stay"} put.` : `${plural(view.left, "other file")} stay${view.left === 1 ? "s" : ""} where ${view.left === 1 ? "it is" : "they are"}.`),
    view.more > 0 && `${view.more} more fit. Ask again afterwards for the next batch.`].filter(Boolean), stays = staying.join(" ");
  return { ticket: view.ticket, name: view.folder, kind: back ? "undo" : "tidy",
    preview: Object.freeze({
      title: back ? `Put ${plural(view.count, "file")} in ${view.folder} back where ${view.count === 1 ? "it was" : "they were"}?`
        : `Move ${plural(view.count, "file")} inside ${view.folder}? Nothing is deleted, and you can undo it.${stays ? ` ${stays}` : ""}`,
      body: back && stays ? `${body}\n\n${stays}` : body,
      look: Object.freeze({ back, notes: [!back && "Nothing is deleted, and you can undo it.", ...staying].filter(Boolean),
        head: back ? "" : `Move ${plural(view.count, "file")} inside ${view.folder}?`, groups: view.groups }) }) };
}

/** What pc_move or pc_open reported, in words. */
export function doneText(out, kind = "") {
  if (typeof out?.opened === "string") return `Opened ${out.opened}.`;
  const r = out?.report;
  if (!r || !Array.isArray(r.groups)) throw new Error("The app did not say what it did.");
  const skipped = r.skipped?.length ? ` I left ${plural(r.skipped.length, "file")} alone: ${r.skipped.slice(0, 5).join(", ")}${r.skipped.length > 5 ? ` and ${r.skipped.length - 5} more` : ""}.` : "";
  if (!r.moved) return `Nothing moved.${skipped}`;
  if (r.undone || kind === "undo") return `Done. ${plural(r.moved, "file")} ${r.moved === 1 ? "is" : "are"} back where ${r.moved === 1 ? "it was" : "they were"}.${skipped}`;
  const where = r.groups.map(([name, count]) => `${count} to ${name}`).join(", ");
  return `Done. I moved ${plural(r.moved, "file")} in ${r.folder}: ${where}.${skipped} Say “undo that tidy” and I will put everything back.`;
}

// ------------------------------------------------------------ what it looks like

const FAMILIES = [["picture", [...PHOTO, "svg", "raw", "psd"]], ["pdf", ["pdf"]], ["sheet", ["xlsx", "xls", "xlsm", "ods", "csv", "numbers"]], ["slides", ["pptx", "ppt", "odp", "key"]],
  ["media", ["mp4", "mov", "mkv", "avi", "wmv", "webm", "m4v", "mp3", "wav", "flac", "m4a", "ogg", "aac", "wma"]]];
/** The kind of a file and the letters on its sign, from its name: "cat.jpg" is a picture, JPG. */
export function fileSign(name) {
  const ending = /[^.]\.([\p{L}\p{N}]{1,5})$/u.exec(String(name ?? ""))?.[1].toLowerCase() ?? "";
  return { family: FAMILIES.find(([, endings]) => endings.includes(ending))?.[0] ?? "other", letters: ending.toUpperCase() };
}
const GLYPHS = { Pictures: "app-photos", Videos: "app-recording", Music: "app-music", Documents: "app-document", Spreadsheets: "app-graphs", Presentations: "app-studio", Installers: "app-pc" };
const glyph = (document, icon) => { const node = document.createElement("i"); node.className = "pc-glyph"; node.style.setProperty("--icon", `url(./assets/olympus/${icon}.svg)`); node.setAttribute("aria-hidden", "true"); return node; };
/** A real name on this PC: shown as it is, never translated. */
const real = (document, tag, text) => { const node = document.createElement(tag); node.textContent = text; node.translate = false; return node; };
function sign(document, name) {
  const { family, letters } = fileSign(name);
  if (!letters) return glyph(document, "app-document");
  const node = real(document, "i", letters); node.className = "file-sign"; node.dataset.family = family; node.setAttribute("aria-hidden", "true"); return node;
}

/** One folder to tidy, as something to press. */
export function folderChoice(document, name, chosen) {
  const label = document.createElement("label"), input = document.createElement("input");
  input.type = "radio"; input.name = "pc-folder"; input.value = name; input.checked = chosen;
  label.append(input, real(document, "span", name)); return label;
}

/**
 * What waits for a yes, drawn: every file under the folder it goes to, or the
 * one thing that opens. Nothing is left out or cut short; it says what the
 * plain text of the preview says.
 */
export function planLook(document, look) {
  const box = document.createElement("div"); box.className = "pc-plan";
  if (look.open) {
    const row = document.createElement("div"), words = document.createElement("span"); row.className = "pc-one";
    words.append(real(document, "strong", look.open));
    if (look.place) { const place = document.createElement("small"); place.textContent = `In ${look.place}`; words.append(place); }
    row.append(look.kind === "file" ? sign(document, look.open) : glyph(document, look.kind === "folder" ? "app-folders" : "app-pc"), words); box.append(row); return box;
  }
  if (look.notes.length) { const note = document.createElement("p"); note.append(...look.notes.flatMap(text => { const part = document.createElement("span"); part.textContent = text; return [part, " "]; })); box.append(note); }
  const list = document.createElement("ul"); list.tabIndex = 0; list.setAttribute("aria-label", "Every file that moves");
  for (const group of look.groups) {
    const row = document.createElement("li"), head = document.createElement("div"), files = document.createElement("ul"), count = document.createElement("small");
    const name = look.back ? document.createElement("strong") : real(document, "strong", group.folder);
    if (look.back) name.textContent = `Back to ${group.folder}`;
    count.textContent = plural(group.files.length, "file"); head.append(glyph(document, !look.back && Object.hasOwn(GLYPHS, group.folder) ? GLYPHS[group.folder] : "app-folders"), name, count);
    files.append(...group.files.map(file => real(document, "li", file))); row.append(head, files); list.append(row);
  }
  box.append(list); return box;
}

/** The files she found, each with its own Open button. */
export function foundCard(document, files, open, now = new Date()) {
  const list = document.createElement("ul");
  list.className = "found-files"; list.setAttribute("aria-label", "Files she found");
  for (const file of files) {
    const row = document.createElement("li"), words = document.createElement("span"), name = real(document, "strong", file.name), where = document.createElement("small");
    where.textContent = `${file.folder} · changed ${dayOf(file.modified, now)}${file.inside ? " · words found inside" : ""}`;
    words.append(name, where);
    const button = document.createElement("button");
    button.type = "button"; button.className = "message-action"; button.textContent = "Open";
    button.setAttribute("aria-label", `Open ${file.name}`);
    button.addEventListener("click", () => open(file));
    row.append(sign(document, file.name), words, button); list.append(row);
  }
  return list;
}
