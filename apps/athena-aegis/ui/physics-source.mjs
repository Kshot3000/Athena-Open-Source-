/**
 * PHYSICS-1: what the Physics playground holds, and when it is asked for.
 * Gravity figures are NASA's planetary fact sheets, in metres per second
 * squared at the surface (Jupiter: at the cloud tops).
 */
import { fallTime } from "./physics-sim.mjs";

export const WORLDS = Object.freeze([
  { id: "space", pull: "0 g", name: "Space", place: "in deep space", gravity: 0 },
  { id: "moon", pull: "0.17 g", name: "Moon", place: "on the Moon", gravity: 1.62 },
  { id: "mars", pull: "0.38 g", name: "Mars", place: "on Mars", gravity: 3.73 },
  { id: "earth", pull: "1 g", name: "Earth", place: "on Earth", gravity: 9.81 },
  { id: "jupiter", pull: "2.5 g", name: "Jupiter", place: "at Jupiter's cloud tops", gravity: 24.79 },
].map(Object.freeze));
export const worldById = id => WORLDS.find(w => w.id === id);
export const SCENES = Object.freeze([
  { id: "tower", name: "Tower", act: "Throw a ball", hint: "Tap to throw a ball. Drag a block to pull it out." },
  { id: "dominoes", name: "Dominoes", act: "Push the first", hint: "Tap a domino to tip it, or drag it out of the line." },
  { id: "cradle", name: "Cradle", act: "Lift two", hint: "Pull a ball aside and let go." },
  { id: "wave", name: "Pendulums", act: "Start again", hint: "Drag to look around." },
  { id: "race", name: "Falling", act: "Drop again", hint: "The same ball, let go on four worlds at once." },
].map(Object.freeze));
export const sceneById = id => SCENES.find(s => s.id === id);
export const DROP = 10;   // metres

const seconds = n => `${n.toFixed(1)} seconds`;
/** How a world's pull compares with Earth's, in words. */
export function pull(world) {
  const times = world.gravity / 9.81; if (!times) return "nothing falls, so whatever you touch keeps drifting"; if (world.id === "earth") return "things fall the way you know";
  return times < 1 ? `gravity is ${{ moon: "about one sixth", mars: "a bit more than a third" }[world.id]} of Earth's` : `gravity is about ${times.toFixed(1)} times Earth's`;
}
export function physicsAnswer({ scene = "tower", world = "earth" } = {}) {
  const where = worldById(world), first = where.place[0].toUpperCase() + where.place.slice(1);
  if (scene === "race") {
    if (!where.gravity) return "In deep space a ball you let go of stays where it is. Here is the same ball falling ten metres on four worlds.";
    const time = seconds(fallTime(DROP, where.gravity)); return world === "earth" ? `Here is the same ball falling ten metres on four worlds, with no air in the way. Earth takes ${time}, the Moon ${seconds(fallTime(DROP, 1.62))}.` : `${first}, ${pull(where)}. A ball takes ${time} to fall ten metres, and ${seconds(fallTime(DROP, 9.81))} on Earth.`;
  }
  const about = world === "earth" ? "" : ` ${first}, ${pull(where)}.`;
  if ((scene === "cradle" || scene === "wave") && !where.gravity) return "In deep space a pendulum does not swing, because nothing pulls it back. Pick a world to start it.";
  return { tower: `Here is a tower. Tap to throw a ball at it, or pull the blocks out one by one.${about}`, dominoes: `One hundred and twenty dominoes. Push the first one and listen.${about}`,
    cradle: `This is Newton's cradle. Lift two balls and two fly out on the other side, because the push passes straight through.${about}`,
    wave: `Fifteen pendulums, each a little shorter than the last. They start together, drift apart into waves, and meet again.${about}` }[scene];
}

const fold = text => String(text ?? "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const PLACE = "(?:on|in|at|with) (?:the )?(?:moon|mars|earth|jupiter|deep space|outer space|space|zero gravity|no gravity)(?:'s)?(?: gravity)?";
const world = text => /\bmoon\b/.test(text) ? "moon" : /\bmars\b/.test(text) ? "mars" : /\bjupiter\b/.test(text) ? "jupiter" : /\bspace\b|\b(?:zero|no) gravity\b/.test(text) ? "space" : "earth";
const scene = text => /\bdomino(?:e?s)?\b/.test(text) ? "dominoes" : /\bcradle\b/.test(text) ? "cradle" : /\bpendulums?\b/.test(text) ? "wave" : /\btowers?\b|\bblocks?\b/.test(text) ? "tower" : /\bfall(?:ing)?\b|\brace\b|\bdrop\b/.test(text) ? "race" : "tower";
/** { scene, world } or null. */
export function parsePhysicsRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /[\n\r]/.test(raw)) return null;
  const text = fold(raw).replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?/, "").replace(/ (?:please|with me|for me)$/, ""), found = (kind = scene(text)) => ({ scene: kind, world: world(text) });
  if (/^\/physics\b/.test(text)) return found();
  const is = pattern => new RegExp(`^(?:${pattern})$`).test(text), open = "(?:show(?: me)?|open|start|play with|let's play with|let me play with|i want to play with|pull up|bring up|give me|set up|make|build)(?: me)? ", at = `(?: ${PLACE})?`;
  if (is(`${open}(?:the |a |your |some )?(?:3d )?(?:physics(?: playground| sandbox| toys?| simulation| simulator| engine)?|gravity (?:playground|sandbox|simulator|simulation))${at}`)) return found();
  if (is(`(?:let's |let me |i want to )?(?:knock|smash|topple|tip|bring)(?: down| over)? (?:down |over )?(?:a |the |some )?(?:tower|blocks|block tower|jenga tower|tower of blocks|dominoe?s)(?: down| over)?${at}`)) return found();
  if (is(`${open}(?:a |the |some |your )?(?:(?:line|row|spiral) of )?(?:block tower|tower of blocks|falling dominoe?s|dominoe?s|newton'?s cradle|pendulum wave|pendulum waves|pendulums)${at}`)) return found();
  if (is(`(?:drop|let's drop) (?:a |the )?(?:ball|rock|stone|hammer) ${PLACE}`) || is(`(?:show me |tell me )?how (?:fast|quickly|long) (?:do|does|would|will|did)(?: it take)? ?(?:for )?(?:things|something|objects|a ball|a rock|a stone|an apple) (?:to )?(?:fall|drop)(?: to the ground)? ${PLACE}`)
    || is(`(?:show me |tell me )?(?:what (?:is|'s)|what's|how strong is|what) (?:the )?gravity(?: is)?(?: like)? ${PLACE}`) || is(`(?:show me|compare) (?:the )?gravity (?:${PLACE}|on (?:different|other) (?:planets|worlds))`) || is("compare (?:the )?gravity (?:of|on|between) .{3,50}")) return found("race");
  return null;
}
