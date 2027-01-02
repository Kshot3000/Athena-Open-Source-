/**
 * BODY-1: what the human body view knows. The shapes are BodyParts3D, as
 * prepared by Human Atlas; the short descriptions are written for Athena.
 * Nothing here asks the model or goes online.
 */
import { atOnce } from "./pieces.mjs";

export const CREDIT = "BodyParts3D, © The Database Center for Life Science, CC BY 4.0, as prepared by Human Atlas. Made smaller for Athena.";
export const SCOPE = "One adult man, drawn for learning. It is not for finding out what is wrong with anyone.";

/** Ways to see the whole body, and the layers each one shows. */
export const LOOKS = Object.freeze([
  { id: "whole", name: "Everything", layers: ["bones", "arteries", "veins", "nerves", "heart", "airways", "digestion", "kidneys", "glands", "senses"], tell: "This is the human body, seen through the skin. Every piece in it can be tapped for its name." },
  { id: "muscles", name: "Muscles", layers: ["muscles", "bones", "senses"], tell: "These are the muscles. They can only pull, never push, so most of them work in pairs. A few are missing from this model, such as the broadest ones of the back." },
  { id: "bones", name: "Bones", layers: ["bones"], tell: "This is the skeleton. An adult has about two hundred and six bones, and more than half of them are in the hands and feet." },
  { id: "vessels", name: "Blood vessels", layers: ["heart", "arteries", "veins"], tell: "Arteries, in red, carry blood away from the heart. Veins, in blue, bring it back. Real blood in veins is dark red; the blue is only for telling them apart." },
  { id: "nerves", name: "Brain and nerves", layers: ["nerves", "senses"], tell: "This is the brain, with the nerves that leave the head and the eyes they serve. This model does not draw the nerves of the arms and legs." },
  { id: "organs", name: "Organs", layers: ["heart", "airways", "digestion", "kidneys", "glands"], tell: "These are the organs of the chest and belly: the heart, the airways, the gut, the kidneys and the glands." },
].map(Object.freeze));
export const lookById = id => LOOKS.find(look => look.id === id);
export const LAYER_NAMES = Object.freeze({ skin: "skin", muscles: "muscles and tendons", bones: "bones, cartilage and teeth", arteries: "arteries", veins: "veins", nerves: "brain and nerves", heart: "heart", airways: "airways", digestion: "digestion", kidneys: "kidneys and bladder", glands: "glands and spleen", senses: "eyes and ears", reproduction: "reproduction" });

/** Things people ask for by everyday names. `find` is matched against part
 * names; `whole` names a group in the source. */
