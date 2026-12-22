// ATHENA-PRESENCE-3D-1: Athena in three dimensions. Her launch painting is
// the skin of a sculpted relief (release/derive_athena_relief.py), so she
// turns with real depth, catches a moving light, and is lit by the star she
// floats behind. She is a statue: she floats and glows, and never blinks or
// gestures.
//
// The light in her marble is a record of real sound. Each point shows how loud
// it was a moment ago, so her voice travels outward from her heart and the
// owner's travels in. Silence sends nothing.
//
// Drawing only. When WebGL 2 is missing the painting itself is shown instead.

export const STATUE = Object.freeze({
  aspect: 1024 / 1536,
  relief: .19,              // back to front, as a share of her height
  eye: 2.6,                 // viewer's distance, in her heights
  yaw: .3,                  // the relief holds up to about 17 degrees
  pitch: .14,
  heart: [.505, .27],       // where the light starts, on the painting
  crown: .004,              // the top of her crown, on the painting
  feet: .985,
});
export const ECHO = Object.freeze({ slots: 64, seconds: 1.6 });

// Turns freely near the middle and firms up toward the limit.
const ease = (value, reach) => reach * Math.tanh(value / reach);

/** How she stands at a moment: a slow float and turn, plus where the owner looks from. */
export function statuePose({ seconds = 0, turn = 0, lift = 0 }) {
  return {
    yaw: ease(.13 * Math.sin(seconds * .31) + turn, STATUE.yaw),
    pitch: ease(.02 * Math.sin(seconds * .23 + 1) + lift, STATUE.pitch),
    bob: .0075 * Math.sin(seconds * .8),
  };
}

/** The last moments of loudness, newest first, evenly spaced in time. */
export function createEcho() {
  const levels = new Uint8Array(ECHO.slots), step = ECHO.seconds / ECHO.slots;
  let owed = 0;
  return {
    levels,
    hear(level, elapsed) {
      const now = Math.round(255 * Math.max(0, Math.min(1, Number(level) || 0)));
      let moved = false;
      for (owed += Math.min(elapsed, ECHO.seconds); owed >= step; owed -= step) { levels.copyWithin(1, 0); moved = true; }
      levels[0] = moved ? now : Math.max(levels[0], now);
    },
  };
}

// PHONE-SPEED-1: the phone runs Qwen on its CPU, so her frames are paced and
// the render loop does not take the model's thermal budget. 0 is every frame.
export function heroFrameRate({ platform, busy }) {
  if (platform === "android") return busy ? 15 : 30;
  return busy ? 30 : 0;
}
export function frameDue(now, last, fps) {
  if (!(fps > 0)) return true;
  // Half a millisecond of slack keeps a 60 Hz display from skipping a
  // 30 fps frame on rAF timing jitter.
  return now - last >= 1000 / fps - .5;
}

