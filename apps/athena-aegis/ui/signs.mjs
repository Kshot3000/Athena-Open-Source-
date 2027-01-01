/**
 * SIGNS-3D-1: the small 3D thing that stands for a tool, a setting or a kind of work in a list (release/abilities, `set_*`).
 * What has none keeps its thin line from assets/olympus.
 */
export const SIGNS = new Set((
  "about access addons anywhere atom backup beats bills body books calendar cards chats checker chess coding collage cook crossword " +
  "dictate draw explore family files flash float folders graphics graphs guess habits hands home hum instruments invoice jigsaw jobs " +
  "kids language law lessons license links list lists mail map markets meeting memory metronome models molecules motion movie near " +
  "now offline pace password pc pdf permissions photos physics places poster practice price privacy profiles programs prompter pulse " +
  "qr read readiness reasoning recorder reminders reps resume room roomplan scan scores search settings sheet sites skies skills sky " +
  "solar solitaire songbook sounds sports stay stock studio sudoku track translate tuner updates voice voices wake wallcal watch " +
  "water wheel wiki words workout workshop world write writer"
).split(" "));
const SAME = Object.freeze({ sessions: "chats", "new-session": "chats", document: "read", mic: "wake", music: "sounds", recording: "motion", web: "language", weather: "skies" });

/** The picture as CSS writes it. `name` is the name of the line, with or without "app-". */
export function signUrl(name) {
  const plain = String(name).replace(/^app-/, ""), own = SAME[plain] ?? plain;
  return SIGNS.has(own) ? `url(./assets/signs/${own}.webp)` : `url(./assets/olympus/app-${plain}.svg)`;
}
/** Turns an empty element into the sign. Its size is the page's own. */
export function dressSign(node, name) {
  const icon = signUrl(name); node.classList.toggle("oly-sign", icon.includes("/signs/")); node.style.setProperty("--icon", icon); node.setAttribute("aria-hidden", "true"); return node;
}
