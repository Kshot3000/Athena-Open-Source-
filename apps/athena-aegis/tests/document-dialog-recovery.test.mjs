import test from "node:test";
import assert from "node:assert/strict";
test("document dialog recovers from oversized lines, late insert failures and failed imports",async()=>{
  const nodes=new Map();
  const el=id=>{if(!nodes.has(id))nodes.set(id,{value:"",disabled:false,files:[],listeners:{},get valueAsNumber(){return Number(this.value)},addEventListener(k,fn){this.listeners[k]=fn},showModal(){this.open=true},close(){this.open=false;this.listeners.close?.()},focus(){},dispatchEvent(){}});return nodes.get(id)};
  const old=globalThis.document;
  try{
    globalThis.document={getElementById:el};
    el("document-first").value="1";
    await import("../ui/document-dialog.js");
    el("document-open").listeners.click();
    // Phase 1: an oversized line mid-document must not dead-end Next.
    const lines=[...Array.from({length:40},(_,i)=>"Line "+(i+1)),"x".repeat(5000),...Array.from({length:9},(_,i)=>"Line "+(i+42))];
    el("document-text").value=lines.join("\n");
    el("document-text").listeners.input();
    assert.match(el("document-status").textContent,/Lines 1–40 of 50/);
    el("document-next").listeners.click();
    assert.match(el("document-status").textContent,/too long/);
    assert.equal(el("document-preview").textContent,"");
    assert.equal(el("document-insert").disabled,true);
    assert.equal(el("document-next").disabled,false,"Next must offer a skip past the oversized line");
    el("document-next").listeners.click();
    assert.match(el("document-status").textContent,/Lines 42–50 of 50/);
    assert.match(el("document-preview").textContent,/L42/);
    assert.equal(el("document-next").disabled,true);
    el("document-previous").listeners.click();
    assert.match(el("document-status").textContent,/too long/);
    assert.equal(el("document-next").disabled,false);
    // Phase 2: an oversized LAST line has nothing to skip to.
    el("document-text").value=["a","b","c","d","e","y".repeat(5000)].join("\n");
    el("document-first").value="1";
    el("document-text").listeners.input();
    assert.match(el("document-status").textContent,/Lines 1–5 of 6/);
    el("document-next").listeners.click();
    assert.match(el("document-status").textContent,/too long/);
    assert.equal(el("document-next").disabled,true,"no skip exists past the final line");
    // Phase 3: a draft that fills after the last refresh disables insert and keeps position.
    el("document-text").value=Array.from({length:10},(_,i)=>"Row "+(i+1)).join("\n");
    el("document-text").listeners.input();
    el("document-first").value="1";
    el("document-first").listeners.input();
    assert.match(el("document-status").textContent,/Lines 1–10 of 10/);
    assert.equal(el("document-insert").disabled,false);
    el("prompt").value="x".repeat(12000);
    el("document-insert").listeners.click();
    assert.equal(el("prompt").value,"x".repeat(12000));
    assert.equal(el("document-insert").disabled,true,"insert failure must disable the button refresh already knows will fail");
    assert.match(el("document-status").textContent,/Lines 1–10 of 10/,"insert failure must keep the position line");
    assert.match(el("document-status").textContent,/Shorten the current draft/);
    assert.equal(el("document-status").textContent.split("Shorten the current draft").length-1,1,"the insert error must be reported exactly once, not once by refresh and once by the catch");
    el("prompt").value="";
    el("document-first").listeners.input();
    assert.equal(el("document-insert").disabled,false);
    el("prompt").disabled=true;
    el("document-insert").listeners.click();
    assert.equal(el("document-insert").disabled,true);
    assert.match(el("document-status").textContent,/Lines 1–10 of 10/);
    assert.match(el("document-status").textContent,/Wait for the current reply/);
    assert.equal(el("document-status").textContent.split("Wait for the current reply").length-1,1);
    el("prompt").disabled=false;
    // Phase 4: a failed import reports the failure AND where the preserved source stands.
    el("document-first").listeners.input();
    assert.match(el("document-status").textContent,/Lines 1–10 of 10/);
    el("document-file").files=[{name:"bad.txt",size:2,arrayBuffer:async()=>new Uint8Array([255,255]).buffer}];
    await el("document-file").listeners.change();
    assert.match(el("document-status").textContent,/Import failed\. Previous source is unchanged/);
    assert.match(el("document-status").textContent,/Lines 1–10 of 10/,"failed import must not erase the preserved source position");
  }finally{globalThis.document=old}
});
