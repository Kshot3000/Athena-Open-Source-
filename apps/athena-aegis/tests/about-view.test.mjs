import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aboutNow } from "../ui/about-view.mjs";
import { LANGUAGES } from "../ui/language.mjs";

const PC = { phone: false }, PHONE = { phone: true };

test("a phone is never called a PC, nor the other way round", () => {
  for (const state of ["ready", "starting", "not_installed", "preview"]) {
    const phone = aboutNow({ state }, PHONE), pc = aboutNow({ state }, PC);
    assert.equal(phone.where, "This phone"); assert.equal(pc.where, "This PC");
    assert.match(phone.title, /phone$/); assert.match(pc.title, /PC$/);
    assert.doesNotMatch(phone.title + phone.line, /computer|PC/);
  }
});

test("while a PC thinks for the phone, the window names that PC", () => {
  const now = aboutNow({ state: "ready", brain_on: "Studio PC" }, PHONE);
  assert.equal(now.where, "Studio PC"); assert.equal(now.on, "Studio PC"); assert.equal(now.title, "Your own AI, on your own devices");
  assert.match(now.line, /^She is thinking on Studio PC\. Your words go only there/);
});

test("awake, waking and not running are three different answers", () => {
  assert.equal(aboutNow({ state: "ready" }, PC).mood, "ready");
  assert.equal(aboutNow({ state: "starting" }, PC).mood, "waking");
  assert.equal(aboutNow({ state: "not_installed" }, { phone: false, starting: true }).mood, "waking");
  assert.equal(aboutNow({ state: "not_installed" }, PC).mood, "off");
  assert.equal(aboutNow({ state: "not_installed", runtime_source: "local_server" }, PC).where, "A model server");
});

test("the page names no version of its own, and every text has its translations", async () => {
  const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), about = page.slice(page.indexOf('<dialog id="about-dialog"')).split("</dialog>")[0];
  assert.match(about, /<div hidden><dt>Version<\/dt><dd data-about="version" translate="no"><\/dd>/);
  assert.doesNotMatch(about, /computer|preview|\d+\.\d+/i);
  const said = [...about.matchAll(/<(?:h2|dt|strong|p|button)\b[^>]*>([^<×]+)</g)].map(([, words]) => words);
  for (const here of [PC, PHONE]) for (const model of [{ state: "ready" }, { state: "starting" }, { state: "off" }, { runtime_source: "local_server" }]) { const now = aboutNow(model, here); said.push(now.title, now.line, now.where); }
  said.push("Your own AI, on your own devices", "About Athena", "Her version, and where she thinks");
  for (const { code } of LANGUAGES.filter(({ code }) => code !== "en")) {
    const { default: pack } = await import(`../ui/lang/${code}.mjs`);
    assert.deepEqual(said.filter(words => !pack[words]), [], code);
  }
});
