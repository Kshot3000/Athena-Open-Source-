// FIRST-PAGES-2: Cook with me, In your room, Maps, Lists, Keep track and Home open on a page that
// says what the tool is for, with a picture, instead of one field or a small panel in a corner.
import { signUrl } from "../ui/signs.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { LIST_IDEAS, starsOf } from "../ui/lists-view.mjs";
import { PULSE_SOURCES } from "../ui/pulse-rank.mjs";
import { SHOPPING, TODO } from "../ui/lists.mjs";
import { SUBJECTS } from "../ui/lesson-courses.mjs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");
const html = read("index.html"), packs = ["de", "es", "fr", "it", "pt"].map(code => [code, read(`lang/${code}.mjs`)]);
const scenes = readFileSync(new URL("../release/abilities/scenes.py", import.meta.url), "utf8");
const view = id => html.match(new RegExp(`<dialog id="${id}"[\\s\\S]*?</dialog>`))[0];
const known = text => { for (const [code, pack] of packs) assert.ok(pack.includes(`\n  ${JSON.stringify(text)}:`), `${code}: ${text}`); };

// Keep track shows the thing of each kind instead: play-pieces.test.mjs.
test("each of the six has its picture, and it is a small file", () => {
  for (const [id, name, where] of [["cook", "cook", html], ["room", "room", html], ["map", "map", html], ["lists", "lists", html], ["photo-dialog", "photos", html], ["home", "home", read("home-view.mjs")]]) {
    assert.ok((where === html ? view(id) : where).includes(`./assets/start/${name}.webp`), id);
    const file = new URL(`../ui/assets/start/${name}.webp`, import.meta.url); assert.ok(existsSync(file), name); assert.ok(statSync(file).size < 130_000, `${name}: ${statSync(file).size} bytes`);
  }
  // Each can be made again from its scene.
  for (const name of ["cook", "room", "map", "lists", "track", "photos", "home", "lessons"]) assert.match(scenes, new RegExp(`@scene\\ndef ${name}\\(`), name);
});

test("Cook with me, In your room and Maps say what will happen, in every language", () => {
  for (const id of ["cook", "room", "map"]) {
    const page = view(id), steps = [...page.match(/<ol class="start-steps"[^>]*>([\s\S]*?)<\/ol>/)[1].matchAll(/<li>([^<]+)<\/li>/g)].map(([, text]) => text);
    assert.match(page, /class="[\w-]+ start"/, id); assert.equal(steps.length, 4, id); steps.forEach(known);
  }
  const dishes = [...view("cook").matchAll(/<strong>([^<]+)<\/strong><small>([^<]+)<\/small>/g)]; assert.equal(dishes.length, 3);
  for (const [, dish, line] of dishes) { known(dish); known(line); }
  // A press writes the dish that stands on the button, so it is asked for in the owner's language.
  assert.match(read("cook-view.mjs"), /closest\("\.start-idea"\)\?\.querySelector\("strong"\)\.textContent; if \(dish\) void write\(dish\)/);
});

