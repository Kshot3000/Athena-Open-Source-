/**
 * ANYWHERE-1: the bar that opens over another program. It draws what the main
 * window sends and says what the owner did; it asks nothing itself, keeps
 * nothing, and can press only the few native commands of quick_ask.rs.
 */
import { loadAccess } from "./access.mjs";
import { deviceStorage } from "./device-storage.mjs";
import { startLanguage } from "./language.mjs";
import { createRecall, recallInto } from "./ask-again.mjs";
import { isStop } from "./hands-free.mjs";
import { renderMarkdown } from "./markdown.mjs";

const $ = id => document.getElementById(id), native = globalThis.__TAURI__;
const run = (name, args) => native.core.invoke(name, args).catch(() => {});
const tell = (what, words = "") => run("quick_ask_tell", { note: { do: what, words } });
const words = $("quick-words"), body = document.body, access = loadAccess(deviceStorage());
const COPY = /^(?:please )?copy (?:that|it|this|(?:the|your)(?: last)? answer)(?: please)?[.!]?$/i;
// What she is doing, when there is no answer to look at yet.
const DOING = { think: "Thinking…", listening: "I'm listening.", hearing: "I'm listening.", transcribing: "One moment…" };
const PLACE = { rest: "Ask Athena anything", other: "Ask something else", picked: "What should I do with it?" };
let now = { phase: "rest" }, sent = "", high = 0, drawn = null;
// ASK-AGAIN-1: the up arrow brings back what was asked from this bar since it was loaded.
const asked = [], again = createRecall(() => asked);
// BAR-AHEAD-1: what was sent while she was still answering. It waits in the box and
// goes out when she has finished, as in her window. Changed meanwhile, it is a draft again.
let ahead = "";
const AHEAD = "Your next question goes out when she has finished.";
const waits = () => !!ahead && words.value.trim() === ahead;
/** The line under her answer: what waits, what she says about it, or what she is doing. */
function line() { $("quick-note").textContent = waits() && ["think", "write", "wait"].includes(now.phase) ? AHEAD : now.note || (now.text ? "" : DOING[now.ear] ?? DOING[now.phase] ?? ""); }

// The bar stays loaded, so a change of the text size reaches it with what she shows.
let size = 100;
function look({ text, contrast }) {
  document.documentElement.dataset.contrast = contrast ? "more" : "normal";
  if (text !== size) { size = text; void run("set_text_size", { percent: size }); }
}

