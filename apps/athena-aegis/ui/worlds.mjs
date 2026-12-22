// Every orb is a small living world, lit by the core she holds. What a world is
// made of says what it opens; its air keeps the colour of its type, the same as
// in the Find panel. Worlds are drawn on one hidden sheet, a few per frame, and
// laid on the two sky canvases, so they really pass behind her and in front.

import { burning, kindle } from "./kindle.mjs";

export const WORLD = Object.freeze({ ice: 0, storm: 1, lattice: 2, giant: 3, mind: 4, iris: 5, sun: 6, earth: 7, waves: 8, galaxy: 9 });
const BY_TYPE = Object.freeze({ file: "ice", session: "storm", tool: "lattice", app: "giant", memory: "mind", photo: "iris", helper: "sun" });
// An app's world is named after its mark (MARKS in olympus-entities.mjs).
const BY_MARK = Object.freeze({
  world: "earth", places: "earth", solar: "sun", sky: "galaxy", now: "waves", pulse: "waves", weather: "storm", music: "waves", voice: "waves", mic: "waves",
  recording: "waves", photos: "iris", studio: "iris", hands: "mind", memory: "mind", reasoning: "mind", skills: "sun", files: "ice", folders: "ice", document: "ice",
  read: "ice", write: "ice", molecules: "lattice", graphs: "lattice", chess: "lattice", models: "galaxy", permissions: "lattice", privacy: "ice", sessions: "storm",
  wiki: "earth", map: "lattice", draw: "galaxy", instruments: "waves", "new-session": "sun", updates: "giant", jobs: "giant", pc: "lattice", web: "earth", search: "galaxy",
});
const TILE = 160, ROW = 8, SPHERE = .27;   // pixels, tiles in a row, a world's radius in its tile
const EACH = 9;                            // worlds painted anew per frame
export const SPREAD = .5 / SPHERE;         // a tile is this many times wider than its world

/** What an orb's world is made of, and a number of its own between 0 and 1. */
export function worldOf(type, mark, id) {
  let seed = 7;
  for (const letter of String(id)) seed = (seed * 31 + letter.codePointAt(0)) % 9973;
  const kind = (type === "app" && BY_MARK[mark]) || BY_TYPE[type] || "ice";
  return { kind, seed: seed / 9973 };
}

