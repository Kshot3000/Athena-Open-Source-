import test from "node:test";
import assert from "node:assert/strict";
// PR #135 review findings 1-3: fail-closed must cover DISPLAY state.
// 1. A disabled install channel must clear the persisted update badge,
//    not just hide it for the session (next launch re-badged forever).
// 2. A capability read failure must re-render badge/version/details —
//    a stale "official update feed supplies signed packages" line and
//    badge must not sit beside "Cannot read signed-update status".
// 3. A not-due automatic re-evaluation must not announce a check or
//    overwrite the status the user is reading.
test("update center display fails closed: disabled clears badge, failure clears display, not-due stays silent",async()=>{
  const nodes=new Map();
  const element=id=>{if(!nodes.has(id))nodes.set(id,{listeners:{},setAttribute(){},addEventListener(k,fn){this.listeners[k]=fn},showModal(){this.open=true},close(){this.open=false}});return nodes.get(id)};
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  const KEY="athena.updates.check.v1";
  let capMode="disabled",timer;
  const cap={current_version:"1.0.0",platform:"windows",enabled:true,automatic_install:false,message:"Ready"};
  const result={current_version:"1.0.0",available:true,version:"1.1.0",message:"Available"};
  const old={localStorage:globalThis.localStorage,document:globalThis.document,setInterval:globalThis.setInterval,confirm:globalThis.confirm,__TAURI__:globalThis.__TAURI__};
  try{
    globalThis.document={getElementById:element};
    const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
    globalThis.setInterval=fn=>{timer=fn;return 0};
    globalThis.confirm=()=>false;
    globalThis.__TAURI__={core:{invoke:async cmd=>{
      if(cmd==="app_update_capability"){
        if(capMode==="reject")throw Error("ipc gone");
        return capMode==="disabled"?{...cap,enabled:false,message:"Signed updates are disabled for this installation."}:cap;
      }
      if(cmd==="check_app_update")return result;
      if(cmd==="install_app_update")throw Error("unexpected installation");
      throw Error(cmd);
    }}};
    // Phase 1 (finding 1): a persisted available mark from an earlier
    // enabled period, but the channel is disabled at this launch.
    storage.set(KEY,JSON.stringify({lastCheckAt:null,availableVersion:"1.1.0"}));
    await import("../ui/update-center.js");
    await tick();await tick();
    assert.equal(element("nav-updates-badge").hidden,true,"disabled channel must not badge");
    assert.equal(JSON.parse(storage.get(KEY)).availableVersion,null,"disabled channel must clear the persisted available mark");

    // Phase 2 (finding 2): enable the channel, learn of an update so
    // badge + feed details are on display, then make the capability
    // read fail on the next dialog open.
    capMode="enabled";
    element("nav-updates").listeners.click();await tick();await tick();
    element("nav-updates").listeners.click();await tick();await tick();
    await element("update-check").listeners.click();await tick();
    assert.equal(element("nav-updates-badge").hidden,false);
    assert.match(element("update-details").textContent,/official update feed supplies signed Windows packages/);
    capMode="reject";
    element("nav-updates").listeners.click();await tick();await tick();
    assert.match(element("update-status").textContent,/Cannot read signed-update status/);
    assert.equal(element("nav-updates-badge").hidden,true,"failed capability read must not leave the badge up");
    assert.doesNotMatch(element("update-details").textContent,/official update feed supplies/, "stale feed claim must be re-rendered on failure");
    assert.doesNotMatch(element("update-current-version").textContent,/Installed application version: 1\.0\.0/, "stale version line must be re-rendered on failure");

    // Phase 3 (finding 3): a not-due re-evaluation (last check just
    // recorded) must leave the status the user is reading untouched.
    capMode="enabled";
    storage.set(KEY,JSON.stringify({lastCheckAt:Date.now(),availableVersion:null}));
    element("update-status").textContent="Update check unavailable: Error: feed down";
    timer();await tick();await tick();
    assert.equal(element("update-status").textContent,"Update check unavailable: Error: feed down","not-due re-evaluation must not overwrite the current status");

    // Phase 4 (finding 2, launch path): with a persisted mark badged,
    // a capability read that fails during an automatic re-evaluation
    // hides the badge for the session — but a transient failure does
    // NOT erase the persisted mark (only a disabled verdict does).
    element("nav-updates").listeners.click();await tick();await tick();
    await element("update-check").listeners.click();await tick();
    assert.equal(element("nav-updates-badge").hidden,false);
    capMode="reject";
    timer();await tick();await tick();
    assert.equal(element("nav-updates-badge").hidden,true,"failed launch-path capability read must not leave the badge up");
    assert.equal(JSON.parse(storage.get(KEY)).availableVersion,"1.1.0","transient failure must keep the persisted mark");

    // Phase 5 (finding 1, dialog path): opening the dialog against a
    // disabled channel clears the PERSISTED mark, not just the badge.
    capMode="disabled";
    element("nav-updates").listeners.click();await tick();await tick();
    assert.equal(JSON.parse(storage.get(KEY)).availableVersion,null,"dialog disabled verdict must clear the persisted mark");
    assert.equal(element("nav-updates-badge").hidden,true);
  }finally{Object.assign(globalThis,old)}
});
