import { expressionTrack, faceShader, pointerAim } from "./portrait-detail.mjs";
// APP-GODDESS-LIVING-1 (Kyle, 2026-12-08: "You do understand I want
// her to come to life not be a statue"). The approved launch figure
// (assets/goddess/athena-launch.webp) is ONE painted image, so CSS
// can only tilt the whole picture. This layer brings the painting
// itself to life with a WebGL fragment shader over the same pixels:
//   * her gown flows like silk under water, the hem fluttering most,
//     her feet anchored on the plinth;
//   * she breathes: chest and shoulders rise, not the whole image;
//   * her head tilts and turns a few degrees about the neck, slowly;
//   * she blinks at irregular, seeded 4-8 s intervals (the design's
//     5-9 s range, docs/ATHENA_GODDESS_PRESENCE_DESIGN.md §3);
//   * the owl on her shoulder looks about now and then;
//   * light runs up the hologram mesh of her peplos.
// The original painting supplies the texture. The shader adds eyelids,
// catchlights and reflected light. The <img> is the fallback: no WebGL,
// reduced motion, a paused stage or a load error all leave the
// still figure exactly as before. Rendering stops whenever the
// stage is not live (data-live), so a hidden or unfocused app
// spends nothing.

// Feature anchors measured on the 1024x1536 launch figure, in UV
// (0..1, y down). Exported so tests can pin them to the asset.
export const FIGURE_ANCHORS = Object.freeze({
  neck: [0.505, 0.19],
  head: [0.505, 0.115],
  eyes: [[0.48, 0.1], [0.528, 0.1]],
  mouth: [516.5/1024, 201/1536], // center of lips on the approved launch portrait
  owl: [0.372, 0.165],
  owlHead: [0.379, 0.146],
  waist: 0.35,
  chest: 0.29,
  feet: [0.5, 0.975],
});

// Motion limits: kept inside the design's ranges so she stays
// serene — a goddess, not a puppet.
export const LIVING_LIMITS = Object.freeze({
  headTiltRad: 0.035,      // ~2 degrees
  owlTurnRad: 0.14,        // ~8 degrees
  gownAmp: 0.0042,         // UV units at the hem
  breathAmp: 0.0032,
  postureAmp: 0.0024, // subtle upper-body poise, not an articulated gesture
  mouthAmp: 0.0018, // jaw travel, separate from lip parting
  blinkMs: 150,
  blinkMinMs: 4200,
  blinkMaxMs: 8200,
  maxDpr: 1.5,             // Android: cap the backing store
});

// Seeded blink schedule: deterministic per seed so tests can pin it.
export function blinkSchedule(seed, count) {
  let s = seed >>> 0 || 1;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const out = [];
  let t = 0;
  for (let i = 0; i < count; i++) {
    t += LIVING_LIMITS.blinkMinMs + rand() * (LIVING_LIMITS.blinkMaxMs - LIVING_LIMITS.blinkMinMs);
    out.push(Math.round(t));
  }
  return out;
}

// 0 (open) .. 1 (closed) at ms since the blink started.
export function blinkAmount(sinceMs) {
  const d = LIVING_LIMITS.blinkMs;
  if (sinceMs < 0 || sinceMs > d) return 0;
  const x = sinceMs / d;
  const a = x < .4 ? x/.4 : Math.min(1,(1-x)/.49);
  return a*a*(3-2*a);
}

