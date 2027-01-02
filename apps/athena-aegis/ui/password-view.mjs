/**
 * STRONG-PASSWORD-1: the page with a new password on it. Every change of what
 * it should be draws another. Nothing here is stored or sent; closing the page
 * forgets it all.
 */
import { LENGTHS, fit, makePassword, strength } from "./password-make.mjs";

const COUNTS = { words: "{} words", characters: "{} characters", pin: "{} digits" };

/**
 * @param host.copy(text) resolves to whether it is on the clipboard
 * @param host.wifi(password) opens the wifi QR code with it
 * @param host.locale how numbers are written
 */
export function createPasswordView(root, host, { words = () => import("./password-words.mjs").then(list => list.WORDS), random = globalThis.crypto } = {}) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-pass]")].map(node => [node.dataset.pass, node]));
  const tabs = [...root.querySelectorAll("[data-pass-kind]")], checks = [...root.querySelectorAll("[data-pass-with]")];
  const usual = () => ({ kind: "words", number: true, signs: true, alike: false, lengths: Object.fromEntries(Object.entries(LENGTHS).map(([kind, [, , length]]) => [kind, length])) });
  let want = usual(), list = null, now = null, before = null, wifi = false, saying = 0, asked = 0;

  function say(text, tone = "") { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text) saying = setTimeout(() => say(""), 9000); }
  /** Digits and signs in their own colours, so a 0 is no O. A line breaks only after a hyphen, or between groups of four. */
  function letters(text) {
    const parts = now.kind === "words" ? text.split(/(?<=-)/) : text.match(now.kind === "pin" ? /.+/g : /.{1,4}/gs);
    return parts.map(part => {
      const group = document.createElement("span"); group.className = "pass-part";
      for (const [run] of part.matchAll(/\d+|\p{L}+|[^\p{L}\d]+/gu)) { const span = document.createElement("span"); span.textContent = run; span.className = /\d/.test(run) ? "pass-digit" : /\p{L}/u.test(run) ? "" : "pass-sign"; group.append(span); }
      return group;
    });
  }
  function render() {
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.passKind === want.kind));
    for (const check of checks) { check.checked = want[check.dataset.passWith]; check.closest("label").hidden = check.dataset.passFor !== want.kind; }
    const [least, most] = LENGTHS[want.kind], length = want.lengths[want.kind], count = COUNTS[want.kind].replace("{}", length);
    ui.length.min = least; ui.length.max = most; ui.length.value = length; ui.length.style.setProperty("--full", `${(length - least) / (most - least) * 100}%`); ui.length.setAttribute("aria-valuetext", count); ui.count.textContent = count;
    ui.card.hidden = ui.acts.hidden = !now; if (!now) return;
    const { level, name, text, n } = strength(now.kind, now.bits);
    ui.text.replaceChildren(...letters(now.text)); ui.text.dataset.long = String(now.text.length > 34);
    ui.card.dataset.level = now.kind === "pin" ? "pin" : level; ui.meter.dataset.level = level; ui.meter.hidden = now.kind === "pin"; ui.name.textContent = name; ui.holds.textContent = text.replace("{}", () => n.toLocaleString(host.locale));
    ui.back.hidden = !before; ui.wifi.hidden = !wifi || now.kind === "pin";
  }
  async function another(keep = true) {
    const turn = ++asked;
    if (want.kind === "words" && !list) try { list = await words(); } catch { if (turn === asked && root.open) { want.kind = "characters"; say("The list of words did not load. Here are random characters.", "error"); return another(keep); } return; }
    if (turn !== asked || !root.open) return;
    const made = makePassword({ ...want, length: want.lengths[want.kind] }, list ?? [], random);
    before = keep ? now : null; now = { ...made, kind: want.kind, want: { ...want, lengths: { ...want.lengths } } }; render();
  }
  function choose(kind) { if (kind === want.kind) return; want.kind = kind; say(""); void another(false); }

  for (const tab of tabs) tab.addEventListener("click", () => choose(tab.dataset.passKind));
  for (const check of checks) check.addEventListener("change", () => { want[check.dataset.passWith] = check.checked; say(""); void another(false); });
  ui.length.addEventListener("input", () => { want.lengths[want.kind] = fit(want.kind, Number(ui.length.value)); say(""); void another(false); });
  ui.another.addEventListener("click", () => { say(""); void another(); });
  // The one that was liked a moment ago: pressing again goes forth.
  ui.back.addEventListener("click", () => { if (before) { [now, before] = [before, now]; want = { ...now.want, lengths: { ...now.want.lengths } }; say(""); render(); } });
  ui.copy.addEventListener("click", async () => {
    if (!now) return; const text = now.text, done = await host.copy(text); if (now?.text !== text) return;
    say(done ? "Copied. Paste it where you need it, then keep it somewhere safe." : "This device did not allow copying. Select it and copy it by hand.", done ? "" : "error");
  });
  ui.wifi.addEventListener("click", () => { const text = now?.text; if (!text) return; root.close(); host.wifi(text); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { asked++; want = usual(); now = before = null; wifi = false; ui.text.replaceChildren(); say(""); });

  return {
    get isOpen() { return root.open; },
    /** PASSWORD-REAL-1: said instead of pressed. @returns {Promise<boolean>|boolean} whether there was one to do it with */
    async copy() { if (!now || !root.open) return false; const done = await host.copy(now.text); if (done) say("Copied. Paste it where you need it, then keep it somewhere safe."); return done; },
    toWifi() { if (!now || !root.open || now.kind === "pin") return false; ui.wifi.click(); return true; }, before() { if (!before || !root.open) return false; ui.back.click(); return true; },
    /** @param wish {kind, length, signs, wifi} from parsePasswordRequest; an open page keeps what it does not name */
    open(wish = {}) {
      if (wish.kind) want.kind = wish.kind;
      if (wish.length !== undefined) want.lengths[want.kind] = fit(want.kind, wish.length);
      if (wish.signs !== undefined) want.signs = wish.signs; if (wish.number !== undefined) want.number = wish.number;
      wifi ||= !!wish.wifi; say(""); render(); const there = root.open && !!now; if (!there) root.open || root.showModal(); void another(there);
    },
  };
}
