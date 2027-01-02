// APP-LOAD-FAST-1 (2026-12-10): she is usable the moment Qwen is in
// memory, and a question asked while she loads is kept, then sent.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");

test("readiness is checked often while loading and rarely when idle", () => {
  const m = app.match(/const STARTING_POLL_MS=(\d+),IDLE_POLL_MS=(\d+);/);
  assert.ok(m, "poll intervals are not named");
  assert.ok(Number(m[1]) <= 1000, `loading poll ${m[1]} ms keeps a loaded model waiting`);
  assert.ok(Number(m[2]) >= 10000, `idle poll ${m[2]} ms is wasteful`);
  assert.match(app, /state\.model\.state==="starting"\?STARTING_POLL_MS:IDLE_POLL_MS/);
  assert.doesNotMatch(app, /\?2300:12000/, "the old 2.3 s loading poll is back");
});

test("Ask stays usable while she loads, and the message waits instead of being refused", () => {
  // Ready, loading (the message queues), an edit (submitPrompt explains
  // a refusal), or a local memory/routine/reminder command, which needs no model.
  assert.match(app, /const canAsk=state\.editing\|\|state\.model\.state==="ready"\|\|modelLoading\(\)\|\|canWake\(\)\|\|\s*\(draft && \(parseRoutineCommand\(draft\)\|\|listOrMove\(draft\)\|\|parseReminderCommand\(draft,new Date\(\)\)\|\|parseMemoryCommand\(draft\)\|\|\s*\(parseTaskCommand\(draft,state\.tasks\)\?\.action\?\?"run"\)!=="run"\|\|\s*\(!state\.editing&&\(matchOwnerTool\(draft\)\|\|parseAppRequest\(draft\)\|\|parsePageRequest\(draft\)\|\|parseToldAsk\(draft,\(\)=>toldFacts\(current\(\)\)\)\|\|parseSayInRequest\(draft\)\|\|parseWordRequest\(draft\)\|\|parseTextWork\(el\.prompt\.value,textHere\(current\(\)\)\)\|\|parseQuickRequest\(draft\)\|\|helloTo\(draft,current\(\)\)\|\|parseWorldRequest\(plainView\(draft\)\)\|\|parseOddsRequest\(draft\)\|\|parseNowRequest\(plainView\(draft\)\)\)\)\)\);/);
  assert.match(app, /el\.send\.disabled=state\.busy\|\|!draft\|\|!canAsk;/);
  const send = app.slice(app.indexOf("async function sendMessage("));
  const gate = send.slice(0, send.indexOf("const t=current();if(!t)return;"));
  assert.match(gate, /if\(modelLoading\(\)&&!Object\.keys\(options\)\.length\)\{\s*state\.pendingSend=\{thread:current\(\),draft\};/,
    "a plain send while loading is not queued");
  // WAKE-SELF-1: asked while she sleeps, she wakes up for it.
  assert.match(gate, /if\(canWake\(\)&&!Object\.keys\(options\)\.length\)\{\s*state\.pendingSend=\{thread:current\(\),draft\};void startModel\(\);/, "a question does not wake her");
  assert.match(gate, /Load her brain first/, "a stopped model no longer explains itself");
  // Regenerate and edit carry options and must not be queued.
  assert.match(gate, /!Object\.keys\(options\)\.length/);
});

test("a queued message is sent once on ready and never dropped silently", () => {
  const flush = app.slice(app.indexOf("function flushPendingSend(){"), app.indexOf("async function refreshStatus("));
  assert.match(flush, /if\(!state\.pendingSend\|\|state\.busy\|\|unseen\(\)\)return;/);
  assert.match(app, /const unseen=\(\)=>document\.hidden&&!quickAsk\.waits&&!stay\.hidden;/);
  assert.match(flush, /state\.model\.state==="ready"\)\{state\.pendingSend=false;renderComposer\(\);sendComposerMessage\(\);\}/);
  assert.match(flush, /could not finish loading, so your message was not sent\. It is still here/);
  const refresh = app.slice(app.indexOf("async function refreshStatus("), app.indexOf("async function startModel("));
  assert.match(refresh, /flushPendingSend\(\);/, "status changes never deliver the queued message");
  const start = app.slice(app.indexOf("async function startModel("), app.indexOf("async function sendMessage("));
  assert.match(start, /IDLE_POLL_MS\);flushPendingSend\(\);/, "a failed start leaves the message waiting forever");
  assert.match(app, /pendingSend:false,/, "the queue flag has no initial state");
});
