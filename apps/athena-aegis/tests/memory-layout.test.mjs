import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const css=readFileSync(new URL("../ui/app.css",import.meta.url),"utf8");
const html=readFileSync(new URL("../ui/index.html",import.meta.url),"utf8");
function rule(selector){
  const start=css.indexOf(selector+"{",css.indexOf("/* Memory and reminders:"));
  assert.ok(start>=0,selector);
  return css.slice(start+selector.length+1,css.indexOf("}",start));
}
test("memory dialog controls remain present and target-sized",()=>{
  for(const id of ["memory-close","memory-list","reminder-list","memory-forget-all","keep-conversations"])
    assert.ok(html.includes('id="'+id+'"'),id);
  for(const selector of [".memory-dialog .dialog-head #memory-close",".memory-dialog #memory-forget-all",".memory-dialog .memory-keep"])
    assert.match(rule(selector),/min-height:44px/);
  assert.match(css,/\.memory-dialog \.memory-list button\{min-height:44px/);
});
test("long memory notes can wrap and the dialog is height bounded",()=>{
  assert.match(rule(".memory-dialog .memory-list li>span"),/overflow-wrap:anywhere/);
  assert.match(rule(".memory-dialog .memory-list li>span"),/min-width:0/);
  assert.match(css,/\.memory-dialog\{max-height:calc\(100vh - 24px\);max-height:calc\(100dvh - 24px\);overflow:auto/);
  assert.match(rule(".memory-dialog :is(button,input):focus-visible"),/outline:2px solid/);
});

test("narrow and short views avoid cramped notes and nested scroll surfaces",()=>{
  assert.match(css,/\.memory-dialog \.memory-list li\{gap:8px;padding:8px;flex-direction:column;align-items:stretch\}/);
  assert.match(css,/\.memory-dialog \.memory-list button\{padding-inline:8px;align-self:flex-end;max-width:100%\}/);
  assert.match(css,/@media\(max-height:540px\)\{\s*\.memory-dialog \.memory-list\{max-height:none;overflow:visible\}/);
});

test("memory note typography and forced-color focus remain readable",()=>{
  assert.match(css,/\.memory-dialog \.memory-list li\{font-size:14px\}/);
  assert.match(css,/\.memory-dialog>p,\.memory-dialog \.memory-keep\{font-size:14px;line-height:1\.55\}/);
  assert.match(css,/@media\(forced-colors:active\)\{\s*\.memory-dialog :is\(button,input\):focus-visible\{outline:2px solid Highlight/);
});
