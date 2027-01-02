/**
 * BODY-1: draws the human body. All pieces share one mesh on the graphics
 * card, and small tables say how each piece looks now: solid, a glassy
 * outline, marked, gone, whether it can be pulled away, and what it is made of.
 * BODY-2: muscles have fibres that run into white tendon, light throws real
 * shadows, the heart beats, the chest breathes, and a round lens cuts through
 * the outer layer. Drawing only: it is told what to show and reports taps.
 * Uses three.js (MIT).
 */
import { pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";
import { grainingOf } from "./body-paths.mjs";
import { inSteps } from "./pieces.mjs";
import { finishing } from "./stage-kit.mjs";
const WIDE = 64, TALL = 40; // room for 2560 pieces
const COLOURS = { skin: "#7fd8ee", muscles: "#8e4238", bones: "#e9dcc0", arteries: "#d8382f", veins: "#3f74c4", nerves: "#eac25c", heart: "#9c3b36", airways: "#9fd0d6", digestion: "#d79a72", kidneys: "#9c4438", glands: "#dcae5a", senses: "#f0eee6", reproduction: "#cf9a84" };
const CLOSER = [[/^(?:left |right )?.*(?:tendon|iliotibial tract|linea alba|aponeurosis|retinaculum)/, "#e4d5bd", "muscles"], [/cartilage|disk|meniscus|ligament|membrane|cricoid|xiphoid/, "#c9d9d6", "bones"], [/tooth$/, "#fbf7ea", "bones"], [/gingiva/, "#d08a80", "bones"], [/liver|hepatovenous/, "#8c3d2e", "digestion"], [/gallbladder|biliary|hepatic duct|cystic duct/, "#7d9a4e", "digestion"], [/pancrea/, "#e2bd78", "digestion"], [/mesentery|mesocolon|mesoappendix/, "#d9b98f", "digestion"], [/colon|rectum|appendix|taenia/, "#c27f62", "digestion"], [/tongue/, "#c4625c", "digestion"], [/valve|leaflet|cusp/, "#f0dcc0", "heart"], [/iris/, "#4f8fb0", "senses"], [/ lens$/, "#141c22", "senses"], [/tarsal plate/, "#d8ae9c", "senses"], [/lacrimal|tendinous ring/, "#cf9586", "senses"], [/external ear/, "#e0b8a2", "senses"], [/spleen/, "#8a3a3c", "glands"], [/ureter|bladder|urethra/, "#d9b08a", "kidneys"]];
const NERVE = /nerve|nerves|branch|ramus|ganglion|chiasm|tract/;
const HOLLOW = /cornea|anterior chamber|vitreous|corona ciliaris|suspensory ligament|lacrimal lake/; // clear in life: they would hide the eye behind them

/** The colour of one piece, with a little difference between neighbours. */
export function colourOf(part) {
  const own = CLOSER.find(([words, , layer]) => layer === part.layer && words.test(part.key)), base = own?.[1] ?? (part.layer === "nerves" && !NERVE.test(part.key) ? "#dcaea0" : COLOURS[part.layer]);
  const shift = 1 + ((part.id * 0.618034) % 1 - 0.5) * (part.layer === "muscles" ? 0.26 : 0.12);
  return [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(base.slice(i, i + 2), 16) * shift))));
}
export const seeThrough = part => HOLLOW.test(part.key);

/** Where a ray first meets the pieces that `open` lets through. `move`
 * gives how far a piece has been pulled out. */
export function rayMeets(body, origin, way, open, move) {
  let best = null; const o = [0, 0, 0], { positions: p, indices } = body;
  for (const part of body.parts) {
    if (!open(part)) continue; const by = move(part); let near = 0, far = best?.far ?? Infinity;
    for (let k = 0; k < 3; k++) { o[k] = origin[k] - by[k]; const a = (part.from[k] - o[k]) / way[k], b = (part.to[k] - o[k]) / way[k]; if (way[k]) { near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b)); } else if (o[k] < part.from[k] || o[k] > part.to[k]) far = -1; }
    if (near > far) continue;
    for (let i = part.start; i < part.start + part.count; i += 3) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const hx = way[1] * vz - way[2] * vy, hy = way[2] * vx - way[0] * vz, hz = way[0] * vy - way[1] * vx, d = ux * hx + uy * hy + uz * hz; if (Math.abs(d) < 1e-14) continue;
      const sx = o[0] - p[a], sy = o[1] - p[a + 1], sz = o[2] - p[a + 2], u = (sx * hx + sy * hy + sz * hz) / d; if (u < 0 || u > 1) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, w = (way[0] * qx + way[1] * qy + way[2] * qz) / d; if (w < 0 || u + w > 1) continue;
      const t = (vx * qx + vy * qy + vz * qz) / d; if (t > 0 && (!best || t < best.far)) best = { id: part.id, far: t };
    }
  }
  return best;
}

/** What a piece is made of, which decides how light meets it. */
export function stuffOf(part) {
  if (part.layer === "bones") return /cartilage|disk|meniscus|ligament|membrane|cricoid|xiphoid/.test(part.key) ? 2 : 0;
  if (part.layer === "muscles") return CLOSER[0][0].test(part.key) ? 2 : 1;
  if (part.layer === "arteries" || part.layer === "veins") return 4;
  return part.layer === "nerves" ? 5 : part.layer === "senses" ? 6 : 3;
}
/** What moves how: 1 muscle, 2 bone, 3 artery, 4 anything soft. */
export const layOf = part => part.key === "diaphragm" ? 4 : part.layer === "muscles" ? 1 : part.layer === "bones" ? 2 : part.layer === "arteries" ? 3 : 4;
/** One heartbeat a second, as at rest, and fifteen breaths a minute. First
 *  the two small chambers squeeze, then the two big ones. */
