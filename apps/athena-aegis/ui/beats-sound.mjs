/**
 * BEAT-MAKER-1: the band. Every sound is made on the device by Tone.js; there
 * are no recordings. The drums are worked out once for each kit and then only
 * played back, so a phone has little to do while the beat runs. The same band
 * plays into the speaker and into the file.
 *
 * Every part is told which sound context it belongs to: a file can be written
 * while the beat goes on playing.
 */
import { BARS, STEPS, barTime, soundsAt, stepTime } from "./beats-logic.mjs";
import { breath } from "./pieces.mjs";

const LOUD = { kick: .95, snare: .6, clap: .55, hat: .26, cymbal: .3, wood: .32 }, LONG = { kick: .9, snare: .5, clap: .45, hat: .16, cymbal: .7, wood: .25 };
const KIT = {
  soft: { kick: [48, .045, 3, .34], snare: [165, .14, 1500, 6500], clap: 1100, hat: 6200, wood: 620, dull: 5200 },
  room: { kick: [52, .03, 4, .3], snare: [190, .19, 1700, 12000], clap: 1300, hat: 7600, wood: 780, dull: 15000 },
  club: { kick: [47, .04, 5.5, .42], snare: [205, .17, 2200, 14000], clap: 1500, hat: 8800, wood: 900, dull: 17000 },
  deep: { kick: [36, .06, 5, .8], snare: [180, .15, 2600, 15000], clap: 1700, hat: 9600, wood: 1040, dull: 17000 },
};
const hertz = note => 440 * 2 ** ((note - 69) / 12), gone = decay => ({ attack: .001, decay, sustain: 0, release: .02 });

/** One drum, as samples. */
async function drum(Tone, kit, id, rate) {
  const context = new Tone.OfflineContext(1, LONG[id], rate), { kick, snare, clap, hat, wood, dull } = KIT[kit], end = new Tone.Filter({ context, type: "lowpass", frequency: dull, rolloff: -12 }).toDestination();
  const hit = (tone, decay, at = 0, volume = 0, more = {}) => new Tone.MembraneSynth({ context, volume, envelope: gone(decay), ...more }).connect(end).triggerAttackRelease(tone, decay, at);
  const noise = (type, frequency, decay, at = 0, volume = 0, Q = .7) => new Tone.NoiseSynth({ context, volume, noise: { type: "white" }, envelope: gone(decay) }).connect(new Tone.Filter({ context, type, frequency, Q }).connect(end)).triggerAttackRelease(decay, at);
  if (id === "kick") { hit(kick[0], kick[3], 0, 0, { pitchDecay: kick[1], octaves: kick[2] }); noise("bandpass", 2600, .012, 0, -20); }
  if (id === "snare") { hit(snare[0], .13, 0, -5, { pitchDecay: .02, octaves: 1.2 }); noise("highpass", snare[2], snare[1], 0, -7); noise("bandpass", 3200, .05, 0, -9); }
  if (id === "clap") { for (const at of [0, .011, .023]) noise("bandpass", clap, .014, at, 0, 1.1); noise("bandpass", clap, .17, .033, -3, .9); }
  if (id === "hat" || id === "cymbal") { const decay = id === "hat" ? .045 : .42; noise("highpass", hat, decay, 0, 0); new Tone.MetalSynth({ context, volume: -14, envelope: gone(decay), harmonicity: 5.1, modulationIndex: 28, resonance: hat * .8, octaves: 1 }).connect(new Tone.Filter({ context, type: "highpass", frequency: hat * .8 }).connect(end)).triggerAttackRelease(290, decay, 0); }
  if (id === "wood") { hit(wood, .055, 0, 0, { pitchDecay: .004, octaves: .6 }); noise("bandpass", wood * 2.4, .01, 0, -8); }
  const sound = (await context.render()).get(), data = sound.getChannelData(0); let top = 0; for (const each of data) top = Math.max(top, Math.abs(each)); const fade = rate * .015;
  for (let i = 0; i < data.length; i++) data[i] *= LOUD[id] / (top || 1) * Math.min(1, (data.length - i) / fade); context.dispose(); return sound;
}
const kits = new Map();
/** One after the other with a breath between, so the page can draw the beat meanwhile. */
async function allDrums(Tone, kit, rate) { const made = {}; for (const id of Object.keys(LOUD)) { await breath(); made[id] = await drum(Tone, kit, id, rate); } return made; }
/** The six drums of a kit, worked out once. */
export function drumsOf(Tone, kit, rate = 44100) {
  const key = `${kit} ${rate}`; if (!kits.has(key)) kits.set(key, allDrums(Tone, kit, rate).catch(error => { kits.delete(key); throw error; })); return kits.get(key);
}

