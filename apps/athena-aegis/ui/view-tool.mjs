/**
 * SHOW-VIEW-1: the views Athena can open by herself (show_view).
 *
 * The plain-word shortcuts ("plot sin(x)") open a view without the model.
 * This is the other way in: the local model understood the question and
 * picked a view and what to show in it. Its choice is untrusted text, so a
 * subject is only ever looked up in what the view already holds, and one it
 * does not hold fails before anything opens. What goes back to the model is
 * the view's own answer, worked out by the view.
 *
 * Last 30 days is the one view here that sends its subject to public sites.
 * ui/agent-tools.mjs always shows the owner that topic first, and the view
 * writes the answer itself when its sources have replied.
 */
import { findMolecule, moleculeAnswer } from "./molecule-source.mjs";
import { readFormulas } from "./graph-source.mjs";
import { THINGS, parseGraphRequest } from "./graph-things.mjs";
import { findTarget } from "./sky-math.mjs";
import { factsOf, findBody } from "./solar-source.mjs";
import { findPlace, parseUniverseRequest, universeAnswer } from "./universe-source.mjs";
import { parsePlacesRequest } from "./places-source.mjs";
import { parseBodyRequest } from "./body-source.mjs";
import { parseWaterRequest } from "./water-source.mjs";
import { parsePhysicsRequest } from "./physics-source.mjs";
import { parseRoomRequest } from "./room-source.mjs";
import { parseMusicKind, parseMusicRequest } from "./music-source.mjs";
import { parsePuzzleRequest } from "./chess-puzzles.mjs";
import { parseReviewRequest } from "./chess-review.mjs";
import { planPulse } from "./pulse-view.mjs";

/** Name for the model to the name the owner knows. Same list as VIEW_NAMES in src-tauri/src/agent_tools.rs. */
export const VIEWS = Object.freeze({ __proto__: null,
  night_sky: "Night sky", solar_system: "Solar system", real_place: "Real places", human_body: "Human body", living_water: "Living water", physics: "Physics playground", in_your_room: "In your room", molecule: "Molecules", graph: "Graphs", chess: "Chess", music: "Music", last_30_days: "Last 30 days" });
export const isView = name => typeof name === "string" && name in VIEWS;
/** Views whose subject leaves the device. */
export const isOnlineView = name => name === "last_30_days";
export const MAX_SUBJECT = 160;

const fail = text => { throw new Error(text); };
const WHOLE_SKY = /^(?:the |my )?(?:whole |entire |night )*(?:sky|stars|planets|constellations|stars and planets)?(?: ?(?:right now|now|tonight|today|overhead|above me))*$/i;
const COMING = [["meteors", /\bmeteors?\b|\bshooting stars?\b/i], ["lunar", /\blunar eclipses?\b|\beclipse of the moon\b/i], ["solar", /\bsolar eclipses?\b|\beclipse of the sun\b/i], ["eclipse", /\beclipses?\b/i], ["moon", /\bfull moon\b/i]];

/** The small model sometimes asks the globe for something in the sky. The
 * view that does hold it, or null when it really is a place on Earth. */
