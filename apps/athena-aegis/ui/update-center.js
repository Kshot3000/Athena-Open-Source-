import {getUpdateCapability,checkSignedUpdate,installSignedUpdate,downloadSignedUpdate,discardSignedUpdate} from "./update-bridge.js";
import {
  DAILY_CHECK_INTERVAL_MS,
  REEVALUATE_INTERVAL_MS,
  autoUpdateOn,
  badgeLabel,
  loadCheckState,
  recordCheckResult,
  recordInstalled,
  runAutoCheck,
  saveCheckState,
  setAutoUpdate,
} from "./update-schedule.mjs";
import { plainTrouble } from "./trouble.mjs";

// AUTO-UPDATE-2: checks run on launch and then daily when this copy can
// update itself; see update-schedule.mjs for the rule. INSTALL-1: with the
// owner's switch on, a found update is downloaded quietly and the native
// side installs it when Athena closes. "Update now" is the only thing here
// that closes her. No telemetry; the only state kept is the last check time,
// an available version and the switch, on this device.
const $ = id => document.getElementById(id);
const dialog = $("update-dialog");
const open = $("nav-updates");
const badge = $("nav-updates-badge");
const close = $("update-close");
const check = $("update-check");
const install = $("update-install");
const version = $("update-current-version");
const status = $("update-status");
const progress = $("update-progress");
const details = $("update-details");
const auto = $("update-auto");
const notes = $("update-notes");
const news = $("update-news");
const verdict = $("update-verdict");
const portion = $("update-portion");
const looked = $("update-looked");
const buttons = $("update-buttons");
// ANDROID-RELEASE-1: a phone is told about a new version, and its browser
// fetches it when the owner presses the button. Nothing downloads by itself.
let platform=null;
const onPhone=()=>platform==="android";
const readCapability=async()=>{const read=await getUpdateCapability();platform=read.platform;return read;};
let heldVersion=null, capabilities=null, available=null, busy=false, autoChecking=false, capabilityPending=false, capabilityRequest=0;
// UPDATES-LOOK-1: `busy` is false, "check" or "install"; `outcome` is how the
// last thing the owner pressed ended, until something new begins; `coming` is
// the version a quiet download is bringing and `share` how much of it is here.
let outcome=null, coming=null, share=null, found=null;
const LOOKED_LATELY_MS=2*DAILY_CHECK_INTERVAL_MS;
const VERDICTS={
  looking:"One moment",current:"Athena is up to date",found:"There is an update",earlier:"There is an update",
  coming:"An update is on its way",ready:"The update is ready",updating:"Updating Athena",done:"All done",
  browser:"Your browser has it",failed:"Your version stays as it is",trouble:"Could not look just now",
  hand:"Updates come by hand",stale:"It has been a while",never:"Not looked yet",
};
function stateNow(){
  if(busy)return busy==="install"?"updating":"looking";
  if(autoChecking)return "looking";
  if(outcome)return outcome;
  if(!capabilities)return capabilityPending?"looking":"trouble";
  if(!capabilities.enabled)return "hand";
  if(heldVersion)return "ready";
  if(coming)return "coming";
  if(available?.available)return "found";
  const {lastCheckAt,availableVersion}=loadCheckState();
  if(availableVersion)return "earlier";
  if(lastCheckAt===null)return "never";
  return Date.now()-lastCheckAt<LOOKED_LATELY_MS?"current":"stale";
}
/** When she last looked, in the words of the day it was. */
export function lookedWords(at,now=Date.now(),locale=globalThis.document?.documentElement?.lang||undefined){
  if(!Number.isFinite(at)||at>now)return "";
  const day=value=>new Date(value).toDateString(), time=new Date(at).toLocaleTimeString(locale,{hour:"numeric",minute:"2-digit"});
  const yesterday=new Date(now);yesterday.setDate(yesterday.getDate()-1);
  if(day(at)===day(now))return `Last looked today at ${time}.`;
  if(day(at)===yesterday.toDateString())return `Last looked yesterday at ${time}.`;
  return `Last looked on ${new Date(at).toLocaleDateString(locale,{day:"numeric",month:"long"})}.`;
}
function show(message){status.textContent=message;}
const said=error=>plainTrouble(error);
const unreached=error=>/signed release feed|release page did not answer/.test(String(error?.message??error));
function capabilityMessage(){
  if(coming)return "Version "+coming+" is downloading. You can go on using Athena.";
  if(!capabilities?.enabled)return capabilities?.message??"Updates cannot be checked right now.";
  if(heldVersion)return "Athena "+heldVersion+" is downloaded and checked. It goes in when you close Athena, or now if you like.";
  if(available?.available)return "Version "+available.version+" is out. It goes in only when you say so.";
  const cached=loadCheckState().availableVersion;
  return cached ? "Version "+cached+" was found earlier. Press Check for updates to get it." : "She looks by herself once a day.";
}
function refresh(){
  const state=stateNow(), offered=!coming && Boolean(available?.available || heldVersion);
  dialog.setAttribute("data-state",state);
  verdict.textContent=VERDICTS[state];
  // With nothing read at all the button stays, and reads it again.
  check.disabled=Boolean(busy) || autoChecking || capabilityPending || capabilities?.enabled===false;
  check.hidden=offered || Boolean(coming);
  check.className=["earlier","trouble","failed","stale","never"].includes(state)?"primary":"";
  install.hidden=!offered;
  buttons.hidden=busy==="install" || capabilities?.enabled===false || (check.hidden&&install.hidden);
  looked.textContent=capabilities?.enabled?lookedWords(loadCheckState().lastCheckAt):"";
  install.disabled=Boolean(busy) || autoChecking || capabilityPending || !capabilities?.enabled || !(available?.available || heldVersion);
  install.textContent=onPhone()?"Get the new version":heldVersion?"Restart and update now":"Install the update";
  const automatic=capabilities?capabilities.enabled&&!onPhone():capabilityPending;
  if(auto?.parentElement)auto.parentElement.hidden=!automatic;
  if(auto){auto.checked=autoUpdateOn();auto.disabled=!capabilities?.enabled;}
  progress.hidden=portion.hidden=share===null || !["updating","coming"].includes(state);
  progress.value=share??0;
  portion.textContent=share===null?"":share+"%";
  check.setAttribute("aria-busy",String(Boolean(busy) || autoChecking || capabilityPending));
}
function renderBadge(state=loadCheckState()){
  if(!badge)return;
  const label=heldVersion?`Update ${heldVersion} is ready`:badgeLabel(state);
  badge.hidden=!label;
  badge.textContent=label?`● ${label}`:"";
  open.setAttribute("aria-label",label?`Updates & versions — ${label}`:"Updates & versions");
}
function showNotes(result){
  const text=result?.available&&typeof result.notes==="string"?result.notes.trim().slice(0,4000):"";
  // One sentence to a line: a release is written as one long paragraph.
  notes.textContent=text.replace(/([.!?])[ \t]+(?=\p{Lu})/gu,"$1\n\n");news.hidden=!text;
}
/** Counts one download; tells the window only when a whole percent is done. */
function counting(){
  let bytes=0,total=null;share=null;
  return event=>{
    if(event.event==="started"){total=event.total_bytes||null;}
    if(event.event==="progress"){bytes+=event.bytes||0;}
    const now=total?Math.min(100,Math.floor(bytes*100/total)):null;
    if(now!==share){share=now;refresh();}
  };
}
function noteCheckResult(result){
  const next=saveCheckState(recordCheckResult(loadCheckState(),result));
  renderBadge(next);
  return next;
}
async function loadCapability(){
  // A manual check or install owns the capability state while it runs:
  // a competing read (dialog closed and reopened mid-operation) could
  // null `capabilities` on failure or clear `available` on a disabled
  // verdict underneath it, leaving a completed check announcing an
  // update this dialog can no longer install.
  if(busy)return;
  const request=++capabilityRequest;
  capabilityPending=true;refresh();
  try{
    const result=await readCapability();
    if(request!==capabilityRequest)return;
    capabilities=result;
    if(!capabilities.enabled){available=null;renderBadge(saveCheckState(recordInstalled(loadCheckState())));}
    else renderBadge();
    version.textContent=capabilities.current_version ? "You have version "+capabilities.current_version : "Your version is not available in this preview";
    if(!busy&&!autoChecking)show(capabilityMessage());
    details.textContent=capabilities.platform==="android"
      ?"On Android a new version must carry the same signature as this one, and Android asks you before it goes in."
      :capabilities.enabled ? "New versions come from Athena's own page and must carry her signature."
      : "This copy cannot update itself. Newer versions are on Athena's own page.";
  }catch(error){if(request!==capabilityRequest)return;capabilities=null;available=null;renderBadge({availableVersion:null});version.textContent="Your version could not be read";details.textContent="No update is offered here until that works again. Newer versions are on Athena's own page.";if(!busy&&!autoChecking)show("Updates cannot be checked: "+said(error));}
  finally{if(request===capabilityRequest){capabilityPending=false;refresh();}}
}
open.addEventListener("click",()=>{if(!busy)outcome=null;dialog.showModal();if(autoChecking)show("Looking for a new version…");void loadCapability();});
close.addEventListener("click",()=>dialog.close());
check.addEventListener("click",async()=>{
  if(busy || autoChecking || capabilityPending)return;
  if(!capabilities){show("Looking for a new version…");await loadCapability();}
  if(busy || autoChecking || capabilityPending || !capabilities?.enabled)return;
  busy="check";outcome=null;available=null;show("Looking for a new version…");refresh();
  try{
    const result=await checkSignedUpdate();
    available=result;
    noteCheckResult(result);
    showNotes(result);
    show(result.available?"Version "+result.version+" is out. It goes in only when you say so."
      :"She looks by herself once a day.");
  }catch(error){outcome="trouble";show(unreached(error)?"Athena's own page did not answer. Is this device on the internet?":"Could not look for updates: "+said(error));}
  finally{busy=false;refresh();if(dialog.open)(install.hidden?check:install).focus?.();}
});
install.addEventListener("click",async()=>{
  if(busy || autoChecking || capabilityPending || !(available?.available || heldVersion) || !capabilities?.enabled)return;
  if(onPhone()){
    busy="check";outcome=null;refresh();
    try{await installSignedUpdate();outcome="browser";show("Your browser is fetching the new version. Open the file when it is done and choose Update. What she keeps for you and her downloads stay.");}
    catch(error){outcome="failed";show("The download could not be opened: "+said(error));}
    finally{busy=false;refresh();}
    return;
  }
  // ASK-CARD-1: no card, or one that closed without a yes, is a no.
  const approved=await import("./ask-card.mjs").then(({askCard})=>askCard("Update Athena to "+(heldVersion??available.version)+" now?",{
    more:"She closes, updates and opens again. Her brain, voice and hearing stay on this PC. Chats you have not chosen to keep are lost.",
    yes:"Update now",no:"Not now",thing:"./assets/signs/updates.webp",lit:true})).catch(()=>false);
  if(approved!==true || busy || !(available?.available || heldVersion))return;
  busy="install";outcome=null;share=null;show(heldVersion?"Starting the update…":"Downloading and checking the update…");refresh();
  const count=counting();
  try{
    await installSignedUpdate(event=>{
      if(event.event==="finished"){share=null;show("Download finished. Putting it in…");refresh();return;}
      count(event);
    });
    available=null;heldVersion=null;outcome="done";
    renderBadge(saveCheckState(recordInstalled(loadCheckState())));
    show("The update is in. Windows starts her again.");
  }catch(error){available=null;heldVersion=null;outcome="failed";show("The update did not go in, and this version stays: "+said(error));}
  finally{busy=false;share=null;refresh();}
});
refresh();
renderBadge();
// Launch + daily automatic check. runAutoCheck gates on the native
// capability and the 24h window, so in the browser preview, on
// Android, and inside the window this costs one capability read and
// no feed contact. A failure is silent here (the dialog's manual
// check still surfaces errors) and does not advance the schedule.
async function holdUpdate(version){
  // Quiet: the badge says when it is ready, and a failure waits for the
  // next check. A manual install in progress owns the download.
  if(!autoUpdateOn() || busy || heldVersion || coming || onPhone())return;
  coming=version;const count=counting();refresh();
  try{
    const here=await downloadSignedUpdate(count);
    if(!autoUpdateOn()){await discardSignedUpdate();return;}
    heldVersion=here;
    showNotes(found);
    renderBadge();
  }catch{ /* Checked again at the next launch or tomorrow. */ }
  finally{
    coming=null;if(!busy)share=null;
    if(dialog.open&&!busy&&!outcome)show(capabilityMessage());
    refresh();
  }
}
auto?.addEventListener("change",async()=>{
  const on=auto.checked===true;outcome=null;
  if(!setAutoUpdate(on)){auto.checked=autoUpdateOn();show("This device would not save that choice.");return;}
  if(on){
    show("Athena will download new versions quietly and update when you close her.");
    if(available?.available)void holdUpdate(available.version);else void autoCheck();
    return;
  }
  heldVersion=null;
  try{await discardSignedUpdate();}catch{ /* Nothing was held. */ }
  renderBadge();refresh();
  show("Athena will still tell you about new versions, and installs one only when you press the button.");
});
async function autoCheck(){
  if(busy || autoChecking || capabilityPending)return;
  autoChecking=true;refresh();
  // Sequence against loadCapability through its request counter: if the
  // user opens the dialog while this check is in flight, the dialog's
  // own capability read is the newer one and this check's outcome —
  // however it lands — must not overwrite the dialog's display. The
  // persisted state runAutoCheck saved still stands; only this check's
  // rendering of it is dropped.
  const request=capabilityRequest;
  try{
    const round=await runAutoCheck({getCapability:readCapability,checkUpdate:async()=>found=await checkSignedUpdate(),wanted:autoUpdateOn()&&!heldVersion});
    if(request!==capabilityRequest)return;
    if(round.checked){
      renderBadge(round.state);
      // Auto checks never install. Require a fresh manual result for that.
      available=null;
      outcome=null;
      if(round.available)void holdUpdate(round.version);
      if(dialog.open)show(coming?capabilityMessage():round.available
        ? "Version "+round.version+" is out. Press Check for updates to get it."
        : "She looks by herself once a day.");
    }else if(round.reason==="disabled"){
      // A disabled channel can never install the update a persisted
      // mark describes; clear the mark instead of badging it forever.
      renderBadge(saveCheckState(recordInstalled(loadCheckState())));
    }
    // A not-due re-evaluation is a no-op: it announces nothing and
    // leaves the status the user is reading untouched.
  }catch{if(request!==capabilityRequest)return;renderBadge({availableVersion:null});if(dialog.open){outcome="trouble";show("Could not look for updates by myself. Press Check for updates to try again.");}}
  finally{
    autoChecking=false;refresh();
    // Superseded by a dialog capability read that finished while this
    // check was still running: its show() was suppressed by
    // autoChecking, so settle on the capability state now that it can
    // speak. The badge follows the persisted state whether or not the
    // dialog is open. A failed superseding read leaves capabilities
    // null; capabilityMessage() then falls back to the unavailable
    // notice instead of leaving the "Checking…" placeholder up.
    if(request!==capabilityRequest && !busy && !capabilityPending){
      renderBadge();
      if(dialog.open)show(capabilityMessage());
    }
  }
}
void autoCheck();
setInterval(()=>{void autoCheck();},REEVALUATE_INTERVAL_MS);