// Advance on visible animation time only. Seeded gestures vary independently of the blink index and never exhaust a precomputed schedule.
export function createLivingMotion(seed = 20261208) {
  let randomState = seed >>> 0 || 1;
  const rand = () => ((randomState = (randomState * 1664525 + 1013904223) >>> 0) / 4294967296);
  const expression = expressionTrack();
  let clock = 0, previous = null, headWeight = 1, mouth = 0, posture = 0, bright = 0, resonance = 0;
  let jaw = 0, quietMs = 500, accentAt = -2000, accentSize = 0;
  let attention = 0, owlAttention = 0;
  let nextBlink = LIVING_LIMITS.blinkMinMs + rand() * (LIVING_LIMITS.blinkMaxMs - LIVING_LIMITS.blinkMinMs);
  let owlFrom = 0, owlTo = 0, owlAt = 0, owlNext = 5000 + rand() * 4000;
  return {
    pause() { expression.reset(); previous = null; jaw = mouth = bright = resonance = 0; quietMs = 500; accentAt = -2000; attention = owlAttention = 0; },
    sample(now, presence = "idle", voiceLevel = 0, side = 0, vertical = 0, tone = 0, hearing = 0) {
      if (!Number.isFinite(now)) throw new TypeError("animation timestamp must be finite");
      const elapsed = previous === null ? 0 : Math.max(0, now - previous);
      // Preserve regular 15 Hz frames but never catch up after a stall.
      const dt = elapsed > 100 ? 50 : elapsed;
      clock += dt;
      previous = now;
      if (clock > nextBlink + LIVING_LIMITS.blinkMs) {
        nextBlink += LIVING_LIMITS.blinkMinMs + rand() * (LIVING_LIMITS.blinkMaxMs - LIVING_LIMITS.blinkMinMs);
      }
      if (clock >= owlNext) {
        owlFrom = owlTo;
        owlTo = (rand() * 2 - 1) * LIVING_LIMITS.owlTurnRad;
        owlAt = clock;
        owlNext = clock + 6500 + rand() * 5500;
      }
      const x = Math.min(1, (clock - owlAt) / 1250), ease = x*x*(3-2*x);
      const t = clock / 1000;
      // A short inhale and a longer exhale, with small natural variation.
      const cycle = (t / 5.8 + .022 * Math.sin(t * .19)) % 1;
      const breath = cycle < .38
        ? .5 - .5 * Math.cos(Math.PI * cycle / .38)
        : .5 + .5 * Math.cos(Math.PI * (cycle - .38) / .62);
      const attentive = presence === "listening" || presence === "speaking";
      headWeight += ((attentive ? .55 : 1) - headWeight) * (1 - Math.exp(-dt / 650));
      // A calm lift when listening, smaller while reasoning or speaking.
      const postureTarget = presence === "listening" ? 1 : presence === "thinking" ? .35 : presence === "speaking" ? .65 : 0;
      posture += (postureTarget - posture) * (1 - Math.exp(-dt / 850));
      // Only actual measured neural playback drives this envelope. No
      // simulated mouth movement for silent, listening or fallback speech.
      const target = presence === "speaking" && Number.isFinite(voiceLevel)
        ? Math.max(0, Math.min(1, voiceLevel)) : 0;
      mouth = presence !== "speaking" ? 0 : mouth + (target - mouth) * (1 - Math.exp(-dt / (target > mouth ? 21 : 46)));
      if(mouth<.018) mouth=0;
      // Lips lead the heavier jaw. Let only a new phrase cue a
      // nod, with a quick dip and a longer return to neutral.
      jaw = presence === "speaking" ? jaw + (mouth - jaw) * (1 - Math.exp(-dt / 58)) : 0;
      if (jaw < .006) jaw = 0;
      if (target < .09) quietMs += dt;
      else if (target >= .23) {
        if (quietMs >= 340 && clock - accentAt >= 1450) {
          accentAt = clock;
          accentSize = .18 + .19 * target;
        }
        quietMs = 0;
      }
      const age = clock - accentAt;
      const phase = age < 210 ? age / 210 : Math.max(0, 1 - (age - 210) / 430);
      const accent = accentSize * phase * phase * (3 - 2 * phase);
      const face = expression.sample(t, dt, presence, side, vertical);
      const sound=presence==="listening" && Number.isFinite(hearing) ? Math.min(1,Math.max(0,hearing)) : target;
      resonance+=(sound-resonance)*(1-Math.exp(-dt/120));
      bright+=((Number.isFinite(tone)?Math.max(0,Math.min(1,tone)):0)-bright)*(1-Math.exp(-dt/36));
      // A glancing response to an actual orb. The owl leads, then
      // Athena settles toward the same side. Mix within the idle limits.
      const aim = presence !== "blocked" && Number.isFinite(side) ? Math.max(-1, Math.min(1, side)) : 0;
      const follow = (value, lag) => value + (aim - value) * (1 - Math.exp(-dt / lag));
      owlAttention = follow(owlAttention, aim ? 160 : 500);
      attention = follow(attention, aim ? 380 : 750);
      const idleHead = .65 * Math.sin(t * .37) + .35 * Math.sin(t * .83 + 1.3);
      return {
        t, mouth, posture, bright, power:sound, resonance,
        ...face, jawOpen: jaw, nod: face.nod + (1 - face.nod) * accent,
        blink: blinkAmount(clock - nextBlink),
        owl: (owlFrom + (owlTo - owlFrom) * ease) * (1 - Math.abs(owlAttention)) +
          LIVING_LIMITS.owlTurnRad * .88 * owlAttention,
        breath,
        head: LIVING_LIMITS.headTiltRad * headWeight *
          (idleHead * (1 - .8 * Math.abs(attention)) + .8 * attention),
      };
    },
  };
}

const VERT = `attribute vec2 p;varying vec2 uv;
void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`;