const FULL = .6, VOICES = {
  soft: { bass: { oscillator: { type: "triangle" }, dull: 320, release: .12, volume: -9.5 }, chords: { kind: "FMSynth", harmonicity: 2, modulationIndex: 1.6, envelope: { attack: .006, decay: 1.5, sustain: .2, release: .5 }, modulationEnvelope: { attack: .004, decay: .5, sustain: .1, release: .3 }, dull: 2400, volume: -7 }, tune: { kind: "Synth", oscillator: { type: "triangle" }, envelope: { attack: .008, decay: .5, sustain: .15, release: .5 }, volume: -8.5 } },
  room: { bass: { oscillator: { type: "sawtooth" }, dull: 520, release: .06, volume: -10 }, chords: { kind: "Synth", oscillator: { type: "fatsawtooth", count: 2, spread: 14 }, envelope: { attack: .004, decay: .55, sustain: .28, release: .16 }, dull: 1900, volume: -9 }, tune: { kind: "FMSynth", harmonicity: 3, modulationIndex: 3, envelope: { attack: .003, decay: .6, sustain: .05, release: .5 }, volume: -1.5 } },
  club: { bass: { oscillator: { type: "square" }, dull: 430, release: .05, volume: -13.5 }, chords: { kind: "Synth", oscillator: { type: "fatsawtooth", count: 3, spread: 22 }, envelope: { attack: .004, decay: .24, sustain: .12, release: .2 }, dull: 2800, volume: -5 }, tune: { kind: "Synth", oscillator: { type: "square" }, envelope: { attack: .004, decay: .22, sustain: .12, release: .2 }, volume: -11 } },
  deep: { bass: { oscillator: { type: "sine" }, dull: 900, release: .35, volume: -11.5 }, chords: { kind: "Synth", oscillator: { type: "fattriangle", count: 3, spread: 18 }, envelope: { attack: .07, decay: .8, sustain: .55, release: .9 }, dull: 1700, volume: -14 }, tune: { kind: "FMSynth", harmonicity: 4, modulationIndex: 5, envelope: { attack: .003, decay: .8, sustain: 0, release: .7 }, volume: -2 } },
};

/**
 * The band for one kit in one sound context.
 * @returns {{ step(beat, bar, step, at), quiet(at), wave, dispose() }}
 */
export async function createBand(Tone, context, kit, { live = false } = {}) {
  const drums = await drumsOf(Tone, kit), { bass, chords, tune } = VOICES[kit], made = [], node = each => { made.push(each); return each; };
  const master = node(new Tone.Gain({ context, gain: FULL })), room = node(new Tone.Reverb({ context, decay: kit === "deep" ? 2.6 : 1.7, preDelay: .015, wet: 1 })), send = node(new Tone.Gain({ context, gain: kit === "room" ? .16 : .24 }));
  send.connect(room); room.connect(master); let wave = null;
  if (live) { const limiter = node(new Tone.Limiter({ context, threshold: -1 })); wave = node(new Tone.Waveform({ context, size: 1024 })); master.connect(limiter); limiter.toDestination(); master.connect(wave); } else master.toDestination();
  const poly = ({ kind, volume, dull, ...options }, most) => { const voice = node(new Tone.PolySynth({ context, voice: Tone[kind], maxPolyphony: most, volume, options })); return dull ? voice.connect(node(new Tone.Filter({ context, type: "lowpass", frequency: dull }).connect(master).connect(send))) : voice.connect(master).connect(send); };
  const low = node(new Tone.MonoSynth({ context, volume: bass.volume, oscillator: bass.oscillator, filter: { type: "lowpass", Q: 1, rolloff: -24 }, envelope: { attack: .006, decay: .3, sustain: .75, release: bass.release }, filterEnvelope: { attack: .004, decay: .16, sustain: .55, release: bass.release, baseFrequency: bass.dull * .5, octaves: 1.4 } }).connect(master)), pads = poly(chords, 12), lead = poly(tune, 12);
  await room.ready; let ringing = null, last = -1;
  const hit = (id, at, volume) => { const source = new Tone.ToneBufferSource({ context, url: drums[id], fadeOut: .03 }), level = new Tone.Gain({ context, gain: volume }).connect(master); if (id === "snare" || id === "clap") level.connect(send); source.connect(level); source.onended = () => level.dispose(); source.start(at); return source; };
  return {
    wave,
    /** Gives one step to the sound card, for the moment `at`. */
    step(beat, bar, step, at) {
      const { drums: hits, bass: deep, chord, tune: notes } = soundsAt(beat, bar, step), long = barTime(beat) / STEPS, accent = step % 4 ? .72 : 1;
      // A closed hi-hat ends the open one, as on a real pair.
      if (ringing && (hits.includes("hat") || hits.includes("cymbal"))) { ringing.stop(at); ringing = null; }
      for (const id of hits) { const source = hit(id, at, id === "hat" ? accent : 1); if (id === "cymbal") ringing = source; }
      if (deep && at > last) { low.triggerAttackRelease(hertz(deep.note), deep.steps * long * .9, at); last = at; }
      if (chord) pads.triggerAttackRelease(chord.notes.map(hertz), chord.steps * long * .94, at, .8);
      for (const { note, steps } of notes) lead.triggerAttackRelease(hertz(note), steps * long * .9, at, step % 4 ? .7 : .85);
    },
    /** Ends what rings, without a click, and keeps what was given ahead from sounding. */
    quiet() { const now = context.currentTime; master.gain.cancelScheduledValues(now); master.gain.setTargetAtTime(0, now, .015); },
    loud(at) { master.gain.cancelScheduledValues(at); master.gain.setValueAtTime(FULL, at); pads.releaseAll(at); lead.releaseAll(at); },
    dispose() { for (const each of made.reverse()) each.dispose(); },
  };
}

