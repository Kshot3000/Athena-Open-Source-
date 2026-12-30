/**
 * WATER-1: liquid light on the graphics card. A short port of WebGL Fluid
 * Simulation by Pavel Dobryakov (MIT, from npm webgl-fluid 0.4.0 by Cloyd
 * Lau): the same steps, on WebGL 2, in Athena's colours, and drawn only when
 * the view asks. Licences: ui/vendor/fluid/LICENSE.
 */
const CORNERS = `#version 300 es
precision highp float; in vec2 at; out vec2 uv,l,r,t,b; uniform vec2 texel;
void main(){ uv=at*.5+.5; l=uv-vec2(texel.x,0.); r=uv+vec2(texel.x,0.); t=uv+vec2(0.,texel.y); b=uv-vec2(0.,texel.y); gl_Position=vec4(at,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv,l,r,t,b; out vec4 o; `;
const STEPS = {
  splat: `uniform sampler2D base; uniform float aspect,radius; uniform vec3 colour; uniform vec2 point; void main(){ vec2 p=uv-point; p.x*=aspect; o=vec4(texture(base,uv).xyz+exp(-dot(p,p)/radius)*colour,1.); }`,
  carry: `uniform sampler2D flow,base; uniform vec2 cell; uniform float dt,gone,fade; void main(){ o=texture(base,uv-dt*texture(flow,uv).xy*cell)/(1.+fade*gone); }`,
  curl: `uniform sampler2D flow; void main(){ o=vec4(.5*(texture(flow,r).y-texture(flow,l).y-texture(flow,t).x+texture(flow,b).x),0.,0.,1.); }`,
  swirl: `uniform sampler2D flow,curl; uniform float amount,dt; void main(){ float c=texture(curl,uv).x; vec2 f=.5*vec2(abs(texture(curl,t).x)-abs(texture(curl,b).x),abs(texture(curl,r).x)-abs(texture(curl,l).x)); f/=length(f)+.0001; f*=amount*c; f.y*=-1.; o=vec4(clamp(texture(flow,uv).xy+f*dt,-1000.,1000.),0.,1.); }`,
  // Walls at the edges push the water back.
  spread: `uniform sampler2D flow; void main(){ float L=texture(flow,l).x,R=texture(flow,r).x,T=texture(flow,t).y,B=texture(flow,b).y; vec2 c=texture(flow,uv).xy; if(l.x<0.)L=-c.x; if(r.x>1.)R=-c.x; if(t.y>1.)T=-c.y; if(b.y<0.)B=-c.y; o=vec4(.5*(R-L+T-B),0.,0.,1.); }`,
  scale: `uniform sampler2D base; uniform float by; void main(){ o=by*texture(base,uv); }`,
  press: `uniform sampler2D push,gap; void main(){ o=vec4((texture(push,l).x+texture(push,r).x+texture(push,t).x+texture(push,b).x-texture(gap,uv).x)*.25,0.,0.,1.); }`,
  settle: `uniform sampler2D push,flow; void main(){ o=vec4(texture(flow,uv).xy-vec2(texture(push,r).x-texture(push,l).x,texture(push,t).x-texture(push,b).x),0.,1.); }`,
  bright: `uniform sampler2D base; void main(){ vec3 c=texture(base,uv).rgb; float v=max(c.r,max(c.g,c.b)); o=vec4(c*max(0.,v-.42)/max(v,.0001),1.); }`,
  blur: `uniform sampler2D base; void main(){ o=.25*(texture(base,l)+texture(base,r)+texture(base,t)+texture(base,b)); }`,
  // WATER-LOOK-1: the whole pool is water. Fine lines of light move over it,
  // bend where it is stirred, and take the colour that is poured in there.
  show: `uniform sampler2D base,glow,flow; uniform float aspect,time;
// Where the slow swell crosses its own level, light gathers in a thin line.
float lines(vec2 p,float t){ p+=.55*vec2(sin(p.y*1.1+t*.7),cos(p.x*.9-t*.6)); p+=.34*vec2(sin(p.y*2.3-t*.9+1.7),cos(p.x*2.1+t*.8+.6));
 float one=sin(p.x*1.25+t*.31)+sin(p.y*1.45-t*.27)+.6*sin((p.x+p.y)*.9+t*.4),two=sin(p.x*1.1-p.y*.8-t*.33+2.)+sin(p.y*1.2+p.x*.7+t*.29);
 return exp(-5.5*abs(one))+exp(-5.5*abs(two)); }
float size(vec2 p){ return length(texture(base,p).rgb); }
void main(){
 vec3 n=normalize(vec3(size(l)-size(r),size(b)-size(t),.34)); vec2 across=vec2(1./max(aspect,.01),1.),pull=texture(flow,uv).xy; pull*=.00042/(1.+.0016*length(pull));
 vec3 c=mix(texture(base,uv).rgb,texture(base,clamp(uv-n.xy*across*.012,0.,1.)).rgb,.5),halo=texture(glow,uv).rgb; float most=max(c.r,max(c.g,c.b)); c=max(mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.5),0.)*smoothstep(0.,.34,most)/(1.+.4*most); halo/=1.+.9*max(halo.r,max(halo.g,halo.b));
 float thick=1.-exp(-1.7*max(c.r,max(c.g,c.b)));
 vec2 p=(uv-.5)*vec2(aspect,1.)*7.2-pull*9.+n.xy*.55;
 float wide=lines(p*.8+3.,time*.7),fine=lines(p*1.7-pull*4.+9.,time*.9),web=wide*.62+fine*.24*(.4+wide);
 float middle=1.-smoothstep(.05,1.,length((uv-.5)*vec2(min(aspect,1.25),1.15)));
 vec3 deep=mix(vec3(.0008,.0036,.0100),vec3(.0024,.0150,.0310),middle),v=deep+vec3(.010,.115,.170)*web*(.18+.82*middle);
 v+=(1.-exp(-c*1.3))*(.075+1.6*web)+halo*.24+vec3(.60,.66,.60)*pow(max(web-.62,0.),2.)*(.2+thick);
 v=pow(clamp(1.-exp(-v*1.25),0.,1.),vec3(.4545)); v+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; o=vec4(v,1.); }`,
};
/** Colours of the water, as light: Energy, Aegean, Olympian gold, Marble. */
export const LIGHTS = Object.freeze([[0.05, 0.52, 0.72], [0.02, 0.24, 0.52], [0.78, 0.46, 0.13], [0.42, 0.50, 0.52], [0.03, 0.46, 0.42]].map(Object.freeze));

