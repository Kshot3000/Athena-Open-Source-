/**
 * VOICE-NOTES-1: the recordings on this device. The list is short and lies in
 * the person's own storage. The sound, its heights and its words are too large
 * for that and lie in a database of the window, each under its person. The sound
 * is kept in pieces while it is made, so a power cut takes a few seconds at most.
 */
import { LIMITS, RECORDINGS_KEY, readRecordings, tidyCuts } from "./recorder-source.mjs";

const asked = request => new Promise((done, failed) => { request.onsuccess = () => done(request.result); request.onerror = () => failed(request.error); });
/** The sounds. `person` is who they belong to; nobody else's are read or removed here. */
export function createSounds(person, base = globalThis.indexedDB) {
  let opening = null;
  const open = () => opening ??= new Promise((done, failed) => {
    if (!base) return failed(new Error("This device keeps no files here."));
    const request = base.open("athena-recordings", 1); request.onupgradeneeded = () => request.result.createObjectStore("sounds"); request.onsuccess = () => done(request.result); request.onerror = () => failed(request.error);
  }).catch(error => { opening = null; throw error; });
  const run = async (mode, act) => act((await open()).transaction("sounds", mode).objectStore("sounds"));
  const removeWhere = which => run("readwrite", async sounds => { for (const key of await asked(sounds.getAllKeys())) if (which(String(key).split("/"))) sounds.delete(key); });
  return {
    piece: (id, nr, blob) => run("readwrite", sounds => asked(sounds.put(blob, `${person}/${id}/${String(nr).padStart(5, "0")}`))),
    /** The whole sound, or null when it is not on this device. */
    async sound(id) {
      const [keys, all] = await run("readonly", sounds => { const mine = IDBKeyRange.bound(`${person}/${id}/0`, `${person}/${id}/9\uffff`); return Promise.all([asked(sounds.getAllKeys(mine)), asked(sounds.getAll(mine))]); });
      return keys.length ? new Blob(all, { type: all[0].type }) : null;
    },
    /** @param about { peaks: Uint8Array, lines, whole?, heard } */
    describe: (id, about) => run("readwrite", sounds => asked(sounds.put(about, `${person}/${id}/about`))),
    about: async id => (await run("readonly", sounds => asked(sounds.get(`${person}/${id}/about`)))) ?? null,
    /** CLEAN-SOUND-1: the same sound without its noise, beside the original. { sound, peaks } or null */
    keepClean: (id, clean) => run("readwrite", sounds => asked(sounds.put(clean, `${person}/${id}/clean`))),
    clean: async id => (await run("readonly", sounds => asked(sounds.get(`${person}/${id}/clean`)))) ?? null,
    remove: id => removeWhere(([whose, which]) => whose === person && which === id),
    /** Sounds no list names any more, such as after "delete everything". */
    tidy: keep => removeWhere(([whose, id]) => whose === person && !keep().includes(id)),
    erase: whose => removeWhere(([one]) => one === whose),
  };
}

export function createRecordings({ storage, sounds }) {
  let all = null;
  const load = () => { if (!all) { let raw = null; try { raw = storage?.getItem(RECORDINGS_KEY) ?? null; } catch { /* An empty list. */ } all = readRecordings(raw); } return all; };
  const save = () => { try { if (all.length) storage?.setItem(RECORDINGS_KEY, JSON.stringify({ v: 1, recordings: all })); else storage?.removeItem(RECORDINGS_KEY); return true; } catch { return false; } };
  return {
    sounds, all: () => [...load()], find: id => load().find(one => one.id === id) ?? null, get full() { return load().length >= LIMITS.recordings; },
    /** A new one, first in the list, or null when it could not be kept. */
    add({ name = "", at = Date.now(), seconds = 0 }) {
      if (load().length >= LIMITS.recordings) return null; let id; do id = Math.random().toString(36).slice(2, 12); while (!id || load().some(one => one.id === id));
      const one = { id, name: name.slice(0, LIMITS.name), first: "", at, seconds, cuts: [] }; all.unshift(one); if (save()) return one; all.shift(); return null;
    },
    change(id, change) { const one = load().find(each => each.id === id); if (!one) return false; Object.assign(one, change); one.cuts = tidyCuts(one.cuts, one.seconds); return save(); },
    async remove(id) { load(); all = all.filter(one => one.id !== id); save(); await sounds.remove(id).catch(() => {}); },
    tidy: () => sounds.tidy(() => load().map(one => one.id)),
    forget() { all = []; try { storage?.removeItem(RECORDINGS_KEY); } catch { /* The caller removes it too. */ } void sounds.tidy(() => []).catch(() => {}); },
  };
}
