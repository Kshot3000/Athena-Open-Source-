// OWN-WORDS-1: what the pages say themselves is known in every language.
// Texts are read from the source: a new one that is missing in ui/lang/*.mjs
// stands in English in the middle of a German page.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { makeTranslator } from "../ui/language.mjs";
import { answerAbroad } from "../ui/answer-abroad.mjs";

const UI = new URL("../ui/", import.meta.url), read = name => readFileSync(new URL(name, UI), "utf8");
const german = makeTranslator((await import("../ui/lang/de.mjs")).default), flat = text => text.replace(/\s+/g, " ").trim();
const known = text => { if (german(text) !== null) return true; try { const said = answerAbroad(text, "de", german); return said != null && said !== text; } catch { return false; } };

/** Names, and examples the owner types in English on purpose. */
const AS_THEY_ARE = new Set(["Athena", "Qwen", "Kshot3000 on GitHub", "@kshot9000 on X", "Google News", "© OpenStreetMap contributors · Protomaps", "remember that", "forget that", "ABCD-EFGH-JKMN", "JSON", "CSV", "PDF", "example.com", "Anna Ben Cara Dan Emma Finn", "Rex - our dog Lisbon - where we met orange", "every weekday at 7:30 tell me the weather, my calendar and the news"]);

test("every text that stands in index.html is translated", () => {
  const entity = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: "\u00a0", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", times: "×", middot: "·", copy: "©" };
  const plain = text => flat(text.replace(/&(#x?[\da-f]+|\w+);/gi, (all, name) => name[0] === "#" ? String.fromCodePoint(name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1))) : entity[name] ?? all));
  const page = read("index.html").replace(/^[\s\S]*?<body/, "<body").replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|svg|pre|code|textarea)\b[\s\S]*?<\/\1>/g, match => /^<textarea/.test(match) ? match.replace(/>[\s\S]*$/, ">") : "\u0001")
    .replace(/<(\w+)\b[^>]*\btranslate="?no"?[^>]*>[\s\S]*?<\/\1>/g, "\u0001");
  const texts = [...page.split(/<[^>]*>|\u0001/), ...[...page.matchAll(/\s(?:aria-label|title|placeholder|alt|data-label)="([^"]*)"/g)].map(found => found[1])].map(plain);
  const english = [...new Set(texts)].filter(text => /\p{L}{2}/u.test(text) && !AS_THEY_ARE.has(text) && !/^Borders: Natural Earth\./.test(text) && !known(text));
  assert.deepEqual(english, [], "add these to all five ui/lang/*.mjs");
});

test("the short messages of the pages are translated, but for a few", () => {
  const missing = [];
  for (const file of readdirSync(UI).filter(name => /-view\.mjs$|^app\.js$/.test(name))) {
    // What a page answers to a sentence that is only ever read in English stands between two marks.
    const source = read(file).replace(/\/\* asked in English only \*\/[\s\S]*?\/\* for every language \*\//g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[\s;{}])\/\/[^\n]*/g, "$1");
    const look = (raw, before) => {
      const text = flat(raw.replace(/\\u\{([\da-f]{1,6})\}|\\u([\da-f]{4})/gi, (_, long, short) => String.fromCodePoint(parseInt(long ?? short, 16))).replace(/\\(.)/g, "$1"));
      if (!/\p{L}{3}/u.test(text) || text.length > 400) return;
      const shown = /^[“A-Z][^<>{}=]*\s[\p{L}\d]/u.test(text) || /(?:textContent=|label|title|placeholder|say\(|tell\(|status\(|note\()[^"`]{0,24}$/i.test(before) && /^[A-Z]/.test(text);
      if (shown && !/^[A-Z]{2,}|^M[\d.]+ |[<>]|\(\?|&&|=>/.test(text) && !known(text)) missing.push(`${file}: ${text.slice(0, 160)}`);
    };
    for (const found of source.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) look(found[1], source.slice(Math.max(0, found.index - 40), found.index));
    for (const found of source.matchAll(/`((?:[^`\\$]|\\.|\$(?!\{)|\$\{[^{}`]*\})*)`/g)) look(found[1].replace(/\$\{[^}]*\}/g, "7"), source.slice(Math.max(0, found.index - 40), found.index));
  }
  // What is left are words for her model, names, and answers to things that are only asked in English.
  const MOST = 245;
  assert.ok(missing.length <= MOST, `${missing.length} texts stand in English in every language, ${MOST} are allowed. Add the new ones to all five ui/lang/*.mjs:\n${missing.join("\n")}`);
});

test("LESSON-NAMES-1: every course names all its lessons in every language", async () => {
  const { COURSES } = await import("../ui/lesson-courses.mjs"), courses = COURSES.filter(course => course.kind !== "tongue");
  for (const code of ["de", "es", "fr", "it", "pt"]) {
    const names = (await import(`../ui/lang/lessons/${code}.mjs`)).default;
    assert.deepEqual(Object.keys(names), courses.map(course => course.id), code);
    for (const course of courses) { const own = names[course.id].split("|"); assert.equal(own.length, course.lessons.length, `${code}: ${course.id}`); assert.ok(own.every(name => name.trim()), course.id); }
  }
});
