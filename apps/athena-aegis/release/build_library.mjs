// LIBRARY-1: the list of free books that ships with Athena.
//
//   node release/build_library.mjs <folder> [ui/vendor/library]
//
// The folder holds two files, both free to use:
//   rdf-files.tar.bz2  https://www.gutenberg.org/cache/epub/feeds/rdf-files.tar.bz2
//                      (Project Gutenberg's catalog, public domain)
//   download.csv       https://open.umn.edu/opentextbooks/download.csv
//                      (Open Textbook Library's records, CC0)
// Fetch them once for a build. Gutenberg asks programs to use these files and
// not to walk through its pages. Books that are still in copyright and shown
// there by leave of their writers stay on the list: they are free to read too.
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { plain } from "../ui/book-source.mjs";

const [folder, out = new URL("../ui/vendor/library", import.meta.url).pathname] = process.argv.slice(2);
const words = text => String(text ?? "").replace(/ ?[:;]? ?\$b /g, ": ").replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(code)).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").replace(/[\s\u0000-\u001f\u200b-\u200f\u2028\u2029]+/g, " ").trim();
const all = (text, pattern) => [...text.matchAll(pattern)].map(hit => words(hit[1]));

/** Gutenberg's own shelves, "Category: Crime, Thrillers & Mystery", to the kinds in ui/library-catalog.mjs. */
const SHELVES = [["n", /^Novels|^Classics of Literature|^(?:American|British|French|German|Russian|Other) Literature|^Literature - Other/], ["m", /^Crime|Mystery/], ["f", /^Science-Fiction/], ["v", /^Adventure/], ["r", /^Romance/], ["u", /^Humou?r/], ["s", /^Short Stories/], ["k", /^Children/], ["y", /^Mythology/], ["p", /^Poetry/], ["d", /^Plays/],
  ["h", /^History|^Archaeology/], ["b", /^Biographies/], ["c", /^Science -|^Mathematics|^Environmental|^Nature|^Animals/], ["e", /^Engineering|^Technology|^Computers/], ["o", /^Philosophy|^Psych/], ["g", /^Religi/], ["l", /^Politic|^Law|^Econom|^Business|^Sociology|^Gender|^Culture/], ["a", /^Art|^Music|^Architecture|^Design|^Fashion/], ["q", /^Cooking|^Health|^Nutrition|^How To|^Drugs|^Sports|^Parenthood/], ["j", /^Travel/], ["w", /^Language|^Encyclop|^Essays|^Teaching|^Journalism|^Research|^Reports/], ["x", /Horror|Gothic/]];
const SAID = [["x", /\b(?:ghost stories|horror tales|gothic fiction|vampires|supernatural -- fiction)\b/i], ["y", /\b(?:fairy tales|legends|mythology|folklore)\b/i], ["n", /^$/]];
const surnameLast = full => {
  // "Sunzi, active 6th century B.C.", "Marcus Aurelius, Emperor of Rome": what somebody was is no name.
  const name = full.split(", ").filter((part, at) => !at || !/\d|^active\b|\bof\b|^(?:Saint|graf|Baron|Baroness|Lord|Lady|Sir|Earl|Countess|Mrs\.?|Dr\.?)$/i.test(part)).join(", ");
  const [last, first, ...rest] = name.replace(/\s*\([^)]*\)/g, "").split(", "); return first && !rest.length ? `${first} ${last}` : first ? `${first} ${last}${/^(?:Jr|Sr|II|III)/.test(rest[0]) ? `, ${rest[0]}` : ""}` : last; };

