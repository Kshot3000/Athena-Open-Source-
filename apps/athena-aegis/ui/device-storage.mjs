// Some webviews deny the localStorage getter itself, before getItem or
// setItem can run. Let each adapter apply its existing unavailable path.
// PROFILE-1: this is the part of the storage that belongs to the person who
// is using her. Only what belongs to the device, such as the time of the last
// update check, goes to localStorage directly.
import { storageOf, who } from "./who.mjs";

/* NO-ROOM-1: each save tells whether it went through, so that no answer claims what was not kept. */
let heard = () => {}, made = null, raw = null, whose = "";
export const onSaving = listener => { heard = listener; };
export function deviceStorage() {
  try {
    const here = globalThis.localStorage; if (!here) return storageOf(here, who.active.id); if (made && raw === here && whose === who.active.id) return made;
    const own = storageOf(here, who.active.id); raw = here; whose = who.active.id;
    return made = Object.freeze({
      getItem: key => own.getItem(key), removeItem: key => own.removeItem(key),
      setItem(key, value) { try { own.setItem(key, value); } catch (error) { heard(key, false); throw error; } heard(key, true); },
    });
  } catch { return null; }
}
