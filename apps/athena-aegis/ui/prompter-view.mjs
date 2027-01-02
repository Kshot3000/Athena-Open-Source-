/**
 * PROMPTER-1: the page. First the words, then the same words large on a dark
 * window, rolling up past a golden mark at the pace somebody speaks. While they
 * roll everything else goes out of sight; a tap, a key or the mouse brings it back.
 */
import { MOST_LETTERS, PACE, SIZES, clockText, createPrompter, linesOf, secondsFor, tidyScript, wordsIn } from "./prompter-logic.mjs";
import { hearPrompter } from "./prompter-source.mjs";
import { setWords } from "./language.mjs";
import { plainTrouble } from "./trouble.mjs";

const MARK = .3, QUIET_AFTER = 2600, EXAMPLE = "Good evening, everybody.\n\nThank you for coming. [Smile, look around]\n\nI only have a few words, so the soup will still be hot.\n\nTonight is about the people in this room: the ones who drove for hours, the ones who cooked, and the ones who will do the dishes.\n\n[Raise your glass]\n\nTo all of you. Cheers!";
/**
 * @param host.storage where the words are kept  @param host.last() what "that" is, or ""
 * @param host.read(file) the words of a file  @param host.quiet() ends talking with her, so she does not answer the speech
 */
export function createPrompterView(root, host) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-prm]")].map(node => [node.dataset.prm, node])), prompter = createPrompter({ storage: host.storage }), words = host.translate ?? (text => text);
  // at: how far the words have rolled, in dots, of `long`. spoken: the seconds it has rolled since the top.
  let at = 0, long = 1, line = 0, many = 0, rolling = false, counting = 0, frame = 0, last = 0, spoken = 0, ended = false, lock = null, rest = 0, saving = 0, reading = 0, drag = null;
  const rolls = () => root.dataset.page === "roll", total = () => Math.max(1, secondsFor(many, prompter.pace));

  /* ---- the words ---- */
  function count() {
    const spokenWords = wordsIn(ui.words.value), empty = !ui.words.value.trim(); ui.start.disabled = !spokenWords; ui.example.hidden = !empty; ui.clear.hidden = empty; ui.back.hidden = !prompter.before; ui.last.hidden = !host.last?.();
    setWords(ui.long, spokenWords ? `${spokenWords === 1 ? "1 word" : `${spokenWords} words`}, about ${clockText(secondsFor(spokenWords, prompter.pace))} to say` : "Words in [square brackets] are notes for you: shown, not counted"); root.toggleAttribute("data-empty", empty);
  }
  function pace() { for (const node of [ui.pace, ui.rollpace]) setWords(node, `${prompter.pace} words a minute`); for (const node of [ui.slower, ui.rollslower]) node.disabled = prompter.pace <= PACE.least; for (const node of [ui.faster, ui.rollfaster]) node.disabled = prompter.pace >= PACE.most; }
  function save() { window.clearTimeout(saving); saving = 0; if (!prompter.write(ui.words.value)) say("There is no room left on this device to keep these words. They stay here until you close the page."); }
  const say = (text = "") => setWords(ui.said, text);
  function put(text, told = "") {
    if (saving) save(); if (!prompter.put(text)) return false; ui.words.value = prompter.text; ui.words.scrollTop = 0; say(text.length > MOST_LETTERS ? "This is very long. Only the first part fits here." : told); count(); return true;
  }
  function edit() { halt(); root.dataset.page = "write"; ui.write.hidden = false; ui.roll.hidden = true; root.removeAttribute("data-quiet"); count(); pace(); }
  async function take(file) {
    if (!file) return; const mine = ++reading; say("Reading the file…");
    try { const text = await host.read(file); if (mine === reading && !put(text, file.name)) say("There is no text in this file."); }
    catch (error) { if (mine === reading) say(plainTrouble(error)); }
  }

  /* ---- rolling ---- */
  function draw() {
    ui.text.style.transform = `translate3d(0,${(-at).toFixed(2)}px,0)`; const done = at / long; ui.far.value = String(Math.round(done * 1000)); ui.far.style.setProperty("--full", `${done * 100}%`);
    const left = clockText(total() * (1 - done)); if (ui.left.dataset.shown !== left) { ui.left.dataset.shown = left; setWords(ui.left, `Time left: ${left}`); ui.far.setAttribute("aria-valuetext", words(`Time left: ${left}`)); }
  }
  /** The window or the letters have another size: the same words stay at the mark. */
  function measure() {
    if (!rolls()) return; const wide = ui.stage.clientWidth, tall = ui.stage.clientHeight; if (!wide || !tall) return; const part = at / long;
    const size = Math.min(tall * .26, wide * .15, Math.min(84, Math.max(34, 26 + wide * .032)) * SIZES[prompter.size]); ui.text.style.fontSize = `calc(${size.toFixed(1)}px/var(--words,1))`; ui.stage.style.setProperty("--prm-mark", `${MARK * 100}%`);
    line = size * 1.36; ui.stage.style.setProperty("--prm-line", `${line.toFixed(1)}px`); long = Math.max(line, ui.text.offsetHeight); at = part * long; draw();
  }
  const move = to => { at = Math.min(long, Math.max(0, to)); if (at < long) ended = false; draw(); };
  function show() {
    setWords(ui.play, rolling || counting ? "Pause" : ended ? "Once more" : "Roll"); root.toggleAttribute("data-rolling", rolling); ui.stage.style.transform = prompter.mirror ? "scaleX(-1)" : ""; ui.mirror.setAttribute("aria-pressed", String(prompter.mirror)); ui.less.disabled = prompter.size <= 0; ui.more.disabled = prompter.size >= SIZES.length - 1; pace();
    ui.count.hidden = !counting; if (counting) ui.count.textContent = String(counting); setWords(ui.told, ended ? `You talked for ${clockText(spoken)}.` : "");
  }
  /** Everything but the words goes away once nobody has touched anything for a while. */
  function wake() { root.removeAttribute("data-quiet"); window.clearTimeout(rest); if (rolling) rest = window.setTimeout(() => { if (rolling) root.setAttribute("data-quiet", ""); }, QUIET_AFTER); }
  function halt() { rolling = false; counting = 0; window.clearTimeout(tick.wait); window.cancelAnimationFrame(frame); void lock?.release(); lock = null; if (rolls()) { show(); wake(); } }
  function step(now) {
    if (!rolling) return; const gone = Math.min(.25, Math.max(0, (now - last) / 1000)); last = now; if (!drag?.moved) { spoken += gone; at = Math.min(long, at + gone * long / total()); draw(); }
    if (at >= long) { ended = true; return halt(); } frame = window.requestAnimationFrame(step);
  }
  function run() {
    rolling = true; counting = 0; show(); wake(); last = window.performance.now(); frame = window.requestAnimationFrame(step);
    void window.navigator.wakeLock?.request("screen").then(got => { if (rolling && !lock) lock = got; else void got.release(); }, () => {});
  }
  function tick() { counting--; if (counting > 0) { show(); tick.wait = window.setTimeout(tick, 1000); } else run(); }
  /** From the top there are three seconds to look up; in the middle it goes on at once. */
  function go() { if (rolling || counting) return; if (ended) move(0); host.quiet(); if (at < 1) { spoken = 0; counting = 3; show(); wake(); tick.wait = window.setTimeout(tick, 1000); } else run(); }
  const toggle = () => { if (rolling || counting) halt(); else go(); };
  function top() { halt(); spoken = 0; move(0); show(); }
  /** One line of the script on or back. */
  function jump(by) {
    const tops = [...ui.text.children].map(node => node.offsetTop); if (by > 0) move(tops.find(y => y > at + 2) ?? long); else move(tops.findLast(y => y < at - line * .5) ?? 0); show();
  }
  function begin() {
    save(); const lines = linesOf(prompter.text); many = wordsIn(prompter.text); if (!many) return count();
    ui.text.replaceChildren(...lines.map(({ parts, breath }) => { const node = document.createElement("p"); node.dir = "auto"; if (breath) node.className = "prm-breath"; node.append(...parts.map(({ text, cue }) => { if (!cue) return text; const note = document.createElement("i"); note.textContent = text; return note; })); return node; }));
    root.dataset.page = "roll"; ui.write.hidden = true; ui.roll.hidden = false; at = 0; ended = false; spoken = 0; measure(); show(); ui.play.focus({ preventScroll: true }); go();
  }
  const setPace = by => { prompter.set({ pace: prompter.pace + by * PACE.step }); pace(); if (rolls()) draw(); else count(); }, setSize = by => { prompter.set({ size: prompter.size + by }); measure(); show(); };

  // The field is not to be translated, for the words in it are the owner's. What stands in it while it is empty is.
  ui.words.placeholder = words("Paste or type your words here"); ui.words.maxLength = MOST_LETTERS; ui.words.addEventListener("input", () => { reading++; count(); say(); window.clearTimeout(saving); saving = window.setTimeout(save, 500); });
  ui.start.addEventListener("click", begin); ui.example.addEventListener("click", () => { put(EXAMPLE.split("\n\n").map(line => words(line)).join("\n\n")); ui.start.focus({ preventScroll: true }); });
  ui.last.addEventListener("click", () => { if (!put(host.last())) say("There is nothing of hers to take yet."); }); ui.open.addEventListener("click", () => ui.file.click()); ui.file.addEventListener("change", () => { void take(ui.file.files[0]); ui.file.value = ""; });
  ui.clear.addEventListener("click", () => { window.clearTimeout(saving); saving = 0; prompter.write(ui.words.value); prompter.clear(); ui.words.value = ""; say(); count(); ui.words.focus(); });
  ui.back.addEventListener("click", () => { if (saving) save(); if (prompter.bringBack()) { ui.words.value = prompter.text; say(); count(); } });
  for (const [node, by] of [[ui.slower, -1], [ui.faster, 1], [ui.rollslower, -1], [ui.rollfaster, 1]]) node.addEventListener("click", () => setPace(by));
  ui.less.addEventListener("click", () => setSize(-1)); ui.more.addEventListener("click", () => setSize(1)); ui.mirror.addEventListener("click", () => { prompter.set({ mirror: !prompter.mirror }); show(); });
  ui.play.addEventListener("click", toggle); ui.top.addEventListener("click", top); ui.edit.addEventListener("click", () => { edit(); ui.start.focus({ preventScroll: true }); }); ui.far.addEventListener("input", () => { move(Number(ui.far.value) / 1000 * long); show(); });
  // A finger or the wheel moves the words by hand; a tap stops them and lets them go on.
  ui.stage.addEventListener("pointerdown", event => { if (event.button) return; drag = { y: event.clientY, from: at, moved: false }; ui.stage.setPointerCapture?.(event.pointerId); });
  ui.stage.addEventListener("pointermove", event => { if (!drag) return; const by = event.clientY - drag.y; if (!drag.moved && Math.abs(by) < 8) return; drag.moved = true; move(drag.from - by); });
  ui.stage.addEventListener("pointerup", () => { const tap = drag && !drag.moved; drag = null; if (tap) toggle(); else show(); }); ui.stage.addEventListener("pointercancel", () => { drag = null; });
  ui.stage.addEventListener("wheel", event => { event.preventDefault(); move(at + event.deltaY * (event.deltaMode === 1 ? 24 : 1)); show(); }, { passive: false });
  root.addEventListener("pointermove", event => { if (rolls() && (event.movementX || event.movementY)) wake(); }); ui.roll.addEventListener("focusin", wake);
  const KEYS = { " ": toggle, k: toggle, ArrowUp: () => setPace(1), ArrowDown: () => setPace(-1), ArrowLeft: () => jump(-1), ArrowRight: () => jump(1), PageUp: () => jump(-1), PageDown: () => jump(1), Home: top, "+": () => setSize(1), "=": () => setSize(1), "-": () => setSize(-1), m: () => ui.mirror.click() };
  root.addEventListener("keydown", event => {
    if (!rolls() || event.ctrlKey || event.metaKey || event.altKey) return; const act = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key]; wake();
    // The slider has its own arrows, and a button is pressed by the space bar.
    if (!act || event.target === ui.far && /^(?:Arrow|Page|Home)/.test(event.key) || event.key === " " && event.target.closest("button") && event.target !== ui.play) return; event.preventDefault(); act();
  });
  // Escape goes back to the words first, and only then out.
  root.addEventListener("cancel", event => { if (!rolls()) return; event.preventDefault(); event.stopImmediatePropagation(); edit(); ui.start.focus({ preventScroll: true }); }, { capture: true });
  root.addEventListener("close", () => { if (root.open) return; if (saving) save(); reading++; edit(); }); ui.close.addEventListener("click", () => root.close());
  document.addEventListener("visibilitychange", () => { if (document.hidden) { if (saving) save(); if (rolling || counting) halt(); } }); window.addEventListener("resize", measure); new window.ResizeObserver(measure).observe(ui.stage);

  return Object.freeze({
    get isOpen() { return root.open; }, get rolling() { return rolling || counting > 0; }, get text() { return prompter.text; }, get pace() { return prompter.pace; },
    /** STAGE-TALK-1: the line at the mark, once it has rolled a little. */
    get where() { if (!rolls() || at < line) return ""; const node = [...ui.text.children].findLast(each => each.offsetTop <= at + line); return (node?.textContent ?? "").split(/\s+/).slice(0, 10).join(" "); },
    get mirror() { return prompter.mirror; }, adjust({ size = 0, mirror = false }) { if (size) prompter.set({ size: prompter.size + size }); if (mirror) prompter.set({ mirror: !prompter.mirror }); if (rolls()) { measure(); show(); } },
    setTo(pace_) { prompter.set({ pace: pace_ }); pace(); if (rolls()) draw(); else count(); },
    /** @param wish {text} words to put there */
    open(wish = {}) { edit(); say(); if (wish.text) put(wish.text); else ui.words.value = prompter.text; count(); if (!root.open) root.showModal(); (ui.start.disabled ? window.matchMedia("(pointer:coarse)").matches ? root.querySelector("h2") : ui.words : ui.start).focus({ preventScroll: true }); },
    takesStop: text => (rolling || counting > 0) && hearPrompter(text)?.do === "stop",
    /** Words spoken while the page is open. @returns whether they were for it */
    hear(text) {
      const wish = root.open ? hearPrompter(text) : null; if (!wish || wish.do === "stop" && !rolling && !counting) return false; if (!rolls()) { if (wish.pace) setPace(wish.pace); else if (wish.do !== "go" || ui.start.disabled) return false; else begin(); return true; }
      if (wish.pace) setPace(wish.pace * 2); else if (wish.size) setSize(wish.size); else if (wish.jump) jump(wish.jump); else if (wish.do === "stop") halt(); else { if (wish.do === "top") top(); go(); } wake(); return true;
    },
    forget() { prompter.forget(); reading++; window.clearTimeout(saving); saving = 0; ui.words.value = ""; edit(); },
  });
}