export function lifeAt(seconds) {
  const beat = seconds % 1, squeeze = (from, long) => { const x = (beat - from) / long; return x > 0 && x < 1 ? Math.sin(Math.PI * x ** 0.7) ** 2 : 0; };
  return { small: squeeze(0, 0.2), big: squeeze(0.16, 0.42), breath: 0.5 - 0.5 * Math.cos(seconds * Math.PI / 2), beats: seconds };
}

const HEART = [0.026, 1.3, 0.024];
// Everything near the heart or in the chest moves by one smooth rule, so
// vessels stay joined to the heart and ribs to the breastbone.
const ALIVE = `uniform vec4 uLife; vec3 alive(vec3 p, float lay, vec3 n, out float beat){
  beat=0.0; float chest=smoothstep(0.98,1.17,p.y)*(1.0-smoothstep(1.36,1.46,p.y))*(1.0-smoothstep(0.145,0.20,abs(p.x)));
  p.z+=uLife.z*0.0085*chest*smoothstep(-0.07,0.07,p.z); p.x+=p.x*uLife.z*0.022*chest;
  if(lay>2.5){ vec3 d=p-vec3(${HEART.join()}); float near=1.0-smoothstep(0.045,0.10,length(d)); p-=d*near*0.16*mix(uLife.y,uLife.x*0.8,smoothstep(-0.004,0.028,d.y));
    p.y-=uLife.z*0.008*exp(-((p.y-1.13)/0.07)*((p.y-1.13)/0.07))*(1.0-smoothstep(0.13,0.18,abs(p.x)));
    if(lay<3.5){ float x=fract(uLife.w-length(d)/1.7-0.2); beat=smoothstep(0.0,0.05,x)*exp(-x*7.0); p+=n*beat*0.0007; } }
  return p; }`;
