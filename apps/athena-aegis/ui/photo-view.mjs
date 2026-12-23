import { pickedFilePath } from "./obelisk-scope.mjs";
import { gateToolCall } from "./tool-layer.mjs";
import { addToDraft } from "./document-source.mjs";
import { PHOTO_OFF } from "./photo-ask.mjs";

export function photoAccess(file,permissions){
  const path=file && pickedFilePath(file);
  if(!path || !/^image\/(jpeg|png|webp)$/.test(file.type) || !file.size || file.size>16*1024*1024)
    throw Error("Choose a JPEG, PNG or WebP photo up to 16 MB.");
  const {decision}=gateToolCall("file-read",{path},permissions);
  if(decision==="deny")throw Error("Aegis blocked access to this file. Check file permissions.");
  return decision;
}

// Reduce a small canvas sample to the most frequent colour groups.
export function palette(data){
  const buckets=new Map();
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<160)continue;
    const key=(data[i]>>5)*64+(data[i+1]>>5)*8+(data[i+2]>>5);
    const group=buckets.get(key)??[0,0,0,0];
    for(let j=0;j<3;j++)group[j]+=data[i+j];
    group[3]++;
    buckets.set(key,group);
  }
  return [...buckets.values()].sort((a,b)=>b[3]-a[3]).slice(0,5).map(group=>
    "#"+group.slice(0,3).map(v=>Math.round(v/group[3]).toString(16).padStart(2,"0")).join("").toUpperCase());
}

export function mountPhotos({permissions,prompt,canEdit,closeMenu,canAsk=()=>false,off=()=>false,ask}){
  const $=id=>document.getElementById(id);
  const dialog=$("photo-dialog"), picker=$("photo-files"), canvas=$("photo-preview");
  const status=$("photo-status"), actions=$("photo-actions"), approve=$("photo-approve");
  let files=[], index=0, epoch=0, bitmap=null, rotation=0, summary="";
  function clear(){
    epoch++;
    bitmap?.close();bitmap=null;rotation=0;summary="";
    canvas.width=canvas.height=1;canvas.hidden=actions.hidden=approve.hidden=true;
    $("photo-palette").replaceChildren();
  }
  function draw(){
    const {width:w,height:h}=bitmap;
    const scale=Math.min(1,1400/Math.max(w,h));
    canvas.width=Math.max(1,Math.round((rotation%2?h:w)*scale));
    canvas.height=Math.max(1,Math.round((rotation%2?w:h)*scale));
    const ctx=canvas.getContext("2d");
    ctx.translate(canvas.width/2,canvas.height/2);
    ctx.rotate(rotation*Math.PI/2);
    ctx.drawImage(bitmap,-w*scale/2,-h*scale/2,w*scale,h*scale);
  }
  async function show(approved=false){
    clear();
    const file=files[index], ticket=epoch;
    $("photo-prev").disabled=index===0;
    $("photo-next").disabled=index>=files.length-1;
    $("photo-position").textContent=(index+1)+" / "+files.length;
    try {
      const decision=photoAccess(file,permissions());
      if(decision==="ask"&&!approved){
        status.textContent="Allow one local preview of "+file.name+"?";
        approve.hidden=false;
        return;
      }
      status.textContent="Opening photo…";
      const image=await createImageBitmap(file,{resizeQuality:"high",imageOrientation:"from-image"});
      if(ticket!==epoch||!dialog.open){image.close();return;}
      bitmap=image;
      if(photoAccess(file,permissions())==="ask"&&!approved)throw Error("Permission changed. Choose this photo again.");
      draw();
      const thumb=document.createElement("canvas");
      thumb.width=thumb.height=48;
      const ctx=thumb.getContext("2d");
      ctx.drawImage(canvas,0,0,48,48);
      const colors=palette(ctx.getImageData(0,0,48,48).data);
      for(const color of colors){
        const chip=document.createElement("span");
        chip.style.setProperty("--swatch",color);
        chip.textContent=color;
        $("photo-palette").append(chip);
      }
      const size=image.width+" × "+image.height;
      status.textContent=file.name+" · "+size+" px";
      summary="Photo dimensions "+size+" px"+(colors.length?"\nDominant colors "+colors.join(", "):"");
      $("photo-ask").hidden=!canAsk();
      actions.hidden=canvas.hidden=false;
    } catch(error) {
      if(ticket!==epoch)return;
      clear();
      status.textContent=error.constructor===Error?error.message:"Cannot open this photo. Try a smaller JPEG or PNG.";
    }
  }
  $("nav-photos").addEventListener("click",()=>{
    $("photo-note").textContent=canAsk()?"Your photos stay on this device. Choose one and ask her about it."
      :off()?PHOTO_OFF:"Your photos stay on this device. The brain she uses now cannot see them yet, but she can use their size and colors. Seeing photos is in Settings, under Models.";
    closeMenu();dialog.showModal();
  });
  $("photo-close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{
    clear();files=[];picker.value="";status.textContent="";
    $("photo-pages").hidden=true;
  });
  picker.addEventListener("change",()=>{
    if(!picker.files.length)return;
    files=Array.from(picker.files);index=0;
    $("photo-pages").hidden=files.length<2;
    void show();
  });
  $("photo-prev").addEventListener("click",()=>{if(index>0){index--;void show();}});
  $("photo-next").addEventListener("click",()=>{if(index<files.length-1){index++;void show();}});
  approve.addEventListener("click",()=>{if(!approve.hidden)void show(true);});
  $("photo-rotate").addEventListener("click",()=>{if(bitmap){rotation=(rotation+1)%4;draw();}});
  // PHOTO-SEE-1: what is on screen, turned the way the owner turned it.
  $("photo-ask").addEventListener("click",()=>{
    if(!bitmap||!canAsk())return;
    const refusal=ask(canvas,files[index].name);
    if(refusal)status.textContent=refusal;else dialog.close();
  });
  $("photo-add").addEventListener("click",()=>{
    if(!summary||!canEdit()){status.textContent="Wait for the pending message first.";return;}
    try {
      prompt.value=addToDraft(prompt.value,summary);
      prompt.dispatchEvent(new Event("input",{bubbles:true}));
      dialog.close();prompt.focus();
    } catch(error){ status.textContent=error.message; }
  });
  // The constellation opens a photo the owner already chose. `approved` is
  // the owner's "Allow once" for this same photo, given a moment earlier.
  return {open(file,approved=false){
    if(dialog.open)return;
    files=[file];index=0;
    $("photo-pages").hidden=true;
    dialog.showModal();
    void show(approved);
  }};
}
