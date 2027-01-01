/**
 * KEEP-WORK-1: the poster, card or collage that is being made, kept on the
 * device while it is made. A phone closes an app it has put away whenever it
 * needs the room, and an hour of work went with it. What it says is a short text
 * in the person's own storage; the photos are too large for that and lie in a
 * database of the window, as the files they came from, each under its person.
 */
const asked = request => new Promise((done, failed) => { request.onsuccess = () => done(request.result); request.onerror = () => failed(request.error); });

/** The photos. `person` is who they belong to; nobody else's are read or removed here. */
export function createWorkFiles(person, base = globalThis.indexedDB) {
  let opening = null;
  const open = () => opening ??= new Promise((done, failed) => {
    if (!base) return failed(new Error("This device keeps no files here."));
    const request = base.open("athena-work", 1); request.onupgradeneeded = () => request.result.createObjectStore("files"); request.onsuccess = () => done(request.result); request.onerror = () => failed(request.error);
  }).catch(error => { opening = null; throw error; });
  const run = async (mode, act) => act((await open()).transaction("files", mode).objectStore("files"));
  const removeWhere = which => run("readwrite", async files => { for (const key of await asked(files.getAllKeys())) if (which(...String(key).split("/"))) files.delete(key); });
  return {
    put: (tool, id, file) => run("readwrite", files => asked(files.put(file, `${person}/${tool}/${id}`))),
    get: (tool, id) => run("readonly", files => asked(files.get(`${person}/${tool}/${id}`))),
    /** The photos of one tool, but not those in `keep`. */
    clear: (tool, keep = []) => removeWhere((whose, which, id) => whose === person && which === tool && !keep.includes(id)),
    erase: whose => removeWhere(one => one === whose),
  };
}

/**
 * One tool's unfinished work.
 * @param storage of the person  @param key in it  @param files createWorkFiles  @param tool its name there
 */
export function createKeptWork({ storage, key, files, tool, wait = 500, view = globalThis }) {
  let make = null, timer = 0, last = null;
  const quietly = promise => Promise.resolve(promise).catch(() => {});
  function save() {
    view.clearTimeout(timer); timer = 0; if (!make) return; const work = make(); make = null;
    try { const text = work ? JSON.stringify({ v: 1, work }) : null; if (text === last) return; if (text) storage?.setItem(key, text); else storage?.removeItem(key); last = text; } catch { /* no room: it stays while the app runs, as before */ }
  }
  // Android gives no other sign before it closes an app that was put away.
  view.document?.addEventListener("visibilitychange", () => { if (view.document.visibilityState === "hidden") save(); });
  view.addEventListener?.("pagehide", save);
  return {
    /** What was being made, or null. `photos(work)` names the photos in it; all others are thrown away. */
    read(photos = () => []) {
      let work = null; try { last = storage?.getItem(key) ?? null; const value = JSON.parse(last ?? "null"); work = value?.v === 1 && value.work && typeof value.work === "object" ? value.work : null; } catch { /* damaged: a new one */ }
      let names = []; try { names = work ? photos(work) : []; } catch { work = null; }
      void quietly(files?.clear(tool, names)); return work;
    },
    /** Something changed. `now()` gives what to keep, or null for nothing; it is asked once things are quiet. */
    changed(now) { make = now; if (!timer) timer = view.setTimeout(save, wait); },
    save,
    /** A photo that was taken in. */
    photo: (id, file) => quietly(files?.put(tool, id, file)),
    async file(id) { try { return await files?.get(tool, id) ?? null; } catch { return null; } },
    forget() { view.clearTimeout(timer); timer = 0; make = null; last = null; try { storage?.removeItem(key); } catch { /* nothing was kept */ } void quietly(files?.clear(tool)); },
  };
}
