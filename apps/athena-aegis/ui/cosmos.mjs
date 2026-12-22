// The sky Athena stands in: a galaxy she is the heart of, in the same plane as
// the orbits, so turning the stage turns all of it. Her real voice travels
// outward through its stars. Drawing only; one WebGL 2 canvas behind the rest.
// Returns null where the device cannot draw it: olympus-sky.mjs then keeps its
// own stars, over the still nebula.

const STARS = Object.freeze({ disc: 26000, far: 7000 });
const FINE = 420;           // the soft clouds are drawn this many pixels wide
const REST = 3;               // and only on every third frame, or ninth on a slow PC: they move slowly
export const REACH = 16;      // steps of her voice kept on its way out
const CARRY = 2.6;            // seconds a sound takes to reach the rim

/** Her voice on its way out: the newest sound at the heart, older ones further off. */
export function createReach() {
  const heard = new Float32Array(REACH);
  let since = 0;
  return {
    heard,
    hear(sound, elapsed) {
      since += Math.max(0, Math.min(CARRY, elapsed));
      const step = CARRY / REACH;
      while (since >= step) { since -= step; heard.copyWithin(1, 0); heard[0] = 0; }
      heard[0] = Math.max(heard[0], Math.min(1, Math.max(0, sound)));
    },
  };
}

/** The same galaxy on every launch: x, z in its plane, y above it, light, kind and warmth. */
export function gatherGalaxy(disc = STARS.disc, far = STARS.far) {
  let seed = 20261222;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const bell = () => (next() + next() + next() - 1.5) / 1.5;
  const stars = new Float32Array((disc + far) * 6);
  for (let i = 0; i < disc + far; i++) {
    if (i < disc) {
      const loose = next() < .22, r = .05 + 1.95 * next() ** .8;
      // Two great arms, wound the way the clouds are.
      const turn = loose ? next() * 6.2832 : (next() < .5 ? 0 : Math.PI) + 2.5 * Math.log(r + .12) + bell() * (.62 - .12 * r);
      stars.set([Math.cos(turn) * r, bell() * .05 * (1 + 1.4 * Math.exp(-r * 6)), Math.sin(turn) * r, .16 + .84 * next() ** 5, 0, Math.exp(-r * 2.1) + .3 * next()], i * 6);
    } else {
      const lift = next() * 2 - 1, turn = next() * 6.2832, ring = Math.sqrt(1 - lift * lift);
      stars.set([ring * Math.cos(turn), lift, ring * Math.sin(turn), .14 + .86 * next() ** 9, 1, next()], i * 6);
    }
  }
  return stars;
}

