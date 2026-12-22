// OLYMPUS-APP-1: everything behind the orbs. Stars and orbit light are drawn
// on two 2D canvases, one behind Athena and one in front, so the orbits truly
// go round her; the core is a small WebGL canvas so the shader never runs over
// the whole window. Drawing only: this module knows
// nothing about entities, the model or Aegis.

import { OLYMPUS_TYPES, projectOrbit } from "./olympus-entities.mjs";

const ENERGY = "#62e5ff", MARBLE = "#dce8f0", OLYMPIAN = "#c5a66b";
const STEPS = 96, SPARKS = 54, BENDS = 22;
const METEOR = { every: 9, lasts: .9 };   // seconds

// A fixed sky: the same stars in the same places on every launch.
function starField(count) {
  let seed = 20261222;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => {
    const lift = next() * 2 - 1, turn = next() * 2 * Math.PI, ring = Math.sqrt(1 - lift * lift);
    const tint = next();
    return { x: ring * Math.cos(turn), y: lift, z: ring * Math.sin(turn), size: .42 + next() ** 12 * 1.9,
      light: .25 + next() * .75, color: tint > .9 ? OLYMPIAN : tint > .55 ? ENERGY : MARBLE };
  });
}

export function createSky(canvas, near) {
  const pen = canvas.getContext("2d"), front = near.getContext("2d");
  const far = pen, stars = starField(2800);
  let width = 0, height = 0, ratio = 1, cx = 0, cy = 0;

  function resize(w, h, sharpness) {
    const next = Math.min(1.75, globalThis.devicePixelRatio || 1) * sharpness;
    if (w === width && h === height && next === ratio) return;
    width = w; height = h; ratio = next;
    for (const page of [canvas, near]) {
      page.width = Math.round(w * ratio);
      page.height = Math.round(h * ratio);
    }
  }

  function drawStars({ yaw, pitch }, time) {
    const reach = Math.hypot(width, height) * .7;
    // The sky turns at a fraction of the orbit speed, which reads as distance.
    const turn = yaw * .35 + time * .12, tip = pitch * .35;
    for (const star of stars) {
      const x = star.x * Math.cos(turn) + star.z * Math.sin(turn), z1 = star.z * Math.cos(turn) - star.x * Math.sin(turn);
      const y = star.y * Math.cos(tip) - z1 * Math.sin(tip), z = star.y * Math.sin(tip) + z1 * Math.cos(tip);
      if (z > .15) continue;
      pen.globalAlpha = star.light * Math.min(1, .15 - z + .25);
      pen.fillStyle = star.color;
      const px = cx + x * reach, py = cy + y * reach, wide = star.size;
      // Most stars are about a pixel, where a square and a disc look the same.
      if (wide < .9) { pen.fillRect(px - wide, py - wide, wide * 2, wide * 2); continue; }
      pen.beginPath();
      pen.arc(px, py, wide, 0, 7);
      pen.fill();
    }
  }

  // Now and then a shooting star crosses behind the orbits.
  function drawMeteor(seconds) {
    const turn = Math.floor(seconds / METEOR.every), run = (seconds % METEOR.every) / METEOR.lasts;
    if (run >= 1) return;
    const chance = salt => { const n = Math.sin(turn * 127.1 + salt * 311.7) * 43758.5453; return n - Math.floor(n); };
    const slope = .35 + chance(3) * .4, side = chance(4) > .5 ? 1 : -1, size = Math.max(width, height);
    const x = width * (.15 + chance(1) * .7) + side * run * size * .3, y = height * chance(2) * .45 + run * size * .3 * slope;
    const tail = size * .11 * Math.sin(run * Math.PI);
    const light = pen.createLinearGradient(x, y, x - side * tail, y - tail * slope);
    light.addColorStop(0, MARBLE);
    light.addColorStop(.3, ENERGY);
    light.addColorStop(1, "transparent");
    pen.strokeStyle = light;
    pen.globalAlpha = Math.sin(run * Math.PI) * .9;
    pen.lineWidth = 1.6;
    pen.lineCap = "round";
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x - side * tail, y - tail * slope);
    pen.stroke();
  }

  // Each orbit is a stream of light that carries its orbs: a fine bright line,
  // two loose strands winding round it and sparks running along it. Behind
  // every orb the stream still glows from its passing.
  function drawOrbit(orbit, index, camera, lit, wakes, seconds, quick) {
    const color = OLYMPUS_TYPES[orbit.type].color, full = 2 * Math.PI, lift = lit ? 1.7 : 1;
    const wake = phase => wakes.reduce((most, orb) => Math.max(most, Math.exp(-((orb - phase) % full + full) % full * 2.3)), 0);
    const strand = (wide, strength, side, tint) => {
      let from = null;
      for (const page of [pen, front]) page.strokeStyle = tint;
      for (let i = 0; i <= STEPS; i++) {
        const phase = full * i / STEPS;
        const loose = side ? 1 + side * (.016 * Math.sin(phase * 9 - seconds * .9 + index) + .010 * Math.sin(phase * 4 + seconds * .5)) : 1;
        const to = projectOrbit(side ? { ...orbit, radius: orbit.radius * loose } : orbit, phase, camera);
        if (from) {
          const page = from.depth < .5 ? pen : front;
          page.globalAlpha = Math.min(1, strength * lift * (.16 + .84 * from.depth ** 1.5) * (.26 + 1.1 * glows[i - 1]));
          page.lineWidth = wide * from.scale;
          page.beginPath();
          page.moveTo(cx + from.x, cy + from.y);
          page.lineTo(cx + to.x, cy + to.y);
          page.stroke();
        }
        from = to;
      }
    };
    const glows = Array.from({ length: STEPS }, (_, i) => wake(full * (i + .5) / STEPS));
    strand(15, .065, 0, color);
    strand(1.5, .8, 0, color);
    if (quick) return;
    strand(5, .17, 0, color);
    strand(.9, .5, 1, color);
    strand(.9, .5, -1, ENERGY);
    // Sparks run a little faster than the orbs.
    for (let i = 0; i < SPARKS; i++) {
      const chance = salt => { const n = Math.sin((i + index * 31) * 127.1 + salt * 311.7) * 43758.5453; return n - Math.floor(n); };
      const phase = (chance(1) * full + seconds * (.05 + .07 * chance(2))) % full, spread = 1 + (chance(3) - .5) * .06;
      const { x, y, depth, scale } = projectOrbit({ ...orbit, radius: orbit.radius * spread }, phase, camera), page = depth < .5 ? pen : front;
      const size = (.5 + 1.1 * chance(4) ** 3) * scale;
      page.fillStyle = chance(5) > .6 ? MARBLE : color;
      page.globalAlpha = Math.min(1, lift * (.2 + .8 * depth) * (.35 + .65 * wake(phase)) * (.55 + .45 * Math.sin(seconds * (1 + 2 * chance(6)) + i)));
      page.beginPath();
      page.arc(cx + x, cy + y, size, 0, 7);
      page.fill();
    }
  }

  // Light between the core and an orb: a bowed thread with two loose strands
  // round it. `from` and `to` are the lit part, `head` its bright point.
  function drawBeam({ x, y, color, behind, from = 0, to = 1, head = null, light = 1, flow = false }, seconds) {
    const pen = behind ? far : front, dx = x - cx, dy = y - cy, long = Math.hypot(dx, dy) || 1;
    const across = { x: -dy / long, y: dx / long }, bow = long * .12 * (dx < 0 ? 1 : -1);
    const at = (share, strand = 0) => {
      const loose = Math.sin(share * Math.PI), side = bow * 2 * share * (1 - share) * 2 +
        strand * loose * 7 * Math.sin(share * 13 - seconds * 7 + strand * 1.7);
      return [cx + dx * share + across.x * side, cy + dy * share + across.y * side];
    };
    const glow = pen.createLinearGradient(cx, cy, x, y);
    glow.addColorStop(0, "transparent");
    glow.addColorStop(.22, ENERGY);
    glow.addColorStop(1, color);
    pen.strokeStyle = glow;
    pen.lineCap = "round";
    for (const [wide, alpha, strand] of [[11, .08, 0], [4, .2, 0], [1.5, .95, 0], ...(flow || head !== null ? [[1, .5, 1], [1, .5, -1]] : [])]) {
      pen.globalAlpha = alpha * light;
      pen.lineWidth = wide;
      pen.beginPath();
      for (let i = 0; i <= BENDS; i++) pen[i ? "lineTo" : "moveTo"](...at(from + (to - from) * i / BENDS, strand));
      pen.stroke();
    }
    const spark = (share, size, alpha, tint) => {
      const [px, py] = at(share), halo = pen.createRadialGradient(px, py, 0, px, py, size);
      halo.addColorStop(0, MARBLE);
      halo.addColorStop(.25, tint);
      halo.addColorStop(1, "transparent");
      pen.fillStyle = halo;
      pen.globalAlpha = alpha * light;
      pen.beginPath();
      pen.arc(px, py, size, 0, 7);
      pen.fill();
    };
    if (head !== null) spark(head, 26, 1, color);
    // Work in progress: light runs out to it and back.
    if (flow) for (let i = 0; i < 6; i++) {
      const run = (seconds * .55 + i / 6) % 1;
      spark(i % 2 ? 1 - run : run, 9, Math.sin(run * Math.PI), i % 2 ? color : ENERGY);
    }
  }

  return {
    draw({ width: w, height: h, x = w / 2, y = h / 2, camera, seconds = 0, orbits, litOrbit = -1, links = [], beams = [], worlds = [], lay = null, starry = true, wakes = [], quick = false, sharpness = 1 }) {
      resize(w, h, sharpness);
      cx = x; cy = y;
      for (const page of [pen, front]) {
        page.setTransform(ratio, 0, 0, ratio, 0, 0);
        page.clearRect(0, 0, w, h);
        page.globalCompositeOperation = "lighter";
      }
      if (starry) drawStars(camera, camera.time);
      if (seconds) drawMeteor(seconds);
      orbits.forEach((orbit, index) => drawOrbit(orbit, index, camera, index === litOrbit, wakes[index] ?? [], seconds, quick));
      pen.lineWidth = 1;
      for (const { a, b, color } of links) {
        pen.globalAlpha = .55;
        pen.strokeStyle = color;
        pen.beginPath();
        pen.moveTo(a.x, a.y);
        // Bow the line around the core instead of crossing it.
        pen.quadraticCurveTo((a.x + b.x) / 2 + ((a.x + b.x) / 2 - cx) * .25, (a.y + b.y) / 2 + ((a.y + b.y) / 2 - cy) * .25, b.x, b.y);
        pen.stroke();
      }
      for (const beam of beams) drawBeam(beam, seconds);
      // The orbs themselves, furthest first, over their own orbits.
      if (lay) for (const page of [pen, front]) page.globalCompositeOperation = "source-over";
      if (lay) for (const world of [...worlds].sort((a, b) => a.depth - b.depth)) lay(world.behind ? pen : front, world.index, world.x, world.y, world.wide, world.alpha);
    },
  };
}

