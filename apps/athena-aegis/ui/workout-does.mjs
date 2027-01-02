/**
 * WORKOUT-TALK-1: does what was said about a workout, and answers from the plan
 * on the page itself. The sentence is read in workout-real.mjs, the page is
 * workout-view.mjs. English only, like its reader. Read with quick-answers.mjs.
 */
import { MOVES, kindById, movesFor } from "./workout-moves.mjs";
import { LONGEST, MINUTES, homeOf, minutesFor, movesIn, movesLeft, planFor, usualMinutes } from "./workout-plan.mjs";
import { FLOOR, KNEEL, callOf, listed, outWords, usesOf, workoutReal } from "./workout-real.mjs";
import { CARE, hearWorkout, workoutAnswer } from "./workout-source.mjs";

/* asked in English only */
/** MOMENT-TALK-1: what she writes when a word said to the page is typed. */
const DONE = Object.freeze({ pause: "Paused. Say “go on” when you are ready.", go: "On we go.", on: "On we go.", next: "Skipped. Here is the next one.", back: "The one before, once more.", stop: "That's it for today. Well done." });
/** What is easier on the same muscles. */
const EASIER = Object.freeze({ pushup: "kneepush", jacks: "steps", squat: "situp", knees: "march", crunches: "crunch" });
/** What comes when she is to pick: never the same twice, and nothing with jumps for somebody in a chair. */
const PICKS = Object.freeze([["strong"], ["strong", "legs"], ["gentle"], ["strong", "core"], ["stretch"], ["strong", "arms"], ["gentle", "back"], ["strong", "cardio"]]), CALM = Object.freeze([["gentle"], ["gentle", "legs"], ["stretch"], ["gentle", "core"], ["gentle", "arms"], ["gentle", "back"], ["stretch", "legs"]]), SEATED = Object.freeze([["chair"], ["chair", "legs"], ["chair", "arms"], ["chair", "core"], ["chair", "back"]]);
/** Times the energy of sitting still, lowest and highest, from the 2024 Compendium of Physical Activities (pacompendium.com):
 *  calisthenics moderate 3.8 and vigorous 7.5, light 2.8, seated workouts 2.5, sit to stand 2.8, stretching 2.3. */
const METS = Object.freeze({ strong: [3.8, 7.5], gentle: [2.8, 3.8], chair: [2.5, 2.8], stretch: [2.3, 2.3] }), FRESH = 6 * 3_600_000, PART = { legs: "legs", core: "abs", arms: "arms, chest and shoulders", back: "back", cardio: "heart" };
const big = text => text.charAt(0).toUpperCase() + text.slice(1), many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`, five = n => Math.max(5, Math.round(n / 5) * 5);
/** The calories of some minutes, as a range. @param {{ kind: string, minutes: number }} done  @param {{ value: number, unit: string } | null} weight */
export function caloriesOf({ kind, minutes }, weight) {
  const kilos = weight ? weight.unit === "kg" ? weight.value : weight.value * .4536 : 70.3, [low, high] = METS[kind].map(met => five(met * kilos * minutes / 60)), who = weight ? `going by the ${weight.value} ${weight.unit === "kg" ? "kilograms" : "pounds"} in Keep track` : "for somebody of 155 pounds";
  return `Roughly ${low === high ? low : `${low} to ${high}`} calories in ${many(minutes, "minute")}, ${who}. I can't measure it: it comes from a table of usual figures, and depends on how hard you go.`;
}
const KINDS_TOLD = "Four kinds: energetic, with jumps, squats and push-ups; gentle, with no jumping; in a chair; and slow stretches. They are for the whole body or for one part, such as your legs, arms or back, and take 3 to 30 minutes. Say “leg workout”, “stretch with me” or “pick a workout for me”.";

