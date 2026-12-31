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
import { ORB, grainSoon } from "./light-orb.mjs";
import { PLAIN } from "./sky-hour.mjs";

const VERTEX = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FRAGMENT = `#version 300 es
precision highp float;
out vec4 paint;uniform sampler2D picture,depth,grain,lunar;
uniform vec2 size,look;uniform vec3 orb,tint;uniform float time,energy,shown;
// The hour (sky-hour.mjs): the light low in the sky and where along it the Sun is, the air above, the stars.
uniform vec4 dusk;uniform vec3 blush,high;uniform float starry;
// SKIES-1: how much of the northern lights and of the Milky Way there is.
uniform vec2 rare;
// The Moon: its middle, half its width, how much of it shows; how it is turned, and where its light comes from.
uniform vec4 moon;uniform mat3 face;uniform vec4 sunward;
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
// The northern lights: three curtains that hang in folds, sharp below and fading upward. y is counted down from the top.
vec3 aurora(vec2 at){
 vec3 sum=vec3(0.);
 for(int i=0;i<3;i++){
  float k=float(i),x=at.x*(1.+k*.18)+k*2.7;
  float fold=sin(x*2.6+time*.050+k*1.9)*.060+sin(x*6.3-time*.036+k)*.026+(texture(grain,vec2(x*.13+time*.0011,k*.31)).r-.5)*.20;
  float up=.545-k*.150+fold-at.y,lean=x+up*.10;
  float ray=.30+.70*smoothstep(.25,.75,texture(grain,vec2(lean*2.1+fold*2.,.17+k*.23+time*.0016)).g*.55+texture(grain,vec2(lean*6.5+fold*5.,.61+time*.0026)).r*.45);
  float edge=smoothstep(-.014,.016,up),hang=edge*(exp(-max(up,0.)*(6.4+k*1.5))+.55*exp(-max(up,0.)*34.));
  float here=.22+.78*smoothstep(.28,.62,texture(grain,vec2(x*.085-time*.0009,k*.41+.2)).b);
  sum+=mix(vec3(.022,.330,.190),vec3(.170,.085,.330),smoothstep(.02,.24,up))*hang*ray*here*(1.-k*.17);}
 // Where curtains cross, the words over them must still be easy to read.
 return sum/(1.+max(0.,max(sum.r,max(sum.g,sum.b))-.22)*2.2);}
// The Milky Way: a leaning band of faint light with dark lanes in it, and many more stars.
vec3 river(vec2 at,vec2 dot_){
 vec2 way=normalize(vec2(.80,-.60)),from=at-vec2(.98,.30);float off=dot(from,vec2(-way.y,way.x)),on=dot(from,way);
 off+=(texture(grain,vec2(on*.30,.37)).r-.5)*.12;
 float dust=texture(grain,vec2(on*.75,off*1.8+.2)).g*.55+texture(grain,vec2(on*2.3,off*4.1)).r*.30+texture(grain,vec2(on*5.9,off*8.3)).b*.15;
 float band=exp(-off*off*24.),heart=exp(-off*off*110.),lane=smoothstep(.44,.66,dust)*exp(-pow((off+.022)*12.,2.));
 vec3 glow=mix(vec3(.120,.185,.350),vec3(.640,.470,.430),heart*(.45+.55*exp(-on*on*3.)));
 vec3 light=glow*band*(.22+1.35*dust)*(1.-.86*lane);
 light+=vec3(.80,.90,1.)*(1.15*stars(dot_,size.y*.0105)+stars(dot_+37.,size.y*.0066))*band*.70*(1.-.7*lane);
 return light/(1.+max(0.,max(light.r,max(light.g,light.b))-.34)*1.6);}
// The real Moon as it stands outside: its own map, lit from where the Sun is.
void moonlight(vec2 at,inout vec3 c){
 vec2 d=(at-moon.xy)/moon.z;d.y=-d.y;float far=length(d);
 c+=vec3(.42,.58,.86)*moon.w*sunward.w*(.42*exp(-max(0.,far-1.)*2.2)+.15*exp(-max(0.,far-1.)*.5));
 if(far>1.2)return;
 vec3 n=vec3(d,sqrt(max(0.,1.-far*far)));
 vec2 map=vec2(atan(dot(n,face[0]),dot(n,face[2]))/6.2831853+.5,.5-asin(clamp(dot(n,face[1]),-1.,1.))/3.1415927);
 vec3 skin=textureLod(lunar,map,max(0.,log2(163./moon.z))).rgb;
 float light=smoothstep(-.02,.15,dot(n,sunward.xyz));
 vec3 ball=c*(1.-.35*light)+vec3(.010,.014,.024)*(1.-light)+pow(skin,vec3(1.35))*vec3(1.80,1.78,1.71)*light;
 c=mix(c,ball,(1.-smoothstep(1.-1.1/moon.z,1.+1.1/moon.z,far))*moon.w);}
void main(){
 vec2 at=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y),unit=at/size.y,mid=orb.xy;
 // The night itself, brightest round the orb.
 float away=length((at-mid)*vec2(1.,1.12))/size.y;
 vec3 c=mix(vec3(.040,.118,.262),vec3(.026,.076,.180),smoothstep(0.,.62,away));
 c=mix(c,vec3(.016,.036,.080),smoothstep(.42,1.15,away));
 float above=1.-smoothstep(.30,.95,unit.y);
 vec2 far=at-look*size.y*.006;
 // No star shines through the dark side of the Moon.
 c+=vec3(.75,.90,1.)*(stars(far,size.y*.031)+.6*stars(far+91.,size.y*.018))*above*.62*starry*(1.-moon.w*(1.-smoothstep(.96,1.02,length(at-moon.xy)/moon.z)));
 c+=vec3(.05,.13,.25)*bank(unit-look*.012,.23,.0022)*.50*(1.-.5*above);
 float wide=min(size.x*.44,size.y*.68);
 // The light of the hour, along the horizon behind the temple, and in the clouds over it.
 float up=(size.y-wide*.76-at.y)/size.y,along=(at.x-dusk.w*size.x)/(size.x*.34);
 float side=exp(-along*along),glow=exp(-max(up,0.)*8.)*exp(min(up,0.)*6.)*(.07+.93*side);
 float cloud=bank(unit*vec2(.8,1.9)+vec2(.2,.0)-look*.012,.34,.0030),over=exp(-pow((up-.13)/(.17+.05*cloud),2.))*(.16+.84*side);
 vec3 hour=dusk.rgb*glow*(.72+.40*cloud)+blush*over*(.50+.80*cloud);
 // It takes the place of the blue instead of lying on it, or gold on blue turns to mud.
 c=c*(1.-.85*clamp(max(hour.r,hour.b)*1.35,0.,1.))+hour+high*above;
 // Neither reaches down to the hill, and neither stands on the Moon.
 if(rare.x+rare.y>.004){
  float clear=1.-moon.w*(1.-smoothstep(.96,1.02,length(at-moon.xy)/moon.z)),lift=1.-smoothstep(.52,.80,unit.y);
  if(rare.x>.002)c+=aurora(unit-look*.010)*rare.x*clear*(1.-smoothstep(.60,.86,unit.y));
  if(rare.y>.002)c+=river(unit-look*.006,far)*rare.y*clear*lift;}
 if(moon.w>.004)moonlight(at,c);
 // The hill. Each dot is looked up where it would be, seen from the side.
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
 // Green light from above lies on the stone.
 hill+=hill*vec3(.02,.42,.26)*rare.x*(1.-smoothstep(.30,.75,uv.y));
 // The orb is a lamp: its light reaches the stone that faces it.
 vec2 to=(mid-at)/size.y;float reach=length(to);
 hill+=hill*tint*(.55+energy*1.3)*exp(-reach*1.9)*1.25;
 hill*=.80;
 // Its own sky lets the real one through, and the temple takes the colour of the hour. The rock under it, where words stand, stays dark.
 float air=1.-smoothstep(.06,.30,near);
 hill+=(hill*1.2+.06)*dusk.rgb*(1.-air)*smoothstep(.645,.60,uv.y);
 hill=mix(hill,max(hill*.55,c),air);
 float edge=smoothstep(.0,.50,uv.x)*smoothstep(.30,.62,uv.y)*step(0.,uv.y);
 // Mist in front of the far hill and behind the arches, and more at the foot.
 float deep=bank(unit+vec2(0.,.3)-look*.02,.55,.0065),low=bank(unit*vec2(1.,1.5)-look*.05,.42,.0110);
 vec3 fog=mix(vec3(.085,.200,.345),tint*.42,.22+.30*exp(-reach*2.2))+blush*.40*side;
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
  const ready = Promise.all([load("./assets/olympus/olympus-night.webp"), load("./assets/olympus/olympus-depth.webp"), load("./vendor/planets/moon.webp"), grainSoon(), burning(gl, [program])]).then(([picture, depth, moon, grain]) => {
    for (const [unit, image] of [picture, depth].entries())
      fill(unit, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image));
    fill(2, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ORB.grain, ORB.grain, 0, gl.RGBA, gl.UNSIGNED_BYTE, grain));
    fill(3, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, moon));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    ["picture", "depth", "grain", "lunar"].forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(program, name), unit));
    tell = Object.fromEntries(["size", "look", "orb", "tint", "time", "energy", "shown", "dusk", "blush", "high", "starry", "rare", "moon", "face", "sunward"].map(name => [name, gl.getUniformLocation(program, name)]));
  }).catch(() => { lost = true; canvas.hidden = true; });
  return {
    canvas,
    ready,
    get lost() { return lost; },
    /**
     * `orb` is its middle and width in the same units as `width` and `height`.
     * `sky` is the hour (sky-hour.mjs) and `moon` where the Moon stands: x, y, radius, shown.
     */
    draw({ width, height, orb, look, seconds, tint, level, sharpness = 1, shown = 1, sky = PLAIN, moon = null }) {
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
      gl.uniform4f(tell.dusk, ...sky.low, sky.sun);
      gl.uniform3f(tell.blush, ...sky.blush);
      gl.uniform3f(tell.high, ...sky.high);
      gl.uniform1f(tell.starry, sky.stars);
      gl.uniform2f(tell.rare, sky.aurora ?? 0, sky.river ?? 0);
      const there = moon && sky.face ? moon.shown * sky.moon : 0;
      gl.uniform4f(tell.moon, (moon?.x ?? 0) * scale, (moon?.y ?? 0) * scale, Math.max(1, (moon?.radius ?? 1) * scale), there);
      if (there) { gl.uniformMatrix3fv(tell.face, false, sky.face); gl.uniform4f(tell.sunward, ...sky.sunward, sky.lit); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
  };
}
