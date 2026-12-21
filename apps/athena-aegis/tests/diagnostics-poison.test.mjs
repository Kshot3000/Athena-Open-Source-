import test from "node:test";
import assert from "node:assert/strict";
test("a result whose rendering fails never poisons the diagnostics snapshot",async()=>{
 const nodes=new Map(),element=()=>({listeners:{},children:[],addEventListener(k,fn){this.listeners[k]=fn},setAttribute(){},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},showModal(){this.open=true},close(){this.open=false}});
 const el=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
 const old={document:globalThis.document,__TAURI__:globalThis.__TAURI__};
 let calls=0,release;
 const tick=()=>new Promise(r=>setImmediate(r));
 try{
 globalThis.document={getElementById:el,createElement:element};
 globalThis.__TAURI__={core:{invoke:()=>{calls++;return new Promise(r=>{release=r})}}};
 const good={platform:"windows",model:"Qwen",ready_to_start:true,cpu_threads:4,notice:"Local only.",checks:[{id:"model",name:"Model",status:"pass",detail:"Verified"},{id:"runtime",name:"Runtime",status:"pass",detail:"Verified"}]};
 const newer={...good,ready_to_start:false,checks:[...good.checks,{id:"license",name:"License",status:"blocked",detail:"Not ready"}]};
 await import("../ui/diagnostics-center.js");
 const details=el("diagnostics-details"),realReplace=details.replaceChildren.bind(details);
 el("nav-diagnostics").listeners.click();assert.equal(calls,1);
 release(good);await tick();
 assert.match(el("diagnostics-status").textContent,/Verified model files were present/);
 assert.equal(details.children.length,2);
 // The next result is well-formed but its rendering throws once, midway.
 // The previous good snapshot must stay the published one, and the
 // failure must be reported against that snapshot, not the new result.
 let throwOnce=true;
 details.replaceChildren=(...v)=>{if(throwOnce){throwOnce=false;throw new Error("render boom")}realReplace(...v)};
 el("diagnostics-run").listeners.click();assert.equal(calls,2);
 release(newer);await tick();await tick();
 assert.match(el("diagnostics-status").textContent,/Latest recheck failed/);
 assert.match(el("diagnostics-status").textContent,/Verified model files were present/);
 assert.doesNotMatch(el("diagnostics-status").textContent,/not ready at the check/);
 assert.equal(details.children.length,2);
 // Reopening still shows the previous good snapshot without a new call.
 el("diagnostics-close").listeners.click();el("nav-diagnostics").listeners.click();assert.equal(calls,2);
 assert.match(el("diagnostics-status").textContent,/Verified model files were present/);
 // Even when rendering the fallback snapshot also fails, the failure is
 // announced plainly instead of throwing out of the handler, and the
 // dialog is left usable (not stuck busy).
 details.replaceChildren=()=>{throw new Error("render boom")};
 el("diagnostics-run").listeners.click();assert.equal(calls,3);
 release(newer);await tick();await tick();
 assert.match(el("diagnostics-status").textContent,/Could not display the latest diagnostics/);
 assert.equal(el("diagnostics-run").disabled,false);
 assert.equal(el("diagnostics-filter").disabled,true);
 // Reopening while rendering still fails does not throw or show the
 // snapshot stale: it falls back to a fresh recheck, which also fails
 // safe (announced, not stuck busy, filter state restored).
 el("diagnostics-close").listeners.click();el("nav-diagnostics").listeners.click();assert.equal(calls,4);
 release(good);await tick();await tick();
 assert.match(el("diagnostics-status").textContent,/Could not display the latest diagnostics/);
 assert.equal(el("diagnostics-run").disabled,false);
 assert.equal(el("diagnostics-filter").disabled,true);
 details.replaceChildren=realReplace;
 el("diagnostics-close").listeners.click();el("nav-diagnostics").listeners.click();assert.equal(calls,4);
 assert.match(el("diagnostics-status").textContent,/Verified model files were present/);
 assert.equal(details.children.length,2);
 // Publish a snapshot with a blocker, then toggle the filter while
 // rendering throws: the handler must not throw, the toggle is rolled
 // back, and the displayed rows stay the previous view.
 el("diagnostics-run").listeners.click();assert.equal(calls,5);
 release(newer);await tick();
 assert.equal(details.children.length,3);
 assert.equal(el("diagnostics-filter").disabled,false);
 details.replaceChildren=()=>{throw new Error("render boom")};
 el("diagnostics-filter").listeners.click();
 assert.match(el("diagnostics-status").textContent,/Could not update the diagnostics display/);
 assert.equal(details.children.length,3);
 details.replaceChildren=realReplace;
 el("diagnostics-filter").listeners.click();assert.equal(details.children.length,1);
 assert.equal(el("diagnostics-details").children[0].className,"diagnostic-item diagnostic-blocked");
 // A failed render of a no-blocker result must not reset the
 // blockers-only view of the published snapshot: the fallback render
 // shows the same 1 blocked row with the same filter label.
 let throwOnceClean=true;
 details.replaceChildren=(...v)=>{if(throwOnceClean){throwOnceClean=false;throw new Error("render boom")}realReplace(...v)};
 el("diagnostics-run").listeners.click();assert.equal(calls,6);
 release(good);await tick();await tick();
 assert.match(el("diagnostics-status").textContent,/Latest recheck failed/);
 assert.match(el("diagnostics-status").textContent,/not ready at the check/);
 assert.equal(details.children.length,1);
 assert.equal(el("diagnostics-filter").textContent,"Show all checks");
 // A double failure after a blocked snapshot is published restores
 // the filter as enabled (the published snapshot has a blocker).
 details.replaceChildren=()=>{throw new Error("render boom")};
 el("diagnostics-run").listeners.click();assert.equal(calls,7);
 release(newer);await tick();await tick();
 assert.match(el("diagnostics-status").textContent,/Could not display the latest diagnostics/);
 assert.equal(el("diagnostics-run").disabled,false);
 assert.equal(el("diagnostics-filter").disabled,false);
 details.replaceChildren=realReplace;
 // A status element that throws on write does not fail an otherwise
 // good render: reopening shows the snapshot with no spurious
 // recheck and no polluted failure message afterwards.
 const statusEl=el("diagnostics-status");
 let stored=statusEl.textContent,throwStatus=true;
 Object.defineProperty(statusEl,"textContent",{configurable:true,get:()=>stored,set:v=>{if(throwStatus)throw new Error("status boom");stored=v}});
 el("diagnostics-close").listeners.click();el("nav-diagnostics").listeners.click();assert.equal(calls,7);
 assert.equal(details.children.length,1);
 throwStatus=false;
 el("diagnostics-close").listeners.click();el("nav-diagnostics").listeners.click();assert.equal(calls,7);
 assert.match(statusEl.textContent,/not ready at the check/);
 assert.doesNotMatch(statusEl.textContent,/Could not complete native diagnostics/);
 }finally{Object.assign(globalThis,old)}
});