export const LENGTHS = Object.freeze([{ id: "bars", name: "4 bars", seconds: 0 }, { id: "half", name: "30 seconds", seconds: 30 }, { id: "one", name: "1 minute", seconds: 60 }, { id: "two", name: "2 minutes", seconds: 120 }].map(Object.freeze));
/** How often the four bars are played for about so many seconds: whole rounds only, so the end is an end. */
export const roundsFor = (beat, seconds) => Math.max(1, Math.round(seconds / (barTime(beat) * BARS)));
/** Lays the same round one after the other, each ringing into the next, and brings the loudest moment just under full. */
export function layRounds(channels, round, rounds) {
  const out = channels.map(data => { const all = new Float32Array(round * (rounds - 1) + data.length); for (let nr = 0; nr < rounds; nr++) for (let i = 0, at = nr * round; i < data.length; i++, at++) all[at] += data[i]; return all; }); let top = 0;
  for (const data of out) for (const each of data) top = Math.max(top, Math.abs(each)); if (top) for (const data of out) for (let i = 0; i < data.length; i++) data[i] *= .92 / top; return out;
}
/** A WAV file, which every phone and computer plays. */
export function wavFile(channels, rate) {
  const many = channels[0].length, wide = channels.length, bytes = many * wide * 2, out = new DataView(new ArrayBuffer(44 + bytes)), word = (at, text) => { for (let i = 0; i < 4; i++) out.setUint8(at + i, text.charCodeAt(i)); };
  word(0, "RIFF"); out.setUint32(4, 36 + bytes, true); word(8, "WAVE"); word(12, "fmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, wide, true); out.setUint32(24, rate, true); out.setUint32(28, rate * wide * 2, true); out.setUint16(32, wide * 2, true); out.setUint16(34, 16, true); word(36, "data"); out.setUint32(40, bytes, true);
  for (let i = 0, at = 44; i < many; i++) for (const data of channels) { out.setInt16(at, Math.max(-1, Math.min(1, data[i])) * 32767, true); at += 2; } return new Uint8Array(out.buffer);
}
/** The beat as a file of about so many seconds. Four bars are worked out once and laid one after the other. */
export async function beatFile(Tone, beat, seconds, rate = 44100) {
  const long = barTime(beat), ring = 2.5, context = new Tone.OfflineContext(2, long * BARS + ring, rate), band = await createBand(Tone, context, beat.kit);
  for (let bar = 0; bar < BARS; bar++) for (let step = 0; step < STEPS; step++) band.step(beat, bar, step, bar * long + stepTime(beat, step));
  const sound = (await context.render()).get(), channels = [0, 1].map(nr => sound.getChannelData(Math.min(nr, sound.numberOfChannels - 1))); for (const data of channels) for (let i = 0, fade = rate * .4; i < fade; i++) data[data.length - 1 - i] *= i / fade;
  band.dispose(); context.dispose(); return wavFile(layRounds(channels, Math.round(long * BARS * rate), roundsFor(beat, seconds)), rate);
}