const books = [], left = { sound: 0, file: 0 }, shelves = new Map();
function one(xml) {
  const id = /<pgterms:ebook rdf:about="ebooks\/(\d+)"/.exec(xml)?.[1]; if (!id) return;
  if (!/<rdf:value>Text<\/rdf:value>/.test(xml)) { left.sound++; return; }
  if (!xml.includes(`ebooks/${id}.epub3.images"`)) { left.file++; return; }
  const title = words(/<dcterms:title>([\s\S]*?)<\/dcterms:title>/.exec(xml)?.[1]); if (!title) return;
  const writers = [...xml.matchAll(/<dcterms:creator>[\s\S]*?<pgterms:name>([\s\S]*?)<\/pgterms:name>/g)].map(hit => surnameLast(words(hit[1])));
  const blocks = all(xml, /<dcterms:subject>([\s\S]*?)<\/dcterms:subject>/g).length ? [...xml.matchAll(/<dcterms:subject>([\s\S]*?)<\/dcterms:subject>/g)].map(hit => hit[1]) : [];
  const subjects = blocks.filter(block => block.includes("terms/LCSH")).map(block => words(/<rdf:value>([\s\S]*?)<\/rdf:value>/.exec(block)?.[1]));
  const classes = blocks.filter(block => block.includes("terms/LCC")).map(block => words(/<rdf:value>([\s\S]*?)<\/rdf:value>/.exec(block)?.[1]));
  const categories = [...xml.matchAll(/<pgterms:bookshelf>[\s\S]*?<rdf:value>Category: ([\s\S]*?)<\/rdf:value>/g)].map(hit => words(hit[1]));
  for (const name of categories) shelves.set(name, (shelves.get(name) ?? 0) + 1);
  let kinds = SHELVES.filter(([, pattern]) => categories.some(name => pattern.test(name))).map(([code]) => code); const told = subjects.join(" | ");
  for (const [code, pattern] of SAID) if (!kinds.includes(code) && pattern.test(told)) kinds.push(code);
  // "Literature" holds poems, plays and essays too: those are no novels.
  if (kinds.includes("n") && !categories.includes("Novels") && (kinds.some(code => "pdwhb".includes(code)) || !/fiction/i.test(told))) kinds = kinds.filter(code => code !== "n");
  if (!kinds.length) kinds = [["P", /fiction/i.test(told) ? "n" : "w"], ["D", "h"], ["E", "h"], ["F", "h"], ["Q", "c"], ["B", "o"], ["T", "e"], ["N", "a"], ["M", "a"], ["G", "j"], ["R", "q"], ["H", "l"], ["J", "l"], ["K", "l"], ["L", "w"]].filter(([letter]) => classes[0]?.startsWith(letter)).map(([, code]) => code);
  const named = new Set(plain(`${title} ${writers.join(" ")}`).split(" ")), about = [...new Set(plain(told).split(" "))].filter(word => (word.length > 2 || /^\d{4}$/.test(word)) && !named.has(word) && !/^(?:and|the|for|etc|fiction|early|from|into|with|works|\d{1,3}(?:st|nd|rd|th)?|century|juvenile|literature|history)$/.test(word)).slice(0, 14);
  const languages = [...xml.matchAll(/<dcterms:language>[\s\S]*?<rdf:value[^>]*>([\s\S]*?)<\/rdf:value>/g)].map(hit => words(hit[1]));
  books.push({ id, title: title.slice(0, 200), author: writers.slice(0, 3).join(", ").slice(0, 120), languages: languages.join(" ") || "en", kinds: kinds.join(""), about: about.join(" "), read: Number(/<pgterms:downloads[^>]*>(\d+)</.exec(xml)?.[1] ?? 0) });
}
await new Promise((done, failed) => {
  const tar = spawn("tar", ["-xjOf", join(folder, "rdf-files.tar.bz2")], { stdio: ["ignore", "pipe", "inherit"] }); let rest = ""; tar.stdout.setEncoding("utf8");
  tar.stdout.on("data", text => { rest += text; const parts = rest.split("</rdf:RDF>"); rest = parts.pop(); parts.forEach(one); }); tar.on("error", failed); tar.on("close", code => code ? failed(new Error(`tar: ${code}`)) : done());
});
if (books.length < 60000) throw new Error(`Only ${books.length} books: is the catalog whole?`);
books.sort((a, b) => b.read - a.read || a.id - b.id);

