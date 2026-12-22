import test from "node:test";
import assert from "node:assert/strict";
import { soundFrame, micMotion } from "../ui/portrait-audio.mjs";
import { ECHO, createEcho } from "../ui/statue.mjs";
import { mouthOpenness } from "../ui/neural-voice.mjs";

test("real sample energy drives the light in her marble, brightness separates sounds, silence sends none",()=>{
  const wave=rate=>soundFrame(Float32Array.from({length:1024},(_,i)=>.15*Math.sin(i*rate)));
  const low=wave(.05),high=wave(1);
  assert.ok(high.bright>low.bright);
  const echo=createEcho(),level=mouthOpenness(low.rms),slot=ECHO.seconds/ECHO.slots;
  assert.ok(level>0);
  for(let i=0;i<8;i++)echo.hear(level,slot);
  assert.equal(echo.levels[1],Math.round(255*level));
  assert.equal(echo.levels[40],0,"the sound has not travelled that far yet");
  for(let i=0;i<ECHO.slots+8;i++)echo.hear(0,slot);
  assert.ok(echo.levels.every(value=>value===0),"silence sends nothing");
  assert.deepEqual(soundFrame(new Float32Array(1024)),{rms:0,bright:0});
});

function fixture(){
  const log=[],track=Object.assign(new EventTarget(),{stop(){log.push("stop");}});
  let fn,resolve,timeout;
  const grant=new Promise(r=>{resolve=r;});
  const mic=micMotion({
    after:(cb,ms)=>{assert.equal(ms,60000);timeout=cb;return 2;},clear:()=>{timeout=null;},
    request:config=>{assert.equal(config.video,false);return grant;},
    context:()=>({resume:async()=>{},close:async()=>{},createMediaStreamSource:()=>({connect(){}}),
      createAnalyser:()=>({getFloatTimeDomainData(wave){wave.fill(.07);}})}),
    frame:f=>{fn=f;return 1;},cancel:()=>{fn=null;},update:state=>log.push(state)
  });
  return {log,mic,timeout:()=>timeout(),frame:ms=>fn(ms),grant:()=>resolve({getTracks:()=>[track]})};
}
test("late mic permission after cancellation releases the track without sampling",async()=>{
  const f=fixture();
  const p=f.mic.start();f.mic.stop();f.grant();await p;
  assert.deepEqual(f.log,["pending","off","stop"]);
});
test("no mic on launch, an explicit start reacts, the minute limit releases hardware",async()=>{
  const f=fixture();
  assert.equal(f.mic.active,false);
  const p=f.mic.start();f.grant();await p;
  f.frame(100);f.frame(60100);
  assert.deepEqual(f.log,["pending","hearing","stop","off"]);
  assert.equal(f.mic.active,false);
});

test("mic stops even when there are no animation frames",async()=>{
  const f=fixture();
  const p=f.mic.start();f.grant();await p;
  f.timeout();
  assert.equal(f.mic.active,false);
  assert.deepEqual(f.log,["pending","stop","off"]);
});

test("a forgotten permission prompt expires and releases a later grant",async()=>{
  const f=fixture();
  const pending=f.mic.start();
  f.timeout();
  assert.equal(f.mic.active,false);
  f.grant();
  await pending;
  assert.deepEqual(f.log,["pending","off","stop"]);
});
