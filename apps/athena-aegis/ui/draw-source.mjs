/**
 * DRAW-1: what goes on the whiteboard. When the owner wants it, the plan the
 * model writes for a sketch, and where each part of it stands. No drawing.
 */
import { DOODLES } from "./vendor/board/doodles.mjs";
import { ABROAD } from "./draw-words.mjs";

const fold = text => String(text ?? "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const BOARD = "(?:the |my |your |a |our )?(?:white ?board|drawing board|sketch ?board|board)";

const READY = [["mind", "mind ?map"], ["week", "week(?:ly)? plan(?:ner)?|plan (?:for|of) (?:my|the) week"], ["todo", "to-?do (?:board|list)|kanban board|task board"], ["sides", "(?:list of )?pros and cons(?: list)?|for and against(?: list)?"], ["time", "time ?line"], ["family", "family tree"]];
/** { action: "open" | "new" | "find" | "start" | "note" | "sketch" | "look" | "clear", about } or null. */
export function parseDrawRequest(content) {
  const raw = String(content ?? "").replace(/\s+/g, " ").trim(); if (!raw || raw.length > 400) return null;
  const plain = raw.replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/i, "").replace(/ (?:please|for me)$/i, "").replace(/[’]/g, "'"), text = fold(plain);
  const is = pattern => new RegExp(`^(?:${pattern})$`).test(text), part = pattern => new RegExp(`^(?:${pattern})$`, "i").exec(plain)?.slice(1).find(Boolean)?.trim();
  if (is(`(?:open|show me|show|start|go to) ${BOARD}|/(?:draw|board|whiteboard)|(?:let's|let us|i want to) (?:draw|sketch|doodle)(?: (?:something|together))?`)) return { action: "open", about: "" };
  if (is(`(?:look at|see|read|check|explain) (?:${BOARD}|what i (?:drew|have drawn|sketched)(?: on ${BOARD})?|my (?:drawing|sketch|doodle))|what (?:did i draw|do you see on ${BOARD}|is on ${BOARD}|have i drawn)`)) return { action: "look", about: "" };
  if (is(`(?:clear|wipe|empty|erase) ${BOARD}`)) return { action: "clear", about: "" };
  if (is(`(?:open|start|make|create|give me|get|take|use)(?: me)? (?:a )?(?:new|fresh|clean|blank|another|empty) (?:whiteboard|drawing board|sketch ?board)`)) return { action: "new", about: "" };
  const ready = READY.find(([, words]) => is(`(?:open|start|make|create|set up|put|draw)(?: me)? (?:an? |my )?(?:empty |blank |new )?(?:${words}) (?:on|onto) ${BOARD}`)); if (ready) return { action: "start", about: ready[0] };
  const note = part(`(?:add|put|stick|write|leave|make|pin)(?: me)? (?:an? )?(?:sticky |quick )?note (?:on|onto|to) ${BOARD}(?:,|:)? ?(?:that says |saying |which says |with |to say |that )?(.+)`) ?? part(`(?:write|note down|jot down|jot|pin) (.+?) (?:on|onto|to) ${BOARD}`); if (note) return { action: "note", about: note.replace(/^["“'](.+)["”']$/, "$1") };
  const find = part("(?:open|show me|show|go to|find) (?:the |my )?(?:whiteboard|drawing board) (?:about|called|named|with|on|for) (.+)"); if (find) return { action: "find", about: find };
  const about = part("/(?:draw|board|whiteboard) (.+)") ?? part(`(?:draw|sketch|doodle|show|explain|put|map out) (?:me )?(.+?) (?:on|onto) ${BOARD}`) ?? part("(?:sketch|doodle)(?: me)?(?: out)? (.+)");
  // "Sketch a plan for my essay" is writing, "a sketch in Python" is code.
  return about && !/^(?:(?:a |the |an )?(?:plan|outline|draft|story|poem|letter|email|scene|code|program|script)\b|(?:something|anything|it|that|this)$)|\b(?:code|python|javascript|html)\b/i.test(about) ? { action: "sketch", about: about.replace(/^(?:how|what) /i, m => m.toLowerCase()) } : null;
}

// Everyday words for the drawings she knows.
const ALSO = { paper: "postcard", document: "postcard", form: "postcard", ballot: "envelope", vote: "envelope", pen: "pencil", signature: "pencil", desk: "table", mirror: "picture frame", window: "picture frame", soil: "garden", earth: "garden", field: "garden", glass: "cup", drink: "cup", pot: "bucket", pan: "frying pan", pitcher: "mug", screen: "television", monitor: "television", statute: "book", law: "book", sky: "cloud", steam: "cloud", coin: "purse", coins: "purse", twig: "tree", branch: "tree", trunk: "tree", wheat: "grass", straw: "grass", robot: "computer", satellite: "flying saucer", rocket: "airplane", muscle: "arm", plane: "airplane", aeroplane: "airplane", jet: "airplane", sea: "ocean", water: "ocean", wave: "ocean", lake: "pond", idea: "light bulb", lamp: "light bulb", bulb: "light bulb", storm: "lightning", electricity: "lightning", energy: "lightning", power: "lightning", plant: "house plant", seedling: "house plant", crop: "garden", phone: "cell phone", smartphone: "cell phone", mobile: "cell phone", mail: "envelope", email: "envelope", letter: "envelope", message: "envelope", time: "clock", home: "house", building: "skyscraper", office: "skyscraper", factory: "skyscraper", city: "skyscraper", person: "smiley face", people: "smiley face", user: "smiley face", customer: "smiley face", friend: "smiley face", team: "smiley face", student: "smiley face", human: "face", head: "face", forest: "tree", wood: "tree", snow: "snowflake", ice: "snowflake", fire: "campfire", flame: "campfire", heat: "campfire", food: "hamburger", meal: "hamburger", lunch: "sandwich", coffee: "coffee cup", tea: "teapot", bike: "bicycle", motorcycle: "motorbike", boat: "sailboat", ship: "cruise ship", tv: "television", glasses: "eyeglasses", doctor: "stethoscope", health: "stethoscope", medicine: "syringe", vaccine: "syringe", money: "purse", wallet: "purse", shopping: "basket", store: "basket", shop: "basket", school: "school bus", study: "book", learning: "book", read: "book", reading: "book", library: "book", write: "pencil", writing: "pencil", notes: "pencil", photo: "camera", picture: "camera", video: "television", film: "television", movie: "television", song: "guitar", sleep: "bed", rest: "bed", night: "moon", day: "sun", sunlight: "sun", sunshine: "sun", light: "sun", summer: "sun", winter: "snowman", weather: "cloud", vapor: "cloud", vapour: "cloud", rainfall: "rain", precipitation: "rain", tooth: "tooth", bunny: "rabbit", puppy: "dog", kitten: "cat", turtle: "sea turtle", hippo: "rhinoceros", hills: "mountain", mountains: "mountain", volcano: "mountain", beach: "palm tree", island: "palm tree", ball: "soccer ball", football: "soccer ball", soccer: "soccer ball", tennis: "tennis racquet", workout: "dumbbell", exercise: "dumbbell", gym: "dumbbell", travel: "suitcase", trip: "suitcase", luggage: "suitcase", holiday: "suitcase", ufo: "flying saucer", alien: "flying saucer", love: "flower", surprise: "birthday cake", party: "birthday cake", birthday: "birthday cake", pasta: "fork", dinner: "fork", eat: "fork", fruit: "apple", vegetable: "carrot", vegetables: "carrot", security: "key", lock: "key", password: "key", search: "eye", see: "eye", listen: "ear", hearing: "ear", speak: "megaphone", announce: "megaphone", launch: "hot air balloon", goal: "star", win: "crown", king: "crown", queen: "crown", leader: "crown", thought: "brain", mind: "brain", think: "brain", memory: "brain", calendar: "calendar", date: "calendar", plan: "calendar", math: "calculator", budget: "calculator", cost: "calculator", server: "computer", website: "laptop", app: "cell phone", program: "computer", data: "spreadsheet", table: "table", sum: "calculator", hospital: "hospital", emergency: "ambulance", delivery: "truck", road: "car", traffic: "traffic light", stop: "stop sign", warning: "stop sign", wind: "windmill", death: "skull", danger: "skull", tools: "hammer", build: "hammer", repair: "screwdriver", teddy: "teddy-bear", "t shirt": "t-shirt", shirt: "t-shirt", clothes: "t-shirt" };
const plainLetters = word => word.normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss");
const known = word => Object.hasOwn(DOODLES, word) ? word : Object.hasOwn(ALSO, word) ? ALSO[word] : Object.hasOwn(ABROAD, plainLetters(word)) ? ABROAD[plainLetters(word)] : "";
const single = word => [word, word.replace(/ies$/, "y"), word.replace(/(ch|sh|s|x)es$/, "$1"), word.replace(/s$/, "")].map(known).find(Boolean) ?? "";
/** The drawing that fits a name: the whole of it, else its last known word. */
export function doodleFor(name, { whole = false } = {}) {
  const words = fold(name).replace(/^[ld]'/, "").replace(/[^\p{L}\p{N} -]/gu, "").replace(/^(?:an?|the|some|my|one|two|three|el|la|le|les|il|der|die|das|os?|una?|une|ein|eine|uma?) /, "").trim(); if (!words) return "";
  const all = single(words); if (all || whole) return all; const list = words.split(" ");
  for (let size = Math.min(3, list.length); size > 0; size--) for (let at = list.length - size; at >= 0; at--) { const hit = single(list.slice(at, at + size).join(" ")); if (hit) return hit; }
  return "";
}
/** The kept drawings have few points. More along a gentle curve look like a pen; a sharp turn stays sharp. */
function smooth(points) {
  if (points.length < 3) return points; const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) || 1, out = [points[0]], last = points.length - 1;
  const lean = points.map((p, i) => { if (!i || i === last) return null; const a = points[i - 1], b = points[i + 1], u = far(a, p), v = far(p, b), one = { x: (p.x - a.x) / u, y: (p.y - a.y) / u }, two = { x: (b.x - p.x) / v, y: (b.y - p.y) / v }; return one.x * two.x + one.y * two.y < .3 ? null : { x: (one.x * v + two.x * u) / (u + v), y: (one.y * v + two.y * u) / (u + v) }; });
  for (let i = 1; i <= last; i++) {
    const p = points[i - 1], q = points[i], long = far(p, q), steps = Math.min(24, Math.max(1, Math.round(long / 7))), straight = { x: (q.x - p.x) / long, y: (q.y - p.y) / long }, from = lean[i - 1] ?? straight, to = lean[i] ?? straight;
    for (let k = 1; k <= steps; k++) { const t = k / steps, on = axis => (2 * t ** 3 - 3 * t * t + 1) * p[axis] + (t ** 3 - 2 * t * t + t) * from[axis] * long + (3 * t * t - 2 * t ** 3) * q[axis] + (t ** 3 - t * t) * to[axis] * long; out.push({ x: on("x"), y: on("y") }); }
  }
  return out;
}
/** A drawing as strokes of { x, y }, fitted to a box. */
export function doodleStrokes(name, box) {
  const strokes = (Object.hasOwn(DOODLES, name) ? DOODLES[name] : []).map(line => line.split(" ").map(p => p.split(",").map(Number))), all = strokes.flat(); if (!all.length) return [];
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1, k = Math.min(box.w / w, box.h / h), dx = box.x + (box.w - w * k) / 2, dy = box.y + (box.h - h * k) / 2;
  return strokes.map(s => smooth(s.map(([x, y]) => ({ x: dx + (x - x0) * k, y: dy + (y - y0) * k }))));
}

// The small model writes short lists well and graphs badly, so it lists the
// parts in order and says how they hang together. The arrows follow from that.
export const sketchPrompt = about => `Plan a small drawing that explains a subject. Answer in exactly this form and write nothing else.

Subject: baking bread
Title: Baking Bread
Kind: steps
1. Mix | flour, water and yeast | spoon
2. Knead | makes the dough stretchy | hand
3. Rise | yeast makes bubbles | bread
4. Bake | hot oven, 30 minutes | oven

Kind is "steps" when things happen in order, "cycle" when the last leads back to the first, or "parts" when they belong to one thing.
Use 3 to 7 lines. Before the | goes a name of one to three words, after it a true fact of two to five words, and last the English word for one common object, animal or plant that is easy to draw and shows it. Use a different object on every line.

Subject: ${about.replace(/[\r\n]+/g, " ").slice(0, 300)}`;

// In another language she sometimes translates these three words too.
const KINDS = [["cycle", /cycle|ciclo|zyklus|kreislauf/i], ["parts", /part|teile/i], ["steps", /step|pasos|étapes|schritte|passi|passos|etapas/i]];
const name = text => text.replace(/[*_`"“”]/g, "").replace(/\s+/g, " ").trim();
/** The model's lines as { title, kind, parts, arrows }, or null when they are no plan. */
export function readSketch(answer, about = "") {
  const parts = [], seen = new Set(); let title = "", kind = "";
  for (const raw of String(answer ?? "").split("\n")) {
    const line = raw.replace(/\*\*/g, "").trim(), head = /^(?:(title|t[ií]tulo|titre|titel|titolo)|kind|tipo|type|genre|art)\s*:\s*(.+)$/i.exec(line); if (head) { if (head[1]) title ||= name(head[2]).slice(0, 48); else kind ||= KINDS.find(([, words]) => words.test(head[2]))?.[0] ?? ""; continue; }
    const hit = /^(?:\d+[.)]|[-•*])\s+(.+)$/.exec(line); if (!hit || parts.length >= 7) continue; const [own, fact = "", thing = ""] = hit[1].split(/\s*\|\s*|\s+[–—-]\s+|:\s+/), label = name(own).slice(0, 30), note = name(fact).replace(/[.;,]$/, "").slice(0, 44); if (!label || seen.has(fold(label))) continue; seen.add(fold(label));
    parts.push({ name: label, note, ideas: [doodleFor(label, { whole: true }), doodleFor(thing), doodleFor(label)] });
  }
  if (parts.length < 2) return null;
  // The subject itself often says it.
  if (/\b(?:cycle|ciclo)\b|kreislauf/i.test(about) && parts.length > 2) kind = "cycle"; else if (kind === "cycle" && (parts.length < 3 || /\b(?:routine|day|recipe|how to|history|plan)\b/i.test(about))) kind = "steps"; kind ||= /\b(?:parts?|types?|kinds?|ideas?|benefits?|reasons?|pros|plan)\b/i.test(about) ? "parts" : "steps";
  const arrows = kind === "parts" ? [] : parts.slice(1).map((_, i) => ({ from: i, to: i + 1 })); if (kind === "cycle") arrows.push({ from: parts.length - 1, to: 0 });
  if (kind === "parts") parts.splice(6);
  // One doodle for each part: the same picture twice explains nothing.
  const used = new Set([""]); for (const part of parts) { part.doodle = part.ideas.find(d => !used.has(d)) ?? ""; delete part.ideas; used.add(part.doodle); }
  if (kind === "parts") { parts.unshift({ name: title || name(about).slice(0, 48), note: "", doodle: doodleFor(title) || doodleFor(about) }); if (used.has(parts[0].doodle)) parts[0].doodle = ""; parts.slice(1).forEach((_, i) => arrows.push({ from: 0, to: i + 1, plain: true })); }
  return { title: title || name(about).slice(0, 48), kind, parts, arrows };
}

const CELL = { w: 210, h: 200 };
/** Centers for every part: a ring for a cycle, spokes for the parts of a thing, a winding path for steps. */
export function placeParts({ kind, parts }, { tall = false } = {}) {
  const n = parts.length, round = (count, rx, ry, turn = -Math.PI / 2) => Array.from({ length: count }, (_, k) => { const a = turn + k / count * Math.PI * 2; return { x: Math.cos(a) * rx, y: Math.sin(a) * ry }; });
const across = CELL.w * .66, down = CELL.h * 1.12;
  if (kind === "cycle") {
    if (!tall || n < 4) return round(n, tall ? 185 : Math.max(330, n * 96), tall ? 230 : Math.max(230, n * 66));
    // A phone: down the right side and back up the left, an odd one out on top.
    const top = n % 2, rows = (n - top) / 2; return parts.map((_, i) => top && !i ? { x: 0, y: 0 } : i - top < rows ? { x: across, y: i * down } : { x: -across, y: (n - 1 - i + top) * down });
  }
  if (kind === "parts") {
    const around = n - 1, middle = { x: 0, y: 0 };
    if (!tall) return [middle, ...round(around, Math.max(350, n * 70), Math.max(250, n * 50), around === 4 ? -Math.PI * .75 : -Math.PI / 2)];
    // A phone: pairs above and below the middle, and a single one at the far ends.
    const pair = y => [{ x: -across, y }, { x: across, y }], one = y => [{ x: 0, y }], step = down, plans = { 2: [...one(-step), ...one(step)], 3: [...one(-step), ...pair(step)], 4: [...pair(-step), ...pair(step)], 5: [...pair(-step), ...pair(step), ...one(step * 2)], 6: [...one(-step * 2), ...pair(-step), ...pair(step), ...one(step * 2)] };
    return [middle, ...plans[around]];
  }
  const wide = tall ? (n > 3 ? 2 : 1) : n > 4 ? Math.ceil(n / 2) : n;
  return parts.map((_, i) => { const row = Math.floor(i / wide), along = row % 2 ? wide - 1 - i % wide : i % wide; return { x: along * CELL.w * (tall ? 1.32 : 1.45), y: row * (tall ? down : CELL.h * 1.35) }; });
}
