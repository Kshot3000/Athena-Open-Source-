// PC-HOWTO-1: "how do I" about Windows is answered with Microsoft's own steps.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { opensThat, PAGES, parseHowTo, parseSettingsPage } from "../ui/pc-howto.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

const answer = text => parseHowTo(text)?.answer ?? "";

test("everyday questions about Windows get the right steps and the right page", () => {
  for (const [text, words, page] of [
    ["whats my wifi password", /Network & internet[^]*Show/, "wifi"], ["how do i connect to wifi", /Connect/, "wifi"],
    ["how do i take a screenshot", /Windows \+ Shift \+ S/, null], ["how do i record my screen", /Windows \+ Shift \+ R/, null],
    ["how do i copy and paste", /Ctrl \+ C[^]*Ctrl \+ V/, null], ["excel is frozen how do i close it", /Ctrl \+ Shift \+ Esc/, null],
    ["how do i make the text bigger", /Text size/, "textsize"], ["the text is too small", /Text size/, "textsize"],
    ["How do I uninstall a program?", /Installed apps/, "apps"], ["how do i make chrome my default browser", /Set default/, "defaultapps"],
    ["how do i connect my airpods to my computer", /Add device/, "bluetooth"], ["no sound on my computer", /pick the right speakers/, "sound"], ["my speakers arent working", /muted/, "sound"],
    ["i deleted a file by accident", /Restore/, null], ["how do i get back a closed tab", /Ctrl \+ Shift \+ T/, null],
    ["how do i stop windows updates", /Pause updates/, "update"], ["how do i update windows", /Check for updates/, "update"],
    ["my screen is upside down", /Landscape/, "display"], ["i forgot my computer password", /Reset password/, null], ["how do i change my pin", /Sign-in options/, "signin"],
    ["how do i unzip a file", /Extract all/, null], ["how do i zip a file", /zipped/, null], ["my microphone isnt working", /mute button/, "microphone"],
    ["how do i factory reset my computer", /USB drive first/, "recovery"], ["how do i pin a program to the taskbar", /Pin to taskbar/, null],
  ]) { const how = parseHowTo(text); assert.match(how?.answer ?? "", words, text); assert.equal(how.page, page, text); }
});

test("a fake warning is never a number to call", () => {
  assert.match(answer("how do i get rid of this popup"), /never call a number[^]*Alt \+ F4/);
  assert.match(answer("my computer has a virus what do i do"), /Windows Security[^]*Quick scan/);
});

test("other devices, other places and other programs go on to her", () => {
  for (const text of ["how do i take a screenshot on my iphone", "how do i set the time on my oven", "how do i make the text bigger in excel", "how do i split the bill", "how do i paste wallpaper on a wall",
    "how do i clean my computer screen", "how do i learn a new language", "how do i zoom in on the map", "how do i remove a stain", "how do i change my password for netflix", "i cant log in to my bank",
    "how do i make cookies", "how do i know if i have a virus", "how do i undo a mistake in my marriage", "can i change the date of my wedding", "how do i restore an old photo", "how do i change the language you speak",
    "how do i zip my jacket", "how do i pin a recipe", "how do i set a timer", "take a screenshot", "tell me about windows", "how do i clean windows", "", null, "how do i ".repeat(40)]) assert.equal(parseHowTo(text), null, String(text));
});

test("a page of Windows Settings opens by name and by \"open it\"", () => {
  for (const [text, page] of [["open wifi settings", "wifi"], ["show me display settings", "display"], ["open the bluetooth settings please", "bluetooth"], ["open windows settings", "home"], ["take me to sound settings", "sound"], ["open default apps settings", "defaultapps"]]) assert.equal(parseSettingsPage(text), page, text);
  for (const text of ["open settings", "open youtube settings", "open the door", "open your settings", "open voice settings"]) assert.equal(parseSettingsPage(text), null, text);
  for (const text of ["open it", "yes please", "do it for me", "ok open that page"]) assert.ok(opensThat(text), text);
  for (const text of ["open the door", "yes", "do it again", "open word"]) assert.ok(!opensThat(text), text);
});

test("only pages Windows knows can be asked for, and nothing else gets through", () => {
  const rust = readFileSync(new URL("../src-tauri/src/this_pc.rs", import.meta.url), "utf8"), list = [...rust.matchAll(/\("(\w+)", "ms-settings:[\w-]*"\)/g)].map(hit => hit[1]);
  assert.deepEqual(Object.keys(PAGES).sort(), list.sort());
  const source = readFileSync(new URL("../ui/pc-howto.mjs", import.meta.url), "utf8");
  for (const [, page] of source.matchAll(/(?:`|"), "(\w+)"(?:, true)?\],?$/gm)) assert.ok(PAGES[page], page);
  for (const text of ["how do i get rid of this popup", "i forgot my computer password"]) assert.deepEqual(screenInput(answer(text)), []);
});
