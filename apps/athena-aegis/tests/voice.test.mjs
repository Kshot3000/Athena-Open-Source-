// Kyle's rule (2026-12-12): Athena reading text is Kokoro-82M
// ONLY, PC and phone. ui/voice.mjs keeps settings,
// speakable text, and the cast clips — and no speech engine at
// all, so nothing in the UI can read in another voice.
import test from "node:test";
import assert from "node:assert/strict";

import { existsSync, readdirSync, readFileSync } from "node:fs";
import {
  MAX_SPEECH_CHARS, VOICE_CLIPS, VOICE_SETTINGS_KEY,
  loadVoiceSettings, playClip, saveVoiceSettings, speechText, stopClip,
} from "../ui/voice.mjs";

function fakeStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

test("no other speech engine exists anywhere in ui/", () => {
  const banned = [
    "speech" + "Synthesis", "Speech" + "SynthesisUtterance", "speak" + "Text",
    "get" + "Voices", "voices" + "changed", "pick" + "Voice",
    "assess" + "Voice", "speech" + "Supported", "stop" + "Speaking",
  ];
  const ui = new URL("../ui/", import.meta.url);
  const files = readdirSync(ui, { recursive: true })
    .filter(name => /\.(mjs|js|html|css|json)$/.test(name));
  assert.ok(files.length > 50, "the scan must actually cover the shipped UI");
  for (const name of files) {
    const text = readFileSync(new URL(name, ui), "utf8");
    for (const token of banned)
      assert.ok(!text.includes(token), `${name} must not contain ${token}`);
    assert.doesNotMatch(text, /system (voice|speech|tts|engine)/i,
      `${name} must not promise a non-Kokoro voice`);
  }
});

test("speechText strips code fences and caps long answers", () => {
  const fenced = speechText("Run this:\n```sh\nrm -rf /\n```\nCarefully.");
  assert.ok(!fenced.text.includes("rm -rf"));
  assert.match(fenced.text, /code block omitted/);
  assert.equal(speechText("Status **nominal**.").text, "Status nominal.");
  // A star between two numbers is "times"; stars that mark words still vanish.
  assert.equal(speechText("3 * 5 = 15 and 2*3 is 6.").text, "3 × 5 = 15 and 2 × 3 is 6.");
  assert.equal(speechText("**5** eggs and *2* cups").text, "5 eggs and 2 cups");
  assert.equal(speechText("   ").text, "");
  const long = speechText("word ".repeat(MAX_SPEECH_CHARS));
  assert.equal(long.truncated, true);
  assert.ok(long.text.length <= MAX_SPEECH_CHARS + 30 && long.text.endsWith("word … The rest is on the screen."), "a whole word, then where the rest is");
  // READ-TO-THE-END-1: an answer of 300 words is read to its last word.
  const answer = "The keeper climbed the stairs and lit the lamp before the dark came in. ".repeat(40).trim();
  assert.deepEqual(speechText(answer), { text: answer, truncated: false });
  // A very long one ends with a whole sentence and says where the rest is.
  const story = speechText("The keeper climbed the stairs and lit the lamp. ".repeat(400));
  assert.equal(story.truncated, true);
  assert.ok(story.text.endsWith("and lit the lamp. The rest is on the screen.") && story.text.length <= MAX_SPEECH_CHARS + 30);
  // A web address is said by its site alone.
  assert.equal(speechText("Read https://en.wikipedia.org/wiki/Lighthouse_of_Alexandria?x=1#History. Then www.nps.gov/subjects/lighthouses/index.htm, and [this page](https://example.org/a/b).").text,
    "Read en.wikipedia.org. Then nps.gov, and this page.");
  assert.equal(speechText("See <https://example.org/long/path> (https://example.com/a_b), or mail name@example.com at 3:45.").text,
    "See example.org (example.com), or mail name@example.com at 3:45.");
});

test("settings round-trip through storage, defaults when absent or corrupt", () => {
  const storage = fakeStorage();
  assert.deepEqual(loadVoiceSettings(storage), { autoSpeak: false, rate: 1, voiceURI: null, who: "bf_isabella" });
  saveVoiceSettings({ autoSpeak: true, rate: 1.4 }, storage);
  assert.deepEqual(loadVoiceSettings(storage), { autoSpeak: true, rate: 1.4, voiceURI: null, who: "bf_isabella" });
  assert.ok(storage.getItem(VOICE_SETTINGS_KEY).includes("autoSpeak"));
  storage.setItem(VOICE_SETTINGS_KEY, "{not json");
  assert.deepEqual(loadVoiceSettings(storage), { autoSpeak: false, rate: 1, voiceURI: null, who: "bf_isabella" });
  saveVoiceSettings({ autoSpeak: false, rate: 99 }, storage);
  assert.equal(loadVoiceSettings(storage).rate, 2);
});

