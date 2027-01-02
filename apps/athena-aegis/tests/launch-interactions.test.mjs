import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planRemember, loadMemory, saveMemory, parseMemoryCommand } from "../ui/athena-memory.mjs";
import { parseTaskCommand } from "../ui/taught-tasks.mjs";
import { parseRoutineCommand } from "../ui/routines.mjs";
import { planReminder, loadReminders, saveReminders, parseReminderCommand } from "../ui/athena-reminders.mjs";
import { createLists, parseListRequest } from "../ui/lists.mjs";
import { parseMoveRequest } from "../ui/reminder-moves.mjs";
import { loadConversations, setKeepConversations } from "../ui/conversation-store.mjs";
import { loadLastSeen } from "../ui/athena-greeting.mjs";
import { loadBriefDay, loadDismissed } from "../ui/athena-brief.mjs";
import { loadNoticeSetting } from "../ui/reminder-notices.mjs";
import { playClip, stopClip, observeAthenaClip } from "../ui/voice.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";
import { parseWorldRequest } from "../ui/world-brief.mjs";
import { parseNowRequest } from "../ui/now-ask.mjs";
import { parseOddsRequest } from "../ui/odds-ask.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { parseSayInRequest } from "../ui/say-in.mjs";
import { parseWordRequest } from "../ui/words-ask.mjs";
import { parseTextWork } from "../ui/text-work.mjs";
import { parseToldAsk, planTold } from "../ui/told.mjs";
import { namedNote, outdatedNote } from "../ui/note-truth.mjs";
import { plainView } from "../ui/everyday-asks.mjs";
import { asTyped } from "../ui/typing.mjs";
import { parseAppRequest, parsePageRequest } from "../ui/app-asks.mjs";

// Exercise the actual event handlers with a small set of UI and native
// dependencies. No installed model, audio device or stored chat is used.
const app=readFileSync(new URL("../ui/app.js",import.meta.url),"utf8");
function section(from,to) {
  const start=app.indexOf(from), end=app.indexOf(to,start+1);
  assert.ok(start>=0 && end>start,from);
  return app.slice(start,end);
}
function bind(scope,source) {
  return new Function(...Object.keys(scope),source)(...Object.values(scope));
}

test("storage denied at the property getter still permits an ephemeral session",t=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw Error("unavailable");}});
  t.after(()=>{
    if(before)Object.defineProperty(globalThis,"localStorage",before);
    else delete globalThis.localStorage;
  });
  assert.deepEqual(loadMemory().notes,[]);
  assert.deepEqual(loadReminders().reminders,[]);
  assert.deepEqual(loadConversations().threads,[]);
  assert.equal(loadBriefDay(),null);
  assert.equal(loadLastSeen(),null);
  assert.equal(loadDismissed().size,0);
  assert.equal(loadNoticeSetting(),false);
  assert.equal(saveMemory([]),false);
  assert.equal(saveReminders([]),false);
  assert.equal(setKeepConversations(true),false);
});

const listOrMove=text=>parseListRequest(text,createLists(),null)||parseMoveRequest(text,new Date(),null,[]);

test("loading queue sends once and never sends a different draft or session",()=>{
  for(const change of ["none","input","clear","switch","failure","cancel","programmatic"]){
    const thread={}, sent=[];
    let active=thread;
    const state={busy:false,model:{state:"starting"},pendingSend:{thread,draft:"first"},tasks:[]};
    const el={send:{},cancel:{},prompt:{value:"first"},clear:{},find:{}};
    const api=bind({el,state,current:()=>active,$:()=>({}),info:()=>{},syncOlympus:()=>{},nativeAvailable:()=>true,document:{hidden:false},unseen:()=>false,inEnglish:()=>"",helloTo:()=>null,parseRoutineCommand,listOrMove,parseReminderCommand,parseMemoryCommand,parseTaskCommand,parseWorldRequest,parseNowRequest, parseOddsRequest,parseSayInRequest,parseWordRequest,parseTextWork,textHere:()=>({}),parseQuickRequest,parseToldAsk,toldFacts:()=>[],plainView,asTyped,parseAppRequest,parsePageRequest,sendComposerMessage:()=>sent.push(el.prompt.value)},
      section("const modelLoading=","function renderPersona(")+
      section("function flushPendingSend(","async function refreshStatus(")+
      section("function matchOwnerTool","async function sendMessage(")+
      "return {renderComposer,flushPendingSend,cancelQueuedAsk}");
    api.renderComposer();
    assert.equal(el.cancel.hidden,false);
    if(change==="clear")el.prompt.value="";
    if(change==="input"||change==="programmatic")el.prompt.value="second";
    if(change==="switch")active={};
    if(change==="cancel")api.cancelQueuedAsk();
    if(change!=="programmatic")api.renderComposer();
    state.model.state=change==="failure"?"error":"ready";
    api.flushPendingSend();
    api.flushPendingSend();
    assert.deepEqual(sent,change==="none"?["first"]:[],change);
    assert.equal(el.find.disabled,false);
    assert.equal(el.cancel.hidden,true);
  }
});

