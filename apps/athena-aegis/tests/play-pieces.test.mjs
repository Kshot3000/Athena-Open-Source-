// PLAY-3D-1: the games are played with real 3D pieces. Each is there, small, used, and can be drawn again.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { AISLES } from "../ui/list-aisles.mjs";
import { CHECKER, HELPERS } from "../ui/job-team.mjs";
import { LETTERS } from "../ui/law-papers.mjs";
import { signUrl } from "../ui/signs.mjs";
import { TUNINGS } from "../ui/tuner-source.mjs";

const at = path => new URL(`../${path}`, import.meta.url), read = path => readFileSync(at(path), "utf8"), files = readdirSync(at("ui/assets/play"));
const used = ["ui/movie.css", "ui/studio.css", "ui/lessons.css", "ui/mail.css", "ui/practice.css", "ui/recorder.css", "ui/workshop.css", "ui/wiki.css", "ui/guess.css", "ui/solitaire.css", "ui/crossword.css", "ui/sudoku.css", "ui/kids.css", "ui/tuner.css", "ui/books.css", "ui/songbook.css", "ui/beats.css", "ui/jigsaw.css", "ui/words.css", "ui/habits.css", "ui/bills.css", "ui/cook.css", "ui/invoice.css", "ui/resume.css", "ui/meeting.css", "ui/wallcal.css", "ui/poster.css", "ui/index.html", "ui/metronome.css", "ui/metronome-view.mjs", "ui/index.html", "ui/solitaire-view.mjs", "ui/workout-figure.mjs"].map(read).join("\n");

test("each helper on a long job has a medal of her own, and so has the one who checks (MUSES-3D-1)", () => {
  const names = [...HELPERS, CHECKER].map(name => name.toLowerCase()), scenes = read("release/abilities/pieces.py"); assert.deepEqual(readdirSync(at("ui/assets/muses")).sort(), names.map(name => `${name}.webp`).sort());
  for (const name of names) { assert.match(scenes, new RegExp(`@piece\\([^)]*\\)\\ndef ${name}\\(`), name); assert.ok(statSync(at(`ui/assets/muses/${name}.webp`)).size < 9_000, name); } assert.match(read("ui/job-stage.mjs"), /assets\/muses\/\$\{name\.toLowerCase\(\)\}\.webp/);
});

/** PATH-3D-1: what Coding blocks' board asks for by name. */
const PATH = ["slab", "slabb", "slabc", "gate", "gatelit", "spark"]; for (const name of PATH) assert.match(read("ui/coding-board.mjs"), new RegExp(`["/]${name}"`), name);
test("every piece a game asks for is there, small, and has its scene", () => {
  const asked = [...used.matchAll(/assets\/play\/([a-z]+)\.webp/g)].map(([, name]) => name).concat("jack", "queen", "king", "first", "second", "third", ...PATH), scenes = read("release/abilities/pieces.py"), things = read("release/abilities/scenes.py");
  assert.deepEqual([...new Set(asked)].sort(), files.map(file => file.replace(".webp", "")).sort());
  for (const name of asked) assert.match(name === "podium" ? things : scenes, new RegExp(name === "podium" ? "\\ndef podium\\(" : `@piece\\([^)]*\\)\\ndef ${name}\\(`), name);
  for (const file of files) assert.ok(statSync(at(`ui/assets/play/${file}`)).size < (/^bo(ok|und)\./.test(file) ? 100_000 : 60_000), file);
  assert.ok(files.reduce((all, file) => all + statSync(at(`ui/assets/play/${file}`)).size, 0) < 800_000);
});

