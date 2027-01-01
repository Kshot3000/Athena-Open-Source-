// ATHENA-VOICE-1: Athena's own neural voice in the renderer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readVoiceStatus, voiceEngineFor, voiceSilenceReason, mouthOpenness, createNeuralPlayer, NEURAL_BUFFER_AHEAD, NEURAL_VOICE, REST_AFTER } from "../ui/neural-voice.mjs";
import { VOICES, voiceOf } from "../ui/her-voices.mjs";
import { speechStreamTransition } from "../ui/speech-stream.mjs";

const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const speechRs = readFileSync(new URL("../src-tauri/src/speech_out.rs", import.meta.url), "utf8");
const libRs = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const cargo = readFileSync(new URL("../src-tauri/Cargo.toml", import.meta.url), "utf8");

function fakeContext(log) {
  const ctx = {
    state: "running", destination: {},
    createAnalyser: () => ({ fftSize: 0, connect() {}, getFloatTimeDomainData(d) { d.fill(0.1); } }),
    decodeAudioData: async buf => ({ duration: 1, bytes: buf.byteLength }),
    createBufferSource() {
      const src = { connect() {}, start() { log.push("start"); queueMicrotask(() => src.onended?.()); }, stop() { log.push("stop"); } };
      return src;
    },
  };
  return ctx;
}
const wav = n => new Uint8Array(44 + n).buffer;
// A frozen speechChunkPlan chunk array, as app.js passes it.
const planOf = (...texts) => Object.freeze(texts.map((text, index) =>
  Object.freeze({ index, text, final: index === texts.length - 1 })));
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

// A player whose native synthesis and playback the test drives by
// hand: invokes stay pending until resolved, sources play until
// their onended is fired.
function controlledPlayer() {
  const calls = [], pending = new Map(), decoded = [], sources = [];
  const player = createNeuralPlayer({
    invoke: (c, a) => { calls.push(a.text); return new Promise((resolve, reject) => pending.set(a.text, { resolve, reject })); },
    makeContext: () => ({
      state: "running", destination: {},
      createAnalyser: () => ({ fftSize: 0, connect() {}, getFloatTimeDomainData(d) { d.fill(0.1); } }),
      decodeAudioData: async buf => { const b = { duration: 1, bytes: buf.byteLength }; decoded.push(b); return b; },
      createBufferSource() {
        const src = { connect() {}, start() { sources.push(src); }, stop() { src.stopped = true; } };
        return src;
      },
    }),
  });
  return { player, calls, pending, decoded, sources };
}

test("Kokoro or silence: voiceEngineFor never returns a third engine", () => {
  assert.equal(readVoiceStatus(null).available, false);
  assert.equal(readVoiceStatus({ available: "yes", reason: "" }).available, false);
  const ok = readVoiceStatus({ available: true, reason: "installed" });
  const missing = readVoiceStatus({ available: false, reason: "Athena's Kokoro voice files are not installed (model.onnx), so she stays silent." });
  assert.equal(voiceEngineFor({ status: ok, persona: "athena" }), "neural");
  assert.equal(voiceEngineFor({ status: ok, persona: "aegis" }), "silent");
  assert.equal(voiceEngineFor({ status: ok, persona: "constructor" }), "silent");
  assert.equal(voiceEngineFor({ status: ok, persona: "athena", failed: true }), "silent");
  assert.equal(voiceEngineFor({ status: missing, persona: "athena" }), "silent");
  assert.equal(voiceEngineFor({ status: null, persona: "athena" }), "silent");
  assert.equal(voiceEngineFor(), "silent");
  assert.equal(NEURAL_VOICE.voice, "bf_isabella");
  assert.equal(NEURAL_VOICE.engine, "kokoro-82m/sherpa-onnx");
});