/** Where colour pours in while nobody touches the water: three slow paths, one
 * push at a time. What is poured follows the clock, not the pictures drawn. */
export function drift(clock, gone, turn) {
  const n = turn % 3, a = clock * (0.23 + n * 0.05) + n * 2.1, b = clock * (0.31 - n * 0.04) + n * 1.3, share = Math.min(gone * 3, 0.3);
  return { x: 0.5 + Math.cos(a) * 0.32, y: 0.5 + Math.sin(b) * 0.31, dx: -Math.sin(a) * 900 * share, dy: Math.cos(b) * 900 * share, light: n * 2 + Math.floor(clock / 9), much: 1.15 * share, size: 0.0042 };
}

/** What a finger or the mouse leaves for one move of dx, dy: as much colour for
 * the same stretch however fast the hand or the screen is, and never a flood. */
export function stroke(dx, dy, aspect, down) {
  const narrow = Math.min(1, Math.max(0.45, aspect)), far = Math.min(0.09, Math.hypot(dx * aspect, dy));
  return { dx: dx * 3000, dy: dy * 3000, much: far * (down ? 9 : 4.5) / narrow, size: (down ? 0.0024 : 0.0014) * narrow };
}
/** How much an untouched phone still moves after some quiet seconds, 1 to 0: it
 * comes to rest slowly, and then the screen is no longer drawn. */
export const REST_AFTER = 30;
export const ease = quiet => { const left = Math.min(1, Math.max(0, (REST_AFTER - quiet) / 4)); return left * left * (3 - 2 * left); };

/** How many cells across and down for a canvas of this shape. */
export function gridFor(wide, tall, short) { const shape = Math.max(wide, 1) / Math.max(tall, 1), long = Math.round(short * Math.max(shape, 1 / shape)); return shape > 1 ? [long, short] : [short, long]; }

