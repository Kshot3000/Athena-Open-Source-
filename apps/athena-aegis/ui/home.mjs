/**
 * HOME-1: what a sentence asks of the owner's home, which of it needs a yes,
 * and what to say afterwards. Names come from their own Home Assistant, so a
 * sentence that fits none of them is left alone. No model, no network.
 */
const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
const NOUNS = [
  ["light", /^(?:light|lamp|bulb|lighting)s?$/], ["fan", /^fans?$/], ["cover", /^(?:blind|shade|curtain|shutter|cover|drape|awning)s?$/], ["garage", /^(?:garages?|gates?)$/],
  ["lock", /^(?:lock|door)s?$/], ["climate", /^(?:thermostat|heating|heat|heater|ac|a\/c|air|conditioning|conditioner|cooling|climate)s?$/], ["media_player", /^(?:tv|television|speaker|stereo|music|radio)s?$/],
  ["switch", /^(?:switch|switches|plug|outlet|socket)s?$/], ["scene", /^scenes?$/], ["vacuum", /^(?:vacuum|robot|roomba|hoover)s?$/],
];
const SMALL = new Set("the my our a an in on at of to for and please all every both it is are".split(" "));
const tokens = text => flat(text).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’']s?\b/g, "").split(/[^\p{L}\p{N}/]+/u).filter(word => word && !SMALL.has(word));
const nounOf = word => NOUNS.find(([, rule]) => rule.test(word))?.[0];
const entrance = thing => thing.kind === "cover" && ["garage", "gate", "door", "garage_door"].includes(thing.class);
const same = (thing, noun) => noun === "garage" ? entrance(thing) : noun === "cover" ? thing.kind === "cover" && !entrance(thing) : noun === "switch" ? ["switch", "input_boolean"].includes(thing.kind) : noun === "scene" ? ["scene", "script"].includes(thing.kind) : thing.kind === noun;
const bend = word => word.replace(/(?<=..)s$/, "");

/**
 * The things a phrase means: a list, or {which: names} when it could be
 * several and the owner said one. Empty when nothing fits.
 */
export function findThings(phrase, things, fits = () => true) {
  const said = tokens(phrase), usable = things.filter(fits); if (!said.length) return [];
  const exact = usable.filter(thing => tokens(thing.name).join(" ") === said.join(" ")); if (exact.length) return exact;
  const every = /\b(?:all|every|both)\b/i.test(phrase), nouns = said.map(nounOf), noun = nouns.find(Boolean), place = said.filter((_, at) => !nouns[at]), many = every || said.some(word => nounOf(word) && /(?<!s)s$/.test(word));
  // "The living room lights": a room and a kind, or only a kind.
  if (noun) {
    const kind = usable.filter(thing => same(thing, noun));
    const here = place.length ? kind.filter(thing => tokens(thing.room).map(bend).join(" ") === place.map(bend).join(" ")) : kind;
    if (here.length && (many || here.length === 1 || noun === "climate" && here.length === 1)) return here;
    const named = place.length ? kind.filter(thing => { const words = tokens(`${thing.name} ${thing.room}`).map(bend); return place.every(word => words.includes(bend(word))); }) : [];
    if (named.length === 1 || named.length && many) return named;
    const open = named.length ? named : here; if (open.length > 1) return { which: open.map(thing => thing.name) };
  }
  const close = usable.filter(thing => { const words = tokens(thing.name).map(bend); return said.length >= Math.min(2, words.length) && said.every(word => words.includes(bend(word))); });
  // "The window", "the windows": by what they are, when no name says it.
  if (!close.length && said.length === 1 && /^(?:window|door)s?$/.test(said[0])) { const all = usable.filter(thing => thing.kind === "binary_sensor" && thing.class === bend(said[0])); return all.length < 2 || every || /s$/.test(said[0]) ? all : { which: all.map(thing => thing.name) }; }
  if (close.length > 1 && !many) return { which: close.map(thing => thing.name) };
  return close;
}

