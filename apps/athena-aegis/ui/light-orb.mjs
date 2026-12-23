// CALM-HOME-1: the orb you talk to, on every device: a large globe of light with
// "clouds of gold sparkle and white and blue waves flowing through it" (owner,
// 2026-12-23). A white-gold one and one in Athena's own colors were tried the same
// night; "To be honest I like the original orb the most". Don't change its look
// without asking. It is drawn from the same state as the rest of her, so it rests,
// gathers when she listens, churns when she thinks and moves with her voice.
// One small canvas and no picture files, light enough for a phone.

import { burning, kindle } from "./kindle.mjs";

/** The share of the canvas the globe fills. The rest is its light. */
export const ORB = Object.freeze({ share: .62, most: 1100, phone: 720, deep: 1440, grain: 256 });

const VERTEX = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}`;
// Two ways to draw the inside. FLAT folds two waves over each other and runs
// on anything. DEEP looks through the ball in steps, so its clouds and waves
// stand behind one another; only a strong graphics card gets it (pace.mjs).
const fragment = inside => `#version 300 es
precision highp float;
in vec2 q;out vec4 paint;uniform sampler2D grain;uniform float time,energy,heat,sound,ward,ripple,swirl,fault;uniform vec3 tint;
const float R=${ORB.share.toFixed(2)};
const vec3 DEEP_=vec3(.006,.045,.20),BLUE=vec3(.05,.36,1.),SKY=vec3(.30,.78,1.),PALE=vec3(.90,.97,1.),GOLD=vec3(1.,.70,.25);
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
// Specks of gold: one to a cell, each with its own twinkle, only where the cloud is.
float specks(vec2 u,float cloud,float size){
 vec2 cell=floor(u),f=fract(u)-.5;float a=hash(cell),b=hash(cell+41.7);
 vec2 d=f-(vec2(a,b)-.5)*.62;float on=step(.93-cloud*.72,hash(cell+9.1));
 float blink=.25+.75*pow(.5+.5*sin(time*(.8+2.2*a)+b*40.),3.);
 return on*blink*(exp(-dot(d,d)*size)+.22*exp(-dot(d,d)*size*.10));}