export function notOnGlobe(what) {
  const said = String(what).replace(/\s+/g, " ").trim(), planet = /^(?:show )?(?:the )?(?:planet )?(mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto|sun|moon|solar system)(?:'s? .{1,30}| (?:right now|now|distance|today|weather|temperature|surface|moons|rings))?$/i.exec(said)?.[1];
  if (planet) return { view: "solar_system", subject: /system/i.test(planet) ? "" : planet };
  if (/^(?:the )?(?:north star|polaris|(?:night )?sky|stars|constellations?|(?:big|little) dipper|milky way)\b/i.test(said) || COMING.some(([, pattern]) => pattern.test(said)) || /\bmoon phase\b|\bphase of the moon\b/i.test(said))
    return { view: "night_sky", subject: /phase/i.test(said) ? "moon" : said };
  const far = parseUniverseRequest(`take me to ${said}`)?.place; if (far) return { view: "solar_system", subject: said };
  return null;
}

function skyRequest(subject) {
  // "The bright star in the west" is a question about the whole sky.
  if (WHOLE_SKY.test(subject) || /\b(?:bright|brightest|that|which|what|visible|above|overhead)\b.*\b(?:star|stars|light|planet|planets|constellations?)\b|^constellation$/i.test(subject)) return { target: null };
  const coming = COMING.find(([, pattern]) => pattern.test(subject))?.[0];
  if (coming) return { target: null, coming };
  if (/\bnorth star\b/i.test(subject)) subject = "polaris";
  if (/\bmoon phase\b|\bphase of the moon\b/i.test(subject)) subject = "moon";
  const target = findTarget(subject.replace(/^(?:the )?(?:planet|star|constellation) /i, "").replace(/ (?:planet|star|tonight|right now|now)$/i, ""));
  return target ? { target: target.id } : fail(`The night sky view has nothing called ${subject}. It knows the Sun, Moon, planets, bright stars, constellations, and the next full moon, eclipse or meteor shower.`);
}
/** Moons the view does not hold: it opens their planet, and says so. */
const MOONS = { saturn: "titan|enceladus|rhea|iapetus|dione|tethys|mimas|hyperion|phoebe", neptune: "triton|nereid", uranus: "titania|oberon|miranda|ariel|umbriel", mars: "phobos|deimos", pluto: "charon" };
const moonIn = subject => { for (const [body, names] of Object.entries(MOONS)) { const moon = new RegExp(`\\b(?:${names})\\b`, "i").exec(subject)?.[0]; if (moon) return { body, moon: moon[0].toUpperCase() + moon.slice(1).toLowerCase() }; } return null; };
const WHOLE_SYSTEM = /^(?:the |our )?(?:whole |entire )?(?:solar system|planets)?(?: (?:right )?now)?$/i;
function solarRequest(subject) {
  if (WHOLE_SYSTEM.test(subject)) return { body: null, sizes: false };
  if (/\bsizes?\b|\bside by side\b/i.test(subject)) return { body: null, sizes: true };
  const moon = moonIn(subject); if (moon) return { body: moon.body, sizes: false, moon: moon.moon };
  const found = findBody(subject.replace(/^(?:the )?(?:planet|moon) (?=\w)/i, "").replace(/(?:'s)? (?:rings|moons|planet|distance|size|surface|up close|right now|now|today|(?:great )?(?:red )?(?:spot|storms?))$/i, "").replace(/^(?:rings|moons|surface|distance (?:to|from)) (?:of )?/i, ""));
  return found ? { body: found.id, sizes: false } : findPlace(subject) ?? fail(`The solar system view has nothing called ${subject}. It has the Sun, the planets, Pluto, the Moon, Io, Europa, Ganymede, Callisto, near stars, nebulas, a black hole, the Milky Way and other galaxies.`);
}
function moleculeRequest(subject) {
  if (!subject) return { id: null };
  const found = findMolecule(subject);
  return found ? { id: found.id } : fail(moleculeAnswer({ unknown: subject }));
}
function graphRequest(said) {
  const subject = said.replace(/^(?:the )?(?:graph|plot|curve|formula|function)(?: of)?[: ]+(?=\S)/i, "");
  if (!subject) fail("Give a formula to draw, such as sin(x) or z = x^2 - y^2, or a thing to show, such as the Mandelbrot set.");
  const plain = subject.toLowerCase().replace(/^(?:the|an?) /, ""), named = THINGS.find(t => t.kind !== "formula" && (t.id === plain || t.name.toLowerCase().replace(/^the /, "") === plain)); if (named) return { thing: named.id };
  const known = parseGraphRequest(`show me ${subject}`) ?? parseGraphRequest(`chart ${subject}`); if (known?.thing || known?.numbers) return known;
  try { readFormulas(subject); } catch (error) { fail(`That formula cannot be drawn. ${error.message}`); }
  return { formula: subject };
}

/**
 * Open one view. Throws with words for the model when it cannot, and then
 * nothing has opened. `late` is set when the answer is still on its way: the
 * caller gives it the finished chat message to fill in.
 */
export function openView({ view, subject = "" }, { sky, solar, places, anatomy, water, physics, room, molecules, graphs, chess, music, pulse, hushMic = () => {}, aloud, permission }) {
  const about = String(subject).replace(/\s+/g, " ").trim(), tour = { tell: true, aloud };
  // `facts`: what the view lists beside it. She answers "how cold is Mars" from them, not from memory (SHOW-VIEW-2).
  const opened = (text, summary, facts = "") => ({ summary, target: VIEWS[view],
    text: `${VIEWS[view]} is open on the owner's screen and you are pointing this out there:\n${text}${facts ? `\nThe view lists these facts beside it: ${facts}.` : ""}\nNow answer the owner's question in a few sentences. Do not call another tool.` , answer: text });
  switch (view) {
    case "night_sky": return opened(sky.open(skyRequest(about), tour), "Opened Night sky");
    case "solar_system": { const { moon, ...request } = solarRequest(about); return opened(solar.open(request, tour), "Opened Solar system", `${moon ? `${moon} is a moon of ${request.body[0].toUpperCase()}${request.body.slice(1)} and is not drawn there, so ${request.body[0].toUpperCase()}${request.body.slice(1)} is shown; ` : ""}` + (request.place || request.scale ? universeAnswer(request) : request.body ? factsOf(request.body, request.day ?? new Date()).map(([name, value]) => `${name} ${value}`).join("; ") : "")); }
    case "real_place": return opened(places.open(parsePlacesRequest(`/places ${about}`) ?? { place: null }, tour), "Opened Real places");
    case "human_body": return opened(anatomy.open(parseBodyRequest(`/body ${about}`) ?? { look: "whole" }, tour), "Opened Human body");
    case "living_water": return opened(water.open(parseWaterRequest(`/${about ? "breathe" : "water"} ${about}`) ?? {}, tour), "Opened Living water");
    case "physics": return opened(physics.open(parsePhysicsRequest(`/physics ${about}`) ?? {}, tour), "Opened Physics playground");
    case "in_your_room": return opened(room.open(parseRoomRequest(`/room ${about}`) ?? {}), "Opened In your room");
    case "chess": { const puzzle = about ? parsePuzzleRequest(about, true) : null; return opened(chess.open(puzzle ? { puzzle } : parseReviewRequest(about) ? { review: true } : {}), "Opened Chess"); }
    case "molecule": return opened(molecules.open(moleculeRequest(about), tour), "Opened Molecules");
    case "graph": return opened(graphs.open(graphRequest(about), tour), "Opened Graphs");
    case "music": hushMic(); return opened(music.open(parseMusicRequest(about) ?? parseMusicRequest(`play ${about}`) ?? parseMusicKind(`play ${about}`) ?? { play: /\b(?:play|song|tune|calm|relax\w*)\b/i.test(about) }), "Opened Music");
    case "last_30_days": {
      const plan = planPulse(about, { permission: permission(), native: true });
      if (!plan.ok) fail(plan.reason);
      return { summary: "Opened Last 30 days", target: VIEWS[view], text: "Last 30 days is open and searching.", answer: `Looking up the last 30 days on ${plan.topic}…`,
        late: (message, changed) => pulse.open(plan.topic, { approved: true, done: summary => { message.content = summary; message.ts = new Date(); changed(); } }) };
    }
    default: return fail("Athena has no view by that name.");
  }
}
