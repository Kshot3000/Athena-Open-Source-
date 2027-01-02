/**
 * MOVIE-REAL-1: what was said about a video is done here. What she asked last
 * ("How much shall I take off?") is kept beside her answer, so the next few
 * words are the answer to it. movie-real.mjs reads, movie-view.mjs works.
 */
import { moment, sizeWords } from "./movie-logic.mjs";
import { movieAlone, movieReal, movieYes } from "./movie-real.mjs";
import { AT_ONCE, movieAnswer, movieNext } from "./movie-source.mjs";

const HELP = {
  cut: "Say “cut the first 5 seconds”, “stop it at 0:30” or “cut out 0:10 to 0:20”. On the page you can also drag Starts at and Ends at.", join: "Say “add another video”. They play in the order they stand in, and “swap them” changes it.", add: "Say “add music”, “add another video”, or “say:” and the words I should speak.",
  save: "Say “make it” first. When it is done, look at it and say “save it”.", turn: "Say “turn it”, and again if it is still wrong.", mute: "Say “mute it”. “Put the sound back” brings it back.", split: "Say “cut it in half”. Then each clip can be changed or left out.", slow: "Say “slow it down” or “make it twice as fast”.",
};
const ABOUT = { trim: "cut", shorten: "cut", start: "cut", finish: "save", merge: "join", put: "add", make: "save", rotate: "turn", speed: "slow" };
/** What she says to a question, out of what stands on the page. */
export function toldOf({ tell, about = "" }, state) {
  const { names, made, making, kept, limit, long } = state, none = !names.length;
  if (tell === "original") return "No. Your own videos are only read, never changed. What I make is a new file.";
  if (tell === "help") return HELP[ABOUT[about] ?? about] ?? (none ? "Choose a video first. Then tell me what to do with it, like “cut the first 5 seconds” or “add music”." : made ? "Look at it, then say “save it”. Or change something and say “make it” again." : "Tell me what to change, like “cut the first 5 seconds”, “make it louder”, “add music” or “make it tall”. When it is right, say “make it”, then “save it”.");
  if (none) return "There is no video here yet. Choose one first.";
  if (tell === "order") return names.length === 1 ? `There is one clip, “${names[0]}”.` : `There are ${names.length} clips: ${names.map((name, i) => `${i + 1}. ${name}`).join(", ")}.`;
  if (tell === "done") return making ? `Not yet. ${Math.round(state.part * 100)}% is done. “Stop” ends it.` : made ? `Yes, it is done: ${moment(made.seconds)}, ${sizeWords(made.bytes)}.${kept ? "" : " Say “save it” to keep it."}` : "I haven't started. Say “make it”. I can't tell beforehand how long that takes, but the page then shows how far it is.";
  if (tell === "size") return made ? `The finished file is ${sizeWords(made.bytes)}.` : limit ? `It stays under ${limit} MB.` : "I know that when it is made. If it has to be small, say “make it under 20 MB”.";
  if (tell === "fits") return made ? made.bytes <= 20e6 ? `Yes. It is ${sizeWords(made.bytes)}, and most mail services take up to 20 MB. WhatsApp takes 16.` : `It is ${sizeWords(made.bytes)}. That is too much for most mail services. Say “make it under 20 MB”.` : limit && limit <= 20 ? `Yes, it stays under ${limit} MB.` : "Say “make it under 20 MB”, and it fits into an email.";
  if (tell === "where") return kept ? `It is saved as ${kept}, in the folder you chose.` : made ? "It is not saved yet. Say “save it”, and you choose the folder." : "There is no finished video yet. Say “make it”, then “save it”.";
  if (tell === "send" || tell === "tophone") { const way = tell === "tophone" ? "say “send files to my phone” and choose it there" : "attach it to your message yourself"; return kept ? `It is saved as ${kept}. Now ${way}.` : `${made ? "Say “save it” first" : "Say “make it”, then “save it”"}. After that, ${way}.`; }
  return "";
}
const ASKS = { head: "How much shall I take off the beginning? Say it like “5 seconds”.", tail: "How much shall I take off the end? Say it like “5 seconds”.", end: "From the beginning or from the end?" };

