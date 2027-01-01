import test from "node:test";
import assert from "node:assert/strict";
import { fakeAsk } from "./fake-ask.mjs";
test("automatic and manual update checks never overlap; install requires confirmation",async()=>{
  const nodes=new Map();
  const element=id=>{if(!nodes.has(id))nodes.set(id,{listeners:{},setAttribute(){},addEventListener(k,fn){this.listeners[k]=fn},showModal(){this.open=true},close(){this.open=false}});return nodes.get(id)};
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  let release,releaseCap,holdCap=false,checks=0,installs=0,timer;
  const cap={current_version:"1.0.0",platform:"windows",enabled:true,automatic_install:false,message:"Ready"};
  const result={current_version:"1.0.0",available:true,version:"1.1.0",message:"Available"};
  const old={localStorage:globalThis.localStorage,document:globalThis.document,setInterval:globalThis.setInterval,__TAURI__:globalThis.__TAURI__};
  try{
    const asked=[];globalThis.document={getElementById:element,...fakeAsk(false,asked)};
    const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
    globalThis.setInterval=fn=>{timer=fn;return 0};
    globalThis.__TAURI__={core:{invoke:async cmd=>{
      if(cmd==="app_update_capability")return holdCap?new Promise(resolve=>{releaseCap=resolve}):cap;
      if(cmd==="check_app_update"){checks++;return new Promise(resolve=>{release=()=>resolve(result)})}
      if(cmd==="install_app_update"){installs++;throw Error("unexpected installation")}
      throw Error(cmd);
    }}};
    await import("../ui/update-center.js");
    await tick();
    assert.equal(checks,1);
    element("nav-updates").listeners.click();await tick();
    assert.equal(element("update-check").disabled,true);
    await element("update-check").listeners.click();timer();await tick();
    assert.equal(checks,1);
    release();await tick();
    assert.equal(element("update-check").disabled,false);
    assert.equal(element("update-install").disabled,true);
    element("nav-updates").listeners.click();await tick();
    assert.match(element("update-status").textContent,/found earlier\. Press Check for updates/);
    const pending=element("update-check").listeners.click();await tick();
    assert.equal(checks,2);
    timer();await tick();assert.equal(checks,2);
    element("nav-updates").listeners.click();await tick();
    assert.match(element("update-status").textContent,/Looking for a new version/);
    release();await pending;
    assert.equal(element("update-install").disabled,false);
    await element("update-install").listeners.click();
    assert.equal(installs,0);assert.match(asked[0],/^Update Athena to 1\.1\.0 now\?/);assert.equal(asked.length,1);
    holdCap=true;
    element("nav-updates").listeners.click();await tick();
    assert.equal(element("update-check").disabled,true);
    assert.equal(element("update-install").disabled,true);
    await element("update-install").listeners.click();assert.equal(installs,0);
    releaseCap({...cap,enabled:false});await tick();
    assert.equal(element("update-install").disabled,true);
    assert.equal(element("nav-updates-badge").hidden,true);
    assert.match(element("update-details").textContent,/cannot update itself/);
    element("nav-updates").listeners.click();await tick();
    releaseCap({...cap,platform:"android",enabled:false});await tick();
    assert.match(element("update-details").textContent,/same signature as this one/);
    assert.equal(element("update-install").disabled,true);
  }finally{Object.assign(globalThis,old)}
});