/** @param {{ view: any, track: any, child: boolean, awake: Function, answerLocally: Function, spoken: () => boolean }} app */
export function workoutTalking(app) {
  const { view, answerLocally } = app, lately = new WeakMap();
  /** @returns true when it was answered, a sentence for the readers after this one, or null */
  function hear(content, said, t, options) {
    const last = t.messages.at(-1), kept = lately.get(last) ?? {}, near = last?.source === "workout", done = view.done && Date.now() - view.done.at < FRESH ? view.done : null, table = Number(/^(\d{1,2}) minutes, no equipment\./.exec(last?.role === "assistant" ? last.content : "")?.[1] ?? 0);
    // "Skip this one" and "how much time is left", typed while it runs: the page knows them, as it does when they are said aloud.
    const order = near && view.running ? hearWorkout(content) ?? hearWorkout(content.replace(/ (?:it|that)(?=\W*$)/i, "")) : null; if (order === "left" || DONE[order]) { const left = Math.round(view.left / 60), words = order !== "left" ? DONE[order] : left < 1 ? "Less than a minute is left." : left === 1 ? "About one minute is left." : `About ${left} minutes are left.`; if (order === "left" || view.hear(content) || view.hear(content.replace(/ (?:it|that)(?=\W*$)/i, ""))) { answerLocally(t, content, words, "workout", { ...options, silent: true }); return true; } }
    if (near && /^\W*(?:(?:i have|i've got|with|and|but|there's) )*(?:no|without(?: any)?|don't have(?: any)?|i don't have(?: any)?|do i need(?: any)?) (?:equipment|weights|gear|dumbbells|mat|tools)\W*$/i.test(content)) { answerLocally(t, content, "You need nothing for these but the floor and a little room. Only the seated ones want a chair that stands firm.", "workout", options); return true; }
    const at = { near, last: near ? view.chosen : null, about: kept.about ?? "", offer: kept.offer ?? "", done, tracked: !!app.track.last("exercise"), table }, wish = workoutReal(content, at) ?? (said !== content ? workoutReal(said, at) : null);
    return wish ? does(wish, content, t, options, { near, kept, done }) : null;
  }
  function does(wish, content, t, options, { near, kept, done }) {
    if (typeof wish === "string") return wish;
    const now = view.chosen, tell = (words, keep = null, how = options) => { answerLocally(t, content, words, "workout", how); if (keep) lately.set(t.messages.at(-1), keep); return true; };
    /** Leads it at once. `first`: what is said before the usual words. */
    function lead(next, first = [], care = "") {
      const kind = kindById(next.kind), ready = { ...next, minutes: minutesFor(next.minutes, kind.id), parts: (next.parts ?? []).filter(part => kind.parts[part]), without: next.without ?? [] }, left = movesLeft(kind, ready.parts, ready.without);
      if (left.some(move => ready.without.includes(move))) return tell(`Then nothing is left in this kind. Say “${kind.id === "chair" ? "stretch with me" : "in a chair"}” for another.`, { about: kept.about });
      const few = ready.parts.length && movesFor(kind, ready.parts).filter(move => !ready.without.includes(move)).length < 3;
      tell([...first, few ? "Few moves for that are left, so others are among them." : "", workoutAnswer(ready), care].filter(Boolean).join(" "), null, { ...options, silent: true }); view.open(ready, { spoken: app.spoken() }); return true;
    }
    const without = names => names?.length ? `I left out ${outWords(names)}.` : "", sore = wish.sore ? "Leave out whatever else hurts, and let a doctor look at it if it does not get better." : "";
    /** The move on the page, in the workout it belongs to. */
    const show = (id, words) => { tell(words, { about: id }); view.open({ ...homeOf(id, near ? now : {}), move: id, look: true }); return true; };
    const move = MOVES[wish.id], close = wish.like ? `I have no whole ${wish.like}. This comes close: ` : "";
    switch (wish.do) {
      case "start": {
        const base = wish.again ? { kind: wish.jump && now.kind === "strong" ? "gentle" : now.kind, minutes: wish.minutes ?? now.minutes, parts: now.parts, without: [...new Set([...now.without ?? [], ...wish.without ?? []])].filter(id => !wish.back?.includes(id)) } : wish.wish;
        // Something hurts: no jumps then, and with sore knees nothing that stands on them either.
        if (wish.sore && base.kind === "strong") base.kind = "gentle"; const names = [...wish.names ?? []]; if (wish.sore === "knee") { base.without = [...new Set([...base.without ?? [], "squat", "lunge", ...KNEEL])]; names.push("squat", "lunge", "kneel"); }
        const back = wish.back ? wish.names.length ? `${big(outWords(wish.names))} ${/s$/.test(MOVES[wish.names[0]]?.name ?? "") || wish.names.length > 1 ? "are" : "is"} back.` : "All the moves are back." : "";
        return lead(base, [wish.long ? `${LONGEST} minutes is the longest I lead. For more, say “again” afterwards.` : wish.short ? `${MINUTES[0]} minutes is the shortest I lead.` : "", { warm: "Before you begin, something light.", cool: "To cool down." }[wish.as] ?? "", wish.own ? "This is one of my own, with much the same moves." : "", back || without(names), wish.swap ? "I choose what takes the place." : ""], sore);
      }
      case "show": return show(wish.id, `${close}${move.name}: ${move.how} ${big(`for ${usesOf(move.uses)}`)}.${close || near ? "" : ` ${CARE}`}`);
      case "what": return tell(`${close}${move.name}: ${move.how} ${big(`for ${usesOf(move.uses)}`)}. Say “show me”, and you see it done.`, { about: wish.id });
      case "works": return tell(`${big(callOf(wish.id))}: for ${usesOf(move.uses)}. Say “show me” to see it done.`, { about: wish.id });
      case "easier": { const own = EASIER[wish.id], easy = own && MOVES[own], out = `say “no ${move.name.toLowerCase()}”, and I lead a workout without`; return tell(easy ? `Easier: ${easy.name.toLowerCase()}. ${easy.how} Say “show me” to see it. Or ${out}.` : `I have no easier kind of it. Make it smaller and slower, or ${out}.`, { about: own ?? wish.id }); }
      case "dislike": return tell(`Shall I lead one without ${callOf(wish.id)}?`, { offer: "without", ids: wish.all, names: [wish.id] });
      case "only": return tell(`I always mix several moves. Say “show me ${callOf(wish.id)}” to see it, or “30 second ${move.name.toLowerCase().replace(/s$/, "")}”, and I time it.`, { about: wish.id });
      case "hold": return `set a ${move.name.toLowerCase()} timer for ${wish.seconds % 60 ? many(wish.seconds, "second") : many(wish.seconds / 60, "minute")}`;
      case "pick": {
        const pool = !near ? PICKS : now.kind === "chair" ? SEATED : now.kind === "gentle" ? CALM : PICKS, at = pool.findIndex(([kind, part]) => kind === now.kind && (part ?? "") === (now.parts[0] ?? "")), [kind, part] = near || view.done ? pool[(at + 1) % pool.length] : pool[0];
        return lead({ kind, minutes: near ? now.minutes : usualMinutes(kind), parts: part ? [part] : [], without: near ? now.without : [] }, ["I picked one."]);
      }
      case "look": tell("Here are the moves. Press Start when you are ready."); view.open({ ...now, look: true }); return true;
      case "kinds": return tell(KINDS_TOLD);
      case "class": return tell(wish.what === "yoga" ? "I know no whole yoga class, only slow stretches, some of them from yoga. Say “do some yoga with me”." : `I don't know ${wish.what}. I lead energetic and gentle workouts, some in a chair, and stretches. Say “pick a workout for me”.`);
      case "moves": { const plan = planFor(now.kind, now.minutes, now.parts, now.without), all = movesIn(plan); return tell(`${many(all.length, "move")} in ${many(now.minutes, "minute")}: ${listed(all.map(each => each.name.toLowerCase()))}. Say “no ${all[1].name.toLowerCase()}” to leave something out.`); }
      case "long": { const plan = planFor(now.kind, now.minutes, now.parts, now.without); return tell(`${many(now.minutes, "minute")}, pauses and all: ${plan.count} times ${plan.kind.work} seconds of work. Say “longer”, “shorter” or the minutes you have.`); }
      case "did": return tell(done ? `You moved for ${many(done.minutes, "minute")}.` : "No workout has run here long enough to count.");
      case "gear": { const floor = movesIn(planFor(now.kind, now.minutes, now.parts, now.without)).some(each => FLOOR.includes(each.id)); return tell(now.kind === "chair" ? "Only a chair that stands firm, with no wheels." : `No, nothing but some room.${floor ? " For the moves on the floor a mat or a rug is softer." : ""}`); }
      case "trains": return tell(now.parts.length ? `It is for your ${listed(now.parts.map(part => PART[part]))}.` : `The whole body: ${listed([...new Set(movesIn(planFor(now.kind, now.minutes, [], now.without)).flatMap(each => each.uses))].map(use => usesOf([use]).replace(/^your /, "")))}.`);
      case "level": return tell({ strong: "It is the hardest of my four kinds, with jumps and push-ups. Say “make it easier” for one with no jumping.", gentle: "It is an easy one, with no jumping. Go as slowly as you like. Easier still is “in a chair”.", chair: "It is the easiest kind, all of it in a chair.", stretch: "It is slow and calm. Go only as far as it feels good." }[now.kind]);
      case "rate": return tell(wish.how === "easy" ? "Then say “harder” for the next one." : `${done ? `But you did ${many(done.minutes, "minute")}. Well done. ` : ""}Next time say “make it easier” or “shorter”.${now.kind === "stretch" ? "" : " To cool down now, say “stretch with me”."}`);
      case "next": return tell(now.kind === "stretch" ? "Say “again”, or “work out with me” for something livelier." : `Cool down a little: say “stretch with me”. Or say “again” or “something else”.${done && !done.logged && !app.child ? " “Write it down” puts it into Keep track." : ""}`);
      case "calories": return tell(caloriesOf({ kind: now.kind, minutes: done?.minutes ?? now.minutes }, app.child ? null : app.track.last("weight") ?? null));
      case "done": return tell(!done ? "Good. Say “again” for one more, or “something else”." : app.child ? `Well done. You moved for ${many(done.minutes, "minute")}.` : done.logged ? `Well done. Your ${many(done.minutes, "minute")} are in Keep track already.` : `Well done. Shall I write the ${many(done.minutes, "minute")} into Keep track?`, done && !done.logged && !app.child ? { offer: "log" } : null);
      case "log": return log();
      case "yes": return kept.offer === "log" ? log() : lead({ ...now, without: [...new Set([...now.without ?? [], ...kept.ids])] }, [without(kept.names)]);
      case "no": return tell("All right.");
      default: return null;
    }
    function log() {
      if (app.child) return tell("In a child's profile nothing is written down.");
      if (!done) return tell("No workout has run here long enough to count. Say how long you moved, such as “log 10 minutes of exercise”, and I write it down.");
      if (done.logged) return tell(`Your ${many(done.minutes, "minute")} are in Keep track already.`);
      return tell(view.log() ? `Written down in Keep track: ${many(done.minutes, "minute")} of exercise.` : "That could not be written down.");
    }
  }
  return Object.freeze({ hear });
}
/* for every language */