const BODY_VERTEX = `#version 300 es
in vec3 spot;uniform mat3 turn;uniform vec4 place;uniform vec3 lens;
out vec2 uv;out vec3 at;
void main(){
 uv=spot.xy;
 at=turn*vec3((spot.x-.5)*${STATUE.aspect.toFixed(5)},.5-spot.y,(spot.z-.5)*${STATUE.relief});
 at.y+=lens.y;
 float near=lens.x/(lens.x-at.z);
 gl_Position=vec4(place.xy+at.xy*near*place.zw,-at.z*.5,1.);
}`;
const BODY = `#version 300 es
precision highp float;
in vec2 uv;in vec3 at;out vec4 paint;
uniform sampler2D skin,form,echo;uniform mat3 turn;
uniform vec3 key,star,tint;uniform vec2 fade;
uniform float time,energy,swirl,fault,ward,inward,wake,glow;
const vec3 GOLD=vec3(1.,.8,.46),MARBLE=vec3(.863,.91,.941);
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
 vec4 art=texture(skin,uv);
 if(art.a<.02)discard;
 vec3 shape=texture(form,uv).rgb;
 vec3 n=vec3(shape.rg*2.-1.,0.);
 n.z=sqrt(max(.04,1.-dot(n,n)));
 n=normalize(turn*n);
 float metal=smoothstep(.10,.34,art.r-art.b);
 // The painting already holds soft light. Shade around it, never over it.
 vec3 color=art.rgb*(.26+.18*(n.y*.5+.5)+.70*max(dot(n,key),0.));
 vec3 half_=normalize(key+vec3(0.,0.,1.));
 float shine=pow(max(dot(n,half_),0.),mix(46.,18.,metal));
 color+=mix(MARBLE*.22,GOLD*.62,metal)*shine;
 // Lit from below by the star in front of her.
 vec3 toStar=star-at;float far=length(toStar);
 float lit=max(dot(n,toStar/far),0.)/(1.+far*far*34.);
 color+=(art.rgb*.8+.12)*mix(tint,MARBLE,.25)*lit*glow;
 float rim=pow(1.-n.z,2.4);
 color+=mix(tint,MARBLE,.3)*rim*(.16+.34*energy);
 // Light in the threads of the marble.
 float reach=distance((uv-vec2(${STATUE.heart}))*vec2(${STATUE.aspect.toFixed(5)},1.),vec2(0.));
 float rest=pow(.5+.5*cos(reach*21.-time*1.15),10.)*.34;
 float moment=reach/.72;
 float heard=texture(echo,vec2(mix(moment,1.-moment,inward),.5)).r;
 float climb=pow(fract(uv.y*1.7+time*.42+.06*sin(uv.x*19.)),7.)*swirl;
 float charge=.10+rest*(1.-.6*swirl)+energy*.26+heard*heard*mix(1.5,.7,metal)+climb*1.25+ward*(.25+.25*sin(time*2.2-reach*16.));
 color+=mix(mix(tint,MARBLE,.25),GOLD,metal*.85)*shape.b*charge*(1.-fault);
 color+=art.rgb*heard*heard*.2;
 color=mix(color,vec3(dot(color,vec3(.3,.55,.15)))*vec3(.62,.74,.84),fault*.8);
 // She wakes from the heart outward: the threads first, then the marble.
 float front=wake*1.25;
 float awake=smoothstep(reach-.02,reach+.30,front);
 float edge=smoothstep(.16,0.,abs(front-reach-.03))*step(wake,.999);
 color=color*awake+mix(tint,MARBLE,.4)*(shape.b*1.6+.10)*edge;
 float body=max(awake,edge*(.15+shape.b));
 // Below the star she dissolves into light.
 float grain=hash(floor(uv*vec2(1024.,1536.)));
 float gone=smoothstep(fade.x,fade.y,uv.y+(grain-.5)*.05);
 color+=tint*shape.b*gone*.5;
 float a=art.a*body*(1.-gone);
 paint=vec4(color*a,a);
}`;
const MOTE_VERTEX = `#version 300 es
in vec4 seed;uniform mat3 turn;uniform vec4 place;uniform vec3 lens;uniform float time,span,size;
out float light,warm;
void main(){
 float life=fract(seed.x+time*(.018+.03*seed.y)),wind=seed.z*6.2832+time*(.10+.12*seed.y);
 float wide=(.16+.30*seed.w)*(1.-.35*life);
 vec3 at=turn*vec3(cos(wind)*wide,mix(.5-span,.56,life),sin(wind)*wide);
 float near=lens.x/(lens.x-at.z);
 gl_Position=vec4(place.xy+at.xy*near*place.zw,-at.z*.5,1.);
 light=sin(life*3.1416)*(.35+.65*pow(.5+.5*sin(time*(1.+2.*seed.y)+seed.z*40.),2.));
 warm=step(.72,seed.w);
 gl_PointSize=size*(1.2+3.2*seed.y*seed.y)*near;
}`;
const MOTE = `#version 300 es
precision mediump float;in float light,warm;out vec4 paint;uniform vec3 tint;uniform float power;
void main(){float d=length(gl_PointCoord-.5)*2.;
 float a=(exp(-d*d*7.)-.001)*light*power;
 paint=vec4(mix(tint,vec3(1.,.82,.5),warm)*a,0.);}`;

function build(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "shader");
  const slots = new Map();
  return { program, at: name => {
    if (!slots.has(name)) slots.set(name, gl.getUniformLocation(program, name));
    return slots.get(name);
  } };
}

const loadPicture = source => new Promise((resolve, reject) => {
  const picture = new Image();
  picture.onload = () => resolve(picture);
  picture.onerror = () => reject(new Error("Her relief could not be read"));
  picture.src = source;
});

// Read a picture's bytes at a small size, to shape the mesh with.
function readPixels(picture, width, height) {
  const page = document.createElement("canvas");
  page.width = width; page.height = height;
  const pen = page.getContext("2d", { willReadFrequently: true });
  pen.drawImage(picture, 0, 0, width, height);
  return pen.getImageData(0, 0, width, height).data;
}

/** The mesh: a grid pushed forward by her depth, without the empty cells. */
export function reliefMesh(depth, alpha, columns, rows) {
  const spots = new Float32Array(columns * rows * 3), cells = [];
  for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < columns; x++, i++)
    spots.set([x / (columns - 1), y / (rows - 1), depth[i * 4] / 255], i * 3);
  for (let y = 0; y < rows - 1; y++) for (let x = 0; x < columns - 1; x++) {
    const a = y * columns + x, corners = [a, a + 1, a + columns, a + columns + 1];
    // A neighbour's edge can cross into an empty cell, so look one step wider.
    const near = [a - 1, a + 2, a - columns, a + 2 * columns, ...corners];
    if (near.some(at => alpha[at * 4 + 3] > 0)) cells.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
  }
  return { spots, cells: new Uint16Array(cells) };
}

