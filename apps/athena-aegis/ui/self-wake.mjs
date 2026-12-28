/**
 * WAKE-SELF-1: her brain can stop by itself, for example when the computer
 * slept and its graphics card came back changed. She wakes it again without
 * being asked, and a question that lost its answer is asked again.
 *
 * BRAIN-CARD-1: a graphics card that gives out leaves that program running but
 * unable to answer. lib.rs (end_when_broken) ends it, so it arrives here as a
 * brain that stopped, and the next start leaves the card out.
 *
 * Twice in ten minutes at most: a brain that keeps stopping needs the owner,
 * and then the reason and the button stand on the screen as before.
 */
export const WAKES = 2, WITHIN_MS = 10 * 60_000;
// What bundled_qwen_status in lib.rs says when the program that holds her brain has ended.
const ENDED = /^Athena's brain stopped (?:by itself|while it had its photo file loaded)/;

export function createSelfWake({ now = Date.now } = {}) {
  let times = [];
  return {
    /** May she wake herself now? Counts it when she may. */
    may(model, left = "") {
      // PC-BRAIN-1: the PC that thought for this phone is out of reach. That is
      // no fault, so it does not count.
      if (left && model?.state === "not_installed") return true;
      if (model?.state !== "error" || model.runtime_source === "local_server" || !ENDED.test(String(model.description ?? ""))) return false;
      times = times.filter(at => now() - at < WITHIN_MS);
      if (times.length >= WAKES) return false;
      times.push(now()); return true;
    },
  };
}
/** What she says about it, in one line. */
export const wakeWords = (model, again, left = "") => `${left ? `${left} is out of reach. She goes on with the brain on this phone` : /photo file/.test(String(model.description)) ? "Her brain stopped with its photo file loaded. She is waking up without it" : /graphics card gave out/.test(String(model.description)) ? "Her brain stopped because a graphics card gave out. She is waking up again" : "Her brain stopped by itself. She is waking up again"}${again ? " and will answer then." : "."}`;
/** Did a turn fail because her brain was gone? Then asking again is worth it. */
export const brainGone = message => /Qwen (?:did not respond|has not started)|Local model response interrupted/i.test(String(message ?? ""));
