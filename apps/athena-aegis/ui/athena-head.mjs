// ATHENA-HOLOGRAM-2: her head in full three dimensions. Owner, 2026-12-22:
// "you can not leave her head a statue still" and "do the best work you can".
//
// A sculpted face that blinks, speaks and shows what she feels, hair of
// thousands of threads of light that move like hair, and a crown of golden
// light. The sculpture is release/derive_athena_head.py. Drawn inside
// statue.mjs, with its lens, its light and its picture. Drawing only.

/** The expressions in the sculpture, in the order the file holds them. */
export const EXPRESSIONS = Object.freeze(["lids", "open", "wide", "round", "smile", "lift", "frown", "care"]);
// Where the sculpture stands in her painting: its size, and the point between
// the eyes in both.
const FIT = Object.freeze({ size: .0510, from: [0, 7.065, 1.115], to: [.0021, .4000, .062] });
const NECK = [0, 6.15, .12];    // she turns on this, in the sculpture's own units
const VEIL = 1500;              // threads in her veil
const JOINTS = 34;              // bends in one thread of hair

const keep = value => Math.max(0, Math.min(1, value));

/**
 * What her face does. Her lips follow the real loudness of her voice and rest
 * when it is silent; `tone` is what she is saying (toneOf), -1 sorry to 1 glad.
 */
export function expressionOf({ seconds = 0, voice = 0, state = "standby", tone = 0, lids = 0 }) {
  const loud = keep(voice), slow = Math.sin(seconds * 5.3) * .5 + Math.sin(seconds * 8.1 + 1) * .5, speaking = loud > .02;
  const thinking = state === "thinking" || state === "tool", listening = state === "listening";
  const glad = keep(tone), sorry = state === "error" ? .8 : keep(-tone);
  return {
    lids: keep(lids),
    open: keep(loud ** .75 * (.34 + .14 * slow)),
    wide: keep(loud * .55 * Math.max(0, slow)),
    round: keep(loud * .75 * Math.max(0, -slow)),
    smile: keep((sorry || state === "aegis" ? 0 : .34) + .5 * glad + (listening ? .12 : 0)),
    lift: keep((listening ? .38 : 0) + (speaking ? .30 * loud * (.5 + .5 * Math.sin(seconds * 1.7)) : 0) + .22 * glad),
    frown: keep((thinking ? .26 : 0) + (state === "aegis" ? .62 : 0)),
    care: keep(sorry * .85 + (thinking ? .16 : 0)),
  };
}

const GLAD = /\b(congratulations|great news|wonderful|well done|happy|glad|love|excellent|beautiful|perfect|enjoy|welcome|good (?:morning|afternoon|evening)|fun)\b/gi;
const SORRY = /\b(sorry|unfortunately|sad|sadly|afraid|died|death|passed away|loss|failed|could not|couldn't|cannot|can't|killed|injured|danger|warning)\b/gi;
/** How the words she is saying feel, from -1 sorry to 1 glad. */
export function toneOf(words) {
  const text = String(words ?? "").slice(-600), glad = (text.match(GLAD) ?? []).length, sorry = (text.match(SORRY) ?? []).length;
  return glad + sorry ? (glad - sorry) / (glad + sorry) : 0;
}

/** The sculpture's file, checked and split into its parts. */
export function readHead(buffer) {
  const view = new DataView(buffer), word = at => view.getUint32(at, true), real = at => view.getFloat32(at, true);
  if (word(0) !== 0x44485441) throw new Error("Her head could not be read");
  const [vertices, triangles, eyes, expressions] = [4, 8, 12, 16].map(word);
  const place = 40, facing = place + vertices * 8, moves = facing + vertices * 4, cells = moves + expressions * vertices * 8;
  if (expressions !== EXPRESSIONS.length || buffer.byteLength !== cells + triangles * 6) throw new Error("Her head is not complete");
  return { vertices, triangles, eyes, centre: [real(20), real(24), real(28)], reach: real(32), far: real(36),
    place: new Int16Array(buffer, place, vertices * 4), facing: new Int8Array(buffer, facing, vertices * 4),
    moves: new Int8Array(buffer, moves, expressions * vertices * 8), cells: new Uint16Array(buffer.slice(cells)) };
}

