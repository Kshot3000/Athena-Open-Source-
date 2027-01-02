/**
 * LEARN-REAL-1: does what was said over the flash cards, in a lesson and in the
 * kids' corner. The cards are read in learn-cards.mjs, lessons in
 * learn-lessons.mjs, the kids' corner in learn-kids.mjs. Read with
 * quick-answers.mjs, after the home screen. In English.
 */
import { cardWord, held, plain, tried, wordy } from "./learn-cards.mjs";
import { aroundCards, aroundSets, quizOn } from "./learn-sets.mjs";
import { kidsReal } from "./learn-kids.mjs";
import { anythingToLearn, lessonReal } from "./learn-lessons.mjs";

const NO = /^(?:no|no,? thanks?(?: you)?|nope|nah|not (?:now|yet|today)|maybe later|never ?mind|leave it)$/, YES = /^(?:(?:yes|yeah|yep|yup|sure|ok(?:ay)?|please|go ahead|do it|sounds good|why not|of course|let's (?:do it|go|start|try)|start|i'm ready|ready)[, ]*(?:please|do|do it|go ahead|let's go|let's do it|sure|athena)?)$/;
const many = (count, one) => `${count} ${one}${count === 1 ? "" : "s"}`, first = text => String(text).split("\n")[0].trim(), dot = text => /[.?!]$/.test(text) ? text : `${text}.`;

