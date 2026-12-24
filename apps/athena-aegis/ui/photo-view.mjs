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

/** The longest side a photo is drawn at: enough for a large screen, without holding all of a big photo twice. */
export const DRAWN = 2560;
const THUMB = 160;

/**
 * PHOTO-VIEW-1: Photos is a page like the other tools. A first page says what
 * it is for; then one photo has the page, and the others wait in a strip.
 * @param canDrop whether files can be dropped on the window for this person
 * @param phone there is no photo file for a phone's brain, so Settings has nothing to get
 */
export function mountPhotos({permissions,prompt,canEdit,closeMenu,canAsk=()=>false,off=()=>false,canDrop=()=>true,phone=false,ask}){
  const $=id=>document.getElementById(id);
  const dialog=$("photo-dialog"), picker=$("photo-files"), canvas=$("photo-preview"), stage=$("photo-stage"), strip=$("photo-strip");
  const status=$("photo-status"), actions=$("photo-actions"), approve=$("photo-approve");
  let files=[], index=0, epoch=0, bitmap=null, summary="", turns=new Map(), waiting=[], reading=false;
  const turned=()=>turns.get(files[index])??0;
  /** Nothing of the last photo can be pressed any more. `gone` also takes its picture away. */
  function clear(gone=true){
    epoch++;
    bitmap?.close();bitmap=null;summary="";
    approve.hidden=true;
    if(!gone){canvas.dataset.old="";return;}
    delete canvas.dataset.old;
    canvas.width=canvas.height=1;canvas.hidden=actions.hidden=true;
    $("photo-palette").replaceChildren();$("photo-size").textContent="";
  }
  function draw(){
    const {width:w,height:h}=bitmap, rotation=turned();
    const scale=Math.min(1,DRAWN/Math.max(w,h));
    canvas.width=Math.max(1,Math.round((rotation%2?h:w)*scale));
    canvas.height=Math.max(1,Math.round((rotation%2?w:h)*scale));
    const ctx=canvas.getContext("2d");
    ctx.imageSmoothingQuality="high";
    ctx.translate(canvas.width/2,canvas.height/2);
    ctx.rotate(rotation*Math.PI/2);
    ctx.drawImage(bitmap,-w*scale/2,-h*scale/2,w*scale,h*scale);
    thumb(strip.children[index],canvas);
  }
  /** One small picture in the strip, cut to a square. */
  function thumb(button,source){
    if(!button)return;
    const small=document.createElement("canvas"), side=Math.min(source.width,source.height);
    small.width=small.height=THUMB;
    const ctx=small.getContext("2d");ctx.imageSmoothingQuality="high";
    ctx.drawImage(source,(source.width-side)/2,(source.height-side)/2,side,side,0,0,THUMB,THUMB);
    button.replaceChildren(small);
  }
  // Only the small pictures in sight are read, one after another, and only
  // where the owner's permission needs no question.
  const seen=new IntersectionObserver(entries=>{
    for(const {isIntersecting,target} of entries)if(isIntersecting){seen.unobserve(target);waiting.push(target);}
    void readThumbs();
  },{root:strip,rootMargin:"0px 200px"});
  async function readThumbs(){
    if(reading)return;
    reading=true;
    while(waiting.length){
      const button=waiting.shift(), file=files[[...strip.children].indexOf(button)];
      if(!file||button.firstElementChild)continue;
      try {
        if(photoAccess(file,permissions())!=="allow")continue;
        const image=await createImageBitmap(file,{resizeHeight:THUMB*2,resizeQuality:"medium",imageOrientation:"from-image"});
        if(button.isConnected&&!button.firstElementChild)thumb(button,image);
        image.close();
      } catch {
        // The strip keeps its sign for a photo. Opening it says what is wrong.
      }
    }
    reading=false;
  }
  function fillStrip(){
    seen.disconnect();waiting=[];
    strip.replaceChildren(...(files.length<2?[]:files).map((file,at)=>{
      const button=document.createElement("button");
      button.type="button";button.className="photos-small";button.setAttribute("aria-label",file.name);button.title=file.name;
      button.addEventListener("click",()=>go(at));
      return button;
    }));
    strip.hidden=files.length<2;
    for(const button of strip.children)seen.observe(button);
  }
  function go(to){
    if(to===index||to<0||to>=files.length)return;
    const follow=strip.contains(document.activeElement);
    index=to;void show();
    if(follow)strip.children[index].focus({preventScroll:true});
  }
  /** New photos take the place of the ones before. */
  function begin(all,approved=false){
    files=all;index=0;turns=new Map();
    dialog.dataset.any="true";$("photo-more").hidden=false;
    clear();fillStrip();
    stage.focus({preventScroll:true});
    return show(approved);
  }
  async function show(approved=false){
    const file=files[index], many=files.length>1;
    // Until the next photo is there the last one stays, dimmed, so nothing flashes.
    clear(false);
    const ticket=epoch;
    $("photo-prev").hidden=$("photo-next").hidden=!many;
    $("photo-prev").disabled=index===0;
    $("photo-next").disabled=index>=files.length-1;
    $("photo-position").textContent=many?(index+1)+" of "+files.length:"";
    $("photo-name").textContent=file.name;
    [...strip.children].forEach((button,at)=>{if(at===index)button.setAttribute("aria-current","true");else button.removeAttribute("aria-current");});
    const here=strip.children[index];
    if(here)strip.scrollTo({left:here.offsetLeft-(strip.clientWidth-here.offsetWidth)/2});
    const blind=canAsk()?"":off()?PHOTO_OFF:phone?"On a phone she cannot see photos yet.":"The brain she uses now cannot see photos yet. Seeing photos is in Settings, under Models.";
    $("photo-why").textContent=blind;$("photo-why").hidden=!blind;
    try {
      const decision=photoAccess(file,permissions());
      if(decision==="ask"&&!approved){
        clear();
        status.textContent="Allow one local preview of "+file.name+"?";
        approve.hidden=false;
        return;
      }
      status.textContent=canvas.hidden?"Opening photo…":"";
      const image=await createImageBitmap(file,{resizeQuality:"high",imageOrientation:"from-image"});
      if(ticket!==epoch||!dialog.open){image.close();return;}
      bitmap=image;
      if(photoAccess(file,permissions())==="ask"&&!approved)throw Error("Permission changed. Choose this photo again.");
      draw();
      const sample=document.createElement("canvas");
      sample.width=sample.height=48;
      const ctx=sample.getContext("2d");
      ctx.drawImage(canvas,0,0,48,48);
      const colors=palette(ctx.getImageData(0,0,48,48).data);
      $("photo-palette").replaceChildren(...colors.map(color=>{
        const chip=document.createElement("i");
        chip.style.setProperty("--swatch",color);
        return chip;
      }));
      const size=image.width+" × "+image.height;
      $("photo-size").textContent=size+" px";
      status.textContent="";
      summary="Photo dimensions "+size+" px"+(colors.length?"\nDominant colors "+colors.join(", "):"");
      $("photo-ask").hidden=!canAsk();
      delete canvas.dataset.old;
      actions.hidden=canvas.hidden=false;
    } catch(error) {
      if(ticket!==epoch)return;
      clear();
      status.textContent=error.constructor===Error?error.message:"Cannot open this photo. Try a smaller JPEG or PNG.";
    }
  }
  $("nav-photos").addEventListener("click",()=>{
    $("photo-note").textContent=canAsk()?"Your photos stay on this device. Choose one and ask her about it."
      :off()?PHOTO_OFF:phone?"Your photos stay on this device. On a phone she cannot see them yet, but she can use their size and colors.":"Your photos stay on this device. The brain she uses now cannot see them yet, but she can use their size and colors. Seeing photos is in Settings, under Models.";
    $("photo-step-ask").hidden=!canAsk();
    closeMenu();if(!dialog.open)dialog.showModal();
    // A window that covers everything takes no drops (drop.mjs).
    $("photo-drop").hidden=!canDrop()||!("beside" in dialog.dataset);
  });
  $("photo-close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{
    // "close" arrives late: Photos may have been opened again meanwhile.
    if(dialog.open)return;
    clear();files=[];turns=new Map();fillStrip();picker.value="";status.textContent="";
    dialog.dataset.any="false";$("photo-more").hidden=true;
  });
  for(const id of ["photo-choose","photo-more"])$(id).addEventListener("click",()=>picker.click());
  picker.addEventListener("change",()=>{
    const all=Array.from(picker.files);
    // Emptied, so the same photos can be chosen once more.
    picker.value="";
    if(all.length)void begin(all);
  });
  $("photo-prev").addEventListener("click",()=>go(index-1));
  $("photo-next").addEventListener("click",()=>go(index+1));
  dialog.addEventListener("keydown",event=>{
    const step={ArrowLeft:-1,ArrowRight:1}[event.key];
    if(!step||files.length<2||event.altKey||event.ctrlKey||event.metaKey)return;
    event.preventDefault();event.stopPropagation();go(index+step);
  });
  // A finger drawn sideways over the photo turns to the next one.
  let from=null;
  stage.addEventListener("touchstart",event=>{from=event.touches.length===1?event.touches[0]:null;},{passive:true});
  stage.addEventListener("touchend",event=>{
    const to=event.changedTouches[0], dx=from?to.clientX-from.clientX:0, dy=from?to.clientY-from.clientY:0;
    from=null;
    if(Math.abs(dx)>48&&Math.abs(dx)>2*Math.abs(dy))go(index+(dx<0?1:-1));
  });
  approve.addEventListener("click",()=>{if(!approve.hidden){stage.focus({preventScroll:true});void show(true);}});
  $("photo-rotate").addEventListener("click",()=>{if(bitmap){turns.set(files[index],(turned()+1)%4);draw();}});
  // PHOTO-SEE-1: what is on screen, turned the way the owner turned it.
  $("photo-ask").addEventListener("click",()=>{
    if(!bitmap||!canAsk())return;
    const refusal=ask(canvas,files[index].name);
    if(refusal)status.textContent=refusal;else dialog.close();
  });
  $("photo-add").addEventListener("click",()=>{
    if(!bitmap)return;
    if(!summary||!canEdit()){status.textContent="Wait for the pending message first.";return;}
    try {
      prompt.value=addToDraft(prompt.value,summary);
      prompt.dispatchEvent(new Event("input",{bubbles:true}));
      dialog.close();prompt.focus();
    } catch(error){ status.textContent=error.message; }
  });
  return {
    // The constellation opens a photo the owner already chose. `approved` is
    // the owner's "Allow once" for this same photo, given a moment earlier.
    open(file,approved=false){
      if(dialog.open)return;
      dialog.showModal();
      void begin([file],approved);
    },
    /** Photos dropped on the window while this page is open. False when they are not for it. */
    take(all){
      if(!dialog.open||!all.length)return false;
      void begin(all);
      return true;
    }
  };
}