const VERTEX = `#version 300 es
in vec2 corner;out vec2 q;void main(){q=corner;gl_Position=vec4(corner,0.,1.);}`;
const FRAGMENT = `#version 300 es
precision highp float;in vec2 q;out vec4 paint;
uniform vec3 tint,sun;uniform float time,seed,lit;uniform int kind;
const float R=${(SPHERE * 2).toFixed(2)};
float hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+7.1;a*=.5;}return v;}
// Nearest and second nearest cell: the difference draws the cracks between them.
vec2 cells(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z),c=o+vec3(hash(i+o),hash(i+o+17.),hash(i+o+31.))-f;
  float d=dot(c,c);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(vec2(a,b));}
void main(){
 float r=length(q),t=time*(.10+.08*seed);vec3 c=vec3(0.),white=vec3(.92,.98,1.);float a=0.;
 vec3 L=normalize(vec3(sun.xy,sun.z));
 float soft=.012;
 if(r<R){
  vec3 n=vec3(q/R,sqrt(max(0.,1.-r*r/(R*R))));
  // Turning on its own tilted axis.
  float tip=.35+.4*(seed-.5);vec3 s=n;s.xy=mat2(cos(tip),sin(tip),-sin(tip),cos(tip))*s.xy;
  s.xz=mat2(cos(t),-sin(t),sin(t),cos(t))*s.xz;vec3 o=s+seed*19.;
  vec3 skin=vec3(0.),own=vec3(0.);
  if(kind==0){vec2 e=cells(o*2.1);float crack=smoothstep(.11,.0,e.y-e.x),deep=fbm(o*2.6);
   skin=mix(vec3(.05,.22,.36),vec3(.52,.86,.98),smoothstep(.3,.75,deep)*.8+.2*e.x);own=vec3(.35,.92,1.)*crack*(.55+.45*sin(time*.9+e.x*9.));}
  else if(kind==1){float w=fbm(o*2.1+time*.05),v=fbm(vec3(o.xy*2.6+w*2.6,o.z*2.6-time*.06));
   skin=mix(vec3(.06,.06,.20),mix(tint,white,.35),smoothstep(.28,.78,v));float bolt=pow(1.-abs(2.*fbm(o*3.2+w*2.)-1.),14.);
   own=mix(tint,white,.6)*bolt*(.5+.9*pow(.5+.5*sin(time*2.3+w*20.),6.));}
  else if(kind==2){vec2 g=vec2(atan(s.x,s.z)*3.8197,s.y*7.);vec2 f=abs(fract(g)-.5),id=floor(g);
   float line=smoothstep(.41,.485,max(f.x,f.y)),on=step(.56,hash(vec3(id,seed*9.))),run=pow(fract(g.y*.12+g.x*.08-time*.22+hash(vec3(id.x,3.,seed))),7.);
   skin=mix(vec3(.015,.07,.09),tint*.42,.35+.4*on);own=mix(tint,white,.3)*(line*.42+line*run*1.7+on*.30*(.5+.5*sin(time*1.4+hash(vec3(id,1.))*6.28)));}
  else if(kind==3){float w=fbm(o*2.6+vec3(time*.03,0.,0.)),band=sin(s.y*(9.+5.*seed)+w*3.4);
   skin=mix(mix(vec3(.34,.15,.06),tint,.45),mix(tint,vec3(1.,.95,.82),.62),.5+.5*band)*(.68+.5*w);
   float eye=exp(-dot(s-normalize(vec3(.5,-.3,.8)),s-normalize(vec3(.5,-.3,.8)))*26.);skin=mix(skin,vec3(1.,.55,.28),eye*.7);own=tint*eye*.25;}
  else if(kind==4){float w=fbm(o*1.9),net=pow(1.-abs(2.*fbm(o*2.5+w*1.7)-1.),9.),far=pow(1.-abs(2.*noise(o*5.+w*3.)-1.),12.);
   skin=mix(vec3(.10,.03,.10),tint*.45,w);own=mix(tint,white,.4)*(net*(.55+1.1*pow(.5+.5*sin(w*26.-time*2.2),5.))+far*.25);}
  else if(kind==5){float d=length(n.xy),turn=atan(n.y,n.x)+t*.8,fine=fbm(vec3(cos(turn)*6.,sin(turn)*6.,d*2.+seed*9.));
   float open_=.30+.03*sin(time*.7+seed*6.);vec3 hue=mix(vec3(.10,.42,.95),vec3(.45,.98,.86),smoothstep(.3,.95,d+.35*(fine-.5)));
   skin=hue*(.25+1.05*fine)*smoothstep(open_,open_+.10,d);own=hue*exp(-pow((d-open_-.05)*13.,2.))*.7;}
  else if(kind==6){float boil=fbm(o*3.4+vec3(0.,time*.14,0.)),cell=cells(o*3.+boil).x;
   skin=vec3(0.);own=mix(vec3(1.,.46,.12),vec3(1.,.93,.70),smoothstep(.25,.85,boil+.25*(1.-cell)))*(.62+.45*boil)*(.7+.4*n.z);
   if(tint.b>.9)own=mix(own.bgr,white,.5)*.95;}
  else if(kind==7){float land=fbm(o*2.),high=smoothstep(.50,.56,land);
   skin=mix(mix(vec3(.01,.10,.26),vec3(.03,.36,.52),smoothstep(.35,.5,land)),mix(vec3(.10,.34,.16),vec3(.56,.47,.27),smoothstep(.56,.72,land)),high);
   skin=mix(skin,white,smoothstep(.80,.92,abs(s.y)+.2*(land-.5)));
   float cloud=smoothstep(.50,.74,fbm(s*2.7+vec3(time*.03,seed*7.,0.)+fbm(s*3.)));skin=mix(skin,white,cloud*.82);
   float dark=smoothstep(.15,-.25,dot(n,L));own=vec3(1.,.74,.36)*high*(1.-cloud)*dark*step(.72,noise(o*24.))*.9;}
  else if(kind==8){float w=fbm(o*1.5),v=sin((s.y+.16*sin(s.x*4.+time*.8)+.3*w)*17.-time*1.1);
   skin=mix(vec3(.02,.09,.17),tint*.35,w);own=mix(vec3(.30,.90,1.),tint,.5+.5*s.y)*(pow(.5+.5*v,7.)*.95+.05);}
  else{vec2 g=n.xy*1.12;g.y*=1.7;g=mat2(.88,.47,-.47,.88)*g;float d=length(g),w=atan(g.y,g.x)-2.6*log(d+.09)+time*.25;
   float arm=pow(.5+.5*cos(2.*w),2.6)*exp(-d*2.2);skin=vec3(.012,.025,.07);
   own=mix(vec3(.36,.74,1.),tint,.4)*arm*(.6+.8*noise(vec3(g*9.,seed)))*1.35+vec3(1.,.86,.62)*exp(-d*7.)+white*pow(noise(vec3(n.xy*26.,seed*9.)),24.)*3.;}
  float day=smoothstep(-.35,.9,dot(n,L)),edge=pow(1.-n.z,2.4);
  // Quieter in the middle, where its icon is.
  float icon=1.-.52*smoothstep(.62,.10,r/R);
  c=(skin*(.16+1.15*day)+own*(.75+.6*lit))*icon;
  c+=mix(tint,white,.25)*edge*(.40+1.15*day+.6*lit);
  // Glass over it all: a lamp's reflection, and the light coming through the far side.
  c+=white*(pow(max(0.,dot(n,normalize(L+vec3(0,0,1)))),70.)*.75+.42*smoothstep(.16,.0,length((q/R-vec2(-.34,.60))*vec2(.62,1.35))-.10));
  c+=tint*pow(max(0.,dot(n,-L)),3.)*edge*.7;
  a=smoothstep(R,R-soft,r);c*=a;
 }
 float d=max(0.,r-R),facing=.5+.5*dot(normalize(q+1e-4),normalize(L.xy+1e-4));
 float air=(exp(-d*17.)*.62+exp(-d*5.5)*.20)*(.35+.9*facing+.7*lit)*step(R-soft,r);
 if(kind==6)air*=1.25+.5*noise(vec3(normalize(q)*4.,time*.4));
 vec3 glow=tint*air*smoothstep(1.,.7,r)*(1.-a);
 // Some have rings, and one great moon each.
 if(kind==3||(kind==2&&seed>.6)){
  float tip=.30+.5*(seed-.5);vec2 g=mat2(cos(tip),-sin(tip),sin(tip),cos(tip))*q;float e=length(vec2(g.x,g.y*3.6))/R;
  float ring=smoothstep(1.22,1.28,e)*smoothstep(1.78,1.70,e)*(.45+.55*noise(vec3(e*26.,seed*9.,0.)))*(1.-.8*smoothstep(.03,.0,abs(e-1.52)));
  ring*=g.y<0.||r>R?1.:0.;float bright=.45+.75*facing;vec3 k=mix(tint,white,.4)*ring*bright;
  c=mix(c,k,ring*.72);a=max(a,ring*.72);}
 float way=time*(.5+.5*seed)+seed*40.;vec2 m=vec2(cos(way),sin(way)*.34)*R*1.52;float moon=smoothstep(.052,.034,length(q-m));
 if(kind!=6&&(sin(way)<0.||r>R)){float face=clamp(.35+dot(normalize(vec3((q-m)/.05,.7)),L),0.,1.);c=mix(c,mix(tint,white,.7)*face,moon);a=max(a,moon);}
 c=c+glow;c=c/(1.+max(0.,max(c.r,max(c.g,c.b))-.82)*.75);c=min(c,vec3(1.));
 paint=vec4(c,clamp(max(a,max(c.r,max(c.g,c.b))),0.,1.));
}`;

