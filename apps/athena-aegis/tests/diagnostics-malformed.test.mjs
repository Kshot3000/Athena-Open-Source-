import test from "node:test";
import assert from "node:assert/strict";
test("a malformed or unknown-status recheck keeps the previous diagnostics snapshot",async()=>{
 const nodes=new Map(),element=()=>({listeners:{},children:[],addEventListener(k,fn){this.listeners[k]=fn},setAttribute(){},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},showModal(){this.open=true},close(){this.open=false}});
 const el=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
 const old={document:globalThis.document,__TAURI__:globalThis.__TAURI__};
 let calls=0,release;
 const tick=()=>new Promise(r=>setImmediate(r));
 try{
 globalThis.document={getElementById:el,createElement:element};
 globalThis.__TAURI__={core:{invoke:()=>{calls++;return new Promise(r=>{release=r})}}};
 const good={platform:"windows",model:"Qwen",ready_to_start:true,cpu_threads:4,notice:"Local only.",checks:[{id:"model",name:"Model",status:"pass",detail:"Verified"},{id:"runtime",name:"Runtime",status:"pass",detail:"Verified"}]};
 await import("../ui/diagnostics-center.js");
 el("nav-diagnostics").listeners.click();assert.equal(calls,1);
 release(good);await tick();
 assert.equal(el("diagnostics-details").children.length,2);
 // An unknown check status is refused as malformed (bridge validation),
 // never silently dropped from the rows while kept in the total, and it
 // must not replace the good snapshot.
 el("diagnostics-run").listeners.click();assert.equal(calls,2);
 release({...good,checks:[...good.checks,{id:"extras",name:"Extras",status:"warning",detail:"Unknown"}]});await tick();
 assert.match(el("diagnostics-status").textContent,/Latest recheck failed/);
 assert.match(el("diagnostics-status").textContent,/Verified model files were present/);
 assert.match(el("diagnostics-status").textContent,/2 total checks/);
 assert.equal(el("diagnostics-details").children.length,2);
 el("diagnostics-close").listeners.click();el("nav-diagnostics").listeners.click();assert.equal(calls,2);
 assert.match(el("diagnostics-status").textContent,/Latest recheck failed/);
 // A structurally malformed report is refused the same way.
 el("diagnostics-run").listeners.click();assert.equal(calls,3);
 release({...good,platform:"cloud"});await tick();
 assert.match(el("diagnostics-status").textContent,/Latest recheck failed/);
 assert.equal(el("diagnostics-details").children.length,2);
 // A later good recheck clears the error and publishes normally.
 el("diagnostics-run").listeners.click();assert.equal(calls,4);
 release(good);await tick();
 assert.doesNotMatch(el("diagnostics-status").textContent,/Latest recheck failed/);
 assert.match(el("diagnostics-status").textContent,/Verified model files were present/);
 }finally{Object.assign(globalThis,old)}
});
