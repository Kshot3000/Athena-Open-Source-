/**
 * GRAPH-TALK-1, BREATHE-TALK-1, BOARD-TALK-1: does what was said about the graph
 * on its page, the breathing that runs, and the whiteboard. The sentences are
 * read in graph-talk.mjs, water-talk.mjs and draw-talk.mjs, without a model.
 * Read with quick-answers.mjs, after the home screen; what belongs to the
 * whiteboard comes only when somebody draws.
 */
import { graphAnswered, graphStart, graphTalk, numbersTalk, plain } from "./graph-talk.mjs";
import { minutesSaid, paced, patternOf, waterStart, waterTalk } from "./water-talk.mjs";
import { nearTo } from "./near-talk.mjs";
import { patternById } from "./water-source.mjs";

/** Pages where "draw" means something of their own. */
const OWN_DRAW = new Set(["graph", "studio", "solitaire", "sheet", "physics", "wallcal", "collage", "kids", "roomplan", "movie"]);
/** Last 30 days and the scanner: work-does.mjs. */
const WORK = new Set(["last30", "scan"]);
/** Molecules, physics, real places and coding blocks: lab-does.mjs. */
const LAB = ["molecule", "physics", "places", "coding"];
/** The Workshop and website tasks, and orders that need a website: shop-does.mjs. */
const MAKE = ["workshop", "site"], ORDERS = /^\W*(?:(?:hey|ok|okay|athena|please|can|could|would|will|you|i|we|want|need|to|us|let's|help|me)\W+)*(?:order|buy|get|book|reserve|make (?:me |us )?(?:an? )?(?:\w+ )?reservation|find|look for|search for|fill)\b/i;
/** Lights, heating and doors, once a home is linked: home-does.mjs. */
const HOME_FIRST = /\b(?:lights?|lamps?|lock(?:ed)?|unlocked|doors?|windows?|garage|gate|blinds|heat(?:ing)?|thermostat|temperature|cold|chilly|freezing|warm(?:er)?|hot(?:ter)?|cool(?:er)?|colder|dark|bright|everything|home|house|devices|fans?|plugs?|control|inside|in here)\b/i;
/** Talked about the sky, the planets, the body or the law: far-does.mjs is read when one of them comes up. */
const FAR = new Set(["sky", "solar", "body", "law"]), FAR_FIRST = /\b(?:sky|up there|day ?light|sun ?light|constellation|(?:star )?sign|food go(?:es)?|to (?:my |the )?food|appendix|gall ?bladder|bladder|windpipe|trachea|thyroid|legal|illegal|allowed|my rights|(?:do|does|doing) (?:that|this)|rights|unemployment|a will|court|days? (?:is|are|get|getting)|light (?:out|until|is)|is it light|hours of|(?:can|could|will) (?:i|we) see tonight|(?:capricorn|aquarius|pisces|aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius)|collectors?|landlord|evict\w*|fired|laid off)\b/i;
/** Linking the email, the calendar, the home, devices and programs, and add-ons: link-does.mjs. */
const LINK_TOOLS = ["mail", "calendar", "home", "connection", "addon", "privacy", "access"], LINKS = /\b(?:connect\w*|link\w*|hook\w*|pair(?:ed)?|sync\w*|add[- ]?ons?|extensions|plug-?ins|mcp|sign in|log ?in(?:to)?|access|set up|works? with|compatible|g-?mail|hotmail|outlook|(?:google |one ?)drive|dropbox|notion|slack|trello|alexa|fitbit|whats ?app)\b/i;
const start = text => text[0].toUpperCase() + text.slice(1);

/** @param {object} app what the app lends: the pages, and how an answer is written down */
export function viewsTalking(app) {
  const { answerLocally, awake, graphs, water, whiteboard, viewLately, graphAsked, keepStep } = app, asking = new WeakSet(); let board = null, draws = null, far = null, work = null, smart = null, lab = null, makes = null, joins = null;
  const farther = async () => far ??= (await import("./far-does.mjs")).farTalking(app);
  const working = async () => work ??= (await import("./work-does.mjs")).workTalking(app.work);
  const drawing = async () => { [draws, board] = await Promise.all([import("./draw-talk.mjs"), import("./draw-does.mjs").then(({ boardDoes }) => board ?? boardDoes(whiteboard.hands))]); return draws; };

  function graphed(t, content, request, say, options, was = null) {
    const keep = (m, r) => { viewLately.set(m, { formula: r.numbers ? undefined : r.formula, numbers: !!r.numbers }); graphAsked.set(m, r); }, words = graphs.open(request); answerLocally(t, content, say || words, "graph", options); keep(t.messages.at(-1), request);
    if (was) keepStep(t, () => graphs.open(was), m => keep(m, was)); return true;
  }
  async function graph(content, said, t, last, options, draft) {
    if (asking.has(last)) { const given = graphAnswered(content) ?? graphAnswered(said); if (given && !given.say) { if (!await awake(graphs, t, draft)) return true; return graphed(t, content, given, "", options); } return null; }
    const held = viewLately.get(last), was = graphAsked.get(last); if (!held) return null; if (!await awake(graphs, t, draft)) return true;
    const tell = words => { answerLocally(t, content, words, "graph", options); viewLately.set(t.messages.at(-1), held); graphAsked.set(t.messages.at(-1), was); return true; };
    const afresh = () => { graphs.close(); answerLocally(t, content, "Okay. What shall I draw next? Tell me a formula, such as “y = 2x + 1”, or numbers, such as “rent 1200, food 500, gas 150”.", "graph", options); asking.add(t.messages.at(-1)); return true; };
    if (held.numbers) { const typed = graphs.typed || was?.numbers || "", now = typed ? numbersTalk(content, { typed }) ?? numbersTalk(said, { typed }) : null; if (!now) return null; if (now.clear) return afresh(); if (now.typed) graphs.retype(now.typed); return tell(now.say); }
    const now = graphTalk(content, held) ?? graphTalk(said, held); if (!now) return null; if (now.clear) return afresh(); if (now.answer) return tell(now.answer); if (now.open) return graphed(t, content, now.open, now.say, options, was);
    if (!graphs.isOpen) graphs.open(was ?? { formula: held.formula }); if (now.window) graphs.window(...now.window); if (now.letter) graphs.set(now.letter, now.value); return tell(now.say);
  }

  async function breathe(content, said, t, options, draft) {
    const now = waterTalk(content) ?? waterTalk(said); if (!now) return null; if (!await awake(water, t, draft)) return true; const tell = words => { answerLocally(t, content, words, "water", options); return true; }, { pattern, minutes, breathing } = water;
    const again = async (next, first = "") => { await app.handleWaterRequest({ breathe: next.pattern?.id ?? pattern.id, own: next.pattern ?? pattern, minutes: next.minutes ?? minutes, first }, content, t, options); return true; };
    if (now.say) { if (now.do === "stop") water.stop(); return tell(now.say); }
    if (now.do === "stop") { water.stop(); return tell(breathing ? "Okay, we stop here. Stay as long as you like." : "We have stopped. Say “again” whenever you like."); } if (now.do === "start") return breathing ? tell("We are in the middle of it. Follow the ring.") : again({});
    if (now.ask) { const left = water.left; return tell(breathing && left < minutes * 60 - 5 ? left < 50 ? `Less than a minute to go.` : `About ${minutesSaid(Math.max(1, Math.round(left / 60)))} to go.` : `${start(minutesSaid(minutes))}. Say “five minutes” for longer, or “stop” at any time.`); }
    if (now.more) { if (breathing) { const was = minutes; water.change({ more: now.more }); return tell(was >= 10 ? "Ten minutes is the longest. You can start again after it." : `${start(minutesSaid(now.more))} more.`); } return again({ minutes: Math.min(10, minutes + now.more) }); }
    if (now.minutes) return again({ minutes: now.minutes }, now.cut ? "Ten minutes is the longest I lead." : ""); if (now.pattern) return again({ pattern: patternById(now.pattern) }); if (now.steps) return again({ pattern: patternOf(now.steps) });
    if (now.pace) { if (now.held && pattern.id !== "slow") return again({ pattern: patternById("slow") }, "Then without the hold."); const next = paced(pattern, now.pace); return next ? again({ pattern: next }, now.pace > 0 ? "Slower." : "Faster.") : tell(now.pace > 0 ? "That is as slow as I lead it. Longer breaths are a strain." : "That is as fast as I lead it. Slow is what makes it calming."); }
    if (!breathing) await again({}, now.every ? "I'll say every step." : now.every === false ? "I'll be quiet." : now.sea ? "There is the sea." : ""); if (now.every !== undefined) { water.change({ every: now.every }); if (breathing) return tell(now.every ? "I'll say every step." : "I'll be quiet. Follow the ring."); } if (now.sea !== undefined) { water.change({ sea: now.sea }); if (breathing) return tell(now.sea ? "There is the sea." : "The sea is quiet now."); } return true;
  }

  async function onBoard(wish, content, t, options, after = "", clean = false) {
    if (wish.name) wish = { ...wish, words: app.ownerName() || "" }; const words = await board(wish, { clean }); if (!words) return null; answerLocally(t, content, `${words}${after}`, "draw", options); return true;
  }

  /** Was something about the law told a moment ago, and did no tool answer since? Then "how do I make them stop" is about that. */
  const lawful = (t, source) => !source && t.messages.slice(-6).some(m => m.role === "user" && /\b(?:debt|collectors?|collection agency|fired|laid off|evict\w*|money back|refund)\b/i.test(String(m.content ?? "")));
  /** @returns {Promise<true|string|null>} true when it was answered, or the question as the readers after this one know it */
  return Object.freeze({
    async hear(content, said, t, options = {}, draft = "") {
      const last = t.messages.at(-1), source = last?.role === "assistant" ? last.source : "", text = plain(said);
      if (source === "graph") { const done = await graph(content, said, t, last, options, draft); if (done) return done; }
      if (source === "water") { const done = await breathe(content, said, t, options, draft); if (done) return done; }
      if (source === "draw") { if (!await awake(whiteboard, t, draft)) return true; const { boardTalk } = await drawing(), wish = boardTalk(content) ?? boardTalk(said); const done = wish && await onBoard(wish, content, t, options); if (done) return done; }
      if (!app.child && content.length < 160 && (LINKS.test(content) || nearTo(t, LINK_TOOLS))) { const done = await (joins ??= (await import("./link-does.mjs")).linkTalking(app.link)).hear(content, t, options); if (done) return done; }
      if (app.smart.home.status.linked && !app.child && (HOME_FIRST.test(content) || t.messages.slice(-5).some(m => m.source === "home")) && (smart ??= (await import("./home-does.mjs")).homeTalking(app.smart)).hear(content, t, options)) return true;
      const near = app.lab.phone && source === "places" ? null : nearTo(t, LAB); if (near) { const done = await (lab ??= (await import("./lab-does.mjs")).labTalking(app.lab)).more(content, t, near, options, draft); if (done) return done; }
      const shop = app.child || app.make.held() ? null : nearTo(t, MAKE, /\b(?:app|game|script|program|workshop)\b/i.test(content) ? 8 : 3); if (shop || !app.child && ORDERS.test(content) && !app.make.held()) { makes ??= (await import("./shop-does.mjs")).makeThings(app.make); if (shop && await makes.more(content, t, shop, options) || makes.begin(content, t, options)) return true; }
      if (WORK.has(source)) { const done = await (await working()).more(content, t, last, options, draft); if (done) return done; }
      if (FAR.has(source)) { const done = await (await farther()).more(content, said, t, last, options, draft); if (done) return done; }
      if ((FAR_FIRST.test(content) || lawful(t, source)) && content.length < 200) { const done = await (await farther()).begin(content, t, options, draft); if (done) return done; }
      const shown = source === "graph" && /^\W*(?:and|also|plus|with|add)\b/i.test(content) ? null : graphStart(content) ?? graphStart(said); if (shown && !(source === "track" && shown.asked)) { if (shown.say) { answerLocally(t, content, shown.say, "graph", options); if (shown.asked) asking.add(t.messages.at(-1)); return true; } if (!await awake(graphs, t, draft)) return true; await app.handleGraphRequest(shown, content, t, options); return true; }
      const calm = waterStart(said); if (calm) { await app.handleWaterRequest({ breathe: calm.breathe, minutes: calm.minutes, ...(calm.steps && { own: patternOf(calm.steps) }) }, content, t, options); return true; }
      if (/^(?:draw|sketch|doodle|(?:make|create|paint)(?: me)? (?:a |an )?(?:simple |quick |little )?(?:picture|drawing|sketch|doodle|image) of)\b/i.test(text) && !OWN_DRAW.has(source)) {
        const { boardStart } = await import("./draw-talk.mjs"), order = boardStart(said, { paints: app.paints === "ready" }); if (!order) return null; if (!await awake(whiteboard, t, draft)) return true; await drawing();
        return onBoard(order, content, t, options, order.paint && app.paints === "later" ? " It is a quick drawing. For a painted picture I first need my paints: Painting pictures under Downloads, 5.2 GB, once." : "", true);
      }
      return null;
    },
  });
}
