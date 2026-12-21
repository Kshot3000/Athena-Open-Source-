// These coordinates refer to the 1024 x 1536 launch painting. The
// portrait crop is a camera change, so the rig stays in source space.
export function expressionTrack() {
  let gaze=0, pitch=0, turn=0, lift=0, nodAt=-10, previous="idle";
  return {
    reset() { gaze=pitch=turn=lift=0; nodAt=-10; previous="idle"; },
    sample(t,dt,state="idle",side=0,vertical=0) {
      const clamp = x => Number.isFinite(x) ? Math.min(1,Math.max(-1,x)) : 0;
      const approach = (x,y,ms) => x+(y-x)*(1-Math.exp(-dt/ms));
      const engaged = state==="listening" || state==="speaking";
      if(state==="listening" && previous!==state) nodAt=t;
      previous=state;
      const age=t-nodAt;
      const nod=age>=0 && age<.88 ? Math.sin(Math.PI*age/.88)**2 : 0;
      // Hold a fixation, then glance between natural resting points.
      // Eyes arrive first. The neck follows more slowly.
      const beat=Math.floor(t/2.32+.13*Math.sin(t*1.6));
      const rest=[0,-.37,.12,0,.4,-.15,0][beat%7];
      // Brief off-centre fixations break a sustained stare. Keep
      // them independent of the microphone and playback envelopes.
      const beatTime = t + .21*Math.sin(t*1.31);
      const fixation = Math.floor(beatTime / 1.67);
      const glance = beatTime % 1.67 < .51 ? [0,.16,-.09,0,-.18,.11,0,.08][fixation%8] : 0;
      const x=state==="blocked" ? 0 : clamp(side) || (engaged ? glance : rest);
      const y=state==="blocked" ? 0 : clamp(vertical) || (state==="thinking" ? -.54 : engaged ? Math.abs(glance)*.65 : Math.abs(rest)*.43);
      gaze=approach(gaze,x,78);
      pitch=approach(pitch,y,108);
      turn=approach(turn,engaged && !clamp(side) ? 0 : x,445);
      lift=approach(lift,engaged ? 1 : 0,325);
      // The owl closes its eyes on its own, independently of Athena.
      const phase=(t+3.21+.15*Math.sin((t-3.375)*.82))%6.47;
      const owlLid=phase<.23 ? Math.sin(Math.PI*phase/.23)**2 : 0;
      return {gaze,pitch,turn,lift,nod,owlLid};
    }
  };
}

// Local pointer coordinates only. Touch scrolling never steers the gaze.
export function pointerAim(stage) {
  const at={x:0,y:0};
  function move(event) {
    if (event.pointerType==="touch") return;
    const r=stage.getBoundingClientRect();
    if(!r.width || !r.height) return;
    at.x=2*(event.clientX-r.left)/r.width-1;
    at.y=2*(event.clientY-r.top)/r.height-1;
  }
  function reset(){ at.x=at.y=0; }
  stage.addEventListener("pointermove",move,{passive:true});
  stage.addEventListener("pointerleave",reset);
  return {at,reset,stop(){
    stage.removeEventListener("pointermove",move);
    stage.removeEventListener("pointerleave",reset);
  }};
}

