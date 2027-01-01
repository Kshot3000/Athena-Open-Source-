/**
 * NO-ROOM-1: what was told to a tool could not be put away, because the storage
 * of this device is full or closed. Then no answer may say that it is kept.
 */
import { OPEN_ONLY } from "./athena-reminders.mjs";

export const GONE = "There is no room left on this device, so this is gone when Athena closes. Deleting old chats or drawings makes room.";
/** A tool that said so itself, in its own words. */
const SAID = /would not save|no room\b|gone when (?:I|you|Athena)\b/i;
/** An answer without the promise it can't keep. `words` puts a sentence into the owner's language. */
export function unkept(text, words = said => said) {
  const answer = String(text ?? ""); if (SAID.test(answer) || answer.includes(words(GONE))) return answer;
  return `${answer.replace(OPEN_ONLY, "").replace(words(OPEN_ONLY), "").trim()}\n\n${words(GONE)}`.trim();
}
/** What she says on a page, where no answer stands. Once until something is kept again. */
export function createNoRoom(document, words = said => said) {
  let box = null; const hide = () => { box?.remove(); box = null; };
  return { hide, show() {
    const page = [...document.querySelectorAll("dialog[open]")].at(-1); if (!page || box?.isConnected || SAID.test(page.querySelector('[role="status"]')?.textContent ?? "")) return false;
    box = document.createElement("div"); box.className = "no-room"; box.setAttribute("role", "alert"); const line = document.createElement("p"), close = document.createElement("button");
    line.textContent = words(GONE); close.type = "button"; close.textContent = words("OK"); close.addEventListener("click", () => { box.hidden = true; }); box.append(line, close); page.append(box); return true;
  } };
}
