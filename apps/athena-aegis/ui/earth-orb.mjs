// PHONE-ORB-1: the phone's home screen is one thing: planet Earth, glowing
// blue (owner, 2026-12-23: "just the orb in the center ... planet Earth all
// glowing blue ... something simple that doesn't take a lot of hardware").
// It takes the core's place and is drawn from the same state, so she listens,
// thinks and speaks through it. One small canvas and one picture; nothing else
// on that screen moves.

import { burning, kindle } from "./kindle.mjs";

/** The share of the canvas the planet fills. The rest is its light. */
export const EARTH = Object.freeze({ share: .60, most: 800, turn: 80 });   // dots on a side, seconds for one turn. It opens on the Americas.

const VERTEX = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 q;out vec4 paint;uniform sampler2D map;uniform float time,energy,heat,sound,ward,ripple,swirl,fault;uniform vec3 tint;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float comet(float d,float turn,float at,float speed){return exp(-pow((d-at)*70.,2.))*pow(fract(turn-time*speed),5.);}
void main(){
 float r=length(q),R=${EARTH.share.toFixed(2)};
 // She is always blue. What she is doing only touches the colour of the light.
 vec3 blue=vec3(.18,.62,1.),pale=vec3(.80,.96,1.),air=mix(vec3(.24,.72,1.),tint,.45),c=vec3(0.);float a=0.;
 float power=1.+1.3*energy;
 if(r<R){
  float z=sqrt(R*R-r*r)/R;vec3 n=vec3(q/R,z),s=n;
  s.xy=mat2(.966,-.259,.259,.966)*s.xy;
  s.yz=mat2(.927,-.375,.375,.927)*s.yz;
  float lon=atan(s.x,s.z)/6.2832+.29-time/${EARTH.turn.toFixed(1)},lat=clamp(.5-asin(clamp(s.y,-1.,1.))/3.1416,.004,.996)*.5;
  vec2 at=vec2(fract(lon),lat);
  // Finer than the screen, the map would shimmer: read it softer at the edge.
  float lod=log2(1./max(z,.12))*.8,ground=textureLod(map,at,lod).r,near=textureLod(map,at,3.+lod).r;
  float night=textureLod(map,at+vec2(0.,.5),lod).r,haze=textureLod(map,at+vec2(0.,.5),3.).r;
  float land=smoothstep(.38,.48,ground),coast=smoothstep(.0,.28,abs(ground-near))*(1.-.4*land),relief=clamp((ground-.46)/.54,0.,1.);
  float lit=.42+.75*max(0.,dot(n,normalize(vec3(-.45,.55,.70)))),rim=pow(1.-z,2.4);
  // The sea is deep and clear, with light moving under it.
  float flow=noise(vec2(lon*46.+heat*2.,lat*92.-time*.05))*noise(vec2(lon*21.-time*.03,lat*44.));
  c=vec3(.010,.105,.300)*lit+blue*(ground*.55+flow*.42*(1.+energy))*(1.-land)*lit;
  c+=mix(vec3(.12,.50,.95),vec3(.62,.94,1.),relief)*land*lit*(.72+.60*relief)*mix(1.,power,.45);
  c+=mix(blue,pale,.5)*coast*.62*power;
  c+=pale*(night*1.25+haze*.65)*power*(1.-.85*fault);
  c+=air*rim*(1.05+.7*energy);
  c+=vec3(.8,.95,1.)*pow(max(0.,dot(n,normalize(vec3(-.42,.55,.72)))),26.)*.20;
  // Her voice runs over it from the middle outward.
  c+=pale*pow(.5+.5*sin(r*46.-sign(ripple)*time*8.),8.)*abs(ripple)*sound*.55*z;
  c*=1.-.62*fault;
  a=smoothstep(R,R-max(.006,fwidth(r)*1.6),r);c*=a;
 }
 float d=max(0.,r-R),angle=atan(q.y,q.x),turn=angle/6.2832+.5,out_=step(R-.008,r)*smoothstep(1.,.80,r);
 float wisps=.55+.45*noise(vec2(angle*2.5,r*5.-time*.25))*(1.+energy);
 // Its light: a bright thin edge of air, then a wide soft glow.
 float glow=exp(-d*42.)*.95+exp(-d*10.)*.55*wisps*power+exp(-d*4.2)*.20*power;
 c+=mix(air,pale,exp(-d*60.)*.55)*glow*out_*(1.-.7*fault);
 c+=mix(air,pale,.4)*swirl*out_*(comet(d,turn,.075,.42)+.7*comet(d,turn+.5,.075,.42)+.6*comet(d,1.-turn,.14,.27));
 // Rings of light need a live sound: silence draws none.
 c+=mix(air,pale,.35)*pow(.5+.5*sin(d*62.-sign(ripple)*time*8.),6.)*exp(-d*6.)*out_*abs(ripple)*sound*1.4;
 // On guard: a golden shell stands round it.
 c+=tint*ward*exp(-pow((r-R-.055)*60.,2.))*(.75+.25*sin(angle*3.-time*1.4));
 a=max(a,clamp(max(c.r,max(c.g,c.b)),0.,1.));
 paint=vec4(c,a);
}`;

async function loadMap(gl) {
  const picture = new Image();
  picture.src = "./assets/olympus/earth-light.webp";
  await picture.decode();
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/** Same shape as createCore (olympus-sky.mjs). Null without WebGL 2; CSS then shows a still orb. */
export function createEarth(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = kindle(gl, VERTEX, FRAGMENT);
  let lost = false, tell = null;
  canvas.addEventListener("webglcontextlost", () => { lost = true; canvas.hidden = true; });
  const ready = Promise.all([loadMap(gl), burning(gl, [program])]).then(() => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const at = name => gl.getUniformLocation(program, name);
    tell = { scalars: ["sound", "ward", "ripple", "swirl", "fault", "heat"].map(name => [name, at(name)]), time: at("time"), energy: at("energy"), tint: at("tint") };
  }).catch(() => { lost = true; canvas.hidden = true; });
  return {
    canvas,
    ready,
    get lost() { return lost; },
    draw({ size, seconds, level, color, sharpness = 1, ...values }) {
      if (lost || !tell) return;
      const pixels = Math.min(EARTH.most, Math.round(size * Math.min(2, globalThis.devicePixelRatio || 1) * sharpness));
      if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
      gl.viewport(0, 0, pixels, pixels);
      gl.uniform1f(tell.time, seconds);
      gl.uniform1f(tell.energy, level);
      for (const [name, slot] of tell.scalars) gl.uniform1f(slot, values[name]);
      gl.uniform3fv(tell.tint, color);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
