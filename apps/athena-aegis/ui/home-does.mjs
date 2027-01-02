/**
 * HOME-TALK-1: does what home-talk.mjs read, on the home as it is now: it is
 * looked at again before anything is answered or changed. Read by
 * views-does.mjs when a home is linked and is talked about.
 */
import { homeTalk, plainHome } from "./home-talk.mjs";

const ORDER = /^(?:(?:turn|switch|set|dim|open|close|shut|lock|unlock|pause|put|change) .+|make (?:it|them) .+|undo.*|brighter|dimmer|warmer|cooler|(?:a )?(?:bit|little) (?:brighter|dimmer|warmer|cooler)|all off|half ?way|\d{1,3} ?(?:%|percent)|(?:and|what about) the .+|the .{3,20}? too|what did you .+|what(?:'s| is) (?:it|still) .+)$/i;
/** @param {{ home: any, answer: (content: string, t: any, options: any, work: () => Promise<string>) => any }} app */
export function homeTalking({ home, answer }) {
  async function carry(got) {
    if (got.words) { const request = home.parse(got.words); return request ? home.carryOut(request) : "I find nothing like that in your home."; }
    if (got.do) { const words = await home.perform(got.do); return got.say ? `${words} ${got.say}` : words; }
    const last = home.last, ids = got.ids ?? last?.ids, same = last?.ids?.length && ids?.length === last.ids.length && ids.every(id => last.ids.includes(id));
    home.remember({ ids, verb: same ? last.verb : got.which ? got.verb : "tell", ...(same && { value: last.value, before: last.before }), ...(got.offer && { offer: got.offer }), ...(got.which && { which: got.which, verb: got.verb }) }); return got.say;
  }
  return Object.freeze({
    /** @returns {true|null} */
    hear(content, t, options) {
      // With an answer of her own in between, what was asked about the home no longer waits for a yes, and a bare "blue" is no order.
      const turns = t.messages.filter(m => m.role === "assistant").slice(-3).reverse(), at = turns.findIndex(m => m.source), now = at === 0 && turns[0].source === "home", near = now || at > 0 && turns[at].source === "home" && ORDER.test(plainHome(content)), last = now ? home.last : near && home.last ? { ...home.last, offer: null, which: null } : null;
      const read = () => homeTalk(content, { things: home.things, last, near }), got = read(); if (!got || got.words && !home.parse(got.words)) return null;
      void answer(content, t, options, async () => { await home.look(); return home.problem ? `I could not reach your home. ${home.problem}` : carry(read() ?? got); }); return true;
    },
  });
}