/**
 * Bring the painting to three dimensions on `canvas`. Resolves to null when
 * the device cannot, and the caller keeps showing the painting.
 */
export async function createStatue(canvas, painting, { motes = 150, detail = 1 } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  let body, dust, count, lost = false;
  try {
    const [form, relief] = await Promise.all(["surface", "depth"].map(name => loadPicture(`./assets/goddess/athena-${name}.webp`)));
    await painting.decode();
    body = build(gl, BODY_VERTEX, BODY);
    dust = build(gl, MOTE_VERTEX, MOTE);
    const columns = Math.round(160 * detail), rows = Math.round(240 * detail);
    const mesh = reliefMesh(readPixels(relief, columns, rows), readPixels(painting, columns, rows), columns, rows);
    count = mesh.cells.length;
    const attribute = (kit, name, data, size) => {
      kit.shape = gl.createVertexArray();
      gl.bindVertexArray(kit.shape);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const slot = gl.getAttribLocation(kit.program, name);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
    };
    attribute(body, "spot", mesh.spots, 3);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.cells, gl.STATIC_DRAW);
    // The same motes in the same places on every launch.
    let number = 20261222;
    attribute(dust, "seed", Float32Array.from({ length: motes * 4 }, () => (number = number * 48271 % 2147483647) / 2147483647), 4);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    [painting, form].forEach((picture, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    });
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    if (gl.getError() !== gl.NO_ERROR) throw new Error("texture");
  } catch { return null; }
  gl.useProgram(body.program);
  ["skin", "form", "echo"].forEach((name, unit) => gl.uniform1i(body.at(name), unit));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const echo = createEcho();
  canvas.addEventListener("webglcontextlost", () => { lost = true; });

  return {
    get lost() { return lost; },
    hear: echo.hear,
    /**
     * Sizes are CSS pixels inside the canvas: `middle` is the centre of her
     * painting, `tall` her full height, `star` the light in front of her.
     */
    draw({ width, height, middle, tall, star, pose, light, seconds, look, energy, fade, wake = 1, sharpness = 1 }) {
      if (lost) return;
      const ratio = Math.min(1.75, globalThis.devicePixelRatio || 1) * sharpness;
      const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const [cy, sy, cp, sp] = [Math.cos(pose.yaw), Math.sin(pose.yaw), Math.cos(pose.pitch), Math.sin(pose.pitch)];
      const turn = [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy];
      const place = [middle.x / width * 2 - 1, 1 - middle.y / height * 2, tall / width * 2, tall / height * 2];
      const shared = kit => {
        gl.useProgram(kit.program);
        gl.bindVertexArray(kit.shape);
        gl.uniformMatrix3fv(kit.at("turn"), false, turn);
        gl.uniform4fv(kit.at("place"), place);
        gl.uniform3f(kit.at("lens"), STATUE.eye, pose.bob, 0);
        gl.uniform1f(kit.at("time"), seconds);
        gl.uniform3fv(kit.at("tint"), look.color);
      };
      shared(body);
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, ECHO.slots, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, echo.levels);
      const long = Math.hypot(light.x, light.y, 1);
      gl.uniform3f(body.at("key"), light.x / long, light.y / long, 1 / long);
      gl.uniform3f(body.at("star"), (star.x - middle.x) / tall, (middle.y - star.y) / tall, .24);
      gl.uniform2f(body.at("fade"), fade[0], fade[1]);
      for (const [name, value] of [["energy", Math.max(0, energy)], ["swirl", look.swirl], ["fault", look.fault], ["ward", look.ward],
        ["inward", look.ripple < 0 ? 1 : 0], ["wake", wake], ["glow", .85 + 2.2 * Math.max(0, energy)]]) gl.uniform1f(body.at(name), value);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      shared(dust);
      gl.uniform1f(dust.at("span"), Math.min(1, fade[1] + .1));
      gl.uniform1f(dust.at("size"), Math.max(2, tall / 300) * ratio);
      gl.uniform1f(dust.at("power"), (.55 + energy) * (1 - .8 * look.fault) * wake);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, motes);
      gl.depthMask(true);
    },
  };
}

/** Where she stands in a field: her height, centre, and where she dissolves. */
export function statuePlace({ x, y, width, height, zoom = 1 }) {
  // She fills the field, head and shoulders clear of the orbits. A narrow
  // field holds her by the width of her arms instead of its height.
  const tall = Math.min(height * 1.3, width * 2.05) * zoom;
  const top = y + height * .035 + Math.max(0, height * 1.3 * zoom - tall) * .12;
  const foot = (y + height - top) / tall + STATUE.crown;
  const fade = foot >= STATUE.feet + .1 ? [1.2, 1.3] : [foot - .24, foot - .02];
  return { tall, middle: { x: x + width / 2, y: top + tall * (.5 - STATUE.crown) }, top, fade };
}
