import test from "node:test";
import assert from "node:assert/strict";
import { CONVERSATION_STORAGE_KEY as key, KEEP_KEY, STORE_LIMITS, decodeConversations,
  loadConversations, saveConversations, savedHistoryBlocker, setKeepConversations } from "../ui/conversation-store.mjs";

function fixture() {
  const data = new Map([[KEEP_KEY,"on"]]);
  return {getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k)};
}
const reply = {role:"assistant", ts:new Date(0), content:"Reminder saved", source:"reminder"};
const chat = {id:"one", messages:[reply]};

test("oversized first conversation cannot erase the last successful snapshot",()=>{
  const disk = fixture();
  assert.equal(saveConversations([chat],disk).saved,true);
  const before = disk.getItem(key);
  const huge = {id:"two",messages:[{...reply,content:"x".repeat(STORE_LIMITS.maxBytes)}]};
  assert.equal(saveConversations([huge,chat],disk).problem,"oversized");
  assert.equal(disk.getItem(key),before);
  assert.equal(loadConversations(disk).threads[0].messages[0].source,"reminder");
});

test("a damaged message inside a readable thread reports incomplete history",()=>{
  const result = decodeConversations(JSON.stringify({v:1,threads:[{...chat,messages:[reply,null]}]}));
  assert.equal(result.problem,"partly_unreadable");
  assert.equal(result.threads[0].messages.length,1);
});

test("failed removal of history does not report storage switched off",()=>{
  const disk = fixture();
  saveConversations([chat],disk);
  const remove = disk.removeItem;
  disk.removeItem = k=>{if(k===key)throw Error("unavailable");remove(k);};
  assert.equal(setKeepConversations(false,disk),false);
  assert.equal(disk.getItem(KEEP_KEY),"on");
  assert.equal(loadConversations(disk).threads.length,1);
});

test("an unsavable chat behind a small new one still cannot erase saved history",()=>{
  const disk = fixture();
  assert.equal(saveConversations([chat],disk).saved,true);
  const before = disk.getItem(key);
  const huge = {id:"two",messages:[{...reply,content:"x".repeat(STORE_LIMITS.maxBytes)}]};
  const small = {id:"three",messages:[reply]};
  // The prefix before the huge chat fits, so a newest-only guard would
  // commit it and drop the saved chat behind the huge one.
  assert.equal(saveConversations([small,huge,chat],disk).problem,"oversized");
  assert.equal(disk.getItem(key),before);
});

test("ordinary trimming still saves when the stopped chat would fit alone",()=>{
  const disk = fixture();
  const big = id => ({id,messages:[{...reply,content:"y".repeat(STORE_LIMITS.maxBytes*.6)}]});
  const result = saveConversations([big("new"),big("old")],disk);
  assert.equal(result.saved,true);
  assert.equal(result.kept,1);
  assert.equal(result.omitted,1);
});

test("turning keep on cannot overwrite a store this session never loaded",()=>{
  const disk = fixture();
  assert.equal(savedHistoryBlocker(disk),null,"nothing on disk yet");
  saveConversations([chat],disk);
  assert.equal(savedHistoryBlocker(disk),"existing");
  disk.setItem(key,'{"v":99}');
  assert.equal(savedHistoryBlocker(disk),"unreadable");
});

test("a switch-off whose flag refuses to clear restores the snapshot",()=>{
  const disk = fixture();
  saveConversations([chat],disk);
  const before = disk.getItem(key);
  const remove = disk.removeItem;
  disk.removeItem = k=>{if(k===KEEP_KEY)throw Error("unavailable");remove(k);};
  assert.equal(setKeepConversations(false,disk),false);
  assert.equal(disk.getItem(KEEP_KEY),"on");
  assert.equal(disk.getItem(key),before);
});
