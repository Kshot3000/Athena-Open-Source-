/**
 * PLAY-REAL-1: does what was said about the instruments, the tuner, the metronome, a beat, a practiced song,
 * a recording or the songbook. The sentence is read in play-real.mjs. Read with quick-answers.mjs, after the home screen.
 */
import { playReal, plain } from "./play-real.mjs";
import { beatAnswer, hearBeats } from "./beats-source.mjs";
import { hearMetronome, metronomeAnswer } from "./metronome-source.mjs";
import { hearPractice, practiceAnswer } from "./practice-source.mjs";
import { pressNext } from "./press-next.mjs";
import { SONGS } from "./songbook-list.mjs";

const DIALOGS = { play: "instruments", metronome: "metronome", tuner: "tuner", beats: "beats", practice: "practice", recorder: "recorder", songbook: "songbook" };
/** After an answer about something else, these are about that answer and not about the page behind it. */
const LOOSE = /^(?:go|go on|continue|again|start|play|resume|another.*|something .*|new one|try again|next.*|that.*|it|undo(?: that)?|go back|save(?: it)?|\d+|print .*|bigger|smaller)$/;
const NO = /^(?:no|nope|nah|not now|no,? thanks?(?: you)?|never ?mind|maybe later)$/, YES = /^(?:(?:yes|yeah|yep|yup|sure|ok(?:ay)?|please|go ahead|do it|do that|let's (?:do it|go|try)|sounds good|why not|of course|show me|i'd like that|i would like that|open it|start)[, ]*(?:please|do|do it|do that|go ahead|open it|start|let's do it|sure|teach me|play it|athena)?)$/;

/** @param {object} app what the app lends: the pages, and how an answer is written down */
export function playTalking(app) {
  const { $, answerLocally, handlePlayRequest, awake, instruments, metronome, tuner, beats, practice, recorder, songbook } = app, lately = new WeakMap();
  const tell = (t, content, words, source, options, keep = null) => { answerLocally(t, content, words, source, options); if (keep) lately.set(t.messages.at(-1), keep); return true; };
  const field = (id, data, name) => $(id).querySelector(`[data-${data}="${name}"]`);

  /** What each page shows now. A page that was never opened shows nothing. */
  function here(on, last) {
    const open = id => $(id).open, out = { on, phone: app.phone };
    if (open("instruments")) out.play = instruments.state; if (on === "play" && !out.play) out.play = { kind: "piano", mode: "free", tune: app.tuneOf(last) ?? "" , ...(app.tuneOf(last) && { mode: "listen" }) };
    if (open("metronome")) out.metronome = { bpm: metronome.bpm, running: metronome.running, beats: Number(field("metronome", "met", "beats")?.textContent) || "" };
    if (open("tuner")) out.tuner = { id: tuner.tuning, told: tuner.told, listening: tuner.listening };
    if (open("beats") || on === "beats") { const beat = beats.beat; out.beat = { beat, name: beat ? /: (.+?), \d/.exec(beatAnswer({}, beat))?.[1] : "" }; }
    if (open("practice")) out.practice = { ready: practice.loaded, now: practice.now };
    if (open("songbook")) out.songbook = { song: songbook.song };
    if (on === "recorder") out.recording = { ...app.spoken(last), live: recorder.listening, any: app.recordings.all().length > 0 }; else out.recording = { live: recorder.listening };
    return out;
  }

  /** @returns true when it was answered, a sentence for the readers after this one, or null */
  function hear(content, said, t, options) {
    const last = t.messages.at(-1), kept = lately.get(last) ?? {}, text = plain(said);
    if (kept.offer && NO.test(text)) { answerLocally(t, content, "All right.", "", options); return true; }
    if (kept.offer && (YES.test(text) || /^teach/.test(kept.offer) && /^(?:(?:yes|yeah|ok|okay|sure),? )?(?:please )?teach (?:it to me|me(?: (?:that|this|it|the first|that first|the easy|the easiest))?(?: (?:one|song))?)(?: first)?$/.test(text))) { kept.offer = kept.offer.replace(/ now$/, ""); return again(kept.offer, content, t, options) ?? kept.offer; }
    const near = last?.source in DIALOGS, on = near ? last.source : last?.source === "music" ? "" : kept.on ?? Object.keys(DIALOGS).find(name => $(DIALOGS[name]).open) ?? "", now = { ...here(on, last), music: app.sounds, near: near || !!kept.on, about: kept.about ?? null, way: kept.way };
    const wish = playReal(content, now) ?? (said !== content ? playReal(said, now) : null) ?? (on === "beats" && beats.beat && (near || !LOOSE.test(text)) ? beatTold(text) : null)
      ?? (!near && on === "metronome" && !LOOSE.test(text) && hearMetronome(text) ? { beat: text } : null) ?? (!near && on === "songbook" && !LOOSE.test(text) ? { press: text } : null);
    return wish ? does(wish, content, t, options, on) : null;
  }
  /** What she offered may be one of her own, such as “play Canon on the harp”. */
  function again(offer, content, t, options) { const wish = playReal(offer, { on: "" }); return wish && typeof wish !== "string" && !wish.offer ? does(wish, content, t, options, "") : null; }

  /** What the beat maker always understood, answered with what was done. */
  function beatTold(text) {
    const order = hearBeats(text); if (!order || order.make || order.other) return null; const names = { kick: "kick", snare: "snare", clap: "clap", hat: "hi-hat", cymbal: "cymbal", wood: "wood block", bass: "bass", chords: "chords", tune: "melody" }, ids = order.off ?? order.on ?? [], many = ids.length > 1, name = many ? "drums" : names[ids[0]], are = many || name === "chords" ? "are" : "is";
    const say = order.off ? `The ${name} ${are} out. Say “undo” to have ${are === "are" ? "them" : "it"} back.` : order.on ? `The ${name} ${are} in.` : { undo: "Taken back.", save: "I'm saving it as a sound file.", go: "Here it goes.", surprise: "I changed it. Say “undo” to have the one before." }[order.do] ?? (order.swing ? order.swing > 0 ? "It swings more now." : "It is straighter now." : order.mood ? { happy: "It sounds happier now.", longing: "It sounds sadder now.", dark: "It sounds darker now.", warm: "It sounds warmer now." }[order.mood] : order.by ? "speed" : "");
    return { beats: text, say };
  }
  function does(wish, content, t, options, on) {
    if (typeof wish === "string") return wish;
    const quiet = { ...options, silent: true }, keep = { ...(wish.about && { about: wish.about }), ...(wish.offer && { offer: wish.offer }), ...(on && { on }) }, say = (words, source = on, how = options, more = {}) => tell(t, content, words, source, how, { ...keep, ...more });
    /** A page that may still have to be read. */
    const later = (view, act) => { void awake(view, t).then(ready => { if (ready) act(); }); return true; };
    if (wish.play) { void handlePlayRequest({ ...wish.play, ...(wish.say && { say: wish.say }) }, content, t, options); return true; }
    if (wish.tone !== undefined) { say(wish.say, "tuner", quiet); return later(tuner, () => { if (!$("tuner").open || wish.tuning && tuner.tuning !== wish.tuning) tuner.open({ tuning: wish.tuning || "any", look: true }); tuner.tone(wish.tone); }); }
    if (wish.beats || wish.beatsEach) {
      let now; for (const words of wish.beatsEach ?? [wish.beats]) now = beats.asked(words) ?? now; if (!now) return wish.off ? null : say(wish.say || "That is not possible just now.", "beats", quiet);
      return say(now === "stop" ? "Stopped." : now.limits || !wish.say ? beatAnswer({ limits: now.limits }, now.beat) : wish.say === "speed" ? `${now.beat.bpm} beats a minute now.` : wish.say, "beats", quiet);
    }
    if (wish.beat) {
      const way = /slower/.test(wish.beat) ? -1 : 1;
      if (wish.beat === "stop") { const ran = metronome.running; if ($("metronome").open) metronome.asked("stop"); return say(ran ? "Stopped." : wish.say || "The metronome isn't running.", "metronome", quiet); }
      if (wish.fresh || !$("metronome").open) { say(wish.say || "Here is your beat.", "metronome", quiet); const bpm = Number(/^(\d+) bpm$/.exec(wish.beat)?.[1]); return later(metronome, () => metronome.open({ bpm: bpm || metronome.bpm })); }
      const now = metronome.asked(wish.beat); return now ? say(now === "stop" ? "Stopped." : wish.say && !now.limits ? wish.say : metronomeAnswer(now), "metronome", quiet, { way }) : null;
    }
    if (on === "metronome" && (wish.sound || wish.level)) {
      if (wish.level) { const slide = field("metronome", "met", "volume"); slide.value = String(Math.max(10, Math.min(100, Number(slide.value) + 25 * wish.level))); slide.dispatchEvent(new Event("input", { bubbles: true })); return say(wish.level > 0 && slide.value === "100" ? "That is as loud as the click goes. Your speaker may go further." : wish.say, on, quiet); }
      const box = field("metronome", "met", "sounds"), all = [...box.children], at = all.findIndex(node => node.getAttribute("aria-pressed") === "true"); (wish.sound === "next" ? all[(at + 1) % all.length] : all.find(node => node.dataset.sound === wish.sound))?.click(); return say(wish.say, on, quiet);
    }
    if (wish.look === "metronome") { say(wish.say, "metronome"); return later(metronome, () => { if (!$("metronome").open) metronome.open({ look: true }); }); }
    if (wish.look === "tuner") { say(wish.say, "tuner", wish.listen ? quiet : options); return later(tuner, () => tuner.open({ tuning: wish.tuning || "guitar", ...(!wish.listen && { look: true }) })); }
    if (wish.look === "beats") { say(wish.say, "beats"); return later(beats, () => beats.open()); }
    if (wish.look === "songbook") { say(wish.say, "songbook"); return later(songbook, () => songbook.open(wish.kind ? { kind: wish.kind } : { kind: "all" })); }
    if (wish.next) { const song = songbook.song, row = SONGS.filter(each => each.kind === song?.kind), at = row.findIndex(each => each.id === song?.id); if (at < 0) return null; const next = row[(at + wish.next + row.length) % row.length]; say(`Here is ${next.title}.`); songbook.open({ song: next.id }); return true; }
    if (wish.press) { const press = pressNext(wish.press, "songbook"); if (!press || !$("songbook").open) return null; void app.pressHere({ ...press, ...(wish.say && { say: wish.say }) }, "songbook", null, words => say(words, "songbook", quiet)); return true; }
    if (wish.song) return song(wish, content, t, say, on);
    if (on === "recorder" && wish.do === "pace") { const now = recorder.pace(wish.faster ? 1 : -1); return say(now ? `It plays at ${now === 1 ? "its own speed" : `${now} times its speed`} now.` : "Say “play it” first. Then I can play it slower or faster.", on, quiet); }
    if (on === "recorder" && wish.do === "quiet") { if ($("recorder").open) recorder.quiet(); return say(wish.say); }
    if (on === "tuner" && wish.do !== undefined) {
      const press = want => { if (tuner.listening !== want) field("tuner", "tuner", "listen").click(); };
      if (wish.do === "close") { $("tuner").close(); return say(wish.say); } if (wish.do === "hush") { press(false); return say(wish.say, on, quiet); }
      say(wish.say, on, quiet); return wish.do === "listen" ? later(tuner, () => { if (!$("tuner").open) tuner.open({ tuning: "guitar" }); else press(true); }) : true;
    }
    if (wish.do) {
      if (wish.do === "close") { $("instruments").close(); return say(wish.say); }
      if (wish.do === "stop") { const was = instruments.does("stop"); if (!was && $("instruments").open) $("instruments").close(); return say(was ? wish.say || "Stopped." : "I closed it.", on || "play", quiet); }
      const did = instruments.does(wish.do); if (!did && wish.else) { void handlePlayRequest(wish.else.play, content, t, options); return true; }
      return say(did ? wish.say : wish.off ?? wish.say, on || "play", quiet);
    }
    return wish.say ? say(wish.say) : null;
  }

  /** The song on the practice page. */
  function song(wish, content, t, say, on) {
    const quiet = { silent: true }, ready = practice.loaded && $("practice").open;
    if (ready) {
      const order = hearPractice(wish.song); if (!order || !practice.hear(wish.song)) return wish.maybe || order?.do !== "stop" ? null : say("It isn't playing."); if (wish.and) practice.hear(wish.and);
      const { speed, steps } = practice.now, key = steps ? `${Math.abs(steps)} half step${Math.abs(steps) === 1 ? "" : "s"} ${steps > 0 ? "higher" : "lower"} than recorded` : "in its own key";
      return say({ stop: "Stopped.", go: "Here it is.", top: "From the beginning.", from: "The part begins here. Say “end here” where it ends.", to: "The part ends here, and it goes round and round.", whole: "The whole song again.", save: "I'm saving it as a sound file.", loop: "That part goes round and round now. Say “the whole song” to go on." }[order.do] ?? (order.jump ? "There." : wish.and ? "Its own speed and its own key again." : order.shift !== undefined || order.steps !== undefined ? `It plays ${key} now.` : `It plays at ${speed}% of its speed now.`), on, quiet);
    }
    const order = hearPractice(wish.song); if (!order) return null; const steps = order.steps ?? order.shift, open = order.speed || order.by || steps;
    if (order.do === "stop") return say("Nothing is playing yet. Open your song first.");
    if (!open && order.steps !== 0) return say("Open your song first, then say that again."); const at = { ...((order.speed || order.by) && { speed: order.speed || (order.by < 0 ? 75 : 125) }), ...(steps && { steps }) };
    say(at.speed === 100 || order.steps === 0 && !at.speed ? "Open your song, and I play it just as it was recorded." : practiceAnswer(at)); void awake(practice, t).then(ready => { if (ready) practice.open(at); }); return true;
  }
  return { hear };
}
