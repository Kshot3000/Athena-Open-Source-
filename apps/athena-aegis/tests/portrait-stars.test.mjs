import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import { setupPortrait } from "../ui/universe.mjs";

class Element extends EventTarget {
  children=[];
  attributes=new Map();
  dataset={};
  style={setProperty(){}};
  setAttribute(key,value){this.attributes.set(key,value);}
  getAttribute(key){return this.attributes.get(key);}
  append(...nodes){this.children.push(...nodes);}
  click(){this.dispatchEvent(new Event("click"));}
}
test("home is close-only with six labeled shortcuts, even with legacy view preferences",t=>{
  const hero=new Element(),rail=new Map(),clicks=[];
  const html=readFileSync(new URL("../ui/index.html",import.meta.url),"utf8");
  assert.doesNotMatch(html,/universe-home|universe-toggle|universe-enter|portrait-frame/);
  for(const [key,value] of Object.entries({
    localStorage:{getItem:key=>key.includes("figure")?"full":"false"},
    document:{getElementById:id=>rail.get(id),createElement:()=>new Element()}
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key];});
  }
  let started=0;
  setupPortrait(hero,()=>started++);
  assert.equal(started,1);
  assert.equal(hero.dataset.visual,"portrait");
  assert.equal(hero.dataset.framing,"close");
  const stars=hero.children[0];
  assert.equal(stars.hidden,false);
  const ids=["nav-tools","find-conversations","nav-files","nav-photos","nav-memory","nav-skills"];
  for(const id of ids){
    assert.ok(html.includes('id="'+id+'"'));
    const target=new Element();
    target.addEventListener("click",()=>clicks.push(id));
    rail.set(id,target);
  }
  const buttons=stars.children.filter(el=>el.type==="button");
  assert.deepEqual(buttons.map(el=>el.children[1].textContent),["Tools","Sessions","Files","Photos","Memory","Skills"]);
  buttons.forEach(b=>b.click());
  assert.deepEqual(clicks,ids);
  rail.get("nav-files").disabled=true;
  buttons[2].click();
  assert.match(stars.children.at(-1).textContent,/busy/);
  assert.deepEqual(clicks,ids);
});