/** Her crown: an arch of gold with a jewel, and rays of two lengths. Place, facing, and how far out it is. */
export function crownMesh() {
  const out = [], heart = [0, 6.96, .74], wide = 1.12, high = 1.36, lean = -.20;
  const set = (x, y, z) => [heart[0] + x, heart[1] + y * Math.cos(lean) - z * Math.sin(lean), heart[2] + z * Math.cos(lean) + y * Math.sin(lean)];
  const tilt = (x, y, z) => [x, y * Math.cos(lean) - z * Math.sin(lean), z * Math.cos(lean) + y * Math.sin(lean)];
  const put = (corners, facings, shine) => { for (const at of [0, 1, 2, 0, 2, 3]) out.push(...set(...corners[at]), ...tilt(...facings[at]), shine); };
  // Three round rails: two fine ones and a broad flat band between them.
  const rail = (lift, thick, deep, shine) => {
    const steps = 72, sides = 8, from = -.30, to = Math.PI + .30;
    const at = (i, k) => {
      const a = from + (to - from) * i / steps, b = 2 * Math.PI * k / sides, out_ = Math.cos(b) * thick + lift, facing = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
      return [[Math.cos(a) * (wide + out_), Math.sin(a) * (high + out_), Math.sin(b) * deep], facing];
    };
    for (let i = 0; i < steps; i++) for (let k = 0; k < sides; k++) {
      const four = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
      put(four.map(one => one[0]), four.map(one => one[1]), shine);
    }
  };
  rail(-.105, .022, .085, .5); rail(0, .10, .035, 0); rail(.105, .026, .095, .5);
  // Panels of clear blue light set in the band.
  for (let i = 0; i < 26; i++) {
    const a = -.24 + (Math.PI + .48) * (i + .16) / 26, b = a + (Math.PI + .48) * .68 / 26;
    if (Math.abs((a + b) / 2 - Math.PI / 2) < .1) continue;
    const spot = (turn, out_) => [Math.cos(turn) * (wide + out_), Math.sin(turn) * (high + out_), .05], front = [0, 0, 1];
    put([spot(a, -.055), spot(b, -.055), spot(b, .055), spot(a, .055)], [front, front, front, front], 1.8);
  }
  // The rays, each a slim four-sided blade.
  const rays = 21;
  for (let i = 0; i < rays; i++) {
    const a = -.16 + (Math.PI + .32) * i / (rays - 1), long = i === (rays - 1) / 2 ? .80 : i % 2 ? .36 : .60, c = Math.cos(a), s = Math.sin(a);
    const root = [c * (wide + .09), s * (high + .09), 0], tip = [c * (wide + .09 + long), s * (high + .09 + long), 0], mid = root.map((value, k) => value + (tip[k] - value) * .16);
    const ring = [[-s * .052, c * .052, 0], [0, 0, .052], [s * .052, -c * .052, 0], [0, 0, -.052]];
    for (let k = 0; k < 4; k++) {
      const p = ring[k], q = ring[(k + 1) % 4], facing = [0, 1, 2].map(n => (p[n] + q[n]) / .0735);
      const add = (base, off, much) => base.map((value, n) => value + off[n] * much);
      put([add(root, p, .35), add(root, q, .35), add(mid, q, 1), add(mid, p, 1)], [facing, facing, facing, facing], .3);
      put([add(mid, p, 1), add(mid, q, 1), tip, tip], [facing, facing, facing, facing], 1);
    }
  }
  // The jewel over her brow.
  const jewel = [[0, .15], [.10, 0], [0, -.15], [-.10, 0]];
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = jewel[k], [bx, by] = jewel[(k + 1) % 4], facing = [(ax + bx) * 4, (ay + by) * 3, .62], long = Math.hypot(...facing), f = facing.map(value => value / long);
    put([[ax, high + ay, .07], [bx, high + by, .07], [0, high, .17], [0, high, .17]], [f, f, f, f], 2);
  }
  return new Float32Array(out);
}

