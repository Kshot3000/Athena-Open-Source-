/**
 * SIGNS-3D-1: the small 3D thing that stands for a tool, a setting or a kind of work in a list (release/abilities, `set_*`).
 * What has none keeps its thin line from assets/olympus.
 */
export const SIGNS = new Set((
  "about access addons anywhere atom backup beats bills body books calendar cards chats checker chess coding collage cook crossword " +
  "dictate draw explore family files flash float folders graphics graphs guess habits hands home hum instruments invoice jigsaw jobs " +
  "kids language law lessons license links list lists mail map markets meeting memory metronome models molecules motion movie near " +
  "now offline pace password pc pdf permissions photos physics places poster practice price privacy profiles programs prompter pulse " +
  "qr read readiness reasoning recorder reminders reps resume room roomplan scan scores search settings sheet shopapp shopreport shopscript sites skies skills sky " +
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

/**
 * STEP-3D-1: the thing beside a step of her work in the chat, read from the step's own words
 * (describeAgentStep in agent-tools.mjs), so that the steps of a saved chat have one too.
 */
const STEPS = [["search", /^(?:Search |Find )/], ["web", /^Read the page /], ["wiki", /\bin Wikipedia$/], ["weather", /^Weather for /], ["world", /^Show on the globe/],
  ["motion", /^Go through /], ["write", /^Create /], ["read", /^Read /], ["folders", /^(?:Look in|Move|Tidy|Undo|Put) /], ["sky", /^Open Night sky/], ["solar", /^Open Solar system/], ["places", /^Open Real places/],
  ["body", /^Open Human body/], ["water", /^Open Living water/], ["physics", /^Open Physics/], ["room", /^Open In your room/], ["molecules", /^Open Molecules/], ["graphs", /^Open Graphs/], ["chess", /^Open Chess/],
  ["music", /^Open Music/], ["pulse", /^Open Last 30 days/], ["pc", /^Open /]];
export const stepSign = label => STEPS.find(([, words]) => words.test(String(label ?? "")))?.[0] ?? "jobs";
/** The thing beside a first question somebody may press, read from its words. */
const ASKED = [["explore", /^What can you do/], ["world", /world/], ["write", /write/], ["water", /tides/], ["sky", /star/], ["chess", /chess/]];
export function askButton(document, text) {
  const button = document.createElement("button"), name = ASKED.find(([, words]) => words.test(text))?.[0]; button.type = "button"; if (!name) { button.textContent = text; return button; }
  const words = document.createElement("span"), thing = document.createElement("i"); words.textContent = text; thing.className = "oly-glyph"; button.className = "ask-sign"; button.append(dressSign(thing, name), words); return button;
}
/** TITLE-3D-1: the thing beside the name of a page or a window, by its id. */
const WINDOWS = Object.freeze({ whiteboard: "draw", "body-view": "body", music: "sounds", "photo-dialog": "photos", "search-dialog": "chats", "memory-dialog": "memory", "about-dialog": "about", agreement: "license", "license-dialog": "license", "update-dialog": "updates", "document-dialog": "read", "skill-dialog": "skills", "stay-ask": "stay", "pc-dialog": "pc", "mic-confirm": "motion", "hands-confirm": "hands", "diagnostics-dialog": "readiness", "manual-dialog": "read", "open-page": "language" });
export function titleSign(id) { const name = WINDOWS[id] ?? id; return SIGNS.has(name) ? signUrl(name) : ""; }
