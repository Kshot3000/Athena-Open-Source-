/**
 * HER-VOICES-1: the voices she can speak in. All of them are Kokoro-82M, and
 * all are in the voice file she already has, so picking one downloads nothing.
 * src-tauri/src/speech_out.rs has the same names (SPEAKERS) and falls back to
 * Isabella for any other. What stands beside a name was measured or is stated
 * by Kokoro's makers: the accent, a lower pitch, Nicole's near whisper.
 */
import { RegExp } from "./kept-pattern.mjs";
export const HERS = "bf_isabella";
const voice = (id, name, line) => Object.freeze({ id, name, line });
export const VOICES = Object.freeze([
  voice(HERS, "Isabella", "British. The voice she started with"),
  voice("bf_emma", "Emma", "British, a little lower"),
  voice("af_heart", "Heart", "American"),
  voice("af_bella", "Bella", "American"),
  voice("af_sarah", "Sarah", "American"),
  voice("af_aoede", "Aoede", "American, a little lower"),
  voice("af_kore", "Kore", "American, the lowest"),
  voice("af_nicole", "Nicole", "American, slow and almost a whisper"),
]);
/** A stored or asked-for voice, or Isabella. */
export const voiceOf = id => VOICES.find(each => each.id === id) ?? VOICES[0];

const LEAD = "(?:(?:hey|ok|okay|hi)[, ]+)?(?:athena[,:]? +)?(?:(?:can|could|would|will) you )?(?:please |just )*(?:i want you to |i'd like you to |i want to |let me )?(?:please )?";
const TAIL = "(?:,? (?:please|now|again|for me|athena|thanks|from now on|instead))*";
const whole = words => new RegExp(`^${LEAD}(?:${words})${TAIL}$`, "iu");
const NAMES = VOICES.map(({ name }) => name).join("|"), TAKE = "(?:use|try|take|pick|choose|get|give me|switch(?: back)? to|change(?: back)? to|go back to|(?:change|switch|set) (?:your|her|the) voice(?: back)? to)", SAY = "(?:speak|talk|answer|read)(?: to me)?(?: (?:in|with|as|like|using))?";
const NAMED = [whole(`(?:${TAKE}|${SAY}) (?:the |your )?(${NAMES})(?:'s)?(?: voice)`), whole(`(?:${SAY}|(?:change|switch|set) (?:your|her|the) voice(?: back)? to|sound like) (?:the )?(${NAMES})`)];
const ACCENT = [whole(`(?:${TAKE}|${SAY}|sound|have|be) (?:an? |the |your |more )?(british|english|american)(?: (?:voice|accent|woman))?`), whole("(?:an? )?(british|american) (?:voice|accent)")];
const OWN = whole(`(?:${TAKE}|${SAY}) (?:your |the )?(?:own|old|first|original|normal|usual|default) (?:voice|one)`);
const NOT_HERS = whole(`(?:(?:${TAKE}|have) (?:an? |some )?(?:male|man's|boy's|child's|robot|robotic)(?: \\p{L}+)? voice|(?:can you )?sound like an? (?:man|robot|child|boy))`);
/** "Speak with Emma's voice", "use an American accent": { set: "voice", to }, or null. `text` is already tidy. */
export function parseVoiceAsk(text) {
  for (const form of NAMED) { const said = form.exec(text); if (said) return { set: "voice", to: VOICES.find(({ name }) => name.toLowerCase() === said[1].toLowerCase()).id }; }
  if (OWN.test(text)) return { set: "voice", to: HERS };
  for (const form of ACCENT) {
    const said = form.exec(text);
    // "Speak English" asks for the language, and "use English" too.
    if (said && (said[1].toLowerCase() !== "english" || /accent/i.test(text))) return { set: "voice", to: /american/i.test(said[1]) ? "af_heart" : HERS };
  }
  return NOT_HERS.test(text) ? { set: "voice", to: "none" } : null;
}

/** The page where one is picked. `host`: { current(), choose(id) }; choosing also says a line in it. */
export function createVoicesPage(root, host) {
  const part = Object.fromEntries([...root.querySelectorAll("[data-voices]")].map(node => [node.dataset.voices, node]));
  const draw = () => {
    const chosen = host.current();
    part.list.replaceChildren(...VOICES.map(({ id, name, line }) => {
      const label = document.createElement("label"), pick = document.createElement("input"), words = document.createElement("span"), title = document.createElement("strong"), about = document.createElement("small");
      pick.type = "radio"; pick.name = "athena-voice"; pick.value = id; pick.checked = id === chosen;
      title.textContent = name; title.translate = false; about.textContent = line; words.append(title, about);
      // Pressed again, the chosen one is heard again.
      pick.addEventListener("click", () => host.choose(id));
      label.append(pick, words); return label;
    }));
  };
  part.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => host.hush());
  return Object.freeze({ open() { draw(); if (!root.open) root.showModal(); }, draw });
}
