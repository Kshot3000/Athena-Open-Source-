// ATHENA-MEANING-1: recall by meaning.
//
// A small sentence model in the native app (src-tauri/src/meaning.rs)
// turns a text into a unit vector. Texts that mean the same thing get
// close vectors, so "when is my sister's trip?" finds "Maya flies to
// Lisbon on the 14th" with no word in common. This module keeps the
// vectors and compares them; what to do with a score is decided in
// athena-memory.mjs (her notes) and earlier-chats.mjs (past chats).
//
// - Vectors live in memory only. They are rebuilt from the owner's own
//   words after each launch, so deleting the words deletes everything.
// - No model file, a slow device or an error all mean the same thing: no
//   score. Recall then falls back to matching words, as before.

/** Similarity from which a text counts as being about the question.
 *  Chosen on the dev questions of eval/memory-meaning.json. */
export const NEAR = 0.3;
/** A question waits at most this long for its vector. */
export const ASK_WAIT_MS = 600;
/** Small, so a question never queues behind a long batch. */
export const BATCH = 8;
/** The oldest vectors make way beyond this many. */
export const MAX_KNOWN = 3000;
const PAUSE_MS = 40;

const flatten = text => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 2000);
const readVector = raw => Array.isArray(raw) && raw.length > 0 && raw.every(Number.isFinite) ? Float32Array.from(raw) : null;

export function similarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

/**
 * @param {(command:string,args?:object)=>Promise<any>} invoke native call
 * @param {{busy?:()=>boolean, wait?:(ms:number)=>Promise<void>}} opts
 *   busy: true while an answer is being written; learning steps aside.
 */
export function createMeaning(invoke, { busy = () => false, wait = ms => new Promise(done => setTimeout(done, ms)) } = {}) {
  const known = new Map();
  let available = false, queue = [], learning = null;

  async function embed(texts) {
    const raw = await invoke("athena_meaning", { texts });
    if (!Array.isArray(raw) || raw.length !== texts.length) throw new Error("Recall by meaning was unreadable");
    return raw.map(readVector);
  }
  async function drain() {
    while (queue.length && available) {
      if (busy()) { await wait(PAUSE_MS * 10); continue; }
      const batch = queue.splice(0, BATCH);
      try {
        (await embed(batch)).forEach((vector, i) => { if (vector) known.set(batch[i], vector); });
      } catch { available = false; queue = []; return; }
      while (known.size > MAX_KNOWN) known.delete(known.keys().next().value);
      await wait(PAUSE_MS);
    }
  }
  return {
    get available() { return available; },
    get size() { return known.size; },
    async check() {
      try { available = (await invoke("athena_meaning_status"))?.available === true; }
      catch { available = false; }
      return available;
    },
    /** Hold exactly these texts: read the new ones, drop the rest. */
    learn(texts) {
      if (!available) return Promise.resolve();
      const wanted = new Set(texts.map(flatten).filter(Boolean).slice(0, MAX_KNOWN));
      for (const text of known.keys()) if (!wanted.has(text)) known.delete(text);
      queue = [...wanted].filter(text => !known.has(text));
      learning ??= drain().finally(() => { learning = null; });
      return learning;
    },
    /** A function giving each known text's similarity to the question, or null. */
    async ask(question) {
      const text = flatten(question);
      if (!available || !text) return null;
      let vector = null;
      try { vector = await Promise.race([embed([text]).then(([v]) => v), wait(ASK_WAIT_MS).then(() => null)]); }
      catch { return null; }
      return vector && (other => similarity(vector, known.get(flatten(other))));
    },
  };
}