const VERTEX = "attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}";
const FRAGMENT = `precision highp float;
varying vec2 q;uniform float time,energy,heat,sound,ward,ripple,swirl,fault;uniform vec3 tint;
float hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+7.1;a*=.5;}return v;}
// Distance to the nearest edge of a honeycomb cell, for the ward.
float comb(vec2 p){vec2 s=vec2(1.,1.732);vec2 a=mod(p,s)-s*.5,b=mod(p-s*.5,s)-s*.5;
 vec2 g=abs(dot(a,a)<dot(b,b)?a:b);return .5-max(g.x,dot(g,s*.5));}
// A comet running round the core at one radius.
float comet(float d,float turn,float at,float speed){
 return exp(-pow((d-at)*80.,2.))*pow(fract(turn-time*speed),5.);}
void main(){
 float r=length(q),R=.40+.035*energy;vec3 marble=vec3(.863,.91,.941),c=vec3(0.);float a=0.;
 if(r<R){
  float z=sqrt(R*R-r*r)/R;vec3 n=vec3(q/R,z);
  float t=time*.35;mat2 m=mat2(cos(t),-sin(t),sin(t),cos(t));vec3 s=n;s.xz=m*s.xz;
  float w=fbm(s*2.2+vec3(0.,time*.10,0.));
  float veins=pow(1.-abs(2.*fbm(s*3.1+w*1.9+heat)-1.),7.);
  float deep=fbm(s*1.4-vec3(time*.07));
  float rim=pow(1.-z,2.6);
  c=tint*(.06+.30*deep*deep)+mix(tint,marble,.45)*veins*(.75+1.1*energy)*(1.-.75*fault);
  float crack=pow(1.-abs(2.*noise(n*3.4+vec3(4.,1.,2.))-1.),22.);
  c=mix(c,c*.55,fault)+marble*crack*fault*.8;
  c+=marble*pow(max(0.,1.-r/(R*.8)),2.2)*(.8+.9*energy);
  c+=mix(tint,marble,.35)*rim*1.25;
  c+=marble*pow(max(0.,dot(n,normalize(vec3(-.45,.6,.66)))),42.)*.7;
  a=clamp(.9+rim,0.,1.)*smoothstep(R,R-.012,r);c*=smoothstep(R,R-.012,r);
 }
 float d=max(0.,r-R),angle=atan(q.y,q.x);
 float wisps=fbm(vec3(cos(angle)*2.2,sin(angle)*2.2,r*3.4-time*.28));
 float corona=exp(-d*(9.-3.*energy))*(.30+.95*wisps*wisps*(1.+energy));
 float edge=smoothstep(1.,.62,r)*step(R-.012,r);
 c+=mix(tint,marble,exp(-d*26.)*.6)*corona*edge;
 float streak=exp(-abs(q.y)*(90.-40.*energy))*exp(-abs(q.x)*2.6)*smoothstep(1.,.5,abs(q.x));
 c+=mix(tint,marble,.5)*streak*(.28+.5*energy);
 float turn=angle/6.2832+.5;
 c+=mix(tint,marble,.35)*swirl*(comet(d,turn,.085,.42)+.7*comet(d,turn+.5,.085,.42)+.6*comet(d,1.-turn,.15,.27));
 // Ripples need a live sound: silence draws none.
 float wave=pow(.5+.5*sin(d*44.-sign(ripple)*time*8.),6.)*exp(-d*4.5)*smoothstep(.95,.6,r)*step(R,r);
 c+=mix(tint,marble,.3)*wave*abs(ripple)*sound*1.3;
 float dome=r/.68;
 if(ward>.001&&dome<1.06){
  float bulge=1./sqrt(max(.12,1.-min(dome,.99)*min(dome,.99)*.8));
  float lines=smoothstep(.07,.0,comb(q*bulge*7.));
  float sweep=.35+.65*pow(.5+.5*sin(q.y*5.+q.x*2.-time*1.6),4.);
  float shell=exp(-pow((dome-1.)*26.,2.));
  c+=tint*ward*step(dome,1.)*(lines*sweep*(.12+.75*dome*dome)+.10*dome*dome);
  c+=mix(tint,marble,.4)*ward*shell*(.9+.6*energy);
 }
 a=max(a,clamp(max(c.r,max(c.g,c.b)),0.,1.));
 gl_FragColor=vec4(c,a);}`;

/** The living core. Returns null when WebGL is unavailable; CSS then shows a still one. */
export function createCore(canvas) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = name => gl.getUniformLocation(program, name);
  const scalars = ["sound", "ward", "ripple", "swirl", "fault", "heat"].map(name => [name, at(name)]);
  const time = at("time"), energy = at("energy"), tint = at("tint");
  let lost = false;
  canvas.addEventListener("webglcontextlost", () => { lost = true; canvas.hidden = true; });
  return {
    draw({ size, seconds, level, color, sharpness = 1, ...values }) {
      if (lost) return;
      const pixels = Math.min(640, Math.round(size * Math.min(2, globalThis.devicePixelRatio || 1) * sharpness));
      if (canvas.width !== pixels) { canvas.width = canvas.height = pixels; gl.viewport(0, 0, pixels, pixels); }
      gl.uniform1f(time, seconds);
      gl.uniform1f(energy, level);
      for (const [name, slot] of scalars) gl.uniform1f(slot, values[name]);
      gl.uniform3fv(tint, color);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
