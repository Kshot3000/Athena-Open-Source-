// ATHENA-HOLOGRAM-3: her own face, as a hologram. Owner, 2026-12-22: "spend
// some time making her original face look better and a hologram", after "you
// can not leave her head a statue still".
//
// The face, hair and crown are the ones in her painting, drawn finer, with
// every crack and patch of marble gone (release/derive_athena_face.py). What is
// left is light: how bright each point is, which way it faces and how far
// forward it stands. She blinks, looks about, speaks and shows what she feels
// by moving that same face. Drawn inside statue.mjs, with its lens and light.
// Drawing only.

/** What her face can do, each from 0 to 1. */
export const EXPRESSIONS = Object.freeze(["lids", "open", "wide", "round", "smile", "lift", "frown", "care"]);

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

// Her features, in dots of the 1280-dot square that the pictures cover. The
// square lies over her painting from FROM, SPAN wide and tall.
const FROM = Object.freeze([360 / 1024, 0]), SPAN = Object.freeze([320 / 1024, 320 / 1536]);
const EYES = Object.freeze([[528, 607], [717, 607]]), MOUTH = Object.freeze([626, 806, 66]);

const VERTEX = `
in vec3 spot;uniform mat3 turn;uniform vec4 place;uniform vec3 lens;
out vec2 q;out float hold;out mat3 facing;`;
const vertex = shared => `#version 300 es
precision highp float;${VERTEX}${shared}
void main(){
 q=spot.xy;vec2 uv=vec2(${FROM[0].toFixed(6)},${FROM[1].toFixed(6)})+spot.xy*vec2(${SPAN[0].toFixed(6)},${SPAN[1].toFixed(6)});
 hold=finer(uv);
 vec3 at=turn*headed(vec3((uv.x-.5)*.66667,.5-uv.y,spot.z),uv);
 // Which way things face once her head has turned.
 vec3 neck=headed(vec3(0.),uv);
 facing=turn*mat3(headed(vec3(1.,0.,0.),uv)-neck,headed(vec3(0.,1.,0.),uv)-neck,headed(vec3(0.,0.,1.),uv)-neck);
 at.y+=lens.y;gl_Position=vec4(place.xy+at.xy*lens.x/(lens.x-at.z)*place.zw,-at.z*.5-.03,1.);
}`;
const FACE = `#version 300 es
precision highp float;
in vec2 q;in float hold;in mat3 facing;out vec4 paint;
uniform sampler2D light_,form_,parts;uniform vec3 key,tint;uniform vec2 look;uniform float mix_[8];
uniform float time,energy,swirl,fault,wake,dot_;
const vec3 WHITE=vec3(.90,.985,1.),GOLD=vec3(1.,.78,.40);
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float bell(vec2 d){return exp(-dot(d,d));}
// Stars on a loose grid, each joined to its neighbours.
vec2 spot_(vec2 i){float a=hash(i)*6.2832+time*(.10+.12*hash(i+3.));return i+.5+.36*vec2(cos(a),sin(a));}
float link(vec2 p,vec2 a,vec2 b){vec2 d=b-a,r=p-a;float t=clamp(dot(r,d)/dot(d,d),0.,1.),w=length(r-d*t);return smoothstep(.030+dot_*.012,.0,w)*smoothstep(1.35,.55,length(d));}
float net(vec2 p){vec2 i=floor(p),c=spot_(i);float m=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=spot_(i+vec2(x,y));m=max(m,link(p,c,o)*.6);m=max(m,exp(-dot(p-o,p-o)*420.)*1.8);}
 m=max(m,link(p,spot_(i+vec2(0.,-1.)),spot_(i+vec2(1.,0.)))*.6);m=max(m,link(p,spot_(i+vec2(1.,0.)),spot_(i+vec2(0.,1.)))*.6);return m;}
void main(){
 vec2 p=q*1280.,from=p;
 float lids=mix_[0],open_=mix_[1],wide=mix_[2],round_=mix_[3],smile=mix_[4],lift=mix_[5],frown=mix_[6],care=mix_[7];
 float x=p.x-${MOUTH[0]}.,ax=abs(x),s=sign(x);
 // Her brows: up as she listens, together as she thinks, up in the middle as she cares.
 float brow=bell(vec2((ax-88.)/62.,(p.y-568.)/30.)),inner=bell(vec2((ax-52.)/34.,(p.y-568.)/30.));
 from.y+=brow*lift*9.+inner*(care*9.-frown*6.);from.x+=inner*s*frown*5.;
 // Her mouth: the corners rise with a smile, the lips draw in or out with the sound.
 float corner=bell(vec2((ax-62.)/40.,(p.y-800.)/34.)),lips=bell(vec2(x/95.,(p.y-808.)/52.));
 from.y+=corner*(smile*10.-care*4.);from.x-=corner*s*smile*6.+lips*s*min(ax,60.)*(wide*.10-round_*.24);
 from.y+=bell(vec2((ax-110.)/46.,(p.y-745.)/48.))*smile*5.;
 float u=(from.x-${MOUTH[0]}.)/${MOUTH[2]}.,seam=${MOUTH[1]}.+3.5*u*u-1.5*cos(u*6.)*step(abs(u),1.),arch=pow(max(0.,1.-u*u),.7);
 // The jaw comes down with the real loudness of her voice.
 float gap=open_*62.*arch,below=from.y-seam,jaw=open_*62.*mix(exp(-pow(x/150.,4.)),arch,exp(-max(0.,below-gap)/26.));
 float inside=0.;
 if(below>-gap*.18&&below<gap*.82&&gap>.6){inside=smoothstep(0.,2.,min(below+gap*.18,gap*.82-below));}
 if(below>0.)from.y-=min(below,jaw*.82*(1.-smoothstep(905.,985.,p.y)));
 else from.y+=gap*.18*exp(below/14.);
 // Her eyelids: the skin above each eye comes down over it.
 vec2 eye=p.x<${MOUTH[0]}.?vec2(${EYES[0]}):vec2(${EYES[1]});
 float side=p.x<${MOUTH[0]}.?1.:-1.,t=(p.x-eye.x)*side,e=(t+41.)/86.*2.-1.,line=609.+7.5*(e+1.),k=max(0.,1.-pow(abs(e),2.1));
 float top=line-23.*k,bottom=line+9.*k,shut=clamp(lids+.13+.10*smile,0.,1.),edge=mix(top,bottom+1.,shut);
 float over=step(top-9.,p.y)*smoothstep(edge+1.,edge-.5,p.y)*step(abs(e),1.);
 if(over>0.&&p.y>top-9.)from.y=top-9.+(p.y-top+9.)*9./max(9.,edge-top+9.);
 vec3 art=texture(light_,from/1280.).rgb,form=texture(form_,from/1280.).rgb,part=texture(parts,from/1280.).rgb;
 // A closed lid is smooth and round, a little darker toward the lashes.
 float dome=over*smoothstep(.10,.45,shut)*step(top,p.y),lit=clamp((p.y-top)/max(8.,edge-top),0.,1.);
 art.r=mix(art.r,textureLod(light_,vec2(eye.x,532.)/1280.,5.).r*(.70+.15*sin(lit*3.1416)-.20*lit*lit)*(1.-.22*e*e),dome);
 art.g*=1.-dome;form=mix(form,vec3(.5+.12*e*side,.5+.10*(1.-2.*lit),0.),dome);
 float cover=part.r,skin=part.g,ball=texture(parts,q).b*(1.-over),metal=art.b;
 vec3 n=vec3(form.xy*2.-1.,0.);n.z=sqrt(max(.03,1.-dot(n.xy,n.xy)));n=normalize(facing*n);
 float up=max(dot(n,key),0.),rim=pow(1.-clamp(n.z,0.,1.),2.2),far=form.r;
 // Light from her own heart, below, and a soft light from the other side.
 float under=max(0.,dot(n,normalize(vec3(-.1,-.75,.55)))),fill=max(0.,dot(n,normalize(vec3(.85,.10,.45))));
 float tone=art.r;
 // Toward the sides her skin thins to clear light, with her stars showing in it.
 float aside=smoothstep(88.,205.,length((p-vec2(622.,680.))*vec2(1.+.42*smoothstep(690.,930.,p.y),.70)))*skin*(1.-ball);
 float soft=mix(tone*(.34+.72*up),(tone*1.18-.12)*(.50+.62*up)*(1.-.32*aside)+.05*fill,skin);
 // Her skin stays blue light even when her mood is gold or white, never marble.
 vec3 own=mix(tint,vec3(.34,.86,1.),.6),deep=mix(vec3(.006,.040,.095),own*.10,.4),mid=mix(own,vec3(.05,.46,.82),.62)*.74,high=mix(own,vec3(.80,.97,1.),.72);
 vec3 c=mix(deep,mid,smoothstep(.08,.50,soft));c=mix(c,high,smoothstep(.34,.86,soft)*.97);
 c+=mid*under*(.10+.45*energy)+mix(tint,WHITE,.35)*rim*mix(.35,.62,skin)*(.8+.6*energy);
 // Light from inside her: strongest where her face is fullest, slowly breathing.
 c+=mix(tint,WHITE,.25)*skin*pow(clamp(n.z,0.,1.),3.)*(.05+.03*sin(time*.9)+.16*energy)*(1.-soft*.6);
 c+=WHITE*pow(max(0.,dot(n,normalize(key+vec3(0.,0.,1.)))),34.)*.20*skin;
 // Light runs along the strands of her hair.
 float run=pow(.5+.5*sin(p.y*.030+p.x*.011*sign(${MOUTH[0]}.-p.x)-time*1.3+far*9.),6.);
 c+=mix(tint,WHITE,.55)*art.g*(1.-metal)*(.34+.55*run+.6*energy)*(1.+.6*swirl);
 // Her crown is golden light.
 vec3 gold=mix(vec3(.15,.06,.008),vec3(.98,.66,.22),smoothstep(.12,.62,tone))+vec3(1.,.95,.78)*smoothstep(.62,1.,tone)*.75+GOLD*rim*.25;
 c=mix(c,gold*(.80+.35*up+.35*energy),metal);
 // Built up in fine lines, crossed now and then by one bright band.
 float fine=smoothstep(3.2,1.2,dot_);
 c*=1.-fine*.09*(.5+.5*cos(p.y*1.2566));
 float band=pow(.5+.5*cos((p.y/6144.+time*.075)*6.2832),60.);c*=1.+.5*band;
 // Threads of starlight between the stars, toward the edges of her face, as on
 // her neck and arms. The middle of her face stays clear.
 c+=mix(tint,WHITE,.5)*net(p/46.)*aside*(.34+.35*energy);
 // Stars in the light of her skin.
 vec2 cell=floor(p/9.),in_=fract(p/9.)-.5;float luck=hash(cell),far_=length(in_-(vec2(hash(cell+7.),hash(cell+13.))-.5)*.6);
 float star=step(.90,luck)*smoothstep(.20,0.,far_)*(.35+.65*sin(time*(.8+2.*luck)+luck*90.));
 c+=mix(tint,WHITE,.6)*max(0.,star)*mix(.55,.30,skin)*(1.-metal)*(1.-ball)*smoothstep(0.,1.,cover);
 float a=mix(.50+.42*smoothstep(.10,.55,soft)+.35*rim,.97,metal);
 a=mix(a,clamp(.42+.56*smoothstep(.06,.55,soft)+.35*rim-.22*aside,0.,1.),skin);
 // Her eyes: clear light around a ring of brighter light.
 if(ball>.003){
  vec2 g=(p-eye-look*vec2(9.,4.))/22.;float r=length(g),turn_=atan(g.y,g.x);
  float shade=1.-.62*exp(-max(0.,p.y-edge)/6.5),iris=smoothstep(1.04,.94,r),pupil=smoothstep(.46,.36,r);
  float thread=.86+.14*sin(turn_*23.+sin(turn_*5.)*2.5)*smoothstep(.35,.6,r);
  vec3 white=mix(mid*.9,high,.42)*(.36+.38*tone);
  vec3 ring=mix(mix(tint,vec3(.10,.62,1.),.6)*.72,mix(tint,WHITE,.35)*1.25,smoothstep(.95,.36,r))*thread*(1.-.62*smoothstep(.74,1.,r));
  vec3 o=mix(white,mix(ring,vec3(.004,.03,.06),pupil),iris)*shade;
  o+=WHITE*(smoothstep(.20,.08,length(g-vec2(-.26,-.36)))+.35*smoothstep(.13,.04,length(g-vec2(.30,.34))));
  o+=tint*exp(-r*r*1.4)*(.24+.45*energy)*(1.-pupil);
  c=mix(c,o,ball);a=mix(a,1.,ball);
 }
 // Lashes: the dark line where the lid ends.
 float lash=smoothstep(3.8,.4,abs(p.y-edge+.8))*smoothstep(1.,.86,abs(e))*step(top-6.,p.y);c=mix(c,deep*.8,lash*.88);
 if(inside>0.){float teeth=smoothstep(gap*.02,gap*.10,below+gap*.18)*smoothstep(gap*.42,gap*.22,below+gap*.18)*smoothstep(1.,.5,abs(u));
  c=mix(c,vec3(.004,.030,.065)+tint*(.05+.10*open_)+mix(tint,WHITE,.4)*teeth*.34,inside);a=mix(a,1.,inside);}
 c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.62,.74,.84),fault*.8);
 // Bright light softens before it burns out, so her features always read.
 c=c/(1.+max(0.,max(c.r,max(c.g,c.b))-.80)*.62);
 a*=cover*hold*smoothstep(0.,.8,wake);if(a<.006)discard;
 c+=mix(tint,WHITE,.4)*(art.g+.2)*smoothstep(.35,0.,abs(wake-.5))*.5;
 paint=vec4(min(c,vec3(1.))*a,a);
}`;

