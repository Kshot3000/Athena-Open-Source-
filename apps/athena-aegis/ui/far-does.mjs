/**
 * SKY-TALK-1, PLANET-TALK-1, BODY-TALK-1, LAW-TALK-1: does what was said about the
 * sky, the planets, the human body or the law. The sentences are read in
 * sky-talk.mjs, planet-talk.mjs, body-talk.mjs and law-talk.mjs, without a model.
 * Read by views-does.mjs when one of them is talked about.
 */
import { bodyMore, bodyStart } from "./body-talk.mjs";
import { lawMore, lawStart } from "./law-talk.mjs";
import { NOT_A_LAWYER, parseLawRequest } from "./law-source.mjs";
import { planetMore } from "./planet-talk.mjs";
import { plain, skyAsked, skyBorn, skyMore, skyStart } from "./sky-talk.mjs";

const worldOf = about => about?.target?.startsWith("body:") ? about.target.slice(5).toLowerCase() : "";

/** @param {object} app what the app lends, as in views-does.mjs */
export function farTalking(app) {
  const { answerLocally, awake, sky, solar, anatomy, law, viewLately, skyAbout, lawAbout } = app, asking = new WeakSet();
  const put = (t, content, words, source, options, map, keep) => { answerLocally(t, content, words, source, options); if (map && keep) map.set(t.messages.at(-1), keep); return true; };

  async function inSky(content, t, last, options, draft) {
    const about = skyAbout.get(last); if (!about) return null; if (!await awake(sky, t, draft)) return true; const place = sky.home(), got = skyMore(content, about, { place });
    if (got?.say) return put(t, content, got.say, "sky", options, skyAbout, got.days === undefined ? about : { ...about, days: got.days });
    if (got?.ask) return got.ask; if (got?.request) { await app.handleSkyRequest({ ...got.request, ...(got.more && { more: got.more }) }, content, t, options); return true; }
    // "How many moons does it have", "what order are they in": told, and the sky stays what they talk about.
    const world = planetMore(content, { body: worldOf(about) }); return world?.say ? put(t, content, world.say, "sky", options, skyAbout, about) : null;
  }
  async function inSpace(content, t, last, options, draft) {
    const held = viewLately.get(last) ?? {}, text = plain(content), name = held.body ?? "";
    const seen = name && name !== "earth" && /^(?:(?:can|could|will) i see (?:it|that)(?: (?:tonight|now|right now|in the sky|from my (?:house|yard|window)))+|when can i see (?:it|that)|where (?:is|can i see|do i find) (?:it|that)(?: (?:in the sky|tonight|right now|now))*|is (?:it|that) (?:up|out|visible)(?: (?:tonight|now|right now))?)$/.test(text); if (seen) return /^when/.test(text) ? `when can i see ${name}` : /^where|^is/.test(text) ? `where is ${name} in the sky` : `can i see ${name} tonight`;
    const got = planetMore(content, held); if (!got) return null; if (!await awake(solar, t, draft)) return true;
    if (got.say) return put(t, content, got.say, "solar", options, viewLately, { body: got.body || held.body });
    if (got.open) { await app.handleSolarRequest(got.open, content, t, options); if (got.close) solar.move({ zoom: 1.5 }); return true; }
    return put(t, content, solar.move({ ...got, body: held.body ?? null }), "solar", options, viewLately, held);
  }
  async function inBody(content, t, last, options, draft) {
    const held = viewLately.get(last) ?? {}, got = bodyMore(content, held); if (!got) return null; if (got.ask) return got.ask; if (!await awake(anatomy, t, draft)) return true;
    if (got.quiz) return put(t, content, anatomy.inQuiz(got.quiz) || "The quiz is over. Say “quiz me”, and it starts again.", "body", options, viewLately, held);
    if (got.open) { await app.handleBodyRequest({ ...got.open, ...(got.say && { say: got.say, part: got.part }) }, content, t, options); return true; }
    if (got.turn || got.zoom) { anatomy.move(got, held); return put(t, content, got.turn ? "I turned it." : got.zoom > 1 ? "Closer." : "Farther out.", "body", options, viewLately, held); }
    return put(t, content, got.say, "body", options, viewLately, got.keep ?? held);
  }
  async function lawful(got, content, t, options, draft, about = {}) {
    if (got.request) { const { before } = got.request; await app.handleLawRequest({ ...got.request, ...(got.topic && { topic: got.topic }) }, content, t, options); if (got.request.do === "letter") lawAbout.set(t.messages.at(-1), { ...about, topic: got.topic }); else if (before) lawAbout.set(t.messages.at(-1), { ...lawAbout.get(t.messages.at(-1)), question: content }); return true; }
    const next = { topic: got.topic ?? about.topic, was: got.topic && got.topic !== about.topic ? about.topic : about.was, question: got.question ?? (got.topic ? content.trim() : about.question), note: got.state ? got.say : undefined, letter: got.letter ?? about.letter, told: true };
    // A state she knows of has its own rule: the page looks for it, below what is sure.
    if (got.state) { if (!await awake(law, t, draft)) return true; if (law.state) { await app.handleLawRequest({ do: "ask", question: content.trim(), topic: next.topic, before: about.question, note: got.say }, content, t, options); lawAbout.set(t.messages.at(-1), next); return true; } }
    return put(t, content, `${got.say}${got.state && !about.asked ? "\n\nTell me your state, and I'll look for its own rule." : ""}${about.topic ? "" : `\n\n${NOT_A_LAWYER}`}`, "law", options, lawAbout, { ...next, asked: about.asked || Boolean(got.state) });
  }

  return Object.freeze({
    /** What follows on the last answer. @returns true, a whole question for the readers after this one, or null */
    async more(content, said, t, last, options, draft) {
      if (asking.has(last)) { const born = skyBorn(content); if (born?.request.target) { await app.handleSkyRequest(born.request, content, t, options); return true; } }
      const { source } = last, held = lawAbout.get(last); if (source === "sky") return await inSky(content, t, last, options, draft) ?? (said !== content ? inSky(said, t, last, options, draft) : null);
      if (source === "solar") return inSpace(content, t, last, options, draft); if (source === "body") return inBody(content, t, last, options, draft);
      if (source === "law" && held && !app.child) { const got = lawMore(content, held); if (got?.say && got.topic && got.topic !== held.topic && parseLawRequest(content)) return null; /* a whole question of its own opens the Law page */ return got ? lawful(got, content, t, options, draft, held) : null; }
      return null;
    },
    /** First sentences. */
    async begin(content, t, options, draft) {
      if (skyAsked(content)) { await app.handleSkyRequest({ target: null }, content, t, options); return true; }
      if (/\b(?:light|daylight|sunlight|sun|days?|constellation|sign|im an?|i[’']m an?|i am an?)\b/i.test(content)) { const first = skyStart(content, { place: sky.home() }); if (first?.request?.target) { await app.handleSkyRequest(first.request, content, t, options); return true; } if (first?.say) { put(t, content, first.say, "sky", options, skyAbout, first.about); if (first.asks) asking.add(t.messages.at(-1)); return true; } }
      const part = bodyStart(content); if (part) { await app.handleBodyRequest({ ...part.open, ...(part.say && { say: part.say, part: part.part }) }, content, t, options); return true; }
      if (!app.child) { const lines = t.messages.filter(m => m.role === "user").slice(-4).reverse().map(m => String(m.content ?? "")), rule = lawStart(content, lines); if (rule) return lawful(rule, content, t, options, draft); }
      return null;
    },
  });
}