export const faceShader = `
uniform float gaze,pitch,turn,lift,nod,owlLid;
const vec2 art=vec2(1024.,1536.);
float oval(vec2 p, vec2 r) {
 vec2 d=p/r;
 return 1.-smoothstep(.48,1.,dot(d,d));
}
vec2 pivot(vec2 d,float a){
 float co=cos(a),si=sin(a);
 return vec2(co*d.x-si*d.y,si*d.x+co*d.y);
}
// Reproject the raised planes of the face with a rounded cheek surface
// and a shorter central ridge for the nose. Keep the crown rigid.
vec2 portraitPose(vec2 coord,float inhale,float roll,float swivel,float time) {
 vec2 p=coord*art;
 float shoulder=1.-smoothstep(285.,495.,p.y);
 p.y+=shoulder*(1.9*inhale+2.3*lift);
 float bird=1.-smoothstep(425.,445.,p.x);
 float headMask=(1.-smoothstep(230.,301.,p.y))*(1.-bird*smoothstep(154.,184.,p.y));
 vec2 pivotPt=vec2(516.,274.);
 vec2 r=pivotPt+pivot(p-pivotPt,-roll);
 r.y-=nod*3.7;
 r.x-=turn*2.8;
 p=mix(p,r,headMask);
 vec2 d=p-vec2(516.,166.);
 float cheek=oval(d,vec2(60.,77.));
 float bridge=oval(d-vec2(0.,5.),vec2(18.,32.));
 p.x-=turn*(3.3*cheek+1.7*bridge);
 p.y-=(nod+.21*pitch)*(2.2*cheek+.8*bridge);
 float hair=oval(d,vec2(106.,103.))*(1.-oval(d,vec2(74.,91.)));
 p.x+=hair*1.35*sin(time*1.17+p.y*.052)*(1.-bird);
 // Feather the joint under the owl's face, away from its eyes and ears.
 float owlMask=(1.-smoothstep(428.,444.,p.x))*smoothstep(157.,184.,p.y)*(1.-smoothstep(239.,269.,p.y));
 vec2 owlBase=vec2(388.,245.);
 vec2 owlLocal=pivot(p-owlBase,-swivel);
 owlLocal.y+=1.1*sin(time*1.87)+.8*inhale;
 p=mix(p,owlBase+owlLocal,owlMask);
 return p/art;
}

vec2 followEyes(vec2 coord) {
 vec2 p=coord*art;
 vec2 e=p-vec2(p.x<516.?491.5:540.5,153.5);
 float iris=oval(e,vec2(10.,4.6));
 p-=vec2(2.15*gaze,1.1*pitch)*iris;
 p.y+=(1.05*lift+.55*nod)*oval(e+vec2(0.,12.),vec2(20.,6.5));
 // Lift the cheek and the outer corners in an attentive expression.
 vec2 corner=vec2(abs(p.x-516.5)-15.,p.y-201.);
 p.y+=1.65*lift*oval(corner,vec2(12.,10.));
 return p/art;
}

// Paint the descending eyelid between the two actual canthi. The
// crease and lash move as one edge. No eyebrow pixels cross the iris.
vec3 finishFace(vec3 rgb,vec2 coord,float closure,float time) {
 vec2 p=coord*art;
 vec2 e=p-vec2(p.x<516.?491.5:540.5,153.5);
 if(abs(e.x)<15. && abs(e.y)<8.) {
   float u=e.x/13.2;
   float shape=max(0.,1.-u*u);
   float top=2.-6.7*shape;
   float base=2.+2.7*shape;
   float line=mix(top,base,closure);
   float cover=smoothstep(top-2.6,top+.65,e.y)*(1.-smoothstep(line-.8,line+.55,e.y));
   float width=1.-smoothstep(.69,1.,abs(u));
   vec3 skin=texture2D(tex,vec2(p.x,146.)/art).rgb;
   rgb=mix(rgb,skin*(1.-.16*shape),cover*width*smoothstep(0.,.18,closure));
   float lash=1.-smoothstep(.3,1.45,abs(e.y-line));
   rgb=mix(rgb,vec3(.13,.095,.085),lash*width*closure*.92);
   vec2 shine=e-vec2(gaze*2.15-1.1,pitch*1.1-1.35);
   rgb+=vec3(.44,.66,.78)*exp(-dot(shine,shine)*1.25)*(1.-closure);
 }
 vec2 o=p-vec2(p.x<388.?374.5:402.5,224.8);
 if(abs(o.x)<8. && abs(o.y)<8.){
   float disc=1.-smoothstep(4.,6.,length(o));
   // Two curved shutters meet along a bronze seam.
   float arc=o.y+.075*o.x*o.x;
   float upper=owlLid*7.4-6.;
   float lower=7.-owlLid*5.6;
   float lid=1.-smoothstep(upper-.5,upper+.5,arc)*(1.-smoothstep(lower-.5,lower+.5,arc));
   vec3 enamel=mix(vec3(.9,.83,.69),vec3(.51,.36,.19),smoothstep(-4.,1.,arc));
   enamel+=.22*smoothstep(lower,lower+1.,arc);
   float seam=1.-smoothstep(.27,1.13,abs(arc-upper));
   enamel=mix(enamel,vec3(.17,.10,.045),seam);
   rgb=mix(rgb,enamel,disc*max(lid,seam)*smoothstep(0.,.18,owlLid));
   rgb+=vec3(.05,.22,.28)*disc*(1.-owlLid)*(.62+.38*sin(2.1*time));
 }
 // Blue reflected light on the cheek facing the water. Keep the
 // brightness low enough to preserve the marble grain.
 vec2 f=(p-vec2(516.,166.))/vec2(64.,82.);
 float rim=smoothstep(.46,.95,abs(f.x))*(1.-smoothstep(.93,1.16,length(f)));
 rgb+=rim*vec3(.024,.086,.12)*(.66+.34*sin(time*1.28+f.x*2.));
 return rgb;
}
`;