const f = value => value.toFixed(5), vec = list => `vec3(${list.map(f).join(",")})`;
const STAND = `
uniform mat3 turn;uniform vec4 place;uniform vec3 lens,head;
vec3 stand(vec3 p,float hold){
 vec3 c=cos(head*hold),s=sin(head*hold),at=p-${vec(NECK)};
 at.xy=vec2(c.z*at.x-s.z*at.y,s.z*at.x+c.z*at.y);
 at.yz=vec2(c.y*at.y-s.y*at.z,s.y*at.y+c.y*at.z);
 at.xz=vec2(c.x*at.x+s.x*at.z,c.x*at.z-s.x*at.x);
 return at+${vec(NECK)};
}
vec3 lay(vec3 p){return turn*((p-${vec(FIT.from)})*${f(FIT.size)}+${vec(FIT.to)})+vec3(0.,lens.y,0.);}
vec4 seen(vec3 at){return vec4(place.xy+at.xy*lens.x/(lens.x-at.z)*place.zw,-at.z*.5,1.);}
float neck(float y){return smoothstep(5.55,6.45,y);}`;

const FACE_VERTEX = `#version 300 es
precision highp float;precision highp sampler2D;
in vec4 spot,facing;uniform sampler2D moves;uniform float mix_[${EXPRESSIONS.length}];uniform float count,reach,far,form,time,size,points;uniform vec3 centre;
out vec3 n,own,flat_,raw;out float part,shine;${STAND}
vec4 move(int k){int at=k*int(count)+gl_VertexID;return texelFetch(moves,ivec2(at&2047,at>>11),0);}
void main(){
 vec3 p=spot.xyz*reach+centre,m=facing.xyz;raw=p;part=facing.w*127.;
 for(int k=0;k<${EXPRESSIONS.length};k++){if(mix_[k]<.004)continue;p+=move(k*2).xyz*far*mix_[k];m+=move(k*2+1).xyz*2.*mix_[k];}
 own=p;flat_=normalize(m);float hold=neck(p.y);
 n=normalize(turn*(stand(flat_+${vec(NECK)},hold)-${vec(NECK)}));
 vec3 at=lay(stand(p,hold));
 // Points: the same face as stars, gathered from the sky like the rest of her.
 float a=fract(sin(float(gl_VertexID)*12.9898)*43758.5453),b=fract(sin(float(gl_VertexID)*78.233)*12543.123);
 shine=(.30+1.5*pow(b,9.))*(.6+.4*sin(time*(1.+3.*a)+a*60.));
 if(points>.5){
  at+=n*(.0006+.0022*pow(a,8.));
  float late=clamp((form*1.6-a*.5)/1.05,0.,1.);late=late*late*(3.-2.*late);float wind=a*6.28+(1.-late)*3.;
  at=mix(vec3(cos(wind)*(.35+b),(a-.42)*1.3,sin(wind)*.55),at,late);
 }
 gl_Position=seen(at);gl_PointSize=size*(.6+2.1*pow(b,12.));
}`;
const FACE = `#version 300 es
precision highp float;
in vec3 n,own,flat_,raw;in float part,shine;out vec4 paint;
uniform vec3 key,tint;uniform vec2 look;uniform float time,energy,fault,wake,voice,points;
float hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float thread(vec3 p){float v=abs(noise(p+noise(p*2.)*.7)-.5);return smoothstep(.016+fwidth(v)*.6,.002,v);}
void main(){
 vec3 white=vec3(.90,.98,1.),m=normalize(n);
 float rest=smoothstep(5.62,6.0,own.y);
 if(points>.5){float d=length(gl_PointCoord-.5)*2.;float light=max(0.,exp(-d*d*4.)-.018)*shine*rest*(.55+.45*max(0.,m.z))*step(part,62.)*.8;
  // Few over her features, where the sculpture is dense.
  light*=1.-.88*smoothstep(1.,.6,length((raw.xy-vec2(0.,6.72))/vec2(.62,.78)))*step(.5,raw.z);
  vec3 c=mix(tint,white,.55)*light*(1.-.5*fault);paint=vec4(c,max(c.r,max(c.g,c.b)));return;}
 float up=max(dot(m,key),0.),facing=clamp(m.z,0.,1.),rim=pow(1.-facing,2.6),fill=max(dot(m,normalize(vec3(.75,.05,.45))),0.);
 vec3 c;float a;
 if(part>110.){vec3 c=mix(vec3(.004,.02,.045),tint*.35,.25*up);float a=.26*rest*smoothstep(0.,.7,wake);paint=vec4(c*a,a);return;}
 if(part>90.){
  // Her eyes: a dark globe, a ring of light for an iris, a bright heart.
  vec3 g=normalize(vec3(look,1.)),e=normalize(flat_);float off=acos(clamp(dot(e,g),-1.,1.)),turn_=atan(e.y-g.y,e.x-g.x);
  float iris=smoothstep(.56,.51,off),pupil=smoothstep(.21,.17,off),fine=.65+.35*sin(turn_*34.+sin(turn_*7.)*2.);
  c=mix(vec3(.20,.42,.54)*(.30+.80*up),mix(vec3(.01,.05,.09),mix(tint,vec3(.55,.95,1.),.5)*fine*(.55+1.0*smoothstep(.16,.52,off)),1.-pupil),iris);
  c+=mix(tint,white,.4)*(exp(-pow((off-.51)*17.,2.))*.45+exp(-off*9.)*(.25+.5*energy));
  c+=white*pow(max(0.,dot(m,normalize(key+vec3(-.10,.12,1.)))),160.)*1.3;
  c*=(1.-.72*fault);a=1.;
 }else{
  // Skin of light: soft where the lamp falls, clear in the shade, edged in fire.
  float x=abs(raw.x),along=clamp((x-.12)/.50,0.,1.),arch=7.235+.070*sin(min(along*1.25,1.)*1.5708)-.085*pow(max(0.,along-.62)/.38,1.6);
  float brow=smoothstep(mix(.046,.016,along),0.,abs(raw.y-arch))*smoothstep(.10,.17,x)*smoothstep(.64,.56,x)*step(.9,raw.z);
  float lips=clamp(part/42.,0.,1.)*step(part,62.);
  float soft=pow(up,1.5)*.62+fill*.16+.20*facing*facing+.04;
  vec3 deep=mix(vec3(.010,.045,.10),tint*.14,.5),mid=mix(tint,vec3(.06,.40,.72),.6)*.62,high=mix(tint,vec3(.72,.95,1.),.62);
  c=mix(deep,mid,smoothstep(.02,.52,soft));c=mix(c,high,smoothstep(.40,1.05,soft)*.86);
  // The living core she holds lights her from below.
  c+=tint*max(0.,dot(m,normalize(vec3(0.,-.6,.8))))*(.05+.22*energy);
  c=mix(c,c*vec3(.50,.66,.78)+tint*.03,lips*.8);
  c=mix(c,vec3(.01,.07,.13)+tint*.05,brow*.62);
  // Shade around the eyes gives them their depth.
  float socket=exp(-dot((vec2(x,raw.y)-vec2(.29,7.10))/vec2(.21,.085),(vec2(x,raw.y)-vec2(.29,7.10))/vec2(.21,.085)))*step(.8,raw.z);
  c*=1.-.20*socket;
  c+=white*pow(max(0.,dot(m,normalize(key+vec3(0.,0.,1.)))),mix(24.,60.,lips))*mix(.10,.34,lips);
  // Fine threads of gold and light run in from her temples, as in her painting.
  float gilt=thread(raw*3.3+3.1)*smoothstep(.46,.72,abs(raw.x)),vein=thread(raw*4.7+9.)*smoothstep(.40,.75,abs(raw.x)+.6*smoothstep(6.1,5.7,raw.y));
  c+=vec3(1.,.74,.36)*gilt*(.26+.5*energy)+mix(tint,white,.4)*vein*(.14+.5*energy);
  c=mix(c,vec3(.006,.05,.10)+tint*(.10+.30*voice),smoothstep(62.,72.,part));
  // Fine contour lines, the way light would be laid down to build her.
  float line=own.y*46.+own.z*7.,wide=fwidth(line),lay=smoothstep(wide*1.4,0.,abs(fract(line)-.5)*1.)*(1.-smoothstep(.25,.7,wide));
  c+=mix(tint,white,.3)*lay*(.10+.12*up);
  float band=pow(.5+.5*cos((own.y*.054+time*.075)*6.2832),60.);
  c+=mix(tint,white,.35)*(rim*(.85+.6*energy)+band*.10);
  a=clamp(.58+.38*smoothstep(.1,.6,soft)+rim*.5,0.,1.);
 }
 c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.62,.74,.84),fault*.8);
 a*=rest*smoothstep(0.,.7,wake);if(a<.01)discard;
 paint=vec4(c*a,a);
}`;

