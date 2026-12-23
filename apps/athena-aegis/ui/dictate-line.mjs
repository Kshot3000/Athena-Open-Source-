/**
 * DICTATE-1: the line that shows she is listening. It draws what the main window
 * sends, and nothing in it can be pressed: a click goes to what is under it.
 */
import { loadAccess } from "./access.mjs";
import { deviceStorage } from "./device-storage.mjs";
import { startLanguage } from "./language.mjs";

const native = globalThis.__TAURI__, access = loadAccess(deviceStorage()), text = document.getElementById("line-text"), orb = document.querySelector(".line-orb");
document.documentElement.dataset.contrast = access.contrast ? "more" : "normal";
function draw({ phase = "start", text: words = "", level = 0 } = {}) {
  document.body.dataset.phase = phase;
  if (text.dataset.said !== words) { text.dataset.said = words; text.textContent = words; }
  orb.style.setProperty("--level", String(Math.max(0, Math.min(1, Number(level) || 0))));
}
if (native?.core) {
  if (access.text !== 100) void native.core.invoke("set_text_size", { percent: access.text }).catch(() => {});
  void native.event.listen("dictate-state", event => draw(event.payload)).then(() => native.core.invoke("dictate_hello")).catch(() => {});
}
void startLanguage();