/** The window is as high as what is in it. While she writes it only grows. */
function fit() {
  words.style.height = "28px"; words.style.height = `${Math.min(140, Math.max(28, words.scrollHeight))}px`;
  const parts = [$("quick-form").offsetHeight, $("quick-picked").hidden ? 0 : $("quick-picked").offsetHeight, $("quick-out").hidden ? 0 : $("quick-inside").offsetHeight + 1, $("quick-foot").hidden ? 0 : $("quick-foot").offsetHeight];
  let height = Math.ceil(parts.reduce((sum, part) => sum + part, 0) * size / 100);
  if (now.phase === "write") height = Math.max(high, Math.ceil(height / 48) * 48);
  if (height !== high) { high = height; void run("quick_ask_size", { height, zoom: size / 100 }); }
}
const busyNow = next => ["think", "write", "wait", "ok"].includes(next.phase);
function draw(next) {
  const before = now, out = $("quick-out"), follow = out.scrollTop + out.clientHeight > out.scrollHeight - 40;
  now = next; if (next.look) look(next.look);
  body.dataset.phase = next.phase; body.toggleAttribute("data-still", !!next.still);
  if (drawn !== `${!!next.plain}${next.text}`) {
    drawn = `${!!next.plain}${next.text}`; const answer = $("quick-answer"); answer.toggleAttribute("data-plain", !!next.plain);
    // The owner's own text, changed: it is shown the way it will stand there.
    if (next.plain) answer.textContent = next.text; else answer.replaceChildren(renderMarkdown(document, next.text ?? "", { onCopy: copy, onLink: url => tell("link", url) }));
  }
  $("quick-picked").hidden = !next.picked || busyNow(next); $("quick-start").textContent = next.picked ?? ""; $("quick-put").hidden = !next.put;
  $("quick-you").textContent = next.you ?? "";
  line();
  const busy = busyNow(next), any = !!(next.you || next.text || $("quick-note").textContent);
  out.hidden = !any; out.setAttribute("aria-busy", String(busy));
  $("quick-foot").hidden = !any || !!next.ear && !next.text; $("quick-copy").hidden = busy || !next.text; $("quick-fresh").hidden = busy;
  $("quick-open").textContent = next.phase === "ok" ? "Look at it in Athena" : "Open in Athena"; $("quick-open").classList.toggle("primary", next.phase === "ok");
  $("quick-stop").hidden = !busy;
  $("quick-talk").hidden = !next.canTalk || busy; $("quick-talk").setAttribute("aria-pressed", String(!!next.ear)); $("quick-talk").textContent = next.ear ? "Stop listening" : "Talk";
  words.placeholder = any ? PLACE.other : next.picked ? PLACE.picked : PLACE.rest;
  // Not taken: the words go back where they can be changed.
  if (next.refused && sent && !words.value) words.value = sent;
  if (next.refused || next.phase === "done") sent = "";
  typed();
  if (next.phase === "write" && follow) out.scrollTop = out.scrollHeight; else if (before.phase !== next.phase && next.phase === "think") out.scrollTop = 0;
  // Her turn has ended: what waited goes out now.
  if (!busy && ahead) { if (waits()) setTimeout(() => { if (waits()) ask(); else ahead = ""; }); else ahead = ""; }
}
function typed() { if (ahead && !waits()) { ahead = ""; line(); } $("quick-send").hidden = !words.value.trim() || !$("quick-stop").hidden; fit(); }
async function copy(text, button = $("quick-copy")) {
  try { await navigator.clipboard.writeText(text); const label = button.textContent; button.textContent = "Copied"; setTimeout(() => { button.textContent = label; }, 1400); }
  catch { $("quick-note").textContent = "This device did not allow copying to the clipboard."; fit(); }
}
function ask(text = words.value.trim(), what = "ask") {
  if (!text) return;
  if (!$("quick-stop").hidden) {
    // She is still answering. "Stop" is meant for that answer; anything else waits for its turn.
    if (what !== "ask" || now.phase === "ok") return;
    if (isStop(text)) { ahead = ""; words.value = ""; typed(); return void tell("stop"); }
    ahead = text; line(); const out = $("quick-out"); fit(); out.scrollTop = out.scrollHeight; return;
  }
  ahead = ""; words.value = "";
  if (now.text && COPY.test(text)) { typed(); return void copy(now.text); }
  if (what === "ask" && asked.at(-1) !== text) asked.push(text);
  sent = what === "ask" ? text : ""; void tell(what, text); draw({ ...now, phase: "think", you: text, text: "", note: "", refused: false, picked: "", put: false });
}
const close = () => run("quick_ask_hide", { back: true });

$("quick-form").addEventListener("submit", event => { event.preventDefault(); ask(); });
words.addEventListener("input", typed);
words.addEventListener("keydown", event => { if (recallInto(again, event, words)) return; if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); ask(); } });
addEventListener("keydown", event => { if (event.key === "Escape" && !event.isComposing) { event.preventDefault(); void close(); } });
for (const button of document.querySelectorAll("[data-do]")) button.addEventListener("click", () => ask(button.textContent, button.dataset.do));
$("quick-drop").addEventListener("click", () => { void tell("unselect"); words.focus(); });
$("quick-put").addEventListener("click", () => tell("put"));
$("quick-talk").addEventListener("click", () => tell("talk"));
$("quick-stop").addEventListener("click", () => tell("stop"));
$("quick-fresh").addEventListener("click", () => { words.value = ""; void tell("fresh"); words.focus(); });
$("quick-copy").addEventListener("click", () => copy(now.text ?? ""));
$("quick-open").addEventListener("click", () => run("quick_ask_open"));
$("quick-close").addEventListener("click", close);
// Nothing asked and the owner has gone back to work: it goes away by itself.
// With an answer it stays, to be read beside the other program.
addEventListener("blur", () => setTimeout(() => { if (!document.hasFocus() && now.phase === "rest" && !now.ear && !words.value.trim()) void run("quick_ask_hide", { back: false }); }, 150));
addEventListener("focus", () => words.focus());

if (native?.core) {
  look(access);
  void Promise.all([
    native.event.listen("quick-ask-state", event => draw(event.payload)),
    native.event.listen("quick-ask-shown", () => { words.focus(); words.select(); }),
  ]).then(() => tell("hello"));
}
void startLanguage();
words.focus(); fit();
// Another language, or a font that has just loaded, is a little higher.
new ResizeObserver(fit).observe($("quick-inside"));
void document.fonts?.ready.then(fit);