const SHEET = `#version 300 es
in vec2 corner;out vec2 uv;void main(){uv=corner*.5+.5;gl_Position=vec4(corner,0.,1.);}`;
// `spot` is a place on the screen from the galaxy's heart, in its own radii.
const CLOUD = `#version 300 es
precision highp float;in vec2 uv;out vec4 paint;
uniform vec4 place;uniform vec2 lean;uniform vec3 tint;uniform float time,turn,wake,level,calm;uniform float heard[${REACH}];
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return v;}
float voice(float r){float at=clamp(r/1.9,0.,1.)*${REACH - 1}.;int i=int(at);return mix(heard[i],heard[min(i+1,${REACH - 1})],fract(at));}
void main(){
 vec2 spot=(uv*2.-1.-place.xy)/place.zw;
 // Lying in the plane of the orbits, and rolled with them.
 vec2 flat_=mat2(cos(lean.y),-sin(lean.y),sin(lean.y),cos(lean.y))*spot;flat_.y/=max(.24,sin(lean.x));
 float r=length(flat_),a=atan(flat_.y,flat_.x);
 // The far sky: slow folded curtains of gas, drifting past one another.
 vec2 q=spot*1.15+vec2(turn*.22,0.);
 vec2 fold=vec2(fbm(q*1.3+time*.012),fbm(q*1.3+vec2(5.2,1.3)-time*.010));
 float gas=fbm(q*1.5+fold*2.4+vec2(-time*.014,time*.006)),thread=pow(1.-abs(2.*fbm(q*2.2+fold*3.1+9.)-1.),5.);
 vec3 deep=vec3(.012,.030,.062),sea=vec3(.030,.165,.330),ice=vec3(.16,.62,.80),gold=vec3(1.,.66,.30),dusk=vec3(.20,.16,.44);
 float body=smoothstep(.42,.86,gas);
 vec3 sky=deep*.55+sea*body*body*1.5+dusk*smoothstep(.50,.90,fold.y)*body*.55+ice*thread*body*.42;
 // Darker where she stands, so she is the brightest thing in it.
 sky*=1.-.62*exp(-pow(spot.x*4.2,2.))*smoothstep(-.3,.25,spot.y);
 // The galaxy itself, wound like its stars, with dark lanes of dust.
 float wind=a-2.5*log(r+.12)-turn,arm=pow(.5+.5*cos(2.*wind),2.2);
 vec2 on=vec2(cos(a-turn),sin(a-turn))*r;
 float grain=fbm(on*3.4+fold*.9),dust=smoothstep(.40,.72,fbm(on*5.2+vec2(cos(wind),sin(wind))*.8+4.));
 float disc=exp(-r*1.5)*smoothstep(2.1,.9,r);
 vec3 light=mix(mix(ice,tint,.45),gold,exp(-r*2.6));
 sky+=light*disc*(.12+2.5*arm*grain*grain*1.5)*(1.-.62*dust*smoothstep(.12,.5,r));
 sky+=mix(gold,vec3(1.,.93,.80),.4)*exp(-r*7.5)*.55*(.8+.35*level);
 // What she is saying, rolling outward.
 sky+=mix(tint,vec3(1.),.25)*voice(r)*disc*(.35+arm*grain*1.6);
 sky*=1.-.55*smoothstep(.75,1.5,length(uv*2.-1.));
 sky=1.-exp(-sky*1.5);
 paint=vec4(mix(deep,sky,wake)*calm,1.);
}`;
const LAY = `#version 300 es
precision mediump float;in vec2 uv;out vec4 paint;uniform sampler2D clouds;
void main(){float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
 paint=vec4(texture(clouds,uv).rgb+(grain-.5)/170.,1.);}`;
const STAR_VERTEX = `#version 300 es
layout(location=0) in vec3 at;layout(location=1) in vec3 gift;
uniform vec4 place;uniform vec2 lean,size;uniform vec3 tint;uniform float time,turn,wake,ratio,calm;uniform float heard[${REACH}];
out vec4 color;out float flare;
void main(){
 float luck=fract(gift.x*91.7+gift.z*37.3),far=gift.y;vec3 p=at;float shine=gift.x;
 float angle=mix(turn,turn*.30,far);
 if(far<.5){
  // Inner stars run ahead of the arms a little, then the arms catch them again.
  float r=length(at.xz);angle+=.16*sin(time*.05+luck*6.28)*exp(-r);
  p*=mix(.05+.5*luck,1.,wake);angle-=(1.-wake)*(3.-r);
 }
 p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
 float tip=mix(lean.x,lean.x*.35,far);
 float y=p.z*sin(tip)+p.y*cos(tip),z=p.z*cos(tip)-p.y*sin(tip);
 float grow=mix(3.4/(3.4-z*.9),1.9,far);
 vec2 on=mat2(cos(lean.y),sin(lean.y),-sin(lean.y),cos(lean.y))*vec2(p.x,y);
 gl_Position=vec4(on*grow*place.zw+place.xy,0.,1.);
 if(far>.5&&z>.2)gl_Position=vec4(9.);
 float r=length(at.xz),step_=clamp(r/1.9,0.,1.)*${REACH - 1}.;int i=int(step_);
 float said=far<.5?mix(heard[i],heard[min(i+1,${REACH - 1})],fract(step_)):0.;
 float twinkle=.72+.28*sin(time*(.6+2.2*luck)+luck*60.);
 vec3 warm=vec3(1.,.80,.50),cool=mix(vec3(.62,.86,1.),tint,.35);
 color=vec4(mix(cool,warm,far<.5?smoothstep(.25,.9,gift.z):step(.86,gift.z)),1.)*min(1.,(.18+shine)*twinkle*(1.+2.6*said))*wake*calm;
 flare=smoothstep(.90,1.,shine);
 gl_PointSize=ratio*(1.1+1.7*shine*grow*.8+1.4*said+flare*17.*(.8+.2*twinkle));
}`;
const STAR = `#version 300 es
precision mediump float;in vec4 color;in float flare;out vec4 paint;
void main(){
 vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);
 float soft=exp(-d*3.4)*smoothstep(1.,.6,d);
 // The brightest have a hard heart, a halo and four fine rays.
 float rays=(exp(-abs(q.x)*34.)*exp(-abs(q.y)*3.4)+exp(-abs(q.y)*34.)*exp(-abs(q.x)*3.4))*smoothstep(1.,.5,d);
 float great=exp(-d*70.)*1.6+exp(-d*8.)*.16+rays*.55;
 paint=color*min(1.,mix(soft,great,flare));paint.a=1.;
}`;