function csv(text) { const rows = [[]]; let cell = "", quoted = false; for (let at = 0; at < text.length; at++) { const letter = text[at]; if (quoted) { if (letter !== '"') cell += letter; else if (text[at + 1] === '"') { cell += '"'; at++; } else quoted = false; } else if (letter === '"') quoted = true; else if (letter === "," || letter === "\n") { rows.at(-1).push(cell.replace(/\r$/, "")); cell = ""; if (letter === "\n") rows.push([]); } else cell += letter; } if (cell || rows.at(-1).length) rows.at(-1).push(cell); return rows.filter(row => row.length > 1); }
const TAUGHT = [["c", /^(?:Natural Sciences|Mathematics|Medicine)/], ["e", /^(?:Computer|Engineering)/], ["l", /^(?:Business|Social Sciences|Law)/], ["o", /Philosophy|Psychology/], ["h", /History/], ["a", /Arts/], ["w", /Languages|Linguistics|Education|Journalism|Rhetoric|Student/], ["q", /Medicine|Nursing/]];
const LICENCE = { "No Rights Reserved": "Public domain", "Free Documentation License (GNU)": "GNU FDL" };
const [head, ...rows] = csv(readFileSync(join(folder, "download.csv"), "utf8")), column = Object.fromEntries(head.map((name, at) => [name, at]));
const textbooks = rows.map(row => {
  const get = name => words(row[column[name]]), subjects = [get("Subject 1"), get("Subject 2")].filter(Boolean), files = Array.from({ length: 6 }, (_, at) => [get(`Type ${at + 1}`), get(`URL ${at + 1}`)]);
  const file = files.map(([type, url]) => { const [address] = url.replace(/^http:/, "https:").split("?error="); return type === "eBook" && /^https:\/\/\S+(?:\.epub|\/open\/download\?type=epub)$/i.test(address) ? address : ""; }).find(Boolean) ?? "";
  const author = get("Contributors").split(/ - (?:Author|Editor|Contributor|Illustrator|Translator)s?\b[;,\/ ]*/i).map(name => name.trim()).filter(Boolean).slice(0, 3).join(", ") || get("Publisher");
  return [get("Otl id"), get("Title").slice(0, 200), author.slice(0, 120), "en", `t${TAUGHT.filter(([, pattern]) => subjects.some(name => pattern.test(name))).map(([code]) => code).join("")}`, plain(subjects.join(" ")), LICENCE[get("License")] ?? get("License"), file, get("Library URL")];
}).filter(row => /^\d+$/.test(row[0]) && row[1] && row[8].startsWith("https://open.umn.edu/"));

/** The names that work without the word "book": "read me Moby Dick". One word alone is taken when it is no everyday word. */
const EVERYDAY = new Set("poems essays plays fables stories tales letters memoirs history news calendar email mail notes music chess weather lists list bible life love home faith walking food space time grammar".split(" ")), famous = {};
for (const book of books.filter(book => book.languages === "en").slice(0, 1500)) {
  const first = book.title.split(/[:;]| — /)[0], names = [book.title, first, first.split(/, or,? | \(/i)[0]];
  for (const name of new Set(names.map(plain))) if (name.length > 3 && name.length < 70 && !EVERYDAY.has(name) && !/^(?:my|your) |^(?:complete )?(?:works|poems|stories)\b/.test(name) && !Object.hasOwn(famous, name)) famous[name] = [Number(book.id), first.slice(0, 90)];
}
// How people call some of them.
for (const [name, id] of Object.entries({ bible: 10, "king james bible": 10, "holy bible": 10, "huckleberry finn": 76, "huck finn": 76, "tom sawyer": 74, "dr jekyll and mr hyde": 43, "jekyll and hyde": 43, "war and peace": 2600, odyssey: 1727, iliad: 6130, "don quixote": 996, "grimms fairy tales": 2591, "brothers grimm": 2591, "les miserables": 135, "robinson crusoe": 521, "gullivers travels": 829, "phantom of the opera": 175, "peter pan": 16, "divine comedy": 8800, "hunchback of notre dame": 2610, "three musketeers": 1257 })) {
  const book = books.find(book => book.id === String(id)); if (!book) throw new Error(`${name} is not in the catalog`); famous[name] = [id, book.title.split(/[:;]/)[0].slice(0, 90)]; console.log(name, "=", book.title.slice(0, 60));
}
const pack = (name, note, rows) => { const text = `# ${note}\n${rows.map(row => row.map(cell => String(cell).replaceAll("\t", " ")).join("\t")).join("\n")}\n`, bytes = gzipSync(text, { level: 9 }); writeFileSync(join(out, `${name}.txt.gz`), bytes); console.log(name, rows.length, text.length, bytes.length); };
pack("books", "Project Gutenberg's catalog, public domain, https://www.gutenberg.org/ebooks/offline_catalogs", books.map(book => [book.id, book.title, book.author, book.languages, book.kinds, book.about]));
pack("textbooks", "Open Textbook Library, records CC0, https://open.umn.edu/opentextbooks", textbooks);
writeFileSync(new URL("../ui/library-famous.mjs", import.meta.url), `// LIBRARY-1: the best known books by name, made by release/build_library.mjs from Project Gutenberg's catalog.\nexport const FAMOUS = Object.freeze(${JSON.stringify(famous).replaceAll("],", "],\n")});\n`);
console.log("left out", left, "textbooks with a file", textbooks.filter(row => row[7]).length, "names", Object.keys(famous).length);
if (process.env.SHELVES) console.log([...shelves].sort((a, b) => b[1] - a[1]).map(([name, many]) => `${many} ${name}`).join("\n"));
const many = {}; for (const { kinds } of books) for (const code of kinds || "-") many[code] = (many[code] ?? 0) + 1; console.log(many);