export function createWater(canvas, { phone = false } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl || !gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("No water on this device.");
  const shader = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; }, corners = shader(gl.VERTEX_SHADER, CORNERS);
  const programs = Object.fromEntries(Object.entries(STEPS).map(([name, text]) => {
    const program = gl.createProgram(); gl.attachShader(program, corners); gl.attachShader(program, shader(gl.FRAGMENT_SHADER, HEAD + text)); gl.bindAttribLocation(program, 0, "at"); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(program)}`);
    const places = {}; for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) { const { name: key, type } = gl.getActiveUniform(program, i); places[key] = [gl.getUniformLocation(program, key), type]; } return [name, { program, places }];
  }));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(0);

  const sheet = (w, h, smooth = true) => {
    const texture = gl.createTexture(), frame = gl.createFramebuffer(), how = smooth ? gl.LINEAR : gl.NEAREST; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, how], [gl.TEXTURE_MAG_FILTER, how], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return { texture, frame, w, h };
  };
  const pair = (...size) => { const p = { now: sheet(...size), next: sheet(...size), swap() { [p.now, p.next] = [p.next, p.now]; } }; return p; }, drop = (...all) => { for (const s of all.flatMap(x => x?.now ? [x.now, x.next] : x ? [x] : [])) { gl.deleteTexture(s.texture); gl.deleteFramebuffer(s.frame); } };
  let flow, dye, push, gap, curl, glow = [];
  /** Run one step over a sheet, or over the screen when there is none. */
  function run(name, to, values, texel = to ?? canvas) {
    const { program, places } = programs[name]; gl.useProgram(program); let unit = 0;
    for (const [key, value] of Object.entries({ texel: [1 / (texel.w ?? texel.width), 1 / (texel.h ?? texel.height)], ...values })) {
      const [place, type] = places[key] ?? []; if (!place) continue;
      if (type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, value.texture); gl.uniform1i(place, unit++); } else if (type === gl.FLOAT) gl.uniform1f(place, value); else if (type === gl.FLOAT_VEC2) gl.uniform2f(place, ...value); else gl.uniform3f(place, ...value);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null); gl.viewport(0, 0, to?.w ?? canvas.width, to?.h ?? canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function resize(sharpness = 1) {
    const scale = sharpness * Math.min(devicePixelRatio || 1, phone ? 1 : 1.5), w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale); if (!w || !h || canvas.width === w && canvas.height === h && dye) return;
    canvas.width = w; canvas.height = h; const small = gridFor(w, h, phone ? 64 : 128), fine = gridFor(w, h, phone ? 288 : 720), was = dye;
    drop(flow, push, gap, curl, ...glow); flow = pair(...small); push = pair(...small, false); gap = sheet(...small, false); curl = sheet(...small, false); dye = pair(...fine);
    if (was) { run("scale", dye.now, { base: was.now, by: 1 }); drop(was); }
    glow = []; for (let [x, y] = gridFor(w, h, 180); Math.min(x, y) > 8 && glow.length < 6; x >>= 1, y >>= 1) glow.push(sheet(x, y));
  }
  /** Push the water at a point (0..1, from the bottom left) and leave colour. */
  function stir(x, y, dx, dy, colour, size = 0.0025) {
    if (!dye) return; const aspect = canvas.width / canvas.height, radius = size * Math.max(1, aspect);
    run("splat", flow.next, { base: flow.now, aspect, radius, colour: [dx, dy, 0], point: [x, y] }); flow.swap(); run("splat", dye.next, { base: dye.now, aspect, radius, colour, point: [x, y] }); dye.swap();
  }
  /** Move it on. Colour fades by the real time since the last picture, so slow
   * pictures never pile it up. */
  function step(gone) {
    if (!dye) return; const dt = Math.min(gone, 1 / 30), cell = [1 / flow.now.w, 1 / flow.now.h];
    run("curl", curl, { flow: flow.now }); run("swirl", flow.next, { flow: flow.now, curl, amount: 5, dt }); flow.swap(); run("spread", gap, { flow: flow.now }); run("scale", push.next, { base: push.now, by: 0.8 }); push.swap();
    for (let i = 0; i < (phone ? 8 : 20); i++) { run("press", push.next, { push: push.now, gap }); push.swap(); }
    run("settle", flow.next, { push: push.now, flow: flow.now }); flow.swap(); run("carry", flow.next, { flow: flow.now, base: flow.now, cell, dt, fade: 0.28, gone }); flow.swap(); run("carry", dye.next, { flow: flow.now, base: dye.now, cell, dt, fade: 0.45, gone }); dye.swap();
  }
  function draw(time = 0) {
    if (!dye) return; run("bright", glow[0], { base: dye.now }); for (let i = 1; i < glow.length; i++) run("blur", glow[i], { base: glow[i - 1] }, glow[i - 1]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = glow.length - 1; i > 0; i--) run("blur", glow[i - 1], { base: glow[i] }, glow[i]); gl.disable(gl.BLEND);
    run("show", null, { base: dye.now, glow: glow[0], flow: flow.now, time, aspect: canvas.width / canvas.height }, dye.now);
  }
  return Object.freeze({ resize, stir, step, draw, get lost() { return gl.isContextLost(); } });
}
