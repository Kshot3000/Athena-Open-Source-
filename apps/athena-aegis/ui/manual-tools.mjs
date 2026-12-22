import { planAgentToolCall, runAgentTool } from "./agent-tools.mjs";

const folder=["path","Shared folder",".",1024];
const forms={
  list_folder:[folder],
  read_file:[["path","File in a shared folder","notes.txt",1024],["question","Question, for a PDF or Word file","",300]],
  search_files:[folder,["query","Search text","project",1024]],
  watch_recording:[["path","Transcript or folder",".",1024],["question","Question, or a time such as 12:40","",300]],
  write_file:[["path","New file in a writable folder","notes.txt",1024],["content","Complete text","",16384]],
  web_fetch:[["url","HTTPS address","https://",2048]],
  get_weather:[["place","US location","City, state",120],["latitude","Latitude","43.04",20],["longitude","Longitude","-87.91",20]]
};

// Only review constructs a plan. A changed field invalidates it. Confirm
// consumes it synchronously, even when the runner is still pending.
export function manualReview({invoke,permissions}){
  let pending=null;
  return {
    discard(){pending=null;},
    review(name,args){
      pending=null;
      if(!Object.hasOwn(forms,name))return {ok:false,reason:"Unknown tool."};
      if(name==="get_weather" && [args.latitude,args.longitude].some(v=>!String(v??"").trim()))
        return {ok:false,reason:"Enter both coordinates."};
      const plan=planAgentToolCall({id:"manual",name,arguments:JSON.stringify(args)},permissions());
      if(plan.ok)pending=plan;
      return plan;
    },
    async confirm(){
      const plan=pending;
      pending=null;
      if(!plan)return {ok:false,text:"Review this request first."};
      return runAgentTool(invoke,plan,true,permissions());
    }
  };
}

export function manualDialog({invoke,permissions,folders,share,available}){
  const $=id=>document.getElementById(id);
  const dlg=$("manual-dialog"), form=$("manual-fields"), output=$("manual-output");
  const review=$("manual-review"), approve=$("manual-approve"), grant=$("manual-share");
  const status=$("manual-status"), scope=$("manual-scope");
  const ticket=manualReview({invoke,permissions});
  let tool,version=0,running=false;
  function discard(){
    ticket.discard();
    approve.hidden=true;
    review.hidden=false;
    status.textContent="";
    output.textContent=""; output.hidden=true;
  }
  function access(){
    const roots=tool.scope?folders(tool.scope):[];
    grant.hidden=!tool.scope;
    grant.textContent=tool.scope==="write"?"Share a folder for writing":"Share a read-only folder";
    scope.textContent=tool.scope?(roots.length?"Shared folders · "+roots.map(f=>f.name).join(", "):"Share a folder before reviewing this request."):"";
    review.disabled=!!tool.scope&&!roots.length;
  }
  function show(text){
    output.textContent=text;
    output.hidden=false;
    output.scrollTop=0;
  }
  form.addEventListener("input",discard);
  grant.addEventListener("click",async()=>{
    if(running||!tool.scope)return;
    const id=version;
    discard();
    grant.disabled=true;
    try{await share(tool.scope);}
    catch{if(id===version)status.textContent="Could not share this folder.";}
    finally{if(id===version){grant.disabled=false;access();}}
  });
  review.addEventListener("click",()=>{
    discard();
    if(!available()){status.textContent="Wait for the current operation to finish.";return;}
    const args=Object.fromEntries([...form.querySelectorAll("[name]")].map(el=>[el.name,el.value]));
    const plan=ticket.review(tool.runner,args);
    if(!plan.ok){status.textContent=plan.reason;return;}
    status.textContent=plan.preview?.title??"Review this request";
    show(plan.preview?.body??plan.label);
    review.hidden=true;
    approve.hidden=false;
    approve.focus();
  });
  approve.addEventListener("click",async()=>{
    if(running||approve.hidden)return;
    if(!available()){discard();status.textContent="Finish the current operation first.";return;}
    running=true;
    const id=version;
    approve.hidden=true;grant.disabled=true;form.disabled=true;
    status.textContent="Running…";
    try{
      const result=await ticket.confirm();
      if(id!==version)return;
      show(result.text);
      status.textContent=result.ok?"Finished":"Unable to complete request";
    }catch{if(id===version)status.textContent="The tool could not display its result.";}
    finally{
      running=false;
      if(id===version){form.disabled=false;grant.disabled=false;review.hidden=false;}
    }
  });
  $("manual-close").addEventListener("click",()=>dlg.close());
  dlg.addEventListener("close",()=>{
    version++;discard();form.replaceChildren();scope.textContent="";
  });
  return (choice,prefill="")=>{
    if(running)return false;
    version++;
    tool=choice;
    $("manual-title").textContent=tool.name;
    form.disabled=grant.disabled=false;
    discard();access();form.replaceChildren();
    for(const [key,label,hint,limit] of forms[tool.runner]){
      const row=document.createElement("label");
      row.textContent=label;
      const field=document.createElement(key==="content"?"textarea":"input");
      field.name=key;field.maxLength=limit;field.placeholder=hint;
      if(hint===".")field.value=".";
      if(key==="url")field.inputMode="url";
      if(key==="url"||key==="place"||key==="path"&&prefill)field.value=prefill;
      field.autocomplete="off";field.spellcheck=false;
      row.append(field);form.append(row);
    }
    dlg.showModal();return true;
  };
}
