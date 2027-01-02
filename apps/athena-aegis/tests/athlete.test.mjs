// ATHLETE-1: the marble athlete bends to the joints of every move, and his file is whole.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { musclesOf, poseBody } from "../ui/athlete.mjs";
import { figureAt, roundOf } from "../ui/workout-figure.mjs";
import { MOVES } from "../ui/workout-moves.mjs";

const file = readFileSync(new URL("../ui/assets/athlete.bin", import.meta.url)), long = file.readUInt32LE(0), about = JSON.parse(file.subarray(4, 4 + long)), n = about.vertices;
const at = (rows, p) => [0, 1, 2].map(r => rows[r * 4] * p[0] + rows[r * 4 + 1] * p[1] + rows[r * 4 + 2] * p[2] + rows[r * 4 + 3]);

test("the file holds what it says, and stays small", () => {
  assert.equal(file.length, 4 + long + n * 21 + n % 2 + about.triangles * 6); assert.ok(file.length < 230_000); assert.equal(about.from, "MakeHuman, CC0 1.0");
  const faces = file.subarray(4 + long + n * 21 + n % 2); for (let i = 0; i < about.triangles * 3; i++) assert.ok(faces.readUInt16LE(i * 2) < n);
});

test("in every move hips, neck, feet and hands are where the joints say, and every word for muscles lights some", () => {
  for (const move of Object.values(MOVES)) {
    for (const word of move.uses) assert.ok(musclesOf([word]).length && musclesOf([word]).every(name => about.muscles.includes(name)), `${move.id}: ${word}`);
    for (let t = 0; t < roundOf(move); t += .25) {
      const joints = figureAt(move, t), pose = poseBody(about.joints, joints, { front: !!move.front, kneel: !!move.kneel }), where = `${move.id} at ${t}`;
      for (const name of about.bones) assert.ok(pose[name]?.every(Number.isFinite), `${where}: ${name}`);
      const flat = p => move.front ? -p[2] : p[0], near = (bone, joint, [x, y], room) => { const p = at(pose[bone], about.joints[joint]); assert.ok(Math.hypot(flat(p) - x, p[1] - y) < room, `${where}: ${joint} is ${Math.hypot(flat(p) - x, p[1] - y).toFixed(3)} away`); };
      near("hips", "hips", joints.hip, .01); near("chest", "neck", joints.neck, .12);
      for (const [side, limb] of move.front ? [["L", "a"], ["R", "b"]] : [["R", "a"], ["L", "b"]]) { near(`foot${side}`, `ankle${side}`, joints.limbs[limb].foot, .03); near(`hand${side}`, `wrist${side}`, joints.limbs[limb].hand, .05); }
    }
  }
});