// One thread of hair: from the parting over the crown of her head, gathered
// behind the ear, then loose past her shoulders. Drawn as a thin ribbon.
const HAIR_VERTEX = `#version 300 es
precision highp float;
uniform float time,energy,swirl,form,pixel,strands,wind,veil;uniform vec3 tint;
out vec4 glow;out float across;${STAND}
float rnd(float n){return fract(sin(n*12.9898+4.1)*43758.5453);}
vec3 path(float t,float id,float side,float lock,float layer,float stray,out float hold){
 // Over the head, on a skull a little larger than hers.
 float part=rnd(lock*3.7+side),back=part*1.28-.02;
 vec3 heart=vec3(0.,7.10,.36),size=vec3(.90,1.06,1.10)*(1.+.13*layer+.02*stray);
 vec3 top=normalize(vec3(side*.03,cos(back-.80),-sin(back-.80)*1.));
 vec3 low=normalize(vec3(side*(1.-.42*part*part),-.42-.10*part,mix(.44,-.95,part)));
 float s=min(1.,t/.42),bend=s*s*(3.-2.*s);
 vec3 way=normalize(mix(top,low,bend)+vec3(side*mix(.16,.42,part),mix(.40,.12,part),mix(.42,-.1,part))*sin(bend*3.1416)*.62);
 float wave=sin(s*13.+lock*2.4)*.085*smoothstep(.10,.5,s);
 vec3 p=heart+way*size*(1.+wave)+vec3(0.,wave*.6,0.);
 // Loose: it falls, curls and drifts. The tips lag behind the head's turning.
 float fall=max(0.,(t-.42)/.58),len=(2.3+1.5*rnd(lock*1.9+side*2.))*(1.+.12*stray);
 vec3 root=heart+low*size;
 float curl=lock*2.4+fall*(8.+3.*rnd(lock)),swing=.36*pow(fall,.55);
 float air=time*(.55+.2*rnd(lock))+lock*1.3-fall*3.2;
 vec3 down=vec3(side*(.10*sin(fall*2.4)+.34*fall*fall*(1.-.5*part)),-len*fall,mix(.10,-.30,part)*fall+.10*fall*fall);
 down.x+=side*.10*smoothstep(0.,.5,fall);
 down+=vec3(cos(curl),0.,sin(curl))*swing;
 down+=vec3(sin(air)*.13+sin(air*2.3+1.)*.04,cos(air*.8)*.03,cos(air*.9)*.10)*fall*(1.+1.4*energy+swirl);
 down.x+=wind*fall*fall;
 hold=1.-.72*smoothstep(0.,1.,fall);
 return t<.42?p:root+down+vec3(0.,wave*(1.-fall),0.);
}
// Her veil: threads side by side, hung from her shoulders, that billow as one cloth.
vec3 billow(float t,float u,out float fold){
 float x=u*2.-1.,a=u*13.+t*4.2-time*.62,b=u*29.-t*3.+time*.43;
 vec3 p=vec3(x*(1.0+5.2*pow(t,1.5)+.5*sin(t*5.+x*2.-time*.35)*t),5.25-.35*x*x-11.6*t,-.55-1.7*t);
 p.z+=(sin(a)*.55+sin(b)*.16)*smoothstep(0.,.3,t);p.x+=(cos(a*.8)*.45+sin(time*.5-t*3.)*.60)*t;
 fold=.5+.5*cos(a+.7)*.8+.2*cos(b);return p;
}
void main(){
 float id=float(gl_InstanceID),end=float(gl_VertexID&1)*2.-1.,t=float(gl_VertexID>>1)/${(JOINTS - 1).toFixed(1)};
 float side=mod(id,2.)*2.-1.,lock=floor(rnd(id)*46.),layer=rnd(id*1.7),stray=(rnd(id*2.3)-.5)*2.;
 float hold,next;vec3 p=path(t,id,side,lock,layer,stray,hold),q=path(min(1.,t+.012),id,side,lock,layer,stray,next);
 float fold=0.,u=0.;if(veil>.5){u=(id+.5)/strands;p=billow(t,u,fold);float skip;q=billow(min(1.,t+.012),u,skip);hold=next=0.;}
 // Threads of one lock lie close together and part toward the tip.
 vec3 spread=(vec3(rnd(id*3.1),rnd(id*4.3),rnd(id*5.9))-.5)*mix(.13,.24,smoothstep(.1,1.,t))*(1.-veil);
 vec3 at=lay(stand(p+spread,hold)),to=lay(stand(q+spread,next));
 vec4 here=seen(at),there=seen(to);
 vec2 along=(there.xy-here.xy)/place.zw;if(t>.985)along=vec2(0.,-1.);
 vec2 aside=normalize(vec2(-along.y,along.x)+1e-6);
 float thick=(.5+.8*pow(rnd(id*7.7),3.))*(1.-.6*t);
 here.xy+=aside*end*max(.00055*thick,pixel*.62)*place.zw;here.z-=.0008;
 gl_Position=here;across=end;
 vec3 way=normalize(to-at+1e-6);
 float sheen=pow(max(0.,sqrt(1.-pow(dot(way,normalize(vec3(-.35,.75,.55))),2.))),9.);
 float run=pow(.5+.5*sin(t*13.-time*1.5+lock*1.7),14.),bright=.14+.16*(1.-smoothstep(.3,.6,t))+.60*rnd(id*9.1)*rnd(id*2.9)+.72*sheen*(.4+.6*layer)+run*.20*(1.+1.5*energy);
 vec3 c=mix(mix(tint,vec3(.10,.55,.95),.45)*.8,vec3(.88,.98,1.),clamp(sheen*.55+run*.35+.12*stray,0.,1.));
 // Stars caught in it.
 float star=pow(fract(t*2.3+rnd(id*6.1)-time*.02),70.)*step(.55,rnd(id*8.3));
 bright=min(bright,.82)+star*1.6;c=mix(c,vec3(.95,1.,1.),star);
 if(rnd(lock*13.3)>.93)c=mix(c,vec3(1.,.82,.50),.6);
 float grown=smoothstep(t*.7,t*.7+.3,max(0.,(form-.35)/.65)*1.0);
 float fade=smoothstep(1.,.70,t)*smoothstep(0.,.03,t);
 if(veil>.5){float bead=pow(fract(t*2.+rnd(id*3.3)-time*.045),60.);bright=(.09+.62*pow(clamp(fold,0.,1.),3.)+bead*1.2)*(.7+.6*energy);c=mix(mix(tint,vec3(.12,.50,.95),.5),vec3(.9,.98,1.),clamp(fold*fold*.35+bead,0.,1.));
  bright*=.50*smoothstep(0.,.30,u)*smoothstep(1.,.70,u);fade=smoothstep(0.,.08,t)*smoothstep(1.,.55,t);c=min(c*bright,1.);glow=vec4(c,max(c.r,max(c.g,c.b))*.8)*fade*grown;return;}
 glow=vec4(c*bright,clamp(.35+.5*smoothstep(.5,.2,t),0.,1.))*fade*grown*min(1.,max(.00055*thick,.0)/(pixel*.62)*.6+.5);
}`;
const HAIR = `#version 300 es
precision mediump float;in vec4 glow;in float across;uniform float fault;out vec4 paint;
void main(){float soft=1.-across*across*.8;vec4 c=glow*soft;c.rgb=mix(c.rgb,vec3(dot(c.rgb,vec3(.34)))*vec3(.62,.74,.84),fault*.8);paint=c;}`;

