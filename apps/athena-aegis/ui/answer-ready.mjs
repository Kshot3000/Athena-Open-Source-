/**
 * ANSWER-READY-1: an answer that is ready while the owner is in another
 * window. Her brain runs on this PC and a long answer takes its time, so the
 * owner goes on with something else, and had to keep looking back to see
 * whether she had finished (owner, 2026-12-23: "improving User experience
 * and interface"). Now her button on the taskbar glows until they come back,
 * the way a chat program says "there is something for you".
 *
 * Only an answer she was writing counts: a chat that is merely drawn again
 * (opened, restored at the start) calls nobody.
 */

const ANSWER = ".message:not(.message-user,.message-pending)", WRITING = ".message-pending";
const is = (node, what) => node.nodeType === 1 && node.matches(what);

/**
 * What a change of the list of messages means: she began or went on writing
 * ("writing"), an answer she was writing now stands there ("ready"), or
 * nothing of the two.
 * @param {{ added: Node[], removed: Node[] }[]} changes
 * @param {boolean} writing whether she was writing before these changes
 */
export function readChanges(changes, writing) {
  let ready = false;
  for (const { added, removed } of changes) {
    if (added.some(node => is(node, WRITING))) writing = true;
    // The answer takes the place of what she was writing, in one step or just after it.
    if (writing && added.some(node => is(node, ANSWER))) { ready = true; writing = added.some(node => is(node, WRITING)); }
    else if (removed.some(node => is(node, WRITING)) && !added.some(node => is(node, WRITING))) writing = "left";
  }
  return { ready, writing };
}

/**
 * @param {HTMLElement} messages the list of messages of the open chat
 * @param {{ away: () => boolean, call: () => void }} host `away`: the owner is in another window; `call`: make the taskbar button glow
 */
export function createAnswerReady(messages, host) {
  const win = messages.ownerDocument.defaultView;
  let writing = false, forget = 0;
  const watch = new win.MutationObserver(records => {
    const read = readChanges(records.map(record => ({ added: [...record.addedNodes], removed: [...record.removedNodes] })), writing === "left" ? true : writing);
    // What she was writing went without an answer in its place (stopped, or the chat was left): after a moment it no longer counts.
    win.clearTimeout(forget); writing = read.writing;
    if (writing === "left") forget = win.setTimeout(() => { if (writing === "left") writing = false; }, 400);
    if (read.ready && host.away()) host.call();
  });
  watch.observe(messages, { childList: true });
  return { stop: () => { watch.disconnect(); win.clearTimeout(forget); } };
}