const PLACED = `
attribute float part; uniform sampler2D uState,uPlace,uColour,uGrain,uEnds; uniform float uApart,uGhost; uniform vec3 uFrom,uSpread;
${ALIVE}
vec3 placed(ivec2 at, float moves, float lay, out float beat){ vec3 p=alive(position,lay,normal,beat); return p+(texelFetch(uPlace,at,0).xyz-uFrom)*uSpread*uApart*moves; }`;
const VERTEX = `${PLACED}
uniform float uHover; varying vec3 vN,vE,vC,vP,vW; varying float vShow,vMark,vY,vBeat; flat varying vec4 vGrain,vEnds; flat varying float vHover;
void main(){
  int id=int(part); ivec2 at=ivec2(id%${WIDE},id/${WIDE}); vec4 s=texelFetch(uState,at,0); vShow=uGhost>0.5?s.g:s.r; vMark=s.b; vec4 tint=texelFetch(uColour,at,0); vC=tint.rgb;
  if(vShow<0.004){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}
  vGrain=texelFetch(uGrain,at,0); vEnds=texelFetch(uEnds,at,0); vHover=abs(part-uHover)<0.5?1.0:0.0;
  vW=placed(at,s.a,vEnds.w,vBeat); vP=position; vY=position.y;
  vec4 e=modelViewMatrix*vec4(vW,1.0); vN=normalMatrix*normal; vE=-e.xyz; gl_Position=projectionMatrix*e;
}`;
const GRAINY = "float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715))));}";
// The lens cuts away muscles, or muscles and bones, inside a circle.
const LENS = "uniform vec4 uLens; bool cut(float lay){ return uLens.w>0.5&&lay<uLens.w+0.5&&distance(gl_FragCoord.xy,uLens.xy)<uLens.z; }";
const SOLID = `
varying vec3 vN,vE,vC,vP,vW; varying float vShow,vMark,vY,vBeat; flat varying vec4 vGrain,vEnds; flat varying float vHover; uniform float uRise,uVoice,uMid,uDeep,uShaded,uShadeSize; uniform mat4 uSun; uniform vec4 uGlow; uniform float uGlowWide; uniform sampler2D uShade;
${GRAINY}
${LENS}
float h31(vec3 p){ p=fract(p*0.3183099+vec3(0.71,0.113,0.419)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n31(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
/* Fades a pattern out before it gets finer than the dots of the screen. */
float seen(float often){ return 1.0-smoothstep(0.25,0.75,often*max(length(dFdx(vP)),length(dFdy(vP)))); }
float lit(vec3 at){
  if(uShaded<0.5) return 1.0; vec3 p=(uSun*vec4(at,1.0)).xyz*0.5+0.5; if(any(lessThan(p,vec3(0.0)))||any(greaterThan(p,vec3(1.0)))) return 1.0;
  float turn=6.2831853*grain(gl_FragCoord.xy),sum=0.0; for(int i=0;i<12;i++){ float a=turn+float(i)*2.3999632; sum+=step(p.z,texture2D(uShade,p.xy+vec2(cos(a),sin(a))*sqrt((float(i)+0.5)/12.0)*uShadeSize).r); } return sum/12.0; }
void main(){
  if(vShow<0.99&&grain(gl_FragCoord.xy)>vShow)discard; if(vY>uRise||cut(vEnds.w))discard;
  vec3 n=normalize(vN),e=normalize(vE); if(!gl_FrontFacing)n=-n; vec3 face=n;
  float stuff=vGrain.w,along=dot(vP,vGrain.xyz),wet=0.0,soft=0.0,bump=0.0; vec3 base=pow(vC,vec3(2.45)),q=vP-vGrain.xyz*along;
  if(stuff>0.5&&stuff<1.5){ // muscle: bundles of fibres that turn into tendon at both ends
    float t=(along-vEnds.x)/max(1e-4,vEnds.y-vEnds.x),far=n31(q*420.0+vGrain.xyz*along*14.0),end=1.0-smoothstep(0.02,0.17,min(t,1.0-t)+(far-0.5)*0.10);
    float a=seen(260.0),b=seen(900.0),big=n31(q*260.0+vGrain.xyz*along*7.0),fine=n31(q*900.0+vGrain.xyz*along*26.0),white=end*vEnds.z;
    bump=(big-0.5)*0.0011*a+(fine-0.5)*0.00035*b; base*=mix(1.0,0.70+0.5*big,a)*mix(1.0,0.84+0.32*fine,b); base=mix(base,vec3(0.72,0.62,0.50)*(0.86+0.22*fine),white*0.86); wet=0.34; soft=1.0-white*0.6;
  } else if(stuff<0.5){ float a=seen(140.0),b=seen(1300.0),big=n31(vP*140.0),fine=n31(vP*1300.0); base*=mix(1.0,0.86+0.24*big,a); base=mix(base,base*vec3(1.0,0.90,0.74),0.5*smoothstep(0.45,0.8,big)*a); bump=(fine-0.5)*0.00022*b; wet=0.12; soft=0.25; }
  else if(stuff<2.5){ float b=seen(700.0); bump=(n31(q*700.0+vGrain.xyz*along*24.0)-0.5)*0.0003*b; wet=0.4; soft=0.3; }
  else if(stuff<3.5){ float a=seen(90.0),b=seen(800.0),big=n31(vP*90.0),fine=n31(vP*800.0); base*=mix(1.0,0.80+0.36*big,a)*mix(1.0,0.90+0.2*fine,b); bump=(big-0.5)*0.00030*a+(fine-0.5)*0.00010*b; wet=1.0; soft=1.0; }
  else if(stuff<4.5){ wet=0.7; soft=0.7; }
  else if(stuff<5.5){ float b=seen(500.0); base*=mix(1.0,0.86+0.26*n31(vP*500.0),b); wet=0.6; soft=0.9; }
  else { wet=0.9; soft=0.3; }
  vec3 dx=dFdx(-vE),dy=dFdy(-vE),r1=cross(dy,n),r2=cross(n,dx); float det=dot(dx,r1); n=normalize(abs(det)*n-sign(det)*(dFdx(bump)*r1+dFdy(bump)*r2));
  base=mix(base,vec3(1.0,0.50,0.09),vMark*0.62);
  vec3 sun=normalize(vec3(-0.45,0.62,0.72)),h=normalize(e+sun); float shade=lit(vW),nl=dot(n,sun),look=max(0.0,dot(n,e));
  // Flesh lets a little red light through where the lamp only grazes it.
  vec3 wrap=mix(vec3(0.04),vec3(0.34,0.13,0.09),soft),key=clamp((vec3(nl)+wrap)/((1.0+wrap)*(1.0+wrap)),0.0,1.0)*mix(vec3(0.05)+wrap*0.35,vec3(1.0),shade);
  float fill=max(0.0,dot(n,normalize(vec3(0.75,0.05,0.45)))),sky=0.5+0.5*n.y,deep=1.0-0.34*clamp((length(vE)-uMid)/uDeep,0.0,1.0),fold=mix(0.5,1.0,smoothstep(0.0,0.7,look));
  vec3 c=base*(key*vec3(1.75,1.60,1.40)+fill*vec3(0.16,0.26,0.36)+mix(vec3(0.09,0.08,0.09),vec3(0.24,0.30,0.38),sky))*deep*fold;
  // A wet skin mirrors the lamp sharply and a tall window beside it.
  vec3 r=reflect(-e,n); float edge=0.04+0.96*pow(1.0-look,5.0),window=smoothstep(0.30,0.42,r.x)*(1.0-smoothstep(0.62,0.80,r.x))*smoothstep(-0.25,0.05,r.y)*(1.0-smoothstep(0.45,0.75,r.y))*step(0.0,r.z);
  c+=wet*deep*(pow(max(0.0,dot(n,h)),90.0)*vec3(1.1,1.0,0.88)*shade+pow(max(0.0,dot(n,h)),16.0)*vec3(0.10,0.09,0.075)*shade+window*vec3(0.16,0.25,0.33)*(edge*4.0+0.08));
  float rim=pow(1.0-max(0.0,dot(face,e)),3.4); c+=rim*vec3(0.05,0.36,0.50)*(0.8+uVoice*2.0)*deep;
  c+=vMark*(rim*vec3(3.2,1.7,0.4)+base*0.35)+vHover*(base*0.55+rim*vec3(0.5,1.3,1.6)+vec3(0.015,0.03,0.036)); c+=vBeat*vec3(1.7,0.16,0.08);
  vec3 g=vW-uGlow.xyz; float close=uGlow.w*exp(-dot(g,g)/uGlowWide); c+=close*(min(base,vec3(0.45))*vec3(4.2,2.6,1.1)+vec3(0.34,0.17,0.04));
  if(uLens.w>0.5&&vEnds.w<uLens.w+0.5) c+=vec3(0.35,1.05,1.35)*exp(-(distance(gl_FragCoord.xy,uLens.xy)-uLens.z)*0.35);
  c+=vec3(0.4,1.6,2.0)*smoothstep(0.035,0.0,uRise-vY)*step(uRise,1.9); gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const GLASS = `