/** @param app {answerLocally, view, offered(), missing(), awake(view, chat, draft), urgent(text)} */
export function movieTalking({ answerLocally, view, offered, missing, awake, urgent }) {
  /** Her message -> what it left open: {ask, clip} and the wish it did. */
  const lately = new WeakMap(); let last = null;
  return {
    /** @returns {Promise<boolean>} whether it was about a video of the owner's */
    async hear(content, said, chat, options, draft) {
      if (!chat) return false; const before = chat.messages.at(-1), on = offered() && (view.isOpen || before?.source === "movie"), tell = (words, left = {}) => { answerLocally(chat, content, words, "movie", { ...options, silent: true }); last = chat.messages.at(-1); lately.set(last, left); return true; };
      // A few turns back is near enough for a sentence that names the clip or the video itself.
      const near = !on && offered() && view.count > 0 && /\b(?:clips?|videos?|footage)\b/i.test(content) && !/\b(?:an?|new|another|music|you ?tube) (?:\w+ )?video\b/i.test(content) && chat.messages.slice(-7).some(m => m.role === "assistant" && m.source === "movie");
      if ((on || near) && view.count) {
        const left = lately.get(before) ?? (view.isOpen && lately.get(last)) ?? {}, { asked, did, clip } = left;
        if (asked && /^(?:make|save)$/.test(asked.do) && movieYes(content)) { if (!await awake(view, chat, draft)) return true; return tell(view.said({ do: asked.do })); }
        const now = { asked, did, count: view.count, music: view.state.music, pieces: view.state.pieces }, got = movieReal(content, now) ?? movieReal(said, now) ?? (wish => wish && { wish })(movieNext(content) ?? movieNext(said));
        if (got && !urgent(content)) {
          if (!await awake(view, chat, draft)) return true; const state = view.state;
          if (got.say && !got.ask) return tell(got.say);
          if (got.ask) { const part = got.clip ?? clip, ask = got.ask; return tell(got.say ?? (ask.do === "long" ? `${state.names.length > 1 ? "This clip" : "It"} is ${moment(state.clip)} long. How long should it be?` : ask.do === "piece" ? `I can play ${list(state.pieces.map(p => p.name))}. Which one?` : ASKS[ask.do]), { asked: ask, ...(part !== undefined && { clip: part }) }); }
          if (got.tell === "stop") { if (state.making) { view.stop(); return tell("I'm stopping it."); } if (view.pause()) return tell("Stopped."); return state.made ? tell("It is done already, so there is nothing to stop.") : false; }
          if (got.tell === "pause") return view.pause() ? tell("Paused.") : false;
          if (got.tell === "play") { if (state.making) return tell(toldOf({ tell: "done" }, state)); if (state.made) { view.play(); return tell("Here it is."); } return tell(`You can watch it when it is made. ${view.said({ do: "make" })}`); }
          if (got.tell === "good") return state.making ? false : state.made ? state.kept ? tell("Good. It is saved.") : tell("Good. Shall I save it?", { asked: { do: "save" } }) : tell("Good. Shall I make the video now?", { asked: { do: "make" } });
          if (got.tell) return tell(toldOf(got, state));
          const wish = got.wish.clip === undefined && asked && clip !== undefined ? { ...got.wish, clip } : got.wish, words = view.said(wish);
          return tell(got.also ? `${words} ${got.also}` : words, { did: wish.do === "undo" ? null : wish });
        }
      }
      // The page waits for a video: what is asked now happens as soon as there is one.
      if (on && !view.count) {
        const got = movieReal(content) ?? movieReal(said); if (got?.say && !got.ask) return tell(got.say); if (got?.tell && !/^(?:stop|pause|good|help)$/.test(got.tell)) return tell(toldOf(got, { names: [] }));
        if (got?.wish && (AT_ONCE.has(got.wish.do) || got.wish.do === "cannot") && !urgent(content)) { if (!await awake(view, chat, draft)) return true; const { clip, ...next } = got.wish; return tell(view.said(next)); }
      }
      const wish = movieAlone(said, { pieces: view.count ? view.state.pieces : [] }) ?? movieAlone(content); if (!wish || urgent(content)) return false;
      // Without a word of its own it is the same as "trim my video".
      const held = wish.own && wish.next && offered() && view.count > 0, need = missing();
      if (held) { if (!await awake(view, chat, draft)) return true; return tell(view.said(wish.next), { did: wish.next }); }
      tell(wish.focus === "none" && offered() ? wish.say : wish.say && !need ? wish.say : movieAnswer(wish.focus === "none" ? { focus: "cannot" } : wish, need));
      if (offered() && !/^(?:cannot|none)$/.test(wish.focus)) view.open(wish); return true;
    },
  };
}
const list = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