test("Ask matches Enter offline: local commands and edits reach the handler, ordinary chat waits for Qwen",()=>{
  let native=false;
  const state={busy:false,model:{state:"error"},pendingSend:false,editing:null,tasks:[{name:"morning check"}]};
  const el={send:{},cancel:{},prompt:{value:""},clear:{},find:{}};
  const api=bind({el,state,current:()=>null,$:()=>({}),info:()=>{},syncOlympus:()=>{},nativeAvailable:()=>native,inEnglish:()=>"",helloTo:()=>null,parseRoutineCommand,listOrMove,parseReminderCommand,parseMemoryCommand,parseTaskCommand,parseWorldRequest,parseNowRequest, parseOddsRequest,parseSayInRequest,parseWordRequest,parseTextWork,textHere:()=>({}),parseQuickRequest,parseToldAsk,toldFacts:()=>[],plainView,asTyped,parseAppRequest,parsePageRequest},
    section("const modelLoading=","function renderPersona(")+
    section("function matchOwnerTool","async function sendMessage(")+"return {renderComposer}");
  const ask=(model,draft,editing=null,busy=false)=>{
    state.model.state=model;state.editing=editing;state.busy=busy;el.prompt.value=draft;
    api.renderComposer();return !el.send.disabled;
  };
  assert.equal(ask("error","Ordinary chat"),false);
  assert.equal(ask("error","Remember that I prefer short updates."),true);
  assert.equal(ask("error","Remind me in 20 minutes to review the checklist."),true);
  assert.equal(ask("error","What have I taught you?"),true);
  assert.equal(ask("error","Add milk to my shopping list"),true,"a list needs no model");
  assert.equal(ask("error","Move my dentist reminder to 5"),true,"nor does another time for a reminder");
  assert.equal(ask("error","run morning check"),false,"a run needs her model to answer");
  assert.equal(ask("error","What's going on in the world?"),true,"the globe needs no model");
  assert.equal(ask("starting","Ordinary chat"),true,"a loading model queues a plain send");
  assert.equal(ask("ready","Ordinary chat"),true);
  // An edit cannot queue, but the button must reach submitPrompt so the
  // refusal is explained, exactly as Enter explains it.
  assert.equal(ask("starting","Ordinary chat",{}),true);
  assert.equal(ask("error","Ordinary chat",{}),true);
  assert.equal(ask("ready","   "),false);
  // WAKE-SELF-1: in the app a question wakes her, unless the model runs in a server of the owner's.
  native=true;assert.equal(ask("error","Ordinary chat"),true);
  state.model.runtime_source="local_server";assert.equal(ask("error","Ordinary chat"),false);
  assert.equal(ask("ready","Ordinary chat",null,true),false);
});

test("a refused note or reminder never reaches chat history, titles or speech",()=>{
  const state={memory:[],reminders:[],voice:{autoSpeak:false}};
  const el={prompt:{value:"my pin is 4821"}};
  const thread={messages:[],title:"New conversation"};
  const api=bind({state,el,planTold,namedNote,outdatedNote,planReminder,screenInput,reminderReach:()=>"",stopSpeech(){},renderAll(){},info(){}},
    section("function rejectLocalCommand(","function deliverDueReminders(")+
    "return {handleMemoryCommand,handleReminderCommand}");
  const text=el.prompt.value;
  api.handleMemoryCommand({action:"remember",note:text},text,thread);
  assert.equal(thread.messages.length,0);
  assert.ok(state.aegisBlock);
  const saved=[{role:"user",content:"earlier"},{role:"assistant",content:"answer"}];
  api.handleReminderCommand({action:"set",text},text,thread,{restoreOnFailure:saved,failureDraft:text});
  assert.deepEqual(thread.messages,saved);
  assert.equal(thread.title,"New conversation");
  assert.equal(el.prompt.value,text);
  assert.deepEqual(state.memory,[]);
  assert.deepEqual(state.reminders,[]);
});

test("a background save during a pending request preserves the last completed turn",()=>{
  let writes=0;
  const state={busy:true,keepConversations:true};
  const persist=bind({state,saveConversations(){writes++;return {saved:true};}},
    section("function persistConversations(","function rejectLocalCommand(")+"return persistConversations");
  persist();
  assert.equal(writes,0);
  persist(true);
  assert.equal(writes,1);
  state.busy=false;
  state.keepConversations=false;
  persist(true);
  assert.equal(writes,1);
});

