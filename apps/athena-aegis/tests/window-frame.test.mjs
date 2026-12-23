// FRAME-1 and three smaller things of the same round (owner, 2026-12-23: "The
// main focus should be improving visuals, improving Gui, improving the tools,
// improving User experience and interface"): the window's own frame in her
// night blue, the orb leaving a page briskly, one sign for closing Find, and a
// link that does not say its site twice.
// Run: node --test tests/window-frame.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { wordsNameSite } from "../ui/markdown.mjs";

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const frame = read("src-tauri/src/window_frame.rs"), design = read("ui/design.css"), screen = read("ui/olympus.mjs");
const colour = name => "#" + new RegExp(`pub const ${name}: \\[u8; 3\\] = \\[0x([0-9a-f]{2}), 0x([0-9a-f]{2}), 0x([0-9a-f]{2})\\];`).exec(frame).slice(1).join("");
const light = hex => [1, 3, 5].reduce((sum, at, i) => sum + parseInt(hex.slice(at, at + 2), 16) * [.2126, .7152, .0722][i], 0);

test("the window's title bar is the menu column's blue, with words that can be read", () => {
  // By default Windows draws a grey or white bar over her. The bar and the column are one frame now.
  assert.ok(design.includes(`--a-rail:${colour("BAR")}`), `${colour("BAR")} is the menu column's colour`);
  assert.ok(light(colour("WORDS")) > 8 * Math.max(20, light(colour("BAR"))), "the window's name stands out");
  assert.ok(light(colour("EDGE")) > light(colour("BAR")) && light(colour("EDGE")) < light(colour("WORDS")) / 3, "its border is a quiet line");
  // Windows writes a colour blue first. Red and blue swapped would make the bar brown.
  assert.match(frame, /u32::from\(red\) \| u32::from\(green\) << 8 \| u32::from\(blue\) << 16/);
  for (const name of ["DWMWA_CAPTION_COLOR, colorref(BAR)", "DWMWA_TEXT_COLOR, colorref(WORDS)", "DWMWA_BORDER_COLOR, colorref(EDGE)", "DWMWA_USE_IMMERSIVE_DARK_MODE, 1"])
    assert.ok(frame.includes(`set(${name});`), name);
});

