/**
 * PHYSICS-2: what the Physics playground holds, and when it is asked for.
 * Gravity and air are NASA's planetary fact sheets: metres per second squared
 * and kilograms per cubic metre at the surface (Jupiter: at the cloud tops).
 */
import { kept } from "./kept-pattern.mjs";
import { FALLERS, fallTimeInAir } from "./physics-fall.mjs";

export const WORLDS = Object.freeze([
  { id: "space", pull: "0 g", name: "Space", place: "in deep space", gravity: 0, air: 0 },
  { id: "moon", pull: "0.17 g", name: "Moon", place: "on the Moon", gravity: 1.62, air: 0 },
  { id: "mars", pull: "0.38 g", name: "Mars", place: "on Mars", gravity: 3.73, air: 0.02 },
  { id: "earth", pull: "1 g", name: "Earth", place: "on Earth", gravity: 9.81, air: 1.217 },
  { id: "jupiter", pull: "2.5 g", name: "Jupiter", place: "at Jupiter's cloud tops", gravity: 24.79, air: 0.16 },
].map(Object.freeze));
export const worldById = id => WORLDS.find(w => w.id === id);
export const SCENES = Object.freeze([
  { id: "temple", name: "Temple", act: "Throw a ball", hint: "Tap to throw a ball at the temple, or drag a column away." },
  { id: "tower", name: "Tower", act: "Throw a ball", hint: "Tap to throw a ball. Drag a block to pull it out." },
  { id: "dominoes", name: "Dominoes", act: "Push the first", hint: "Tap a domino to tip it, or drag it out of the line." },
  { id: "orbits", name: "Worlds and a star", act: "Add a world", hint: "Tap to put a world in its orbit. Drag to throw one." },
  { id: "chaos", name: "Two-armed pendulums", act: "Start again", hint: "Drag an end to where you like, and let go." },
  { id: "silk", name: "Silk", act: "Drop it again", hint: "Drag the silk to pull it." },
  { id: "race", name: "Falling", act: "Drop again", hint: "A ball and a feather, let go together on four worlds." },
  { id: "cradle", name: "Cradle", act: "Lift two", hint: "Pull a ball aside and let go." },
  { id: "wave", name: "Pendulums", act: "Start again", hint: "Drag to look around." },
].map(Object.freeze));
/** Things that fall apart, and whose time can be turned back. */
export const PILES = Object.freeze(["temple", "tower", "dominoes"]);
/** Where a pull of one's own choosing means something. */
export const PULLED = Object.freeze(["temple", "tower", "dominoes", "cradle", "wave", "chaos", "silk"]);
export const sceneById = id => SCENES.find(s => s.id === id);
export const DROP = 10;   // metres

const seconds = n => `${n.toFixed(1)} seconds`;
/** How a world's pull compares with Earth's, in words. */
export function pull(world) {
  const times = world.gravity / 9.81; if (!times) return "nothing falls, so whatever you touch keeps drifting"; if (world.id === "earth") return "things fall the way you know";
  return times < 1 ? `gravity is ${{ moon: "about one sixth", mars: "a bit more than a third" }[world.id]} of Earth's` : `gravity is about ${times.toFixed(1)} times Earth's`;
}
export function physicsAnswer({ scene = "temple", world = "earth" } = {}) {
  const where = worldById(world), first = where.place[0].toUpperCase() + where.place.slice(1);
  if (scene === "orbits") return "Here are worlds round a star. Every one pulls on the others and dents the space around it. Drag to throw a new one and see where it goes.";
  if (scene === "race") {
    if (!where.gravity) return "In deep space a ball you let go of stays where it is. Here a ball and a feather fall ten metres on four worlds.";
    const time = id => { const { gravity, air } = worldById(id); return [FALLERS.ball, FALLERS.feather].map(thing => seconds(fallTimeInAir(thing, DROP, gravity, air))); }, [ball, feather] = time(world);
    if (world === "earth") return `A ball and a feather fall ten metres on four worlds. On Earth the ball takes ${ball} and the feather ${feather}, because air holds it up. On the Moon there is no air, and they land together after ${time("moon")[0]}.`;
    return `${first}, ${pull(where)}. A ball takes ${ball} to fall ten metres, and ${time("earth")[0]} on Earth.${world === "moon" ? " There is no air, so a feather lands with it." : ""}`;
  }
  const about = world === "earth" ? "" : ` ${first}, ${pull(where)}.`;
  if (["cradle", "wave", "chaos"].includes(scene) && !where.gravity) return "In deep space a pendulum does not swing, because nothing pulls it back. Pick a world to start it.";
  return { tower: `Here is a tower. Tap to throw a ball at it, or pull the blocks out one by one.${about}`, dominoes: `One hundred and twenty dominoes. Push the first one and listen.${about}`,
    temple: `Here is a small temple. Nothing but its own weight holds it up. Throw a ball at it, then turn time back.${about}`,
    cradle: `This is Newton's cradle. Lift two balls and two fly out on the other side, because the push passes straight through.${about}`,
    wave: `Fifteen pendulums, each a little shorter than the last. They start together, drift apart into waves, and meet again.${about}`,
    chaos: `Five pendulums with two arms each. They start a hundredth of a degree apart, and soon each goes its own way. That is chaos.${about}`,
    silk: `A sheet of silk falls on a marble ball. Drag it to pull it.${about}` }[scene];
}