export function createCosmos(canvas, { stars = STARS } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const build = (vertex, fragment) => {
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, vertex === SHEET ? "corner" : "at");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "shader");
    const slots = new Map();
    return { program, at: name => { if (!slots.has(name)) slots.set(name, gl.getUniformLocation(program, name)); return slots.get(name); } };
  };
  const named = gl.getExtension("WEBGL_debug_renderer_info");
  const software = Boolean(named) && /swiftshader|llvmpipe|basic render|software/i.test(gl.getParameter(named.UNMASKED_RENDERER_WEBGL));
  const strong = Boolean(named) && /nvidia|geforce|rtx|radeon rx|radeon pro|arc\(tm\)|apple m/i.test(gl.getParameter(named.UNMASKED_RENDERER_WEBGL)) && !software;
  let cloud, lay, star;
  try { cloud = build(SHEET, CLOUD); lay = build(SHEET, LAY); star = build(STAR_VERTEX, STAR); } catch { return null; }
  const points = gatherGalaxy(stars.disc, stars.far), count = points.length / 6;
  const shape = (data, parts, stride) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    parts.forEach(([wide, from], slot) => {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, wide, gl.FLOAT, false, stride * 4, from * 4);
    });
    return array;
  };
  const sheet = shape(new Float32Array([-1, -1, 3, -1, -1, 3]), [[2, 0]], 2), field = shape(points, [[3, 0], [3, 3]], 6);
  const room = { frame: gl.createFramebuffer(), picture: gl.createTexture(), width: 0, height: 0, age: 0 };
  let lost = false;
  canvas.addEventListener("webglcontextlost", () => { lost = true; canvas.hidden = true; });

  function fit(width, height, sharpness) {
    const CLOUDS = Math.round(FINE * (sharpness < .7 ? .6 : 1)), w = CLOUDS, h = Math.max(1, Math.round(CLOUDS * height / width)), wide = Math.min(w, Math.round(w * CLOUDS / Math.max(w, h))), high = Math.min(h, CLOUDS);
    if (room.width === wide && room.height === high) return;
    room.width = wide; room.height = high; room.age = 0;
    gl.bindTexture(gl.TEXTURE_2D, room.picture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, room.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, room.picture, 0);
  }

  return {
    get lost() { return lost; },
    /** True when no graphics chip is drawing this. */
    software,
    /** True on a graphics card with power to spare. */
    strong,
    /** `x`, `y` is the heart and `reach` the galaxy's radius, all in CSS pixels. */
    draw({ width, height, x, y, reach, camera, seconds, color, level, heard, wake = 1, calm = 1, sharpness = 1, still = false }) {
      if (lost) return;
      const ratio = Math.min(1.5, globalThis.devicePixelRatio || 1) * sharpness, w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      fit(width, height, sharpness);
      const place = [x / width * 2 - 1, 1 - y / height * 2, reach * 2 / width, reach * 2 / height];
      const turn = -(camera.yaw + camera.time * .8), lean = [camera.pitch, -(camera.roll ?? 0)];
      const tell = ({ program, at }) => {
        gl.useProgram(program);
        gl.uniform4fv(at("place"), place);
        gl.uniform2fv(at("lean"), lean);
        gl.uniform3fv(at("tint"), color);
        gl.uniform1fv(at("heard"), heard);
        for (const [name, value] of Object.entries({ time: seconds, turn, wake, level, ratio, calm })) if (at(name)) gl.uniform1f(at(name), value);
      };
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, room.picture);
      gl.bindVertexArray(sheet);
      if (still || room.age++ % (sharpness < .7 ? REST * 3 : REST) === 0) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, room.frame);
        gl.viewport(0, 0, room.width, room.height);
        tell(cloud);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(lay.program);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(field);
      tell(star);
      // A slow PC gets fewer: the far ones are at the end, so both kinds thin out.
      const share = sharpness < .7 ? .45 : 1;
      gl.drawArrays(gl.POINTS, 0, Math.round(stars.disc * share));
      gl.drawArrays(gl.POINTS, stars.disc, Math.round((count - stars.disc) * share));
    },
  };
}