/** The worlds. Returns null when WebGL 2 is unavailable; CSS then shows glass orbs. */
export function createWorlds() {
  const canvas = document.createElement("canvas"), sheet = document.createElement("canvas"), pen = sheet.getContext("2d");
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = kindle(gl, VERTEX, FRAGMENT);
  let lost = false, awake = false, at = null, turn = 0, wait = 0, rows = 0, painted = "", fresh = 0;
  canvas.addEventListener("webglcontextlost", () => { lost = true; });
  const ready = burning(gl, [program]).then(() => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    at = Object.fromEntries(["tint", "sun", "time", "seed", "lit", "kind"].map(name => [name, gl.getUniformLocation(program, name)]));
    awake = true;
  }).catch(() => { lost = true; });
  const rgb = color => [1, 3, 5].map(from => parseInt(color.slice(from, from + 2), 16) / 255);
  return {
    canvas,
    /** Settles once they can be painted, or cannot. */
    ready,
    get lost() { return lost; },
    /** Paint some worlds anew: { kind, seed, color, x, y, lit } each, with the core at `heart`. */
    paint(worlds, { heart, seconds, all = false, slow = false }) {
      if (!awake) return;
      const need = Math.max(1, Math.ceil(worlds.length / ROW)), set = worlds.map(world => world.id).join("\n");
      if (need !== rows) {
        rows = need;
        canvas.width = sheet.width = TILE * ROW; canvas.height = sheet.height = TILE * rows;
        all ||= painted !== "";
      }
      // The first time, while the orbs still open, a few each frame are enough.
      if (set !== painted) { if (painted) all = true; else fresh = worlds.length; painted = set; }
      // Copying the sheet is the dear part on a slow PC, so there it waits for three frames.
      if (!all && slow && wait++ % 4) return;
      const some = all ? worlds.length : fresh > 0 ? 6 : slow ? 5 : EACH;
      fresh = all ? 0 : fresh - some;
      for (let i = 0; i < worlds.length; i++) {
        const world = worlds[i], due = (i - turn % worlds.length + worlds.length) % worlds.length < some;
        if (!due && !world.lit) continue;
        const dx = heart.x - world.x, dy = world.y - heart.y, long = Math.hypot(dx, dy) || 1;
        gl.viewport(i % ROW * TILE, Math.floor(i / ROW) * TILE, TILE, TILE);
        gl.uniform3fv(at.tint, rgb(world.color));
        gl.uniform3f(at.sun, dx / long, dy / long, world.front ? -.12 : .75);
        gl.uniform1f(at.time, seconds + world.seed * 90);
        gl.uniform1f(at.seed, world.seed);
        gl.uniform1f(at.lit, world.lit ? 1 : 0);
        gl.uniform1i(at.kind, WORLD[world.kind]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      turn += some;
      // One copy here, then every world is cut from it.
      pen.globalCompositeOperation = "copy";
      pen.drawImage(canvas, 0, 0);
    },
    /** Lay world number `index` on a page, `wide` pixels across the world itself. */
    lay(page, index, x, y, wide, alpha) {
      const size = wide * SPREAD;
      page.globalAlpha = alpha;
      page.drawImage(sheet, index % ROW * TILE, (rows - 1 - Math.floor(index / ROW)) * TILE, TILE, TILE, x - size / 2, y - size / 2, size, size);
    },
  };
}
