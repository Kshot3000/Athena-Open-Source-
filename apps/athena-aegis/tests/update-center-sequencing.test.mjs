import test from "node:test";
import assert from "node:assert/strict";
// The two Low races left by the #135 display slice:
// 1. loadCapability was ungated on busy: closing and reopening the
//    dialog during a manual check (or install) started a competing
//    capability read that could null `capabilities` or clear
//    `available` underneath the in-flight operation — a completed
//    check could then announce an update the dialog could not install.
// 2. autoCheck's capability read (inside runAutoCheck) was not
//    sequenced against loadCapability: a slow launch auto-check could
//    finish after the user opened the dialog and overwrite the newer
//    capability display with its stale outcome.
test("update center sequencing: no capability read during a manual operation, stale auto-check cannot overwrite the dialog",async()=>{
  const nodes=new Map();
  const element=id=>{if(!nodes.has(id))nodes.set(id,{listeners:{},setAttribute(){},addEventListener(k,fn){this.listeners[k]=fn},showModal(){this.open=true},close(){this.open=false}});return nodes.get(id)};
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  const KEY="athena.updates.check.v1";
  let timer,capCalls=0,capMode="enabled",holdCapResolve=null,holdCheckResolve=null;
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
        capCalls++;
        if(capMode==="hold")return new Promise(resolve=>{holdCapResolve=resolve});
        if(capMode==="reject")throw Error("ipc gone");
        if(capMode==="reject-once"){capMode="enabled";throw Error("ipc gone");}
        return cap;
      }
      if(cmd==="check_app_update"){
        if(holdCheckResolve!==null&&holdCheckResolve!==undefined&&holdCheckResolve!==false)return new Promise(resolve=>{holdCheckResolve=resolve});
        return result;
      }
      if(cmd==="install_app_update")throw Error("unexpected installation");
      throw Error(cmd);
    }}};
    // Launch with a fresh recorded check so the launch auto-check is
    // not due and no bridge check runs yet.
    storage.set(KEY,JSON.stringify({lastCheckAt:Date.now(),availableVersion:null}));
    holdCheckResolve=false;
    await import("../ui/update-center.js");
    await tick();await tick();

    // Phase 1 (race 1): start a manual check and hold it. Close and
    // reopen the dialog with the capability read now failing: no new
    // capability read may start while the check owns the state.
    element("nav-updates").listeners.click();await tick();await tick();
    assert.match(element("update-current-version").textContent,/1\.0\.0/);
    const capCallsBeforeCheck=capCalls;
    holdCheckResolve=true;
    const pending=element("update-check").listeners.click();await tick();
    element("update-close").listeners.click();
    capMode="reject";
    element("nav-updates").listeners.click();await tick();await tick();
    assert.equal(capCalls,capCallsBeforeCheck,"no capability read may start while a manual check is in flight");
    assert.match(element("update-current-version").textContent,/1\.0\.0/,"busy dialog reopen must not re-render the version from a competing read");
    assert.match(element("update-details").textContent,/official update feed supplies/,"busy dialog reopen must not replace the details from a competing read");
    const releaseCheck=holdCheckResolve;holdCheckResolve=false;
    releaseCheck(result);await pending;await tick();
    assert.equal(element("update-install").disabled,false,"a completed check must leave a working install path (capabilities intact)");

    // Phase 2 (race 2): make the next automatic check due and hold
    // its capability read. Open the dialog meanwhile: its own
    // capability read completes and owns the display. Releasing the
    // held read must not let the stale auto-check overwrite it.
    storage.set(KEY,JSON.stringify({lastCheckAt:null,availableVersion:null}));
    capMode="hold";
    timer();await tick();
    assert.ok(holdCapResolve,"auto-check capability read is in flight");
    capMode="enabled";
    element("nav-updates").listeners.click();await tick();await tick();
    const releaseCap=holdCapResolve;holdCapResolve=null;
    releaseCap(cap);await tick();await tick();await tick();
    assert.match(element("update-status").textContent,/Installation requires your confirmation/,"the dialog must settle on the capability message for the phase-1 manual result, not the stale auto-check outcome");
    assert.doesNotMatch(element("update-status").textContent,/Select Check for updates to verify before installing/,"stale auto-check outcome must not overwrite the dialog status");
    assert.equal(element("nav-updates-badge").hidden,false,"the auto-check's persisted mark must still badge once the dialog read has settled");

    // Phase 3 (settle after a FAILED superseding read): the next
    // automatic check is due and its capability read is held. Open the
    // dialog with the capability bridge now failing: the dialog read
    // fails and nulls capabilities, and its own error announcement is
    // suppressed by the in-flight auto-check. Releasing the held read
    // must settle the dialog on the unavailable notice, not leave the
    // "Checking for signed updates automatically…" placeholder up.
    storage.set(KEY,JSON.stringify({lastCheckAt:null,availableVersion:null}));
    capMode="hold";
    timer();await tick();
    assert.ok(holdCapResolve,"phase-3 auto-check capability read is in flight");
    capMode="reject";
    element("nav-updates").listeners.click();await tick();await tick();
    const releaseCap3=holdCapResolve;holdCapResolve=null;
    releaseCap3(cap);await tick();await tick();await tick();
    assert.match(element("update-status").textContent,/Signed-update service unavailable/, "a failed superseding read must settle the dialog on the unavailable notice");
    assert.doesNotMatch(element("update-status").textContent,/Checking for signed updates automatically/, "the placeholder must not outlive the superseded auto-check");

    // Phase 4 (superseded auto-check ERROR path): restore the dialog
    // with a healthy capability read, then make the next automatic
    // check's capability read reject once. Open the dialog in the same
    // turn, before the rejection lands: the dialog's read supersedes,
    // so the auto-check's error announcement must be dropped and the
    // settle must speak for the dialog instead.
    capMode="enabled";
    element("nav-updates").listeners.click();await tick();await tick();
    storage.set(KEY,JSON.stringify({lastCheckAt:null,availableVersion:"1.1.0"}));
    capMode="reject-once";
    timer();
    element("nav-updates").listeners.click();
    await tick();await tick();await tick();
    assert.doesNotMatch(element("update-status").textContent,/Automatic update check unavailable/, "a superseded auto-check error must not be announced over the dialog");
    assert.match(element("update-status").textContent,/was found previously/, "the settle must show the dialog's capability message after a superseded error");
  }finally{Object.assign(globalThis,old)}
});
