/** Narrow update IPC. No arbitrary URL, executable, file path or private key
 * ever crosses from the renderer to the native updater. The release must be
 * verified by Tauri's pinned public key. Browser/mobile prototypes fail closed.
 */
const invoke = (command, args={}) => {
  const fn = globalThis.__TAURI__?.core?.invoke;
  if (typeof fn !== "function") throw new Error("Native update service unavailable");
  return fn(command, args);
};
export function validateCapability(data) {
  if (!data || typeof data.current_version !== "string"
      || !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(data.current_version)
      || !["windows","android"].includes(data.platform)
      || typeof data.enabled !== "boolean"
      || typeof data.automatic_install !== "boolean"
      || typeof data.message !== "string") {
    throw new Error("Native updater returned invalid capabilities");
  }
  return data;
}
export async function getUpdateCapability() {
  if (typeof globalThis.__TAURI__?.core?.invoke !== "function") {
    // The preview has no native side to ask, so it does not know the
    // installed version: report null rather than a hard-coded version
    // that goes stale at the next release.
    return { current_version:null, platform: /Android/i.test(globalThis.navigator?.userAgent||"") ? "android":"windows",
      enabled:false, automatic_install:false, message:"Browser preview — no updater or release signing key is installed." };
  }
  return validateCapability(await invoke("app_update_capability"));
}
export function validateUpdate(data) {
  if (!data || typeof data.available !== "boolean" || typeof data.current_version !== "string"
      || (data.version !== null && typeof data.version !== "string")
      || typeof data.message !== "string"
      || (data.available && (!data.version || !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(data.version)))) {
    throw new Error("Update feed returned invalid metadata");
  }
  return data;
}
export async function checkSignedUpdate() {
  return validateUpdate(await invoke("check_app_update"));
}
/** Bring a checked update down; the native side holds it until Athena closes. */
export async function downloadSignedUpdate(onProgress=()=>{}) {
  const version=await withProgress("download_app_update",onProgress);
  if(typeof version!=="string"||!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version))throw new Error("Native updater returned invalid metadata");
  return version;
}
export async function discardSignedUpdate() { await invoke("discard_app_update"); }
export async function installSignedUpdate(onProgress=()=>{}) { return withProgress("install_app_update",onProgress); }
async function withProgress(command,onProgress) {
  if (typeof onProgress !== "function") throw new TypeError("Progress listener must be a function");
  const Channel = globalThis.__TAURI__?.core?.Channel;
  if (typeof Channel !== "function") throw new Error("Native progress channel unavailable");
  const channel = new Channel();
  channel.onmessage = event => {
    if (!event || !["started","progress","finished"].includes(event.event)) return;
    onProgress(event);
  };
  // No pathname, arbitrary URL, release server, or shell command arguments.
  return invoke(command,{onEvent:channel});
}
