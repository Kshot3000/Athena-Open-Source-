import { test } from "node:test";
import assert from "node:assert/strict";
import { createLivingMotion, blinkAmount, LIVING_LIMITS } from "../ui/goddess-living.mjs";
import { expressionTrack, pointerAim } from "../ui/portrait-detail.mjs";

test("eyes lead the turn and the neck stays inside its soft limits",()=>{
  const e=expressionTrack();
  const first=e.sample(.04,40,"idle",1,-.7);
  assert.ok(first.gaze>first.turn && first.turn>0 && first.pitch<0);
  for(let i=0;i<100;i++) {
    const p=e.sample(.08+i*.04,40,"idle",6,-3);
    assert.ok(p.turn<=1 && p.gaze<=1 && p.pitch>=-1);
  }
  e.reset();
  const neutral=e.sample(2,50,"blocked",1,-1);
  assert.equal(neutral.gaze,0);
  assert.equal(neutral.pitch,0);
  assert.equal(neutral.turn,0);
});

test("listening acknowledges once, and mouth motion still requires measured speech",()=>{
  const m=createLivingMotion(27);
  for(let t=0;t<=2400;t+=40) {
    const p=m.sample(t,"listening",1);
    assert.equal(p.mouth,0);
    if(t===440) assert.ok(p.nod>.99);
    if(t>=900) assert.equal(p.nod,0);
  }
  assert.equal(m.sample(2440,"speaking",0).mouth,0);
  assert.ok(m.sample(2480,"speaking",.76).mouth>0);
  assert.equal(m.sample(2520,"idle",1).mouth,0);
});

test("owl and Athena have separate blinks and the eyelid rests closed briefly",()=>{
  const m=createLivingMotion();
  let owlOnly=false,athenaOnly=false;
  for(let t=0;t<10000;t+=20) {
    const p=m.sample(t);
    if(p.blink>.95 && p.owlLid===0) athenaOnly=true;
    if(p.owlLid>.95 && p.blink===0) owlOnly=true;
    assert.ok(p.blink>=0 && p.blink<=1 && p.owlLid>=0 && p.owlLid<=1);
  }
  assert.ok(owlOnly && athenaOnly);
  assert.equal(blinkAmount(LIVING_LIMITS.blinkMs*.48),1);
  assert.equal(blinkAmount(LIVING_LIMITS.blinkMs),0);
});

test("portrait gaze is stage-local, ignores touch scrolling and detaches cleanly",()=>{
  const handlers=new Map();
  const stage={
    getBoundingClientRect:()=>({left:50,top:100,width:400,height:200}),
    addEventListener:(key,fn)=>handlers.set(key,fn),
    removeEventListener:(key,fn)=>{if(handlers.get(key)===fn)handlers.delete(key);}
  };
  const p=pointerAim(stage);
  handlers.get("pointermove")({pointerType:"touch",clientX:350,clientY:150});
  assert.deepEqual(p.at,{x:0,y:0});
  handlers.get("pointermove")({pointerType:"mouse",clientX:350,clientY:150});
  assert.deepEqual(p.at,{x:.5,y:-.5});
  handlers.get("pointerleave")();
  assert.deepEqual(p.at,{x:0,y:0});
  p.stop();
  assert.equal(handlers.size,0);
});