const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;uniform sampler2D tex;uniform float t,blink,owl,breath,head,mouth,posture,bright,power,jawOpen;
${faceShader}
float ell(vec2 q,vec2 c,vec2 r){vec2 d=(q-c)/r;return 1.-smoothstep(.6,1.,dot(d,d));}
void main(){
 // Keep the camera locked. Speech articulation stays local to the face.
 vec2 q=portraitPose(uv,breath,head,owl,t);
 float x=q.x-.5;
 float owlM=ell(q,vec2(.379,.165),vec2(.067,.073));
 // breath: chest and shoulders rise
 float chestDist=(q.y-${FIGURE_ANCHORS.chest})/.075;
 float chest=exp(-chestDist*chestDist)*(1.-smoothstep(.17,.24,abs(x)));
 // Carry the entire owl by the displacement at its perch. Applying
 // the chest gradient directly to it stretches the face on inhale.
 float perchDist=(.205-${FIGURE_ANCHORS.chest})/.075;
 chest=mix(chest,exp(-perchDist*perchDist),owlM);
 q.y+=chest*breath*${LIVING_LIMITS.breathAmp};
 // Attentive upper-body poise: tapered well below the owl and above the waist.
 float torsoMask=smoothstep(.23,.275,q.y)*(1.-smoothstep(.34,.42,q.y))*(1.-smoothstep(.20,.29,abs(x)));
 q.y+=posture*${LIVING_LIMITS.postureAmp}*torsoMask;
 // gown: silk under water, growing toward the hem, feet anchored
 float g=smoothstep(${FIGURE_ANCHORS.waist},.9,q.y);
 float feet=(1.-smoothstep(.05,.1,abs(x)))*smoothstep(.93,.97,q.y);
 float edge=1.+1.6*smoothstep(.22,.42,abs(x));
 float amp=${LIVING_LIMITS.gownAmp}*g*edge*(1.-feet);
 q.x+=amp*(sin(q.y*14.-t*1.05+x*5.)+.55*sin(q.y*31.-t*1.9+x*9.));
 q.y+=amp*.35*sin(q.x*18.+t*.8);
 // Track the curved lip seam on the original painting. Separate a
 // small jaw drop from the faster opening, rounding and spreading.
 vec2 lip=vec2(${FIGURE_ANCHORS.mouth[0]},${FIGURE_ANCHORS.mouth[1]});
 vec2 d=(q-lip)*art;
 float jaw=oval(d-vec2(0.,16.),vec2(37.,23.))*smoothstep(-2.,14.,d.y);
 q.y-=jawOpen*${LIVING_LIMITS.mouthAmp}*jaw;
 float width=oval(d,vec2(25.,18.));
 q.x+=d.x*width*mouth*(.17-.28*bright)/art.x;
 d=(q-lip)*art;
 float u=abs(d.x)/16.2;
 float curve=.32-.77*smoothstep(0.,.33,u)+2.1*smoothstep(.34,.93,u);
 float aperture=mouth*(8.6-4.1*bright)*max(0.,1.-u*u);
 float upper=curve-.17*aperture;
 float lower=curve+.83*aperture;
 float part=smoothstep(upper-.35,upper+.4,d.y)*(1.-smoothstep(lower-.3,lower+.45,d.y))*smoothstep(0.,1.25,aperture);
 float shift=clamp(d.y-upper,0.,aperture)-.17*aperture;
 q.y-=shift*(1.-smoothstep(8.,23.,abs(d.y)))/art.y;
 vec4 c=texture2D(tex,followEyes(q));
 c.rgb=finishFace(c.rgb,q,blink,t);
 vec3 inside=mix(vec3(.105,.044,.042),vec3(.33,.135,.126),smoothstep(.48,1.,(d.y-upper)/max(.01,aperture)));
 float enamel=(1.-smoothstep(.5,1.9,d.y-upper))*smoothstep(3.,6.,aperture);
 c.rgb=mix(c.rgb,mix(inside,vec3(.68,.60,.52),enamel),part);
 // The warm crown and cool filaments respond to the very same frame.
 float gold=smoothstep(.09,.32,c.r-c.b)*(1.-smoothstep(.08,.19,q.y));
 float blue=smoothstep(.075,.34,c.b-c.r);
 c.rgb+=(vec3(.29,.19,.05)*gold+vec3(.05,.22,.31)*blue)*power;
 // light runs up the hologram mesh
 float cy=clamp((c.b-c.r)*3.,0.,1.)*c.a*smoothstep(.15,.23,q.y);
 float pos=1.12-fract(t/7.)*1.3;
 float bandDist=(q.y-pos+.018*sin(q.x*11.+t))/.035;
 float band=exp(-bandDist*bandDist);
 float wave=pow(.5+.5*sin(q.y*9.+t*.7),6.);
 vec2 cell=q*vec2(169.,253.);
 vec2 dotUV=fract(cell)-.5;
 float seed=dot(floor(cell),vec2(1.371,2.47));
 float spark=pow(.5+.5*sin(t*2.1+seed),14.)*exp(-dot(dotUV,dotUV)*21.);
 c.rgb+=vec3(.55,.95,1.)*cy*(band*.45+wave*.07+spark*.5);
 gl_FragColor=vec4(c.rgb*c.a,c.a);
}`;

// PHONE-SPEED-1 (2026-12-10): frame pacing. Her motion is slow
// (5.5 s breaths, a few degrees of head turn), so 30 frames a second
// looks the same as 60 or 120. On a phone each frame costs GPU time
// and heat that the on-device Qwen engine needs: the phone runs the
// model on its CPU, and a hot SoC throttles token speed. While Qwen is
// answering, the rate drops again. She keeps moving, only drawn less
// often. On the PC the GPU is shared with the model while it answers.
// Returns frames per second, or 0 for uncapped.
export function heroFrameRate({ platform, busy }) {
  if (platform === "android") return busy ? 15 : 30;
  return busy ? 30 : 0;
}

// Whether a frame at `now` is due, given the last drawn frame and
// a cap in frames per second (0 or invalid = every frame).
export function frameDue(now, last, fps) {
  if (!(fps > 0)) return true;
  // Half a millisecond of slack keeps a 60 Hz display from skipping a
  // 30 fps frame on rAF timing jitter.
  return now - last >= 1000 / fps - 0.5;
}

// RELIABLE-1: a PC without a graphics chip draws on the same processor
// that runs Qwen, and full-rate drawing cut her answers from 5 tokens a
// second to under 1. When frames keep arriving late while she is
// answering, everything is drawn SLOW_FPS times a second until she is done.
export const SLOW_FPS = 8;
export function createPace() {
  let last = -Infinity, late = 0, strained = false;
  return {
    get strained() { return strained; },
    /** Whether to draw at `now`. `fps` is the normal cap, 0 for none. */
    due(now, fps, busy) {
      const slow = busy && strained;
      if (!frameDue(now, last, slow ? SLOW_FPS : fps)) return false;
      const gap = now - last;
      last = now;
      // A pause or a hidden window is not a slow machine.
      if (busy && !slow && gap < 1000) {
        late = Math.max(0, late + (gap > 1.5 * 1000 / (fps || 60) ? 1 : -1));
        if (late >= 12) strained = true;
      }
      return true;
    },
  };
}

// Start the living layer over `img`. Returns a stop() function, or
// null when the layer cannot run (the still figure stays).
export function startLivingGoddess(img, stage, { reducedMotion, seed = 20261208, voiceSource = stage } = {}) {
  if (!img || !stage || typeof document === "undefined") return null;
  if (reducedMotion?.matches) {
    // A user who opts into motion later need not leave portrait mode.
    let stop;
    const resume=()=>{ if(!reducedMotion.matches) {
      reducedMotion.removeEventListener("change",resume);
      stop=startLivingGoddess(img,stage,{reducedMotion,seed,voiceSource});
    }};
    reducedMotion.addEventListener?.("change",resume);
    return ()=>{ reducedMotion.removeEventListener?.("change",resume);stop?.(); };
  }
  const canvas = document.createElement("canvas");
  canvas.className = "hero-portrait-living";
  canvas.setAttribute("aria-hidden", "true");
  let gl;
  try {
    gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  } catch { return null; }
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error(error);
    }
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const shader = sh(type, source);
      gl.attachShader(prog, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch { if (prog) gl.deleteProgram(prog); return null; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = name => gl.getUniformLocation(prog, name);
  const names = ["t","blink","owl","breath","head","mouth","posture","gaze","pitch","turn","lift","nod","owlLid","bright","power","jawOpen"];
  const U = Object.fromEntries(names.map(name=>[name,u(name)]));
  const pointer = stage.id === "hero" ? pointerAim(stage) : null;

  let running = true, frame = 0, uploaded = false, lastDrawn = -Infinity;
  const motion = createLivingMotion(seed);

  const upload = () => {
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      uploaded = gl.getError() === gl.NO_ERROR && !gl.isContextLost();
    } catch { uploaded = false; }
  };
  const resize = () => {
    if (stage.dataset.framing === "close") {
      // Crop the viewport as well as the CSS box. A close-up never
      // allocates a three-stage-high drawing buffer on a phone.
      const width = Math.min(img.offsetWidth,stage.clientWidth);
      const height = Math.min(img.offsetHeight,stage.clientHeight);
      const dpr = Math.min(globalThis.devicePixelRatio || 1, LIVING_LIMITS.maxDpr, 1100/Math.max(1,width,height));
      const w = Math.max(1,Math.round(width*dpr)), h = Math.max(1,Math.round(height*dpr));
      if (canvas.style.width !== width+"px") canvas.style.width=width+"px";
      if (canvas.style.height !== height+"px") canvas.style.height=height+"px";
      if (canvas.width!==w || canvas.height!==h) { canvas.width=w;canvas.height=h; }
      const full = Math.round(img.offsetWidth*dpr), tall = Math.round(img.offsetHeight*dpr);
      gl.viewport(Math.round((w-full)/2),h-tall,full,tall);
      return;
    }
    // Seat the canvas on the img's painted content box (object-fit:
    // contain, bottom-centred), so the living figure lands on the
    // still figure's exact pixels at every stage size.
    const bw = img.offsetWidth, bh = img.offsetHeight;
    const k = Math.min(bw / img.naturalWidth, bh / img.naturalHeight) || 0;
    const cw = Math.round(img.naturalWidth * k), ch = Math.round(img.naturalHeight * k);
    if (canvas.style.width !== cw + "px") canvas.style.width = cw + "px";
    if (canvas.style.height !== ch + "px") canvas.style.height = ch + "px";
    const dpr = Math.min(globalThis.devicePixelRatio || 1, LIVING_LIMITS.maxDpr);
    const w = Math.max(1, Math.round(cw * dpr)), h = Math.max(1, Math.round(ch * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
  };
  // Toggle the stage class only on a real change: classList writes
  // the attribute even when nothing changes, and the app watches
  // class mutations, so a blind write would loop.
  const showing = on => {
    if (stage.classList.contains("goddess-living") !== on) stage.classList.toggle("goddess-living", on);
  };
  const live = () => stage.dataset.live === "true" && document.documentElement.dataset.motion !== "paused" && !reducedMotion?.matches;

  const draw = now => {
    frame = 0;
    if (!running) return;
    if (!uploaded || !live()) { motion.pause(); showing(false); return; }
    // PHONE-SPEED-1: the app sets data-fps from heroFrameRate.
    if (!frameDue(now, lastDrawn, Number(stage.dataset.fps))) { frame = requestAnimationFrame(draw); return; }
    lastDrawn = now;
    const voiceLevel = voiceSource?.dataset.voiceDriven === "true"
      ? Number(document.body.style.getPropertyValue("--athena-voice")) : 0;
    // Face the speaker instead of staring at the mic control.
    const attentive = pointer && stage.dataset.presence==="listening";
    const side = attentive ? 0 : pointer ? pointer.at.x : Number(stage.dataset.orbSide);
    const pose = motion.sample(now, stage.dataset.presence, voiceLevel, side, attentive ? 0 : pointer?.at.y,
      Number(voiceSource?.dataset.brightness),Number(voiceSource?.dataset.hearing));
    // Soften only the speaking light. Keep articulation and listening at full strength.
    if (stage.dataset.presence === "speaking") pose.power *= .85;
    resize();
    for (const key of names) gl.uniform1f(U[key], pose[key]);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    showing(true);
    frame = requestAnimationFrame(draw);
  };
  const wake = () => {
    if (!running) return;
    if (!live() || !uploaded) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      pointer?.reset();
      motion.pause();
      showing(false);
    } else if (!frame) frame = requestAnimationFrame(draw);
  };

  img.after(canvas);
  const begin = () => { upload(); wake(); };
  if (img.complete && img.naturalWidth) begin(); else img.addEventListener("load", begin, { once: true });
  const mo = new MutationObserver(wake);
  mo.observe(stage, { attributes: true, attributeFilter: ["data-live","data-framing"] });
  mo.observe(document.documentElement,{attributes:true,attributeFilter:["data-motion"]});
  reducedMotion?.addEventListener?.("change", wake);
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); uploaded = false; wake(); });
  // A restored context has lost its program; the still figure
  // (class removed above) simply stays until the next launch.

  return () => {
    running = false;
    if (frame) cancelAnimationFrame(frame);
    pointer?.stop();
    mo.disconnect();
    reducedMotion?.removeEventListener?.("change", wake);
    img.removeEventListener("load", begin);
    if (!gl.isContextLost()) { gl.deleteTexture(tex); gl.deleteBuffer(buf); gl.deleteProgram(prog); }
    showing(false);
    canvas.remove();
  };
}
