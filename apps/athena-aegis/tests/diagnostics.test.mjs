import test from "node:test";
import assert from "node:assert/strict";
import {getLocalDiagnostics, validateDiagnostics} from "../ui/diagnostics-bridge.js";

const base = Object.freeze({
  platform:"windows",model:"Qwen3.8-27B",cpu_threads:8,ready_to_start:false,
  checks:[
    {id:"model",name:"Qwen model",status:"blocked",detail:"Not installed"},
    {id:"runtime",name:"Native runtime",status:"blocked",detail:"Not installed"},
    {id:"aegis_output",name:"Output protection",status:"pass",detail:"Credential screening only"}
  ],
  notice:"Nothing is uploaded."
});
test("browser preview never invents a system scan",async()=>{
  delete globalThis.__TAURI__;
  await assert.rejects(getLocalDiagnostics(),/native application/i);
});
test("rejects a fabricated model-ready state and malformed checks",()=>{
  assert.equal(validateDiagnostics(base).ready_to_start,false);
  assert.throws(()=>validateDiagnostics({...base,ready_to_start:true}),/readiness/);
  assert.throws(()=>validateDiagnostics({...base,checks:[base.checks[0],base.checks[0]]}),/malformed/);
  assert.throws(()=>validateDiagnostics({...base,checks:[{id:"x",name:"a",status:"unsafe",detail:"y"}]}),/malformed/);
  assert.throws(()=>validateDiagnostics({...base,cpu_threads:-4}),/invalid/);
  assert.throws(()=>validateDiagnostics({...base,platform:"cloud"}),/invalid/);
});
test("approved artifacts are needed for a valid ready status",()=>{
  const ready={...base,ready_to_start:true,checks:[
    {id:"model",name:"Model",status:"pass",detail:"Approved SHA-256"},
    {id:"runtime",name:"Runtime",status:"pass",detail:"Approved SHA-256"}
  ]};
  assert.equal(validateDiagnostics(ready).ready_to_start,true);
});
test("native diagnostics invokes only the bounded local command",async()=>{
  const calls=[];
  globalThis.__TAURI__={core:{invoke:async(cmd,args)=>{calls.push({cmd,args});return base;}}};
  try {
    assert.equal((await getLocalDiagnostics()).model,"Qwen3.8-27B");
    assert.deepEqual(calls,[{cmd:"local_diagnostics",args:undefined}]);
  } finally {delete globalThis.__TAURI__;}
});