const COLORS = "red orange yellow green blue purple pink white cyan magenta turquoise violet gold coral salmon lavender lime teal indigo".split(" ");
const LEAD = /^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?(?:go ahead and )?/i;
const OPEN = /^(?:open|show(?: me)?|link|connect|set up) (?:to )?(?:my |the )?(?:smart home|home assistant|home controls)[.!]?$/i;
const switchable = thing => ["light", "switch", "input_boolean", "fan", "media_player", "scene", "script", "vacuum", "climate"].includes(thing.kind);

/**
 * {action:"open"} | {action:"link"} | {action:"do", verb, value, ids} |
 * {action:"which", names} | {action:"tell", ids, about} | {action:"on", kind, room} | {action:"cannot", why} | null
 */
export function parseHomeRequest(content, things = [], linked = true) {
  const text = flat(content).replace(/[.!?]+$/, "").replace(LEAD, "").replace(/ (?:please|now|for me)$/i, "");
  if (!text || text.length > 160) return null;
  if (OPEN.test(text)) return Object.freeze({ action: "open" });
  if (!linked) return /^(?:(?:turn|switch) (?:on|off) (?:the |my |all )?(?:[\w ]+ )?(?:lights?|lamps?|thermostat|heating|ceiling fan)(?: (?:in|on) (?:the |my )?[\w ]{2,30})?|(?:turn|switch) (?:the |my |all )?(?:[\w ]+ )?(?:lights?|lamps?|thermostat|heating) (?:on|off)(?: in (?:the |my )?[\w ]{2,30})?|dim the (?:[\w ]+ )?lights?|(?:dim|set|turn) (?:the |my )?(?:[\w ]+ )?(?:lights?|lamps?|thermostat|heating)(?: (?:up|down))? (?:to|at) \d{1,3} ?(?:%|percent|degrees?|°)?(?: ?[cf])?|(?:un)?lock (?:the |my )?(?:front|back|side) door|(?:is|did i leave) (?:the |my )?(?:front|back|side|garage) door (?:still )?(?:open|closed|shut|(?:un)?locked)|(?:are|did i leave) (?:the |my |any )?(?:[\w ]+ )?lights (?:still )?(?:on|off))$/i.test(text) ? Object.freeze({ action: "link" }) : null;
  const make = (found, verb, value) => Array.isArray(found) ? found.length ? Object.freeze({ action: "do", verb, ...(value === undefined ? {} : { value }), ids: found.map(thing => thing.id) }) : null : Object.freeze({ action: "which", names: found.which.slice(0, 6), verb, ...(value === undefined ? {} : { value }) });
  const kinds = (...all) => thing => all.includes(thing.kind);
  let hit;

  // Questions first: "is the door locked" must never lock it.
  if ((hit = /^(?:which|what) (lights?|lamps?|fans?|doors?|windows?|blinds?|locks?|switches|speakers?)(?: (?:in|at) (?:the |my )?(.+?))? (?:are|is) (?:still |left )?(on|open|unlocked|playing)(?: right)?$/i.exec(text)) || (hit = /^(?:did i leave|are|is) any (lights?|lamps?|fans?|doors?|windows?|locks?)(?: (?:in|at) (?:the |my )?(.+?))? (?:still |left )?(on|open|unlocked)$/i.exec(text))) return Object.freeze({ action: "on", noun: bend(hit[1].toLowerCase()), room: hit[2] ?? "", state: hit[3].toLowerCase() });
  if ((hit = /^(?:is|are|did i leave) (.+?) (?:still )?(on|off|open|closed|shut|locked|unlocked|running|playing)$/i.exec(text))) {
    const word = hit[2].toLowerCase(), fits = /lock/.test(word) ? kinds("lock") : /open|closed|shut/.test(word) ? thing => thing.kind === "cover" || thing.kind === "binary_sensor" && ["door", "window", "garage_door", "opening"].includes(thing.class) : switchable;
    const found = findThings(hit[1], things, fits); return Array.isArray(found) ? found.length ? Object.freeze({ action: "tell", ids: found.map(thing => thing.id), about: word }) : null : Object.freeze({ action: "tell", ids: things.filter(thing => found.which.includes(thing.name) && fits(thing)).map(thing => thing.id), about: word });
  }
  if ((hit = /^(?:what(?:[’']s| is) the (temperature|humidity)|how (warm|cold|hot|humid) is it) (?:inside|indoors|in (?:the |my )?(house|home|.+?))(?: right)?$/i.exec(text))) {
    const wet = /humid/i.test(hit[1] ?? hit[2]), room = hit[3] && !/^(?:house|home)$/i.test(hit[3]) ? tokens(hit[3]).join(" ") : "";
    const here = things.filter(thing => (wet ? thing.kind === "sensor" && thing.class === "humidity" : thing.kind === "climate" && Number.isFinite(thing.now) || thing.kind === "sensor" && thing.class === "temperature") && (!room || tokens(thing.room).join(" ") === room || tokens(thing.name).join(" ").includes(room)) && (room || !/outside|outdoor|garden|fridge|freezer|cpu|processor|pool/i.test(`${thing.name} ${thing.room}`)));
    return here.length ? Object.freeze({ action: "tell", ids: here.slice(0, 6).map(thing => thing.id), about: wet ? "humidity" : "temperature" }) : null;
  }

  if ((hit = /^(unlock|lock)(?: up)? (.+)$/i.exec(text))) return make(findThings(hit[2], things, kinds("lock")), hit[1].toLowerCase());
  if ((hit = /^(open|close|shut|raise|lower) (.+)$/i.exec(text))) return make(findThings(hit[2], things, kinds("cover")), /open|raise/i.test(hit[1]) ? "open" : "close");
  if (/^(?:disarm|turn off) (?:the |my )?(?:house |home |security )?alarm(?: system)?$/i.test(text) && things.some(kinds("alarm_control_panel"))) return Object.freeze({ action: "cannot", why: "Turning the alarm off needs your code, so that stays with you. I only turn it on." });
  if (/^(?:arm|turn on|set) (?:the |my )?(?:house |home |security )?alarm(?: system)?$/i.test(text)) return make(things.filter(kinds("alarm_control_panel")), "arm");
  if ((hit = /^(?:set|dim|turn|change|put|brighten|lower|raise|open|make) (.+?)(?: (?:up|down))? (?:to|at) (\d{1,3}) ?(%|percent)$/i.exec(text))) return make(findThings(hit[1].replace(/\b(?:brightness|volume|level)\b(?: (?:of|on|in))?/gi, ""), things, thing => thing.dims && kinds("light", "cover", "fan", "media_player")(thing)), "level", Math.min(100, Number(hit[2])));
  if ((hit = /^(?:set|turn|change|put|raise|lower) (?:up |down )?(.+?)(?: (?:up|down))? (?:to|at) (\d{1,2}(?:[.,]5)?)(?: ?(?:degrees?|°)(?: ?[cf])?)?$/i.exec(text))) {
    const named = findThings(hit[1].replace(/\btemperature\b(?: (?:of|on|in))?/i, "thermostat"), things, kinds("climate")); return make(named, "target", Number(hit[2].replace(",", ".")));
  }
  if ((hit = new RegExp(`^(?:set|turn|make|change) (.+?) (?:to )?(${COLORS.join("|")})$`, "i").exec(text))) return make(findThings(hit[1].replace(/\bcolou?r of\b|\bcolou?r\b/gi, ""), things, kinds("light")), "color", hit[2].toLowerCase());
  if ((hit = /^(dim|brighten) (.+)$/i.exec(text))) return make(findThings(hit[2], things, thing => thing.kind === "light" && thing.dims), "level", /dim/i.test(hit[1]) ? 30 : 100);
  if ((hit = /^(?:run|activate|start|set) (?:the |my )?(.+?)(?: (scene|script|routine))?$/i.exec(text))) { const found = findThings(hit[1], things, kinds("scene", "script", ...(hit[2] ? [] : ["vacuum"]))); if (Array.isArray(found) && found.length === 1) return make(found, found[0].kind === "vacuum" ? "on" : "run"); }
  if ((hit = /^(pause|play|skip|unpause|resume) (.+)$/i.exec(text))) { const found = findThings(hit[2], things, kinds("media_player")); if (Array.isArray(found) && found.length) return make(found, { pause: "pause", skip: "next" }[hit[1].toLowerCase()] ?? "play"); }
  if ((hit = /^(?:turn|switch|shut) (on|off) (.+)$/i.exec(text)) || (hit = /^(?:turn|switch|shut) (.+) (on|off)$/i.exec(text))) {
    const [verb, phrase] = /^o(?:n|ff)$/i.test(hit[1]) ? [hit[1], hit[2]] : [hit[2], hit[1]], on = verb.toLowerCase() === "on";
    if (/^everything$/i.test(phrase.trim())) return on ? null : make(things.filter(thing => ["light", "fan", "media_player"].includes(thing.kind) && !["off", "unavailable", "unknown", "standby"].includes(thing.state)), "off");
    const found = findThings(phrase, things, thing => switchable(thing) && !(thing.kind === "climate" && on));
    return Array.isArray(found) && found.length && found.every(kinds("scene", "script")) ? on ? make(found, "run") : null : make(found, on ? "on" : "off");
  }
  return null;
}

/** Why this needs a yes first, or "". Anything that opens the home does. */
export function needsYes(verb, things) {
  const names = things.map(thing => thing.name).join(", ");
  if (verb === "unlock") return `This unlocks ${names}.`;
  if (["open", "level"].includes(verb) && things.some(entrance)) return `This opens ${names}.`;
  if (verb === "off" && things.filter(thing => ["switch", "input_boolean"].includes(thing.kind)).length > 1) return `This cuts the power to ${names}.`;
  if (verb === "run" && things.some(thing => thing.kind === "script")) return `${names} is a script. It can do anything you put in it.`;
  return "";
}
/** Outside what a home should be, whoever asked. */
export function targetProblem(value, thing) { const [low, high] = /C/.test(thing.unit) ? [7, 32] : /F/.test(thing.unit) ? [45, 90] : value > 40 ? [45, 90] : [7, 32]; return value < low || value > high ? `I only set a thermostat between ${low} and ${high} degrees.` : ""; }

/** Has the thing done what was asked, by its own word? */
export function settled(verb, value, thing) {
  const near = (a, b, by) => Number.isFinite(a) && Math.abs(a - b) <= by, state = thing.state;
  switch (verb) {
    case "on": return thing.kind === "vacuum" ? state === "cleaning" : !["off", "unavailable", "unknown", "standby"].includes(state);
    case "off": return thing.kind === "vacuum" ? ["returning", "docked"].includes(state) : ["off", "standby", "idle"].includes(state);
    case "open": return ["open", "opening"].includes(state); case "close": return ["closed", "closing"].includes(state);
    case "lock": return ["locked", "locking"].includes(state); case "unlock": return ["unlocked", "unlocking", "open"].includes(state);
    case "level": return value === 0 ? ["off", "closed"].includes(state) || near(thing.level, 0, 2) : near(thing.level, value, 3) || ["opening", "closing"].includes(state);
    case "target": return near(thing.target, value, .6); case "pause": return state !== "playing"; case "play": return ["playing", "buffering"].includes(state);
    case "arm": return /^arm/.test(state); case "mode": return state === value;
    default: return state !== "unavailable";
  }
}
const list = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
const capital = text => text.replace(/^./u, letter => letter.toUpperCase());
const group = things => { const names = things.map(thing => thing.name); return names.length > 4 ? `${names.length} things` : list(names); };
/** "Sofa lamp is", "Living room blinds are". */
export const be = things => things.length > 1 || /[a-z]{2}(?<![su])s$/.test(things[0]?.name ?? "") ? "are" : "is";
/** What has no steps in between. */
export const noSteps = thing => thing.kind === "media_player" ? `I can't change the volume of ${thing.name}, only turn it on and off.` : `${thing.name} can only be ${thing.kind === "cover" ? "opened or closed" : "on or off"}.`;
export function doneWords(verb, value, done, left) {
  const what = group(done);
  const said = !done.length ? "" : { on: `${what} ${be(done)} on.`, off: `${what} ${be(done)} off.`, open: `${what} ${be(done)} opening.`, close: `${what} ${be(done)} closing.`, lock: `${what} ${be(done)} locked.`, unlock: `${what} ${be(done)} unlocked.`, level: `${what} ${be(done)} at ${value}%.`, target: `${what} ${be(done)} set to ${value} degrees.`, mode: `${what} ${be(done)} ${value === "off" ? "off" : "on again"}.`, color: `${what} ${be(done)} ${value}.`, run: `I ran ${what}.`, play: `${what} ${be(done)} playing.`, pause: `${what} ${be(done)} paused.`, next: `I skipped to the next one on ${what}.`, stop: `${what} stopped.`, arm: `${what} ${be(done)} arming.` }[verb] ?? "Done.";
  const missed = left.map(thing => ["unavailable", "unknown"].includes(thing.state) ? `${thing.name} is not answering.` : `I asked, but ${thing.name} still says ${stateWords(thing)}.`);
  return capital([said, ...missed.slice(0, 4), missed.length > 4 ? `${missed.length - 4} more did not follow either.` : ""].filter(Boolean).join(" "));
}
/** A state as a person says it. */
export function stateWords(thing) {
  const { kind, state, class: what } = thing;
  if (["unavailable", "unknown"].includes(state)) return "not answering";
  if (kind === "binary_sensor") { const on = state === "on"; return ["door", "window", "garage_door", "opening"].includes(what) ? on ? "open" : "closed" : what === "lock" ? on ? "unlocked" : "locked" : ["motion", "occupancy", "presence"].includes(what) ? on ? "someone is there" : "nobody there" : on ? "yes" : "no"; }
  if (kind === "sensor") return `${state}${thing.unit ? thing.unit.startsWith("°") || thing.unit === "%" ? thing.unit : ` ${thing.unit}` : ""}`;
  if (kind === "climate") return [Number.isFinite(thing.now) ? `${thing.now}° now` : "", state === "off" ? "off" : Number.isFinite(thing.target) ? `set to ${thing.target}°` : state.replaceAll("_", " ")].filter(Boolean).join(", ");
  if (thing.level !== undefined && state !== "off" && thing.dims) return `${state.replaceAll("_", " ")}, ${thing.level}%`;
  if (kind === "person") return state === "home" ? "home" : state === "not_home" ? "away" : state;
  return state.replaceAll("_", " ");
}
/** "Which lights are on": all of that kind, and those that are. */
export function onThings(request, things) {
    const noun = request.noun, place = tokens(request.room).join(" "), doors = ["door", "window"].includes(noun);
    const here = things.filter(thing => (request.state === "unlocked" || noun === "lock" ? thing.kind === "lock" : doors ? thing.kind === "binary_sensor" && (noun === "window" ? thing.class === "window" : ["door", "garage_door", "opening"].includes(thing.class)) || noun === "door" && entrance(thing) : same(thing, nounOf(noun))) && (!place || tokens(thing.room).join(" ") === place));
  return { noun, here, yes: here.filter(thing => thing.kind === "binary_sensor" ? thing.state === "on" : request.state === "unlocked" ? thing.state === "unlocked" : request.state === "open" ? thing.state === "open" : settled("on", 0, thing)) };
}
export function tellWords(request, things) {
  if (request.action === "on") {
    const { noun, here, yes } = onThings(request, things), dead = here.filter(thing => ["unavailable", "unknown"].includes(thing.state));
    if (!here.length) return `I can't see any ${noun === "switch" ? "switches" : `${noun}s`}${request.room ? ` in ${request.room}` : ""} in Home Assistant.`;
    return `${yes.length ? `${capital(list(yes.map(thing => thing.name)))} ${be(yes)} ${request.state}.` : `None of the ${here.length} ${noun === "switch" ? "switches" : `${noun}s`} is ${request.state}.`}${dead.length ? ` ${list(dead.map(thing => thing.name))} ${be(dead)} not answering.` : ""}`;
  }
  if (["temperature", "humidity"].includes(request.about)) return things.map(thing => `${thing.name}: ${thing.kind === "climate" ? `${thing.now}${thing.unit || "°"}` : stateWords(thing)}.`).join(" ");
  return things.map(thing => `${capital(thing.name)} ${be([thing])} ${stateWords(thing)}.`).join(" ");
}
