// SETTINGS-WORDS-1: her settings in plain words, and how fast she speaks.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PACES, PACE_NAMES, answerSetting, nextPace, paceAt, parseSettingAsk } from "../ui/settings-asks.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { parseAppRequest } from "../ui/app-asks.mjs";
import { parsePrivacyRequest } from "../ui/privacy.mjs";
import { parseProfileRequest } from "../ui/profiles-view.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const MEANT = [
  ["turn off the sounds", "sounds", false], ["no more beeps", "sounds", false], ["Turn the sounds back on, please", "sounds", true],
  ["high contrast on", "contrast", true], ["turn off quick replies", "quick", false], ["quick replies on", "quick", true],
  ["Athena, listen for your name", "wake", true], ["turn off hey athena", "wake", false], ["turn on hands free", "wake", true], ["turn off hands-free mode", "wake", false], ["turn off all notifications", "notices", false],
  ["read your answers out loud", "aloud", true], ["stop reading out loud", "aloud", false], ["don't read your answers aloud", "aloud", false], ["voice off", "aloud", false],
  ["keep my chats", "keep", true], ["don't keep my chats", "keep", false],
  ["think longer", "think", "high"], ["think harder before you answer", "think", "high"], ["stop thinking so long", "think", "low"], ["turn off thinking", "think", "off"], ["think normally", "think", "default"],
  ["use less graphics", "graphics", "light"], ["turn graphics to ultra", "graphics", "ultra"], ["automatic graphics", "graphics", "auto"], ["why are you so slow?", "slow", ""], ["make the app run faster", "slow", ""],
  ["talk slower", "pace", -1], ["can you speak a bit slower please", "pace", -1], ["you’re talking too fast", "pace", -1], ["speak faster", "pace", 1], ["speak at normal speed", "pace", 0],
  ["can you talk louder", "volume", 1], ["you are too loud", "volume", -1], ["change your voice", "voice", ""], ["can you sound like a man", "voice", "none"], ["use a male voice", "voice", "none"], ["use a different voice", "voice", ""], ["use Emma's voice", "voice", "bf_emma"], ["Athena, speak with the Heart voice please", "voice", "af_heart"], ["talk like Nicole", "voice", "af_nicole"], ["change your voice to Kore", "voice", "af_kore"], ["use an American accent", "voice", "af_heart"], ["sound British", "voice", "bf_isabella"], ["speak with an English accent", "voice", "bf_isabella"], ["change the sky", "sky", ""], ["change the background", "sky", ""], ["put the northern lights behind you", "sky", "aurora"], ["make the sky a sunset", "sky", "sunset"], ["change the background to the milky way", "sky", "milkyway"], ["set the sky to like outside", "sky", "outside"], ["go back to your old voice", "voice", "bf_isabella"],
  ["who made you", "who", ""], ["Hey Athena, who built you?", "who", ""], ["what model are you using", "brain", ""], ["are you ChatGPT?", "brain", "not"], ["what version are you", "version", ""],
  ["switch to glimmer", "models", "big"], ["use the bigger model", "models", "big"], ["switch to the small brain", "models", "small"], ["rename this chat", "rename", ""],
  ["switch to Qwen4 35B A3B", "models", "qwen4-35b-a3b"], ["use Qwen3.8 27B", "models", "qwen3.8-27b"], ["switch to qwen3.5 4b", "models", "qwen3.5-4b"], ["Athena, switch to Qwen3.5 0.8B please", "models", "qwen3.5-0.8b"], ["use Glimmer1.5 30B", "models", "glimmer-30b"],
  ["switch to gemma", "models", "gemma-4-12b"], ["think with gpt-oss", "models", "gpt-oss-20b"], ["use my own model", "models", "own-model"], ["delete gemma", "models", "delete"], ["switch to ChatGPT", "models", "far"], ["use claude instead", "models", "far"], ["switch to gemini", "models", "far"], ["use llama 3.3", "models", "unlisted"], ["download llama 3", "models", "unlisted"], ["use qwen 3 8b", "models", "unlisted"], ["get deepseek r1", "models", "unlisted"],
  ["search hugging face for mistral", "models", "hub"], ["open huggingface", "models", "hub"], ["can you find me a coding model?", "models", "hub"], ["download mistral small from hugging face", "models", "hub"], ["find me an ai model for cooking", "models", "hub"],
  ["switch to an uncensored model", "models", "free"], ["do you have uncensored versions?", "models", "free"], ["download uncensored gemma", "models", "free"], ["use the uncensored glimmer", "models", "glimmer-30b-uncensored"], ["switch to Qwen3.5 9B uncensored", "models", "qwen3.5-9b-uncensored"], ["delete uncensored gemma", "models", "delete"],
  ["change your brain", "models", ""], ["what models can I use?", "models", ""], ["which ai models do you have", "models", ""], ["show me the models", "models", ""], ["what is the best model for my pc", "models", ""], ["which model fits my computer", "models", ""], ["download another ai model", "models", ""], ["pick a different model", "models", ""],
  ["change the language to Spanish", "language", "es"], ["switch the app to German", "language", "de"], ["change the language to Japanese", "language", ""], ["change the language", "language", ""],
];
test("a setting asked for in plain words is understood", () => {
  for (const [text, set, to] of MEANT) { const { set: gotSet, to: gotTo } = parseSettingAsk(text) ?? {}; assert.deepEqual([gotSet, gotTo], [set, to], text); }
});
test("a brain the owner added is meant by its name, and a search by its words", () => {
  const added = [{ id: "hub-999999999999", name: "Ministral 3 8B Instruct 2512" }], ask = text => parseSettingAsk(text, added);
  assert.deepEqual(ask("switch to ministral 3 8b"), { set: "models", to: "hub-999999999999", name: added[0].name });
  assert.deepEqual(ask("delete ministral"), { set: "models", to: "delete", name: added[0].name });
  assert.equal(ask("switch to gemma").to, "gemma-4-12b"); assert.equal(ask("use mini"), null, "no part of a name in the middle of a word for something else");
  const words = text => ask(text).name;
  assert.deepEqual(["find me a coding model", "search hugging face for a story model", "look on hugging face for a model for cooking", "browse hugging face", "find some ai models"].map(words), ["coder", "story", "cooking", "", ""]);
});
test("a sentence about something else goes on to her", () => {
  for (const text of ["turn off the sound", "what does high contrast mean", "turn off the lights", "how do i change the language on my phone", "keep my plants alive", "read the news to me", "read this out loud", "say that again",
    "what is the best graphics card", "think of a name for my dog", "think about it", "who made the mona lisa", "what model of car should i buy", "which version of windows do i have", "is my pc slow", "the internet is slow", "make dinner faster",
    "turn the app to dark", "speak spanish", "speak english", "use english", "talk to bella", "talk to me about emma", "call emma", "use american spelling", "show me the milky way", "show me the northern lights", "when is sunset", "why is the sky blue", "change the background of my photo", "make a sunset picture", "put the stars in my poster", "use emma", "speak from the heart", "talk to me", "stop", "voice", "load the dishwasher", "use qwen to write a poem", "use gemma to write a poem", "what is gemma", "who makes claude", "try something else", "use the stairs", "run a mile", "load my photos", "delete my last note", "what models does toyota have", "which car model is best", "download a model of the eiffel tower", "turn on subtitles on netflix", "find me a model train", "find me a car model", "what is hugging face", "download a movie", "get milk", "i want a story", "find me a math tutor", "are you a robot", "switch to german", "stop the music", "what is a language model", "rename this chat to Garden", ""]) assert.equal(parseSettingAsk(text), null, text);
});
test("the other settings it does not hold reach their own pages", () => {
  assert.deepEqual(parsePrivacyRequest("stop using the internet"), { action: "offline" }); assert.equal(parsePrivacyRequest("stop using the internet explorer icon"), null);
  assert.ok(parseProfileRequest("new profile for my daughter")); assert.ok(!parseProfileRequest("write a new profile for my dating app page and more"));
  assert.deepEqual(parseAppRequest("search my chats for Lisbon"), { do: "chats", about: "Lisbon" });
});
test("her speed goes one step at a time and stops where words stay clear", () => {
  assert.equal(PACES.length, PACE_NAMES.length); assert.equal(PACES[2], 1); assert.equal(PACE_NAMES[2], "Normal");
  assert.deepEqual(nextPace(1, -1), { rate: PACES[1], end: false }); assert.deepEqual(nextPace(PACES[0], -1), { rate: PACES[0], end: true });
  assert.deepEqual(nextPace(PACES.at(-1), 1), { rate: PACES.at(-1), end: true }); assert.deepEqual(nextPace(1.3, 0), { rate: 1, end: false });
  // An older build could store any number.
  assert.equal(paceAt(1), 2); assert.equal(paceAt(2), 4); assert.equal(paceAt(NaN), 2); assert.equal(paceAt(1.02), 2);
  // Native code stops at the same place, so a changed page cannot ask for more.
  const [, low, high] = /clamp\(([\d.]+), ([\d.]+)\)/.exec(/pub fn speed_for[^\n]*/.exec(read("../src-tauri/src/speech_out.rs"))[0]); assert.ok(PACES[0] >= low && PACES.at(-1) <= high);
});

