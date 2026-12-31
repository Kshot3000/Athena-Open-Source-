// KITCHEN-TABLE-1: talks to a running llama-server with several versions of a request, to read the
// answers side by side. How to use it: docs/HOW_SHE_TALKS.md.
// node scripts/talk-bench.mjs server out.jsonl job.json      job: {samples, variants:{name:body}, talks:[[turn,...]]}
import {readFileSync,appendFileSync} from "node:fs";
const [server,out,file]=process.argv.slice(2),{samples=2,variants,talks}=JSON.parse(readFileSync(file,"utf8"));
const jobs=[];for(const v of Object.keys(variants))for(let s=0;s<samples;s++)talks.forEach((t,i)=>jobs.push({v,s,i,t}));
await Promise.all([1,2,3,4].map(async()=>{for(let j;(j=jobs.shift());){
  const body=structuredClone(variants[j.v]);const base=body.messages.slice(0,-1),hist=[];
  for(const said of j.t){
    // A turn may be {user} or {user, assistant}: then her answer is given, not asked.
    const turn=said.user??said;hist.push({role:"user",content:turn});
    if(said.assistant){hist.push({role:"assistant",content:said.assistant});continue;}
    let line;try{
      const r=await fetch(server+"/v1/chat/completions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...body,stream:false,messages:[...base,...hist]})});
      const d=await r.json(),m=d.choices[0].message,c=m.tool_calls?.[0]?.function;
      line={v:j.v,s:j.s,i:j.i,turn,text:m.content,call:c&&c.name+" "+c.arguments,think:m.reasoning_content||"",tok:d.usage.completion_tokens,ms:Math.round(d.timings?.predicted_ms+d.timings?.prompt_ms),fin:d.choices[0].finish_reason};
      hist.push({role:"assistant",content:m.content||"(looked it up)"});
    }catch(e){line={v:j.v,s:j.s,i:j.i,turn,err:String(e)};hist.push({role:"assistant",content:"Sorry."});}
    appendFileSync(out,JSON.stringify(line)+"\n");}
}}));
