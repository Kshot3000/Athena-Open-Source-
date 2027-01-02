// HOUSE-CARD-1: what she did in the home, or what stands how there, and where
// the spinning wheel stopped. Each thing shows its own picture as it is now: a
// lamp that is on shines, a door that was unlocked has an open lock. Her words
// stay letter for letter; joining words are kept for copying and not drawn.
const part = (kind, text) => ({ kind, text });
const LAMP = /\b(?:lights?|lamps?|ceiling|bulbs?|chandelier|sconces?|leds?|lantern|spots?|spotlights?)\b/i, FAN = /\bfans?\b/i, BLIND = /\b(?:blinds?|shades?|curtains?|shutters?|drapes?|awning)\b/i;
const SHOWS = /\b(?:tv|television|speakers?|radio|player|stereo|soundbar|projector|music|chromecast|sonos)\b/i, WARM = /\b(?:thermostat|heat(?:er|ing)?|radiator|boiler|ac|air con(?:ditioner|ditioning)?|furnace)\b/i;
const PLUG = /\b(?:plugs?|sockets?|outlets?|kettle|coffee|washer|dryer|fridge|freezer)\b/i, ROBOT = /\b(?:vacuum|hoover|roomba|robot)\b/i, GARAGE = /\bgarage\b/i, WINDOW = /\bwindows?\b/i, MOVES = /\b(?:motion|presence|occupancy)\b/i;
const OPEN = new Set(["open", "opening"]), SHUT = new Set(["closed", "closing"]);
/** The pictures of a thing by its name and how it stands, the second lying over the first, and how bright or open it is from 0 to 1. */
export function housePictures(name, state) {
  const level = Number(/(\d{1,3})%$/.exec(state)?.[1] ?? NaN) / 100, word = state.replace(/^at .*|[,].*$/s, ""), on = word === "on" || level > 0 || word === "playing", full = Number.isFinite(level) ? level : on || OPEN.has(word) ? 1 : 0;
  if (/^unlock/.test(word)) return { files: ["unlocked"], part: 1 }; if (/^lock/.test(word)) return { files: ["lock"], part: 0 };
  if (/^(?:dis)?arm|\balarm\b/i.test(`${word} ${name}`) && !/clock/i.test(name)) return { files: ["alarm"], part: 1 };
  if (/° now|^set to/.test(state)) return { files: ["climate"], part: 1 }; if (/^-?[\d.]+°/.test(state)) return { files: ["temperature"], part: 1 };
  if (/^[\d.]+(?:%| ?\p{L}+[²³]?)$/u.test(state)) return { files: [/humid/i.test(name) ? "humidity" : "power"], part: 1 };
  if (BLIND.test(name)) return { files: ["cover", "blind"], part: full };
  if (OPEN.has(word) || SHUT.has(word)) return { files: [GARAGE.test(name) ? OPEN.has(word) ? "garage" : "garageshut" : `${WINDOW.test(name) ? "window" : "door"}${OPEN.has(word) ? "open" : ""}`], part: full };
  if (/^(?:someone|nobody)/.test(word) || MOVES.test(name)) return { files: ["motion"], part: on ? 1 : 0 };
  if (FAN.test(name)) return { files: ["fan", "blades"], part: full }; if (LAMP.test(name)) return { files: on ? ["light", "lit"] : ["light"], part: full };
  if (SHOWS.test(name) || /^(?:playing|paused)$/.test(word)) return { files: [on || word === "paused" ? "tvon" : "tv"], part: full };
  if (ROBOT.test(name) || /^(?:cleaning|docked|returning)$/.test(word)) return { files: ["vacuum"], part: on ? 1 : 0 }; if (WARM.test(name)) return { files: ["climate"], part: full };
  if (/\block\b/i.test(name)) return { files: ["lock"], part: 0 }; if (/\bdoor\b/i.test(name)) return { files: ["door"], part: 0 }; if (WINDOW.test(name)) return { files: ["window"], part: 0 };
  return { files: [PLUG.test(name) ? "switch" : "other"], part: full };
}
const STANDS = /^(.{1,160}?)( (?:is|are) )((?:not answering|someone is there|nobody there|at \d{1,3}%|set to [\d.]+ degrees|-?[\d.]+(?: ?[°%\p{L}\/²³µ]{1,8})?(?: now)?|[a-z]{2,16}(?: [a-z]{2,12})?))((?:, (?:set to [\d.]+°|\d{1,3}%|[a-z ]{2,16}))?)(\.)$/su;
const READS = /^(.{1,80}?)(: )(-?[\d.]+(?:°[CF]?|%))(\.)$/su, STILL = /^(I asked, but )(.{1,80}?)( still says )(.{1,40})(\.)$/su, NONE = /^None of the \d+ (.{2,20}) is (on|open|unlocked|playing)\.$/su, RAN = /^I ran (.{1,120})\.$/su;
const NOT_A_THING = /^(?:your|my) home\b|^(?:that|it|this|there|which|what)\b|^Home Assistant\b/i;
const names = text => text.split(/(?:, | and )/).filter(Boolean);
/** What she says about the home as rows of { things, parts, tone }, or null when a sentence of it is none of these. */
export function readHouse(text) {
  if (text.length > 700) return null;
  const rows = [];
  for (const line of text.split(/(?<=\.) (?=\S)/u)) {
    let hit;
    if (NOT_A_THING.test(line)) return null;
    if ((hit = NONE.exec(line))) rows.push({ things: [housePictures(hit[1], hit[2] === "on" || hit[2] === "playing" ? "off" : hit[2] === "open" ? "closed" : "locked")], parts: [part("line", line)], tone: "calm" });
    else if ((hit = RAN.exec(line))) rows.push({ things: [{ files: ["scene"], part: 1 }], parts: [part("line", line)], tone: "on" });
    else if ((hit = STILL.exec(line))) rows.push({ things: [housePictures(hit[2], hit[4])], parts: [part("line", line)], tone: "off" });
    else if ((hit = READS.exec(line))) rows.push({ things: [housePictures(hit[1], hit[3])], parts: [part("lead", hit[1]), part("mark", hit[2]), part("most", hit[3]), part("mark", hit[4])], tone: "on" });
    else if ((hit = STANDS.exec(line))) {
      const state = hit[3] + hit[4], off = /^(?:off|closed|closing|idle|standby|docked|nobody there|away)/.test(state), dead = state === "not answering", more = hit[4] ? [part("mark", ", "), part("rest", hit[4].slice(2))] : [];
      rows.push({ things: names(hit[1]).slice(0, 4).map(name => housePictures(name, state)), parts: [part("lead", hit[1]), part("mark", hit[2]), part("most", hit[3]), ...more, part("mark", hit[5])], tone: dead ? "dead" : off ? "off" : "on" });
    } else return null;
  }
  return rows.length && rows.length < 12 ? rows : null;
}
/** "The wheel stopped at Anna and Ben." */
export function readWheel(text) { const hit = /^(The wheel stopped at)( )(.{1,200})(\.)$/su.exec(text); return hit && [part("lead", hit[1]), part("mark", hit[2]), part("most", hit[3]), part("mark", hit[4])]; }

