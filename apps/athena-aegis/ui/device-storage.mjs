// Some webviews deny the localStorage getter itself, before getItem or
// setItem can run. Let each adapter apply its existing unavailable path.
export function deviceStorage() {
  try { return globalThis.localStorage; }
  catch { return null; }
}
