// CALM-HOME-1: the orb you talk to, on every device: a large globe of light with
// "clouds of gold sparkle and white and blue waves flowing through it" (owner,
// 2026-12-23). A white-gold one and one in Athena's own colors were tried the same
// night, and a more golden one with layers on strong graphics cards; "To be honest
// I like the original orb the most", with a picture of this one. Don't change its
// look without asking. At rest it is exactly that one; the shapes for listening, thinking
// and speaking came with ORB-STATES-1. It is drawn from the same state as the rest of her, so it rests,
// gathers when she listens, churns when she thinks and moves with her voice.
// One small canvas and no picture files, light enough for a phone.

import { breath, burning, kindle } from "./kindle.mjs";

/** The share of the canvas the globe fills. The rest is its light. */
export const ORB = Object.freeze({ share: .62, most: 1100, phone: 720, large: 1440, grain: 256 });

const VERTEX = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}`;
const fragment = inside => `#version 300 es
precision highp float;
in vec2 q;out vec4 paint;uniform sampler2D grain;uniform float time,energy,heat,sound,stir,ward,ripple,swirl,fault;uniform vec3 tint,hand,poke;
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
  // A quiet microphone still has a visible inward tide. Speech travels out
  // from a warm source. The two shapes also read with the clock stopped.
  float az=atan(e.y,e.x+1e-6);
  float tide=.5+.5*cos(15.*d+time*3.6+.22*sin(az*3.));
  c+=in_*SKY*(.36+sound*.38)*pow(tide,8.)*smoothstep(.12,.48,d)*z;
  c+=in_*PALE*.38*exp(-abs(d-.69)*55.);
  float wave=.5+.5*cos(19.*d-time*5.2);
  c+=out_*(GOLD*.72*exp(-d*d*14.)+PALE*pow(wave,8.)*(.18+.42*sound))*z;
  // Three amber threads curl into the current as she thinks.
  float coil=.5+.5*cos(3.*az+13.*d-time*2.1);
  c+=swirl*GOLD*pow(coil,12.)*smoothstep(.03,.19,d)*z*(.32+.52*d);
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
 c+=tint*ward*exp(-((r-R-.05)*60.)*((r-R-.05)*60.))*(.75+.25*sin(angle*3.-time*1.4));
 // Break the light up a little, or a wide dark glow shows its steps.
 c+=(hash(gl_FragCoord.xy)-.5)/255.*step(.002,c.b);c=max(c,0.);
 a=max(a,clamp(max(c.r,max(c.g,c.b)),0.,1.));
 paint=vec4(c,a);
}`;

const INSIDE = `
  // Seen through a ball, so it swells in the middle and closes at the edge.
  vec2 u=e*(.62+.38*(1.-z))/(.42+.58*z)*.62;
  // Listening draws everything inward; her voice pushes it out in time. Only this
  // follows each sound (stir). Light takes the slow measure, or the orb flickers.
  u*=1.+in_*(.16+.22*stir)-out_*stir*.13*(1.-d);
  float turn=t*.045+swirl*(1.-d)*1.1*sin(time*.6);u=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*u;
  // ORB-TOUCH-1: a hand near the glass. The water leans toward it and turns round it, and a
  // press sends one wave out from there. With no hand near, hand.z is 0 and nothing changes.
  vec2 to=e-hand.xy,from=e-poke.xy;float close=hand.z*exp(-dot(to,to)*5.5),far_=length(from),crest=(far_-poke.z*1.25)*6.5;
  float ring=step(0.,poke.z)*exp(-crest*crest)*exp(-max(0.,poke.z)*1.7);
  u+=(vec2(-to.y,to.x)*.95-to*.25)*close+from/max(far_,.04)*ring*.20;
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
  float body=g.a*.68+k.b*.32+close*(.10+.16*k.r),cloud=smoothstep(.50,.72,body+.06*(1.-d)),core=smoothstep(.60,.82,body);
  vec3 smoke=mix(vec3(.92,.50,.10),vec3(1.,.82,.44),core*.8+.35*k.r);
  c=mix(c,c*.35+smoke*(.52+.85*core+.34*k.g),cloud*.80*(1.-.6*fault));
  cloud=min(1.,cloud+close*.55);
  float dust=.9*specks(u*34.+m*.8,cloud,70.)+.8*specks(u*62.+s*1.1+7.,cloud,46.)+1.7*specks(u*15.+m*.5+3.,cloud*.8,330.);
  c+=mix(GOLD,vec3(1.,.95,.80),.35)*dust*1.55*(.35+.65*z)*(1.+.8*energy+out_*sound)*(1.-.8*fault);
  c+=mix(SKY,GOLD,.35)*.20*close*z+mix(SKY,PALE,.6)*ring*.75*z;`;
const FRAGMENT = fragment(INSIDE);

/** Soft noise that repeats at its edges, four kinds in one small picture. */
export function grainPixels(size = ORB.grain) {
  const pixels = new Uint8Array(size * size * 4);
  for (let channel = 0; channel < 4; channel++) grainKind(pixels, size, channel);
  return pixels;
}
let grain = null;
/** The same, one kind at a time with a breath between, so the home screen can be used meanwhile. Made once for the orb and the night. */
export const grainSoon = () => grain ??= (async () => {
  const pixels = new Uint8Array(ORB.grain * ORB.grain * 4);
  for (let channel = 0; channel < 4; channel++) { await breath(); grainKind(pixels, ORB.grain, channel); }
  return pixels;
})();
function grainKind(pixels, size, channel) {
  const mix = (a, b, share) => a + (b - a) * share;
  const sum = new Float32Array(size * size);
  let low = Infinity, high = -Infinity;
  for (let octave = 0, cells = 4, weight = 1; octave < 5; octave++, cells *= 2, weight *= .48) {
    let seed = 97 + channel * 131 + octave * 17;
    const values = Float32Array.from({ length: cells * cells }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    // Each line of values is spread over the width once. Working both ways out for every
    // point held the first picture back for a fifth of a second on a phone.
    const lines = new Float64Array(cells * size);
    for (let x = 0; x < size; x++) {
      const u = x / size * cells, i = Math.floor(u), fx = (u - i) ** 2 * (3 - 2 * (u - i)), right = (i + 1) % cells;
      for (let j = 0; j < cells; j++) lines[j * size + x] = mix(values[j * cells + i], values[j * cells + right], fx);
    }
    for (let y = 0; y < size; y++) {
      const v = y / size * cells, j = Math.floor(v), fy = (v - j) ** 2 * (3 - 2 * (v - j)), above = j * size, below = (j + 1) % cells * size;
      for (let x = 0; x < size; x++) sum[y * size + x] += weight * mix(lines[above + x], lines[below + x], fy);
    }
  }
  for (const value of sum) { low = Math.min(low, value); high = Math.max(high, value); }
  sum.forEach((value, at) => { pixels[at * 4 + channel] = Math.round((value - low) / (high - low) * 255); });
}

function loadGrain(gl, pixels) {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ORB.grain, ORB.grain, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}

/** No hand near, and a wave that never began. */
const AWAY = Object.freeze([0, 0, 0]), STILL = Object.freeze([0, 0, -1]);
/** Null without WebGL 2; CSS then shows a still orb. */
export function createOrb(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  let lost = false, tell = null;
  canvas.addEventListener("webglcontextlost", () => { lost = true; canvas.hidden = true; });
  const program = kindle(gl, VERTEX, FRAGMENT, "p");
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const learn = program => {
    const at = name => gl.getUniformLocation(program, name);
    return { program, scalars: ["sound", "stir", "ward", "ripple", "swirl", "fault", "heat"].map(name => [name, at(name)]), time: at("time"), energy: at("energy"), tint: at("tint"), hand: at("hand"), poke: at("poke") };
  };
  const ready = burning(gl, [program]).then(grainSoon).then(pixels => { loadGrain(gl, pixels); tell = learn(program); }).catch(() => { lost = true; canvas.hidden = true; });
  return {
    canvas,
    ready,
    /** What the graphics card calls itself, to choose how much to draw. */
    card: String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ""),
    get lost() { return lost; },
    draw({ size, seconds, level, color, sharpness = 1, large = false, phone = false, hand = AWAY, poke = STILL, ...values }) {
      if (lost || !tell) return;
      const pixels = Math.min(phone ? ORB.phone : large ? ORB.large : ORB.most, Math.round(size * Math.min(2, globalThis.devicePixelRatio || 1) * sharpness));
      if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
      gl.viewport(0, 0, pixels, pixels);
      gl.useProgram(tell.program);
      gl.uniform1f(tell.time, seconds);
      gl.uniform1f(tell.energy, level);
      for (const [name, slot] of tell.scalars) gl.uniform1f(slot, values[name] ?? (name === "stir" ? values.sound : 0));
      gl.uniform3fv(tell.tint, color); gl.uniform3fv(tell.hand, hand); gl.uniform3fv(tell.poke, poke);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
