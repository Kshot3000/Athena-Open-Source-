import test from "node:test";
import assert from "node:assert/strict";
import { HOOPS, ORBITS, HOOP_SCALE, ORBIT_FLATTEST, orbitPoint, solarOrbits, spherePainter } from "../ui/athena-sphere.mjs";
import { obeliskRingDepth, obeliskRingTheta } from "../ui/obelisk-rings.mjs";
import { obeliskLayout, stageNodePoint } from "../ui/obelisk-layout.mjs";
import { createOrbSession } from "../ui/orb-session.mjs";
import { admittedPickedFiles } from "../ui/obelisk-scope.mjs";
import { buildOrbGraph } from "../ui/orb-graph.mjs";
import { orbHitTargets, orbHitTest } from "../ui/orb-hit.mjs";

const files = Array.from({length:7}, (_,i)=>({name:"object-" + i + ".txt"}));
const graph = buildOrbGraph(admittedPickedFiles(files, {}).items);
test("the projection stays on each physical hoop and is continuous through the seam", () => {
  for (const hoop of [...HOOPS, ...ORBITS]) {
    const start = orbitPoint(hoop, 0);
    for (let i=0;i<=180;i++) {
      const { x,y,z } = orbitPoint(hoop,i*Math.PI/90);
      assert.ok(Math.abs(Math.hypot(x,y,z)-hoop.radius) < 1e-10);
      if (i===180) assert.ok(Math.hypot(start.x-x,start.y-y,z) < 1e-10);
    }
  }
});
test("the switch preserves scope and selectable IDs across map sizes and zoom", () => {
  for(const [width,height] of [[320,440],[390,600],[820,540],[1300,700]]) {
    for (const scale of [.8,1,1.75]) {
      const session = createOrbSession({viewport:{tx:23,ty:-12,scale}});
      const size = { width,height,compact:width<=820 };
      const portrait = obeliskLayout(graph, session, size);
      const layout = obeliskLayout(graph, session, {...size,universe:true});
      const { rings,nodes } = layout;
      assert.deepEqual(nodes.map(x=>x.id),portrait.nodes.map(x=>x.id));
      for(let step=0;step<180;step++) {
        const angle = step*Math.PI/30;
        const mapNodes = nodes.map(node=>stageNodePoint(layout,node,angle,session.viewport));
        const targets = orbHitTargets({mapNodes});
        for (const node of mapNodes) {
          assert.equal(orbHitTest(targets,node.x,node.y),node.id);
          if(!node.ringSeat) continue;
          const seat = node.ringSeat;
          const point = orbitPoint(rings.orbits[seat.ring],obeliskRingTheta(rings,seat,angle));
          assert.equal(node.x, width/2 + rings.radius*point.x + session.viewport.tx);
          assert.equal(node.y, height/2 + rings.radius*point.y + session.viewport.ty);
          assert.equal(obeliskRingDepth(rings,seat,angle),point.z<0?"back":"front");
          if(scale===1) {
            assert.ok(Math.abs(node.x-23-width/2)<=width/2-30);
            assert.ok(Math.abs(node.y+12-height/2)<=height/2-50);
          }
        }
      }
    }
  }
});
test("no 2D context leaves the portrait available", () => {
  assert.equal(spherePainter({getContext:()=>null}),null);
});

test("the still layout separates resting jewels and keeps phases through resize", async () => {
  const { universePlan, obeliskRingPlan } = await import("../ui/obelisk-rings.mjs");
  for(let count=5; count<=20; count++) {
    const ids = Array.from({length:count}, (_,i)=>String(i));
    const plan = universePlan(obeliskRingPlan({width:390,height:600,ids}), 1);
    const resized = universePlan(obeliskRingPlan({width:900,height:720,ids}), 1.75);
    const points = [];
    for(const [id,seat] of plan.seats) {
      assert.equal(seat.phase,resized.seats.get(id).phase);
      const p = orbitPoint(plan.orbits[seat.ring],obeliskRingTheta(plan,seat,0));
      for(const q of points) assert.ok(Math.hypot(p.x-q.x,p.y-q.y)*plan.radius>28);
      points.push(p);
    }
  }
});

test("the orbs have their own solar system, clear of the Greek-key hoops", () => {
  // Owner direction 2026-12-12: orbs never ride the gold hoops.
  const outerHoop = Math.max(...HOOPS.map(h => h.radius));
  assert.equal(outerHoop, HOOP_SCALE);
  for (const orbit of ORBITS) {
    assert.ok(orbit.radius > outerHoop + .08, "orbit " + orbit.radius + " must clear the hoops");
    assert.ok(!HOOPS.some(h => Math.abs(h.radius - orbit.radius) < .05));
  }
  // One gently banked plane, concentric and ordered inner to outer,
  // inner planets faster.
  for (let i = 1; i < ORBITS.length; i++) {
    assert.ok(ORBITS[i].radius > ORBITS[i-1].radius);
    assert.ok(ORBITS[i].speed < ORBITS[i-1].speed);
    assert.ok(Math.abs(ORBITS[i].bank - ORBITS[0].bank) < .05);
  }
});

test("Athena is the sun: two Greek-key rings, every planet path clear of them", () => {
  assert.equal(HOOPS.length, 2);
  // Clearance in screen space: ring band half-width plus the largest
  // planet with its depth swell, on the flattest view and the most
  // open one, through the home rings' gentle sway.
  const flat = ORBITS.map(o => ({ ...o, tilt: o.tilt * ORBIT_FLATTEST }));
  let nearest = Infinity;
  for (const orbits of [ORBITS, flat]) for (const hoop of HOOPS) for (const sway of [-.13, 0, .13]) {
    for (let i = 0; i < 120; i++) {
      const p = orbitPoint(hoop, Math.PI * i / 60, hoop.bank + sway);
      for (const orbit of orbits) for (let j = 0; j < 120; j++) {
        const q = orbitPoint(orbit, Math.PI * j / 60);
        nearest = Math.min(nearest, Math.hypot(p.x - q.x, p.y - q.y));
      }
    }
  }
  assert.ok(nearest > .024 + .062, "nearest planet path " + nearest.toFixed(3));
});

test("orbits open up on tall phones and flatten on wide PCs, never crossing", () => {
  const phone = solarOrbits(390, 600), pc = solarOrbits(1300, 700);
  for (let i = 0; i < ORBITS.length; i++) {
    assert.ok(phone[i].tilt > pc[i].tilt);
    assert.equal(phone[i].radius, ORBITS[i].radius);
    if (i) for (const set of [phone, pc]) {
      // Both semi-axes grow outward, so concentric paths never cross.
      assert.ok(set[i].radius > set[i-1].radius && set[i].radius*set[i].tilt > set[i-1].radius*set[i-1].tilt);
    }
  }
  assert.deepEqual(solarOrbits(0, 0).map(o => o.radius), ORBITS.map(o => o.radius));
});
