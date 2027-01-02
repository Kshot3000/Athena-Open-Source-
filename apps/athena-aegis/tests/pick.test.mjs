import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const ui = new URL("../ui/", import.meta.url), read = name => readFileSync(new URL(name, ui), "utf8");

test("PICK-1: every list of choices opens as the app's own card, and only where the browser can draw it", () => {
  const css = read("dialogs.css"), at = css.indexOf("@supports (appearance:base-select)"); assert.ok(at > 0);
  assert.equal(css.slice(0, at).includes("::picker(select)"), false, "nothing of it stands outside the question whether the browser knows it");
  for (const word of ["::picker-icon", "option:checked", "option::checkmark", "option:focus-visible", "var(--a-tap)", "data-contrast=more"]) assert.ok(css.slice(at).includes(word), word);
  for (const name of readdirSync(ui).filter(name => name.endsWith(".css") && name !== "dialogs.css")) assert.equal(/::picker\(|::picker-icon/.test(read(name).replace(/::picker\(select\) \{rotate:180deg\}/, "")), false, `${name} has no list of its own`);
});
test("FIELD-SIGNS-1: a day, a time and a search have the app's own small signs", () => {
  const css = read("dialogs.css"); assert.match(css, /\[type=date\] \{--sign:url\("\.\/assets\/olympus\/app-calendar\.svg"\)/); assert.match(css, /\[type=time\] \{--sign:[^}]*app-reminders\.svg/); assert.match(css, /\[list\]::-webkit-calendar-picker-indicator \{[^}]*mask:none/, "a field that offers words is no calendar"); assert.match(css, /::-webkit-search-cancel-button \{-webkit-appearance:none/);
});
