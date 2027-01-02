/**
 * GAMES-REAL-1: does what was said over a game: on the board of chess, in the
 * sudoku, the cards, the crossword, the word game and the jigsaw, on the wheel,
 * and with a coin or a die. The sentence is read in games-real.mjs. Read with
 * quick-answers.mjs, after the home screen.
 */
import { choices, randomBelow } from "./chance.mjs";
import { chessTalk } from "./chess-source.mjs";
import { boardSays } from "./games-chess.mjs";
import { closing, gameReal, luckNext, namesIn, plain } from "./games-real.mjs";
import { pressNext } from "./press-next.mjs";

const PAGES = ["chess", "sudoku", "solitaire", "crossword", "guess", "jigsaw"];
/** After an answer about something else, these are about that answer and not about the game behind it. */
const LOOSE = /^(?:(?:please |can you |now )?(?:again|another.*|one more.*|(?:the )?next.*|more|continue|go on|stop|pause|enough|done|later|undo.*|go back|back|save.*|check.*|help.*|print.*|restart|reset|start over|new one|close.*|quit|exit|skip.*|easier|harder|shorter|longer|simpler|(?:make it |something |much )?(?:easier|harder|shorter|longer|simpler|bigger|smaller)|(?:the )?(?:answers?|solution)|good|nice|great.*|i(?:'m| am) (?:done|finished|lost|stuck)|i don't (?:know|get it|understand)|(?:is|was) (?:it|this|that) .*|it(?:'s| is) .*|(?:do|put|delete|remove|erase|clear|take|turn|rotate|explain|keep|print|make|change|reset) (?:it|that|this|them)\b.*|show me|notes?|what(?:'s| is) (?:next|left|wrong)|how (?:am i|is it).*|why.*|[a-z]))$/;
const NO = /^(?:no|nope|nah|not now|no,? thanks?(?: you)?|never ?mind|maybe later|leave it|keep it)$/, YES = /^(?:(?:yes|yeah|yep|yup|sure|ok(?:ay)?|please|go ahead|do it|do that|let's (?:do it|go|try|play)|sounds good|why not|of course|open it|start)[, ]*(?:please|do|do it|do that|go ahead|open it|start|let's do it|sure|athena|a new one|new game)?)$/;
const LUCK = /Picked at random from|^(?:Heads|Tails)\b|^(?:You|I) rolled \d|^You: \d|^Team 1: |^In random order: /, LANDED = /^The wheel stopped at (.+)\.$/;

/** @param {object} app what the app lends: the pages, and how an answer is written down */
export function gamesTalking(app) {
  const { $, answerLocally, awake, views } = app, lately = new WeakMap(), names = new WeakMap(); let busy = false;
  const tell = (t, content, words, source, options, keep = null) => { answerLocally(t, content, words, source, options); if (keep) lately.set(t.messages.at(-1), keep); return true; };
  const open = () => PAGES.find(name => $(name).open) ?? "", lesson = t => t.messages.slice(-24).some(message => message.role === "user" && /\bchess\b/i.test(message.content)) ? "chess" : "";

  /** What the page shows now. A page that was never opened shows nothing. */
  function here(on, near, t, kept) {
    const out = { on, near, listed: !!kept.listed, lesson: lesson(t) };
    if (on === "chess") { const { game, mode } = views.chess.stands ?? {}; out.chess = { mode: mode ?? "game", over: !!game?.isGameOver() }; }
    if (on === "crossword") out.crossword = { own: views.crossword.kind === "own", busy: "busy" in $("crossword").dataset, forming: $("crossword").open && "forming" in $("crossword").dataset }; if (on === "guess") out.guess = { letters: views.guess.letters };
    if (on === "jigsaw") out.jigsaw = { choosing: $("jigsaw").dataset.choosing !== undefined }; return out;
  }

  /** @returns true when it was answered, a sentence for the readers after this one, or null; or a promise of one of them */
  function hear(content, said, t, options, draft) {
    const last = t.messages.at(-1), kept = lately.get(last) ?? {}, text = plain(said); if (busy) return null;
    if (kept.offer && NO.test(text)) { answerLocally(t, content, "All right.", "", options); return true; }
    if (kept.offer && YES.test(text)) { const wish = kept.offer.startsWith("keep score") ? null : gameReal(kept.offer, here(kept.on ?? "", true, t, {})); return wish ? does(wish, content, t, options, draft) : kept.offer; }
    const luck = LUCK.test(last?.content ?? "") && !PAGES.includes(last.source) || t.messages.length && /\b(?:pick|choose|decide|surprise)\b/.test(text) ? lucky(content, t, options) : null; if (luck) return luck;
    const spun = onWheel(text, content, t, options, last); if (spun) return spun;
    const near = PAGES.includes(last?.source) || !!kept.on, on = PAGES.includes(last?.source) ? last.source : kept.on ?? open(); if (!near && on && LOOSE.test(text.replace(/^(?:(?:yes|yeah|yep|ok|okay|and|so|no|oh|well|hey|athena)[, ]+)+/, ""))) return null;
    const now = here(on, near, t, kept), wish = gameReal(content, now) ?? (said !== content ? gameReal(said, now) : null); if (wish?.words) return wish.words; if (wish) return does(wish, content, t, options, draft);
    // One sentence in between was about something else. The older readers only know the last answer, so they are told which game it is.
    if (!on || last?.source === on) return null; if (on === "chess") { const { game, level } = views.chess.playing ?? {}, move = game && chessTalk(said, game, level); return move ? app.handleChess(move, content, t, options) : null; }
    return app.viewNext(content, t, options, draft, said, { source: on, content: "" });
  }

  // ---- a coin, a die, and names to pick from ----
  function lucky(content, t, options) {
    const last = t.messages.at(-1), held = names.get(t); let all = held?.at === t.messages.length - 2 ? held.all : null, left = all && held.left, drawn = LUCK.test(last.content);
    for (let at = t.messages.length - 1; !all && drawn && at > 0 && LUCK.test(t.messages[at].content); at -= 2) all = namesIn(t.messages[at - 1].content);
    // "Pizza, burgers, salad" a moment ago, and now "just pick one".
    if (!drawn) { if (!/^(?:(?:just |ok |okay |then |you |please )*(?:pick|choose|decide)(?: (?:one|for (?:me|us)|something))*|you (?:pick|choose|decide)|surprise me)$/.test(plain(content))) return null; all = t.messages.filter(message => message.role === "user").slice(-2).map(message => choices(message.content)).findLast(Boolean); if (!all) return null; names.set(t, { all, at: t.messages.length }); return `pick one: ${all.map(name => name === "you" ? "me" : name).join(", ")}`; }
    const picked = /^(.+?)\. Picked at random/.exec(last.content)?.[1].split(/, | and /) ?? [], next = luckNext(content, last.content, all, picked, left ?? all); if (!next) return null;
    // Somebody left out by name stays out. Somebody who was just picked is still one of the group.
    const among = next.left ? { all: next.gone ? all.filter(name => name !== next.gone) : all, left: next.left } : { all, left }; if (all) names.set(t, { ...among, at: t.messages.length }); if (next.ask) return next.ask; return tell(t, content, next.say(randomBelow), "", options);
  }

  // ---- the wheel ----
  function onWheel(text, content, t, options, last) {
    const near = last?.source === "wheel"; if (!near && !$("wheel").open) return null; const landed = t.messages.slice(-12).findLast(message => message.source === "wheel" && LANDED.test(message.content)), name = landed && LANDED.exec(landed.content)[1], say = words => tell(t, content, words, "wheel", options);
    if (/^(?:what|where|who) (?:did it (?:land on|stop|stop at|pick|choose)|was it|was that|won|is it|got picked|was picked|came up)(?: again)?$|^what(?:'s| is| was) the (?:result|winner)$/.test(text)) return say(name ? `It stopped at ${name}.` : "It hasn't stopped at anything yet. Say “spin”.");
    if (name && /^(?:(?:remove|delete|drop) (?:it|that|that one|him|her|them|the (?:winner|one that (?:won|came up|was picked)|last one))|take (?:it|that|that one|him|her|them|the (?:winner|one that (?:won|came up|was picked)|last one)) (?:out|off)|take (?:out|off) (?:it|that|that one|the winner|the one that won)|(?:spin )?without (?:it|that one|the winner|him|her))(?: (?:the wheel|of it))?$/.test(text)) return `remove ${name} from the wheel`;
    if (/^(?:is (?:it|this|the wheel) (?:really )?(?:fair|random|rigged|honest)|make it fair(?:er)?|(?:is|are) (?:the|all) (?:chances|odds|slices)(?: all)? (?:the same|equal|fair)|how (?:random|fair) is (?:it|this))$/.test(text)) return say("It is fair. Every slice has the same chance, and a real random number of this device picks it before the wheel turns.");
    if (/^(?:clear|empty)(?: (?:it|the wheel|everything|all of it))?$|^(?:take|remove) everything(?: off)?$|^(?:a )?new wheel$/.test(text) && views.wheelItems().length) { const was = [...views.wheelItems()]; views.wheel.set([]); say("The wheel is empty. Say what goes on it."); app.keepStep(t, () => { views.wheel.set(was); return "The wheel is as it was before."; }); return true; }
    return null;
  }

  // ---- the games with a page ----
  async function does(wish, content, t, options, draft) {
    const { on, offer, listed } = wish, keep = { ...(on && { on }), ...(offer && { offer }), ...(listed && { listed }) }, quiet = { ...options, silent: true }, say = (words, source = on, how = options, more = {}) => tell(t, content, words, source, how, { ...keep, ...more }), view = views[on];
    if (wish.say) return say(wish.say, wish.aside || wish.source === "" ? "" : on); if (busy) return null; busy = true;
    try {
      if (view && !await awake(view, t, draft)) return true;
      if (on === "chess") {
        const words = wish.ask ? boardSays(wish, { game: view.playing.game, you: "w", level: "easy", mode: "game", ...view.stands }) : wish.do === "resign" ? view.stands.game.isGameOver() ? boardSays({ ask: "over" }, view.stands) : view.stands.game.history().length ? "All right, this one is mine. Shall we play again?" : "We haven't begun yet. You can't lose what you haven't started."
          : wish.do === "thanks" ? view.stands.game.isGameOver() || !$("chess").open ? "Thank you, I enjoyed it. Shall we play again?" : "Thank you. It isn't over yet, though." : await view.does(wish);
        // While her own move comes, the page says it aloud.
        return words ? say(words, "chess", view.stands.thinking ? quiet : options, /again\?$/.test(words) ? { offer: "new game" } : {}) : null;
      }
      if (wish.do === "close") { $(on).close(); return say(closing(on), on); }
      if (wish.old) { return await app.viewNext(content, t, options, draft, wish.old, { source: on, content: "" }) || null; }
      if (wish.print) { if (app.phone) return say("Printing works on the PC."); view.open({ print: true }); return say("Here is the crossword for paper. The solution is on a page of its own."); }
      if (wish.kind) { view.open({ kind: wish.kind }); return say(on === "guess" ? `Here is a word of ${{ 4: "four", 5: "five", 6: "six" }[wish.kind]} letters.` : `Here is a ${wish.kind} crossword. If you get stuck, I can show you a letter or a word.`); }
      if (wish.press) { const press = pressNext(wish.press, on); if (!press) return null; await app.pressHere({ ...press, ...("off" in wish ? { want: false, say: "All the pieces again." } : /edges/.test(wish.press) && { want: true }) }, on, null, words => say(words)); return true; }
      const words = wish.asked ? view.asked({ do: wish.asked }) || "Here is a new one." : await view.does(wish), lost = /^Your game will be lost\./.test(words ?? ""); if (!words) return null;
      return say(lost ? "You have begun this one, and it will be lost. Shall I start a new one?" : `${wish.first ?? (wish.yes && /^(?:Put|Bring|Turn) /.test(words) ? "Yes. " : "")}${words}`, on, options, lost ? { offer: "another one" } : {});
    } finally { busy = false; }
  }
  return { hear };
}
