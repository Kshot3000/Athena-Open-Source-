/**
 * PASSWORD-REAL-1: what was said about passwords is done here. The wish behind
 * the one on the page is kept beside her answer, never the password.
 */
import { LENGTHS, fit } from "./password-make.mjs";
import { parsePasswordNext } from "./page-next.mjs";
import { passwordReal } from "./password-real.mjs";

const SIZE = { words: "{} words", characters: "{} characters", pin: "{} digits" }, GONE = "The page was closed, and it forgot that password. Say “another one” for a new one.";
/** What is different now, for "shorter" and "another one". */
export function changedTo(was = {}, wish = {}) {
  const kind = wish.kind ?? "words", before = was.kind ?? "words", size = of => fit(of.kind ?? "words", of.length ?? LENGTHS[of.kind ?? "words"][2]), now = size(wish), long = SIZE[kind].replace("{}", now);
  if (kind !== before) return kind === "pin" ? `Here is a PIN instead, with ${long}.` : kind === "words" ? `Here is one of ${long}, which is easier to remember.` : `Here is one of ${long}${wish.signs === false ? ", letters and numbers only" : ""}.`;
  if (kind === "characters" && (was.signs ?? true) !== (wish.signs ?? true)) return wish.signs === false ? "Here is one with letters and numbers only." : "Here is one with signs too.";
  if (wish.length !== was.length && now === size(was)) return now === LENGTHS[kind][0] ? `Shorter than ${long} would not be safe. Here is another one.` : `${long[0].toUpperCase()}${long.slice(1)} is the most I make. Here is another one.`;
  return now > size(was) ? `Here is a longer one, with ${long}.` : now < size(was) ? `Here is a shorter one, with ${long}.` : "Here is another one.";
}

/** @param app {answerLocally, view, lately: WeakMap of her messages to {last, judge}} */
export function passwordTalking({ answerLocally, view, lately }) {
  let latest = null;
  /** "Longer and without symbols": one after the other, and only if each is read. */
  const both = (text, last) => { const parts = String(text).split(/,? (?:and|but|also|with(?=out\b))(?: also)? |, /i).filter(Boolean); let now = last; if (parts.length < 2 || parts.length > 3) return null; for (const part of parts) { const step = passwordReal(part, { last: now })?.wish ?? parsePasswordNext(part, now); if (!step || step.copy) return null; now = { ...step, ...(step.kind === now.kind && step.length === undefined ? { length: now.length } : {}) }; } return now; };
  return {
    /** @returns {Promise<boolean>} whether it was about a password */
    async hear(content, said, chat, options) {
      if (!chat) return false; const was = lately.get(chat.messages.at(-1)) ?? (view.isOpen && latest ? { last: latest } : {}), older = was.last ? parsePasswordNext(content, was.last) ?? parsePasswordNext(said, was.last) ?? both(content, was.last) : null;
      let hit = passwordReal(content, was) ?? passwordReal(said, was); if (!hit && older && !older.copy) { const wish = { ...older }; if (wish.length !== undefined) wish.length = fit(wish.kind, wish.length); hit = { wish, text: `${changedTo(was.last, older)} It is on the page.` }; }
      if (!hit) return false;
      const answer = (text, last = was.last) => { const kept = !hit.hide ? content : content.includes(hit.hide) ? content.replaceAll(hit.hide, () => "••••••") : "Is •••••• a good password?"; answerLocally(chat, kept, text, "password", options); lately.set(chat.messages.at(-1), { last, judge: !!hit.judge }); latest = last; return true; };
      if (hit.copy) return answer(view.isOpen ? await view.copy() ? "Copied. Paste it where you need it, then keep it somewhere safe." : "This device did not allow copying. Select it on the page and copy it by hand." : GONE);
      if (hit.back) return answer(view.isOpen && view.before() ? "The one before is back on the page." : view.isOpen ? "There is none before it on the page." : GONE);
      if (hit.wifi) { const pin = was.last?.kind === "pin"; return answer(!pin && view.isOpen && view.toWifi() ? "The password is in the wifi code now. Type the name of your network there, and the code is ready for your guests." : pin ? "A wifi code needs a password, and this is a PIN. Say “make a wifi password”." : GONE); }
      answer(hit.text, hit.wish ?? was.last); if (hit.wish) view.open(hit.wish); return true;
    },
  };
}
