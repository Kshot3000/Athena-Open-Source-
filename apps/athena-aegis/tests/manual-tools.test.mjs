import test from "node:test";
import assert from "node:assert/strict";
import { manualReview } from "../ui/manual-tools.mjs";
import { photoAccess,palette } from "../ui/photo-view.mjs";

test("each native action needs one current review, never a shell or a second click",async()=>{
  const calls=[];
  const tool=manualReview({invoke:async(cmd,args)=>{calls.push(cmd);return {text:"example"};},permissions:()=>({})});
  const samples=[
    ["list_folder",{path:"."},"tool_list_folder"],
    ["read_file",{path:"notes.md"},"tool_read_file"],
    ["search_files",{path:".",query:"budget"},"tool_search_files"],
    ["watch_recording",{path:"calls"},"tool_read_recording"],
    ["write_file",{path:"report.txt",content:"Full write text"},"tool_file_write"],
    ["web_fetch",{url:"https://example.org/"},"tool_web_fetch"],
    ["get_weather",{place:"Chicago",latitude:"41.8",longitude:"-87.6"},"tool_get_weather"]
  ];
  for(const [name,args,command] of samples){
    const before=calls.length;
    const plan=tool.review(name,args);
    assert.ok(plan.ok,plan.reason);
    assert.equal(calls.length,before);
    const first=tool.confirm();
    assert.equal((await tool.confirm()).ok,false);
    const result=await first;
    assert.ok(result.ok,result.text);
    assert.equal(calls.length,before+1);
    assert.equal(calls.at(-1),command);
  }
  assert.equal(tool.review("shell",{}).ok,false);
});
test("cancel, changed permissions, invalid fields and sensitive paths refuse execution",async()=>{
  let flags={},count=0;
  const tool=manualReview({invoke:()=>{count++;},permissions:()=>flags});
  assert.equal(tool.review("read_file",{path:".env"}).ok,false);
  assert.equal(tool.review("web_fetch",{url:"http://example.org/"}).ok,false);
  const req={url:"https://example.org/"};
  tool.review("web_fetch",req);tool.discard();
  assert.equal((await tool.confirm()).ok,false);
  tool.review("web_fetch",req);flags={"web-fetch":"deny"};
  assert.equal((await tool.confirm()).ok,false);
  assert.equal(count,0);
});
test("photo preview checks file policy before decoding and omits transparent colors",()=>{
  const image={type:"image/png",size:524288,name:"image.png"};
  assert.equal(photoAccess(image,{"file-read":"ask"}),"ask");
  assert.throws(()=>photoAccess(image,{"file-read":"deny"}));
  assert.throws(()=>photoAccess({...image,name:".env"},{}));
  assert.throws(()=>photoAccess({...image,type:"image/svg+xml"},{}));
  assert.throws(()=>photoAccess({...image,size:20*1024*1024},{}));
  assert.deepEqual(palette([255,0,0,255,0,0,255,0,255,0,0,255]),["#FF0000"]);
});
