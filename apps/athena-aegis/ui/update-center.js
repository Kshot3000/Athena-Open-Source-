import {getUpdateCapability,checkSignedUpdate,installSignedUpdate} from "./update-bridge.js";
import {
  REEVALUATE_INTERVAL_MS,
  badgeLabel,
  loadCheckState,
  recordCheckResult,
  recordInstalled,
  runAutoCheck,
  saveCheckState,
} from "./update-schedule.mjs";

// AUTO-UPDATE-2: checks are automatic (on launch, then daily) when the
// native updater capability is enabled — see update-schedule.mjs for
// the scheduling rule and its no-install guarantee. Installation is
// still manual: only the confirm flow below ever installs. No app
// telemetry, no remote Qwen; the only state kept is the last check
// time and an available version, on this device.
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
let capabilities=null, available=null, busy=false, autoChecking=false, capabilityPending=false, capabilityRequest=0;
function show(message){status.textContent=message;}
function capabilityMessage(){
  if(!capabilities?.enabled)return capabilities?.message??"Signed-update service unavailable.";
  if(available?.available)return "Signed update "+available.version+" is available. Installation requires your confirmation.";
  const cached=loadCheckState().availableVersion;
  return cached ? "Signed update "+cached+" was found previously. Select Check for updates to verify before installing." : capabilities.message;
}
function refresh(){
  check.disabled=busy || autoChecking || capabilityPending || !capabilities?.enabled;
  install.disabled=busy || autoChecking || capabilityPending || !capabilities?.enabled || !available?.available;
  progress.hidden=!busy;
  check.setAttribute("aria-busy",String(busy || autoChecking || capabilityPending));
}
function renderBadge(state=loadCheckState()){
  if(!badge)return;
  const label=badgeLabel(state);
  badge.hidden=!label;
  badge.textContent=label?`● ${label}`:"";
  open.setAttribute("aria-label",label?`Updates & versions — ${label}`:"Updates & versions");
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
    version.textContent="Installed application version: "+capabilities.current_version;
    if(!busy&&!autoChecking)show(capabilityMessage());
    details.textContent=capabilities.platform==="android"
      ?"Android updates require an APK signed with the same app signing identity and Android installer approval. Use the supported release channel for this installation."
      :capabilities.enabled ? "The official update feed supplies signed Windows packages. Checks run automatically on launch and daily; installation requires your approval."
      : "Signed in-app updates are unavailable for this installation. Use the official release channel for Athena and its Aegis security layer.";
  }catch(error){if(request!==capabilityRequest)return;capabilities=null;available=null;renderBadge({availableVersion:null});version.textContent="Installed application version: unavailable";details.textContent="Signed-update status could not be read, so no update is offered here. Use the official release channel for Athena and its Aegis security layer.";if(!busy&&!autoChecking)show("Cannot read signed-update status: "+String(error));}
  finally{if(request===capabilityRequest){capabilityPending=false;refresh();}}
}
open.addEventListener("click",()=>{dialog.showModal();if(autoChecking)show("Checking for signed updates automatically…");void loadCapability();});
close.addEventListener("click",()=>dialog.close());
check.addEventListener("click",async()=>{
  if(busy || autoChecking || capabilityPending || !capabilities?.enabled)return;
  busy=true;available=null;show("Checking the official signed release feed…");refresh();
  try{
    const result=await checkSignedUpdate();
    available=result;
    noteCheckResult(result);
    show(result.available?"Signed update "+result.version+" is available. Installation requires your confirmation."
      :"No newer signed application release is available.");
  }catch(error){show("Update check unavailable: "+String(error));}
  finally{busy=false;refresh();}
});
install.addEventListener("click",async()=>{
  if(busy || autoChecking || capabilityPending || !available?.available || !capabilities?.enabled)return;
  // This is explicitly not a background install. The app currently keeps
  // chat history in memory, so closing for update would discard it.
  const approved=globalThis.confirm(
    "Install signed Athena Aegis update "+available.version+"?\n\n"
    +"The Windows app will close and restart through the installer. "
    +"Temporary chat messages from this session will be lost. "
    +"Model-bundled updates may be several gigabytes.");
  if(!approved)return;
  busy=true;show("Downloading and verifying the signed update…");refresh();
  let bytes=0,total=null;
  try{
    await installSignedUpdate(event=>{
      if(event.event==="started"){total=event.total_bytes??null;}
      if(event.event==="progress"){bytes+=event.bytes||0;}
      if(event.event==="finished"){show("Download finished. Applying the signed update…");return;}
      show(total?"Downloading signed package: "+Math.min(100,Math.floor(bytes*100/total))+"%":
        "Downloading signed package: "+Math.floor(bytes/1048576)+" MiB");
    });
    available=null;
    renderBadge(saveCheckState(recordInstalled(loadCheckState())));
    show("Signed update installed. The Windows installer handles restart.");
  }catch(error){available=null;show("Update failed. The existing app should remain in place: "+String(error));}
  finally{busy=false;refresh();}
});
refresh();
renderBadge();
// Launch + daily automatic check. runAutoCheck gates on the native
// capability and the 24h window, so in the browser preview, on
// Android, and inside the window this costs one capability read and
// no feed contact. A failure is silent here (the dialog's manual
// check still surfaces errors) and does not advance the schedule.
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
    const outcome=await runAutoCheck({getCapability:getUpdateCapability,checkUpdate:checkSignedUpdate});
    if(request!==capabilityRequest)return;
    if(outcome.checked){
      renderBadge(outcome.state);
      // Auto checks notify only. Require a fresh manual result before install.
      available=null;
      if(dialog.open)show(outcome.available
        ? "Signed update "+outcome.version+" is available. Select Check for updates to verify before installing."
        : "No newer signed application release is available.");
    }else if(outcome.reason==="disabled"){
      // A disabled channel can never install the update a persisted
      // mark describes; clear the mark instead of badging it forever.
      renderBadge(saveCheckState(recordInstalled(loadCheckState())));
    }
    // A not-due re-evaluation is a no-op: it announces nothing and
    // leaves the status the user is reading untouched.
  }catch{if(request!==capabilityRequest)return;renderBadge({availableVersion:null});if(dialog.open)show("Automatic update check unavailable. Select Check for updates to retry.");}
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