/**
 * @param {Element} node her answer as it was drawn  @param {string} source "home" or "wheel"
 * @param {{ say?: (text: string) => string, thing?: (words: string) => string }} by the owner's language, and the picture of what the wheel chose
 * @returns {boolean} whether it is a card now
 */
export function dressHouse(node, source, { say = text => text, thing = () => "" } = {}) {
  if (source !== "home" && source !== "wheel") return false;
  const first = node.children?.[0]; if (first?.tagName !== "P" || node.children.length > 1 || first.children.length) return false;
  const text = first.textContent, rows = source === "home" ? readHouse(text) : null, wheel = source === "wheel" ? readWheel(text) : null;
  if (!rows && !wheel || say(text) !== text) return false;
  const document = node.ownerDocument, make = (name, kind, words) => { const made = document.createElement(name); made.className = kind; if (words !== undefined) made.textContent = words; return made; };
  const words = parts => { const box = make("span", "house-words"); box.append(...parts.map(({ kind, text }) => make("span", kind === "mark" ? "money-mark" : `house-${kind}`, text))); return box; };
  first.textContent = "";
  if (wheel) {
    const sign = make("span", "wheel-sign"), chosen = thing(wheel[2].text); sign.setAttribute("aria-hidden", "true"); first.className = "house-card wheel-card"; first.append(sign, words(wheel));
    if (chosen) { const picture = make("span", "wheel-thing"); picture.setAttribute("aria-hidden", "true"); picture.style.setProperty("--thing", `url("${chosen}")`); first.append(picture); }
    return true;
  }
  first.className = "house-card"; if (rows.length > 1) first.dataset.many = "true";
  rows.forEach((row, at) => {
    const box = make("span", "house-row"), things = make("span", "house-things"); box.dataset.tone = row.tone; things.setAttribute("aria-hidden", "true");
    things.append(...row.things.map(({ files, part: full }) => { const each = make("span", "house-thing"); each.style.setProperty("--part", full); each.append(...files.map(file => { const layer = make("i", `house-${file}`); layer.style.setProperty("--thing", `url("./assets/house/${file}.webp")`); return layer; })); return each; }));
    if (at) first.append(make("span", "money-mark", " ")); box.append(things, words(row.parts)); first.append(box);
  });
  return true;
}