test("the frame is dressed when she opens, and stays dark whatever the theme of Windows", () => {
  assert.match(read("src-tauri/src/lib.rs"), /#\[cfg\(target_os = "windows"\)\]\s+if let Some\(window\) = app\.get_webview_window\("main"\) \{ window_frame::dress\(&window\);/);
  const main = JSON.parse(read("src-tauri/tauri.conf.json")).app.windows.find(each => each.label === "main");
  assert.equal(main.theme, "Dark", "light signs for closing and resizing, also on a light Windows");
  // Her page is dark in any case, so nothing in it changes with that.
  assert.match(read("ui/index.html"), /<meta name="color-scheme" content="dark">/);
  // Nothing else about the frame is hers: moving, snapping and resizing stay the system's own.
  assert.equal(main.decorations, undefined);
});

test("the orb leaves a page of cards briskly and takes its time into a chat", () => {
  const [, into, home] = /const FLOAT = ([\d.]+);[^\n]*\nconst RETURN = ([\d.]+);/.exec(screen).map(Number);
  assert.ok(home > 1.5 * into, "a page is left about twice as fast");
  // The owner asked for the slow way into a chat ("stay visible a little while going into a chat").
  assert.match(screen, /pull = root\.dataset\.orb === "above" && view === "chat" \? FLOAT : RETURN,/);
  // How much of the way is left after t seconds, for a pull p: (1 + p t) e^(-p t).
  const left = (pull, seconds) => (1 + pull * seconds) * Math.exp(-pull * seconds);
  assert.ok(left(home, .7) < .07 && left(into, .7) > .25, "after 0.7 s it is beside her over a page, and still on its way in a chat");
});

test("Find has one sign for emptying the field and a key's name for closing", () => {
  const page = read("ui/index.html"), look = read("ui/olympus.css");
  assert.match(page, /<button id="oly-panel-close" type="button" class="oly-round" aria-label="Close search"><span aria-hidden="true">×<\/span><kbd aria-hidden="true">Esc<\/kbd><\/button>/);
  // On a PC the key's name shows; where there is no keyboard the cross stays.
  assert.match(look, /#oly-panel-close kbd\{display:none;[^}]*font-size:max\(12px,/);
  assert.match(look, /@media \(min-width:821px\) and \(hover:hover\)\{#oly-panel-close\{[^}]*\}#oly-panel-close kbd\{display:inline\}#oly-panel-close span\{display:none\}\}/);
});

test("a link says its site once", () => {
  // Words that already are the address get no second copy of it.
  for (const [words, url] of [["python.org", "https://www.python.org"], ["python.org", "https://python.org/"], ["www.Python.org", "https://www.python.org/downloads"], ["https://example.com/a", "https://example.com/a"], ["example.com/a?b=1", "https://example.com/a?b=1"]])
    assert.equal(wordsNameSite(words, url), true, `${words} for ${url}`);
  // Any other words keep the site beside them: a link can never name one site and lead to another.
  for (const [words, url] of [["the Python site", "https://www.python.org"], ["paypal.com", "https://paypal.com.evil.example/"], ["paypal.com", "https://evil.example/paypal.com"], ["python.org/downloads", "https://www.python.org/"], ["", "https://example.com"]])
    assert.equal(wordsNameSite(words, url), false, `${words} for ${url}`);
  assert.match(read("ui/markdown.mjs"), /if \(!wordsNameSite\(plainWords\(piece\.inside\), piece\.url\)\) \{ const small = doc\.createElement\("small"\); small\.textContent = site;/);
});

test("her window opens where it was left, and as large", () => {
  // WINDOW-KEEP-1: it opened at 1380 x 850 every time, also for an owner who works with her maximised.
  const place = read("src-tauri/src/window_place.rs"), lib = read("src-tauri/src/lib.rs"), main = JSON.parse(read("src-tauri/tauri.conf.json")).app.windows.find(each => each.label === "main");
  // The kept place goes into the window's description before the window exists, so nothing jumps at the start.
  assert.match(lib, /for window in &mut config\.app\.windows \{[^}]*\}\s+\/\/ WINDOW-KEEP-1[^\n]*\n\s+if window\.label == "main" \{ window_place::open\(&config\.identifier, window\); \}/);
  assert.match(place, /\(window\.x, window\.y, window\.width, window\.height\) = \(Some\(place\.x\), Some\(place\.y\), place\.width, place\.height\);\s+window\.maximized = place\.maximized;/);
  // Once it is there, a place on a screen that is gone is given up; and every move is remembered before a close is weighed.
  assert.match(lib, /window_frame::dress\(&window\); window_place::settle\(&window\);/);
  assert.ok(lib.indexOf("window_place::window_event(window, event);") > 0 && lib.indexOf("window_place::window_event(window, event);") < lib.indexOf("stay::window_event(window, event);"));
  assert.match(place, /if !screens\.is_empty\(\) && !in_reach\(.*?, &screens\) \{ let _ = window\.center\(\); \}/);
  // She is never kept smaller than she may be, and a minimised or full-screen window is not a place.
  assert.match(place, new RegExp(`pub const SMALLEST: \\(f64, f64\\) = \\(${main.minWidth}\\.0, ${main.minHeight}\\.0\\);`));
  assert.match(place, /if window\.is_minimized\(\)\.unwrap_or\(false\) \|\| window\.is_fullscreen\(\)\.unwrap_or\(false\) \{ return; \}/);
  // Maximised, the place to go back to stays as it was.
  assert.match(place, /if window\.is_maximized\(\)\.unwrap_or\(false\) \{\s+if let Some\(place\) = place \{ if !place\.maximized \{ place\.maximized = true; \*changed = true; \} \}\s+return;/);
  // One small file of five numbers beside her other settings, written when she is left or closed, not at every step of a drag.
  assert.match(place, /join\(identifier\)\.join\("window-place\.txt"\)/);
  assert.match(place, /WindowEvent::Moved\(_\) \| WindowEvent::Resized\(_\) => note\(window\),\s+WindowEvent::Focused\(false\) \| WindowEvent::CloseRequested \{ \.\. \} \| WindowEvent::Destroyed => keep\(\),/);
});
