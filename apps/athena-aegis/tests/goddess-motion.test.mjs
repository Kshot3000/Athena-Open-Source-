import { test } from "node:test";
import assert from "node:assert/strict";
import { createLivingMotion, LIVING_LIMITS } from "../ui/goddess-living.mjs";

test("living motion stays bounded, varied and deterministic", () => {
  const a = createLivingMotion(7), b = createLivingMotion(7);
  let min = 0, max = 0, blinks = 0;
  for (let ms = 0; ms <= 120000; ms += 16) {
    const pose = a.sample(ms);
    assert.deepEqual(pose, b.sample(ms));
    assert.ok(pose.breath >= 0 && pose.breath <= 1);
    assert.ok(pose.blink >= 0 && pose.blink <= 1);
    assert.ok(Math.abs(pose.head) <= LIVING_LIMITS.headTiltRad);
    assert.ok(Math.abs(pose.owl) <= LIVING_LIMITS.owlTurnRad + 1e-12);
    min = Math.min(min, pose.owl); max = Math.max(max, pose.owl);
    if (pose.blink > .9) blinks++;
  }
  assert.ok(min < -.02 && max > .02, "owl must look both ways");
  assert.ok(blinks > 10, "blink scheduling stopped");
});
test("a paused or delayed frame cannot jump animation time", () => {
  const m = createLivingMotion(9);
  m.sample(0);
  const before = m.sample(16);
  m.pause();
  assert.deepEqual(m.sample(900000), before);
  assert.ok(m.sample(900016).t > before.t);
  const delayed = m.sample(999999);
  assert.ok(delayed.t < before.t + .1);
});
test("attentive state settles head motion smoothly", () => {
  const a = createLivingMotion(3), b = createLivingMotion(3);
  a.sample(0); b.sample(0);
  for (let i = 16; i <= 16000; i += 16) {
    const idle = a.sample(i), listening = b.sample(i, "listening");
    if (i > 4000) assert.ok(Math.abs(listening.head) <= Math.abs(idle.head) * .56 + 1e-10);
  }
});

test("measured speech moves the mouth only during speaking, with bounded smoothing", () => {
  const m = createLivingMotion(4);
  assert.equal(m.sample(0, "listening", 1).mouth, 0);
  assert.equal(m.sample(16, "speaking", 0).mouth, 0);
  const first = m.sample(32, "speaking", 1).mouth;
  assert.ok(first > 0 && first < 1);
  const louder = m.sample(48, "speaking", 99).mouth;
  assert.ok(louder > first && louder <= 1);
  const quieter = m.sample(64, "speaking", NaN).mouth;
  assert.ok(quieter < louder && quieter >= 0);
  assert.equal(m.sample(80, "idle", 1).mouth, 0);
  m.sample(96, "speaking", 1);
  m.pause();
  assert.equal(m.sample(99999, "speaking", 0).mouth, 0);
  assert.ok(LIVING_LIMITS.mouthAmp * 1536 < 3);
});

test("posture responds gradually to actual activity, then settles", () => {
  const m = createLivingMotion(17);
  assert.equal(m.sample(0).posture, 0);
  let p = m.sample(16, "listening").posture;
  assert.ok(p > 0 && p < .03);
  for (let ms = 32; ms <= 5000; ms += 16) p = m.sample(ms, "listening").posture;
  assert.ok(p > .99 && p <= 1);
  const prior = p;
  m.pause();
  assert.equal(m.sample(500000, "idle").posture, prior);
  for (let ms = 500016; ms <= 505000; ms += 16) p = m.sample(ms, "idle").posture;
  assert.ok(p < .01 && p >= 0);
  assert.ok(LIVING_LIMITS.postureAmp * 1536 < 4);
});

test("15 fps Android keeps time and phrase nods recover without pumping", () => {
  for (const fps of [15,30,60]) {
    const motion = createLivingMotion();
    motion.sample(0);
    let peak=0, pose;
    for (let i=1; i<=fps*3; i++) {
      pose=motion.sample(i*1000/fps,"speaking",i%2 ? .8 : .35);
      if (i===1) assert.ok(pose.jawOpen>0 && pose.jawOpen<pose.mouth);
      peak=Math.max(peak,pose.nod);
      if (i>fps) assert.equal(pose.nod,0);
    }
    assert.ok(Math.abs(pose.t-3)<1e-6);
    assert.ok(peak>.3 && peak<.38);
    motion.pause();
    const resumed=motion.sample(90000,"idle");
    assert.equal(resumed.jawOpen,0);
    assert.equal(resumed.nod,0);
  }
});

test("listening gaze shifts slightly without dragging the head or jaw",()=>{
  const motion=createLivingMotion();
  let max=0;
  for(let ms=0;ms<10000;ms+=33){
    const p=motion.sample(ms,"listening",0,0,0,0,.9);
    max=Math.max(max,Math.abs(p.gaze));
    assert.equal(p.turn,0);
    assert.equal(p.jawOpen,0);
    if(ms>900) assert.equal(p.nod,0);
  }
  assert.ok(max>.12 && max<=.18);
});