varying vec3 vN,vE,vC,vP; varying float vShow,vMark,vY; uniform float uRise,uVoice;
void main(){
  if(vY>uRise+0.02)discard; float rim=pow(1.0-abs(dot(normalize(vN),normalize(vE))),2.6);
  // The outline stays plain between the legs, like a figure in a school book.
  vec3 plain=(vP-vec3(0.0,0.80,0.075))/vec3(0.044,0.078,0.062); rim*=smoothstep(0.75,1.25,length(plain));
  gl_FragColor=vec4(mix(pow(vC,vec3(2.2)),vec3(0.16,0.72,0.95),0.7)*(1.25+uVoice*0.8),(rim*0.5+0.012*smoothstep(0.75,1.25,length(plain)))*vShow);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// How far the lamp reaches: only depth is kept.
const CAST_V = `${PLACED}
uniform vec2 uSkip; varying float vShow,vY; void main(){ int id=int(part); ivec2 at=ivec2(id%${WIDE},id/${WIDE}); vec4 s=texelFetch(uState,at,0); float lay=texelFetch(uEnds,at,0).w,beat; vShow=s.r; vY=position.y; if(s.r<0.3||lay<uSkip.x+0.5&&uSkip.x>0.5){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; } gl_Position=projectionMatrix*viewMatrix*vec4(placed(at,s.a,lay,beat),1.0); }`;
const CAST_F = `varying float vShow,vY; uniform float uRise; ${GRAINY} void main(){ if(vY>uRise||grain(gl_FragCoord.xy)>vShow)discard; gl_FragColor=vec4(1.0); }`;
const NIGHT_V = "varying vec2 vAt; void main(){ vAt=position.xy; gl_Position=vec4(position.xy,1.0,1.0); }";
const NIGHT_F = `varying vec2 vAt; uniform vec2 uHalo; uniform float uWide; ${GRAINY}
void main(){ vec2 d=(vAt-uHalo)*vec2(uWide,1.0); float r=length(d*vec2(1.0,0.72)); vec3 c=mix(vec3(0.0022,0.0062,0.0190),vec3(0.0055,0.024,0.078),exp(-r*r*1.55)); c+=vec3(0.004,0.017,0.052)*exp(-r*r*7.0); c*=1.0-0.35*smoothstep(0.7,1.9,length(d)); c+=(grain(gl_FragCoord.xy)-0.5)/900.0; gl_FragColor=vec4(max(c,0.0),1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const FLOOR_V = "varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0); }";
const FLOOR_F = `varying vec3 vW; uniform float uOn,uShaded,uShadeSize; uniform mat4 uSun; uniform sampler2D uShade; ${GRAINY} float fh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float fn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); } float cloudy(vec2 p){ return fn(p)*0.55+fn(p*2.1+3.7)*0.30+fn(p*4.3+9.1)*0.15; }
void main(){ float r=length(vW.xz-vec2(0.0,0.0)),pool=exp(-r*r*5.0); vec3 p=(uSun*vec4(vW,1.0)).xyz*0.5+0.5; float lit=1.0;
  if(uShaded>0.5&&all(greaterThan(p,vec3(0.0)))&&all(lessThan(p,vec3(1.0)))){ float turn=6.2831853*grain(gl_FragCoord.xy),sum=0.0; for(int i=0;i<16;i++){ float a=turn+float(i)*2.3999632; sum+=step(p.z,texture2D(uShade,p.xy+vec2(cos(a),sin(a))*sqrt((float(i)+0.5)/16.0)*uShadeSize*3.0).r); } lit=sum/16.0; }
  vec2 from=vec2((abs(vW.x)-0.085)/0.05,vW.z/0.11); float foot=exp(-dot(from,from)); // STAND-1: one stands on a round of pale marble with two lines of gold, in a pool of blue light.
  float shade=(0.25+0.95*lit)*(1.0-0.75*foot), fine=fwidth(r)+0.0006, plate=1.0-smoothstep(0.330,0.330+fine,r), w=cloudy(vW.xz*4.0), vein=pow(1.0-abs(2.0*cloudy(vW.xz*5.5+w*1.6+7.0)-1.0),12.0), gold=max(1.0-smoothstep(0.0045,0.0045+fine,abs(r-0.330)),1.0-smoothstep(0.0016,0.0016+fine,abs(r-0.304)));
  vec3 stone=mix(vec3(0.115,0.150,0.215),vec3(0.055,0.078,0.130),w)*(1.0-0.6*vein)*(1.0-0.35*smoothstep(0.08,0.33,r)), glow=vec3(0.022,0.075,0.190);
  vec3 c=mix(glow,mix(stone,vec3(0.78,0.50,0.17)*(0.55+0.45*sin(atan(vW.z,vW.x)*2.0+0.9)),gold),max(plate,gold)); gl_FragColor=vec4(c*shade,max(pool,max(plate,gold))*uOn);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SPARK_V = "uniform vec3 uAt; uniform float uSize; varying vec2 vAt; void main(){ vAt=position.xy; vec4 e=viewMatrix*vec4(uAt,1.0); e.xy+=position.xy*uSize*-e.z; gl_Position=projectionMatrix*e; }";
const SPARK_F = "varying vec2 vAt; uniform float uOn; void main(){ float r=length(vAt),c=exp(-r*r*90.0)*7.0+exp(-r*r*9.0)*0.55; gl_FragColor=vec4(vec3(1.0,0.78,0.42)*c*uOn*smoothstep(1.0,0.6,r),1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}";

export async function createBodyScene(canvas, body, { phone, onPick, onHover = () => {}, onLens = () => {}, onArrive = () => {} }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: phone, powerPreference: "high-performance" }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.8; renderer.setClearColor("#03070e", 1);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.02, 20), size = WIDE * TALL;
  if (body.parts.length > size) throw new Error("Too many pieces.");
  const state = new Uint8Array(size * 4), tints = new Uint8Array(size * 4).fill(255), places = new Float32Array(size * 4), grains = new Float32Array(size * 4), ends = new Float32Array(size * 4), grain = await inSteps(grainingOf(body)), lays = body.parts.map(layOf);
  for (const p of body.parts) { const g = grain[p.id]; tints.set(colourOf(p), p.id * 4); places.set(p.middle, p.id * 4); grains.set([...g.axis, stuffOf(p)], p.id * 4); ends.set([g.low, g.high, Math.max(0, Math.min(1, (g.drawn - 1.7) / 0.9)), lays[p.id]], p.id * 4); }
  const table = (data, type) => { const t = type ? new T.DataTexture(data, WIDE, TALL, undefined, type) : new T.DataTexture(data, WIDE, TALL); t.needsUpdate = true; return t; };
  const stateMap = table(state), sunDepth = phone ? null : new T.DepthTexture(2048, 2048), sunRoom = phone ? null : new T.WebGLRenderTarget(2048, 2048, { depthTexture: sunDepth }), blank = table(new Uint8Array(size * 4).fill(255));
  const shared = { uState: { value: stateMap }, uColour: { value: table(tints) }, uPlace: { value: table(places, T.FloatType) }, uGrain: { value: table(grains, T.FloatType) }, uEnds: { value: table(ends, T.FloatType) }, uApart: { value: 0 }, uFrom: { value: new T.Vector3(0, 0.95, 0) }, uSpread: { value: new T.Vector3(1, 1, 1) }, uRise: { value: 0 }, uVoice: { value: 0 }, uMid: { value: 1 }, uDeep: { value: 1 },
    uLife: { value: new T.Vector4() }, uHover: { value: -1 }, uLens: { value: new T.Vector4(0, 0, 1, 0) }, uGlow: { value: new T.Vector4(0, 0, 0, 0) }, uGlowWide: { value: 0.001 }, uSun: { value: new T.Matrix4() }, uShade: { value: sunDepth ?? blank }, uShaded: { value: 0 }, uShadeSize: { value: 0.004 } };
  const solid = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SOLID, uniforms: { ...shared, uGhost: { value: 0 } }, side: 2 }), glass = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: GLASS, uniforms: { ...shared, uGhost: { value: 1 } }, transparent: true, depthWrite: false });
  const cast = new T.ShaderMaterial({ vertexShader: CAST_V, fragmentShader: CAST_F, uniforms: { ...shared, uGhost: { value: 0 }, uSkip: { value: new T.Vector2() } }, side: 2 });
  const position = new T.BufferAttribute(body.positions, 3), normal = new T.BufferAttribute(body.normals, 4, true), part = new T.BufferAttribute(body.part, 1), index = new T.BufferAttribute(body.indices, 1);
  // One mesh for each layer, on shared buffers, so hidden layers cost nothing.
  // three.js looks at every corner of each layer for the ball around it. It is the same ball for all, and known from the parts.
  const low = [0, 1, 2].map(k => Math.min(...body.parts.map(p => p.from[k]))), high = [0, 1, 2].map(k => Math.max(...body.parts.map(p => p.to[k])));
  const any = new T.PlaneGeometry(1, 1); any.computeBoundingSphere(); const ball = any.boundingSphere;
  ball.center.set(...low.map((a, k) => (a + high[k]) / 2)); ball.radius = Math.hypot(...low.map((a, k) => high[k] - a)) / 2;
  const meshes = body.layers.flatMap(layer => { const own = body.parts.filter(p => p.layer === layer); if (!own.length) return []; const shape = new T.BufferGeometry(); shape.boundingSphere = ball; shape.setAttribute("position", position); shape.setAttribute("normal", normal); shape.setAttribute("part", part); shape.setIndex(index); shape.setDrawRange(own[0].start, own.at(-1).start + own.at(-1).count - own[0].start); return [[solid, 0], [glass, 1]].map(([look, channel]) => { const mesh = new T.Mesh(shape, look); mesh.frustumCulled = false; mesh.renderOrder = channel; scene.add(mesh); return { mesh, own, channel }; }); });
  const flat = (material, order, shape) => { const mesh = new T.Mesh(shape, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); return mesh; };
  const night = flat(new T.ShaderMaterial({ vertexShader: NIGHT_V, fragmentShader: NIGHT_F, depthTest: false, depthWrite: false, uniforms: { uHalo: { value: new T.Vector2() }, uWide: { value: 1 } } }), -10, new T.PlaneGeometry(2, 2));
  const floor = flat(new T.ShaderMaterial({ vertexShader: FLOOR_V, fragmentShader: FLOOR_F, transparent: true, depthWrite: false, uniforms: { uOn: { value: 0 }, uSun: shared.uSun, uShade: shared.uShade, uShaded: shared.uShaded, uShadeSize: shared.uShadeSize } }), -5, new T.CircleGeometry(1.2, 64)); floor.rotation.x = -Math.PI / 2;
  const spark = flat(new T.ShaderMaterial({ vertexShader: SPARK_V, fragmentShader: SPARK_F, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uAt: { value: new T.Vector3() }, uSize: { value: 0.022 }, uOn: { value: 0 } } }), 6, new T.PlaneGeometry(2, 2));
  const finish = finishing(T, { renderer, scene, camera, phone, glow: [0.2, 0.5, 1.0], close: { reach: 0.05, strength: 0.86, tint: [0.02, 0.012, 0.016] } });
  // Take a fresh snapshot even mid-transition so reversing layers is continuous.
  const previous = new Uint8Array(state.length);
  let blend = 1;
  const want = new Uint8Array(size * 4), solidIds = new Set(), marked = new Set();
  let apart = 0, wantApart = 0, spread = [1.5, 0.3, 1.9], from = [0, 0.95, 0], live = false, last = 0, dirty = true, fading = true, rising = true, motion = () => true, voice = () => 0, panel = { left: 0, right: 0, top: 0, bottom: 0 }, whole = true, stand = 0, clock = 0;
  const view = { at: [0, 0.88, 0], far: 4, turn: 0.35, tilt: 0.04 }, goal = { ...view, at: [...view.at] }; let spin = 0, idle = 0, box = { from: [-0.33, 0, -0.15], to: [0.32, 1.72, 0.15] };
  const lens = { on: 0, x: 0, y: 0, toX: 0, toY: 0 }, pointer = { x: 0, y: 0, inside: false, fresh: false }, trip = { way: null, gone: 0, long: 0, speed: 1, on: 0 }; let hover = null;

  function boxOf(items) { const low = [9, 9, 9], high = [-9, -9, -9]; for (const i of items) { const p = body.parts[i]; for (let k = 0; k < 3; k++) { low[k] = Math.min(low[k], p.from[k]); high[k] = Math.max(high[k], p.to[k]); } } return { from: low, to: high }; }
  function frameUp() {
    const half = Math.tan(camera.fov * Math.PI / 360), free = Math.max(0.3, 1 - (panel.left + panel.right) / Math.max(1, canvas.clientWidth)), span = box.from.map((a, k) => (box.to[k] - a) * (1 + (wantApart ? spread[k] * wantApart * (k === 1 ? 1 : 0.75) : 0)));
    const wide = Math.hypot(span[0], span[2] * 0.6) / 2, tall = span[1] / 2; goal.at = box.from.map((a, k) => (a + box.to[k]) / 2); const high = Math.max(0.4, 1 - (panel.top + panel.bottom) / Math.max(1, canvas.clientHeight));
    goal.far = Math.min(9, Math.max(0.07, tall / half / high, wide / half / camera.aspect / free) * 1.03 + span[2] / 2);
  }
  /** What to show: solid pieces, glassy ones, and where to look. `near` keeps
   *  at least that many metres in the picture. */
  function show({ items, ghosts = [], faint = [], focus = null, turn = null, near = 0 }) {
    previous.set(state); blend = 0;
    want.fill(0); solidIds.clear(); for (const i of ghosts) want[i * 4 + 1] = 255; for (const i of faint) want[i * 4 + 1] = 72; for (const i of items) { want[i * 4 + 3] = 255; if (seeThrough(body.parts[i]) && items.length > 1) want[i * 4 + 1] = 120; else { want[i * 4] = 255; want[i * 4 + 1] = 0; solidIds.add(i); } }
    box = boxOf(focus ?? items); const less = (near - (box.to[1] - box.from[1])) / 2; if (less > 0) { box.from[1] -= less; box.to[1] += less; } whole = !focus && box.from[1] < 0.2; if (focus) { rising = false; shared.uRise.value = 3; }
    spread = focus ? [1.3, 1.3, 1.3] : [1.5, 0.3, 1.9]; from = focus ? box.from.map((a, k) => (a + box.to[k]) / 2) : [0, 0.95, 0.0]; mark([]); if (turn !== null) goal.turn = turn; spin = 0; idle = 0; frameUp(); fading = dirty = true;
  }
  function mark(items, much = 1) { marked.clear(); for (const i of items) marked.add(i); for (const p of body.parts) want[p.id * 4 + 2] = marked.has(p.id) ? Math.round(255 * much) : 0; fading = dirty = true; }
  function fade(dt, moving) {
    blend = moving ? Math.min(1, blend + dt / .42) : 1;
    const eased = blend * blend * (3 - 2 * blend);
    const step = moving ? Math.max(1, Math.round(dt * 620)) : 255;
    let more = blend < 1;
    for (let i = 0; i < body.parts.length * 4; i++) {
      // Marks can change during the fade and have their own timing.
      if (i % 4 !== 2) {
        state[i] = Math.round(previous[i] + (want[i] - previous[i]) * eased);
      } else {
        const gap = want[i] - state[i];
        state[i] += Math.sign(gap) * Math.min(Math.abs(gap), step);
        if (Math.abs(gap) > step) more = true;
      }
    }
    stateMap.needsUpdate = true; for (const { mesh, own, channel } of meshes) mesh.visible = own.some(p => state[p.id * 4 + channel] > 1); fading = more;
  }
  const shift = part => part.middle.map((n, k) => (n - from[k]) * spread[k] * apart);
  const cutAway = p => lens.on && lays[p.id] <= lens.on;
  function aim() {
    const c = Math.cos(view.tilt), x = Math.sin(view.turn) * c, z = Math.cos(view.turn) * c; camera.position.set(view.at[0] + x * view.far, view.at[1] + Math.sin(view.tilt) * view.far, view.at[2] + z * view.far); camera.lookAt(...view.at);
    camera.near = Math.max(0.01, view.far - 2.2); camera.far = view.far + 3; camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, (panel.right - panel.left) / 2, (panel.bottom - panel.top) / 2, canvas.clientWidth, canvas.clientHeight); camera.updateMatrixWorld();
  }
  // --- The lamp: it hangs over the left shoulder of whoever looks -------------
  const sunEye = new T.PerspectiveCamera(), sunWay = new T.Vector3(), sunAt = new T.Vector3(), sunUp = new T.Vector3(0, 1, 0);
  function castShade() {
    const on = !phone && pace.sharpness > 0.5; shared.uShaded.value = on ? 1 : 0; if (!on) return;
    const grow = 1 + apart * 0.8, r = Math.max(0.03, Math.min(1.25, Math.hypot(...box.from.map((a, k) => box.to[k] - a)) / 2 * grow)) * (whole ? 1.02 : 1.35);
    sunWay.set(-0.45, 0.62, 0.72).normalize().transformDirection(camera.matrixWorld); sunAt.set(...box.from.map((a, k) => (a + box.to[k]) / 2)); sunEye.position.copy(sunAt).addScaledVector(sunWay, 3); sunEye.up.copy(sunUp); sunEye.lookAt(sunAt); sunEye.updateMatrixWorld(); sunEye.projectionMatrix.makeOrthographic(-r, r, r, -r, 3 - Math.max(0.6, r), 3 + Math.max(0.6, r)); sunEye.projectionMatrixInverse.copy(sunEye.projectionMatrix).invert();
    const lean = 2 * r / 2048; shared.uSun.value.copy(sunEye.projectionMatrix); shared.uSun.value.elements[14] -= (lean * 3 + 0.0009) / Math.max(0.6, r); shared.uSun.value.multiply(sunEye.matrixWorldInverse); shared.uShadeSize.value = 0.0035; cast.uniforms.uSkip.value.x = lens.on;
    const other = [night, floor, spark, ...meshes.filter(m => m.channel).map(m => m.mesh)], was = other.map(o => o.visible), before = renderer.getRenderTarget(); for (const o of other) o.visible = false; scene.overrideMaterial = cast; shared.uShade.value = blank;
    renderer.setRenderTarget(sunRoom); renderer.clear(); renderer.render(scene, sunEye); renderer.setRenderTarget(before); shared.uShade.value = sunDepth; scene.overrideMaterial = null; other.forEach((o, i) => { o.visible = was[i]; });
  }
  function draw() {
    aim(); const deep = Math.max(0.05, Math.min(0.5, (box.to[2] - box.from[2] + box.to[0] - box.from[0]) * 0.8)), life = lifeAt(clock), ratio = renderer.getPixelRatio(), tall = canvas.clientHeight; shared.uApart.value = apart; shared.uFrom.value.set(...from); shared.uSpread.value.set(...spread); shared.uMid.value = view.far - deep * 0.25; shared.uDeep.value = deep; shared.uVoice.value = voice();
    shared.uLife.value.set(life.small, life.big, life.breath, life.beats).multiplyScalar(phone || !motion() ? 0 : 1); if (phone || !motion()) shared.uLife.value.w = 0.9; shared.uHover.value = hover ?? -1; shared.uLens.value.set(lens.x * ratio, (tall - lens.y) * ratio, lensSize() * ratio, lens.on); shared.uGlow.value.w = trip.on; shared.uGlowWide.value = Math.min(0.0011, (view.far * 0.022) ** 2); spark.material.uniforms.uOn.value = trip.on; spark.visible = trip.on > 0.01;
    floor.visible = stand > 0.01 && camera.position.y > 0.02; floor.material.uniforms.uOn.value = stand; night.material.uniforms.uWide.value = camera.aspect; night.material.uniforms.uHalo.value.set((panel.left - panel.right) / Math.max(1, canvas.clientWidth), (panel.bottom - panel.top) / Math.max(1, tall));
    if (finish.shade) { finish.shade.enabled = pace.sharpness > 0.5; finish.shade.uniforms.reach.value = Math.max(0.004, Math.min(0.055, view.far * 0.03)); }
    castShade(); finish.render();
  }
  const lensSize = () => Math.max(70, Math.min(canvas.clientWidth, canvas.clientHeight) * 0.15);
  /** Moves the light one step along its way. */
  function travel(dt, moving) {
    const goalOn = trip.way ? 1 : 0; let busy = false; if (Math.abs(goalOn - trip.on) > 0.002) { trip.on += (goalOn - trip.on) * (moving ? 1 - Math.exp(-dt * 4) : 1); busy = true; } else trip.on = goalOn; if (!trip.way) return busy;
    if (trip.gone < trip.long) { trip.gone = moving ? Math.min(trip.long, trip.gone + dt * trip.speed) : trip.long; busy = true; if (trip.gone >= trip.long) onArrive(); }
    let left = trip.gone, i = 1; while (i < trip.way.length - 1 && left > trip.steps[i]) left -= trip.steps[i++]; const a = trip.way[i - 1], b = trip.way[i] ?? a, t = trip.steps[i] ? Math.min(1, left / trip.steps[i]) : 0, at = a.map((n, k) => n + (b[k] - n) * t); shared.uGlow.value.set(...at, trip.on); spark.material.uniforms.uAt.value.set(...at); return busy;
  }
  function step(dt, moving) {
    const ease = moving ? 1 - Math.exp(-dt * 5) : 1; let busy = false;
    if (rising) { shared.uRise.value = moving ? shared.uRise.value + dt * 0.95 : 3; if (shared.uRise.value > 1.95) { shared.uRise.value = 3; rising = false; } busy = true; }
    if (moving && !phone) { clock += dt; busy = true; }
    if (fading) { fade(dt, moving); busy = true; }
    if (Math.abs(wantApart - apart) > 0.0005) { apart += (wantApart - apart) * ease; busy = true; } else apart = wantApart;
    const wantStand = whole && !wantApart ? 1 : 0; if (Math.abs(wantStand - stand) > 0.004) { stand += (wantStand - stand) * ease; busy = true; } else stand = wantStand;
    if (lens.on) { const by = moving ? 1 - Math.exp(-dt * 16) : 1, x = lens.toX - lens.x, y = lens.toY - lens.y; if (Math.abs(x) + Math.abs(y) > 0.2) { lens.x += x * by; lens.y += y * by; busy = true; onLens({ x: lens.x, y: lens.y, r: lensSize() }); } }
    if (travel(dt, moving)) busy = true;
    if (moving && !fingers.size) { idle += dt; goal.turn += (spin + (idle > 4 && !phone && !lens.on && whole ? Math.min(1, (idle - 4) / 2) * 0.12 : 0)) * dt; spin *= Math.exp(-dt * 2.5); }
    for (const key of ["far", "turn", "tilt"]) { const gap = goal[key] - view[key]; if (Math.abs(gap) > 1e-5) { view[key] += gap * (key === "far" ? ease : Math.min(1, ease * 2.4)); busy = true; } }
    for (let k = 0; k < 3; k++) { const gap = goal.at[k] - view.at[k]; if (Math.abs(gap) > 1e-6) { view.at[k] += gap * ease; busy = true; } }
    return busy;
  }
  /** The piece under the pointer, asked once for each picture at most. */
  function lookUnder() { if (!pointer.fresh || fingers.size || phone) return; pointer.fresh = false; const found = pointer.inside ? hit(pointer.x, pointer.y) : null; if (found !== hover) { hover = found; dirty = true; } onHover(hover, pointer.x, pointer.y); }
  const pace = createViewPace(() => resize());
  function loop(now) { if (!live) return; pace.next(loop); if (!pace.due(now)) return; const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; lookUnder(); if (step(dt, motion()) || dirty || !phone && voice() > 0.01) { dirty = false; draw(); } }
  function resize() { const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return; finish.size(x, y, pace.sharpness * pixelsFor(phone, 2)); camera.aspect = x / y; camera.updateProjectionMatrix(); frameUp(); dirty = true; }
  function hit(x, y) { aim(); const to = new T.Vector3(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize(), through = lens.on && Math.hypot(x - lens.x, y - lens.y) < lensSize(); return rayMeets(body, camera.position.toArray(), to.toArray(), p => solidIds.has(p.id) && !(through && cutAway(p)), shift)?.id ?? null; }

  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let moved = 0, pinch = 0, centre = null;
  const both = () => { const [a, b] = [...fingers.values()]; return { gap: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const zoomBy = by => { goal.far = Math.max(0.05, Math.min(9, goal.far / by)); idle = 0; dirty = true; };
  function swing(dx, dy) { goal.turn -= dx; goal.tilt = Math.max(-1.35, Math.min(1.35, goal.tilt + dy)); idle = 0; dirty = true; }
  function slide(dx, dy) { const by = view.far * Math.tan(camera.fov * Math.PI / 360) * 2 / canvas.clientHeight; goal.at[0] -= Math.cos(view.turn) * dx * by; goal.at[2] += Math.sin(view.turn) * dx * by; goal.at[1] = Math.max(-0.2, Math.min(2, goal.at[1] + dy * by)); goal.at[0] = Math.max(-1, Math.min(1, goal.at[0])); goal.at[2] = Math.max(-1, Math.min(1, goal.at[2])); idle = 0; dirty = true; }
  const place = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, point = e => { Object.assign(pointer, place(e), { inside: true, fresh: true }); if (lens.on && (e.pointerType === "mouse" || !fingers.size)) { lens.toX = pointer.x; lens.toY = pointer.y; } };
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); spin = 0; idle = 0; if (fingers.size === 1) moved = 0; else { centre = both(); pinch = centre.gap; moved = 99; } if (hover !== null) { hover = null; dirty = true; } onHover(null, 0, 0); }, on);
  canvas.addEventListener("pointermove", e => {
    if (e.pointerType !== "touch") { point(e); idle = 0; }
    const was = fingers.get(e.pointerId); if (!was) return; const dx = e.clientX - was.x, dy = e.clientY - was.y; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { const now = both(); if (pinch && now.gap) zoomBy(now.gap / pinch); slide(now.x - centre.x, now.y - centre.y); centre = now; pinch = now.gap; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return; if (e.shiftKey || e.buttons === 2) slide(dx, dy); else { swing(dx * 0.008, dy * 0.006); spin = Math.max(-3, Math.min(3, -dx * 0.25)); }
  }, on);
  canvas.addEventListener("pointerleave", () => { pointer.inside = false; pointer.fresh = true; }, on);
  const lift = e => { const one = fingers.size === 1; if (!fingers.delete(e.pointerId)) return; dirty = true; if (one && moved < 6 && e.type === "pointerup" && e.button === 0) { const { x, y } = place(e); if (lens.on && e.pointerType === "touch") { lens.toX = x; lens.toY = y; } onPick(hit(x, y)); } };
  canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on); canvas.addEventListener("contextmenu", e => e.preventDefault(), on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); }, { signal: stop.signal, passive: false });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize(); await finish.ready(phone ? [] : [cast]);
  return Object.freeze({
    show, mark, zoomBy, swing, hit, grain,
    /** 0 no lens, 1 it cuts muscles, 2 muscles and bones. */
    setLens(cuts) { if (cuts && !lens.on) { lens.x = lens.toX = (canvas.clientWidth + panel.left - panel.right) / 2; lens.y = lens.toY = canvas.clientHeight * 0.36; } lens.on = cuts; pointer.fresh = true; dirty = true; onLens(cuts ? { x: lens.x, y: lens.y, r: lensSize() } : null); },
    /** Sends a light along some points, `seconds` for the whole way. */
    send(way, seconds = 3) { if (!way?.length) { trip.way = null; dirty = true; return; } trip.way = way; trip.steps = way.map((p, i) => i ? Math.hypot(...p.map((n, k) => n - way[i - 1][k])) : 0); trip.long = trip.steps.reduce((a, b) => a + b, 0); trip.gone = 0; trip.speed = trip.long / Math.max(0.1, seconds); dirty = true; },
    setApart(value) { wantApart = value; frameUp(); idle = 0; dirty = true; },
    setPanels(next) { panel = next; frameUp(); dirty = true; },
    start(options) { ({ motion, voice } = options); if (live) return; live = true; dirty = true; last = performance.now(); pace.next(loop); },
    stop() { live = false; pace.stop(); },
    /** For tests: jump to the end of every movement and draw once. */
    settle(turn = goal.turn) { goal.turn = turn; for (let i = 0; i < 3; i++) step(0.05, false); Object.assign(view, goal, { at: [...goal.at] }); apart = wantApart; draw(); },
    dispose() { live = false; pace.stop(); stop.abort(); watcher.disconnect(); finish.dispose(); sunRoom?.dispose(); renderer.dispose(); },
  });
}
