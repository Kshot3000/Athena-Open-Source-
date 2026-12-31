// HANDS-FREE-1: talking to Athena without pressing anything.
//
// The ear (voice-capture.mjs) stays open in two extra ways:
//   "name"  only her name matters. Used while the owner's wake word setting
//           is on and nobody is talking with her, and while she is thinking.
//   "over"  the owner is in a conversation and she is speaking. Her name, or
//           real words that are not her own voice coming back, cut her short.
//
// This module decides what was heard. It never opens the microphone, sends a
// message or approves anything: the host does that, after Aegis.

import { steersHerVoice } from "./voice-asks.mjs";

export const WAKE_KEY = "athena.wake-word.v1";
export function wakeWordOn(storage) { try { return storage?.getItem(WAKE_KEY) === "on"; } catch { return false; } }
export function saveWakeWord(on, storage) { try { storage?.setItem(WAKE_KEY, on ? "on" : "off"); } catch { /* lasts until the app closes */ } }

// The ways the recognizer writes "Athena" when a room is noisy.
const NAME = /\b(?:a |h?[aeiou]+r?)?(?:th|ph|f|s)(?:e|i|ee|ie|y)nn?(?:a|ah|er)\b/i;
const GREETING = /^(?:(?:hey|hay|heya|hi|hello|ok|okay|oh|um|uh|so|and)\b\W*)*$/i;
const KEEP_MS = 2000; // sound kept from before her name was noticed
const ECHO_LIMIT = 4; // after this many echoes in one answer, only her name cuts in

const plain = text => String(text ?? "").toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N} ]+/gu, " ").trim();
const words = text => plain(text).split(/\s+/).filter(Boolean);

/** Whether her name opens these words, give or take a little noise first. */
export function hasName(text) {
  const found = NAME.exec(String(text ?? ""));
  return !!found && words(text.slice(0, found.index)).length <= 5;
}

/** "Hey Athena, what time is it?" becomes "What time is it?". */
export function withoutName(text) {
  const said = String(text ?? "").trim(), found = NAME.exec(said);
  if (!found) return said;
  const before = said.slice(0, found.index).trim(), after = said.slice(found.index + found[0].length).replace(/^[\s,.!?;:…-]+/, "");
  // Someone else's sentence may have ended just before her name.
  if (GREETING.test(before) || (/[.!?…]$/.test(before) && after)) return after.charAt(0).toUpperCase() + after.slice(1);
  return said;
}

const STOP = /^(?:(?:ok|okay|please|now|no) )*(?:stop|stop it|stop talking|stop speaking|stop listening|be quiet|quiet|hush|shush|s+h+|shut up|enough|thats enough|thats all|never ?mind|cancel|cancel that|goodbye|bye)(?: (?:please|now|thanks|thank you|stop))*$/;
/** True when the owner only wants her to stop. */
// LANG-1: the same in the languages of her menus.
const STOP_ELSEWHERE = /^(?:(?:athena|por favor|s il vous plaît|bitte|per favore) )*(?:para|para ya|basta|silencio|cállate|detente|arrête|arrêtez|silence|tais toi|ça suffit|stopp|hör auf|genug|ruhe|ferma|fermati|silenzio|pare|chega|silêncio)(?: (?:athena|por favor|s il vous plaît|bitte|per favore))*$/u;
/** ANSWER-HER-1: "yes" or "no" typed while she asks for an approval: true, false, or null for anything else.
 *  Only for typed words. A voice, perhaps not the owner's, never answers an approval. */