test("a stored v1 voice choice still loads, but selects nothing", () => {
  // Backward-compatible shape only: the legacy fields round-trip so
  // an older build's storage never breaks this one, and the scan
  // above proves no engine remains that could consult them.
  const storage = fakeStorage();
  saveVoiceSettings({ autoSpeak: true, rate: 1, voiceURI: "Some Old Voice" }, storage);
  assert.deepEqual(loadVoiceSettings(storage),
    { autoSpeak: true, rate: 1, voiceURI: "Some Old Voice", who: "bf_isabella" });
  saveVoiceSettings({ autoSpeak: true, rate: 1, voiceURI: "  " }, storage);
  assert.equal(loadVoiceSettings(storage).voiceURI, null);
});

test("every cast-voice clip in the registry exists in the app bundle", () => {
  assert.deepEqual(Object.keys(VOICE_CLIPS).sort(),
    ["aegisBlocked", "athenaReady", "athenaVoiceOn"]);
  for (const [key, src] of Object.entries(VOICE_CLIPS)) {
    const path = new URL(`../ui/${src.replace("./", "")}`, import.meta.url);
    assert.ok(existsSync(path), `${key} -> ${src} must be bundled`);
  }
});

test("playClip plays the mapped file, pauses the previous clip, refuses unknown keys", () => {
  const made = [];
  const makeAudio = src => {
    const a = { src, plays: 0, pauses: 0, play() { this.plays += 1; }, pause() { this.pauses += 1; } };
    made.push(a);
    return a;
  };
  const first = playClip("athenaVoiceOn", { makeAudio });
  assert.equal(first.ok, true);
  assert.match(first.src, /athena-voice-on\.mp3$/);
  const second = playClip("aegisBlocked", { makeAudio });
  assert.equal(second.ok, true);
  assert.equal(made[0].pauses, 1); // the first clip was stopped
  assert.equal(made[1].plays, 1);
  stopClip();
  assert.equal(made[1].pauses, 1);
  assert.deepEqual(playClip("nope", { makeAudio }), { ok: false, reason: "unknown_clip" });
});

test("a clip that cannot play reports it instead of handing the line elsewhere", async () => {
  let errors = 0;
  const refused = playClip("athenaVoiceOn", {
    makeAudio: () => ({ play: () => Promise.reject(new Error("blocked")), pause() {} }),
    onError: () => { errors += 1; },
  });
  assert.equal(refused.ok, true); // playback was attempted...
  await Promise.resolve(); await Promise.resolve();
  assert.equal(errors, 1); // ...and its refusal is reported, not swallowed
  assert.deepEqual(
    playClip("athenaVoiceOn", { makeAudio: () => { throw new Error("no audio"); } }),
    { ok: false, reason: "playback_failed" });
});

test("a clip error after playback starts reports once and cannot stop a replacement", async () => {
  let errors = 0, pauses = 0;
  const makeClip = () => Object.assign(new EventTarget(), {
    play: async () => {}, pause: () => { pauses++; },
  });
  const first = makeClip(), second = makeClip();
  const play = audio => playClip("athenaVoiceOn", {
    makeAudio: () => audio, onError: () => { errors++; },
  });
  play(first);
  await Promise.resolve();
  play(second);
  first.dispatchEvent(new Event("error"));
  assert.equal(errors, 0);
  assert.equal(pauses, 1);
  second.dispatchEvent(new Event("error"));
  second.dispatchEvent(new Event("error"));
  assert.equal(errors, 1);
  assert.equal(pauses, 2);
  stopClip();
  assert.equal(pauses, 2);
});

test("the speech cap never leaves half an astral character for Kokoro", () => {
  // Offset by one ASCII unit so the UTF-16 cap lands between the
  // halves of a surrogate pair; a lone high surrogate rides into
  // JSON as an escape strict parsers on the native side reject.
  const out = speechText("a" + "\u{1D54F}".repeat(MAX_SPEECH_CHARS));
  assert.equal(out.truncated, true);
  assert.equal(out.text.isWellFormed(), true);
  assert.ok(out.text.endsWith(" … The rest is on the screen."));
});

// LETTER-ALOUD-1: the lines of a letter set in italics, and "**Day 1:** …" under each other, had run together.
test("a line in italics or after a bold word ends before the next one", () => {
  assert.equal(speechText("*To: the office*\n*Ticket 12*\n\n*I contest this.*").text, "To: the office, Ticket 12. I contest this.");
  assert.equal(speechText("**Day 1:** Drive\n**Day 2:** Beach").text, "Day 1: Drive, Day 2: Beach"); assert.equal(speechText("It is *very\nbig* and *good*\nfor you").text, "It is very big and good for you");
});
