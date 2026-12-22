// ATHENA-STARLIGHT-1: Athena, made of living starlight. Owner, 2026-12-22:
// "Create her the way you would to make her function best in the app."
//
// Tens of thousands of stars hold her shape in three dimensions. Her face,
// crown and owl stay marble and gold; the rest of her is dark glass with the
// stars in it. The shape and colours come from her launch painting and the
// relief sculpted from it (release/derive_athena_relief.py), so she is still
// herself. Being stars is what lets her work: they gather to form her, move
// with sound, and fly out to what she is using.
//
// The light that follows sound is a record of real loudness: her voice
// travels outward from her heart and the owner's travels in. Silence sends
// nothing. She never blinks or gestures.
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
uniform float time,energy,swirl,fault,ward,inward,wake,glow,solid;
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
 // Her face, crown, owl and gold are solid. The rest of her is dark glass.
 float whole=max(solid,max(metal*.85,1.-smoothstep(.145,.235,uv.y)));
 color=mix(color*vec3(.26,.36,.46)+mix(tint,MARBLE,.3)*rim*.35,color,whole);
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
 float body=max(awake,edge*(.15+shape.b))*mix(.66,1.,whole);
 // Below the star she dissolves into light.
 float grain=hash(floor(uv*vec2(1024.,1536.)));
 float gone=smoothstep(fade.x,fade.y,uv.y+(grain-.5)*.05);
 color+=tint*shape.b*gone*.5;
 float a=art.a*body*(1.-gone);
 paint=vec4(color*a,a);
}`;
// The stars. `home` is a star's place in her, `hue` its colour, `luck` four
// fixed random numbers that give each one its own size, drift and path.
const STAR_VERTEX = `#version 300 es
in vec4 home;in vec3 hue;in vec4 luck;
uniform mat3 turn;uniform vec4 place;uniform vec3 lens,tint,goal;uniform vec2 fade;uniform sampler2D echo,line;uniform vec4 ribbon;
uniform float time,size,energy,swirl,fault,inward,form,errand,power,answer;
out vec3 color;
void main(){
 vec2 uv=home.xy;
 vec3 at=vec3((uv.x-.5)*${STATUE.aspect.toFixed(5)},.5-uv.y,(home.z-.5)*${STATUE.relief});
 float reach=distance((uv-vec2(${STATUE.heart}))*vec2(${STATUE.aspect.toFixed(5)},1.),vec2(0.));
 float moment=reach/.72,heard=texture(echo,vec2(mix(moment,1.-moment,inward),.5)).r;
 float phase=luck.x*6.2832;
 // Each star breathes about its place; sound pushes it out from her.
 vec3 away=normalize(vec3(at.xy*vec2(1.,.25),.12+at.z));
 at+=vec3(sin(time*.7+phase),cos(time*.6+phase*1.7),sin(time*.5+phase*2.3))*.0016;
 at+=away*(heard*heard*(.010+.035*luck.y*luck.y));
 // Loose stars stream off her gown and sleeves and rise.
 float loose=step(.86,luck.z)*smoothstep(.24,.5,uv.y);
 float life=fract(luck.w+time*(.05+.05*luck.y)*(1.+1.4*swirl));
 float turning=phase+time*.25+life*(2.+3.*swirl);
 at+=loose*life*vec3(sin(turning)*.16+away.x*.10,.20*life-.02,cos(turning)*.16);
 float shown=mix(1.,sin(life*3.1416),loose);
 // Thinking draws a tide of light upward through her.
 float tide=pow(fract(uv.y*1.7+time*.42+.06*sin(uv.x*19.)),7.)*swirl;
 at=turn*at;at.y+=lens.y;
 // Some of her goes to what she is using, and comes back.
 float sent=step(luck.y,.05)*errand,trip=fract(luck.w*7.+time*(.28+.2*luck.z)),path=.5-.5*cos(trip*6.2832);
 vec3 bend=vec3(goal.y,-goal.x,.3)*.22*(luck.x-.5)*sin(path*3.1416);
 at=mix(at,goal+vec3(sin(phase),cos(phase),0.)*.02,path*sent)+bend*sent;
 // An answer with a line in it is drawn by her own stars, left to right, with
 // a little of their light falling below it.
 float along=fract(luck.w*5.3+luck.x),told=step(.9,fract(luck.y*13.7+luck.z))*(1.-sent);
 float drawn=clamp((answer*1.7-along)/.7,0.,1.)*told;drawn=drawn*drawn*(3.-2.*drawn);
 float high=texture(line,vec2(along,.5)).r,under=step(.45,luck.z)*pow(luck.x,3.)*high;
 vec3 there=vec3(ribbon.x+along*ribbon.z,ribbon.y-(1.-high+under)*ribbon.w+.0022*sin(time*1.3+phase*5.),0.);
 at=mix(at,there,drawn)+vec3(0.,.16*(luck.x-.3),.25)*sin(drawn*3.1416);
 shown=mix(shown,1.-.8*under/max(high,.01)*step(.001,under),drawn);
 // Before she forms, her stars are scattered through the sky.
 float late=clamp((form*1.6-reach*.5-luck.x*.35)/.75,0.,1.);late=late*late*(3.-2.*late);
 float wind=phase+(1.-late)*(2.4+luck.y*2.);
 vec3 far=vec3(cos(wind)*(.35+1.1*luck.z),(luck.w-.42)*1.3+.12*sin(wind*2.),sin(wind)*.55);
 at=mix(far,at,late);
 float near=lens.x/(lens.x-at.z);
 gl_Position=vec4(place.xy+at.xy*near*place.zw,-at.z*.5-.004,1.);
 float twinkle=.62+.38*sin(time*(1.1+2.6*luck.z)+phase*3.);
 float gone=smoothstep(fade.x-.05,fade.y+.03,uv.y)*late*(1.-sent*path)*(1.-drawn);
 float bright=home.w*twinkle*(1.+1.1*energy+1.6*heard*heard+2.4*tide+3.*sent*path+1.6*drawn)*(1.-gone)*shown;
 bright*=mix(1.,.45,fault)*mix(.9,1.,late)*(1.-.75*(1.-form)*step(.35,luck.y)*step(form,.02));
 color=mix(hue,tint*(.4+.6*max(hue.g,hue.b)),.28+.5*max(sent*path,drawn))*bright*power;
 color=mix(color,vec3(dot(color,vec3(.34)))*vec3(.62,.74,.84),fault*.8);
 gl_PointSize=size*(.72+2.*pow(luck.y,9.)+.25*heard+.7*sent*path+.5*(1.-late)+.25*drawn)*near;
}`;
const STAR = `#version 300 es
precision mediump float;in vec3 color;out vec4 paint;
void main(){float d=length(gl_PointCoord-.5)*2.;
 // Light laid over light never clips: each star covers as much as it shines.
 vec3 light=min(vec3(1.),color*max(0.,exp(-d*d*4.5)-.011));
 paint=vec4(light,max(light.r,max(light.g,light.b)));}`;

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
 * Choose where her stars go: thick along the threads, folds and edges of the
 * painting, thin in between, with a faint back half so she has depth. Reads
 * three pictures of one size; the same pictures always give the same stars.
 */
export function gatherStars({ skin, form, relief, width, height }, count) {
  const home = new Float32Array(count * 4), hue = new Float32Array(count * 3), luck = new Float32Array(count * 4);
  let seed = 20261222;
  const next = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  for (let made = 0, tries = 0; made < count && tries < count * 60; tries++) {
    const u = next(), v = next(), i = (Math.floor(v * height) * width + Math.floor(u * width)) * 4;
    if (skin[i + 3] < 128) continue;
    const thread = form[i + 2] / 255, slope = Math.hypot(form[i] - 128, form[i + 1] - 128) / 128;
    const light = (skin[i] + skin[i + 1] + skin[i + 2]) / 765;
    // The face stays marble, so it gets only a dusting.
    const head = v < .155 && Math.hypot((u - .505) / .075, (v - .108) / .06) < 1 ? .1 : 1;
    if (next() > (.07 + .75 * thread + .30 * slope * slope + .12 * light) * head) continue;
    const back = next() < .16, depth = relief[i] / 255;
    home.set([u, v, back ? .5 - depth * .8 : depth + (next() - .4) * .05, (back ? .28 : .42 + .75 * thread) * (head < 1 ? .5 : 1)], made * 4);
    const top = Math.max(skin[i], skin[i + 1], skin[i + 2], 1);
    hue.set([skin[i] / top, skin[i + 1] / top, skin[i + 2] / top], made * 3);
    luck.set([next(), next(), next(), next()], made * 4);
    made++;
  }
  return { home, hue, luck };
}

/**
 * Bring her to life on `canvas`. Resolves to null when the device cannot, and
 * the caller keeps showing the painting.
 */
export async function createStatue(canvas, painting, { stars = 64000, detail = 1 } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  let body, dust, count, lost = false;
  try {
    const [form, relief] = await Promise.all(["surface", "depth"].map(name => loadPicture(`./assets/goddess/athena-${name}.webp`)));
    await painting.decode();
    body = build(gl, BODY_VERTEX, BODY);
    dust = build(gl, STAR_VERTEX, STAR);
    const columns = Math.round(160 * detail), rows = Math.round(240 * detail);
    const mesh = reliefMesh(readPixels(relief, columns, rows), readPixels(painting, columns, rows), columns, rows);
    count = mesh.cells.length;
    const fill = (kit, parts) => {
      kit.shape = gl.createVertexArray();
      gl.bindVertexArray(kit.shape);
      for (const [name, data, size] of parts) {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        const slot = gl.getAttribLocation(kit.program, name);
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
      }
    };
    fill(body, [["spot", mesh.spots, 3]]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.cells, gl.STATIC_DRAW);
    const [width, height] = [512, 768], sky = gatherStars({ width, height, skin: readPixels(painting, width, height),
      form: readPixels(form, width, height), relief: readPixels(relief, width, height) }, stars);
    fill(dust, [["home", sky.home, 4], ["hue", sky.hue, 3], ["luck", sky.luck, 4]]);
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
    const smooth = () => { for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value); };
    smooth();
    // The line of the answer on screen, for her stars to follow.
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array(1));
    smooth();
    if (gl.getError() !== gl.NO_ERROR) throw new Error("texture");
  } catch { return null; }
  gl.useProgram(body.program);
  ["skin", "form", "echo"].forEach((name, unit) => gl.uniform1i(body.at(name), unit));
  gl.useProgram(dust.program);
  gl.uniform1i(dust.at("echo"), 2);
  gl.uniform1i(dust.at("line"), 3);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const echo = createEcho();
  let heights = null;
  canvas.addEventListener("webglcontextlost", () => { lost = true; });

  return {
    get lost() { return lost; },
    hear: echo.hear,
    /**
     * Sizes are CSS pixels inside the canvas: `middle` is the centre of her
     * painting, `tall` her full height, `star` the core in front of her and
     * `errand` the orb she is using, with `share` how far her light has gone.
     * `ribbon` is the box of the line an answer draws, its `heights` from 0 to
     * 255 and its `share` how much of it is drawn. `form` gathers her stars
     * from the sky, 0 to 1.
     */
    draw({ width, height, middle, tall, star, pose, light, seconds, look, energy, fade, form = 1, errand = null, ribbon = null, sharpness = 1 }) {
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
      const inside = ({ x, y }) => [(x - middle.x) / tall, (middle.y - y) / tall];
      const inward = look.ripple < 0 ? 1 : 0, power = Math.max(0, energy);
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, ECHO.slots, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, echo.levels);
      if (ribbon && ribbon.heights !== heights) {
        heights = ribbon.heights;
        gl.activeTexture(gl.TEXTURE3);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, heights.length, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, heights);
      }
      const shared = (kit, numbers) => {
        gl.useProgram(kit.program);
        gl.bindVertexArray(kit.shape);
        gl.uniformMatrix3fv(kit.at("turn"), false, turn);
        gl.uniform4fv(kit.at("place"), place);
        gl.uniform3f(kit.at("lens"), STATUE.eye, pose.bob, 0);
        gl.uniform3fv(kit.at("tint"), look.color);
        gl.uniform2f(kit.at("fade"), fade[0], fade[1]);
        for (const [name, value] of Object.entries({ time: seconds, energy: power, swirl: look.swirl, fault: look.fault, inward, ...numbers }))
          gl.uniform1f(kit.at(name), value);
      };
      gl.enable(gl.DEPTH_TEST);
      // Her glass and marble appear once the stars have found their places.
      const wake = Math.max(0, (form - .45) / .55);
      if (wake > 0) {
        shared(body, { ward: look.ward, wake, glow: .85 + 2.2 * power, solid: look.fault * .5 });
        const long = Math.hypot(light.x, light.y, 1);
        gl.uniform3f(body.at("key"), light.x / long, light.y / long, 1 / long);
        gl.uniform3f(body.at("star"), ...inside(star), .24);
        gl.depthMask(true);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      }
      // Finer stars when she is small, so she never turns to snow.
      const drawn = Math.round(stars * Math.max(.3, Math.min(1, (tall * ratio / 1000) ** 1.4)));
      shared(dust, { form, errand: errand?.share ?? 0, answer: ribbon?.share ?? 0, size: Math.max(1.9, tall * ratio / 380), power: 1.5 });
      gl.uniform3f(dust.at("goal"), ...(errand ? inside(errand) : [0, 0]), errand?.behind ? -.25 : .25);
      if (ribbon) gl.uniform4f(dust.at("ribbon"), ...inside(ribbon), ribbon.width / tall, ribbon.height / tall);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, drawn);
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