test("a stale synthesis result cannot fail or advance a replay of the same answer",async()=>{
  for(const result of [true,false,Error("stopped")]){
    const state={speechPlan:{chunks:[]},speechMessage:{},speechStream:"speaking",speechIndex:0};
    let finish,failures=0,starts=0;
    const speak=bind({state,trackVoiceLevel(){},access:{caption(){}},nextSpeechChunk:()=>({index:0}),voiceEngineFor:()=>"neural",
      player:()=>({speakChunk(){starts++;return new Promise((resolve,reject)=>{finish=()=>result instanceof Error?reject(result):resolve(result);});}}),
      failSpeechStream(){failures++;},voiceSilenceReason:()=>"silent"},
      section("function speakNextChunk(","function startSpeechStream(")+"return speakNextChunk");
    speak();
    state.speechPlan={chunks:[]};
    finish();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(failures,0);
    assert.equal(starts,1);
    assert.equal(state.speechIndex,0);
  }
});

test("stopping a pending cast clip releases its meter and ignores the late abort",async t=>{
  let reject,errors=0,released=0;
  observeAthenaClip(()=>()=>released++);
  t.after(()=>{stopClip();observeAthenaClip(null);});
  playClip("athenaReady",{makeAudio:()=>({play:()=>new Promise((_,r)=>{reject=r;})}),onError:()=>errors++});
  stopClip();
  assert.equal(released,1);
  reject(Error("aborted"));
  await Promise.resolve();
  assert.equal(errors,0);
  assert.equal(released,1);
});

test("invalid, edited, closed or removed license attempts cannot overwrite a saved token",async()=>{
  const source=readFileSync(new URL("../ui/license-dialog.js",import.meta.url),"utf8");
  const nodes=new Map();
  const byId=id=>{
    if(!nodes.has(id))nodes.set(id,{
      listeners:{},addEventListener(k,f){this.listeners[k]=f;},
      showModal(){this.open=true;},close(){this.open=false;this.listeners.close();}
    });
    return nodes.get(id);
  };
  let stored="existing",finish;
  const valid={ok:true,payload:{exp:2000000000,plan:"monthly"}};
  const storage={getItem:()=>stored,setItem:(_,v)=>{stored=v;},removeItem:()=>{stored=null;}};
  const verifyLicense=token=>token==="existing"?valid:new Promise(r=>{finish=r;});
  bind({document:{getElementById:byId},localStorage:storage,readStoredToken:t=>t||"",verifyLicense},
    source.slice(source.indexOf("const byId")));
  const field=byId("license-token");
  for(const action of ["invalid","edited","closed","accepted","removed"]){
    byId("nav-license").listeners.click();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(field.value,"");
    assert.doesNotMatch(byId("license-row").textContent,/monthly/);
    field.value="replacement";
    const pending=byId("license-activate").listeners.click();
    if(action==="edited"){field.value="changed";field.listeners.input();}
    if(action==="closed")byId("license-close").listeners.click();
    if(action==="removed")byId("license-remove").listeners.click();
    finish(action==="invalid"?{ok:false,reason:"bad_signature"}:valid);
    await pending;
    assert.equal(stored,action==="accepted"?"replacement":action==="removed"?null:"existing",action);
  }
});

test("the composer offers real playback and photo review while native inputs are absent",()=>{
  const nodes=new Map();
  const $=id=>{
    if(!nodes.has(id))nodes.set(id,{dataset:{},setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];}});
    return nodes.get(id);
  };
  const state={voice:{autoSpeak:false},voiceIn:"off",visionLook:"off",speechStream:"idle"};
  let supported=false;
  const cancel={hidden:true};
  const controls=bind({$,state,el:{form:{dataset:{}},cancel},talking:()=>state.voiceIn!=="off",voiceAvailable:()=>supported,
    voiceInEngineChoice:()=>({engine:null}),voiceInPresenceActivity:()=>"idle",visionLookPresenceActivity:()=>"idle",
    syncPresence(){},kitchen:null},section("function renderPlaybackControl(","function toggleVoiceIn(")+
    section("const VISION_LOOK_LABELS","function invokeVisionLook(")+
    "return {renderVoiceIn,renderVisionLook,renderPlaybackControl}");
  controls.renderVoiceIn();controls.renderVisionLook();
  assert.equal($("voice-in").hidden,true);
  assert.equal($("vision-look").hidden,true);
  assert.equal($("open-photos").hidden,false);
  assert.equal($("read-aloud").hidden,true);
  supported=true;
  controls.renderPlaybackControl();
  assert.equal($("read-aloud").hidden,true,"nothing is playing, so there is nothing to stop");
  state.speechStream="speaking";
  controls.renderPlaybackControl();
  assert.equal($("read-aloud").hidden,false);
  cancel.hidden=false;
  controls.renderPlaybackControl();
  assert.equal($("read-aloud").hidden,true,"one Stop button at a time");
});