test("the three marks differ by more than color: each has a marble of its own, and so has a letter not yet tried", () => {
  const css = read("ui/guess.css"); for (const [mark, piece] of [["right", "gold"], ["near", "blue"], ["no", "dark"]]) assert.match(css, new RegExp(`\\[data-mark=${mark}\\] \\{background-image:url\\("\\./assets/play/${piece}\\.webp"\\)`), mark);
  assert.match(css, /data-typed\] \{background-image:url\("\.\/assets\/play\/glass/);
});

test("the wheel's gold rim lies over the slices and does not turn with them", () => {
  const svg = read("ui/index.html").match(/<svg data-wh="stage"[\s\S]*?<\/svg>/)[0]; assert.ok(svg.indexOf("rim.webp") > svg.indexOf('data-wh="face"')); assert.ok(svg.includes('id="wh-marble"'));
});

test("a square to fill is a well and not a tile, in the crossword and in Sudoku", () => {
  const cw = read("ui/crossword.css"), sudoku = read("ui/sudoku.css");
  assert.match(cw, /\.cw-cell \{[^}]*play\/well\.webp/); assert.match(cw, /\.cw-cell:has\(b:not\(:empty\)\) \{[^}]*play\/tile\.webp/);
  assert.match(sudoku, /\.sudoku-cell \{[^}]*play\/well\.webp/); assert.match(sudoku, /\.sudoku-cell\[data-given\] \{[^}]*play\/tile\.webp/);
  for (const css of [cw, sudoku]) assert.match(css, /\[data-done\][^{]*\{[^}]*play\/brass\.webp/);
});

test("the dark letters on Kids' blocks can be read on every color", () => {
  const light = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((all, v, at) => all + v * [.2126, .7152, .0722][at], 0);
  const paints = read("ui/kids-view.mjs").match(/PAINTS = \[([^\]]+)\]/)[1].match(/#[0-9a-f]{6}/g), ink = read("ui/kids.css").match(/multiply;color:(#[0-9a-f]{6})/)[1]; assert.equal(paints.length, 7);
  // The block under it takes at most a tenth of the light away.
  for (const paint of paints) assert.ok((light(paint) * .8 + .05) / (light(ink) + .05) > 4.5, paint);
});

test("the strings of a violin, a viola and a cello run over a board without frets", () => {
  assert.match(read("ui/tuner.css"), /\.tuner\[data-bowed\] \.tuner-wires \{[^}]*ebony\.webp/); const named = read("ui/tuner-view.mjs").match(/"data-bowed", \[([^\]]+)\]/)[1].match(/[a-z]+/g);
  assert.deepEqual(named, ["violin", "viola", "cello"]); for (const id of named) assert.ok(TUNINGS.some(each => each.id === id), id);
});

test("a book's picture lies over the cover just as far as it was drawn past it", () => {
  const css = read("ui/books.css"), scene = read("release/abilities/pieces.py"), [left, bottom] = scene.match(/the cover at \.(\d+) from the left and \.(\d+) from the bottom/).slice(1).map(v => Number(`.${v}`)), wide = 2.2, tall = 3.24;
  const [top_, right_, bottom_, left_] = css.match(/\.book-cover::after \{[^}]*inset:(\S+) (\S+) (\S+) (\S+?);/).slice(1).map(v => -parseFloat(v) / 100);
  for (const [name, is, was] of [["left", left_, left / 2], ["right", right_, (wide - 2 - left) / 2], ["bottom", bottom_, bottom / 3], ["top", top_, (tall - 3 - bottom) / 3]]) assert.ok(Math.abs(is - was) < .001, `${name}: ${is}, drawn ${was}`);
  assert.match(css, /\.book-drawn::after \{background-image:url\("\.\/assets\/play\/bound\.webp"\)/);
});

test("ink on the sheet on the music stand is dark enough to read", () => {
  const css = read("ui/songbook.css"), light = code => { const [r, g, b] = [1, 3, 5].map(at => parseInt(code.slice(at, at + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const inks = [/\.sb-scroll \{[^}]*[;{]color:(#\w{6})/, /\.sb-head h3 \{[^}]*color:(#\w{6})/, /\.sb-head p \{color:(#\w{6})/, /\.abcjs-chord \{fill:(#\w{6})/, /\.abcjs-lyric \{fill:(#\w{6})/, /\.sb-letter \{[^}]*fill:(#\w{6})/, /\.sb-now :is\(path,text\) \{fill:(#\w{6})/].map(rule => css.match(rule)[1]);
  for (const ink of inks) assert.ok((light("#dccaa2") + .05) / (light(ink) + .05) >= 3.9 && (light("#f8f0de") + .05) / (light(ink) + .05) >= 4.5, ink);
});

test("a saved family tree needs no paint from the page", () => {
  const chart = read("ui/family-chart.mjs"), css = read("ui/family.css"); for (const name of ["NIGHT", "PAPER"]) assert.doesNotMatch(chart.match(new RegExp(`export const ${name} = [^\\n]+`))[0], /url\(/, name);
  for (const [, id] of css.matchAll(/fill:url\(#([\w-]+)\)/g)) assert.match(chart, new RegExp(`"${id}"`), id);
});

test("everything that Keep track writes down has its own small 3D thing", async () => {
  const { TRACKED } = await import("../ui/track.mjs"), scenes = read("release/abilities/scenes.py"); assert.deepEqual(readdirSync(at("ui/assets/track")).sort(), TRACKED.map(kind => `${kind}.webp`).sort());
  for (const kind of TRACKED) { assert.ok(statSync(at(`ui/assets/track/${kind}.webp`)).size < 28_000, kind); assert.match(scenes, new RegExp(`def track_${kind}\\(`), kind); }
});

test("every shelf of a shopping list has a 3D thing of its own, Reminders a bell and two more, Memory an owl and three, the locks are there, each letter of Law has one, each state of an invoice and each part of a meeting's notes", () => {
  const view = read("ui/lists-view.mjs"), names = read("ui/list-aisles.mjs").match(/SHELVES = \[([^\]]+)\]/)[1].match(/[a-z]+/g).concat("other"), css = read("ui/lists.css"), scenes = read("release/abilities/scenes.py"), there = readdirSync(at("ui/assets/shelves")), windows = ["tape-clean", "tape-cut", "tape-back", "tape-copy", "tape-words", "tape-sound", "tape-bin", "remind-bell", "remind-break", "remind-call", "memory-owl", "memory-name", "memory-answers", "memory-place", "lock-weak", "lock-fair", "lock-strong", "lock-best", "lock-shield", "lock-offline", "stay-clock", "meet-decision", "meet-todo", "meet-question", "meet-point", "meet-mic"], styles = ["ui/recorder.css", "ui/meeting.css", "ui/dialogs.css", "ui/password.css", "ui/privacy.css", "ui/access.css"].map(read).join("\n");
  const letters = LETTERS.map(one => `letter-${one.id}`), bills = ["open", "late", "paid", "estimate"].map(state => `bill-${state}`);
  assert.equal(names.length, AISLES.length + 1); assert.deepEqual(there.map(file => file.replace(".webp", "")).sort(), [...names, ...windows, ...letters, ...bills].sort());
  for (const name of letters) assert.match(scenes, new RegExp(`\\ndef ${name.replace("-", "_")}\\(`), name); assert.match(read("ui/law-view.mjs"), /assets\/shelves\/letter-\$\{one\.id\}\.webp/);
  for (const name of bills) { assert.match(scenes, new RegExp(`\\ndef ${name.replace("-", "_")}\\(`), name); assert.match(read("ui/invoice-view.mjs"), new RegExp(`"${name.slice(5)}"`), name); } assert.match(read("ui/invoice-view.mjs"), /assets\/shelves\/bill-\$\{state\.dataset\.state\}\.webp/);
  for (const name of names) { assert.ok(css.includes(`[data-thing=${name}] {--thing:url("./assets/shelves/${name}.webp")}`), name); assert.match(scenes, new RegExp(`\\ndef shelf_${name}\\(`), name); }
  for (const name of windows) { assert.ok(styles.includes(`./assets/shelves/${name}.webp`), name); assert.match(scenes, new RegExp(`\\ndef ${name.replace("-", "_")}\\(`), name); }
  for (const file of there) assert.ok(statSync(at(`ui/assets/shelves/${file}`)).size < (file === "memory-owl.webp" ? 34_000 : 15_000), file);
});

test("the figure of Workouts and the Rep counter stands on the one marble podium, whole, and the ring runs in its stone", () => {
  const figure = read("ui/workout-figure.mjs"); assert.match(figure, /export function drawPodium\(/); assert.match(figure, /assets\/play\/podium\.webp/);
  for (const view of ["ui/workout-view.mjs", "ui/reps-view.mjs"]) { assert.match(read(view), /drawPodium\(c, /, view); assert.match(read(view), /\/ LOW \* \.97/, `${view}: its lower edge stays on the picture`); }
});

test("every row of Settings has a small 3D thing of its own, and every tool has one for the lists", async () => {
  const { SIGNS, signUrl } = await import("../ui/signs.mjs"), { ORB_GROUPS } = await import("../ui/groups.mjs"), { SUBJECTS } = await import("../ui/lesson-courses.mjs"), { BUILTIN_SKILLS } = await import("../ui/skill-library.mjs"), { olympusMark } = await import("../ui/olympus-entities.mjs");
  const html = read("ui/index.html"), rows = [...html.matchAll(/class="oly-sign" style="--icon:url\(\.\/assets\/signs\/([a-z]+)\.webp\)" aria-hidden="true"/g)].map(found => found[1]), scenes = read("release/abilities/scenes.py"), pack = read("release/abilities/pack.py");
  assert.ok(rows.length >= 27); assert.equal(new Set(rows).size, rows.length, "no two rows of Settings share one");
  assert.deepEqual(readdirSync(at("ui/assets/signs")).sort(), [...SIGNS].map(name => `${name}.webp`).sort());
  for (const [, name] of html.matchAll(/assets\/signs\/([a-z]+)\.webp/g)) assert.ok(SIGNS.has(name), name);
  for (const name of SIGNS) { assert.ok(scenes.includes(`\ndef set_${name}(`) || scenes.includes(`\ndef ${name}(`) || pack.includes(`"${name}": "`), name); assert.ok(statSync(at(`ui/assets/signs/${name}.webp`)).size < 9_000, name); }
  for (const name of [...ORB_GROUPS.flatMap(({ abilities }) => abilities).map(target => olympusMark({ ref: { app: { target } } })).filter(Boolean), ...SUBJECTS.map(({ icon }) => icon), ...BUILTIN_SKILLS.map(({ sign }) => sign)]) assert.match(signUrl(name), /assets\/signs\//, name);
  assert.equal(signUrl("unheard-of"), "url(./assets/olympus/app-unheard-of.svg)");
});

test("the first page of Room planner shows each kind of room, and no picture is left over", async () => {
  const { KINDS } = await import("../ui/roomplan-logic.mjs"), there = readdirSync(at("ui/assets/rooms"));
  assert.deepEqual(there.sort(), Object.keys(KINDS).map(kind => `${kind}.webp`).sort()); for (const file of there) assert.ok(statSync(at(`ui/assets/rooms/${file}`)).size < 26_000, file);
  assert.match(read("ui/roomplan-view.mjs"), /assets\/rooms\/\$\{kind\}\.webp/); assert.ok(read("release/room_pictures.mjs").includes("Object.keys(KINDS)"));
});
test("PARCEL-3D-1: Send files shows each device, each kind of file and the parcel in 3D", () => {
  const view = read("ui/near-view.mjs"), page = read("ui/index.html"), pieces = read("release/abilities/pieces.py"), there = readdirSync(at("ui/assets/near")).map(file => file.replace(".webp", ""));
  const kinds = [...view.match(/export function fileKind[\s\S]+?\n\}/)[0].matchAll(/[?:] "([a-z]+)"/g)].map(([, kind]) => kind); assert.equal(kinds.length, 6);
  assert.deepEqual([...new Set([...kinds, "phone", "pc", "tablet", "good", "none", "drop", "pool"])].sort(), there.sort());
  for (const name of there) { assert.match(pieces, new RegExp(`\\ndef near_${name}\\(`), name); assert.ok(statSync(at(`ui/assets/near/${name}.webp`)).size < (name === "pool" ? 44_000 : 14_000), name); }
  assert.match(read("ui/near.css"), /assets\/near\/pool\.webp/);
  for (const name of ["drop", "box"]) assert.ok(page.includes(`./assets/near/${name}.webp`), name);
});
test("MAIL-3D-1: every color of a sender has its seal, every mail service its envelope, and a letter its stamp", async () => {
  const css = read("ui/mail.css"), view = read("ui/mail-view.mjs"), pieces = read("release/abilities/pieces.py"), there = readdirSync(at("ui/assets/mail")).map(file => file.replace(".webp", ""));
  const { signOf } = await import("../ui/mail-source.mjs"), colors = new Set(Array.from({ length: 300 }, (_, k) => signOf({ name: "", address: `a${k}@example.org` }).color)), services = [...view.match(/const SERVICES = [\s\S]+?\]\);/)[0].matchAll(/\{ id: "([a-z]+)"/g)].map(([, id]) => id);
  assert.equal(services.length, 5); assert.deepEqual([...services, ...[...colors].map(color => `seal${color}`), "stamp"].sort(), there.sort());
  for (const name of there) { assert.match(pieces, new RegExp(`\\ndef mail_${name}\\(`), name); assert.ok(statSync(at(`ui/assets/mail/${name}.webp`)).size < 9_000, name); if (!services.includes(name)) assert.ok(css.includes(`./assets/mail/${name}.webp`), name); }
  for (const paper of [".mail-page", ".mail-paper"]) assert.match(css, new RegExp(`data-contrast=more\\] \\.mail :is\\([^)]*\\${paper}`), `${paper} in high contrast`);
});
test("BOARD-3D-1: a lesson stands on its board, its answers on glass, and a finished one has a diploma", () => {
  const css = read("ui/lessons.css"), view = read("ui/lessons-view.mjs"), pieces = read("release/abilities/pieces.py"), there = readdirSync(at("ui/assets/learn")).map(file => file.replace(".webp", ""));
  assert.deepEqual(there.sort(), ["board", "chalk", "diploma", "red"]);
  for (const name of there) { assert.match(pieces, new RegExp(`\\ndef learn_${name}\\(`), name); assert.ok(css.includes(`./assets/learn/${name}.webp`), name); assert.ok(statSync(at(`ui/assets/learn/${name}.webp`)).size < 20_000, name); }
  for (const part of ["lessons-board", "lessons-diploma"]) assert.ok(view.includes(`"${part}"`) && css.includes(`.${part} {`), part);
  assert.match(css, /data-contrast=more\] \.lessons-board \{[^}]*border-image:none/, "white words on black, no picture under them");
});
test("STAGE-3D-1: Studio hangs a picture in a frame, runs a film between curtains, and shows a thing for each kind of work", async () => {
  const css = read("ui/studio.css") + read("ui/movie.css") + read("ui/photos.css"), view = read("ui/studio-view.mjs"), pieces = read("release/abilities/pieces.py"), { KINDS } = await import("../ui/studio-source.mjs"), there = readdirSync(at("ui/assets/make")).map(file => file.replace(".webp", ""));
  assert.deepEqual(there.sort(), ["brush", "curtain", "film", "frame", "lamp", "reel", "scene", "sheet", "slides"]);
  for (const name of there) { assert.match(pieces, new RegExp(`\\ndef make_${name}\\(`), name); assert.ok(css.includes(`./assets/make/${name}.webp`), name); assert.ok(statSync(at(`ui/assets/make/${name}.webp`)).size < 22_000, name); }
  for (const kind of Object.keys(KINDS)) if (kind !== "document") assert.ok(css.includes(`.pulse-story[data-kind=${kind}] {--thing:url(`), kind); assert.match(view, /open\.dataset\.kind = w\.kind/);
  assert.match(css, /prefers-reduced-motion:reduce\) \{\.studio-canvas\[data-fresh\]::before/, "the curtains stand still when motion is off");
  assert.match(css, /prefers-reduced-motion:reduce\) \{\.studio-brush,\.studio-paint::before \{animation:none/, "PAINT-1: so do the colors and the brush"); assert.match(view, /studio-paint/);
});
test("GALLERY-3D-1: a photo hangs in the carved frame under its lamp, and stands without them while something is done with it", () => {
  const css = read("ui/photos.css"), looking = ".photos:not([data-cut],[data-hide],[data-fix],[data-text]) .photos-stage";
  assert.ok(css.includes(`${looking} canvas {box-sizing:content-box;`) && /border-image:url\("\.\/assets\/make\/frame\.webp"\)/.test(css));
  for (const line of css.split("\n")) if (/lamp\.webp|make\/frame\.webp"\) 160\/calc\(var\(--hung\)/.test(line)) assert.ok(line.includes(":not([data-cut],[data-hide],[data-fix],[data-text])"), "places on the photo are counted from its edge");
  assert.match(css, /@supports \(width:anchor-size\(width\)\)/, "an older phone shows the frame alone");
});
test("REEL-3D-1: in Edit videos the clips lie on a film between two reels, which wind it on while it is made", () => {
  const css = read("ui/movie.css"), view = read("ui/movie-view.mjs"), page = read("ui/index.html"), movie = page.slice(page.indexOf('<dialog id="movie"'), page.indexOf("</dialog>", page.indexOf('<dialog id="movie"')));
  assert.equal(movie.match(/class="mov-reel" aria-hidden="true"/g).length, 2); assert.equal(movie.match(/class="mov-screen"/g).length, 2);
  for (const of of ["music", "voice", "shape"]) { assert.ok(movie.includes(`data-of="${of}"`), of); const [, file] = css.match(new RegExp(`\\[data-of=${of}\\] \\{--thing:url\\("\\./([^"]+)"`)); assert.ok(statSync(at(`ui/${file}`)).size > 0, file); }
  assert.match(view, /ui\.bar\.value = event\.done; wind\(event\.done\);/); assert.match(view, /turning \? .*: "0deg"/, "nothing turns when motion is off");
  assert.match(css, /prefers-reduced-motion:reduce\) \{\.mov\[data-film=video\] \.mov-done\[data-fresh\]::before/);
});
test("FILES-3D-1: every kind of file she finds on the PC has its thing", async () => {
  const css = read("ui/work-tools.css"), work = read("ui/pc-work.mjs"), page = read("ui/index.html"), { fileSign } = await import("../ui/pc-work.mjs");
  const kinds = new Set([...["a.jpg", "a.pdf", "a.xlsx", "a.pptx", "a.mp4", "a.mp3", "a.zip", "a.exe"].map(name => fileSign(name).family), ...work.match(/const GLYPHS = \{.+\}/)[0].matchAll(/: "([a-z]+)"/g).map(([, kind]) => kind), ...page.matchAll(/class="pc-glyph" data-family="([a-z]+)"/g).map(([, kind]) => kind), "folder", "app"]);
  assert.equal(kinds.size, 11); assert.equal(fileSign("a.txt").family, "other");
  for (const kind of kinds) { const file = css.match(new RegExp(`\\[data-family=${kind}\\] \\{--thing:url\\("\\./([^"]+)"`))?.[1]; assert.ok(file || kind === "other", kind); if (file) assert.ok(statSync(at(`ui/${file}`)).size < 14_000, file); }
});
test("WEATHER-3D-1: every sky a report can name has its picture, by day and by night", async () => {
  const draw = read("ui/now-draw.mjs"), feeds = read("ui/now-feeds.mjs"), pieces = read("release/abilities/pieces.py"), there = readdirSync(at("ui/assets/weather")).map(file => file.replace(".webp", "")), { skyFor } = await import("../ui/now-feeds.mjs");
  const known = [...draw.match(/const MARKS = new Set\(\[(.+?)\]/)[1].matchAll(/"(\w+)"/g)].map(([, name]) => name); assert.deepEqual([...known].sort(), there.sort());
  for (let code = 0; code < 100; code++) assert.ok(known.includes(skyFor(code).icon), String(code)); assert.match(feeds, /export const skyFor/);
  for (const name of there) { assert.match(pieces, new RegExp(`\\ndef sky_${name}\\(`), name); assert.ok(statSync(at(`ui/assets/weather/${name}.webp`)).size < 12_000, name); }
});
test("NOW-3D-1: every subject and every league of Right now has its thing", async () => {
  const draw = read("ui/now-draw.mjs"), pieces = read("release/abilities/pieces.py"), there = readdirSync(at("ui/assets/now")).map(file => file.replace(".webp", "")), { LEAGUES, NEWS_TOPICS } = await import("../ui/now-ask.mjs");
  const table = name => Object.fromEntries([...draw.match(new RegExp(`const ${name} = \\{(.+?)\\};`))[1].matchAll(/(\w+): "(\w+)"/g)].map(([, key, value]) => [key, value])), balls = table("BALLS"), about = table("ABOUT");
  for (const { id } of LEAGUES) assert.ok(balls[id], id); for (const id of NEWS_TOPICS) assert.ok(about[id], id);
  const signs = ["map", "world", "atom"]; for (const name of signs) assert.ok(statSync(at(`ui/assets/signs/${name}.webp`)).size > 0, name);
  assert.deepEqual([...new Set([...Object.values(balls), ...Object.values(about)])].filter(name => !signs.includes(name)).sort(), there.sort());
  for (const name of there) { assert.match(pieces, new RegExp(`\\ndef now_${name}\\(`), name); assert.ok(statSync(at(`ui/assets/now/${name}.webp`)).size < 12_000, name); }
});
test("WIRE-3D-1: a connection's cord, and a picture for what each tool does", async () => {
  const { handOf } = await import("../ui/connections.mjs"), { linkSign } = await import("../ui/connections-view.mjs"), tool = (name, more = {}) => ({ name, title: name, about: "", reads: false, destroys: false, odd: false, ...more });
  assert.deepEqual([tool("search_pages", { reads: true }), tool("create_page"), tool("delete_page", { destroys: true }), tool("remove_label"), tool("send_message"), tool("get_and_delete", { reads: true })].map(handOf), ["search", "write", "bin", "bin", "send", "bin"]);
  for (const name of ["Notion", "Linear", "GitHub", "Home Assistant", "Gmail", "Calendar", "Folder", "Maps", "Spotify", "Photos", "Tracker"]) assert.match(signUrl(linkSign(name)), /signs\//, name);
  assert.deepEqual(readdirSync(at("ui/assets/link")).sort(), ["bin.webp", "plug.webp", "send.webp", "socket.webp"]);
  const css = read("ui/jobs.css"), pieces = read("release/abilities/pieces.py"); for (const name of ["plug", "socket"]) assert.ok(css.includes(`assets/link/${name}.webp`)); for (const name of ["bin", "plug", "send", "socket"]) assert.ok(pieces.includes(`def link_${name}(`));
  assert.match(css, /prefers-reduced-motion:reduce\) \{\.link-wire/);
});
