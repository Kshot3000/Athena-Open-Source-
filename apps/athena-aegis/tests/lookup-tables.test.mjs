// GROK-LOOKUP-AUDIT-1: every UI lookup table that takes an outside key
// must treat Object.prototype names as unknown. A plain-object index
// resolves "constructor", "toString", "__proto__", "hasOwnProperty"
// and "valueOf" through the prototype chain, so before this fix those
// names produced function-source button labels and announcements,
// passed validators that should throw, turned a launcher key into a
// NaN position, and reported ok for an unknown voice clip. (Its
// speech-rate case left with the removed non-Kokoro engine,
// 2026-12-12.) Follow-up to GROK-TOOL-ID-1 (#84, tool gate).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createLauncherState, moveLauncherByKey } from "../ui/orb-launcher.mjs";
import { playClip } from "../ui/voice.mjs";

const INHERITED = ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf"];

test("launcher keyboard: an inherited key name is a key the launcher does not use", () => {
  const s = createLauncherState({ size: { width: 72, height: 120 }, workArea: { x: 0, y: 0, width: 1920, height: 1040 } });
  for (const key of [...INHERITED, undefined, null, 37]) {
    assert.equal(moveLauncherByKey(s, key), null, String(key));
  }
  assert.notEqual(moveLauncherByKey(s, "ArrowLeft"), null);
});

test("voice clips: an inherited clip key is unknown, never a Function src", () => {
  let created = 0;
  const makeAudio = () => { created += 1; return { play() {}, pause() {} }; };
  for (const key of [...INHERITED, undefined, 3]) {
    assert.deepEqual(playClip(key, { makeAudio }), { ok: false, reason: "unknown_clip" }, String(key));
  }
  assert.equal(created, 0, "no audio element is created for an unknown clip");
  assert.equal(playClip("aegisBlocked", { makeAudio }).ok, true);
});
