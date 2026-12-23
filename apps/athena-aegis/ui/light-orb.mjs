// CALM-HOME-1, ORB-HER-COLORS-1: the orb you talk to, on every device. The owner
// asked for "more chatgpt style flowing and slowly spinning like planet" and then
// "Have the orb match Athena colors" (2026-12-23). It is a ball of light, not a
// planet: clouds of her icy blue drift over the deep teal of her shadows and turn
// with it, and her gold runs through them in thin seams, as on her gown. It is
// drawn from the same state as the rest of her, so it rests, gathers when she
// listens, churns when she thinks and moves with her voice. One small canvas and
// no picture files, light enough for a phone.

import { burning, kindle } from "./kindle.mjs";

/** The share of the canvas the globe fills. The rest is its light. */
export const ORB = Object.freeze({ share: .62, most: 1100, phone: 720, deep: 1440, grain: 256 });

const VERTEX = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}`;
// Two ways to draw the inside: a few steps through the ball on any device, many
// on a strong graphics card (pace.mjs), which also lights the clouds from one side.
const fragment = inside => `#version 300 es
precision highp float;
in vec2 q;out vec4 paint;uniform sampler2D grain;uniform float time,energy,heat,sound,ward,ripple,swirl,fault;uniform vec3 tint;
const float R=${ORB.share.toFixed(2)};
const vec3 AIR=vec3(.12,.47,.64),SKY=vec3(.47,.83,.95),PALE=vec3(.84,.965,1.),GOLD=vec3(1.,.87,.54),AMBER=vec3(.94,.74,.38),CREAM=vec3(1.,.94,.74);
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
// The four soft noises of the small picture, in space: laid in sheets across the
// axis the ball turns on, each melting into the next.
vec4 mist(vec3 u){float s=u.y*5.,i=floor(s),f=s-i;f=f*f*(3.-2.*f);
 return mix(textureLod(grain,u.xz+i*vec2(.37,.17),0.),textureLod(grain,u.xz+(i+1.)*vec2(.37,.17),0.),f);}
// Space folded over itself, each time a little finer: that is what makes it flow.
// It folds slowly, or the flow would hide that the ball turns (once in 37 seconds).
vec3 folded(vec3 s,float t){for(int k=1;k<5;k++){float j=float(k);
 s+=vec3(sin(j*1.35*s.y+t*.13+j*1.7),sin(j*1.15*s.z-t*.10+j*2.6)*.6,sin(j*1.30*s.x+t*.12+j*.8))*.62/j;}return s;}
// Gold dust: a speck to a cell of the ball's own space, each with its own twinkle.
float speck(vec3 u,float share){vec3 cell=floor(u);float a=hash(cell.xy+cell.z*17.3),b=hash(cell.yz+cell.x*9.7+3.1),k=hash(cell.zx+cell.y*5.9+7.7);
 vec3 off=fract(u)-.5-(vec3(a,b,k)-.5)*.5;
 return step(1.-share,hash(cell.xy*1.7+cell.z*3.3+11.))*(.25+.75*pow(.5+.5*sin(time*(.7+1.9*a)+b*40.),3.))*exp(-dot(off,off)*90.);}
void main(){
 float r=length(q);vec3 c=vec3(0.);float a=0.,in_=max(0.,-ripple),out_=max(0.,ripple);
 float power=1.+.9*energy,t=time*.55+heat*1.6;
 if(r<R){
  vec2 e=q/R;float d=r/R,z=sqrt(max(0.,1.-d*d));
  ${inside}
  // A ball of glass holds it: a bright rim and one soft light.
  c*=.90+.12*smoothstep(0.,.72,z);
  float rim=pow(1.-z,2.6);c=mix(c,mix(SKY,tint,.25),rim*.75);c+=PALE*pow(1.-z,7.)*.7;
  vec2 l=e-vec2(-.36,.52);l=mat2(.82,.57,-.57,.82)*l;c+=PALE*exp(-dot(l*vec2(3.2,7.5),l*vec2(3.2,7.5)))*.20;
  // Her voice crosses it in rings from the middle.
  c+=PALE*pow(.5+.5*sin(d*24.-sign(ripple)*time*7.),9.)*abs(ripple)*sound*.30*z;
  c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.55,.62,.75),fault*.75);
  // Light is squeezed at the top instead of cut off there, so a bright fold of
  // gold stays gold and keeps its shape.
  float top=max(c.r,max(c.g,c.b)),lit=top>.86?.86+.14*(1.-exp((.86-top)/.14)):top;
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

