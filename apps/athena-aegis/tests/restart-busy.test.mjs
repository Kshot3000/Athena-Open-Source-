// A new start (switching profile, restoring, deleting everything) never cuts off work in progress.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const body = /const restartBusy=\(\)=>([\s\S]*?);\n/.exec(app)[1];
const names = ["forgetBusy", "meeting", "translator", "dictation", "kitchen", "studio", "workshop", "siteRunner", "jobThinking"];
const idle = { forgetBusy: () => "", meeting: { listening: false }, translator: { listening: false }, dictation: { listening: false }, kitchen: { cooking: false }, studio: { busy: false }, workshop: { current: null }, siteRunner: { current: null }, jobThinking: null };
const asked = change => new Function(...names, `return ${body}`)(...names.map(name => ({ ...idle, ...change })[name]));
test("she says what is still running before the page starts over", () => {
  assert.equal(asked({}), "");
  for (const [change, words] of [[{ forgetBusy: () => "Wait" }, /Wait/], [{ meeting: { listening: true } }, /meeting notes/], [{ translator: { listening: true } }, /translator/], [{ dictation: { listening: true } }, /writing down what you say/], [{ kitchen: { cooking: true } }, /cooking together/], [{ studio: { busy: true } }, /Studio/],
    [{ workshop: { current: {} } }, /Workshop/], [{ siteRunner: { current: {} } }, /website/], [{ jobThinking: {} }, /long job/]]) assert.match(asked(change), words);
});
test("profiles, backup and Delete everything all ask it", () => {
  assert.equal(app.match(/busy:restartBusy/g).length, 2);
  assert.match(app, /async forgetEverything\(\)\{\n\s*if\(restartBusy\(\)\)return restartBusy\(\);/);
});
test("news nobody asked for is not said aloud into a meeting or a translation", () => {
  assert.match(app, /first&&!state\.busy&&!mustBeQuiet\(\)&&[^;]*startSpeechStream\(first\)/);
  for (const block of app.match(/finished:async[\s\S]*?startSpeechStream\(message\);/g)) assert.match(block, /!mustBeQuiet\(\)&&/);
});
