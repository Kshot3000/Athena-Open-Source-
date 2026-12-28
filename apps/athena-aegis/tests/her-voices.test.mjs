// HER-VOICES-1: which voice she speaks in is kept, sent with every passage, and never anything but a Kokoro voice she has.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HERS, VOICES, voiceOf } from "../ui/her-voices.mjs";
import { VOICE_SETTINGS_KEY, defaultVoiceSettings, loadVoiceSettings, saveVoiceSettings } from "../ui/voice.mjs";
import { answerSetting } from "../ui/settings-asks.mjs";

const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const store = (kept = {}) => ({ getItem: key => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } });

test("she starts as Isabella, also where an older Athena kept its settings", () => {
  assert.equal(defaultVoiceSettings().who, HERS);
  const old = store({ [VOICE_SETTINGS_KEY]: JSON.stringify({ autoSpeak: true, rate: 1.15, voiceURI: "af_heart" }) });
  assert.deepEqual(loadVoiceSettings(old), { autoSpeak: true, rate: 1.15, voiceURI: "af_heart", who: HERS });
  saveVoiceSettings({ ...loadVoiceSettings(old), who: "af_kore" }, old);
  assert.equal(loadVoiceSettings(old).who, "af_kore");
  for (const odd of ["zf_xiaobei", "am_adam", "", 5, null, "constructor"]) assert.equal(saveVoiceSettings({ who: odd }, old).who, HERS, String(odd));
});
test("every voice has a name and a line of its own, and Isabella stands first", () => {
  assert.equal(VOICES[0].id, HERS); assert.equal(VOICES.length, 8);
  assert.equal(new Set(VOICES.map(({ name }) => name)).size, 8);
  for (const { id, line } of VOICES) { assert.match(id, /^[ab]f_[a-z]+$/, "Kokoro's women's voices"); assert.equal(voiceOf(id).id, id); assert.ok(line); }
});
test("every way she speaks carries the voice", () => {
  assert.equal([...app.matchAll(/"athena_speak(?:_in)?"/g)].length, 2, "a new way of speaking needs inVoice() too");
  assert.equal([...app.matchAll(/\.\.\.inVoice\(\)/g)].length, 4);
});
test("asked for by name she changes it, and says what is so", async () => {
  let who = HERS; const opened = [], host = { voiceProblem: () => "", voiceNow: () => who, setVoice(id) { who = id; }, voices() { opened.push(1); } };
  assert.equal(await answerSetting({ set: "voice", to: "bf_emma" }, host), "I speak with Emma's voice now. Say “change your voice” to hear the others."); assert.equal(who, "bf_emma");
  assert.equal(await answerSetting({ set: "voice", to: "bf_emma" }, host), "I speak with Emma's voice already.");
  assert.match(await answerSetting({ set: "voice", to: "" }, host), /^Press a voice here/); assert.match(await answerSetting({ set: "voice", to: "none" }, host), /^All my voices are women's voices\./); assert.equal(opened.length, 2); assert.equal(who, "bf_emma");
  assert.equal(await answerSetting({ set: "voice", to: "af_kore" }, { ...host, voiceProblem: () => "Not installed." }), "Not installed."); assert.equal(who, "bf_emma");
});
