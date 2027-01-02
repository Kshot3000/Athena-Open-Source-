import { pickedFilePath } from "./obelisk-scope.mjs";
import { gateToolCall } from "./tool-layer.mjs";
import { SVG_FILE, addToDraft, openPicture } from "./document-source.mjs";
import { PHOTO_OFF } from "./photo-ask.mjs";
import { mountFaces } from "./face-view.mjs";
import { mountFix } from "./photo-fix-view.mjs";
import { freshLook, keptLook } from "./photo-fix.mjs";
import { LOCALE } from "./language.mjs";
import { photoSaid } from "./paper-talk.mjs";
import { createTextReader, doubtful, lineAt, placesIn, readScale, showWriting } from "./text-reader.mjs";
import { LOOKED_AT, boxOf, compose, createFinder, cutName, maskPicture, share, showKept, together } from "./cut-out.mjs";
import { plainTrouble } from "./trouble.mjs";

/** What is done with the sliders, which end somewhere. */
const TONED=["light","contrast","color","warm"];

export function photoAccess(file,permissions){
  const path=file && pickedFilePath(file);
  // A HEIC photo has no type on a PC without the right program. Opening it says what helps.
  if(!path || !/^image\//.test(file.type) && !/\.(?:hei[cf]|tiff?|avif|bmp)$/i.test(file.name))throw Error("This is not a photo. Choose a picture such as a JPG or a PNG.");
  if(/svg/.test(file.type))throw Error(SVG_FILE);
  if(!file.size)throw Error("This file is empty.");
  if(file.size>40*1024*1024)throw Error("This photo is over 40 MB. Choose a smaller one.");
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
 * @param save puts a picture into a file, for what was cut out (CUT-OUT-1); its answer is empty when the owner changed their mind
 * @param saveMany the same for a whole batch in one folder (PHOTO-MANY-1)
 * @param reader reads the writing in a photo (READ-TEXT-1); copy, speak, hush and askText are what can be done with it
 * @param work the photo that is being changed, kept until it is saved or the page is closed (kept-work.mjs)
 * @param phone there is no photo file for a phone's brain, so Settings has nothing to get
 */
export function mountPhotos({permissions,prompt,canEdit,closeMenu,canAsk=()=>false,off=()=>false,canDrop=()=>true,phone=false,ask,save=null,saveMany=null,finder=createFinder,faces,reader=createTextReader,copy=null,speak=null,hush=()=>{},askText=null,work=null}){
  const $=id=>document.getElementById(id);
  const dialog=$("photo-dialog"), picker=$("photo-files"), canvas=$("photo-preview"), stage=$("photo-stage"), strip=$("photo-strip");
  const status=$("photo-status"), actions=$("photo-actions"), approve=$("photo-approve");
  let files=[], index=0, epoch=0, bitmap=null, summary="", turns=new Map(), waiting=[], reading=false, cut=null, writing=null, wish=null, rest=null, hidAs={};
  const fixer=mountFix({dialog,canvas,stage,save,saveMany,phone,changed:keepIt}), hider=mountFaces({dialog,canvas,stage,save,phone,...(faces&&{finder:faces})});
  const turned=()=>turns.get(files[index])??0;
  // KEEP-WORK-1: a phone closes an app that was put away while a photo is changed.
  // The photo and its changes wait for half a day, also when other photos lie beside it.
  const KEEPS=12*3_600_000;let held=null;
  function keepIt(file,was){
    if(!work)return;if(!file){dropIt();return;}
    if(held?.file!==file){
      if(JSON.stringify(was.look)===JSON.stringify(freshLook(was.turn)))return;
      work.forget();held={file,id:crypto.randomUUID()};void work.photo(held.id,file);
    }
    const {id}=held;work.changed(()=>held?.id===id?{when:Date.now(),id,...was}:null);
  }
  function dropIt(){if(held){held=null;work.forget();}}
  /** The photo that was being changed when the app was closed, unless something else is asked for. */
  async function bringBack(){
    await null;const free=()=>dialog.open&&!files.length&&!wish&&!held;if(!work||!free())return;
    const was=work.read(each=>[each.id]),look=keptLook(was?.look);if(!was)return;
    const file=look&&[0,1,2,3].includes(was.turn)&&Date.now()-was.when<KEEPS?await work.file(was.id):null;
    if(!file){if(free())work.forget();return;}if(!free())return;
    held={file,id:was.id};fixer.put(file,{turn:was.turn,look});
    // It was allowed when its person opened it.
    wish={fix:{}};const shown=begin([file],true);turns.set(file,was.turn);void shown;
  }
  /** Nothing of the last photo can be pressed any more. `gone` also takes its picture away. */
  function clear(gone=true){
    epoch++;endCut();endText();fixer.end();hider.end();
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
  /** The photo for the text reader, turned as it is shown, with more points than the screen needs: a long screenshot keeps its full width. */
  function toRead(){
    const {width:w,height:h}=bitmap,rotation=turned(),scale=readScale(w,h),sheet=document.createElement("canvas");
    sheet.width=Math.max(1,Math.round((rotation%2?h:w)*scale));sheet.height=Math.max(1,Math.round((rotation%2?w:h)*scale));
    const pen=sheet.getContext("2d");pen.imageSmoothingQuality="high";
    pen.translate(sheet.width/2,sheet.height/2);pen.rotate(rotation*Math.PI/2);pen.drawImage(bitmap,-w*scale/2,-h*scale/2,w*scale,h*scale);
    return createImageBitmap(sheet).finally(()=>{sheet.width=sheet.height=0;});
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
      const image=await openPicture(file,globalThis,{resizeQuality:"high"});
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
      if(wish){const {behind,fix,hide,then}=wish;wish=null;if(then)then();else if(fix)startFix(fix);else if(hide)startHide(hide);else if(behind)startCut(behind);else void startText();}
    } catch(error) {
      if(ticket!==epoch)return;
      clear();
      status.textContent=error.constructor===Error?plainTrouble(error):"Cannot open this photo. Try a smaller JPEG or PNG.";
    }
  }
  // PHOTO-FIX-1: crop, turn, straighten, brighten, shrink, and save it as a new picture.
  function startFix(fix={}){
    if(!bitmap||cut||writing||hider.on)return;
    const batch={files,turn:file=>turns.get(file)??0,
      asks:()=>files.some(file=>{try{return photoAccess(file,permissions())==="ask";}catch{return false;}}),
      open:async(file,approved)=>{if(photoAccess(file,permissions())!=="allow"&&!approved)throw Error("not allowed");return openPicture(file);}};
    fixer.start({file:files[index],photo:bitmap,turn:turned(),wish:fix,batch});
  }
  function leaveFix(){fixer.end();draw();$("photo-change").focus({preventScroll:true});}
  $("photo-change").hidden=!save;
  $("photo-change").addEventListener("click",()=>startFix());
  $("photo-fix-back").addEventListener("click",leaveFix);
  dialog.addEventListener("cancel",event=>{if(fixer.on&&event.target===dialog){event.preventDefault();leaveFix();}});
  // HIDE-FACES-1: the faces she finds are hidden, and a tap shows one again or hides something more.
  function startHide(hide={}){
    if(!bitmap||cut||writing||fixer.on||hider.on)return;
    hidAs=hide;const small=document.createElement("canvas");small.width=canvas.width;small.height=canvas.height;
    small.getContext("2d").drawImage(canvas,0,0);
    hider.start({file:files[index],photo:bitmap,small,turn:turned(),wish:hide});
  }
  function leaveHide(){hider.end();draw();$("photo-faces").focus({preventScroll:true});}
  $("photo-faces").hidden=!save;
  $("photo-faces").addEventListener("click",()=>startHide());
  $("photo-hide-back").addEventListener("click",leaveHide);
  dialog.addEventListener("cancel",event=>{if(hider.on&&event.target===dialog){event.preventDefault();leaveHide();}});
  // CUT-OUT-1: a tap lifts one thing off its background. `cut` is one stay in
  // that state: a copy of the photo as it is turned, and one mask for each tap.
  const line=$("photo-cut-line"), mark=$("photo-mark"), ways=[...$("photo-behind").children];
  const tapWords="Tap what you want to keep: a person, a pet or a thing.", chooseWords="Choose what is behind it, or keep something more.";
  function endCut(){
    if(!cut)return;
    cut.finder.end();cut.photo.width=cut.photo.height=0;cut=null;
    delete dialog.dataset.cut;mark.hidden=$("photo-cut").hidden=true;$("photo-foot").hidden=false;
  }
  function backToPhoto(){endCut();draw();$("photo-cut-out").focus({preventScroll:true});}
  function startCut(behind="none"){
    if(!bitmap||cut||writing||fixer.on||hider.on)return;
    const photo=document.createElement("canvas");photo.width=canvas.width;photo.height=canvas.height;
    photo.getContext("2d").drawImage(canvas,0,0);
    const mine=cut={photo,behind,masks:[],shape:null,box:null,adding:false,busy:false,spot:[.5,.5],finder:finder()};
    const scale=Math.min(1,LOOKED_AT/Math.max(photo.width,photo.height)), broken=()=>{if(cut===mine)line.textContent="Cutting out does not work on this device.";};
    mine.ready=createImageBitmap(photo,{resizeWidth:Math.max(1,Math.round(photo.width*scale)),resizeHeight:Math.max(1,Math.round(photo.height*scale)),resizeQuality:"high"}).then(small=>mine.finder.look(small));
    mine.ready.catch(broken);
    dialog.dataset.cut="true";$("photo-cut").hidden=false;$("photo-foot").hidden=true;
    line.textContent=tapWords;drawCut();stage.focus({preventScroll:true});
  }
  function drawCut(){
    const {photo,masks,shape,behind,adding}=cut, some=masks.length>0;
    if(!some||adding)showKept(canvas,photo,shape);else compose(canvas,photo,shape,behind);
    canvas.dataset.shows=some&&!adding?behind:"";
    $("photo-behind").hidden=$("photo-cut-more").hidden=$("photo-cut-undo").hidden=$("photo-cut-save").hidden=!some;
    for(const way of ways)way.setAttribute("aria-pressed",String(way.dataset.behind===behind));
    $("photo-cut-more").setAttribute("aria-pressed",String(adding));
  }
  /** Put the taps together again. */
  function join(){
    const {masks,size}=cut, all=together(masks);
    cut.shape=all&&maskPicture(document,all,...size);cut.box=all&&boxOf(all,...size);cut.adding=false;drawCut();
  }
  function setMark(){
    const [x,y]=cut.spot;
    mark.style.left=canvas.offsetLeft+canvas.offsetWidth*x+"px";mark.style.top=canvas.offsetTop+canvas.offsetHeight*y+"px";mark.hidden=false;
  }
  async function tapAt(x,y){
    const mine=cut;
    if(!mine||mine.busy)return;
    mine.busy=true;mine.spot=[x,y];setMark();mark.dataset.busy="true";line.textContent="Looking…";
    try {
      await mine.ready;
      const {mask,width,height}=await mine.finder.find(x,y);
      if(cut!==mine)return;
      if(share(mask)<.0005){line.textContent="I can't make out a thing there. Tap its middle.";return;}
      mine.masks.push(mask);mine.size=[width,height];join();
      line.textContent=chooseWords;
    } catch {
      if(cut===mine)line.textContent="Cutting out does not work on this device.";
    } finally {
      mine.busy=false;
      if(cut===mine){mark.hidden=true;delete mark.dataset.busy;}
    }
  }
  canvas.addEventListener("click",event=>{
    if(!cut)return;
    const at=canvas.getBoundingClientRect();
    void tapAt((event.clientX-at.left)/at.width,(event.clientY-at.top)/at.height);
  });
  $("photo-cut-out").hidden=!save;
  $("photo-cut-out").addEventListener("click",()=>startCut());
  $("photo-cut-back").addEventListener("click",backToPhoto);
  $("photo-cut-more").addEventListener("click",()=>{if(cut.busy)return;cut.adding=!cut.adding;drawCut();line.textContent=cut.adding?"Tap what else you want to keep.":chooseWords;});
  $("photo-cut-undo").addEventListener("click",()=>{if(cut.busy)return;cut.masks.pop();join();if(!cut.masks.length){line.textContent=tapWords;stage.focus({preventScroll:true});}});
  for(const way of ways)way.addEventListener("click",()=>{cut.behind=way.dataset.behind;cut.adding=false;drawCut();if(!cut.busy)line.textContent=chooseWords;});
  /** Without a background the picture ends where the thing does; otherwise it is as large as the photo. */
  async function cutPicture(){
    const {photo,shape,behind,box}=cut, whole=document.createElement("canvas");
    whole.width=photo.width;whole.height=photo.height;compose(whole,photo,shape,behind);
    let out=whole;
    if(behind==="none"){
      const x=Math.floor(box.x*photo.width), y=Math.floor(box.y*photo.height);
      out=document.createElement("canvas");
      out.width=Math.max(1,Math.min(photo.width-x,Math.ceil(box.width*photo.width)));out.height=Math.max(1,Math.min(photo.height-y,Math.ceil(box.height*photo.height)));
      out.getContext("2d").drawImage(whole,-x,-y);
    }
    const blob=await new Promise(done=>out.toBlob(done,"image/png"));
    whole.width=out.width=0;
    if(!blob)throw Error("no picture");
    return new Uint8Array(await blob.arrayBuffer());
  }
  $("photo-cut-save").addEventListener("click",async()=>{
    const mine=cut, button=$("photo-cut-save");
    if(!mine?.masks.length||mine.busy)return;
    button.disabled=mine.busy=true;
    try {if(await save(cutName(files[index].name),await cutPicture())&&cut===mine)line.textContent="Saved as a picture.";}
    catch {if(cut===mine)line.textContent="That could not be saved.";}
    finally {button.disabled=mine.busy=false;}
  });
  // Escape leaves the cutting first, then Photos.
  dialog.addEventListener("cancel",event=>{if(cut&&event.target===dialog){event.preventDefault();backToPhoto();}});
  stage.addEventListener("keydown",event=>{
    if(!cut||event.target!==stage||event.altKey||event.ctrlKey||event.metaKey)return;
    const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if(step){event.preventDefault();if(!cut.busy){cut.spot=cut.spot.map((at,i)=>Math.min(1,Math.max(0,at+step[i]*.03)));setMark();}}
    else if(event.key==="Enter"||event.key===" "){event.preventDefault();void tapAt(...cut.spot);}
  });
  // READ-TEXT-1: the words of the photo, beside it. `writing` is one stay in that
  // state. The text can be corrected; a line pressed on the photo is marked in it.
  const text=$("photo-text"), textLine=$("photo-text-line"), textDo=$("photo-text-do"), textListen=$("photo-text-listen");
  function endText(){
    if(!writing)return;
    if(writing.told)hush();
    writing.reader.end();writing.photo.width=writing.photo.height=0;writing=null;text.value="";
    delete dialog.dataset.text;$("photo-read").hidden=true;$("photo-foot").hidden=false;
  }
  function leaveText(){endText();draw();$("photo-text-take").focus({preventScroll:true});}
  async function startText(){
    if(!bitmap||cut||writing||fixer.on||hider.on)return;
    const photo=document.createElement("canvas");photo.width=canvas.width;photo.height=canvas.height;
    photo.getContext("2d").drawImage(canvas,0,0);
    const mine=writing={photo,lines:[],places:[],told:false,reader:reader()};
    dialog.dataset.text="true";$("photo-read").hidden=false;$("photo-foot").hidden=true;
    text.hidden=textDo.hidden=true;textLine.textContent="Looking for writing…";stage.focus({preventScroll:true});
    try {
      const got=await mine.reader.read(await toRead(),(line,of)=>{if(writing===mine)textLine.textContent=`Reading line ${line} of ${of}…`;});
      if(writing!==mine)return;
      if(!got.text){textLine.textContent="She finds no writing she can read in this photo.";return;}
      mine.lines=got.lines;mine.places=placesIn(got.text,got.lines);
      text.value=got.text;text.hidden=textDo.hidden=false;showWriting(canvas,photo,mine.lines);
      textLine.textContent=doubtful(mine.lines)?"Some of it was hard to read. Compare it with the photo.":"Check names and amounts that matter. You can correct the text here.";
    } catch {
      if(writing===mine)textLine.textContent="Reading text does not work on this device.";
    } finally {
      // The models are let go of as soon as the text is there.
      mine.reader.end();
    }
  }
  canvas.addEventListener("click",event=>{
    if(!writing?.lines.length)return;
    const at=canvas.getBoundingClientRect(), line=lineAt(writing.lines,(event.clientX-at.left)/at.width,(event.clientY-at.top)/at.height), place=writing.places[line];
    showWriting(canvas,writing.photo,writing.lines,line);
    // After a correction the line may stand elsewhere, or not at all.
    if(!place||text.value.slice(...place)!==writing.lines[line].text)return;
    text.focus({preventScroll:true});text.setSelectionRange(...place);
    text.scrollTop=(text.value.slice(0,place[0]).split("\n").length-3)*parseFloat(getComputedStyle(text).lineHeight);
  });
  $("photo-text-take").hidden=!copy;
  $("photo-text-take").addEventListener("click",()=>void startText());
  $("photo-text-back").addEventListener("click",leaveText);
  $("photo-text-copy").addEventListener("click",()=>void copy(text.value,$("photo-text-copy")));
  textListen.hidden=!speak;
  textListen.addEventListener("click",async()=>{
    const mine=writing;
    if(mine.told){hush();return;}
    mine.told=true;textListen.textContent="Stop reading";
    try {await speak(text.value);} finally {mine.told=false;textListen.textContent="Listen";}
  });
  $("photo-text-ask").hidden=!askText;
  $("photo-text-ask").addEventListener("click",()=>{
    const words=text.value.trim(), name=files[index].name;
    if(!words)return;
    if(!canEdit()){textLine.textContent="Wait for the pending message first.";return;}
    dialog.close();askText(words,name);
  });
  dialog.addEventListener("cancel",event=>{if(writing&&event.target===dialog){event.preventDefault();leaveText();}});
  $("nav-photos").addEventListener("click",()=>{
    wish=null;
    $("photo-note").textContent=canAsk()?"Your photos stay on this device. Choose one and ask her about it."
      :off()?PHOTO_OFF:phone?"Your photos stay on this device. On a phone she cannot see them yet, but she can use their size and colors.":"Your photos stay on this device. The brain she uses now cannot see them yet, but she can use their size and colors. Seeing photos is in Settings, under Models.";
    $("photo-step-ask").hidden=!canAsk();
    closeMenu();if(!dialog.open)dialog.showModal();void bringBack();
    // A window that covers everything takes no drops (drop.mjs).
    $("photo-drop").hidden=!canDrop()||!("beside" in dialog.dataset);
  });
  $("photo-close").addEventListener("click",()=>dialog.close());
  // "close" arrives late: Photos may have been opened again meanwhile.
  dialog.addEventListener("close",()=>{if(!dialog.open)leave();});
  function leave(){
    // What is said next may still be about these photos, until others are chosen.
    rest=bitmap&&!canvas.hidden?{files,index,turns,at:cut?"cut":hider.on?"hide":writing?"text":fixer.on?"fix":"",cut:cut?.masks.length?{masks:cut.masks,size:cut.size,behind:cut.behind}:null,text:writing?text.value:""}:files.length?null:rest;
    clear();dropIt();wish=null;files=[];turns=new Map();fillStrip();picker.value="";status.textContent="";
    dialog.dataset.any="false";$("photo-more").hidden=true;
  }
  /** Opens the page for a wish. Closed a moment ago, its "close" may not have arrived: the photo from before is let go of first. */
  const comeIn=()=>{if(dialog.open)return;if(bitmap)leave();$("nav-photos").click();};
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
    if(cut||writing||fixer.on||hider.on||!step||files.length<2||event.altKey||event.ctrlKey||event.metaKey)return;
    event.preventDefault();event.stopPropagation();go(index+step);
  });
  // A finger drawn sideways over the photo turns to the next one.
  let from=null;
  stage.addEventListener("touchstart",event=>{from=event.touches.length===1?event.touches[0]:null;},{passive:true});
  stage.addEventListener("touchend",event=>{
    const to=event.changedTouches[0], dx=from?to.clientX-from.clientX:0, dy=from?to.clientY-from.clientY:0;
    from=null;
    if(!cut&&!writing&&!fixer.on&&!hider.on&&Math.abs(dx)>48&&Math.abs(dx)>2*Math.abs(dy))go(index+(dx<0?1:-1));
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
    } catch(error){ status.textContent=plainTrouble(error); }
  });
  /** PAPER-TALK-1: one wish, done to the photo in sight. @param was what the page showed when it was closed  @returns what she says */
  function doSaid({press,fix,hide,cut:behind},was=null){
    if(was?.cut){startCut(was.cut.behind);cut.masks=[...was.cut.masks];cut.size=was.cut.size;join();line.textContent=chooseWords;}
    const button=id=>$(id).click();
    if(press==="next"||press==="before"){const to=index+(press==="next"?1:-1);if(to<0||to>=files.length)return press==="next"?"That is the last one.":"That is the first one.";go(to);return "Here it is.";}
    // PAPER-REAL-1: printed and sent from the new file, since a picture can do neither by itself.
    if(press==="print"||press==="send"){doSaid({press:"save"},was);return press==="print"?"I'm saving it first. Then open the picture and print it from there.":"I'm saving it first. I can't send the picture itself: attach it in your mail or your messages.";}
    if(press==="all"){const all=$("photo-fix-all");if(files.length<2)return "There is only one photo here. Say “save it” to keep it.";if(!fixer.on)startFix();if(all.hidden)return "Choose all the photos together first. Then I save them in one go.";all.click();return "I'm doing the same to all of them, and save them as new pictures.";}
    if(press==="save"){
      if(cut){if(!cut.masks.length)return "Tap what you want to keep first.";button("photo-cut-save");return "I'm saving it as a new picture.";}
      if(was?.at==="cut"){startCut();return "Tap what you want to keep first.";}
      if(was?.at==="hide"){startHide(hidAs);return hidAs.draw?"Draw the box once more, then press Save picture.":"I hide the faces once more. Look whether I missed one, then press Save picture.";}
      if(hider.on){if($("photo-hide-save").hidden)return "Nothing is hidden yet. Tap what you want to hide first.";button("photo-hide-save");return "I'm saving it as a new picture.";}
      if(!fixer.on)startFix();button("photo-fix-save");return "I'm saving it as a new picture. Your own photo stays as it is.";
    }
    if(press==="undo"){
      if(cut?.masks.length){button("photo-cut-undo");return "Taken back.";}
      if(cut)backToPhoto();if(hider.on)leaveHide();if(!fixer.on)startFix();return fixer.undo()?"Taken back.":"There is nothing to take back yet.";
    }
    // PHOTO-COLOR-1: "a bit less" is about the light and colors she changed last.
    if(press==="more"||press==="less"){endCut();endText();hider.end();if(!fixer.on){draw();startFix();}return fixer.again(press==="more"?.5:-.5);}
    if(press==="over"){endCut();endText();hider.end();if(!fixer.on){draw();startFix();}button("photo-fix-again");return "It is as it was.";}
    if(behind){
      if(cut?.masks.length){[...$("photo-behind").children].find(way=>way.dataset.behind===behind)?.click();return behind==="blur"?"It is blurred behind it now.":behind==="none"?"There is nothing behind it now.":"The background is changed.";}
      endCut();endText();fixer.end();hider.end();draw();startCut(behind);return "Tap what you want to keep, then save the picture.";
    }
    endCut();endText();fixer.end();hider.end();draw();
    if(hide){startHide(hide);return hide.draw?"Draw a box over what you want to hide, then save the picture.":"I hide the faces I find. Look whether I missed one, then save the picture.";}
    // PHOTO-WORDS-1: nothing can be moved or taken off where nothing was written.
    if(fix.words&&!("text" in fix.words)&&!fix.words.date&&!fix.words.today&&!fix.words.day&&!fixer.wordsOn(files[index]))return "There are no words on it yet. Say what to write, such as “write Happy Birthday on it”.";
    if((fix.warm||fix.color<0)&&fixer.grayOn(files[index]))return "It is black and white, so it has no colors to change. Say “back to color” first.";
    startFix(fix);if(fix.better)return fixer.line;return TONED.some(key=>fix[key])&&fixer.still?"That is as far as it goes.":photoSaid(fix);
  }
  return {
    get has(){return dialog.open?!!bitmap&&!actions.hidden||!$("photo-fix").hidden||!$("photo-cut").hidden||!$("photo-hide").hidden:!!bitmap||!!rest;},
    /** Settings, Privacy: the photo that is being changed is not kept any more. */
    forget(){held=null;work?.forget();},
    get words(){const at=bitmap?files[index]:rest?.files[rest.index];return !!at&&fixer.wordsOn(at);},
    get toned(){const at=bitmap?files[index]:rest?.files[rest.index];return !!at&&fixer.toned(at);},
    /** PAPER-REAL-1: what the file itself says: how large it is, and the day it was taken. */
    async facts(file=bitmap?files[index]:rest?.files[rest.index]){
      if(!file)return null;const [{dateWords,takenOn},{weight}]=await Promise.all([import("./photo-date.mjs"),import("./photo-fix.mjs")]),taken=await takenOn(file).catch(()=>null);
      let wide=0,high=0;if(bitmap&&file===files[index])({width:wide,height:high}=bitmap);else{const picture=await openPicture(file).catch(()=>null);if(picture){wide=picture.width;high=picture.height;picture.close?.();}}
      return {when:taken?dateWords(taken.date,LOCALE,taken.time):"",from:taken?.from??"",wide,high,size:weight(file.size)};
    },
    get many(){return (dialog.open||bitmap?files:rest?.files??[]).length>1;},
    /** PAPER-TALK-1: what was said about the photo. The page comes back with it when it was closed. */
    async said(wish_){
      // The day it was taken is read from the file first, so what she says is what the photo says.
      const dated=!!(wish_.fix?.words?.date||wish_.fix?.words?.today);
      if(dialog.open){if(!bitmap)return null;const words=doSaid(wish_);return dated&&await fixer.told()||words;}
      if(bitmap)leave();const was=rest;if(!was)return null;
      $("nav-photos").click();let words="";
      const ready=new Promise(done=>{const late=setTimeout(done,4000);wish={then:()=>{clearTimeout(late);words=doSaid(wish_,was);done();}};});
      files=was.files;index=was.index;turns=was.turns;dialog.dataset.any="true";$("photo-more").hidden=false;clear();fillStrip();
      // It was allowed when the owner opened it, a moment ago.
      void show(true);await ready;if(dated&&words)words=await fixer.told()||words;return words||"That photo can't be opened any more. Choose it once more.";
    },
    // The constellation opens a photo the owner already chose. `approved` is
    // the owner's "Allow once" for this same photo, given a moment earlier.
    open(file,approved=false){
      if(dialog.open)return;
      dialog.showModal();
      void begin([file],approved);
    },
    /** CUT-OUT-1: asked for in words. `file` is the photo in the chat; without one the owner chooses. */
    cut(behind="none",file=null){
      comeIn();
      wish={behind};
      if(file)void begin([file],true);
      else {if(fixer.on)leaveFix();if(hider.on)leaveHide();const shown=bitmap&&!actions.hidden&&!cut;if(shown){wish=null;startCut(behind);}else $("photo-note").textContent="Choose a photo. Then tap what you want to keep. It all happens on this device.";}
    },
    /** READ-TEXT-1: asked for in words, like cut(). */
    text(file=null){
      comeIn();
      if(file){wish={};void begin([file],true);return;}
      if(fixer.on)leaveFix();if(hider.on)leaveHide();if(bitmap&&!actions.hidden&&!cut&&!writing){void startText();return;}
      wish={};$("photo-note").textContent="Choose a photo of a letter, a receipt or a sign. Its text stands beside it, ready to copy. It all happens on this device.";
    },
    /** PHOTO-FIX-1: asked for in words, like cut(). */
    fix(asked={},file=null){
      comeIn();
      if(file){wish={fix:asked};void begin([file],true);return;}
      if(bitmap&&!actions.hidden){endCut();endText();hider.end();draw();startFix(asked);return;}
      wish={fix:asked};$("photo-note").textContent=asked.many?"Choose all the photos. The first one opens ready to change, and Save all does the same to the rest. Your own photos stay as they are.":"Choose a photo, and it opens ready to change. Your own photo stays as it is.";
    },
    /** HIDE-FACES-1: asked for in words, like cut(). */
    hide(asked={},file=null){
      comeIn();
      if(file){wish={hide:asked};void begin([file],true);return;}
      if(bitmap&&!actions.hidden){endCut();endText();fixer.end();hider.end();draw();startHide(asked);return;}
      wish={hide:asked};$("photo-note").textContent=asked.draw?"Choose a photo. Then draw a box over what you want to hide. It all happens on this device.":"Choose a photo. She hides the faces she finds, and a tap shows one again. It all happens on this device.";
    },
    /** Photos dropped on the window while this page is open. False when they are not for it. */
    take(all){
      if(!dialog.open||!all.length)return false;
      void begin(all);
      return true;
    }
  };
}