test("a new list offers what many people need, and shows where its stars will be", () => {
  assert.ok(LIST_IDEAS[SHOPPING].length >= 5 && LIST_IDEAS[TODO].length >= 3);
  for (const text of [...LIST_IDEAS[SHOPPING], ...LIST_IDEAS[TODO], "Often needed", "Each thing you add becomes a star here.", "Tick them all off and the constellation lights up."]) known(text);
  assert.equal(starsOf(SHOPPING, 5).length, 5);
  const code = read("lists-view.mjs"), css = read("lists.css");
  assert.match(code, /data-soon/); assert.match(css, /\.lists-sky\[data-soon\]/);
  // Both stand in the same place of the grid. Without a row the hint pushed the stars into a third row, and the sheet shrank to nothing.
  assert.match(css, /\.lists-sky \{[^}]*grid-column:3;grid-row:2/); assert.match(css, /\.lists-hint \{grid-column:3;grid-row:2/);
  // Nothing is written into a log by a press: Keep track shows its picture and how to say it, and no ready-made entries.
  assert.doesNotMatch(view("track"), /track-idea/); assert.match(read("track-view.mjs"), /ui\.art\.hidden = all\.length > 0/);
});

test("Maps: the download is the gold button, and on a phone the way back stands first", () => {
  assert.match(read("view-frame.css"), /dialog\.pulse button:is\([^)]*\.streets-gold[^)]*\)[^{]*\{[^}]*background:var\(--a-gilt\)/);
  // A rule from before the common frame sent the way back to the fourth column, far right, and the title a row down.
  const css = read("map.css"); assert.doesNotMatch(css, /pulse-close \{grid-column:4\}/); assert.match(css, /\.streets \.pulse-bar \{display:grid;grid-template-columns:auto 1fr auto auto/);
  // The line she speaks in stands over the page, so the page begins under it, and it never lies on a button.
  assert.match(css, /\.streets-get\.start \{[^}]*padding:calc\(56\*var\(--a-px\)\)/);
});

// Meeting notes opened on her face, one sentence and a button. It now also says what will happen, in four steps.
test("Meeting notes says what will happen before the microphone opens", () => {
  const steps = [...view("meeting").match(/<section class="meeting-welcome"[\s\S]*?<\/section>/)[0].matchAll(/<li>([^<]+)<\/li>/g)].map(found => found[1]);
  assert.deepEqual(steps, ["Put this device where it hears everyone", "What is said appears as words", "Decisions and things to do are picked out", "Finish, and save the notes as Word"]);
  steps.forEach(known);
  assert.match(view("meeting"), /data-meeting="start">Start taking notes<\/button>\s*<ol class="start-steps">/, "under the button, in the common look of first pages");
});

// FIRST-PAGES-3: Studio and Lessons opened on a few plain buttons, Last 30 days on an empty month with nothing to press.
test("Studio, Lessons and Last 30 days offer something to begin with, in every language", () => {
  const cards = [...view("studio").matchAll(/data-kind="(\w+)"><img src="\.\/([^"]+)"[^>]*><strong>([^<]+)<\/strong><small>([^<]+)<\/small><em>([^<]+)<\/em>/g)];
  assert.deepEqual(cards.map(([, kind]) => kind), ["slides", "document", "sheet", "picture", "video", "scene"], "one card for each thing she can make");
  for (const [, , file, ...words] of cards) { assert.ok(existsSync(new URL(`../ui/${file}`, import.meta.url)), file); words.forEach(known); }
  for (const id of ["pulse"]) {
    const ideas = [...view(id).matchAll(/<strong>([^<]+)<\/strong><small>([^<]+)<\/small><\/span><\/button>/g)]; assert.equal(ideas.length, 6, id);
    for (const [, name, line] of ideas) { known(name); known(line); }
  }
  // Lessons offers its subjects instead (COURSES-1).
  for (const { name, icon, courses } of SUBJECTS) { known(name); assert.ok(existsSync(new URL(`../ui/assets/signs/${/signs\/([a-z]+)/.exec(signUrl(icon))?.[1]}.webp`, import.meta.url)), icon); assert.ok(courses.length > 2, name); }
  const names = PULSE_SOURCES.map(source => source.label); known(`${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
  // A topic is looked up as it stands on the button, and a press is a press on Search beside the words on where it goes.
  for (const [, topic, name] of view("pulse").matchAll(/data-topic="([^"]+)">.*?<strong>([^<]+)</g)) assert.equal(topic, name);
  assert.match(read("pulse-view.mjs"), /ui\.topic\.value = node\.dataset\.topic; ui\.form\.requestSubmit\(\)/);
});

test("Photos is a page with a first page, and its words are there in every language", () => {
  const page = view("photo-dialog"); assert.match(page, /class="pulse photos"/); assert.match(page, /id="photo-files"[^>]* hidden>/, "the system's own file field is not shown");
  for (const [, words] of page.matchAll(/<(?:h2|h3|p|li|button)\b[^>]*>([A-Za-z][^<]+)</g)) known(words);
  for (const [, words] of page.matchAll(/aria-label="([^"]+)"/g)) known(words);
  for (const words of ["On a phone she cannot see photos yet.", "The brain she uses now cannot see photos yet. Seeing photos is in Settings, under Models.", "Opening photo…"]) { assert.ok(read("photo-view.mjs").includes(words)); known(words); }
});

// FIRST-PAGES-4: Voice recorder, Flash cards, Score keeper and Family tree opened on words and fields laid over the temple.
test("Voice recorder, Flash cards, Score keeper and Family tree open on their picture, in every language", () => {
  for (const id of ["recorder", "flash", "scores", "family"]) {
    const page = view(id), file = new URL(`../ui/assets/start/${id}.webp`, import.meta.url);
    assert.ok(page.includes(`./assets/start/${id}.webp`), id); assert.ok(statSync(file).size < 130_000, id);
    known(page.match(/<p class="start-words">([^<]+)<\/p>/)[1]);
  }
  for (const id of ["recorder", "family"]) { const steps = [...view(id).match(/<ol class="start-steps">([\s\S]*?)<\/ol>/)[1].matchAll(/<li>([^<]+)<\/li>/g)]; assert.equal(steps.length, 4, id); steps.forEach(([, text]) => known(text)); }
  const ready = [...view("flash").matchAll(/<strong>([^<]+)<\/strong><small>([^<]+)<\/small>/g)];
  // Three are seen at a time: "Capitals and more" in English, "US state capitals" in the other languages (TRUE-CARDS-1).
  assert.equal(ready.length, 4); for (const [, name, line] of ready) { known(name); known(line); }
  for (const name of ["recorder", "flash", "scores", "family"]) assert.match(scenes, new RegExp(`@scene\\ndef ${name}\\(`), name);
});