const stop = (id, name, about, how, other = []) => Object.freeze({ id, name, about, other: Object.freeze(other), ...how });
export const STOPS = Object.freeze([
  stop("heart", "Heart", "A muscle about the size of a fist. It beats around a hundred thousand times a day and pushes blood through two loops: one to the lungs, one to everywhere else.", { whole: ["heart"], find: /^wall of (?:left |right )?(?:atrium|ventricle)$/ }),
  stop("brain", "Brain", "It weighs about one and a half kilos and uses about a fifth of the body's energy at rest. The folds let more of its outer layer fit inside the skull.", { whole: ["brain"] }),
  stop("lungs", "Lungs", "Air comes down the windpipe and splits again and again until it reaches hundreds of millions of tiny sacs. This model draws the airways and the blood vessels of the lungs, not their soft surface.", { whole: ["left lung", "right lung"], find: /^(?:trachea|(?:left|right) main bronchus.*)$/ }, ["lung", "airways", "respiratory system"]),
  stop("liver", "Liver", "The largest organ inside the body. It cleans the blood, stores sugar, makes bile, and can grow back after part of it is removed.", { whole: ["liver"], find: /^hepatovenous segment/ }),
  stop("stomach", "Stomach", "A stretchy bag of muscle that churns food with acid. Its lining is renewed every few days so that it does not digest itself.", { find: /^stomach$/ }),
  stop("small-intestine", "Small intestine", "Around six metres of folded tube where most of the goodness in food passes into the blood.", { find: /ileum|jejunum|^duodenum$/ }, ["small bowel", "intestines", "intestine", "guts"]),
  stop("large-intestine", "Large intestine", "About one and a half metres long. It takes water back from what is left of a meal, and is home to trillions of bacteria.", { find: /(?:ascending|transverse|descending|sigmoid) colon|^rectum$|^appendix$|^taenia|ileocecal/ }, ["colon", "large bowel", "bowel"]),
  stop("kidneys", "Kidneys", "Two bean-shaped filters. Together they clean all of the blood many times a day and send what is left over to the bladder.", { find: /kidney|ureter$|urinary bladder/ }, ["urinary system"]),
  stop("pancreas", "Pancreas", "It lies behind the stomach. It makes juices that break down food, and insulin, which lets sugar move from the blood into the cells.", { find: /pancrea/ }),
  stop("spleen", "Spleen", "It sits under the ribs on the left. It filters the blood, removes worn-out red cells and helps to fight germs.", { find: /^spleen$/ }),
  stop("eyes", "Eyes", "Light bends at the clear front of the eye and again at the lens, then lands on the retina, upside down. The brain turns the picture the right way up.", { whole: ["left eye", "right eye"], find: /(?:lateral|medial|superior|inferior) (?:rectus|oblique)$/ }, ["eye", "eyeball", "eyeballs"]),
  stop("skull", "Skull", "Twenty-two bones, not counting the tiny ones in the ears. All but the jaw are locked together by wavy seams.", { whole: ["skull"], find: /tooth$|^gingiva/, only: ["bones"] }, ["cranium"]),
  stop("spine", "Spine", "A stack of vertebrae with cushioning disks between them. It holds the body up and guards the spinal cord.", { whole: ["vertebral column"] }, ["backbone", "spinal column", "vertebrae"]),
  stop("ribs", "Rib cage", "Twelve pairs of ribs. They guard the heart and lungs, and lift with every breath in.", { whole: ["rib cage"] }, ["ribs", "ribcage"]),
  stop("hand-bones", "Bones of the hand", "Each hand has twenty-seven bones: eight in the wrist, five in the palm and fourteen in the fingers and thumb.", { find: /(?:phalanx of (?:right|left) (?:thumb|\w+ finger|little finger|index finger|middle finger|ring finger)|metacarpal|scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate)/ , only: ["bones"] }, ["hand bones", "human hand", "wrist"]),
  stop("foot-bones", "Bones of the foot", "Each foot has twenty-six bones. They form springy arches that take the weight of every step.", { find: /(?:phalanx of (?:right|left) (?:\w+ )*toe|metatarsal|talus|calcaneus|navicular|cuboid|cuneiform bone)/, only: ["bones"] }, ["foot bones", "human foot", "ankle"]),
  stop("teeth", "Teeth", "A full adult set is thirty-two with the wisdom teeth. This model has twenty-eight. Enamel is the hardest thing the body makes.", { find: /tooth$/ }, ["tooth"]),
  stop("thigh-bone", "Thigh bone", "The femur is the longest and strongest bone in the body, about a quarter of a person's height.", { find: /^(?:left|right) femur$/ }, ["femur", "femurs", "thigh bones"]),
  stop("diaphragm", "Diaphragm", "A dome of muscle under the lungs. When it flattens, air is drawn in. Hiccups are this muscle jumping.", { find: /^diaphragm$/ }),
  stop("biceps", "Biceps", "The muscle at the front of the upper arm. It bends the elbow and turns the palm up. The name means two heads.", { find: /biceps brachii$/ }, ["bicep"]),
  stop("thigh-front", "Front of the thigh", "The quadriceps are four muscles that straighten the knee, for standing up, climbing and kicking.", { find: /rectus femoris$|vastus/ }, ["quads", "quadriceps", "thigh muscles"]),
  stop("hamstrings", "Hamstrings", "Three muscles down the back of the thigh. They bend the knee and pull the leg back with every running step.", { find: /biceps femoris$|semitendinosus$|semimembranosus$/ }, ["hamstring"]),
  stop("calves", "Calves", "Two muscles that share the Achilles tendon and push the body forward with each step.", { find: /gastrocnemius|soleus|calcaneal tendon/ }, ["calf", "calf muscle", "calf muscles"]),
  stop("aorta", "Aorta", "The largest artery, about as wide as a garden hose. All the blood going round the body leaves the heart through it.", { whole: ["aorta"] }),
  stop("tongue", "Tongue", "A bundle of muscles that can move in every direction. It carries thousands of taste buds.", { find: /^tongue$/ }),
]);
/** Everyday words for things the source knows by their Latin names. */
const PLAIN = Object.freeze({ __proto__: null, "shin bone": "tibia", shinbone: "tibia", "collar bone": "clavicle", collarbone: "clavicle", "shoulder blade": "scapula", "shoulder blades": "scapula", kneecap: "patella", "knee cap": "patella", jaw: "mandible", jawbone: "mandible", "jaw bone": "mandible", breastbone: "sternum", windpipe: "trachea", gullet: "esophagus", oesophagus: "esophagus", "food pipe": "esophagus", "achilles tendon": "calcaneal tendon", "heel bone": "calcaneus", glutes: "gluteus maximus", pecs: "pectoralis major", delts: "deltoid", traps: "trapezius", triceps: "triceps brachii", bladder: "urinary bladder", "gall bladder": "gallbladder", "adrenal glands": "adrenal gland", pituitary: "pituitary gland", "pineal gland": "pineal body", "upper arm bone": "humerus", arm: "humerus", elbow: "ulna", knee: "patella", shoulder: "deltoid", leg: "femur" });
const LAY = Object.freeze(Object.fromEntries(Object.entries(PLAIN).filter(([k]) => /bone|blade|cap$|pipe|achilles|breast|heel/.test(k) && k !== "food pipe").reverse().map(([k, v]) => [v, k])));

