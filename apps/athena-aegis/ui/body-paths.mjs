/**
 * BODY-2: what runs through the body and along it. The way each piece is
 * drawn out (so a muscle gets fibres that run the right way), the middle line
 * of a tube, four journeys with their stops, and the questions of the quiz.
 * Pure: no drawing, no model, nothing online.
 */
import { atOnce } from "./pieces.mjs";
import { STOPS, findInBody, partsOf } from "./body-source.mjs";

/** For each piece: the way it is long (`axis`), where it starts and ends along
 *  that way (`low`, `high`) and how many times longer than thick it is. */
export const grainOf = body => atOnce(grainingOf(body));
/** The same, with rests (pieces.mjs): a quarter of a second on a phone. */
export function* grainingOf(body) {
  const { positions: p, part } = body, many = body.parts.length, sum = new Float64Array(many * 9), seen = new Uint32Array(many), out = [];
  for (let i = 0; i < part.length; i++) {
    if (i % 8000 === 0) yield;
    const own = body.parts[part[i]], at = part[i] * 9, x = p[i * 3] - own.middle[0], y = p[i * 3 + 1] - own.middle[1], z = p[i * 3 + 2] - own.middle[2]; seen[part[i]]++;
    sum[at] += x; sum[at + 1] += y; sum[at + 2] += z; sum[at + 3] += x * x; sum[at + 4] += y * y; sum[at + 5] += z * z; sum[at + 6] += x * y; sum[at + 7] += x * z; sum[at + 8] += y * z;
  }
  for (const own of body.parts) {
    if (own.id % 64 === 0) yield;
    const at = own.id * 9, n = Math.max(1, seen[own.id]), [mx, my, mz] = [sum[at] / n, sum[at + 1] / n, sum[at + 2] / n];
    const m = [sum[at + 3] / n - mx * mx, sum[at + 4] / n - my * my, sum[at + 5] / n - mz * mz, sum[at + 6] / n - mx * my, sum[at + 7] / n - mx * mz, sum[at + 8] / n - my * mz], all = m[0] + m[1] + m[2];
    let axis = own.to.map((a, k) => a - own.from[k] + 1e-6 * (k + 1)), long = 0;
    for (let turn = 0; turn < 40; turn++) { const [x, y, z] = axis, next = [m[0] * x + m[3] * y + m[4] * z, m[3] * x + m[1] * y + m[5] * z, m[4] * x + m[5] * y + m[2] * z], size = Math.hypot(...next); if (!(size > 1e-14)) break; long = size; axis = next.map(a => a / size); }
    const size = Math.hypot(...axis) || 1; axis = axis.map(a => a / size); out.push({ axis, low: Infinity, high: -Infinity, drawn: Math.sqrt(Math.max(1, long / Math.max(1e-12, (all - long) / 2))) });
  }
  for (let i = 0; i < part.length; i++) { if (i % 16000 === 0) yield; const own = out[part[i]], [x, y, z] = own.axis, at = p[i * 3] * x + p[i * 3 + 1] * y + p[i * 3 + 2] * z; if (at < own.low) own.low = at; if (at > own.high) own.high = at; }
  return out;
}
/** The middle line of a tube-shaped piece: the centres of `cuts` slices. */
export function lineOf(body, grain, id, cuts = 7) {
  const { axis: [x, y, z], low, high } = grain[id], own = body.parts[id], slices = Array.from({ length: cuts }, () => [0, 0, 0, 0]), done = new Set();
  for (let i = own.start; i < own.start + own.count; i++) { const v = body.indices[i]; if (done.has(v)) continue; done.add(v); const a = body.positions[v * 3], b = body.positions[v * 3 + 1], c = body.positions[v * 3 + 2], s = slices[Math.min(cuts - 1, Math.floor((a * x + b * y + c * z - low) / (high - low || 1) * cuts))]; s[0] += a; s[1] += b; s[2] += c; s[3]++; }
  return slices.filter(s => s[3]).map(s => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]);
}
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Joins the middle lines of some pieces, each time going on with the nearest
 *  one that is left, from wherever the way has come to. */
