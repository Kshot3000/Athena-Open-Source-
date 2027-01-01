/** SPREADSHEET-1: a workbook in a worker, for the Spreadsheets page and for a file that is asked about in the chat. */

/** One workbook in a worker of its own. A file that breaks the engine takes only its own worker along. */
export async function openDesk(how, what = {}) {
  const worker = new Worker(new URL("./sheet-worker.mjs", import.meta.url), { type: "module" }), waiting = new Map(); let last = 0, dead = false;
  const stop = error => { dead = true; worker.terminate(); for (const { failed } of waiting.values()) failed(error); waiting.clear(); };
  worker.onerror = event => { event.preventDefault?.(); stop(Object.assign(new Error(event.message || "The engine did not start."), { broken: true })); };
  worker.onmessage = ({ data: { id, value, state, error } }) => { const one = waiting.get(id); if (!one) return; waiting.delete(id); if (error) one.failed(Object.assign(new Error(error.message), error)); else one.done({ value, state }); };
  const desk = { ask: (what, args = [], look = null) => new Promise((done, failed) => { if (dead) return failed(new Error("closed")); waiting.set(++last, { done, failed }); worker.postMessage({ id: last, what, args, look }); }), close: () => stop(new Error("closed")) };
  try { desk.first = (await desk.ask("open", [how, what], {})).state; return desk; } catch (error) { desk.close(); throw error; }
}