const fold = text => String(text ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const sideless = name => name.replace(/\b(?:left|right) /g, "");

/** Read the two files into typed arrays the graphics card can take: half a second on a phone, so it rests in between (pieces.mjs). */
export const readBody = (book, bytes) => atOnce(readingBody(book, bytes));
export function* readingBody(book, bytes) {
  const n = book.vertices, t = book.triangles * 3, at = (start, i, size) => bytes[start + i] | bytes[start + size + i] << 8;
  if (bytes.length !== n * 6 + t * 2) throw new Error("The body file is not whole.");
  const positions = new Float32Array(n * 3), part = new Uint16Array(n), indices = new Uint32Array(t), normals = new Float32Array(n * 3);
  const parts = []; let v = 0, f = 0;
  for (const [id, [name, layer, corners, faces, ...low]] of book.parts.entries()) {
    const from = [Infinity, Infinity, Infinity], to = [-Infinity, -Infinity, -Infinity], now = [0, 0, 0];
    for (let i = v; i < v + corners; i++) { part[i] = id; for (let k = 0; k < 3; k++) { const z = at(n * 2 * k, i, n); now[k] += z >>> 1 ^ -(z & 1); const p = (now[k] + low[k]) * book.grid; positions[i * 3 + k] = p; if (p < from[k]) from[k] = p; if (p > to[k]) to[k] = p; } }
    let next = 0; for (let i = f; i < f + faces * 3; i++) { const back = at(n * 6, i, t); indices[i] = v + next - back; if (!back) next++; }
    parts.push(Object.freeze({ id, name: name[0].toUpperCase() + name.slice(1), key: fold(name), layer: book.layers[layer], start: f, count: faces * 3, from, to, middle: from.map((a, k) => (a + to[k]) / 2) }));
    v += corners; f += faces * 3; yield;
  }
  for (let i = 0; i < t; i += 3) {
    if (i % 24000 === 0) yield;
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3], p = positions;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    for (const o of [a, b, c]) { normals[o] += x; normals[o + 1] += y; normals[o + 2] += z; }
  }
  const small = new Int8Array(n * 4); for (let i = 0; i < n; i++) { if (i % 16000 === 0) yield; const o = i * 3, size = Math.hypot(normals[o], normals[o + 1], normals[o + 2]) || 1; for (let k = 0; k < 3; k++) small[i * 4 + k] = Math.round(normals[o + k] / size * 127); }
  // Two pieces called "right anterior segmental artery" lie beside the liver, 20 cm under the lung the source counts them to.
  const strays = new Set(parts.filter(({ key, to }) => key === "right anterior segmental artery" && to[1] < 1.2).map(({ id }) => id)), CHEST = /lung|pulmonary|respirat|thorax|upper lobar/;
  const wholes = book.wholes.map(([name, runs]) => { const items = [], chest = CHEST.test(name); for (let i = 0; i < runs.length; i += 2) for (let k = 0; k < runs[i + 1]; k++) if (!chest || !strays.has(runs[i] + k)) items.push(runs[i] + k); return { name: fold(name), items }; });
  return Object.freeze({ parts: Object.freeze(parts), wholes, layers: book.layers, positions, normals: small, part, indices });
}

