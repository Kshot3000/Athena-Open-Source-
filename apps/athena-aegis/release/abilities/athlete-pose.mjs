// ATHLETE-1: the athlete of Workouts in one pose, for scenes.py.   node release/abilities/athlete-pose.mjs <move> <seconds> <muscles>   prints JSON
import { readFileSync } from "node:fs";
import { MOVES } from "../../ui/workout-moves.mjs";
import { figureAt } from "../../ui/workout-figure.mjs";
import { musclesOf, poseBody } from "../../ui/athlete.mjs";

const [id, seconds, uses = ""] = process.argv.slice(2), move = MOVES[id], file = readFileSync(new URL("../../ui/assets/athlete.bin", import.meta.url)), data = file.buffer.slice(file.byteOffset, file.byteOffset + file.length), long = new DataView(data).getUint32(0, true), about = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, long)));
const start = 4 + long, n = about.vertices, part = (Kind, from, count) => new Kind(data.slice(start + from, start + from + count * Kind.BYTES_PER_ELEMENT)), place = part(Uint16Array, 0, n * 3), bones = part(Uint8Array, n * 9, n * 4), share = part(Uint8Array, n * 13, n * 4), what = part(Uint8Array, n * 18, n), hollow = part(Uint8Array, n * 17, n), how = part(Uint8Array, n * 19, n), hair = part(Uint8Array, n * 20, n), faces = part(Uint16Array, n * 21 + n % 2, about.triangles * 3);
const pose = poseBody(about.joints, figureAt(move, +seconds), { front: !!move.front, kneel: !!move.kneel }), lit = musclesOf(uses.split(" ").filter(Boolean)).map(name => about.muscles.indexOf(name)), rest = [], spots = [];
for (let i = 0; i < n; i++) {
  const p = [0, 1, 2].map(k => about.low[k] + place[i * 3 + k] / 65535 * (about.high[k] - about.low[k])), q = [0, 0, 0], sum = share[i * 4] + share[i * 4 + 1] + share[i * 4 + 2] + share[i * 4 + 3];
  for (let k = 0; k < 4; k++) { const rows = pose[about.bones[bones[i * 4 + k]]], w = share[i * 4 + k] / sum; if (w) for (let r = 0; r < 3; r++) q[r] += w * (rows[r * 4] * p[0] + rows[r * 4 + 1] * p[1] + rows[r * 4 + 2] * p[2] + rows[r * 4 + 3]); }
  rest.push(...p); spots.push(...q);
}
process.stdout.write(JSON.stringify({ rest, spots, faces: [...faces], gold: [...how].map((h, i) => lit.includes(what[i]) ? h / 255 : 0), hair: [...hair].map(h => h / 255), hollow: [...hollow].map(h => h / 255), hem: [about.joints.hipR[1] - .13, about.joints.hips[1] + .075] }));