/** The inside, seen in so many steps from the far side to the near one. */
const within = (steps, lit) => `
  // It turns slowly about a leaning axis, like a planet, but it is light all the
  // way through. What flows in it is laid out in the ball's own space, so it comes
  // round one edge and goes behind the other, and near clouds pass before far ones.
  float lean=.42,round_=time*.17+heat*.5+swirl*(1.-d)*.35*sin(time*.6);
  mat2 tilt=mat2(cos(lean),sin(lean),-sin(lean),cos(lean)),spin=mat2(cos(round_),sin(round_),-sin(round_),cos(round_));
  // Listening draws everything inward; her voice pushes it out in time.
  float drawn=1.+in_*(.10+.16*sound)-out_*sound*.08*(1.-d),beat=1.+out_*sound*.30,hush=hash(gl_FragCoord.xy*.71),gold=0.;
  // Behind the clouds the ball itself glows, deep teal and lighter at its heart.
  c=mix(AIR*.72,SKY,.04+.46*z*z+.25*dot(e,vec2(-.4,.6)));
  vec3 at;
  for(float i=0.;i<${steps}.;i++){
   at=vec3(e,mix(-.55,1.,(i+.5+(hush-.5)*${lit ? ".8" : ".22"})/${steps}.)*z);at.xy=tilt*at.xy;at.xz=spin*at.xz;at*=drawn;
   vec3 s=folded(at*vec3(1.,1.5,1.),t),o=s*.16+t*vec3(.004,0.,.003);vec4 m=mist(o);
   // Clouds drawn out like silk along the folds, so each colour is always in sight.
   float silk=sin(s.y*3.2+s.x*2.1-s.z*1.7)*.20,body=m.a*.7+m.g*.3+silk,cloud=smoothstep(.36,.63,body);
   // Gold runs in thin seams and only where a cloud is thick: over the bare blue it turns olive.
   float seam=sin(s.y*5.2+s.x*3.1-s.z*2.6+m.b*3.2);
   float warm=min(1.,(smoothstep(${lit ? ".84" : ".66"},.99,seam)+smoothstep(.80,.98,m.r)*.5)*smoothstep(.35,.85,cloud));
   // The far side of a cloud is a deeper shade of its own colour, not a darker one.
   float near=${lit ? "clamp((m.a-mist(o+vec3(-.032,.045,.035)).a)*4.9+.62,0.,1.)" : ".5+.5*m.b"};
   c=mix(c,mix(mix(mix(AIR,SKY,.75),PALE,near),mix(AMBER,mix(GOLD,CREAM,near),near),warm),(1.-exp(-cloud*8.8/${steps}.))*(1.-.6*fault));
   ${lit ? `// Fine lines of light beside the folds, like those in her gown.
   float thread=smoothstep(.90,1.,sin(s.y*7.4-s.x*4.2+s.z*3.3+m.g*4.))*(1.-warm);
   c+=vec3(.42,.86,.98)*thread*(.25+.75*cloud)*1.9/${steps}.;` : ""}
   gold=max(gold,warm);
  }
  at=vec3(e,z);at.xy=tilt*at.xy;at.xz=spin*at.xz;
  c+=mix(CREAM,PALE,.45)*(speck(at*11.,.10+.55*gold)*1.7+speck(at*19.+5.,.08+.55*gold)*1.3)*beat*(1.+.8*energy)*(1.-.8*fault);
  // The side turned from the light keeps its colours and only gets deeper in them.
  float side=dot(vec3(e,z),vec3(-.45,.62,.64));c=mix(c,c*c*vec3(.84,.94,1.),(1.-smoothstep(-.45,.75,side))*.60);
  // "Maybe alittle darker just alittle" (owner): richer rather than greyer.
  c=pow(c,vec3(1.32))*(.90+.09*power)*(.95+.09*side);`;
const FRAGMENT = fragment(within(6, false)), FINE = fragment(within(22, true));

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
