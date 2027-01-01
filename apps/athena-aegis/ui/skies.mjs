/**
 * SKIES-1: the sky over Olympus on the home screen. As it comes, it follows the
 * owner's real day (sky-hour.mjs). The owner may keep one of five others there
 * instead. The Moon stays the real one in all of them. A phone
 * shows a still picture of each (phone-sky.mjs). Drawn by night.mjs; the words on it are easy to read in every
 * one (tests/skies-browser.mjs measures it).
 */
import { PLAIN, lightOf } from "./sky-hour.mjs";

export const HOME_SKY_KEY = "athena.home.sky.v1";
const one = (id, name, line) => Object.freeze({ id, name, line });
export const SKIES = Object.freeze([
  one("outside", "Like outside", "Follows your real day"),
  one("night", "Clear night", "Dark, with stars"),
  one("milkyway", "Milky Way", "A river of stars"),
  one("aurora", "Northern lights", "Green light that drifts"),
  one("dawn", "Dawn", "The first light"),
  one("sunset", "Sunset", "The last light"),
]);
export const skyNamed = id => SKIES.find(sky => sky.id === id) ?? SKIES[0];

const { sun, stars, low, blush, high } = PLAIN, DARK = { sun, stars, low, blush, high };
/**
 * The hour as it is outside, seen under the chosen sky.
 * @param {ReturnType<import("./sky-hour.mjs").hourOf>} hour
 */
export function under(hour, id) {
  if (id === "outside" || !SKIES.some(sky => sky.id === id)) return { ...hour, aurora: 0, river: 0 };
  // A dark sky does not pale the Moon as the real day does.
  const moon = Math.max(hour.moon, hour.full ?? hour.moon), light = id === "dawn" ? lightOf(-2, true) : id === "sunset" ? lightOf(-1, false) : DARK;
  return { ...hour, ...light, moon, aurora: id === "aurora" ? 1 : 0, river: id === "milkyway" ? 1 : 0 };
}

const LEAD = "(?:(?:hey|ok|okay|hi)[, ]+)?(?:athena[,:]? +)?(?:(?:can|could|would|will) you )?(?:please |just )*(?:i want to |let me )?(?:please )?", TAIL = "(?:,? (?:please|now|again|for me|athena|thanks))*";
const PLACE = "(?:sky|background|backdrop|wallpaper)", WHERE = "(?: (?:behind (?:you|athena|her|the temple|the orb)|on the (?:home|main) (?:screen|page)|of the (?:home|main) (?:screen|page)|in the background|as (?:the|my|your) (?:background|backdrop|wallpaper|sky)))";
const NAMES = { outside: "(?:real|normal|usual|outside|live)(?: one)?|like outside|(?:the )?(?:way it is|real sky|sky) outside", night: "(?:clear |dark |starry |quiet )?night|stars|dark", milkyway: "milky ?way|galaxy", aurora: "northern lights?|aurora(?: borealis)?|polar lights?", dawn: "dawn|sunrise|(?:early )?morning", sunset: "sunset|sundown|evening|dusk" };
const whole = words => new RegExp(`^${LEAD}(?:${words})${TAIL}$`, "iu");
const ANY = whole(`(?:change|pick|choose|switch|show me|what are) (?:the |your |my |another |a different )?(?:home )?(?:${PLACE}|skies|backgrounds)${WHERE}?|(?:use|give me|get) (?:another|a different|a new) ${PLACE}${WHERE}?`);
const EACH = Object.entries(NAMES).map(([id, name]) => [id, whole(`(?:change|set|switch|turn|make) (?:the |your |my )?${PLACE}${WHERE}?(?: back)? (?:to |into |look like )?(?:an? |the )?(?:${name})(?: sky)?|(?:show|put|use|have|set|give me|i want)(?: me)? (?:an? |the )?(?:${name})(?: sky)?${WHERE}|(?:use|switch to|change to|go back to) (?:an? |the )?(?:${name}) (?:background|backdrop|wallpaper)`)]);
// CUE-FIRST-1: none of them does without one of these, and building them takes time.
const SKY_CUE = /sky|skies|background|backdrop|wallpaper|behind|home (?:screen|page)|main (?:screen|page)/i;
export const cuedSkies = () => [...EACH.map(([, form]) => [SKY_CUE, form]), [SKY_CUE, ANY]];
/** "Change the sky", "put the northern lights behind you": { set: "sky", to }, or null. "Show me the Milky Way" is Night sky's. */
export function parseSkyAsk(text) {
  if (!SKY_CUE.test(text)) return null;
  for (const [id, form] of EACH) if (form.test(text)) return { set: "sky", to: id };
  return ANY.test(text) ? { set: "sky", to: "" } : null;
}

/** The page where one is picked. `host`: { current(), choose(id) }. */
export function createSkiesPage(root, host) {
  const part = Object.fromEntries([...root.querySelectorAll("[data-skies]")].map(node => [node.dataset.skies, node]));
  const draw = () => {
    const chosen = host.current();
    part.list.replaceChildren(...SKIES.map(({ id, name, line }) => {
      const label = document.createElement("label"), pick = document.createElement("input"), picture = document.createElement("img"), words = document.createElement("span"), title = document.createElement("strong"), about = document.createElement("small");
      pick.type = "radio"; pick.name = "athena-sky"; pick.value = id; pick.checked = id === chosen;
      picture.src = `./assets/skies/${id}.webp`; picture.alt = ""; picture.width = 320; picture.height = 180;
      title.textContent = name; about.textContent = line; words.append(title, about);
      pick.addEventListener("change", () => host.choose(id));
      label.append(picture, pick, words); return label;
    }));
  };
  part.close.addEventListener("click", () => root.close());
  return Object.freeze({ open() { draw(); if (!root.open) root.showModal(); }, draw });
}
