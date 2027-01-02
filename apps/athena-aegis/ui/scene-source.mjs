/**
 * BLENDER-1: the words behind Athena's 3D scenes. Pure: no DOM, no files.
 *
 * A scene is a short list, one thing on each line, that she writes and the
 * owner can read and change. readScene() turns it into plain numbers for
 * Blender. Nothing in the list is ever run as code.
 */
import { RegExp } from "./kept-pattern.mjs";
import { SHAPES_3D, THINGS, boundsOf, buildShape, buildThing, scaled, thingNamed } from "./scene-things.mjs";

export const SCENE_LIMITS = Object.freeze({ words: 3000, lines: 24, parts: 400, copies: 12, letters: 24 });
export const LOOKS_3D = Object.freeze({ studio: "Bright studio", dark: "Dark studio", sunset: "Sunset", night: "Night" });
const FINISHES = ["matte", "glossy", "metal", "glass", "glow", "wood", "marble"], MOVES = ["spin", "bounce", "float", "swing"];
const COLORS = { red: "#c8372f", orange: "#ee7d2b", yellow: "#f2c230", green: "#3f8f4a", blue: "#2c6fc4", purple: "#7a48b5", violet: "#7a48b5", pink: "#ee82ab", brown: "#7a4e2d", black: "#1b1d22", white: "#f5f2ec", gray: "#8a8f98", grey: "#8a8f98", gold: "#dba52a", golden: "#dba52a", silver: "#c3c8cf", bronze: "#a9713a", copper: "#c0703f", turquoise: "#2fb5ad", teal: "#1f8a8a", cyan: "#38c3e0", navy: "#1f3260", beige: "#dccbaa", cream: "#f3e8d0", tan: "#c9a57a", magenta: "#d0358f", maroon: "#7a2430", lime: "#9ad13c", lavender: "#b9a4e0", "light blue": "#8cc6ee", "dark blue": "#1f3f7d", "light green": "#9bd38a", "dark green": "#23573a" };
const METALS = /^(?:gold(?:en)?|silver|bronze|copper|chrome|steel)$/i;
const squeeze = text => String(text ?? "").replace(/\s+/g, " ").trim();
const colorOf = word => { const w = squeeze(word).toLowerCase(); return /^#[0-9a-f]{6}$/.test(w) ? w : /^#[0-9a-f]{3}$/.test(w) ? `#${[...w.slice(1)].map(c => c + c).join("")}` : COLORS[w] ?? (w === "chrome" || w === "steel" ? COLORS.silver : ""); };
const finishOf = word => { const w = squeeze(word).toLowerCase(); return FINISHES.includes(w) ? w : { metallic: "metal", shiny: "glossy", wooden: "wood", glowing: "glow", "see-through": "glass", transparent: "glass", stone: "matte", plastic: "glossy" }[w] ?? ""; };

// ── What was asked for ────────────────────────────────────────
const LEAD = /^(?:(?:hey |ok |okay )?athena[,:]? )?(?:(?:can|could|would|will) you (?:please )?|please |i (?:want|need) you to |i(?:'d| would) like you to |let's )?(?:use blender to |in blender,? )?/i;
const MAKE = /^(?:make|create|build|model|design|sculpt|render|generate|animate|draw|i (?:want|need|would like)|i'd like)\b(?: (?:me|us|up))?/i;
const IN_3D = /\b(?:3-?d|three[- ]dimensional|in blender|with blender|us(?:e|ing) blender|blender (?:scene|model|render|animation))\b/i;
// Other pages build these, or they are not a scene at all.
const OTHER = /\b(?:games?|apps?|website|web ?page|charts?|graphs?|plots?|molecules?|proteins?|room|floor ?plan|kitchen|maps?|globe view|print(?:er|able|ed|ing)?|glasses|movie ticket|code|script|python|javascript|html|scan|photos?|pictures? of (?:me|my))\b/i;
const NOUN = /\b(?:(?:3-?d|three[- ]dimensional|blender) )+(?:(?:models?|scenes?|objects?|renders?|renderings?|animations?|pictures?|images?|versions?|designs?|sculptures?|figures?|logos?|text)\b)?/ig;
/** {brief, film} for a request to build something in 3D, else null. */
export function parseSceneRequest(content) {
  const raw = squeeze(String(content ?? "").replace(/[’]/g, "'"));
  if (!raw || raw.length > 900 || !IN_3D.test(raw)) return null;
  const said = raw.slice(LEAD.exec(raw)[0].length);
  if (!MAKE.test(said) || OTHER.test(said)) return null;
  const brief = squeeze(said.replace(MAKE, " ").replace(/\b(?:in|with|using) (?:3-?d|blender|three dimensions)\b/gi, " ").replace(NOUN, " ").replace(/^\s*(?:(?:an?|the|some|one)\s+)?(?:of|with|showing|that says|saying)\s+/i, m => /says|saying/i.test(m) ? "that says " : " ").replace(/[.!?]+$/, "")).replace(/^(?:an?|the|some|one)$/i, "");
  const film = /\b(?:animat\w*|spinning|turning|rotating|moving|bouncing|floating)\b/i.test(said);
  return Object.freeze({ brief: /[\p{L}\p{N}]/u.test(brief.replace(/^(?:of|it|something|anything)$/i, "")) ? brief : "", film });
}
export const lookIn = words => /\b(?:at night|night(?:time)?|moonlight|midnight|dark sky)\b/i.test(words) ? "night" : /\b(?:sunset|sunrise|dusk|dawn|golden hour)\b/i.test(words) ? "sunset" : /\b(?:dark (?:background|studio)|black background|dramatic|neon)\b/i.test(words) ? "dark" : "studio";

/**
 * The list for something she can build without thinking: one thing she knows,
 * with at most a color, a finish and a light, or words as solid letters.
 * "" for everything else.
 */
export function plainScene(brief) {
  const said = squeeze(brief).replace(/[.!?]+$/, ""), look = lookIn(said);
  const letters = /^(?:(.*?)\s*\b(?:letters|text|words?|sign|name|logo)\b(?: (?:that says?|saying|reading|spelling|of|for))?|that says?|saying)\s*:?\s*["“']?([\p{L}\p{N}][\p{L}\p{N} &!'.-]{0,23}?)["”']?(?:\s+in\s+(.+))?$/iu.exec(said) ?? /^(?:my name,? |the (?:name|words?) )["“']?()([\p{L}\p{N}][\p{L}\p{N} &!'.-]{0,23}?)["”']?(?:\s+in\s+(.+))?$/iu.exec(said);
  // "KYLE in gold letters".
  const styled = !letters && /^["“']?([\p{L}\p{N}][\p{L}\p{N} &!'.-]{0,23}?)["”']? (?:in|as|with) ((?:\w+ ){0,4})(?:letters|text)$/iu.exec(said);
  if (styled) return plainScene(`${styled[2]}letters saying ${styled[1]}`);
  const quoted = !letters && /["“]([^"”]{1,24})["”]/.exec(said);
  if (letters || quoted) {
    const text = squeeze(letters ? letters[2] : quoted[1]), style = squeeze(letters ? `${letters[1] ?? ""} ${letters[3] ?? ""}` : said.replace(quoted[0], " ")).toLowerCase().split(/[^a-z]+/);
    // "my name in gold" does not say what the name is.
    if (/^(?:in|of|with|my name|for|on)\b/i.test(text)) return "";
    const color = style.map(colorOf).find(Boolean) ?? COLORS.gold, finish = style.map(finishOf).find(Boolean) ?? (style.some(w => METALS.test(w)) || color === COLORS.gold ? "metal" : "glossy");
    return `Look: ${look === "studio" ? "dark" : look}\nLetters | letters "${text}" | 100 x 12 x 30 | ground | ${color} | ${finish}`;
  }
  let rest = said.toLowerCase().replace(/\b(?:at|in|on|with|under) (?:the |a )?(?:night(?:time)?|moonlight|midnight|sunset|sunrise|dusk|dawn|dark (?:background|studio)|black background)\b/g, " ").replace(/^(?:of )?(?:an?|the|one|some|my)\s+/, "");
  let color = "", finish = "", move = "";
  const words = squeeze(rest).split(" ");
  for (const [test, take] of [[w => MOVES.find(m => w === { spin: "spinning", bounce: "bouncing", float: "floating", swing: "swinging" }[m] || m === "spin" && /^(?:turning|rotating)$/.test(w)), v => { move ||= v; }], [colorOf, v => { color ||= v; }], [finishOf, v => { finish ||= v; }]])
    for (let i = 0; i < words.length; i++) { const got = test(words[i]); if (got) { take(got); if (METALS.test(words[i])) finish ||= "metal"; words.splice(i--, 1); } }
  rest = squeeze(words.join(" ")).replace(/^(?:(?:cute|little|small|big|simple|nice|cool|pretty|beautiful|tiny|large|realistic|old|new|modern|and|made of|animated|detailed) )+/, "");
  const thing = thingNamed(rest) || thingNamed(said.toLowerCase().replace(/^(?:an?|the) /, ""));
  if (!thing) return "";
  // Only the few finishes that suit any thing are taken for all of it.
  return `Look: ${look}\n${thing.replace(/^./, c => c.toUpperCase())} | ${thing} | normal | ground | ${color || "own"} | ${finish || "own"}${move ? ` | ${move}` : ""}`;
}

/** What she is asked. `before` is the list as it stands, for a change. */
export function scenePrompt(brief, before = "") {
  const quote = text => `"${squeeze(text).replace(/"/g, "'").slice(0, 900)}"`;
  // A small model overlooks what is ready, so what the request names is said again.
  const said = squeeze(brief).toLowerCase().split(/[^\p{L}]+/u), ready = [...new Set(said.flatMap((w, i) => [thingNamed(`${w} ${said[i + 1] ?? ""}`), thingNamed(w)]).filter(Boolean))];
  return `Plan a small 3D scene for this request: ${quote(brief)}
${before ? `This is the scene as it stands:\n${before}\nWrite the whole list again with the change made. Keep every other line as it is.\n` : ""}If the request is sexual, or asks for a real, named, living or recently living person, reply with only the word NO.
Otherwise reply with only the list, one thing on each line, in exactly this layout:
name | thing or shape | size | where | color | finish
Things that are ready to use: ${THINGS.join(", ")}.
${ready.length ? `Use these ready things, they are in the request: ${ready.join(", ")}.\n` : ""}Shapes, for everything else: ${SHAPES_3D.join(", ")}.
size: "normal", "small" or "big" for a thing. For a shape its width x depth x height in centimeters. A mug is about 23 tall, a cat 50, a table 50, a tree 150, a house 150.
where: "ground", or a place beside something on an earlier line: "on NAME", "left of NAME", "right of NAME", "behind NAME", "in front of NAME", "front side of NAME", "both sides of NAME", "5 on NAME", "6 around NAME".
color: a hex code, or "own" for a thing in its usual color. finish: matte, glossy, metal, glass, glow, wood, marble or own.
If something should move, end its line with | spin, | bounce, | float or | swing.
This is how "a garden with a snail at sunset" looked:
Look: sunset
Lawn | cylinder | 300 x 300 x 8 | ground | #5f9e46 | matte
Tree | tree | small | on Lawn, back left | own | own
Snail body | capsule | 50 x 16 x 14 | on Lawn, front | #d9b48a | matte
Snail shell | ball | 34 x 24 x 34 | on Snail body | #a8623a | glossy
Snail eyes | ball | 5 x 5 x 5 | 2 on Snail body, left | #22252b | glossy
Flowers | flower | small | 5 around Snail body | #e8567a | own
Look is studio, dark, sunset or night. Now write the list for the request above, 2 to 10 lines. Use a ready thing wherever one fits, and shapes for the rest, from the ground up.`;
}

// ── Reading the list ──────────────────────────────────────────
const cells = line => line.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+/, "").replace(/^\||\|$/g, "").split("|").map(squeeze);
const SIZES = { small: 0.6, tiny: 0.35, normal: 1, own: 1, big: 1.6, large: 1.6, huge: 2.5 };
/** Only what the page understands, one thing on each line; "" when nothing could be read. */
export function sceneLines(reply) {
  const text = String(reply ?? "").replace(/\r|```\w*/g, "").replace(/\*\*/g, "").replace(new RegExp(`\\s*\\n\\s*\\|\\s*(${MOVES.join("|")})\\s*\\|?\\s*$`, "gim"), " | $1"), look = Object.keys(LOOKS_3D).find(l => new RegExp(`^\\W*look\\W+${l}\\b`, "im").test(text)) ?? "studio";
  const kept = text.split("\n").map(cells).filter(c => c.length >= 4 && kindOf(c[1])).slice(0, SCENE_LIMITS.lines).map(c => c.slice(0, 7).join(" | "));
  return kept.length ? `Look: ${look}\n${kept.join("\n")}`.slice(0, SCENE_LIMITS.words) : "";
}
export const declined = reply => /^["'*]*no\b["'*.]*(?:$|[.,!\n] ?)/i.test(squeeze(reply));
function kindOf(word) {
  const letters = /^(?:letters|text)\b\W*(.+?)\W*$/i.exec(word ?? "");
  if (letters) return { shape: "letters", text: letters[1].slice(0, SCENE_LIMITS.letters) };
  const w = squeeze(word).toLowerCase().replace(/^(?:an?|the) /, "");
  if (SHAPES_3D.includes(w)) return w === "letters" ? null : { shape: w };
  const shape = { cube: "box", "rounded box": "round box", sphere: "ball", hemisphere: "half ball", dome: "half ball", torus: "ring", tube: "cylinder", disc: "cylinder", disk: "cylinder", crescent: "moon", egg: "ball", oval: "ball" }[w], thing = shape ? "" : thingNamed(w);
  return shape ? { shape } : thing ? { thing } : null;
}
const sizeOf = (word, thing) => {
  const n = (squeeze(word).match(/\d+(?:\.\d+)?/g) ?? []).map(Number).filter(v => v > 0).map(v => Math.min(v, 5000));
  if (thing) return n.length === 1 ? { tall: n[0] } : n.length >= 3 ? { tall: n[2] } : { by: SIZES[squeeze(word).toLowerCase()] ?? 1 };
  return { box: n.length >= 3 ? n.slice(0, 3) : n.length === 2 ? [n[0], n[0], n[1]] : n.length ? [n[0], n[0], n[0]] : [30, 30, 30].map(v => v * (SIZES[squeeze(word).toLowerCase()] ?? 1)) };
};
/** The earlier line a place speaks of: its name, or the kind of thing it is. */
const spokenOf = (name, items) => {
  const w = squeeze(name).toLowerCase().replace(/^(?:the|an?) /, "");
  return items.findLast(i => i.name.toLowerCase() === w) ?? items.findLast(i => i.kind === w || i.kind === thingNamed(w)) ?? items.findLast(i => w && (i.name.toLowerCase().includes(w) || w.includes(i.name.toLowerCase())));
};
/**
 * How long the longest side of a thing is shown beside others. At their true sizes a mug would be
 * a dot on its table and a cat a dot beside its house, so the small ones are
 * shown larger and the large ones smaller, as in a picture book.
 */
const shown = long => 60 * (long / 60) ** 0.45;
/** What something stands on or beside comes before it, however the list was written. */
function inOrder(lines) {
  const out = [], left = [...lines], named = l => squeeze(l.c[0]).toLowerCase();
  while (left.length) {
    const at = left.findIndex(l => { const place = squeeze(l.c[3]).toLowerCase(); return !left.some(o => o !== l && named(o) && named(o) !== named(l) && new RegExp(`\\b(?:of|on|onto|in|around|behind|beside|next to|above|over|inside) (?:the )?${named(o).replace(/[^\p{L}\p{N} ]/gu, ".")}(?=$|,)`, "u").test(place)); });
    out.push(...left.splice(Math.max(0, at), 1));
  }
  return out;
}
const overlap = (a, b) => [0, 1, 2].every(i => a.low[i] < b.high[i] - 1e-6 && b.low[i] < a.high[i] - 1e-6);
const shifted = (b, [x, y, z]) => ({ low: [b.low[0] + x, b.low[1] + y, b.low[2] + z], high: [b.high[0] + x, b.high[1] + y, b.high[2] + z] });

/** What everything else stands on. */
const WIDE = /\b(?:sea|ocean|water|lake|grass|lawn|meadow|sand|beach|snow|floor|ground)\b/i;
/** Blender draws the shadows itself, a house has its roof, and a circle of trees said twice is one circle. */
const useful = (l, i, all) => !/^shadows?$/i.test(l.c[0]) && !(l.kind.shape === "roof" && all.some(o => ["house", "castle"].includes(o.kind.thing)))
  && !(/^\d/.test(squeeze(l.c[3])) && all.findIndex(o => o.c.join() === l.c.join()) < i);

/**
 * {look, groups:[{name, at, spin, move, parts}]} in meters, ready for
 * blender.rs, or null. A place it does not understand is the ground, next to
 * what is already there, so nothing is lost and nothing hides inside another.
 */
export function readScene(text) {
  const all = String(text ?? ""), look = Object.keys(LOOKS_3D).find(l => new RegExp(`^\\s*look\\s*:\\s*${l}\\b`, "im").test(all)) ?? "studio";
  const items = [], groups = [], taken = [];
  let count = 0, floor = null;
  for (const { c, kind } of inOrder(all.split("\n").map(cells).map(c => ({ c, kind: c.length >= 2 ? kindOf(c[1]) : null })).map(l => l.kind?.thing && l.c[0].length > l.c[1].length && l.c[0].toLowerCase().endsWith(l.c[1].toLowerCase()) && thingNamed(l.c[0]) ? { c: l.c, kind: { thing: thingNamed(l.c[0]) } } : l).filter(l => l.kind).filter(useful).map(l => l.kind.shape === "half ball" && WIDE.test(l.c[0]) ? { c: l.c, kind: { shape: "cylinder" } } : l).slice(0, SCENE_LIMITS.lines))) {
    const place = squeeze(c[3]).toLowerCase(), color = colorOf(c[4]), finish = finishOf(c[5]), move = MOVES.find(m => [c[6], c[5]].some(w => new RegExp(`^${m}`, "i").test(w ?? ""))) ?? "", size = sizeOf(c[2], kind.thing);
    let parts = kind.thing ? buildThing(kind.thing, color, finish) : buildShape(kind.shape, size.box, color || "#b9bec7", finish || "matte", kind.text);
    let own = boundsOf(parts);
    if (kind.thing) { const long = Math.max(...own.high.map((v, i) => v - own.low[i])), by = size.tall ? size.tall / (own.high[2] - own.low[2]) : size.by * shown(long) / long; if (by !== 1) { parts = scaled(parts, by); own = boundsOf(parts); } }
    // A ring lies flat, so its height is how thick it is. A rock sits deep in the ground.
    const mid = [0, 1].map(i => (own.low[i] + own.high[i]) / 2), wide = own.high[0] - own.low[0], deep = own.high[1] - own.low[1], high = own.high[2] - own.low[2], base = kind.thing === "rock" ? 0 : own.low[2];
    const box = { low: [-wide / 2, -deep / 2, own.low[2] - base], high: [wide / 2, deep / 2, own.high[2] - base] };
    // The first wide, flat thing is what the others stand on. It grows to hold them all.
    // Water or grass is that too, wherever in the list it comes.
    const flat = !floor && (!items.length || WIDE.test(c[0])) && !kind.thing && /^(?:box|round box|cylinder)$/.test(kind.shape) && high < Math.min(wide, deep) * 0.12;
    const [, number, how, named] = /^(?:(\d{1,2}|two|three|four|five|six|eight|ten) )?(?:\w+ )??(on top of|on|onto|left of|to the left of|right of|to the right of|behind|in front of|on the front (?:side )?of|front side of|front of|both sides of|either side of|sides of|beside|next to|around|above|over|under|inside|in) (.+)$/.exec(place) ?? [];
    const words = { two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10 }, [target, ...more] = (named ?? "").split(/\s*,\s*/), spoken = named && spokenOf(target, items), by = spoken && !(spoken === floor && /^on/.test(how) && !/^(?:front|back|left|right)/.test(more[0] ?? "")) ? spoken : null, aside = more.join(" ");
    const copies = Math.min(SCENE_LIMITS.copies, Math.max(1, Number(number) || words[number] || (how === "around" ? 6 : 1)));
    const sky = !/^(?:on|in|front|both|either|sides)/.test(how ?? "") && (kind.thing === "cloud" || ["star", "moon"].includes(kind.shape) && items.length > 0) || /\b(?:sky|air)\b/.test(place);
    const b = flat || sky ? undefined : by?.box, centre = b && [0, 1].map(i => (b.low[i] + b.high[i]) / 2), span = b && [0, 1, 2].map(i => b.high[i] - b.low[i]), gap = b ? Math.max(wide, deep) * 0.12 + Math.min(span[0], span[1]) * 0.05 : 0;
    const dx = /\bleft\b/.test(aside) ? -1 : /\bright\b/.test(aside) ? 1 : 0, dy = /\bfront\b/.test(aside) ? -1 : /\bback\b/.test(aside) ? 1 : 0;
    let places = [];
    if (!b) {
      const right = Math.max(0, ...taken.map(t => t.high[0])), left = Math.min(0, ...taken.map(t => t.low[0]));
      // The first thing is in the middle, the next ones stand to its right and left by turns.
      const row = Array.from({ length: copies }, (_, i) => (i - (copies - 1) / 2) * wide * 1.15);
      places = row.map(x => [taken.length ? x + (right <= -left ? right + wide * (copies * 0.575 + 0.1) : left - wide * (copies * 0.575 + 0.1)) : x, 0, 0]);
      if (floor) places = places.map(([x, y]) => [x, y, floor.top]);
      if (how === "around" && taken.length && !sky) places = places.map((_, i) => { const t = (i + 0.5) / copies * 2 * Math.PI, far = Math.max(right, -left) + wide; return [Math.cos(t) * far, Math.sin(t) * far, floor?.top ?? 0]; });
      if (flat && items.length) places = [[0, 0, -high]];
      // Behind and above the rest, side by side, now higher and now lower.
      if (sky && taken.length) {
        const tall = Math.max(high, ...taken.map(t => t.high[2])), broad = Math.max(right - left, wide * copies * 1.5), up = taken.filter(t => t.sky).length;
        places = places.map((_, i) => [(left + right) / 2 + (copies > 1 ? (i / (copies - 1) - 0.5) * broad * 1.25 : [0.42, -0.42, 0.1][up % 3] * broad), Math.max(...taken.map(t => t.high[1])) + deep, tall * [0.98, 0.8, 1.08, 0.9][(i + up) % 4]]);
      }
    } else if (/front/.test(how) && how !== "in front of" || how === "both sides of" || how === "either side of" || how === "sides of") {
      // Stuck on: half in, half out. "high" and "low" say where.
      const up = b.low[2] + span[2] * (/\b(?:high|top|up)\b/.test(aside) ? 0.76 : /\b(?:low|bottom)\b/.test(aside) ? 0.24 : 0.5) - high / 2;
      if (/front/.test(how)) { const row = copies > 1 ? Array.from({ length: copies }, (_, i) => (i / (copies - 1) - 0.5) * Math.max(0, span[0] * 0.5)) : [dx * span[0] * 0.27]; places = row.map(x => [centre[0] + x, b.low[1] - deep * 0.15, up]); }
      // An ear sticks to a head, but a gift stands on the ground beside the tree.
      else if (THINGS.includes(by.kind) && wide > span[0] * 0.15 || kind.thing) places = [-1, 1].map(s => [centre[0] + s * (span[0] / 2 + wide / 2 + gap), centre[1], b.low[2]]);
      else places = [-1, 1].map(s => [centre[0] + s * (span[0] / 2 + wide * 0.42), centre[1], up]);
    } else if (/^(?:on|onto|on top of|in|inside|above|over)$/.test(how)) {
      const up = /in/.test(how) ? b.low[2] + span[2] * 0.15 : by.top + (/above|over/.test(how) ? Math.max(high, span[2]) * 0.35 : 0), room = [Math.max(0, span[0] - wide) / 2 * by.flat, Math.max(0, span[1] - deep) / 2 * by.flat];
      if (copies > 1) places = Array.from({ length: copies }, (_, i) => { const t = (i + 0.5) / copies * 2 * Math.PI + (copies === 2 ? Math.PI / 2 : 0); return copies === 2 ? [centre[0] + dx * room[0] + (i - 0.5) * wide * 1.5, centre[1] + dy * room[1] * 0.7, up] : [centre[0] + Math.cos(t) * room[0] * 0.72, centre[1] + Math.sin(t) * room[1] * 0.72, up]; });
      else {
        const spot = (x, y) => [centre[0] + x * room[0] * 0.72, centre[1] + y * room[1] * 0.72, up], free = p => !taken.some(t => t !== b && overlap(shifted(box, [p[0], p[1], p[2] + 1e-3]), t));
        // Where she put it, else the nearest free spot on the same thing.
        places = [[dx, dy], [0, 0], [-1, 0], [1, 0], [-1, -1], [1, -1], [0, -1], [-1, 1], [1, 1], [0, 1]].map(([x, y]) => spot(x, y)).filter((p, i) => i === 0 || room[0] + room[1] > 0).filter((p, i, list) => free(p) || i === list.length - 1).slice(0, 1);
        if (!free(places[0])) places = [spot(dx, dy)];
      }
    } else {
      const base = b.low[2], off = [span[0] / 2 + wide / 2 + gap, span[1] / 2 + deep / 2 + gap];
      if (how === "around") {
        // Turned until the circle runs into as little as it can.
        const ring = turn => Array.from({ length: copies }, (_, i) => { const t = (i + 0.5 + turn) / copies * 2 * Math.PI; return [centre[0] + Math.cos(t) * off[0] * 1.08, centre[1] + Math.sin(t) * off[1] * 1.08, base]; });
        const hits = list => list.filter(p => taken.some(t => t !== b && overlap(shifted(box, [p[0], p[1], p[2] + 1e-3]), t))).length;
        places = [0, 0.5, 0.25, 0.75, 0.12, 0.37, 0.62, 0.87].map(ring).reduce((best, list) => hits(list) < hits(best) ? list : best);
      }
      else {
        const [x, y] = /left/.test(how) ? [-1, 0] : /right|beside|next/.test(how) ? [1, 0] : how === "behind" ? [0, 1] : [0, -1];
        places = Array.from({ length: copies }, (_, i) => [centre[0] + x * (off[0] + i * wide * 1.15) + (y ? (i - (copies - 1) / 2) * wide * 1.15 + dx * span[0] * 0.3 : 0), centre[1] + y * off[1] + (x ? dy * span[1] * 0.3 : 0), base]);
        for (let i = 0; i < 6 && !y && places.some(p => taken.some(t => t !== b && !t.under?.includes(by) && overlap(shifted(box, p), t))); i++) places = places.map(p => [p[0] + x * wide * 0.6, p[1], p[2]]);
      }
    }
    const name = (c[0] || kind.thing || kind.shape).slice(0, 40);
    count += parts.length * places.length;
    if (count > SCENE_LIMITS.parts) break;
    const boxes = places.map(p => shifted(box, p)), whole = { low: [0, 1, 2].map(i => Math.min(...boxes.map(x => x.low[i]))), high: [0, 1, 2].map(i => Math.max(...boxes.map(x => x.high[i]))) };
    // Round things hold what stands on them only near their middle, a little lower than their top.
    const rounded = ["ball", "half ball", "rock", "cloud", "cone", "pyramid", "pine", "mountain"].includes(kind.thing ?? kind.shape);
    items.push({ name, kind: kind.thing ?? kind.shape, box: whole, top: whole.high[2] - (rounded ? (whole.high[2] - whole.low[2]) * 0.06 : 0), flat: rounded ? 0.45 : 1 });
    if (sky) whole.sky = true;
    if (by && b) whole.under = [by, ...(by.box.under ?? [])];
    // Beside the floor's middle there is room, so it does not push the others away.
    if (flat) floor = Object.assign(items.at(-1), { group: groups.length }); else taken.push(whole);
    for (const p of places) groups.push({ name, at: [p[0], p[1], p[2] - base], move, parts: scaled(parts.map(q => ({ ...q, at: [q.at[0] - mid[0], q.at[1] - mid[1], q.at[2]] })), 0.01) });
  }
  if (floor && taken.length) {
    // It lies under the middle of them, a little wider than they need.
    const g = groups[floor.group], ends = [0, 1].map(i => [Math.min(...taken.map(t => t.low[i])), Math.max(...taken.map(t => t.high[i]))]), round = floor.kind === "cylinder";
    let need = ends.map(([a, b]) => (b - a) * 1.2); if (round) need = [Math.hypot(...need), Math.hypot(...need)].map(v => v * 0.92);
    const own = [0, 1].map(i => floor.box.high[i] - floor.box.low[i]), fit = need.map((v, i) => Math.max(v, Math.min(own[i], v * 1.15)) / own[i]);
    [0, 1].forEach(i => { g.at[i] = (ends[i][0] + ends[i][1]) / 2; });
    g.parts = g.parts.map(p => ({ ...p, size: [p.size[0] * fit[0], p.size[1] * fit[1], p.size[2]] }));
  }
  for (const g of groups) g.at = g.at.map(v => v * 0.01);
  return groups.length ? { look, groups } : null;
}
/** What is wrong with a changed list, in plain words, or "". */
export function sceneProblem(text) {
  const lines = String(text ?? "").split("\n").filter(line => line.includes("|"));
  if (!lines.length) return "The list has nothing in it. Each line is a thing: name | thing | size | where | color | finish.";
  const odd = lines.find(line => !kindOf(cells(line)[1]));
  return odd ? `“${cells(odd)[1] || cells(odd)[0]}” is not a thing she can build. Use one of these: ${[...SHAPES_3D.slice(0, 6), ...THINGS.slice(0, 6)].join(", ")}…` : "";
}
/** Changes that need no thinking: a color, a finish or the light of the whole scene. "" for the rest. */
export function plainChange(text, said) {
  const words = squeeze(said).replace(/[.!?]+$/, "").toLowerCase(), look = /^(?:(?:make|put|show|set) (?:it|this|that)(?: be)?|now|at|with|a|in)*\s*(?:at |a |in |with a |the )*(?:night|moonlight|sunset|sunrise|dark background|black background|dark studio|bright(?: studio)?|white background|studio)$/.test(words) ? /bright|white|^studio|\bstudio$/.test(words) && !/dark/.test(words) ? "studio" : lookIn(/background|studio/.test(words) ? words : `at ${words.split(" ").at(-1)}`) : "";
  if (look) return String(text).replace(/^\s*look\s*:.*$/im, `Look: ${look}`);
  const whole = /^(?:(?:please )?(?:make|paint|color|turn) (?:it|this|that|the whole thing|everything)(?: (?:all|into|in|out of|to))? )?((?:light |dark )?\w+)(?: (\w+))?$/.exec(words);
  if (!whole) return "";
  const color = colorOf(whole[1]) || colorOf(whole[2]), finish = finishOf(whole[1]) || finishOf(whole[2]) || (METALS.test(whole[1]) ? "metal" : "");
  if (!color && !finish || whole[2] && !(colorOf(whole[1]) || finishOf(whole[1])) || whole[2] && !(colorOf(whole[2]) || finishOf(whole[2]))) return "";
  const lines = String(text).split("\n"), things = lines.filter(line => line.includes("|"));
  // With several things in it, "make it red" could mean any of them.
  if (things.length !== 1) return "";
  return lines.map(line => { if (!line.includes("|")) return line; const c = cells(line); while (c.length < 6) c.push("own"); if (color) c[4] = color; if (finish) c[5] = finish; return c.join(" | "); }).join("\n");
}
export function sceneTitle(brief) {
  const words = squeeze(brief).replace(/^(?:of |that says |an? |the |some )+/i, "").replace(/[.!?]+$/, ""), short = words.length <= 60 ? words : words.slice(0, 60).replace(/\s+\S*$/, "");
  return (short || "3D scene").replace(/^./u, c => c.toUpperCase());
}
export function sceneProgress({ phase, step, steps } = {}, film = false) {
  return phase === "drawing" && film ? `Drawing picture ${Math.max(1, step)} of ${steps}…` : phase === "drawing" ? "Blender is drawing it…" : phase === "unpacking" ? "Unpacking Blender. This happens once…" : "Building it in Blender…";
}
