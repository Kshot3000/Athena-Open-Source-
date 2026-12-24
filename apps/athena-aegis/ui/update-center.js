import {getUpdateCapability,checkSignedUpdate,installSignedUpdate,downloadSignedUpdate,discardSignedUpdate} from "./update-bridge.js";
import {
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
// ANDROID-RELEASE-1: a phone is told about a new version, and its browser
// fetches it when the owner presses the button. Nothing downloads by itself.
const onPhone=()=>capabilities?.platform==="android";
let heldVersion=null, capabilities=null, available=null, busy=false, autoChecking=false, capabilityPending=false, capabilityRequest=0;
function show(message){status.textContent=message;}
function capabilityMessage(){
  if(!capabilities?.enabled)return capabilities?.message??"Updates cannot be checked right now.";
  if(heldVersion)return "Athena "+heldVersion+" is downloaded and checked. It goes in when you close Athena, or now if you like.";
  if(available?.available)return "Version "+available.version+" is out. It goes in only when you say so.";
  const cached=loadCheckState().availableVersion;
  return cached ? "Version "+cached+" was found earlier. Press Check for updates to get it." : capabilities.message;
}
function refresh(){
  check.disabled=busy || autoChecking || capabilityPending || !capabilities?.enabled;
  install.disabled=busy || autoChecking || capabilityPending || !capabilities?.enabled || !(available?.available || heldVersion);
  install.textContent=onPhone()?"Get the new version":heldVersion?"Restart and update now":"Install the update";
  const automatic=capabilities===null||capabilities.automatic_install||!onPhone();
  if(auto?.parentElement)auto.parentElement.hidden=!automatic;
  if(auto){auto.checked=autoUpdateOn();auto.disabled=!capabilities?.enabled;}
  progress.hidden=!busy;
  check.setAttribute("aria-busy",String(busy || autoChecking || capabilityPending));
}
function renderBadge(state=loadCheckState()){
  if(!badge)return;
  const label=heldVersion?`Update ${heldVersion} is ready`:badgeLabel(state);
  badge.hidden=!label;
  badge.textContent=label?`● ${label}`:"";
  open.setAttribute("aria-label",label?`Updates & versions — ${label}`:"Updates & versions");
}
function showNotes(result){
  if(!notes)return;
  const text=result?.available&&typeof result.notes==="string"?result.notes.trim().slice(0,4000):"";
  notes.textContent=text?"What is new: "+text:"";notes.hidden=!text;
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
    const result=await getUpdateCapability();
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
  }catch(error){if(request!==capabilityRequest)return;capabilities=null;available=null;renderBadge({availableVersion:null});version.textContent="Your version could not be read";details.textContent="No update is offered here until that works again. Newer versions are on Athena's own page.";if(!busy&&!autoChecking)show("Updates cannot be checked: "+String(error));}
  finally{if(request===capabilityRequest){capabilityPending=false;refresh();}}
}
open.addEventListener("click",()=>{dialog.showModal();if(autoChecking)show("Looking for a new version…");void loadCapability();});
close.addEventListener("click",()=>dialog.close());
check.addEventListener("click",async()=>{
  if(busy || autoChecking || capabilityPending || !capabilities?.enabled)return;
  busy=true;available=null;show("Looking for a new version…");refresh();
  try{
    const result=await checkSignedUpdate();
    available=result;
    noteCheckResult(result);
    showNotes(result);
    show(result.available?"Version "+result.version+" is out. It goes in only when you say so."
      :"You have the newest version.");
  }catch(error){show("Could not look for updates: "+String(error));}
  finally{busy=false;refresh();}
});
install.addEventListener("click",async()=>{
  if(busy || autoChecking || capabilityPending || !(available?.available || heldVersion) || !capabilities?.enabled)return;
  if(onPhone()){
    busy=true;refresh();
    try{await installSignedUpdate();show("Your browser is fetching the new version. Open the file when it is done and choose Update. What she keeps for you and her downloads stay.");}
    catch(error){show("The download could not be opened: "+String(error));}
    finally{busy=false;refresh();}
    return;
  }
  const approved=globalThis.confirm(
    "Update Athena to "+(heldVersion??available.version)+" now?\n\n"
    +"She closes, updates and opens again. Her brain, voice and hearing stay on this PC. "
    +"Chats you have not chosen to keep are lost.");
  if(!approved)return;
  busy=true;show(heldVersion?"Starting the update…":"Downloading and checking the update…");refresh();
  let bytes=0,total=null;
  try{
    await installSignedUpdate(event=>{
      if(event.event==="started"){total=event.total_bytes??null;}
      if(event.event==="progress"){bytes+=event.bytes||0;}
      if(event.event==="finished"){show("Download finished. Putting it in…");return;}
      show(total?"Downloading: "+Math.min(100,Math.floor(bytes*100/total))+"%":
        "Downloading: "+Math.floor(bytes/1048576)+" MiB");
    });
    available=null;
    renderBadge(saveCheckState(recordInstalled(loadCheckState())));
    show("The update is in. Windows starts her again.");
  }catch(error){available=null;heldVersion=null;show("The update did not go in, and this version stays: "+String(error));}
  finally{busy=false;refresh();}
});
refresh();
renderBadge();
// Launch + daily automatic check. runAutoCheck gates on the native
// capability and the 24h window, so in the browser preview, on
// Android, and inside the window this costs one capability read and
// no feed contact. A failure is silent here (the dialog's manual
// check still surfaces errors) and does not advance the schedule.
async function holdUpdate(){
  // Quiet: the badge says when it is ready, and a failure waits for the
  // next check. A manual install in progress owns the download.
  if(!autoUpdateOn() || busy || heldVersion || onPhone())return;
  try{
    const version=await downloadSignedUpdate();
    if(!autoUpdateOn()){await discardSignedUpdate();return;}
    heldVersion=version;
    renderBadge();
    if(dialog.open&&!busy)show(capabilityMessage());
  }catch{ /* Checked again at the next launch or tomorrow. */ }
  refresh();
}
auto?.addEventListener("change",async()=>{
  const on=auto.checked===true;
  if(!setAutoUpdate(on)){auto.checked=autoUpdateOn();show("This device would not save that choice.");return;}
  if(on){
    show("Athena will download new versions quietly and update when you close her.");
    if(available?.available)void holdUpdate();else void autoCheck();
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
    const outcome=await runAutoCheck({getCapability:getUpdateCapability,checkUpdate:checkSignedUpdate,wanted:autoUpdateOn()&&!heldVersion});
    if(request!==capabilityRequest)return;
    if(outcome.checked){
      renderBadge(outcome.state);
      // Auto checks never install. Require a fresh manual result for that.
      available=null;
      if(outcome.available)void holdUpdate();
      if(dialog.open)show(outcome.available
        ? "Version "+outcome.version+" is out. Press Check for updates to get it."
        : "You have the newest version.");
    }else if(outcome.reason==="disabled"){
      // A disabled channel can never install the update a persisted
      // mark describes; clear the mark instead of badging it forever.
      renderBadge(saveCheckState(recordInstalled(loadCheckState())));
    }
    // A not-due re-evaluation is a no-op: it announces nothing and
    // leaves the status the user is reading untouched.
  }catch{if(request!==capabilityRequest)return;renderBadge({availableVersion:null});if(dialog.open)show("Could not look for updates by myself. Press Check for updates to try again.");}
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