export function wayThrough(body, grain, ids, from, cuts) {
  const left = ids.map(id => lineOf(body, grain, id, cuts)).filter(line => line.length), way = []; let at = from ?? left[0]?.[0];
  while (left.length) { let best = null; left.forEach((line, i) => { for (const back of [false, true]) { const gap = apart(at, back ? line.at(-1) : line[0]); if (!best || gap < best.gap) best = { gap, i, back }; } }); const [line] = left.splice(best.i, 1); if (best.back) line.reverse(); way.push(...line); at = way.at(-1); }
  return way;
}

const GUT = /^(?:tongue|esophagus|stomach|duodenum|pancreas|gallbladder|appendix|rectum|.*(?:jejunum|ileum|ileocecal junction|colon|taenia \w+|hepatovenous segment \w+|caudate lobe of liver|hepatic duct|cystic duct|submandibular gland|sublingual gland|tooth|gingiva))$/;
/** Four ways through the body. `show` stays on screen, `lit` is what a stop is
 *  about, and the light goes through `way`, one name pattern after another.
 *  `near` is the least height, in metres, that stays in the picture. */
export const JOURNEYS = Object.freeze([
  { id: "food", name: "Follow your food", show: GUT, stops: [
    { text: "Your teeth crush a bite, and glands under the tongue and jaw wet it. The tongue rolls it into a ball and pushes it back.", lit: /^(?:tongue|.*(?:submandibular|sublingual) gland|.*tooth)$/, way: [/^tongue$/], from: [0, 1.53, 0.09], near: 0.2, turn: 1.0 },
    { text: "The gullet squeezes the bite down in a wave. It takes about ten seconds, and it even works upside down.", lit: /^esophagus$/, way: [/^esophagus$/], near: 0.36 },
    { text: "The stomach churns the food with acid for a few hours, until it is a thin soup.", lit: /^stomach$/, way: [/^stomach$/], near: 0.26 },
    { text: "In the first bend of the small intestine, bile from the liver and juice from the pancreas break down fat, starch and protein.", lit: /^(?:duodenum|pancreas|gallbladder|cystic duct|common hepatic duct)$/, way: [/^duodenum$/], near: 0.24 },
    { text: "Along about six metres of folded tube, the goodness of the food passes through the wall and into the blood.", lit: /jejunum|ileum/, way: [/^proximal part of jejunum$/, /^middle part of jejunum$/, /^distal part of jejunum$/, /^proximal part of ileum$/, /^middle part of ileum$/, /^distal part of ileum$/, /^ileocecal junction$/], cuts: 3, near: 0.3 },
    { text: "That blood goes to the liver first. It stores the sugar and takes out what does not belong.", lit: /hepatovenous|caudate lobe of liver/, way: [/^hepatovenous segment v$/], near: 0.28 },
    { text: "The large intestine takes back water. What is left waits at the end. The whole trip takes one to three days.", lit: /colon$|^rectum$|^appendix$|^taenia|ileocecal/, way: [/^ascending colon$/, /^transverse colon$/, /^descending colon$/, /^rectum$/], from: [-0.08, 0.95, 0.03], near: 0.32 },
  ] },
  { id: "breath", name: "Follow a breath", show: /^(?:epiglottis|trachea|.*(?:nasal cartilage|main bronchus.*|bronchial tree)|diaphragm|(?:left|right) (?:third|fourth|fifth|sixth|seventh|eighth|ninth|tenth) rib)$/, stops: [
    { text: "Air comes in through the nose, where it is warmed, wetted and cleaned.", lit: /nasal cartilage$/, way: [/^septal nasal cartilage$/], from: [0, 1.56, 0.14], near: 0.2 },
    { text: "Deep in the throat, a small flap called the epiglottis covers the windpipe each time you swallow.", lit: /^epiglottis$/, way: [/^epiglottis$/], near: 0.17 },
    { text: "Rings of cartilage hold the windpipe open. You can feel them at the front of your neck.", lit: /^trachea$/, way: [/^trachea$/], near: 0.2 },
    { text: "It splits in two, and then about twenty times more, into thinner and thinner branches.", lit: /main bronchus|bronchial tree$/, way: [/^right main bronchus/, /^right lateral basal segmental bronchial tree$/], cuts: 4, near: 0.3 },
    { text: "At the tips are hundreds of millions of tiny sacs. There oxygen slips into the blood, and carbon dioxide slips out.", lit: /pulmonary (?:artery|vein|trunk)$|bronchial tree$|segmental (?:artery|vein)$/, way: [/^right inferior pulmonary vein$/], near: 0.3 },
    { text: "Below it all, the diaphragm does the pulling. It flattens about fifteen times a minute, and you never have to think of it.", lit: /^diaphragm$/, way: [/^diaphragm$/], cuts: 3, near: 0.36 },
  ] },
  { id: "blood", name: "Follow your blood", show: /^wall of |^(?:arch of |ascending |descending thoracic |abdominal )?aorta$|^(?:superior|inferior) vena cava$|pulmonary (?:trunk|artery|vein)$|^(?:left|right) (?:common iliac|external iliac|femoral|popliteal|(?:anterior|posterior) tibial|great saphenous|dorsalis pedis|lateral plantar|medial plantar|subclavian|axillary|brachial|radial|ulnar|(?:common|internal) carotid|internal jugular|brachiocephalic) ?(?:artery|vein)?$|plantar metatarsal|plantar digital/, stops: [
    { text: "Used blood comes back through two great veins, into the right side of the heart.", lit: /vena cava$|^wall of right atrium$/, way: [/^superior vena cava$/, /^wall of right atrium$/], cuts: 3, near: 0.34 },
    { text: "One squeeze sends it to the lungs. There it drops carbon dioxide and takes on oxygen.", lit: /^pulmonary trunk$|pulmonary artery$/, way: [/^pulmonary trunk$/, /^left pulmonary artery$/], near: 0.24 },
    { text: "It comes back to the left side of the heart. That side is the stronger one, for it has the longer way to push.", lit: /pulmonary vein$|^wall of left atrium$|^wall of ventricle$/, way: [/^left inferior pulmonary vein$/, /^wall of left atrium$/, /^wall of ventricle$/], cuts: 3, near: 0.24 },
    { text: "The next squeeze drives it up and over through the aorta, the widest artery of all.", lit: /aorta$/, way: [/^ascending aorta$/, /^arch of aorta$/, /^descending thoracic aorta$/, /^abdominal aorta$/], near: 0.5 },
    { text: "Down the leg it runs, through arteries that branch until they are thinner than a hair.", lit: /^left (?:common iliac|external iliac|femoral|popliteal|anterior tibial|posterior tibial|dorsalis pedis|lateral plantar|medial plantar) artery$/, way: [/^left common iliac artery$/, /^left external iliac artery$/, /^left femoral artery$/, /^left popliteal artery$/, /^left posterior tibial artery$/], near: 1.0 },
    { text: "Then comes the way back up. Your calves squeeze the veins as you walk, and small valves stop the blood from falling.", lit: /^left (?:great saphenous|posterior tibial|anterior tibial|popliteal|femoral|external iliac|common iliac) vein$/, way: [/^left posterior tibial vein$/, /^left popliteal vein$/, /^left femoral vein$/, /^left external iliac vein$/], near: 1.0 },
    { text: "About a minute after it left, the same blood is back at the heart.", lit: /^inferior vena cava$|^wall of /, way: [/^inferior vena cava$/, /^wall of right atrium$/], near: 0.42 },
  ] },
  { id: "sight", name: "Follow the light", show: /^(?:(?:left|right) (?:cornea|iris|lens|sclera|optic nerve|optic tract|lateral geniculate body|occipital lobe)|optic part of (?:left|right) retina|optic chiasm)$/, stops: [
    { text: "Light bends at the clear front of the eye, goes in through the pupil, and is sharpened by the lens.", lit: /(?:cornea|iris|lens)$/, way: [/^left cornea$/, /^left lens$/], cuts: 2, from: [0.034, 1.6, 0.16], near: 0.1 },
    { text: "It lands on the retina upside down. More than a hundred million cells there turn the light into signals.", lit: /retina$/, way: [/^optic part of left retina$/], cuts: 2, near: 0.09 },
    { text: "About a million fibres in each optic nerve carry the signals away.", lit: /optic nerve$/, way: [/^left optic nerve$/], one: true, near: 0.12 },
    { text: "Here half of the fibres change sides, so each half of the brain gets one half of the view, from both eyes.", lit: /^optic chiasm$/, way: [/^optic chiasm$/], cuts: 2, near: 0.09 },
    { text: "A relay deep in the brain sorts the signals and passes them on.", lit: /optic tract$|lateral geniculate body$/, way: [/^right optic tract$/, /^right lateral geniculate body$/], cuts: 3, near: 0.14 },
    { text: "The picture is put together at the very back of the head, about a tenth of a second after the light came in.", lit: /occipital lobe$/, way: [/^right occipital lobe$/], cuts: 3, near: 0.2, turn: 2.5 },
  ] },
].map(Object.freeze));

