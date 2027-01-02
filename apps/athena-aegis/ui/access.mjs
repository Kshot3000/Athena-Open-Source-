/**
 * ACCESS-1: text size, captions, contrast and the keyboard.
 *
 * Text size is the webview's own zoom, so every screen grows and lays itself
 * out again as it would in a smaller window. The phone app follows the text
 * size set in Android instead.
 *
 * LARGE-TEXT-1: Android makes the words larger and leaves every box as it is.
 * How much larger is measured here, on a line nobody sees: `--words` is 1.3 at
 * 130 percent, and from 1.2 on the page carries data-words, large or
 * huge, for the few places that need another arrangement then.
 */
export const ACCESS_KEY = "athena.access.v1";
export const TEXT_SIZES = Object.freeze([100, 115, 130, 150, 175, 200]);
const PLAIN = Object.freeze({ text: 100, captions: false, contrast: false });

export function admitAccess(raw) {
  return { text: TEXT_SIZES.includes(raw?.text) ? raw.text : PLAIN.text, captions: raw?.captions === true, contrast: raw?.contrast === true };
}
export function loadAccess(storage) { try { return admitAccess(JSON.parse(storage?.getItem(ACCESS_KEY) ?? "null")); } catch { return { ...PLAIN }; } }
export function saveAccess(settings, storage) { try { storage.setItem(ACCESS_KEY, JSON.stringify(admitAccess(settings))); return true; } catch { return false; } }

/** One step up or down; the ends stay put. */
export const nextSize = (text, step) => TEXT_SIZES[Math.min(TEXT_SIZES.length - 1, Math.max(0, TEXT_SIZES.indexOf(text) + step))] ?? 100;

/** "Make the text bigger", "turn on captions". Whole sentences only. */
export function parseAccessRequest(content) {
  const text = String(content).trim().toLowerCase().replace(/[.!?]+$/, "").replace(/^(?:hey |ok(?:ay)? )?athena,? /, "").replace(/^(?:please |can you |could you )+/, "").replace(/ please$/, "");
  const size = /^(?:make |i need |i want )?(?:the |your )?(?:text|words|letters|writing|font|everything)(?: size)? (?:a (?:bit|little) |much )?(bigger|larger|smaller)$/.exec(text) ?? /^(bigger|larger|smaller) (?:text|words|letters|font)$/.exec(text);
  if (size) return { action: "text", step: size[1] === "smaller" ? -1 : 1 };
  if (/^(?:reset (?:the )?text size|normal text size|(?:make )?the text normal(?: size)?(?: again)?)$/.test(text)) return { action: "text", step: 0 };
  const flip = /^(?:turn|switch) (on|off) (?:the )?(captions|subtitles|high contrast)$/.exec(text) ?? /^(?:turn|switch) (?:the )?(captions|subtitles|high contrast) (on|off)$/.exec(text);
  if (flip) { const [a, b] = [flip[1], flip[2]], on = a === "on" || b === "on"; return { action: /contrast/.test(a + b) ? "contrast" : "captions", on }; }
  const still = /^(?:(turn|switch) (on|off) |(stop|pause|start|resume) )(?:the |your |all (?:the )?|my )?(?:animations?|motion|moving (?:background|things|stuff|picture)|movement)$/.exec(text) ?? /^(turn|switch) (?:the |your |all (?:the )?)?(?:animations?|motion|moving background) (on|off)$/.exec(text);
  if (still) return { action: "motion", on: /^(?:on|start|resume)$/.test(still[3] ?? still[2]) };
  if (/^show (?:me )?(?:captions|subtitles)$/.test(text)) return { action: "captions", on: true };
  const open = /^(?:open|show)(?: me)?(?: the)? (accessibility|keyboard shortcuts|shortcuts)(?: settings| page)?$|^\/accessibility$/.exec(text);
  if (open) return /shortcuts/.test(open[1]) ? { action: "open", page: "keys" } : { action: "open" };
  return null;
}

/** Ctrl with plus, minus or zero, as in a browser. */
export function sizeKey(event) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null;
  if (event.key === "+" || event.key === "=") return 1;
  if (event.key === "-") return -1;
  return event.key === "0" ? 0 : null;
}

/** @param wide the height of a 100 pixel line, as it came out */
export const wordsScale = wide => Math.min(3, Math.max(.5, Math.round(wide) / 100));
function watchWords(html) {
  const line = Object.assign(document.createElement("i"), { textContent: "A" }); line.setAttribute("aria-hidden", "true"); line.setAttribute("translate", "no");
  line.style.cssText = "position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;font:100px/1 sans-serif"; let was = 1; document.body.append(line);
  new ResizeObserver(([{ contentRect }]) => {
    const now = contentRect.height ? wordsScale(contentRect.height) : was; if (Math.abs(now - was) < .02) return; was = now;
    html.style.setProperty("--words", String(now)); if (now >= 1.2) html.dataset.words = now >= 1.45 ? "huge" : "large"; else delete html.dataset.words;
  }).observe(line);
}

