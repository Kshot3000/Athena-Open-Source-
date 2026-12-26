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
  carry: `uniform sampler2D flow,base; uniform vec2 cell; uniform float dt,fade; void main(){ o=texture(base,uv-dt*texture(flow,uv).xy*cell)/(1.+fade*dt); }`,
  curl: `uniform sampler2D flow; void main(){ o=vec4(.5*(texture(flow,r).y-texture(flow,l).y-texture(flow,t).x+texture(flow,b).x),0.,0.,1.); }`,
  swirl: `uniform sampler2D flow,curl; uniform float amount,dt; void main(){ float c=texture(curl,uv).x; vec2 f=.5*vec2(abs(texture(curl,t).x)-abs(texture(curl,b).x),abs(texture(curl,r).x)-abs(texture(curl,l).x)); f/=length(f)+.0001; f*=amount*c; f.y*=-1.; o=vec4(clamp(texture(flow,uv).xy+f*dt,-1000.,1000.),0.,1.); }`,
  // Walls at the edges push the water back.
  spread: `uniform sampler2D flow; void main(){ float L=texture(flow,l).x,R=texture(flow,r).x,T=texture(flow,t).y,B=texture(flow,b).y; vec2 c=texture(flow,uv).xy; if(l.x<0.)L=-c.x; if(r.x>1.)R=-c.x; if(t.y>1.)T=-c.y; if(b.y<0.)B=-c.y; o=vec4(.5*(R-L+T-B),0.,0.,1.); }`,
  scale: `uniform sampler2D base; uniform float by; void main(){ o=by*texture(base,uv); }`,
  press: `uniform sampler2D push,gap; void main(){ o=vec4((texture(push,l).x+texture(push,r).x+texture(push,t).x+texture(push,b).x-texture(gap,uv).x)*.25,0.,0.,1.); }`,
  settle: `uniform sampler2D push,flow; void main(){ o=vec4(texture(flow,uv).xy-vec2(texture(push,r).x-texture(push,l).x,texture(push,t).x-texture(push,b).x),0.,1.); }`,
  bright: `uniform sampler2D base; void main(){ vec3 c=texture(base,uv).rgb; float v=max(c.r,max(c.g,c.b)); o=vec4(c*max(0.,v-.42)/max(v,.0001),1.); }`,
  blur: `uniform sampler2D base; void main(){ o=.25*(texture(base,l)+texture(base,r)+texture(base,t)+texture(base,b)); }`,
  show: `uniform sampler2D base,glow; uniform float aspect;
float size(vec2 p){ return length(texture(base,p).rgb); }
void main(){ vec3 c=texture(base,uv).rgb; float most=max(c.r,max(c.g,c.b)); c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.35)*smoothstep(0.,.42,most); c=max(c,0.); vec3 n=normalize(vec3(size(l)-size(r),size(b)-size(t),.16)); float lit=clamp(dot(n,normalize(vec3(-.35,.5,.8))),0.,1.),shine=pow(clamp(dot(reflect(vec3(0.,0.,-1.),n),normalize(vec3(-.35,.5,.8))),0.,1.),26.);
 float thick=1.-exp(-1.6*max(c.r,max(c.g,c.b))); vec3 deep=mix(vec3(.0012,.0045,.011),vec3(.0030,.0150,.030),1.-smoothstep(0.,.85,length((uv-.5)*vec2(aspect,1.))));
 // Refract the coloured surface and its reflected glow in opposite directions.
 vec2 bend=n.xy*vec2(1./max(aspect,.01),1.)*.009;
 vec3 under=texture(base,clamp(uv-bend,0.,1.)).rgb;
 c=mix(c,under,.32*thick);
 float fresnel=pow(1.-clamp(n.z,0.,1.),3.);
 vec3 reflection=texture(glow,clamp(uv+bend,0.,1.)).rgb;
 vec3 v=deep+(1.-exp(-c*1.5))*(.45+.75*lit)+shine*thick*vec3(.42,.46,.44)+reflection*.8+vec3(.15,.36,.50)*fresnel*thick; v=pow(clamp(v,0.,1.),vec3(.4545)); v+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; o=vec4(v,1.); }`,
};
/** Colours of the water, as light: Energy, Aegean, Olympian gold, Marble. */
export const LIGHTS = Object.freeze([[0.05, 0.52, 0.72], [0.02, 0.24, 0.52], [0.78, 0.46, 0.13], [0.42, 0.50, 0.52], [0.03, 0.46, 0.42]].map(Object.freeze));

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
  function step(dt) {
    if (!dye) return; const cell = [1 / flow.now.w, 1 / flow.now.h];
    run("curl", curl, { flow: flow.now }); run("swirl", flow.next, { flow: flow.now, curl, amount: 18, dt }); flow.swap(); run("spread", gap, { flow: flow.now }); run("scale", push.next, { base: push.now, by: 0.8 }); push.swap();
    for (let i = 0; i < (phone ? 8 : 20); i++) { run("press", push.next, { push: push.now, gap }); push.swap(); }
    run("settle", flow.next, { push: push.now, flow: flow.now }); flow.swap(); run("carry", flow.next, { flow: flow.now, base: flow.now, cell, dt, fade: 0.28 }); flow.swap(); run("carry", dye.next, { flow: flow.now, base: dye.now, cell, dt, fade: 0.55 }); dye.swap();
  }
  function draw() {
    if (!dye) return; run("bright", glow[0], { base: dye.now }); for (let i = 1; i < glow.length; i++) run("blur", glow[i], { base: glow[i - 1] }, glow[i - 1]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = glow.length - 1; i > 0; i--) run("blur", glow[i - 1], { base: glow[i] }, glow[i]); gl.disable(gl.BLEND);
    run("show", null, { base: dye.now, glow: glow[0], aspect: canvas.width / canvas.height }, dye.now);
  }
  return Object.freeze({ resize, stir, step, draw, get lost() { return gl.isContextLost(); } });
}