const loadPicture = path => new Promise((resolve, reject) => {
  const picture = new Image();
  picture.onload = () => resolve(picture);
  picture.onerror = () => reject(new Error("Her face could not be read"));
  picture.src = path;
});

/** The grid her face is stretched over: across, down and forward, in her heights. */
export function faceMesh(depth, size) {
  const spots = new Float32Array(size * size * 3), cells = new Uint16Array((size - 1) ** 2 * 6);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++)
    spots.set([x / (size - 1), y / (size - 1), forward(depth[i] / 255)], i * 3);
  for (let y = 0, at = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
    const a = y * size + x;
    for (const corner of [a, a + size, a + 1, a + 1, a + size, a + size + 1]) cells[at++] = corner;
  }
  return { spots, cells };
}
/** How far forward a depth stands: the same scale as the rest of her body. */
const forward = depth => (Math.max(.40, Math.min(.82, depth)) - .50) * .262;

/** Her head, ready to draw in `gl`. `stance` is the GLSL that turns it with
 *  her body. Rejects when the device or the pictures will not do. */
export async function createHead(gl, build, { stance, detail = 1, load = name => loadPicture(`./assets/goddess/athena-face-${name}.webp`) } = {}) {
  const pictures = await Promise.all(["light", "form", "parts", "depth"].map(load));
  const face = build(gl, vertex(stance), FACE), size = Math.round(150 * detail);
  const page = document.createElement("canvas");
  page.width = page.height = size;
  const pen = page.getContext("2d", { willReadFrequently: true });
  pen.drawImage(pictures.pop(), 0, 0, size, size);
  const mesh = faceMesh(pen.getImageData(0, 0, size, size).data.filter((_, i) => i % 4 === 0), size);
  const shape = gl.createVertexArray();
  gl.bindVertexArray(shape);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.spots, gl.STATIC_DRAW);
  const slot = gl.getAttribLocation(face.program, "spot");
  gl.enableVertexAttribArray(slot);
  gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.cells, gl.STATIC_DRAW);
  gl.useProgram(face.program);
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  pictures.forEach((picture, k) => {
    gl.activeTexture(gl.TEXTURE6 + k);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.uniform1i(face.at(["light_", "form_", "parts"][k]), 6 + k);
  });
  if (gl.getError() !== gl.NO_ERROR) throw new Error("face");
  const mix = new Float32Array(EXPRESSIONS.length);
  return {
    /** `tell` gives a program her stance and light. */
    draw({ tell, shape: does, key, gaze, wake, tall, ratio }) {
      if (wake <= 0) return;
      EXPRESSIONS.forEach((name, k) => { mix[k] = does[name] ?? 0; });
      // `dot_`: how many dots of her pictures one dot on screen covers.
      tell(face, shape, { wake, dot_: 1280 * 1536 / 320 / (tall * ratio) });
      gl.uniform1fv(face.at("mix_"), mix);
      gl.uniform3fv(face.at("key"), key);
      gl.uniform2f(face.at("look"), gaze.x, gaze.y);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.drawElements(gl.TRIANGLES, mesh.cells.length, gl.UNSIGNED_SHORT, 0);
    },
  };
}
