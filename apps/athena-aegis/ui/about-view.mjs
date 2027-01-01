/**
 * ABOUT-1: the window that says what Athena is, how she is doing and which
 * version this is. Every line is read from the app as it stands: a phone never
 * calls itself a computer, and a version nobody could read is left out.
 */
import { setWords } from "./language.mjs";

/**
 * @param {{ state?: string, brain_on?: string|null, runtime_source?: string }} model
 * @param {{ phone: boolean, starting?: boolean }} here
 * @returns {{ title: string, line: string, on: string|null, where: string, mood: "ready"|"waking"|"off" }}
 *   `on` is the name of the PC that thinks for a phone, null when she thinks here.
 */
export function aboutNow({ state, brain_on: on, runtime_source: source }, { phone, starting = false }) {
  const title = phone ? "Your own AI, on your own phone" : "Your own AI, on your own PC", where = phone ? "This phone" : "This PC";
  if (source === "local_server") return { title, on: null, where: "A model server", mood: "ready", line: "She answers through the model server this app was started with." };
  if (on) return { title: "Your own AI, on your own devices", on, where: on, mood: "ready", line: `She is thinking on ${on}. Your words go only there, encrypted, over your own Wi-Fi.` };
  if (state === "ready") return { title, on: null, where, mood: "ready", line: "Her model is running on this device." };
  if (starting || state === "starting") return { title, on: null, where, mood: "waking", line: "She is waking up. This takes a moment." };
  return { title, on: null, where, mood: "off", line: "Her model is not running yet." };
}

/**
 * @param {HTMLDialogElement} root
 * @param {{ phone: boolean, model(): object, starting(): boolean, version(): Promise<string|null>, ready(): void, agreement(): void }} host
 */
export function createAboutView(root, host) {
  const part = Object.fromEntries([...root.querySelectorAll("[data-about]")].map(node => [node.dataset.about, node]));
  const draw = () => {
    const now = aboutNow(host.model(), { phone: host.phone, starting: host.starting() });
    root.dataset.mood = now.mood;
    setWords(part.title, now.title); setWords(part.line, now.line); setWords(part.where, now.where);
    // A PC's own name is never translated.
    part.where.translate = !now.on;
    part.missing.hidden = now.mood !== "off";
  };
  const readVersion = async () => {
    let version = null;
    try { version = await host.version(); } catch { /* The row stays away: nothing is made up. */ }
    part.version.textContent = version ?? ""; part.version.parentElement.hidden = !version;
  };
  part.close.addEventListener("click", () => root.close());
  part.missing.addEventListener("click", () => { root.close(); host.ready(); });
  part.agreement.addEventListener("click", () => { root.close(); host.agreement(); });
  return { draw, open() { draw(); void readVersion(); if (!root.open) root.showModal(); } };
}
