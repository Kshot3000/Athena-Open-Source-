/**
 * DICTATE-1: the line that shows she is listening. It draws what the main window
 * sends, and nothing in it can be pressed: a click goes to what is under it.
 */
import { startLanguage } from "./language.mjs";

const native = globalThis.__TAURI__, text = document.getElementById("line-text"), orb = document.querySelector(".line-orb");
let shown = 100;
function draw({ phase = "start", text: words = "", level = 0, size = 100, contrast = false } = {}) {
  if (size !== shown) { shown = size; void native.core.invoke("set_text_size", { percent: size }).catch(() => {}); }
  document.documentElement.dataset.contrast = contrast ? "more" : "normal";
  document.body.dataset.phase = phase;
  if (text.dataset.said !== words) { text.dataset.said = words; text.textContent = words; }
  orb.style.setProperty("--level", String(Math.max(0, Math.min(1, Number(level) || 0))));
}
if (native?.core) {
  // The window is shown once this is drawn. What came while the page was loading is asked for.
  let told = false;
  void native.event.listen("dictate-state", event => { told = true; draw(event.payload); }).then(() => native.core.invoke("dictate_hello"))
    .then(state => { if (state && !told) draw(state); return native.core.invoke("dictate_drawn"); }).catch(() => {});
}
void startLanguage();