test("every silent case carries an honest visible reason", () => {
  const ok = readVoiceStatus({ available: true, reason: "installed" });
  const missing = readVoiceStatus({ available: false, reason: "Athena's Kokoro voice files are not installed (model.onnx), so she stays silent." });
  assert.equal(voiceSilenceReason({ status: ok, persona: "athena" }), null);
  // Unavailability shows the native reason verbatim: what is missing.
  assert.equal(voiceSilenceReason({ status: missing, persona: "athena" }), missing.reason);
  assert.match(voiceSilenceReason({ status: ok, persona: "athena", failed: true }),
    /Kokoro voice failed on this answer, so she stopped rather than speak in another voice/);
  assert.match(voiceSilenceReason({ status: ok, persona: "aegis" }),
    /Aegis has no text-reading voice — only his recorded verdict clip/);
  assert.match(voiceSilenceReason({ status: ok, persona: "unknown" }), /Only Athena's Kokoro voice/);
  assert.match(readVoiceStatus(null).reason, /could not be read, so she stays silent/);
  assert.match(readVoiceStatus({ available: false, reason: "  " }).reason, /unavailable.*stays silent/);
  assert.match(voiceSilenceReason({ status: null, persona: "athena" }), /unavailable.*stays silent/);
});

test("the stream machine ends cleanly on silence and can start again", () => {
  // failSpeechStream's exact path: a speaking stream (fresh start or
  // owner replay alike) takes playback_error, and error reopens start,
  // so unavailable/failed Kokoro never sticks in speaking.
  assert.equal(speechStreamTransition("speaking", "playback_error"), "error");
  assert.equal(speechStreamTransition("error", "start"), "speaking");
  assert.equal(speechStreamTransition("interrupted", "owner_replay"), "speaking");
});

test("mouth stays closed when quiet and opens with measured loudness", () => {
  assert.equal(mouthOpenness(0), 0);
  assert.equal(mouthOpenness(0.01), 0);
  assert.equal(mouthOpenness(NaN), 0);
  assert.ok(mouthOpenness(0.1) > 0 && mouthOpenness(0.1) < 1);
  assert.equal(mouthOpenness(5), 1);
});

test("the player synthesises through the native command and plays to the end", async () => {
  const calls = [], log = [];
  const p = createNeuralPlayer({ invoke: async (c, a) => { calls.push([c, a.text]); return wav(100); }, makeContext: () => fakeContext(log) });
  const chunks = planOf("First.", "Second.");
  assert.equal(await p.speakChunk(chunks, 0), true);
  assert.equal(await p.speakChunk(chunks, 1), true);
  // Chunk 0 first, never behind a prefetch of chunk 1 on the native
  // engine's lock; each chunk synthesised exactly once.
  assert.deepEqual(calls, [["athena_speak", "First."], ["athena_speak", "Second."]]);
  assert.deepEqual(log, ["start", "start"]);
});

test("the producer keeps two decoded chunks ahead, in order, one invoke at a time", async () => {
  assert.equal(NEURAL_BUFFER_AHEAD, 2);
  const { player: p, calls, pending, decoded, sources } = controlledPlayer();
  const chunks = planOf("Zero.", "One.", "Two.", "Three.", "Four.");
  const playing = p.speakChunk(chunks, 0);
  await flush();
  assert.deepEqual(calls, ["Zero."], "chunk 0 first, and only one native invoke in flight");
  pending.get("Zero.").resolve(wav(100));
  await flush();
  assert.equal(sources.length, 1, "chunk 0 is playing");
  assert.deepEqual(calls, ["Zero.", "One."], "production continues without waiting for playback");
  pending.get("One.").resolve(wav(100));
  await flush();
  assert.deepEqual(calls, ["Zero.", "One.", "Two."],
    "a finished synthesis immediately produces the next, still during chunk 0");
  assert.equal(sources.length, 1);
  pending.get("Two.").resolve(wav(100));
  await flush();
  assert.deepEqual(calls, ["Zero.", "One.", "Two."], "bounded: two decoded ahead, the rest not queued");
  assert.equal(decoded.length, 3);
  sources[0].onended();
  assert.equal(await playing, true);
  const next = p.speakChunk(chunks, 1);
  await flush();
  assert.equal(sources.length, 2);
  assert.equal(sources[1].buffer, decoded[1], "the transition plays the already-decoded buffer");
  assert.equal(decoded.length, 3, "no decoding at the transition");
  assert.deepEqual(calls, ["Zero.", "One.", "Two.", "Three."], "playback advancing refills the buffer");
  p.stop();
  assert.equal(await next, false);
});

test("stop discards the buffer and issues no further synthesis", async () => {
  const { player: p, calls, pending, sources } = controlledPlayer();
  const chunks = planOf("A.", "B.", "C.", "D.");
  const playing = p.speakChunk(chunks, 0);
  await flush();
  pending.get("A.").resolve(wav(100));
  await flush();
  assert.deepEqual(calls, ["A.", "B."], "B is in flight while A plays");
  p.stop();
  assert.equal(sources[0].stopped, true);
  assert.equal(await playing, false);
  // A new plan's first invoke waits for the un-cancellable B to
  // settle: still one native synthesis at a time.
  const fresh = planOf("E.", "F.");
  const replay = p.speakChunk(fresh, 0);
  await flush();
  assert.deepEqual(calls, ["A.", "B."]);
  pending.get("B.").resolve(wav(100));
  await flush();
  assert.deepEqual(calls, ["A.", "B.", "E."], "the stopped plan produced nothing further");
  p.stop();
  assert.equal(await replay, false);
  pending.get("E.").resolve(wav(100));
  await flush();
  assert.deepEqual(calls, ["A.", "B.", "E."]);
});

test("a synthesis failure ahead stops production and rejects at its own chunk", async () => {
  const { player: p, calls, pending, sources } = controlledPlayer();
  const chunks = planOf("A.", "B.", "C.");
  const playing = p.speakChunk(chunks, 0);
  await flush();
  pending.get("A.").resolve(wav(100));
  await flush();
  pending.get("B.").reject(new Error("engine died"));
  await flush();
  assert.deepEqual(calls, ["A.", "B."], "nothing past the failure is synthesised");
  sources[0].onended();
  assert.equal(await playing, true, "the chunk before the failure still plays out");
  await assert.rejects(p.speakChunk(chunks, 1), /engine died/);
});

test("stop ends playback as not-played, and failures reject instead of going silent", async () => {
  const log = [];
  let release;
  const p = createNeuralPlayer({ invoke: () => new Promise(r => { release = r; }), makeContext: () => fakeContext(log) });
  const pending = p.speakChunk(planOf("Hold."), 0);
  await flush();
  p.stop();
  release(wav(10));
  assert.equal(await pending, false);
  assert.deepEqual(log, [], "nothing plays after stop");
  const bad = createNeuralPlayer({ invoke: async () => new ArrayBuffer(10), makeContext: () => fakeContext(log) });
  await assert.rejects(bad.speakChunk(planOf("x"), 0), /no audio/);
  assert.throws(() => createNeuralPlayer({}));
});

test("app wiring: Kokoro only, silence with the reason, every stop path silences it", () => {
  assert.match(appJs, /voiceEngineFor\(\{status:state\.neuralVoice,persona:"athena",failed:state\.neuralFailed\}\)!=="neural"/);
  assert.match(appJs, /const voiceAvailable=\(\)=>state\.neuralVoice\.available;/,
    "voice availability is Kokoro alone");
  // Unavailable and failed both end the stream with the reason shown.
  const fail = appJs.slice(appJs.indexOf("function failSpeechStream("),
    appJs.indexOf("function speakNextChunk("));
  assert.match(fail, /neuralPlayer\?\.stop\(\);/);
  assert.match(fail, /speechStreamTransition\(state\.speechStream,"playback_error"\)/);
  assert.match(fail, /state\.speaking=null;state\.speechPlan=null;state\.speechIndex=0;state\.speechMessage=null;/,
    "a failed stream must clear every speaking field");
  assert.match(fail, /info\(reason\);/);
  const speak = appJs.slice(appJs.indexOf("function speakNextChunk("),
    appJs.indexOf("function startSpeechStream("));
  assert.match(speak, /failSpeechStream\(voiceSilenceReason\(\{status:state\.neuralVoice,persona:"athena",failed:state\.neuralFailed\}\)\)/,
    "unavailable Kokoro does not end the stream with its reason");
  assert.equal((speak.match(/state\.neuralFailed=true;/g) || []).length, 2,
    "both a rejected chunk and an unplayed chunk mark the failure");
  assert.doesNotMatch(speak, /continues|fall ?back/i, "speech must not continue in another voice");
  for (const fn of ["stopSpeech", "interruptSpeech"]) {
    const start = appJs.indexOf(`function ${fn}(`);
    assert.match(appJs.slice(start, appJs.indexOf("\n}", start)), /neuralPlayer\?\.stop\(\)/, fn);
  }
  assert.match(appJs, /invoke\("athena_voice_status"\)/);
  assert.ok(appJs.includes("player().speakChunk(state.speechPlan.chunks,chunk.index)"),
    "speech does not come from the frozen post-gate plan");
  assert.doesNotMatch(appJs, /\.prefetch\(/, "a prefetch still runs ahead of the chunk waited on");
});

test("app wiring: Aegis Listen, the Voice card, and the voice-on clip stay honest", () => {
  const toggle = appJs.slice(appJs.indexOf("function toggleSpeak("),
    appJs.indexOf("function stopSpeech("));
  assert.match(toggle, /if\(m\.mode!=="athena"\)\{[\s\S]*?info\(voiceSilenceReason\(\{status:state\.neuralVoice,persona:m\.mode\}\)\);[\s\S]*?return;/,
    "Listen on Aegis is not silent with its reason");
  const render = appJs.slice(appJs.indexOf("function renderVoice(){"),
    appJs.indexOf("function renderVoiceIn()"));
  assert.match(render, /supported\?"Read her answers aloud":plainTrouble\(voiceSilenceReason\(\{status:state\.neuralVoice,persona:"athena"\}\)\)\);/,
    "the card of a voice that cannot speak does not give the native reason");
  assert.doesNotMatch(appJs, /voice-select/, "she has one voice, so there is nothing to pick");
  // The cast clip confirms voice-on; a clip that cannot play is a
  // visible notice, never another voice. Turning off always works.
  assert.match(appJs, /playClip\("athenaVoiceOn",\{onError:\(\)=>info\(clipNotice\)\}\)/);
  assert.match(appJs, /if\(!voiceAvailable\(\)&&!state\.voice\.autoSpeak\)/);
  // Chat auto-speak starts after the closing notice, so a silence
  // reason is left standing instead of overwritten.
  assert.ok(appJs.indexOf("info([notice,saveNotice,teachable]")
    < appJs.indexOf("startSpeechStream(reply)"),
    "the closing notice overwrites the Kokoro silence reason");
});

test("native side: feature-gated, offline, Kokoro only, Isabella first, secret-screened", () => {
  assert.match(cargo, /neural-voice = \["dep:sherpa-onnx"\]/);
  assert.match(cargo, /sherpa-onnx = \{ version = "=2\.0\.3", optional = true \}/);
  assert.match(speechRs, /pub const ATHENA_SPEAKER: i32 = 22; \/\/ bf_isabella/);
  assert.match(speechRs, /unwrap_or\(&SPEAKERS\[0\]\)/, "an unknown voice is Isabella");
  // HER-VOICES-1: the page and the native side name the same voices, Isabella first.
  const native = [...speechRs.matchAll(/speaker\("(\w+)", (ATHENA_SPEAKER|\d+), (true|false)\)/g)].map(([, name, , american]) => [name, american === "true"]);
  assert.equal(native[0][0], NEURAL_VOICE.voice);
  assert.deepEqual(native.map(([name]) => name).sort(), VOICES.map(({ id }) => id).sort());
  for (const [name, american] of native) assert.equal(voiceOf(name).line.startsWith(american ? "American" : "British"), true, name);
  assert.match(speechRs, /pub const ATHENA_SPEED: f32 = 1\.0;/, "natural pace, not the slow 0.92");
  assert.match(speechRs, /contains_secret_shape\(text\)/);
  assert.doesNotMatch(speechRs, /reqwest|http:|https:/, "the voice never touches the network");
  assert.match(libRs, /speech_out::athena_voice_status, speech_out::athena_speak/);
  assert.doesNotMatch(speechRs, /system (voice|speech|tts|engine)/i,
    "a native status reason still promises a non-Kokoro voice");
  assert.match(speechRs, /does not include Athena's Kokoro voice, so she stays silent/);
  assert.match(speechRs, /Kokoro voice files are not installed \(\{\}\), so she stays silent/);
});

test("Listen requests audio during the tap and Stop cancels a pending resume", async () => {
  const log = [];
  const context = fakeContext(log);
  context.state = "suspended";
  let unlock;
  context.resume = () => new Promise(resolve => { unlock = resolve; });
  const player = createNeuralPlayer({
    makeContext: () => context,
    invoke: async () => { log.push("invoke"); return wav(8); },
  });
  const chunks = planOf("hello");
  const first = player.speakChunk(chunks, 0);
  assert.equal(typeof unlock, "function");
  player.stop();
  assert.equal(await first, false);
  assert.deepEqual(log, []);
  context.state = "running";
  assert.equal(await player.speakChunk(chunks, 0), true);
  unlock();
  await flush();
  assert.deepEqual(log, ["invoke", "start"]);
});

test("blocked audio fails before synthesis and permits a fresh Listen", async () => {
  const log = [];
  const context = fakeContext(log);
  context.state = "suspended";
  context.resume = async () => {};
  const player = createNeuralPlayer({
    makeContext: () => context,
    invoke: async () => { log.push("invoke"); return wav(8); },
  });
  const chunks = planOf("hello");
  await assert.rejects(player.speakChunk(chunks, 0), /audio/i);
  assert.deepEqual(log, []);
  context.resume = async () => { context.state = "running"; };
  assert.equal(await player.speakChunk(chunks, 0), true);
});

test("an unanswered audio request times out without playing late", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const log = [];
  const context = fakeContext(log);
  context.state = "suspended";
  let unlock;
  context.resume = () => new Promise(resolve => { unlock = resolve; });
  const player = createNeuralPlayer({
    makeContext: () => context,
    invoke: async () => { log.push("invoke"); return wav(8); },
  });
  const pending = player.speakChunk(planOf("hello"), 0);
  t.mock.timers.tick(5000);
  await assert.rejects(pending, /timed out/);
  context.state = "running";
  unlock();
  await flush();
  assert.deepEqual(log, []);
});

test("turning on automatic speech during Listen keeps the answer as the only audio", () => {
  const start = appJs.indexOf('$("nav-voice").addEventListener');
  const handler = appJs.slice(start, appJs.indexOf('\n});', start) + 4);
  let toggle;
  const events = [];
  const state = { voice: { autoSpeak: false }, speechStream: "speaking" };
  const noop = () => {};
  let warmed = 0;
  new Function("$", "state", "closeMenu", "voiceAvailable", "saveVoiceSettings",
    "renderVoice", "infoBriefly", "playClip", "obelisk", "warmVoice", handler)(
    () => ({ addEventListener: (_, fn) => { toggle = fn; } }), state, noop,
    () => true, value => value, noop, message => events.push(message),
    () => { events.push("clip"); return { ok: true }; }, { refresh: noop }, () => { warmed++; });
  toggle();
  assert.equal(state.voice.autoSpeak, true);
  assert.equal(warmed, 1, "switched on, her voice is loaded before the next answer needs it");
  assert.equal(events.length, 1);
  assert.match(events[0], /Voice on/);
  state.speechStream = "idle";
  state.voice.autoSpeak = false;
  toggle();
  assert.equal(events[1], "clip");
});

test("device suspension ends active speech and a late ended event cannot interrupt replay", async () => {
  const ctx = Object.assign(new EventTarget(), fakeContext([]));
  const sources = [];
  ctx.createBufferSource = () => ({
    connect() {}, start() { sources.push(this); }, stop() { this.stopped = true; },
  });
  const player = createNeuralPlayer({ invoke: async () => wav(100), makeContext: () => ctx });
  const chunks = planOf("Hello.");
  const playing = player.speakChunk(chunks, 0);
  await flush();
  ctx.state = "suspended";
  ctx.dispatchEvent(new Event("statechange"));
  assert.equal(sources[0].stopped, true);
  await assert.rejects(playing, /interrupted/);
  ctx.state = "running";
  const replay = player.speakChunk(chunks, 0);
  await flush();
  sources[0].onended?.();
  assert.ok(player.level() > 0);
  sources[1].onended();
  assert.equal(await replay, true);
  assert.equal(player.level(), 0);
});

test("a closed audio context is recreated for the next plan", async () => {
  const contexts = [];
  const player = createNeuralPlayer({
    invoke: async () => wav(100),
    makeContext: () => { const c = Object.assign(new EventTarget(), fakeContext([])); contexts.push(c); return c; },
  });
  assert.equal(await player.speakChunk(planOf("Hello."), 0), true);
  contexts[0].state = "closed";
  assert.equal(await player.speakChunk(planOf("Again."), 0), true);
  assert.equal(contexts.length, 2);
  assert.equal(player.level(), 0);
});

test("a source whose start throws rejects and leaves no active playback", async () => {
  const ctx = Object.assign(new EventTarget(), fakeContext([]));
  const sources = [];
  ctx.createBufferSource = () => {
    const node = { connect() {}, stop() { node.stopped = true; },
      start() { sources.push(node); if (sources.length === 1) throw new Error("start failed"); } };
    return node;
  };
  const player = createNeuralPlayer({ invoke: async () => wav(100), makeContext: () => ctx });
  await assert.rejects(player.speakChunk(planOf("Hello."), 0), /start failed/);
  assert.equal(player.level(), 0);
  const replay = player.speakChunk(planOf("Again."), 0);
  await flush();
  sources[1].onended();
  assert.equal(await replay, true);
});

test("closing without statechange cannot leave a stale source on the recreated context", async () => {
  const contexts = [], pending = new Map();
  const player = createNeuralPlayer({
    invoke: (c, a) => new Promise(resolve => pending.set(a.text, resolve)),
    makeContext: () => {
      const c = Object.assign(new EventTarget(), fakeContext([]));
      c.sources = [];
      c.createBufferSource = () => {
        const node = { connect() {}, start() { c.sources.push(node); }, stop() { node.stopped = true; } };
        return node;
      };
      contexts.push(c); return c;
    },
  });
  const playing = player.speakChunk(planOf("One.", "Two."), 0);
  await flush();
  pending.get("One.")(wav(100));
  await flush();
  assert.equal(contexts[0].sources.length, 1);
  // No statechange is delivered; the buffered chunk's decode is the
  // first code to observe the closed context and recreate it.
  contexts[0].state = "closed";
  pending.get("Two.")(wav(100));
  await flush();
  assert.equal(contexts.length, 2);
  assert.equal(contexts[0].sources[0].stopped, true);
  assert.equal(await playing, false);
  assert.equal(player.level(), 0);
});

// PACE-2: a new speed in the middle of an answer. What was made ahead at the old
// speed is thrown away and made again; the passage sounding now ends as it began.
test("a new speed is heard from her next passage, and every passage still once", async () => {
  let pace = 1;
  const made = [], pending = [], sources = [];
  const player = createNeuralPlayer({
    invoke: (c, a) => { made.push(`${a.text}@${pace}`); return new Promise(resolve => pending.push(() => resolve(wav(100 + made.length)))); },
    makeContext: () => ({
      state: "running", destination: {},
      createAnalyser: () => ({ fftSize: 0, connect() {}, getFloatTimeDomainData(d) { d.fill(0.1); } }),
      decodeAudioData: async buf => ({ duration: 1, bytes: buf.byteLength }),
      createBufferSource() { const src = { connect() {}, start() { sources.push(src); }, stop() {} }; return src; },
    }),
  });
  const chunks = planOf("One.", "Two.", "Three.", "Four."), give = async () => { pending.shift()(); await flush(); };
  const first = player.speakChunk(chunks, 0);
  await flush(); await give();              // One is heard
  await give();                             // Two is ready, Three is being made
  assert.deepEqual(made, ["One.@1", "Two.@1", "Three.@1"]);
  pace = 1.3; player.remake();
  await give();                             // the old Three comes back and is not used
  assert.equal(made[3], "Two.@1.3", "the passage after the one sounding is made again");
  sources[0].onended(); assert.equal(await first, true);
  const second = player.speakChunk(chunks, 1);
  await give(); await flush();
  assert.equal(sources.length, 2); assert.equal(sources[1].buffer.bytes, 44 + 100 + 4, "what she says next is the passage made at the new speed");
  await give(); sources[1].onended(); assert.equal(await second, true);
  const third = player.speakChunk(chunks, 2);
  await flush(); assert.equal(sources.length, 3); await give(); sources[2].onended(); assert.equal(await third, true);
  const fourth = player.speakChunk(chunks, 3);
  await flush(); sources[3].onended(); assert.equal(await fourth, true);
  assert.deepEqual(made, ["One.@1", "Two.@1", "Three.@1", "Two.@1.3", "Three.@1.3", "Four.@1.3"]);
  // With nothing being read, a new speed has nothing to make again.
  player.stop(); player.remake(); await flush(); assert.equal(made.length, 6);
});

// VOICE-WARM-1: her voice was loaded by the first answer that needed it, and that
// answer waited (3.7 s on four slow cores). Now it is loaded ahead.
test("her voice is loaded ahead of the first answer that is read aloud", () => {
  assert.match(speechRs, /pub fn warm\(dir: &std::path::Path, who: &Speaker\) -> Result<\(\), String>/);
  assert.match(speechRs, /pub async fn athena_voice_warm\(app: AppHandle, voice: Option<String>\)/);
  assert.match(libRs, /speech_out::athena_voice_warm/);
  const warm = appJs.slice(appJs.indexOf("function warmVoice()"), appJs.indexOf("\n}", appJs.indexOf("function warmVoice()")));
  assert.match(warm, /if\(voiceWarm\|\|!voiceAvailable\(\)\|\|!nativeAvailable\(\)\)return;/, "asked once, and only where she has a voice");
  assert.match(warm, /\.catch\(\(\)=>\{voiceWarm=false;\}\)/, "a failure is not final: the next answer loads her as before");
  // At the start when answers are read aloud or her name wakes her, when Talk begins, when her name is switched on.
  assert.match(appJs, /\.finally\(\(\)=>\{renderVoice\(\);if\(state\.voice\.autoSpeak\|\|state\.wake\)warmVoice\(\);\}\)/);
  assert.equal(appJs.split("void tongues.warm().catch(()=>{});warmVoice();").length, 3);
});

test("SOUND-REST-1: the sound card is let go when she has been quiet, never while she works on a passage", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const log = [], ctx = fakeContext(log); let give;
  ctx.suspend = async () => { log.push("suspend"); ctx.state = "suspended"; };
  ctx.resume = async () => { log.push("resume"); ctx.state = "running"; };
  let held = false;
  const player = createNeuralPlayer({ invoke: async () => { if (held) await new Promise(done => { give = done; }); return wav(100); }, makeContext: () => ctx });
  assert.equal(await player.speakChunk(planOf("One."), 0), true);
  t.mock.timers.tick(REST_AFTER - 1); assert.deepEqual(log, ["start"]);
  held = true;
  const slow = player.speakChunk(planOf("Two."), 0); await flush();
  t.mock.timers.tick(REST_AFTER * 3); assert.deepEqual(log, ["start"], "she is still making the words");
  give(); assert.equal(await slow, true); held = false;
  t.mock.timers.tick(REST_AFTER); assert.deepEqual(log, ["start", "start", "suspend"]);
  assert.equal(await player.speakChunk(planOf("Three."), 0), true);
  assert.deepEqual(log, ["start", "start", "suspend", "resume", "start"]);
});

// OWN-PACE-1
test("the player says how long a passage took to make and how long it sounds", async () => {
  const learned = [];
  const player = createNeuralPlayer({
    invoke: async () => { await new Promise(r => setTimeout(r, 30)); return wav(100); },
    makeContext: () => { const ctx = fakeContext([]), decode = ctx.decodeAudioData; ctx.decodeAudioData = async bytes => Object.assign(Object(await decode.call(ctx, bytes)), { duration: 1.5 }); return ctx; },
    learn: (...all) => learned.push(all),
  });
  void player.speakChunk([{ index: 0, text: "Hello there." }], 0).catch(() => {});
  for (let i = 0; i < 40 && !learned.length; i++) await new Promise(r => setTimeout(r, 10));
  player.stop();
  assert.equal(learned[0][0], "Hello there.");
  assert.ok(learned[0][1] >= .02 && learned[0][1] < 5);
  assert.equal(learned[0][2], 1.5);
});