const ALLOWS = /^(?:(?:yes|yeah|yep|yup|sure|ok|okay|allow|allow it|do it|go ahead|go for it|please do|fine|thats fine|approve|approved|of course|absolutely|si|sí|oui|ja|sim|claro|vale|daccord|gerne)(?: |$))+(?:please|athena|thanks|thank you)?$/;
const REFUSES = /^(?:(?:no|nope|nah|dont|do not|dont do it|do not do it|deny|not now|never mind|nevermind|cancel|cancel it|skip it|skip|leave it|no need|non|nein|não)(?: |$))+(?:please|athena|thanks|thank you|merci|danke|gracias|obrigado|obrigada|grazie)?$/;
export function approvalAnswer(text) {
  const said = (String(text ?? "").toLowerCase().normalize("NFC").replace(/['’]/g, "").match(/\p{L}+/gu) ?? []).join(" ");
  return ALLOWS.test(said) ? true : REFUSES.test(said) ? false : null;
}
export const isStop = text => STOP.test(words(text).join(" ")) || STOP_ELSEWHERE.test((String(text).toLowerCase().normalize("NFC").match(/\p{L}+/gu) ?? []).join(" "));

const all = (said, list) => said.every(word => list.has(word));
const list = text => new Set(text.split(" "));
// What the recognizer writes for a cough, a hum or a scrap of her own voice.
const NOISE = list("mm hmm hm mhm mmhmm uh huh um ah oh a an and the so to of in on it is he she you thank bye ha haha");
// Said to show you are listening, or in answer to a question.
const NOD = list("yes yeah yep ok okay right sure wow cool nice great good thanks i see got please do");
// One or two words this short stop her only if they mean "wait".
const HALT = list("wait what why no nope hold hang excuse sorry pause how when who where really actually question listen");

/**
 * What words heard while she speaks are: "echo" (her own voice coming back),
 * "aside" (a listening noise) or "cut" (the owner wants the floor).
 */
export function judgeOver(heard, saying, { ending = false } = {}) {
  const said = words(heard);
  if (!said.length) return "aside";
  if (hasName(heard) && !hasName(saying)) return "cut";
  if (isStop(heard)) return "cut";
  const hers = new Set(words(saying));
  if (said.filter(word => hers.has(word)).length / said.length >= .6) return "echo";
  if (all(said, NOISE)) return "aside";
  // "Slower" and "one moment" are short, and meant for her all the same.
  if (steersHerVoice(heard)) return "cut";
  // At the end of an answer a "yes" may be the reply to her question.
  if (ending) return "cut";
  if (said.length <= 4 && said.every(word => NOISE.has(word) || NOD.has(word))) return "aside";
  return said.length > 2 || said.some(word => HALT.has(word)) ? "cut" : "aside";
}

/**
 * Follows the ear in "name" and "over" and tells the host when to act.
 *
 * host: listen(pcm) -> "sure" | "maybe" | null, from the wake word engine
 *       restart()       make that engine forget what came before
 *       transcribe(pcm) -> words
 *       keepLast(ms)    trim what the ear has kept
 *       echo()          that was her own voice, so expect it that loud again
 *       saying()        what she is saying about now, "" when silent
 *       ending()        she is on her last sentence
 *       soften(on)      lower or restore her voice
 *       floor()         the owner has the floor: stop her, show listening
 *       words(text)     everything said, without her name ("" for only a name)
 *       lost(message)   something failed after the owner had the floor
 */
export function createHandsFree(host) {
  // One `turn` is one stretch of speech. The next may begin while the last is
  // still being judged; whichever takes the floor is the `holder`.
  let session = 0, now = null, holder = null, echoes = 0;
  const softened = new Set();
  const begin = mode => ({ mode, session, floor: false, maybe: false, work: Promise.resolve(), early: null });
  const live = turn => turn.session === session && (!holder || holder === turn);
  const deaf = () => echoes >= ECHO_LIMIT;

  function soften(turn, on) {
    const before = softened.size > 0;
    if (on) softened.add(turn); else softened.delete(turn);
    if (before !== softened.size > 0) host.soften(softened.size > 0);
  }
  function take(turn) {
    if (turn.floor || !live(turn)) return;
    turn.floor = true; holder = turn;
    host.floor();
  }
  function end() { session++; now = holder = null; if (softened.size) { softened.clear(); host.soften(false); } }
  async function judge(turn, audio) {
    const text = await host.transcribe(audio), saying = host.saying();
    if (!live(turn) || turn.floor) return;
    // If she finished in the meantime, any real words are the owner's turn.
    const verdict = judgeOver(text, saying, { ending: !saying || host.ending() });
    if (verdict === "cut") take(turn);
    else if (verdict === "echo") { echoes++; host.echo(); soften(turn, false); }
  }

  return {
    /** The owner is mid-sentence and has the floor, so leave the ear alone. */
    get busy() { return !!holder; },
    /** Called whenever the ear changes what it is listening for. */
    start(mode) {
      end();
      if (mode !== "over") echoes = 0;
      now = mode === "name" || mode === "over" ? begin(mode) : null;
    },
    speech() {
      // What was said before makes the spotter miss a name, so each stretch
      // of speech starts it afresh. The ear passes on the start again.
      if (now) now.afresh = true;
      if (now?.mode === "over" && !holder && !deaf()) soften(now, true);
    },
    sound(pcm) {
      const turn = now, afresh = turn?.afresh;
      if (!turn || holder) return;
      turn.afresh = false;
      turn.work = turn.work.then(async () => {
        if (turn.floor || !live(turn)) return;
        if (afresh) await host.restart();
        const heard = await host.listen(pcm);
        // She may be saying her own name.
        if (!heard || !live(turn) || turn.floor || hasName(host.saying())) return;
        if (turn === now && (heard === "sure" || !turn.maybe)) host.keepLast(KEEP_MS);
        if (heard === "sure") { turn.under = host.saying(); take(turn); } else turn.maybe = true;
      }).catch(() => {});
    },
    early(audio) {
      if (now?.mode === "over" && !holder && !deaf()) now.early = judge(now, audio).catch(() => {});
    },
    async utterance(audio) {
      const turn = now;
      if (!turn) return;
      now = begin(turn.mode);
      try {
        await turn.work; await turn.early;
        let text = null;
        if (!turn.floor && live(turn) && turn.mode === "over" && !deaf()) await judge(turn, audio);
        if (!turn.floor && live(turn) && turn.maybe) { text = await host.transcribe(audio); if (hasName(text)) take(turn); }
        if (!turn.floor) return;
        text ??= await host.transcribe(audio);
        if (!live(turn)) return;
        // Woken, yet the words don't hold her name: perhaps nobody called her.
        // Those words go nowhere. She only shows that she is listening.
        const called = turn.mode === "over" || hasName(text);
        let asked = called ? withoutName(text) : "";
        // Over her voice the name itself is often misheard: "Tina, stop".
        const rest = words(asked).slice(1).join(" ");
        if (turn.under && (isStop(rest) || steersHerVoice(rest))) asked = rest;
        // Called over her voice: what is left may be only her own last words.
        const noise = turn.under && asked && !isStop(asked) && judgeOver(asked, turn.under) !== "cut";
        end();
        host.words(noise ? "" : asked);
      } catch (error) {
        if (turn.floor && live(turn)) { end(); host.lost(String(error)); }
      } finally {
        if (turn.session === session) soften(turn, false);
      }
    },
  };
}
