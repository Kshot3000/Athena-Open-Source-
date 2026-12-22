// Some webviews deny the localStorage getter itself, before getItem or
// setItem can run. Let each adapter apply its existing unavailable path.
// PROFILE-1: this is the part of the storage that belongs to the person who
// is using her. Only what belongs to the device, such as the time of the last
// update check, goes to localStorage directly.
import { storageOf, who } from "./who.mjs";

export function deviceStorage() {
  try { return storageOf(globalThis.localStorage, who.active.id); }
  catch { return null; }
}
