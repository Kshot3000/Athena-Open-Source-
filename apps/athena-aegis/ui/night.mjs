// CALM-HOME-1: Olympus at night, behind the main screen, alive (owner,
// 2026-12-23: "the pc can handle extreme graphics"). The same picture as
// before, but with depth: near and far slide apart as the pointer moves, the
// water runs, the fires flicker, mist drifts between the hills, and the orb's
// own light falls on all of it.
//
// olympus-depth.webp says what is near, what is water and what is fire
// (release/derive_olympus_depth.py). Without WebGL 2 the still picture in
// olympus.css stays. Nothing here moves behind words: olympus.mjs stops
// drawing while a conversation or a page is open.

import { burning, kindle } from "./kindle.mjs";
import { ORB, grainPixels } from "./light-orb.mjs";

const VERTEX = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FRAGMENT = `#version 300 es
precision highp float;
out vec4 paint;uniform sampler2D picture,depth,grain;
uniform vec2 size,look;uniform vec3 orb,tint;uniform float time,energy,shown;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
// Soft banks of mist: two sheets of noise that slide over each other.
float bank(vec2 at,float wide,float speed){
 vec2 drift=vec2(time*speed,time*speed*.13);
 float a=texture(grain,at*wide+drift).r,b=texture(grain,at*wide*2.3-drift*.7+a*.12).g;
 return smoothstep(.42,.86,a*.64+b*.36);}
float stars(vec2 at,float cell){
 vec2 g=at/cell,i=floor(g),f=fract(g)-.5;float a=hash(i),b=hash(i+17.3);
 vec2 d=f-(vec2(a,b)-.5)*.8;float on=step(.90,hash(i+5.1));
 return on*exp(-dot(d,d)*cell*cell*1.1)*(.35+.65*b)*(.55+.45*sin(time*(.4+1.3*a)+b*40.));}
void main(){
 vec2 at=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y),unit=at/size.y,mid=orb.xy;
 // The night itself, brightest round the orb.
 float away=length((at-mid)*vec2(1.,1.12))/size.y;
 vec3 c=mix(vec3(.040,.118,.262),vec3(.026,.076,.180),smoothstep(0.,.62,away));
 c=mix(c,vec3(.016,.036,.080),smoothstep(.42,1.15,away));
 float high=1.-smoothstep(.30,.95,unit.y);
 vec2 far=at-look*size.y*.006;
 c+=vec3(.75,.90,1.)*(stars(far,size.y*.031)+.6*stars(far+91.,size.y*.018))*high*.62;
 c+=vec3(.05,.13,.25)*bank(unit-look*.012,.23,.0022)*.50*(1.-.5*high);
 // The hill. Each dot is looked up where it would be, seen from the side.
 float wide=min(size.x*.44,size.y*.68);
 vec2 uv=vec2((at.x-(size.x-wide))/wide,1.-(size.y-at.y)/(wide*1.5));
 vec2 slide=look*vec2(.020,.010),v=uv;
 float near=0.;
 for(int i=0;i<4;i++){near=texture(depth,v).r;v=uv-slide*(near-.35);}
 vec4 kind=texture(depth,v);
 // Water: the light in it falls, faster where it is steep.
 float fall=texture(grain,vec2(v.x*7.,v.y*.9-time*.115)).b,fine=texture(grain,vec2(v.x*19.,v.y*2.1-time*.27)).r;
 vec2 ripple_=vec2((fine-.5)*.006,(fall-.5)*.018)*kind.g;
 vec3 hill=texture(picture,v+ripple_).rgb;
 hill*=1.+kind.g*(fall*1.5+fine*.9-1.05);
 hill+=vec3(.25,.75,1.)*kind.g*pow(fall*.6+fine*.55,5.)*1.1;
 // Fire: every hearth on its own.
 float flame=.72+.38*texture(grain,vec2(floor(v.x*16.)*.13,time*.31)).g+.22*texture(grain,vec2(v.x*2.,time*.9)).b;
 hill=mix(hill,hill*flame*1.25+vec3(.10,.045,.0)*flame,kind.b);
 // The orb is a lamp: its light reaches the stone that faces it.
 vec2 to=(mid-at)/size.y;float reach=length(to);
 hill+=hill*tint*(.55+energy*1.3)*exp(-reach*1.9)*1.25;
 hill*=.80;
 float edge=smoothstep(.0,.50,uv.x)*smoothstep(.30,.62,uv.y)*step(0.,uv.y);
 // Mist in front of the far hill and behind the arches, and more at the foot.
 float deep=bank(unit+vec2(0.,.3)-look*.02,.55,.0065),low=bank(unit*vec2(1.,1.5)-look*.05,.42,.0110);
 vec3 fog=mix(vec3(.085,.200,.345),tint*.42,.22+.30*exp(-reach*2.2));
 hill=mix(hill,fog,deep*.50*(1.-smoothstep(.45,.9,near))*smoothstep(.42,.75,uv.y));
 c=mix(c,hill,edge*shown);
 float foot=smoothstep(.62,1.02,unit.y);
 c=mix(c,fog*.95,low*foot*.50);
 c=mix(c,vec3(.018,.040,.086),smoothstep(.86,1.04,unit.y)*.72);
 // The glow the orb leaves in the air.
 c+=tint*exp(-max(0.,reach-orb.z*.5/size.y)*5.2)*(.050+.055*energy);
 c+=(hash(gl_FragCoord.xy+fract(time))-.5)/170.;
 paint=vec4(c,1.);
}`;

const load = src => new Promise((done, fail) => {
  const image = new Image();
  image.onload = () => done(image);
  image.onerror = fail;
  image.src = src;
});

/** Null without WebGL 2. `ready` says when the first frame can be drawn. */
export function createNight(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  let lost = false, tell = null;
  canvas.addEventListener("webglcontextlost", () => { lost = true; canvas.hidden = true; });
  const program = kindle(gl, VERTEX, FRAGMENT, "p");
  const fill = (unit, repeat, put) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    put();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  };
  const ready = Promise.all([load("./assets/olympus/olympus-night.webp"), load("./assets/olympus/olympus-depth.webp"), burning(gl, [program])]).then(([picture, depth]) => {
    for (const [unit, image] of [picture, depth].entries())
      fill(unit, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image));
    fill(2, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ORB.grain, ORB.grain, 0, gl.RGBA, gl.UNSIGNED_BYTE, grainPixels()));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    ["picture", "depth", "grain"].forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(program, name), unit));
    tell = Object.fromEntries(["size", "look", "orb", "tint", "time", "energy", "shown"].map(name => [name, gl.getUniformLocation(program, name)]));
  }).catch(() => { lost = true; canvas.hidden = true; });
  return {
    canvas,
    ready,
    get lost() { return lost; },
    /** `orb` is its middle and width in the same units as `width` and `height`. */
    draw({ width, height, orb, look, seconds, tint, level, sharpness = 1, shown = 1 }) {
      if (lost || !tell || !width || !height) return false;
      const scale = sharpness, wide = Math.round(width * scale), high = Math.round(height * scale);
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      gl.viewport(0, 0, wide, high);
      gl.uniform2f(tell.size, wide, high);
      gl.uniform2f(tell.look, look.x, look.y);
      gl.uniform3f(tell.orb, orb.x * scale, orb.y * scale, orb.across * scale);
      gl.uniform3fv(tell.tint, tint);
      gl.uniform1f(tell.time, seconds);
      gl.uniform1f(tell.energy, level);
      gl.uniform1f(tell.shown, shown);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
  };
}