export function partsOf(body, target) {
  const picked = new Set();
  for (const name of target.whole ?? []) for (const id of body.wholes.find(w => w.name === name)?.items ?? []) if (!target.only || target.only.includes(body.parts[id].layer)) picked.add(id);
  if (target.find) for (const p of body.parts) if (target.find.test(p.key) && (!target.only || target.only.includes(p.layer))) picked.add(p.id);
  return [...picked].sort((a, b) => a - b);
}

const STOP_NAMES = new Map(STOPS.flatMap(s => [s.id.replace(/-/g, " "), fold(s.name), ...s.other].map(name => [name, s])));
/** What a name means here: { name, about, items }, or null. `loose` also
 * takes part of a name, for the search box. */
export function findInBody(body, asked, { loose = false } = {}) {
  let name = fold(asked).replace(/^(?:the|a|an|my|your|our) /, "").replace(/^human /, ""); if (!name) return null;
  const known = STOP_NAMES.get(name); if (known) return { id: known.id, name: known.name, about: known.about, items: partsOf(body, known) };
  name = PLAIN[name] ?? name; const bare = name.replace(/ (?:muscle|bone)s?$/, ""), told = items => ({ id: null, name: items.length === 1 ? body.parts[items[0]].name : name[0].toUpperCase() + name.slice(1), about: "", items });
  for (const word of new Set([name, bare])) {
    const same = body.parts.filter(p => p.key === word); if (same.length) return told(same.map(p => p.id));
    const either = body.parts.filter(p => sideless(p.key) === word || p.key === `${word} muscle` || p.key === `${word} bone`); if (either.length) return told(either.map(p => p.id));
    const plural = word.replace(/s$/, ""), many = body.parts.filter(p => sideless(p.key) === plural || sideless(p.key) === `${plural} bone`); if (many.length) return told(many.map(p => p.id));
    const group = body.wholes.find(w => w.name === word || w.name === plural); if (group) return told(group.items);
    const heads = body.parts.filter(p => sideless(p.key).endsWith(` of ${word}`) || sideless(p.key).startsWith(`${word} `) && word.includes(" ")); if (heads.length) return told(heads.map(p => p.id));
  }
  if (loose && bare.length > 2) { const words = bare.split(" "), some = body.parts.filter(p => words.every(word => ` ${p.key}`.includes(` ${word}`))); if (some.length && some.length < 400) return told(some.map(p => p.id)); }
  return null;
}
/** The smallest named wholes that hold this part, biggest last. */
export function belongsTo(body, id, most = 3) {
  const own = body.parts[id].key, seen = new Set(), out = [];
  for (const w of body.wholes.filter(w => w.items.length > 1 && w.name !== own && w.items.includes(id)).sort((a, b) => a.items.length - b.items.length)) { const size = w.items.join(); if (seen.has(size)) continue; seen.add(size); out.push(w.name); if (out.length === most) break; }
  return out;
}
/** Size of the box around some parts, in plain words. */
export function sizeOf(body, items) {
  const span = [0, 1, 2].map(k => Math.max(...items.map(i => body.parts[i].to[k])) - Math.min(...items.map(i => body.parts[i].from[k]))), long = Math.max(...span) * 100;
  return long < 1 ? `${(long * 10).toFixed(0)} mm` : `${long < 10 ? long.toFixed(1) : long.toFixed(0)} cm`;
}
export const layName = part => LAY[sideless(part.key)] ?? "";