function host(over = {}) {
  const done = [], act = name => (...args) => { done.push([name, ...args]); return ""; };
  return { done, child: false, childAnswer: "CHILD", access: act("access"), choose: act("choose"), graphics: () => "auto", voiceProblem: () => "", aloud: act("aloud"), pace: () => 1, setPace: act("setPace"), voiceNow: () => "bf_isabella", setVoice: act("setVoice"), voices: act("voices"), skyNow: () => "outside", setSky: act("setSky"), skies: act("skies"), skyProblem: () => "", wake: async on => { done.push(["wake", on]); return ""; },
    keepsChats: () => true, keepChats: act("keepChats"), showKeep: act("showKeep"), brain: () => ({ model: "Qwen3.5-4B", server: false }), updates: act("updates"), languages: act("languages"), languageName: code => ({ es: "Español" })[code] ?? "", toModels: words => { done.push(["toModels"]); return words; }, useBrain: () => "Choose my brain under Models in Settings.", ...over };
}
test("she does what she says, and says when she could not", async () => {
  let h = host(); assert.equal(await answerSetting({ set: "sounds", to: false }, h), "My sounds are off."); assert.deepEqual(h.done, [["choose", "sounds", false]]);
  h = host({ choose: () => "No." }); assert.equal(await answerSetting({ set: "quick", to: true }, h), "No.");
  h = host({ voiceProblem: () => "Not here." });
  for (const ask of [{ set: "aloud", to: true }, { set: "pace", to: -1 }]) assert.equal(await answerSetting(ask, h), "Not here."); assert.deepEqual(h.done, []);
  assert.match(await answerSetting({ set: "aloud", to: false }, h), /don't read/); assert.deepEqual(h.done, [["aloud", false]]);
  h = host({ wake: async () => "No microphone." }); assert.equal(await answerSetting({ set: "wake", to: true }, h), "No microphone.");
  h = host({ pace: () => PACES[0] }); assert.match(await answerSetting({ set: "pace", to: -1 }, h), /as slow as/);
  // Found on the test PC: the last step says that it is the last, "keep my chats" knows they are kept, and "think normally" goes back to the owner's own choice.
  h = host({ pace: () => PACES[1] }); assert.equal(await answerSetting({ set: "pace", to: -1 }, h), "I speak slower now. This is as slow as my voice stays clear."); assert.deepEqual(h.done, [["setPace", PACES[0]]]);
  h = host({ pace: () => PACES[3] }); assert.match(await answerSetting({ set: "pace", to: 1 }, h), /as fast as/);
  h = host({ pace: () => PACES[2] }); assert.match(await answerSetting({ set: "pace", to: -1 }, h), /again for even slower/);
  h = host(); assert.equal(await answerSetting({ set: "keep", to: true }, h), "I keep your chats on this device already."); assert.deepEqual(h.done, []);
  h = host({ keepsChats: () => false }); assert.match(await answerSetting({ set: "keep", to: true }, h), /from now on/); assert.deepEqual(h.done, [["keepChats"]]);
  h = host({ thinking: () => ({ level: "low", name: "Low" }) }); assert.equal(await answerSetting({ set: "think", to: "default" }, h), "My thinking is back on Low, where you had it.");
  h = host({ thinking: () => ({ level: "default", name: "Automatic" }) }); assert.match(await answerSetting({ set: "think", to: "default" }, h), /decide for myself/);
  h = host({ thinking: () => ({ level: "high", name: "High" }) }); assert.match(await answerSetting({ set: "think", to: "high" }, h), /think longer/);
});
test("she never erases kept chats on her own", async () => {
  let h = host(); assert.match(await answerSetting({ set: "keep", to: false }, h), /also deletes the chats/); assert.deepEqual(h.done, [["showKeep"]]);
  h = host({ keepsChats: () => false }); assert.match(await answerSetting({ set: "keep", to: false }, h), /go when Athena closes/); assert.deepEqual(h.done, []);
});
test("a child's profile keeps its own switches and leaves the rest to grown-ups", async () => {
  const h = host({ child: true });
  for (const [set, to] of [["models", "big"], ["keep", true], ["version", ""], ["think", "high"], ["notices", false]]) assert.equal(await answerSetting({ set, to }, h), "CHILD", set);
  assert.deepEqual(h.done, []); assert.equal(await answerSetting({ set: "sounds", to: false }, h), "My sounds are off.");
  assert.doesNotMatch(await answerSetting({ set: "brain", to: "" }, h), /Models/);
});
test("every answer is there in all her languages", async () => {
  const asks = MEANT.map(([text]) => parseSettingAsk(text)).filter(({ set }) => !["volume", "contrast"].includes(set)).concat({ set: "language", to: "", name: "japanese" }, { set: "models", to: "" }, ...["switch to chatgpt", "use claude", "use llama 3", "delete gemma"].map(text => parseSettingAsk(text)));
  const hosts = [host(), host({ keepsChats: () => false }), host({ pace: () => PACES[0] }), host({ pace: () => PACES.at(-1) }), host({ graphics: () => "light" }), host({ brain: () => ({ model: "", server: false }) }), host({ brain: () => ({ model: "My own", server: true }) })];
  const says = new Set([...PACE_NAMES, "Speaking speed", "How fast she reads to you", "This is how fast I speak now.", "Voice is in Settings. Press it to switch it on or off.",
    ...read("../ui/app.js").split("const settingsHost={")[1].split("\n};")[0].matchAll(/(?:return |[?:|])"([A-Z][^"]{12,})"/g)].map(each => typeof each === "string" ? each : each[1]));
  for (const h of hosts) for (const ask of asks) says.add(await answerSetting(ask, h));
  assert.ok(says.size > 45, `${says.size}`);
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const inTongue = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default);
    assert.deepEqual([...says].filter(text => { const got = inTongue(text); return got === null || /\b(?:the|my|this|your|you|is|are)\b/.test(got.replace(/[“„«].*?[”“»]/g, "").replace("call this chat", "")); }), [], code);
  }
});
test("“close everything” goes home", () => { for (const said of ["close everything", "close all the pages", "go home"]) assert.equal(parseAppRequest(said)?.do, "home", said); });
