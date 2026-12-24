import test from "node:test";
import assert from "node:assert/strict";
import {getUpdateCapability,checkSignedUpdate,installSignedUpdate,validateCapability,validateUpdate} from "../ui/update-bridge.js";

test("browser-only preview cannot check or install an updater", async()=>{
  delete globalThis.__TAURI__;
  const capability=await getUpdateCapability();
  assert.equal(capability.enabled,false);
  assert.equal(capability.current_version,null,"browser preview must not invent an installed version");
  await assert.rejects(checkSignedUpdate(),/Native update service unavailable/);
  await assert.rejects(installSignedUpdate(),/channel unavailable/);
});
test("native capability rejects malformed or misrepresented data",()=>{
  for(const wrong of [null,{},[],{current_version:"0.1.0",platform:"windows",enabled:"yes",automatic_install:false,message:"no"},
    {current_version:"0.1.0",platform:"linux",enabled:true,automatic_install:false,message:"no"}]){
    assert.throws(()=>validateCapability(wrong),/invalid capabilities/);
  }
  assert.equal(validateCapability({current_version:"0.1.0",platform:"android",enabled:false,automatic_install:false,message:"no"}).platform,"android");
});
test("release check validates signed-update metadata shape",()=>{
  assert.throws(()=>validateUpdate({available:true,version:"not semver",current_version:"0.1.0",message:"bad"}));
  assert.throws(()=>validateUpdate({available:true,version:null,current_version:"0.1.0",message:"bad"}));
  assert.equal(validateUpdate({available:false,version:null,current_version:"0.1.0",message:"fine"}).available,false);
});
test("update commands never accept remote urls or arbitrary paths",async()=>{
  const calls=[];
  class Channel { onmessage = null; }
  globalThis.__TAURI__={core:{Channel,invoke:async(command,args)=>{
    calls.push({command,args});
    if(command==="app_update_capability")return {current_version:"0.1.0",platform:"windows",enabled:true,automatic_install:false,message:"Signed updater ready"};
    if(command==="check_app_update")return {available:true,version:"0.2.0",current_version:"0.1.0",message:"Official feed checked"};
    return null;
  }}};
  assert.equal((await getUpdateCapability()).enabled,true);
  assert.equal((await checkSignedUpdate()).version,"0.2.0");
  await installSignedUpdate(()=>{});
  assert.deepEqual(calls.map(x=>x.command),["app_update_capability","check_app_update","install_app_update"]);
  assert.equal(Object.keys(calls[2].args).join(","),"onEvent");
  assert.ok(calls[2].args.onEvent instanceof Channel);
  delete globalThis.__TAURI__;
});