void main(){
 float r=length(q);vec3 c=vec3(0.);float a=0.,in_=max(0.,-ripple),out_=max(0.,ripple);
 float power=1.+.9*energy,t=time*.55+heat*1.6;
 if(r<R){
  vec2 e=q/R;float d=r/R,z=sqrt(max(0.,1.-d*d));
  ${inside}
  // A ball of glass holds it: darker toward the edge, a bright rim, one soft light.
  c*=.46+.62*smoothstep(0.,.72,z);
  float rim=pow(1.-z,2.6);c+=mix(SKY,tint,.30)*rim*(1.15+.6*energy);c+=PALE*pow(1.-z,8.)*.55;
  vec2 l=e-vec2(-.36,.52);l=mat2(.82,.57,-.57,.82)*l;c+=PALE*exp(-dot(l*vec2(3.2,7.5),l*vec2(3.2,7.5)))*.20;
  // Her voice crosses it in rings from the middle.
  c+=PALE*pow(.5+.5*sin(d*24.-sign(ripple)*time*7.),9.)*abs(ripple)*sound*.30*z;
  c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.55,.62,.75),fault*.75);
  // Light is squeezed at the top instead of cut off there, so a bright fold of
  // gold stays gold and keeps its shape.
  float top=max(c.r,max(c.g,c.b)),lit=top/(1.+.30*top);if(lit>.84)lit=.84+.36*(1.-exp((.84-lit)/.36));
  c*=lit/max(top,1e-4);
  a=smoothstep(R,R-max(.005,fwidth(r)*1.5),r);c*=a;
 }
 float d=max(0.,r-R),angle=atan(q.y,q.x),far=smoothstep(1.,.72,r);
 // The glow takes over exactly where the ball fades, or a small orb gets a dark hairline.
 float edge=1.-a;
 float breath=1.+.10*sin(time*.9)+energy*.7+sound*abs(ripple)*.8;
 float glow=exp(-d*48.)*.80+exp(-d*13.)*.34*breath+exp(-d*5.2)*.17*breath;
 c+=mix(SKY,tint,.35)*glow*edge*far*(1.-.65*fault);
 c+=tint*ward*exp(-pow((r-R-.05)*60.,2.))*(.75+.25*sin(angle*3.-time*1.4));
 // Break the light up a little, or a wide dark glow shows its steps.
 c+=(hash(gl_FragCoord.xy)-.5)/255.*step(.002,c.b);c=max(c,0.);
 a=max(a,clamp(max(c.r,max(c.g,c.b)),0.,1.));
 paint=vec4(c,a);
}`;

const FLAT = `
  // Seen through a ball, so it swells in the middle and closes at the edge.
  vec2 u=e*(.62+.38*(1.-z))/(.42+.58*z)*.62;
  // Listening draws everything inward; her voice pushes it out in time.
  u*=1.+in_*(.16+.22*sound)-out_*sound*.13*(1.-d);
  float turn=t*.045+swirl*(1.-d)*1.1*sin(time*.6);u=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*u;
  // The waves: water folded over itself again and again, so nothing in it is ever sharp or still.
  vec2 s=u*2.5+vec2(1.7,-.6),m=u*2.1+vec2(-3.1,4.2);
  for(int i=1;i<5;i++){float k=float(i);
   s+=vec2(cos(k*1.15*s.y+t*.21+k*1.9),sin(k*1.05*s.x-t*.17+k))*.74/k;
   m+=vec2(sin(k*.95*m.y-t*.15+k*2.3),cos(k*1.20*m.x+t*.19+k*.7))*.70/k;}
  float back=s.x+s.y*.6,front=m.y*1.1-m.x*.5,beat=1.+out_*sound*.35;
  float b1=.5+.5*sin(back*2.3),b2=.5+.5*sin(front*2.6+back*.4),crest1=pow(b1,7.),crest2=pow(b2,9.);
  // The folds shine along one side, as silk does.
  float sheen=pow(max(0.,sin(front*2.6+back*.4+.9)),3.);
  c=mix(DEEP_,BLUE*.55,b1*.8+.12*z);
  c+=BLUE*crest1*.75*power+mix(BLUE,SKY,.75)*sheen*.55*power;
  c+=PALE*(crest2*1.05+pow(b1,20.)*.65)*beat*power;
  // Fine threads that run along the waves.
  c+=SKY*pow(.5+.5*sin(front*15.+back*3.),10.)*(.10+.30*sheen);
  // The gold: soft clouds carried by the waves, and sparkle inside them.
  vec2 o=u*.42+(s-u*2.5)*.030+vec2(t*.010,t*.006);
  vec4 g=texture(grain,o),k=texture(grain,o*2.1+g.rg*.22-t*.006);
  float body=g.a*.68+k.b*.32,cloud=smoothstep(.50,.72,body+.06*(1.-d)),core=smoothstep(.60,.82,body);
  vec3 smoke=mix(vec3(.92,.50,.10),vec3(1.,.82,.44),core*.8+.35*k.r);
  c=mix(c,c*.35+smoke*(.52+.85*core+.34*k.g),cloud*.80*(1.-.6*fault));
  float dust=.9*specks(u*34.+m*.8,cloud,70.)+.8*specks(u*62.+s*1.1+7.,cloud,46.)+1.7*specks(u*15.+m*.5+3.,cloud*.8,330.);
  c+=mix(GOLD,vec3(1.,.95,.80),.35)*dust*1.55*(.35+.65*z)*(1.+.8*energy+out_*sound)*(1.-.8*fault);`;
const DEEP = `
  // The glass bends each line of sight. Three veils of silk hang one behind
  // the other in it, and the gold is a true cloud drifting between them.
  float turn=t*.045+swirl*(1.-d)*1.1*sin(time*.6),draw_=1.+in_*(.16+.22*sound)-out_*sound*.13*(1.-d),beat=1.+out_*sound*.35;
  mat2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  vec2 ball=e*(.62+.38*(1.-z))/(.42+.58*z)*.62*draw_,sway=vec2(sin(time*.13),cos(time*.097))*.16,look=e*.34+sway;
  float hush=hash(gl_FragCoord.xy*.71);
  c=mix(DEEP_*.8,BLUE*.30,smoothstep(.1,1.,z)*.8);
  for(int i=0;i<3;i++){
   float far_=1.-float(i)*.5,close=1.-far_;                   // from the back veil to the front one
   vec2 u=spin*(ball*(1.+.34*far_)-look*far_*.55);
   vec2 s=u*2.5+vec2(1.7+far_*2.6,-.6),m=u*2.1+vec2(-3.1,4.2-far_*3.4);
   for(int k=1;k<5;k++){float j=float(k);
    s+=vec2(cos(j*1.15*s.y+t*.21+j*1.9),sin(j*1.05*s.x-t*.17+j))*.74/j;
    m+=vec2(sin(j*.95*m.y-t*.15+j*2.3),cos(j*1.20*m.x+t*.19+j*.7))*.70/j;}
   // The cloud in front of this veil's back: stepped through, with its own shade.
   for(int k=0;k<5;k++){
    float at=far_-(float(k)+hush)*.1;
    vec2 v=spin*(ball*(1.+.34*at)-look*at*.55),o=v*.42+(s-u*2.5)*.030+t*vec2(.010,.006)+at*vec2(.05,-.03);
    vec4 g=texture(grain,o),h=texture(grain,o*2.1+g.rg*.22-t*.006);
    float body=g.a*.68+h.b*.32,cloud=smoothstep(.49,.67,body),core=smoothstep(.60,.80,body);
    float shade=clamp(1.+(body-texture(grain,o+vec2(.010,.022)).a*.68-h.b*.32)*6.,.45,1.7);
    vec3 smoke=mix(vec3(.92,.48,.09),vec3(1.,.76,.32),core*.8+.35*h.r)*(.42+.95*core)*shade;
    float thick=cloud*(1.-.6*fault)*.30;
    c=mix(c,smoke*1.25,thick);
   }
   float back=s.x+s.y*.6,fold=(m.y*1.1-m.x*.5)*2.6+back*.4,one=.5+.5*sin(back*2.3),two=.5+.5*sin(fold);
   float crest=pow(two,11.),sheen=pow(max(0.,sin(fold+.9)),4.),bright=.42+.40*close,body_=sheen*.34+crest*.30+pow(one,7.)*.22;
   vec3 silk=BLUE*pow(one,7.)*.8+mix(BLUE,SKY,.72)*sheen*.62+PALE*(crest*.78+pow(one,26.)*.5)*beat+SKY*pow(.5+.5*sin(fold*5.6+back*3.),10.)*(.08+.32*sheen);
   c=c*(1.-body_*.75)+silk*bright*power*.92;
   // Sparkle hangs in front of each veil, finer the further it is.
   vec2 q_=u*(17.+13.*far_)+m*.35+far_*9.;
   float gold=smoothstep(.40,.62,texture(grain,u*.42+(s-u*2.5)*.030+t*vec2(.010,.006)).a);
   float dust=1.9*specks(q_,gold*.95,300.)+1.1*specks(q_*2.3+5.,gold*1.1,60.);
   c+=mix(GOLD,vec3(1.,.95,.80),.40)*dust*(.55+.75*close)*(.35+.65*z)*(1.+.8*energy+out_*sound)*(1.-.8*fault);
  }`;
const FRAGMENT = fragment(FLAT), FINE = fragment(DEEP);

/** Soft noise that repeats at its edges, four kinds in one small picture. */
export function grainPixels(size = ORB.grain) {
  const pixels = new Uint8Array(size * size * 4);
  const mix = (a, b, share) => a + (b - a) * share;
  for (let channel = 0; channel < 4; channel++) {
    const sum = new Float32Array(size * size);
    let low = Infinity, high = -Infinity;
    for (let octave = 0, cells = 4, weight = 1; octave < 5; octave++, cells *= 2, weight *= .48) {
      let seed = 97 + channel * 131 + octave * 17;
      const values = Float32Array.from({ length: cells * cells }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let y = 0; y < size; y++) {
        const v = y / size * cells, j = Math.floor(v), fy = (v - j) ** 2 * (3 - 2 * (v - j)), below = (j + 1) % cells;
        for (let x = 0; x < size; x++) {
          const u = x / size * cells, i = Math.floor(u), fx = (u - i) ** 2 * (3 - 2 * (u - i)), right = (i + 1) % cells;
          sum[y * size + x] += weight * mix(mix(values[j * cells + i], values[j * cells + right], fx),
            mix(values[below * cells + i], values[below * cells + right], fx), fy);
        }
      }
    }
    for (const value of sum) { low = Math.min(low, value); high = Math.max(high, value); }
    sum.forEach((value, at) => { pixels[at * 4 + channel] = Math.round((value - low) / (high - low) * 255); });
  }
  return pixels;
}

function loadGrain(gl) {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ORB.grain, ORB.grain, 0, gl.RGBA, gl.UNSIGNED_BYTE, grainPixels());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}

/** Null without WebGL 2; CSS then shows a still orb. */
export function createOrb(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  let lost = false, flat = null, fine = null, asked = false;
  canvas.addEventListener("webglcontextlost", () => { lost = true; canvas.hidden = true; });
  loadGrain(gl);
  const flatly = kindle(gl, VERTEX, FRAGMENT, "p");
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const learn = program => {
    const at = name => gl.getUniformLocation(program, name);
    return { program, scalars: ["sound", "ward", "ripple", "swirl", "fault", "heat"].map(name => [name, at(name)]), time: at("time"), energy: at("energy"), tint: at("tint") };
  };
  const ready = burning(gl, [flatly]).then(() => { flat = learn(flatly); }).catch(() => { lost = true; canvas.hidden = true; });
  /** Built only once a strong card asks for it; until then the flat one is shown. */
  const refine = () => {
    asked = true;
    const program = kindle(gl, VERTEX, FINE, "p");
    return burning(gl, [program]).then(() => { fine = learn(program); }).catch(() => {});
  };
  return {
    canvas,
    ready,
    refine,
    /** What the graphics card calls itself, to choose how much to draw. */
    card: String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ""),
    get lost() { return lost; },
    draw({ size, seconds, level, color, sharpness = 1, deep = false, phone = false, ...values }) {
      if (lost || !flat) return;
      if (deep && !asked) void ready.then(refine);
      const tell = deep && fine || flat;
      const pixels = Math.min(phone ? ORB.phone : tell === fine ? ORB.deep : ORB.most, Math.round(size * Math.min(2, globalThis.devicePixelRatio || 1) * sharpness));
      if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
      gl.viewport(0, 0, pixels, pixels);
      gl.useProgram(tell.program);
      gl.uniform1f(tell.time, seconds);
      gl.uniform1f(tell.energy, level);
      for (const [name, slot] of tell.scalars) gl.uniform1f(slot, values[name]);
      gl.uniform3fv(tell.tint, color);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
