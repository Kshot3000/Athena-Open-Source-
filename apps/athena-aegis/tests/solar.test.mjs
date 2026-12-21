import test from "node:test";
import assert from "node:assert/strict";
import { SHELL_GAP, shellPoint, pulsePose, orbitPoint, keyPhase, KEY_RATE, HOOPS, shortcutPositions, solarOrbits, solarHalfHeight } from "../ui/athena-sphere.mjs";
import { orbControls } from "../ui/planet-controls.mjs";

test("meanders travel seven times faster and wrap continuously in opposite directions", () => {
  assert.equal(KEY_RATE, .12 * 7);
  for (const {speed} of HOOPS) {
    for (const t of [0, .1, 1, 40, 20000]) {
      const phase = keyPhase(t,speed);
      assert.ok(phase >= 0 && phase < 1);
      assert.ok(Math.abs(keyPhase(t+1/KEY_RATE,speed)-phase) < 1e-9);
    }
    assert.ok(Math.abs(keyPhase(.25,speed) - (speed > 0 ? .21 : .79)) < 1e-9);
  }
});

test("all six destinations stay on their tracks for a full outer revolution", () => {
  for (const [w,h] of [[320,440],[390,670],[1440,730]]) {
    const orbits = solarOrbits(w,h);
    const radius = Math.min(w*.42,(h*.48-49)/solarHalfHeight(orbits));
    for (let t=0;t<85;t+=.1) {
      const points = shortcutPositions(orbits,t);
      assert.deepEqual(points.map(p=>p.id),[0,1,2,3,4,5]);
      for (const p of points) {
        assert.ok(Math.abs(Math.hypot(p.x,p.y,p.z)-orbits[p.lane].radius)<1e-10);
        assert.ok(Math.abs(p.x)*radius+22 <= w/2);
        assert.ok(Math.abs(p.y)*radius+22 < h*.48);
        assert.ok(Math.hypot(p.x,p.y) > .32+p.r);
        const other = points[p.id^1];
        assert.ok(Math.hypot(p.x+other.x,p.y+other.y)<1e-10);
      }
    }
  }
});

test("fixed controls select, hold, explicitly open and release the same orb", t => {
  function element() {
    const handlers = {};
    return {
      style:{ setProperty(k,v){ this[k]=v; } }, children:[],
      append(el){ this.children.push(el); },
      setAttribute(k,v){ this[k] = v; },
      addEventListener(k,v){ handlers[k] = v; },
      click(event){ handlers.click(event); },
      getBoundingClientRect(){return {left:8,top:4};},
      focus(){},
    };
  }
  const oldDocument = globalThis.document;
  globalThis.document = {createElement:element,createElementNS:element};
  t.after(()=>{ if(oldDocument) globalThis.document=oldDocument; else delete globalThis.document; });
  const host = element(), opened = [];
  const points = shortcutPositions(solarOrbits(390,680),0);
  assert.equal(new Set(points.map(p=>p.color)).size,6);
  const ui = orbControls(host,points.map(p=>[p.color,()=>opened.push(p.id)]),()=>{});
  const group = host.children[0], dock = group.children[6];
  const [prev,open,next,clear,strip] = dock.children;
  const frame = () => ui.frame(195,320,150);
  frame().onPositions(points);
  assert.equal(group.children[3].style.transform,'translate3d('+(195+points[3].x*150-22)+'px,'+(320+points[3].y*150-22)+'px,0)');
  assert.equal(strip.children.length,6);
  assert.equal(open.hidden,true);
  strip.children[0].click();
  assert.equal(strip.hidden,true);
  assert.equal(open.hidden,false);
  assert.equal(frame().active,0);
  assert.deepEqual(opened,[]);
  prev.click();
  assert.equal(frame().active,5);
  next.click();
  assert.equal(frame().active,0);
  group.children[3].click();
  assert.equal(frame().holdOrbs,true);
  assert.equal(open.style["--shortcut-tint"],points[3].color);
  assert.deepEqual(opened,[]);
  open.click();
  assert.deepEqual(opened,[3]);
  clear.click();
  assert.equal(frame().holdOrbs,false);
  assert.equal(strip.hidden,false);
  // Overlapping targets dispatch to the topmost button, even when
  // the pointer is closer to the button beneath it.
  ui.frame(100,100,100).onPositions([{id:0,x:0,y:0},{id:1,x:.17,y:0}]);
  group.children[1].click({detail:1,clientX:110,clientY:104});
  assert.equal(frame().active,0);
  ui.show(false);
  assert.equal(group.hidden,true);
  assert.equal(frame().active,-1);
});

test("the core and crossed bands expand on the same breath and speech envelope", () => {
  const trough = 1.5*Math.PI/1.65;
  const low = pulsePose(trough);
  const peak = pulsePose(.5*Math.PI/1.65);
  const voice = pulsePose(trough,1);
  assert.deepEqual(voice,pulsePose(trough,3));
  assert.deepEqual(low,pulsePose(trough,NaN));
  assert.ok(low.size < peak.size && peak.size < voice.size);
  for(const [i,ring] of low.rings.entries()){
    for(const key of ["radius","tilt"]){
      assert.ok(ring[key] < peak.rings[i][key] && peak.rings[i][key] < voice.rings[i][key]);
    }
    assert.equal(ring.speed,HOOPS[i].speed);
  }
});

test("the loudest pulse leaves clearance for shortcuts on the flattest projection", () => {
  const orbits = solarOrbits(1440,650);
  for(let step=0;step<1000;step++){
    const t = step*.2;
    const points = shortcutPositions(orbits,t);
    const lift = .014*Math.sin(t*1.13);
    const {size,rings} = pulsePose(t,1);
    for(const p of points) {
      assert.ok(Math.hypot(p.x,p.y-lift) > p.r+size+SHELL_GAP);
      for(const q of points) {
        if(p.id!==q.id) assert.ok(Math.hypot(p.x-q.x,p.y-q.y) > p.r+q.r);
      }
    }
    for(const ring of rings) {
      for(let i=0;i<96;i++){
        const {x,y} = orbitPoint(ring,i*Math.PI/48);
        for(const p of points) {
          assert.ok((x-p.x)**2+(y+lift-p.y)**2 > (p.r+.024)**2);
        }
      }
    }
  }
});

test("the spherical shell keeps its radius and reverses depth across the limb", () => {
  for(const pitch of [-.18,0,.18]) {
    for(const latitude of [-1.4,-.6,0,.6,1.4]) {
      for(let i=0;i<72;i++){
        const longitude=i*Math.PI/36;
        const point=shellPoint(.35,latitude,longitude,pitch);
        const opposite=shellPoint(.35,-latitude,longitude+Math.PI,pitch);
        assert.ok(Math.abs(Math.hypot(point.x,point.y,point.z)-.35)<1e-12);
        for(const axis of ["x","y","z"]) assert.ok(Math.abs(point[axis]+opposite[axis])<1e-12);
      }
    }
  }
});