const fold = text => String(text ?? "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const PLACE = "(?:on|in|at|with) (?:the )?(?:moon|mars|earth|jupiter|deep space|outer space|space|zero gravity|no gravity)(?:'s)?(?: gravity)?";
const world = text => /\bmoon\b/.test(text) ? "moon" : /\bmars\b/.test(text) ? "mars" : /\bjupiter\b/.test(text) ? "jupiter" : /\bspace\b|\b(?:zero|no) gravity\b/.test(text) ? "space" : "earth";
const scene = text => /\btemples?\b|\bparthenon\b/.test(text) ? "temple" : /\borbits?\b|\bworlds? (?:and|round|around) (?:a|the) (?:star|sun)\b|\bbend(?:s|ing)?\b|\bbent\b|\b(?:three|n)[- ]body\b/.test(text) ? "orbits" : /\bchao(?:s|tic)\b|\bdouble pendulums?\b|\btwo[- ]arm(?:ed)? pendulums?\b/.test(text) ? "chaos" : /\bsilk\b|\bcloth\b|\bfabric\b/.test(text) ? "silk" : /\bfeathers?\b/.test(text) ? "race" : /\bdomino(?:e?s)?\b/.test(text) ? "dominoes" : /\bcradle\b/.test(text) ? "cradle" : /\bpendulums?\b/.test(text) ? "wave" : /\btowers?\b|\bblocks?\b/.test(text) ? "tower" : /\bfall(?:ing)?\b|\brace\b|\bdrop\b/.test(text) ? "race" : "temple";
/** { scene, world } or null. */
export function parsePhysicsRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /[\n\r]/.test(raw)) return null;
  const text = fold(raw).replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?/, "").replace(/ (?:please|with me|for me)$/, ""), found = (kind = scene(text)) => ({ scene: kind, world: kind === "orbits" ? "earth" : world(text) });
  if (/^\/physics\b/.test(text)) return found();
  const is = pattern => kept(`^(?:${pattern})$`).test(text), open = "(?:show(?: me)?|open|start|play with|let's play with|let me play with|i want to play with|pull up|bring up|give me|set up|make|build)(?: me)? ", at = `(?: ${PLACE})?`;
  if (is(`${open}(?:the |a |your |some )?(?:3d )?(?:physics(?: playground| sandbox| toys?| simulation| simulator| engine)?|gravity (?:playground|sandbox|simulator|simulation))${at}`)) return found();
  if (is(`(?:let's |let me |i want to )?(?:knock|smash|topple|tip|bring)(?: down| over)? (?:down |over )?(?:a |the |some )?(?:tower|blocks|block tower|jenga tower|tower of blocks|dominoe?s|(?:little |small |greek )?temple)(?: down| over)?${at}`)) return found();
  if (is(`${open}(?:a |the |some |your )?(?:(?:line|row|spiral) of )?(?:block tower|tower of blocks|falling dominoe?s|dominoe?s|newton'?s cradle|pendulum wave|pendulum waves|pendulums|(?:double|two-armed|chaotic) pendulums?|chaos(?: pendulums?)?|orbit (?:playground|sandbox|simulator|simulation)|(?:three|n)[- ]body (?:problem|simulation|simulator))${at}`)) return found();
  if (is(`(?:show me )?what (?:does )?(?:chaos|a double pendulum) (?:looks?|does|do)(?: like)?${at}`)) return found("chaos");
  if (is("(?:show me )?how (?:does )?(?:gravity|mass|a star|the sun) bends? space") || is("(?:show me )?(?:how )?(?:space|spacetime) (?:is )?(?:bends|bent|bending)(?: by gravity)?") || is(`(?:let me |i want to |let's )?(?:throw|launch|put|add) (?:a |some )?(?:planets?|worlds?|moons?) (?:around|round|into orbit (?:around|round)|in orbit (?:around|round)) (?:a|the) (?:star|sun)`)) return found("orbits");
  if (is(`(?:drop|let's drop|throw|let go of|play with|let me play with|show me) (?:a |the |some )?(?:sheet of |piece of )?(?:silk(?: cloth| sheet| scarf)?|cloth|fabric)(?: (?:over|on|onto) (?:a |the )?(?:marble )?ball)?${at}`)) return found("silk");
  if (is(`(?:drop|let's drop|show me) (?:a |the )?(?:(?:hammer|ball|stone|rock) and (?:a |the )?feather|feather and (?:a |the )?(?:hammer|ball|stone|rock))${at}`) || is(`(?:show me )?(?:why|how|does|do) (?:a )?feathers? falls? (?:so |as )?(?:slowly|slow|fast as a (?:stone|ball|hammer))?${at}`)) return found("race");
  if (is(`(?:drop|let's drop) (?:a |the )?(?:ball|rock|stone|hammer) ${PLACE}`) || is(`(?:show me |tell me )?how (?:fast|quickly|long) (?:do|does|would|will|did)(?: it take)? ?(?:for )?(?:things|something|objects|a ball|a rock|a stone|an apple) (?:to )?(?:fall|drop)(?: to the ground)? ${PLACE}`)
    || is(`(?:show me |tell me )?(?:what (?:is|'s)|what's|how strong is|what) (?:the )?gravity(?: is)?(?: like)? ${PLACE}`) || is(`(?:show me|compare) (?:the )?gravity (?:${PLACE}|on (?:different|other) (?:planets|worlds))`) || is("compare (?:the )?gravity (?:of|on|between) .{3,50}")) return found("race");
  return null;
}