export function createAccess(root, host) {
  const ui = Object.fromEntries([...root.querySelectorAll("[data-access]")].map(node => [node.dataset.access, node])), html = document.documentElement;
  const strong = matchMedia("(prefers-contrast: more)");
  let settings = loadAccess(host.storage()), hide = 0; if (!host.zoom) watchWords(html);
  // CONTRAST-APART-1: its rules cost something at every change on the screen, so they are only there when wanted.
  const look = document.querySelector('link[href$="contrast.css"]'), wear = () => { if (look) look.media = html.dataset.contrast === "more" ? "all" : "not all"; };
  new MutationObserver(wear).observe(html, { attributes: true, attributeFilter: ["data-contrast"] });

  function apply() {
    html.dataset.contrast = settings.contrast || strong.matches ? "more" : "normal"; wear();
    if (!settings.captions) caption("");
    void Promise.resolve(host.zoom?.(settings.text)).catch(() => { ui.hint.textContent = "This device would not change the text size."; });
    draw();
  }
  function draw() {
    ui.size.querySelector(`[value="${settings.text}"]`).checked = true;
    ui.sizes.hidden = ui.pages.hidden = ui.keys.hidden = !host.zoom; ui.phone.hidden = !!host.zoom;
    ui.captions.setAttribute("aria-checked", String(settings.captions));
    ui.contrast.setAttribute("aria-checked", String(settings.contrast || strong.matches)); ui.contrast.disabled = strong.matches;
    ui.contrastNote.hidden = !strong.matches;
    ui.motion.setAttribute("aria-checked", String(host.motionHeld()));
  }
  function change(part) { settings = admitAccess({ ...settings, ...part }); if (!saveAccess(settings, host.storage())) host.notify("This device would not save that. It lasts until the app closes."); apply(); }

  /** The words she is saying now, over whatever is open. Empty takes them away. */
  function caption(words) {
    const box = host.captionBox; clearTimeout(hide);
    if (!words || !settings.captions || host.shown?.()) { if (box.matches(":popover-open")) box.hidePopover(); return; }
    box.querySelector("span").textContent = words;
    // Shown anew each time, so it is above a view that opened since.
    if (box.matches(":popover-open")) box.hidePopover();
    box.showPopover();
  }
  /** Say it is over; the last words stay readable for a moment. */
  function captionDone() { clearTimeout(hide); hide = setTimeout(() => caption(""), 1800); }

  /** "look" or "keys". A phone has no page of keys. */
  function turnTo(page) {
    root.dataset.page = host.zoom && page === "keys" ? "keys" : "look"; root.scrollTop = 0;
    ui.pages.querySelector(`[value=${root.dataset.page}]`).checked = true;
  }
  /** What captions look like, for whoever has just switched them on. Words she is saying now are left alone. */
  function sample() {
    if (!settings.captions || host.captionBox.matches(":popover-open")) return;
    caption("My words will appear here."); hide = setTimeout(() => caption(""), 3000);
  }

  ui.pages.addEventListener("change", event => turnTo(event.target.value));
  ui.size.addEventListener("change", event => change({ text: Number(event.target.value) }));
  ui.captions.addEventListener("click", () => { change({ captions: !settings.captions }); sample(); });
  ui.contrast.addEventListener("click", () => change({ contrast: !settings.contrast }));
  ui.motion.addEventListener("click", () => { host.holdMotion(); draw(); });
  ui.close.addEventListener("click", () => root.close());
  strong.addEventListener("change", apply);
  addEventListener("keydown", event => {
    const step = host.zoom ? sizeKey(event) : null;
    if (step === null) return;
    event.preventDefault(); change({ text: step ? nextSize(settings.text, step) : 100 }); host.notify(`Text size ${settings.text}%.`);
  });
  apply();
  return Object.freeze({
    open(page = "look") { if (!root.open) root.showModal(); draw(); turnTo(page); },
    caption, captionDone,
    /** Do what was asked and say what happened. */
    run(request) {
      if (request.action === "open") { this.open(request.page); return request.page === "keys" && host.zoom ? "The keyboard shortcuts are open." : "Text size, captions, contrast and the keyboard shortcuts are open."; }
      if (request.action === "text") {
        if (!host.zoom) return "On a phone I follow the text size in Android: Settings, then Display, then Font size.";
        const before = settings.text; change({ text: request.step ? nextSize(before, request.step) : 100 });
        return before === settings.text ? `The text is already at ${before}%, ${before === 100 ? "its normal size" : "the largest I have"}.` : `The text is at ${settings.text}% now.`;
      }
      if (request.action === "motion") {
        if (host.motionHeld() === request.on) host.holdMotion();
        return request.on ? "Everything moves again." : "Everything on screen stands still now. Say “turn on the animations” to bring it back.";
      }
      change({ [request.action]: request.on });
      return request.action === "captions" ? (request.on ? "Captions are on. My words appear at the bottom whenever I speak." : "Captions are off.") : request.on ? "High contrast is on." : settings.contrast || !strong.matches ? "High contrast is off." : "Your device itself asks for high contrast, so it stays on.";
    },
    /** UNDO-1: as it was before. */
    back(was) { const now = settings; change(was); return now.text !== was.text ? `The text is at ${was.text}% again.` : now.captions !== was.captions ? `Captions are ${was.captions ? "on" : "off"} again.` : `High contrast is ${was.contrast ? "on" : "off"} again.`; },
    get settings() { return settings; },
  });
}