const those = (body, words, among = () => true) => body.parts.filter(p => words.test(p.key) && p.layer !== "skin" && among(p)).map(p => p.id);
/** A journey worked out for this body: what is shown, and for each stop what
 *  is lit, the picture's box and the way of the light. */
export function journeyOf(body, id, grain = grainOf(body)) {
  const plan = JOURNEYS.find(j => j.id === id); if (!plan) return null; let at = null;
  const items = those(body, plan.show), stops = plan.stops.map(stop => {
    const lit = those(body, stop.lit), way = []; if (stop.from) at = stop.from; if (at) way.push(at);
    for (const words of stop.way) { let ids = those(body, words); if (stop.one) ids = ids.sort((a, b) => body.parts[b].count - body.parts[a].count).slice(0, 1); if (!ids.length) continue; way.push(...wayThrough(body, grain, ids, at ?? undefined, stop.cuts)); at = way.at(-1); }
    return { text: stop.text, lit, way, near: stop.near, turn: stop.turn ?? null };
  });
  return { id, name: plan.name, items, stops };
}

// --- The quiz -----------------------------------------------------------------
const ASK = Object.freeze({
  organs: { look: "organs", names: ["heart", "liver", "stomach", "small-intestine", "large-intestine", "kidneys", "pancreas", "spleen", "windpipe", "gullet", "bladder", "lungs"] },
  bones: { look: "bones", names: ["jaw", "collarbone", "shoulder blade", "breastbone", "kneecap", "shin bone", "heel bone", "humerus", "thigh-bone", "spine", "ribs", "hand-bones", "foot-bones", "teeth"] },
  muscles: { look: "muscles", names: ["biceps", "triceps", "deltoid", "calves", "thigh-front", "hamstrings", "glutes", "pecs", "traps", "achilles tendon"] },
});
const SAID = Object.freeze({ bladder: "Bladder", humerus: "Upper arm bone", glutes: "Glutes", pecs: "Chest muscles", traps: "Trapezius", deltoid: "Deltoid", triceps: "Triceps", windpipe: "Windpipe", gullet: "Gullet" });
/** A few things on the list bring neighbours along that would not be right. */
const JUST = Object.freeze({ kidneys: /kidney$/ });
export const quizFor = look => look === "bones" || look === "muscles" ? look : "organs";
/** `most` different things to find, in a random order. */
export function quizOf(body, kind, { most = 8, random = Math.random } = {}) {
  const { look, names } = ASK[kind] ?? ASK.organs, left = [...names], out = [];
  while (left.length && out.length < most) {
    const [name] = left.splice(Math.min(left.length - 1, Math.floor(random() * left.length)), 1), stop = STOPS.find(s => s.id === name), found = stop ? { name: stop.name, about: stop.about, items: partsOf(body, stop).filter(i => !JUST[name] || JUST[name].test(body.parts[i].key)) } : findInBody(body, name === "bladder" ? "urinary bladder" : name); if (!found?.items.length) continue;
    out.push({ name: SAID[name] ?? (stop ? stop.name : name[0].toUpperCase() + name.slice(1)), about: found.about ?? "", items: found.items });
  }
  return { kind: ASK[kind] ? kind : "organs", look, questions: out };
}