/** @param {object} app what the app lends: the pages, the sets of cards, and how an answer is written down */
export function learnTalking(app) {
  const { $, answerLocally, awake, views } = app, lately = new WeakMap(), misses = new Map(); let busy = false;
  const tell = (t, content, words, source, options, keep = null) => { answerLocally(t, content, words, source, options); if (keep) lately.set(t.messages.at(-1), keep); return true; };

  /** "Go back" in a lesson is one step back, and "play a game" in the kids' corner is the game there; elsewhere both leave the page. */
  const holds = said => { const text = plain(said), back = /^(?:go |take me )?back$/.test(text); return back ? $("lessons").open && /^(?:step|done|course|subject)$/.test(views.lessons.stands?.page ?? "") || $("kids").open && views.kids.stands?.part === "lesson" : $("kids").open && /^(?:let's |lets )?play(?: (?:a|the) game)?$/.test(text); };

  /** @returns true when it was answered, a sentence for the readers after this one, or null; or a promise of one of them */
  function hear(content, said, t, options, draft) {
    if (busy) return null; const last = t.messages.at(-1), kept = lately.get(last) ?? {}, text = plain(content), raw = content.trim();
    if (kept.offer && NO.test(text)) return tell(t, content, "All right.", "", options);
    if (kept.offer && YES.test(text)) return kept.offer.do ? does(kept.offer, content, t, options, draft) : kept.offer;
    if (kept.topic && text.split(" ").length < 6 && !/^(?:what|why|how|who|when|where|is|are|can|do|does)\b/.test(text)) return quizOn(text.replace(/^(?:on|about|with|my) /, ""));
    if (kept.side && !/[?]$/.test(raw) && raw.split(" ").length < 25 && !/^(?:no|nothing|never ?mind|cancel|what|who|how|quiz|show|stop|next)\b/.test(text)) return `add a card: ${kept.side} = ${raw.replace(/^(?:it(?:'s| is)|that(?:'s| is)|(?:it )?says) /i, "")}`;
    const near = kept.on ?? ({ flash: "flash", lesson: "lessons", kids: "kids" })[last?.source] ?? "", on = ["flash", "kids", "lessons"].find(name => $(name).open) ?? "";
    if (on === "flash" && views.flash.stands?.card) { const wish = overCard(raw, text, near === "flash"); if (wish) return wish.words ?? run(wish, content, t, options, draft); }
    const wish = aroundCards(raw, text, { near: near === "flash", on: on === "flash", pairs: !!kept.pairs, added: /^(?:The new cards?|\d+ new cards) /.test(last?.content ?? ""), stands: views.flash.stands ?? {}, sets: app.flash.sets, now: new Date() })
      ?? (near === "lessons" || on === "lessons" ? lessonReal(raw, text, { near: near === "lessons", on: on === "lessons", stands: views.lessons.stands ?? {} }) : null) ?? kidsReal(raw, text, { near: near === "kids", on: on === "kids", stands: views.kids.stands ?? {} })
      ?? aroundSets(raw, text, { sets: app.flash.sets }) ?? anythingToLearn(text);
    if (!wish) return null; return wish.words ?? run(wish, content, t, options, draft);
  }
  async function run(wish, content, t, options, draft) { busy = true; try { return await does(wish, content, t, options, draft); } finally { busy = false; } }

  // ---- a card that asks ----
  /** What was said to the card, as a wish; null when it was about something else. */
  function overCard(raw, text, near) {
    const { card, before, left, knew, hard, again, missed, hears, waiting } = views.flash.stands, name = cardWord(text), fits = held(raw, card), back = first(card.back);
    // A word on the card itself goes first: "Hard" can be an answer.
    if (fits && !(name && !card.turned && fits === "near") && !(card.turned && name)) return { on: "flash", answer: fits };
    if (name === "slow") return { say: "There is no hurry. The card stays until you answer.", on: "flash" };
    if (name === "sure") return before && !misses.has(card.key) ? { say: before.name === "again" ? `No, ${first(before.front)} is ${dot(first(before.back))}` : `Yes, ${dot(first(before.back))}`, on: "flash" } : { say: card.turned ? dot(back) : "Say your answer, and I tell you.", on: "flash" };
    if (name === "show" && !card.turned && before && /\bwas\b|\bdid\b/.test(text) && !misses.has(card.key)) return { say: `It was ${dot(first(before.back))}`, on: "flash" };
    if (name === "score") return { say: knew + hard + again ? `So far you knew ${knew}${again || hard ? `, and ${again + hard} come${again + hard === 1 ? "s" : ""} back for another try` : ""}. ${many(left, "card")} ${left === 1 ? "is" : "are"} left.` : `You have just begun. ${many(left, "card")} ${left === 1 ? "is" : "are"} left.`, on: "flash" };
    if (name === "left") return { say: left === 1 ? "This is the last one." : `${many(left, "card")} are left.`, on: "flash" };
    if (name === "missed") return { say: missed.length ? `So far: ${missed.slice(0, 12).map(one => `${first(one.front)}, ${first(one.back)}`).join("; ")}.` : "You have missed none so far.", on: "flash" };
    if (name === "deal") return missed.length ? { do: "deal", on: "flash" } : { say: "You have missed none so far.", on: "flash" };
    if (name === "more") return waiting ? { do: "more", on: "flash" } : { say: "There are no more new ones in this set.", on: "flash" };
    if (name === "hear") return hears ? { do: "hear", say: "Listen.", on: "flash", quiet: true } : { do: "say", on: "flash" };
    if (!card.turned && /^(?:no|nope|nah)$/.test(text)) return { do: "show", on: "flash" };
    if (!card.turned && /^(?:yes|yep|yeah|yup)$/.test(text)) return { do: "say", on: "flash" };
    if (name) return { do: name, on: "flash" };
    // "Just 5 questions" is how long they want to go on, and no answer to the card.
    const few = /^(?:only|just|let's do|do|give me|make it)(?: only| just)? (?:the first )?(\d{1,3}|five|ten|twenty|a few|a couple)(?: (?:questions|cards|of them|more|today|for now))+$/.exec(text)?.[1]; if (few) return { say: `All right, ${few}. Say “how many did I get right” when you have had enough; the rest waits for you.${card.turned ? "" : ` Here it is: ${dot(first(card.front))}`}`, on: "flash" };
    const other = /^(?:(?:switch|change|go|move)(?: over)? to|let me do|do|try) (?:the |my )?(.{3,40}?)(?: (?:cards|set|deck|ones))?(?: instead)?$/.exec(text)?.[1]; if (other && (/^(?:switch|change|go|move)|instead$/.test(text)) && !/\b(?:next|last|first|sleep|bed)\b/.test(other)) return { words: quizOn(other) };
    // Another card's question: "what's the capital of Texas" is answered from the set.
    const asked = /^what(?:'s| is| was) (?:the )?(?:.{2,24} (?:of|for|in) )?(.+)$/.exec(text)?.[1], same = asked && card.fronts.find(one => first(one.front).toLowerCase() === asked); if (same) return first(same.front) === first(card.front) ? { do: "show", on: "flash" } : { say: `${first(same.front)}: ${dot(first(same.back))}`, on: "flash" };
    const word = tried(raw, { near, backs: card.backs, phrases: !!card.lang }); if (!word || word === first(card.front).toLowerCase()) return word ? { say: "That is the question. What is the answer?", on: "flash" } : null; return card.turned ? null : { on: "flash", answer: "", word };
  }
  /** The next question, in words, or how it went when that was the last. */
  function onward() {
    const { card, knew, hard, again, left } = views.flash.stands; misses.clear(); if (card) return card.lang ? "Here is the next one." : `${left === 1 ? "The last one" : "Next"}: ${dot(first(card.front))}`;
    const all = knew + hard + again; return all ? `That was the last one. ${knew === all ? all === 1 ? "You knew it." : `You knew all ${all}.` : `You knew ${knew} of ${all}.`}` : "That was the last one.";
  }
  async function overCards(wish, say) {
    const view = views.flash, { card, before } = view.stands, back = card && first(card.back), key = card?.key, step = async (name, words) => { await view.does({ do: "grade", name }); return say(`${words} ${onward()}`, name === "again" ? "error" : ""); };
    if (wish.answer) {
      if (card.turned) return step("hard", "Yes."); const slow = misses.has(key), near = wish.answer === "near" ? `Right. It is written ${dot(back)}` : wish.answer === "most" ? `Yes, that is most of it: ${dot(back)}` : `Right, ${dot(back)}`; return step(slow ? "hard" : "knew", near);
    }
    if (wish.answer === "") {
      const count = (misses.get(key) ?? 0) + 1; misses.set(key, count); if (wordy(card)) { await view.does({ do: "turn" }); return say(`The card says: ${dot(back)} Did you have it?`); }
      return count < 2 ? say(`No, not ${wish.word.slice(0, 40)}. Try once more, or say “show me”.`, "error") : step("again", `Not that either. It is ${dot(back)} It comes back in a little while.`);
    }
    switch (wish.do) {
      case "pass": return step("again", `It is ${dot(back)} It comes back in a little while.`);
      case "show": if (card.turned) return say(dot(back)); await view.does({ do: "turn" }); return say(`${dot(back)} Did you know it?`);
      case "knew": case "easy": if (!card.turned && before && wish.do === "easy") return say(`Good. ${card.lang ? "This one is up now." : `Now: ${dot(first(card.front))}`}`); if (!card.turned && before?.name === "again" && await view.does({ do: "mend", name: "knew" })) return say(`All right, I count ${first(before.front)} as known. ${card.lang ? "" : `Now: ${dot(first(card.front))}`}`.trim()); return step("knew", card.turned ? "Good." : `Good. It is ${dot(back)}`);
      case "hard": if (!card.turned && before && await view.does({ do: "mend", name: "hard" })) return say(`Then ${first(before.front)} comes back sooner.`); return step("hard", card.turned ? "All right, it comes back sooner." : `It is ${dot(back)} It comes back sooner.`);
      case "again": if (!card.turned && before && await view.does({ do: "mend", name: "again" })) return say(`All right, ${first(before.front)} comes back in a little while.`); return step("again", card.turned ? "It comes back in a little while." : `It is ${dot(back)} It comes back in a little while.`);
      case "skip": if (card.turned) return step("again", "I bring that one back in a little while."); await view.does({ do: "skip" }); return say(`I put it at the end. ${onward()}`.replace("The last one", "It is the only one left"));
      case "hint": { const words = back.split(" ").length, signs = back.replace(/[^\p{L}\p{N}]/gu, ""); return say(/^\d+$/.test(signs) ? `It has ${many(signs.length, "digit")} and begins with ${signs[0]}.` : signs.length < 3 ? `It has ${many(signs.length, "letter")}.` : `It begins with ${signs[0].toUpperCase()} and has ${words > 1 ? `${words} words` : `${signs.length} letters`}.`); }
      case "say": return say(card.turned ? `${first(card.front)}: ${dot(back)}` : dot(first(card.front)));
      case "deal": case "more": case "resume": case "over": case "shuffle": { if (!await view.does({ do: wish.do })) return wish.do === "resume" || wish.do === "more" ? say("There are no more new ones in this set. Say “do them again” to go over them once more.") : null; const now = view.stands.card; return say(`${{ resume: "On we go.", deal: "Only the ones you missed.", more: "Ten more.", over: "From the top.", shuffle: "I mixed them." }[wish.do]} ${now && !now.lang ? dot(first(now.front)) : ""}`.trim()); }
      case "end": { const { knew, hard, again, left } = view.stands, all = knew + hard + again; await view.does({ do: "end" }); return say(all ? `All right. You went over ${many(all, "card")}${knew ? ` and knew ${knew === all ? all === 1 ? "it" : "them all" : knew}` : ""}.${left ? ` The other ${left === 1 ? "one waits" : `${left} wait`} for you.` : ""}` : "All right. The cards wait for you."); }
      default: return null;
    }
  }

  async function does(wish, content, t, options, draft) {
    const { on } = wish, view = views[on], keep = { ...(on && { on }), ...(wish.offer && { offer: wish.offer }), ...(wish.topic && { topic: wish.topic }), ...(wish.pairs && { pairs: true }), ...(wish.side && { side: wish.side }) }, source = { flash: "flash", lessons: "lesson", kids: "kids" }[on] ?? "", how = wish.quiet ? { ...options, silent: true } : options;
    if (view && !await awake(view, t, draft)) return true;
    if (on === "flash") {
      const say = (words, tone = "") => { if (view.isOpen) void view.does({ said: words, tone }); return tell(t, content, words, "flash", how, keep); };
      if (wish.do === "hear") void view.does({ do: "hear" }); if (wish.open && !view.isOpen) view.open(); if (wish.say) return say(wish.say);
      if (wish.do === "study") { await view.does({ do: "study", ids: wish.ids }); const { card, left } = view.stands; return say(card ? `${many(left, "card")} for now. ${card.lang ? "The first one is up." : `The first one: ${dot(first(card.front))}`}` : "Nothing is due today. Say “do them again” to go over them anyway."); }
      return overCards(wish, say);
    }
    if (wish.say && !wish.do) return tell(t, content, wish.say, source, how, keep);
    const words = await view.does(wish); return words ? tell(t, content, typeof words === "string" ? words : words.say, source, words.quiet ? { ...options, silent: true } : how, { ...keep, ...(words.offer && { offer: words.offer }) }) : null;
  }
  return { hear, holds };
}
