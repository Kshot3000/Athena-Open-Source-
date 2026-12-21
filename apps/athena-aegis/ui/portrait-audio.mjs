// Use the same short window for articulation and light. The ratio of
// adjacent-sample changes to energy distinguishes bright consonants
// from round, voiced sounds without guessing words or phonemes.
export function soundFrame(samples) {
  let power=0, change=0;
  for(let i=0;i<samples.length;i++){
    const v=samples[i];
    power+=v*v;
    if(i) change+=(v-samples[i-1])**2;
  }
  if(!(power>0) || !Number.isFinite(power)) return {rms:0,bright:0};
  return {rms:Math.sqrt(power/samples.length),bright:Math.min(1,Math.sqrt(change/power)*2.4)};
}

export function meter(analyser) {
  analyser.fftSize=1024;
  const wave=new Float32Array(analyser.fftSize);
  return ()=>{
    analyser.getFloatTimeDomainData(wave);
    return soundFrame(wave);
  };
}

// The microphone has no path to playback, storage, chat or transcription.
// Each start needs a user gesture. A late permission grant is discarded.
export function micMotion({request,context,frame,cancel,update,after=setTimeout,clear=clearTimeout}) {
  let token=0, stream=null, ctx=null, tick=0, deadline=null, active=false;
  function stop(note=""){
    token++;
    active=false;
    if(deadline!==null)clear(deadline);
    deadline=null;
    if(tick) cancel(tick);
    tick=0;
    const previous=stream;
    stream=null;
    previous?.getTracks().forEach(track=>track.stop());
    if(ctx) void ctx.close().catch(()=>{});
    ctx=null;
    update("off",0,note);
  }
  async function start(){
    if(active) return;
    active=true;
    const id=++token;
    update("pending",0);
    try {
      ctx=context();
      const resume=ctx.resume().then(()=>true,()=>false);
      // Bound the permission wait too. A grant after this deadline must
      // release its tracks without reviving a now-forgotten request.
      deadline=after(()=>{if(id===token)stop("Mic request timed out. Try again.");},60000);
      const audio=await request({audio:{echoCancellation:true,noiseSuppression:true},video:false});
      if(id!==token){ audio.getTracks().forEach(track=>track.stop());return; }
      clear(deadline);
      stream=audio;
      // Also stop if rendering stalls or audio context startup hangs.
      deadline=after(()=>{if(id===token)stop("Mic motion ended after one minute.");},60000);
      stream.getTracks().forEach(track=>track.addEventListener("ended",()=>{if(id===token) stop();},{once:true}));
      if(!await resume) throw new Error("Audio unavailable");
      if(id!==token) return;
      const input=ctx.createMediaStreamSource(audio);
      const analyser=ctx.createAnalyser();
      input.connect(analyser);
      const sample=meter(analyser);
      let began, lastSound=-1000, floor=.004;
      const loop=now=>{
        if(id!==token)return;
        began??=now;
        if(now-began>=60000){stop("Mic motion ended after one minute.");return;}
        const {rms}=sample();
        floor+=.025*(Math.min(.02,rms)-floor);
        const strength=Math.min(1,Math.max(0,(rms-Math.max(.009,2*floor))*12));
        if(strength>.04)lastSound=now;
        update(now-lastSound<420?"hearing":"quiet",strength);
        tick=frame(loop);
      };
      tick=frame(loop);
    }catch{
      if(id===token)stop("Microphone unavailable. Check this app’s microphone permission.");
    }
  }
  return {start,stop,get active(){return active;}};
}
