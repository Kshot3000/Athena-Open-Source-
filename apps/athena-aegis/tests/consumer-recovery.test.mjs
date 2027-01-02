import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// app.js is CRLF on Windows checkouts; normalize so the LF-only slice
// markers below (e.g. the visibilitychange handler) match on every platform.
const src=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8').replace(/\r\n/g, '\n');
function harness(){
  const thread={}, state={pendingSend:{thread,draft:'hello'},model:{state:'starting'},lastStatusAt:Date.now()};
  let resume, sent=0, timer;
  const document={hidden:true,addEventListener:(_,fn)=>resume=fn};
  const noop=()=>{};
  const env={state,document,quickAsk:{waits:false,sync:noop},stay:{hidden:false},el:{prompt:{value:'hello'}},current:()=>thread,
    syncMotion:noop,prepareModel:noop,nativeAvailable:()=>true,createSelfWake:()=>({may:()=>false}),renderStatus:noop,renderModels:noop,renderComposer:noop,info:noop,
    sendComposerMessage:()=>sent++,getQwenStatus:async()=>({state:'ready'}),
    clearTimeout:noop,setTimeout:fn=>timer=fn,STARTING_POLL_MS:750,IDLE_POLL_MS:12000};
  const start=src.indexOf('document.addEventListener("visibilitychange",()=>{\n  syncMotion();');
  const unseen=src.indexOf('const unseen=');
  runInNewContext(src.slice(unseen,src.indexOf('\n',unseen)+1)+src.slice(src.indexOf('function queuedDraftMatches'),src.indexOf('function renderComposer'))+
    src.slice(src.indexOf('function flushPendingSend'),src.indexOf('async function startModel'))+
    src.slice(start,src.indexOf('\n});',start)+4),env);
  return {env,sent:()=>sent,show:async()=>{document.hidden=false;resume();await new Promise(setImmediate);assert.equal(typeof timer,'function');}};
}
for(const action of ['send','edit','cancel','switch']){
  test('quick app resume with queued request: '+action,async()=>{
    const h=harness();
    await h.env.refreshStatus(true);
    assert.equal(h.sent(),0);
    if(action==='edit')h.env.el.prompt.value='changed';
    if(action==='cancel')h.env.cancelQueuedAsk();
    if(action==='switch')h.env.current=()=>({});
    await h.show();await h.show();
    assert.equal(h.sent(),action==='send'?1:0);
    assert.equal(h.env.state.pendingSend,false);
  });
}
function shortcut(content,available=true){
  const calls=[];
  const env={URL,el:{prompt:{value:content}},renderComposer:()=>{},scheduleDraftSave:()=>{},READY_TOOLS:available?[{runner:'web_fetch'},{runner:'get_weather'},
    ...['nav-files','nav-photos','find-conversations'].map(target=>({target}))]:[],
    info:()=>calls.push('notice'),showManual:(tool,value)=>calls.push([tool.runner,value]),
    $:id=>({click:()=>calls.push(id)})};
  runInNewContext(src.slice(src.indexOf('function openOwnerTool'),src.indexOf('async function sendMessage')),env);
  return [env.openOwnerTool(content),calls];
}
test('web and weather shortcuts only open a review form',()=>{
  assert.deepEqual(shortcut('/web https://example.org'),[true,[['web_fetch','https://example.org']]]);
  assert.deepEqual(shortcut('/weather Chicago, IL'),[true,[['get_weather','Chicago, IL']]]);
  assert.deepEqual(shortcut('explain /web'),[false,[]]);
  for(const v of ['file:///tmp','https://user:password@example.org','http://example.org','https://example.org and more',
    'https://example.org\\@evil.example','https://example.org/\tevil','https://example.org@evil.example',
    'https://example.org/'+'a'.repeat(2048)])
    assert.deepEqual(shortcut('/web '+v),[true,['notice']],v);
  assert.deepEqual(shortcut('/web HTTPS://EXAMPLE.ORG'),[true,[['web_fetch','HTTPS://EXAMPLE.ORG']]]);
  assert.deepEqual(shortcut('/weather '+'a'.repeat(121)),[true,['notice']]);
});
test('shortcuts honor device availability',()=>{
  for(const [cmd,id] of [['/files','nav-files'],['/photos','nav-photos'],['/sessions','find-conversations']]){
    assert.deepEqual(shortcut(cmd),[true,[id]]);
    assert.deepEqual(shortcut(cmd,false),[true,['notice']]);
  }
  assert.deepEqual(shortcut('/web',false),[true,['notice']]);
});

test('Ask opens tool shortcuts offline while preserving chat and busy guards',()=>{
  const state={model:{state:'offline'}};
  const el={send:{},cancel:{},prompt:{},clear:{},find:{}};
  const env={state,el,modelLoading:()=>false,canWake:()=>false,$:()=>({}),
    inEnglish:()=>"",helloTo:()=>null,parseRoutineCommand:()=>null,listOrMove:()=>null,parseReminderCommand:()=>null,parseMemoryCommand:()=>null,parseTaskCommand:()=>null,parseWorldRequest:()=>null,parseNowRequest:()=>null,parseOddsRequest:()=>null,parseSayInRequest:()=>null,parseWordRequest:()=>null,parseTextWork:()=>null,textHere:()=>({}),parseQuickRequest:()=>null,parseToldAsk:()=>null,toldFacts:()=>[],plainView:text=>text,asTyped:text=>text,parseAppRequest:()=>null,parsePageRequest:()=>null,info:()=>{},syncOlympus:()=>{},current:()=>null};
  runInNewContext(src.slice(src.indexOf('function queuedDraftMatches'),src.indexOf('function renderComposer'))+
    src.slice(src.indexOf('function renderComposer'),src.indexOf('function renderPersona'))+
    src.slice(src.indexOf('function matchOwnerTool'),src.indexOf('async function sendMessage')),env);
  function disabled(value){
    el.prompt.value=value;
    env.renderComposer();
    return el.send.disabled;
  }
  for(const cmd of [' /FILES ', '/photos','/sessions','/web https://example.org','/weather Chicago, IL'])
    assert.equal(disabled(cmd),false,cmd);
  for(const draft of ['  ','hello','/fileshare','explain /web'])assert.equal(disabled(draft),true);
  state.busy=true;
  assert.equal(disabled('/files'),true);
  state.busy=false;
  env.modelLoading=()=>true;
  assert.equal(disabled('hello'),false);
  env.modelLoading=()=>false;
  state.model.state='ready';
  assert.equal(disabled('hello'),false);
});