const CROWN_VERTEX = `#version 300 es
precision highp float;
in vec3 spot,facing;in float shine;uniform float form,time;out vec3 n,at;out float kind;${STAND}
void main(){kind=shine;n=normalize(turn*(stand(facing+${vec(NECK)},1.)-${vec(NECK)}));vec3 p=spot;at=lay(stand(p,1.));gl_Position=seen(at);}`;
const CROWN = `#version 300 es
precision highp float;in vec3 n,at;in float kind;out vec4 paint;
uniform vec3 key,tint;uniform float time,energy,fault,wake;
void main(){
 vec3 m=normalize(n);m.z=abs(m.z);vec3 r=reflect(vec3(0.,0.,-1.),m);
 // Gold reflects a dark room with two long windows and her own light below.
 float window=smoothstep(.10,.55,sin(r.y*5.2+r.x*2.1+.6))+.7*pow(max(0.,dot(m,normalize(key+vec3(0.,0.,1.)))),24.),rim=pow(1.-m.z,2.2);
 vec3 c=mix(vec3(.80,.50,.18),vec3(1.,.82,.46),window)+vec3(1.,.93,.72)*pow(window*.62,3.)*.9+vec3(1.,.78,.40)*rim*.55;
 c+=vec3(1.,.72,.30)*(.16+.30*energy)*step(.9,kind)*step(kind,1.5);
 if(kind>1.5)c=mix(tint*.7,vec3(.80,1.,1.),.12+.3*window)*(1.+.8*energy+.2*sin(time*1.6));
 c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.62,.74,.84),fault*.85);
 float a=smoothstep(.15,.9,wake)*.96;c=min(c,vec3(1.15));paint=vec4(min(c*a,vec3(a)),a);
}`;

