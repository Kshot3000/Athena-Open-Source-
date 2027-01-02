// SMOOTH-CHAT-1: get ready for the first question while nobody is waiting.
//
// A browser builds a search pattern the first time it is used. Some fifty
// readers look at every question, so the first one used to wait for all their
// patterns at once and the orb stopped in its flight. Here each reader reads
// a few ordinary sentences beforehand, one reader at a time, between pictures:
// two questions, a wish and something that is only told, because a reader for
// questions puts a wish aside before it comes to most of its patterns.
// Readers only read: nothing is asked, stored or sent.

export const PRACTICE = Object.freeze(["What should I cook for my friends tomorrow at 7?", "Tell me how the moon moves the sea, please.",
  "I would like to paint the old chair in my garden, any ideas for a good color", "My neighbor got a new dog last week and it follows her everywhere"]);

export const between = globalThis.requestIdleCallback ? run => requestIdleCallback(run, { timeout: 2000 }) : run => setTimeout(run, 40);

// A pattern is first run as it is written and only built for speed at its second use, so each sentence is read twice.
const ROUND = [...PRACTICE, ...PRACTICE];

const SHORT = 6;

/** @param {Function[]} readers each is called with one sentence; what it answers is ignored
 *  @returns {Promise<number>} how many have practised */
export function warmUp(readers, wait = between, clock = () => performance.now()) {
  return new Promise(done => {
    let at = 0;
    const next = () => {
      // One sentence for one reader at a time, and as many of those as nobody can see.
      const began = clock();
      do {
        const reader = readers[Math.floor(at / ROUND.length)];
        if (!reader) return done(readers.length);
        // A reader that can't cope with practice still gets its chance with the real thing.
        try { reader(ROUND[at % ROUND.length]); } catch { /* it is only practice */ }
        at++;
      } while (clock() - began < SHORT);
      wait(next);
    };
    wait(next);
  });
}
