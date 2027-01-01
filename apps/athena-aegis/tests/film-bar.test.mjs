import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { filmClock } from "../ui/film-bar.mjs";

test("FILM-BAR-1: the time is read like a clock", () => {
  assert.equal(filmClock(0), "0:00"); assert.equal(filmClock(75.4), "1:15"); assert.equal(filmClock(600), "10:00"); assert.equal(filmClock(NaN), "0:00"); assert.equal(filmClock(Infinity), "0:00"); assert.equal(filmClock(-3), "0:00");
});
test("no film or sound in the app shows the browser's own gray bar", () => {
  const ui = new URL("../ui/", import.meta.url), page = readFileSync(new URL("index.html", ui), "utf8"); assert.equal(/<(?:video|audio)\b[^>]*\scontrols\b/.test(page), false);
  for (const name of readdirSync(ui).filter(name => /\.m?js$/.test(name) && name !== "film-bar.mjs")) assert.equal(/\.controls\s*=\s*true/.test(readFileSync(new URL(name, ui), "utf8")), false, name);
});