const LOOK_WORDS = [["bones", /^(?:skeleton|bones|skeletal system)$/], ["muscles", /^(?:muscles|muscular system|muscle system)$/], ["vessels", /^(?:blood vessels|veins and arteries|arteries and veins|arteries|veins|circulatory system|cardiovascular system|blood system)$/], ["nerves", /^(?:nerves|nervous system|brain and nerves)$/], ["organs", /^(?:organs|internal organs|digestive system|insides|chest|belly|abdomen|torso)$/], ["whole", /^(?:body|anatomy|whole body|body parts|body in 3d)$/]];
const lookFor = name => LOOK_WORDS.find(([, words]) => words.test(name))?.[0];
// Words with an everyday meaning too: these need "human", or /body.
const DOUBLE = new Set(["wrist", "ankle", "tongue", "teeth", "tooth", "calf", "calves", "eye", "eyes", "traps", "bowel", "veins", "organs", "insides", "chest", "belly", "torso", "bladder", "airways", "colon"]);
/** { look } for the whole body, { stop } for a thing in it, { name } for a
 * name to look up, or null when it is not about the body. */
const WAYS = [["food", /^(?:(?:how )?(?:my |the |our )?(?:digestion|digestive system|stomach|gut)(?: works?)?|how (?:i|we|you|people|humans) digest(?: food)?|what happens (?:to|with) (?:my |the |our )?food(?: (?:when|after|once) (?:i|we|you) eat(?: it)?| in (?:my|the|our) (?:body|stomach|belly))?|what happens when (?:i|we|you) eat|where (?:my |the |our )?food goes)$/], ["breath", /^(?:how (?:the |my |our )?(?:breathing|lungs) works?|how (?:i|we|you|people|humans) breathe|what happens when (?:i|we|you) breathe(?: in)?|where (?:my |the |our )?(?:air|breath) goes)$/], ["blood", /^(?:how (?:the |my |our )?blood (?:flows|moves|circulates|goes round|travels)(?: (?:through|around|round|in) (?:the|my|our) body)?|how (?:the |my |our )?(?:heart|circulation|blood circulation) (?:works|pumps(?: blood)?)|where (?:my |the |our )?blood goes)$/], ["sight", /^(?:how (?:i|we|you|people|humans) see|how (?:the |my |our |human )?(?:eyes?|vision|sight) works?)$/]];
/** "Follow a breath", "show me how digestion works": one of the journeys. */
export function parseJourney(text) {
  const direct = /^follow (?:the |my |a |our )?(?:(food|meal|bite)|(breath|air)|(blood|drop of blood)|(light))(?: (?:through|into|around|round) (?:the|my|our) (?:body|eyes?|lungs?|gut))?$/.exec(text); if (direct) return ["food", "breath", "blood", "sight"][direct.slice(1).findIndex(Boolean)];
  const told = /^(?:show(?: me)?|let me see|let's see|take me through|walk me through|explore) ((?:how|what happens|where) .+)$/.exec(text)?.[1]; return told ? WAYS.find(([, words]) => words.test(told))?.[0] ?? null : null;
}
/** "Quiz me on the bones": which things to ask for. */
export function parseQuiz(text) {
  const on = /^(?:quiz|test) me (?:on|about) (.+)$/.exec(text)?.[1] ?? /^(?:(?:give me|start|play|open|do|let's do|let's play) )?(?:an? |the )?(.+?) quiz$/.exec(text)?.[1]; if (!on) return null;
  const what = on.replace(/^(?:the |my |our )?(?:names of (?:the )?)?(?:human )?/, "").replace(/ (?:in|of) (?:the|my) (?:human )?body$/, ""); return /^(?:bones?|skeleton)$/.test(what) ? "bones" : /^muscles?$/.test(what) ? "muscles" : /^(?:body|anatomy|body parts|(?:internal )?organs?)$/.test(what) ? "organs" : null;
}
export function parseBodyRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /[\n\r]/.test(raw)) return null;
  const text = fold(raw).replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?/, "").replace(/ please$/, "");
  const journey = parseJourney(text); if (journey) return { journey }; const quiz = parseQuiz(text); if (quiz) return { quiz };
  const typed = /^\/(?:body|anatomy)(?: (.+))?$/.exec(text);
  if (/^(?:take|pull) (?:the |a )?(?:human )?body apart$/.test(text)) return { look: "whole", apart: true };
  const seen = /^(?:show(?: me)?|open|pull up|bring up|explore|see|let me see|let's see|look at) (.+)$/.exec(text)?.[1], where = /^where (?:is|are) (?:the|my|a|our) (.+?)(?: in (?:the|my) body)?$/.exec(text)?.[1];
  let name = typed ? typed[1] ?? "body" : seen ?? where; if (!name) return null;
  const sure = Boolean(typed) || /\bhuman\b|\bin (?:the|my|a) body\b|\banatomy\b/.test(name + text) && !/\bhuman (?:rights|history|race|resources|genome|evolution|population|nature|behaviou?r|beings?|language|migration|development|settlement)\b/.test(text);
  if (!typed && /^(?:your|his|her|their)\b/.test(name)) return null;
  name = name.replace(/^(?:the|a|an|my|our) /, "").replace(/^human /, "").replace(/ (?:in (?:the|my|a) (?:human )?body|in 3d|anatomy|of the body)$/, "").replace(/^anatomy of (?:the |a )?(?:human )?/, "").trim() || "body";
  if (DOUBLE.has(name) && !sure) return null;
  const look = lookFor(name); if (look) return look === "whole" && !sure && !/\bbody\b|\banatomy\b/.test(text) ? null : where ? null : { look };
  const known = STOP_NAMES.get(name); if (known) return { stop: known.id };
  if (name in PLAIN) return { name };
  return sure && /^[a-z0-9 '()-]{2,60}$/.test(name) ? { name } : null;
}
export function bodyAnswer(request) {
  if (request.say) return request.say;
  if (request.journey) return { food: "Let's follow a bite of food, from the mouth to the end.", breath: "Let's follow a breath, from the nose to the blood.", blood: "Let's follow your blood, once round the body and back to the heart.", sight: "Let's follow the light, from the front of the eye to the back of the head." }[request.journey];
  if (request.quiz) return "I name something, and you tap it on the body.";
  if (request.unknown) return `This body has nothing called ${request.unknown}. Try an everyday name, such as heart, or a medical one, such as tibia.`;
  if (request.stop) { const s = STOPS.find(s => s.id === request.stop); return `${s.name}. ${s.about}`; }
  if (request.name && PLAIN[fold(request.name)] && fold(request.name) !== PLAIN[fold(request.name)]) return `Here is the ${fold(request.name)}. Its medical name is ${PLAIN[fold(request.name)]}. Tap any piece to see its name.`;
  if (request.name) return `Looking for ${request.name} in the body. Tap any piece to see its name.`;
  if (request.apart) return "Here is the body, pulled apart. Slide it back together, or tap any piece for its name.";
  return lookById(request.look ?? "whole").tell;
}
export const bodyTour = () => [["whole"], ["bones"], ["muscles"], ["vessels"], ["organs"], ["nerves"]].map(([id]) => ({ look: id, text: lookById(id).tell }));