/** Her head, ready to draw in `gl`. Rejects when the device or the file will not do. */
export async function createHead(gl, build, { strands = 5200, load = path => fetch(path).then(reply => reply.arrayBuffer()) } = {}) {
  const head = readHead(await load("./assets/goddess/athena-head.bin"));
  const face = build(gl, FACE_VERTEX, FACE), hair = build(gl, HAIR_VERTEX, HAIR), crown = build(gl, CROWN_VERTEX, CROWN);
  const fill = (data, parts, stride, cells) => {
    const shape = gl.createVertexArray();
    gl.bindVertexArray(shape);
    data.forEach((array, k) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW);
      for (const [slot, size, type, normal, from] of parts[k]) if (slot >= 0) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, type, normal, stride[k], from); }
    });
    if (cells) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cells, gl.STATIC_DRAW); }
    return shape;
  };
  const slot = (kit, name) => gl.getAttribLocation(kit.program, name);
  const faceShape = fill([head.place, head.facing], [[[slot(face, "spot"), 4, gl.SHORT, true, 0]], [[slot(face, "facing"), 4, gl.BYTE, true, 0]]], [8, 4], head.cells);
  const gold = crownMesh(), crownShape = fill([gold], [[[slot(crown, "spot"), 3, gl.FLOAT, false, 0], [slot(crown, "facing"), 3, gl.FLOAT, false, 12], [slot(crown, "shine"), 1, gl.FLOAT, false, 24]]], [28]);
  const hairShape = gl.createVertexArray();
  // Her expressions, one picture dot per point of the face.
  const texels = head.moves.length / 4, rows = Math.ceil(texels / 2048), sheet = new Int8Array(2048 * rows * 4);
  sheet.set(head.moves);
  gl.activeTexture(gl.TEXTURE6);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8_SNORM, 2048, rows, 0, gl.RGBA, gl.BYTE, sheet);
  for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
  if (gl.getError() !== gl.NO_ERROR) throw new Error("head");
  // What the shaders are told once.
  gl.useProgram(face.program);
  gl.uniform1i(face.at("moves"), 6);
  gl.uniform1f(face.at("count"), head.vertices);
  gl.uniform1f(face.at("reach"), head.reach);
  gl.uniform1f(face.at("far"), head.far);
  gl.uniform3fv(face.at("centre"), head.centre);
  const mix = new Float32Array(EXPRESSIONS.length);
  let lag = 0;
  return {
    /** `tell` gives a program her stance and light; `slow` leaves out what a slow PC can spare. */
    draw({ tell, shape, key, gaze, wake, form, tall, ratio, slow = false, yaw = 0 }) {
      EXPRESSIONS.forEach((name, k) => { mix[k] = shape[name] ?? 0; });
      lag += (yaw - lag) * .06;
      const numbers = { wake, form, voice: shape.open ?? 0 };
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      if (wake > 0) {
        tell(face, faceShape, { ...numbers, points: 0, size: 1 });
        gl.uniform1fv(face.at("mix_"), mix);
        gl.uniform3fv(face.at("key"), key);
        gl.uniform2f(face.at("look"), gaze.x, gaze.y);
        // Only the side that faces us: light behind light would show through.
        gl.enable(gl.CULL_FACE);
        // Her outline first, then the light on it, so only the nearest skin shows.
        if (!slow) {
          gl.colorMask(false, false, false, false);
          gl.drawElements(gl.TRIANGLES, head.triangles * 3, gl.UNSIGNED_SHORT, 0);
          gl.colorMask(true, true, true, true);
        }
        gl.depthFunc(gl.LEQUAL);
        gl.drawElements(gl.TRIANGLES, head.triangles * 3, gl.UNSIGNED_SHORT, 0);
        gl.depthFunc(gl.LESS);
        gl.disable(gl.CULL_FACE);
        tell(crown, crownShape, numbers);
        gl.uniform3fv(crown.at("key"), key);
        gl.drawArrays(gl.TRIANGLES, 0, gold.length / 7);
      }
      if (!slow || form < 1) {
        gl.depthMask(false);
        tell(face, faceShape, { ...numbers, points: 1, size: Math.max(1.6, tall * ratio / 620) });
        gl.uniform1fv(face.at("mix_"), mix);
        gl.drawArrays(gl.POINTS, 0, slow ? 5000 : head.vertices - head.eyes);
        gl.depthMask(true);
      }
      // The veil hangs behind her, so it only shows where she is not.
      if (!slow) {
        tell(hair, hairShape, { ...numbers, veil: 1, strands: VEIL, pixel: 1 / (tall * ratio), wind: 0 });
        gl.depthMask(false);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, JOINTS * 2, VEIL);
        gl.depthMask(true);
      }
      // A slow PC gets fewer threads, each one wider.
      tell(hair, hairShape, { veil: 0, ...numbers, strands, pixel: (slow ? 2.2 : 1) / (tall * ratio), wind: Math.max(-.6, Math.min(.6, (lag - yaw) * 2.4)) });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, JOINTS * 2, slow ? 420 : Math.round(strands * Math.min(1, .25 + tall * ratio / 1300)));
    },
  };
}
