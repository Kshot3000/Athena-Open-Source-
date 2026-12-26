import test from "node:test";
import assert from "node:assert/strict";
test("reopening diagnostics reuses a clearly labelled snapshot until explicit recheck",async()=>{
 const nodes=new Map(),element=()=>({listeners:{},children:[],dataset:{},addEventListener(k,fn){this.listeners[k]=fn},setAttribute(){},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},showModal(){this.open=true},close(){this.open=false}});
 const verdict=()=>el("diagnostics-verdict").textContent;
 const el=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
 const old={document:globalThis.document,__TAURI__:globalThis.__TAURI__};
 let calls=0,release,reject;
 const tick=()=>new Promise(r=>setImmediate(r));
 try{
 globalThis.document={getElementById:el,createElement:element};
 globalThis.__TAURI__={core:{invoke:()=>{calls++;return new Promise((r,j)=>{release=r;reject=j})}}};
 const result={platform:"windows",model:"Qwen",ready_to_start:true,cpu_threads:4,notice:"Local only.",checks:[{id:"model",name:"Model",status:"pass",detail:"Verified"},{id:"runtime",name:"Runtime",status:"pass",detail:"Verified"}]};
 await import("../ui/diagnostics-center.js");
 el("nav-diagnostics").listeners.click();assert.equal(calls,1);
 el("diagnostics-close").listeners.click();el("nav-diagnostics").listeners.click();assert.equal(calls,1);
 release(result);await tick();
 assert.match(el("diagnostics-status").textContent,/^Checked at .+, on this device only\.$/);
 el("diagnostics-close").listeners.click();el("nav-diagnostics").listeners.click();assert.equal(calls,1);
 el("diagnostics-run").listeners.click();assert.equal(calls,2);
 release({...result,ready_to_start:false,checks:[...result.checks,{id:"license",name:"License",status:"blocked",detail:"Not ready"}]});await tick();
 assert.equal(verdict(),"One thing needs a look");
 assert.equal(el("diagnostics-details").children.length,3);
 assert.equal(el("diagnostics-details").children[0].className,"diagnostic-item diagnostic-blocked");
 assert.deepEqual(el("diagnostics-details").children.map(row=>row.className.split("-").at(-1)),["blocked","pass","pass"]);
 el("diagnostics-filter").listeners.click();assert.equal(el("diagnostics-details").children.length,1);assert.equal(el("diagnostics-details").children[0].className,"diagnostic-item diagnostic-blocked");assert.equal(calls,2);
 el("diagnostics-filter").listeners.click();assert.equal(el("diagnostics-details").children.length,3);
 el("diagnostics-run").listeners.click();assert.equal(calls,3);
 assert.equal(el("diagnostics-details").children.length,3);
 assert.match(el("diagnostics-status").textContent,/from the check before/);
 reject(new Error("read unavailable"));await tick();
 assert.match(el("diagnostics-status").textContent,/new check did not finish.*What you see was checked at/);
 assert.equal(el("diagnostics-details").children.length,3);
 el("diagnostics-close").listeners.click();el("nav-diagnostics").listeners.click();assert.equal(calls,3);
 assert.match(el("diagnostics-status").textContent,/new check did not finish/);
 el("diagnostics-run").listeners.click();release(result);await tick();
 assert.doesNotMatch(el("diagnostics-status").textContent,/new check did not finish/);
 }finally{Object.assign(globalThis,old)}
});
