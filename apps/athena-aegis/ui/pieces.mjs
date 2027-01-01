// PIECES-1: long work that leaves the page free to draw. A function* does the work and yields where it may rest;
// `atOnce` runs it through, `inSteps` takes a breath whenever it has worked for 9 milliseconds.

export const PIECE = 9;             // milliseconds of work between two breaths
/** Lets the browser draw and hear a press, and comes back sooner than a timer does. */
export const breath = () => new Promise(done => { if (!globalThis.MessageChannel || globalThis.document?.hidden) return setTimeout(done); const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(0); });

export function atOnce(work) { for (;;) { const { done, value } = work.next(); if (done) return value; } }
/** @returns what the work gives, or undefined when `goOn` said in between that nobody needs it any more */
export async function inSteps(work, goOn = () => true, clock = () => performance.now()) {
  for (let since = clock(); ;) {
    const { done, value } = work.next(); if (done) return value;
    if (clock() - since > PIECE) { await breath(); if (!goOn()) { work.return(); return undefined; } since = clock(); }
  }
}
