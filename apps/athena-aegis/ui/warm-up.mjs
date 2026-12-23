// SMOOTH-CHAT-1: get ready for the first question while nobody is waiting.
//
// A browser builds a search pattern the first time it is used. Some fifty
// readers look at every question, so the first one used to wait for all their
// patterns at once and the orb stopped in its flight. Here each reader reads
// two ordinary sentences beforehand, one reader at a time, between pictures.
// Readers only read: nothing is asked, stored or sent.

export const PRACTICE = Object.freeze(["What should I cook for my friends tomorrow at 7?", "Tell me how the moon moves the sea, please."]);

const between = globalThis.requestIdleCallback ? run => requestIdleCallback(run, { timeout: 2000 }) : run => setTimeout(run, 40);

/** @param {Function[]} readers each is called with one sentence; what it answers is ignored
 *  @returns {Promise<number>} how many have practised */
export function warmUp(readers, wait = between) {
  return new Promise(done => {
    let at = 0;
    const next = () => {
      if (at >= readers.length) return done(at);
      // A reader that can't cope with practice still gets its chance with the real thing.
      try { for (const words of PRACTICE) readers[at](words); } catch { /* it is only practice */ }
      at++; wait(next);
    };
    wait(next);
  });
}
