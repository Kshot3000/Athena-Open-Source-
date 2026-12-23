/**
 * SKY-APP-1: the Moon, the planets and the Sun as discs, the way a telescope
 * shows them. Size, tilt, turn, phase, Saturn's rings, Jupiter's moons and the
 * Earth's shadow come from closeUp() in sky-math.mjs. The pictures are real
 * maps (planet-maps.mjs). Venus gets none, because its map is radar and a
 * telescope sees only white cloud. three.js (MIT).
 */
import { moonRelief, planetMap } from "./planet-maps.mjs";

const RING = { from: 74794 / 60268, to: 137035 / 60268 };
export const TONE = { Venus: [0.95, 0.90, 0.78], Uranus: [0.66, 0.86, 0.88], Neptune: [0.42, 0.62, 0.92] };
const MAPPED = { Moon: "moon", Mercury: "mercury", Mars: "mars", Jupiter: "jupiter", Saturn: "saturn", Sun: "sun" };
export const REACH = name => name === "Saturn" ? RING.to * 1.02 : 1.06;

/** How much larger than life a body with a disc is drawn: six times in the
 *  wide view, true size once the view is narrow. */
export const magnify = fov => 6 ** Math.min(1, Math.max(0, Math.log(fov / 1.2) / Math.log(25)));

export function createGlass(T, scene, { phone, changed, shared }) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), maps = new Map(), plain = new T.CanvasTexture((() => { const c = document.createElement("canvas"); c.width = c.height = 2; const pen = c.getContext("2d"); pen.fillStyle = "#fff"; pen.fillRect(0, 0, 2, 2); return c; })());
  const picture = name => { const file = MAPPED[name]; if (!file) return plain; if (!maps.has(file)) maps.set(file, planetMap(T, file, { changed })); return maps.get(file); };
  let ringMap = null, relief = null;
  const quad = new T.PlaneGeometry(2, 2);

  function disc(name, order) {
    const u = { uMap: { value: plain }, uRing: { value: plain }, uRelief: { value: plain }, uRough: { value: 0 }, uTone: { value: V(...(TONE[name] ?? [1, 1, 1])) }, uKind: { value: name === "Moon" ? 0 : name === "Sun" ? 2 : 1 }, uReach: { value: REACH(name) }, uRinged: { value: name === "Saturn" ? 1 : 0 }, uSize: { value: 1 }, uFade: { value: 1 }, uSquash: { value: 0 },
      uRight: { value: V() }, uTop: { value: V() }, uOut: { value: V() }, uPole: { value: V(0, 1) }, uPrime: { value: V(1) }, uEast: { value: V(0, 0, 1) }, uLight: { value: V(1) }, uShade: { value: V(0, 99) }, uUmbra: { value: new T.Vector2(0, 0) }, uCover: { value: new T.Vector4(9, 9, 9, 0) }, uWarmth: { value: V(1, 1, 1) }, uNight: shared.uNight };
    const mesh = new T.Mesh(quad, new T.ShaderMaterial({ uniforms: u, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false,
      vertexShader: "varying vec2 vAt; uniform vec3 uRight,uTop,uOut; uniform float uSize,uReach; void main(){ vAt=position.xy*uReach; gl_Position=projectionMatrix*viewMatrix*vec4((uOut+(uRight*vAt.x+uTop*vAt.y)*uSize)*990.0,1.0); }",
      fragmentShader: `varying vec2 vAt; uniform sampler2D uMap,uRing,uRelief; uniform vec3 uTone,uRight,uTop,uOut,uPole,uPrime,uEast,uLight,uShade,uWarmth; uniform vec2 uUmbra; uniform vec4 uCover; uniform float uKind,uRinged,uFade,uSquash,uNight,uRough;
        vec3 S(vec3 v){ return v+uPole*dot(v,uPole)*uSquash; }
        vec4 band(float r){ float s=(r-${RING.from.toFixed(4)})/${(RING.to - RING.from).toFixed(4)}; return s<0.0||s>1.0?vec4(0.0):texture2D(uRing,vec2(s,0.5)); }
        void main(){ vec3 o=uRight*vAt.x+uTop*vAt.y, w=uOut, So=S(o), Sw=S(w); float a=dot(Sw,Sw), b=dot(So,Sw), c=dot(So,So), far=sqrt(max(c-b*b/a,0.0)), px=fwidth(far)*0.8, cover=smoothstep(1.0+px,1.0-px,far);
          float t=(-b-sqrt(max(b*b-a*(c-1.0),0.0)))/a; vec3 p=o+w*t, n=normalize(S(S(p))), light=vec3(0.0); float block=cover;
          float lon=atan(dot(p,uEast),dot(p,uPrime))/6.2831853, lat=asin(clamp(dot(normalize(S(p)),uPole),-1.0,1.0))/3.1415927; vec2 at=vec2(lon+0.5,lat+0.5); float other=fract(lon+1.0)+0.5; if(fwidth(other)<fwidth(at.x)) at.x=other;
          vec3 skin=texture2D(uMap,at).rgb*uTone; float mu=max(-dot(n,w),0.0), sun=dot(n,uLight);
          if(uKind<0.5){ // The Moon does not darken toward its edge as a ball of chalk would.
            if(uRough>0.0){ vec2 rise=vec2(texture2D(uRelief,vec2(at.x,0.5+at.y*0.5)).r,texture2D(uRelief,vec2(at.x,at.y*0.5)).r)-128.0/255.0; vec3 east=normalize(cross(uPole,n)), north=cross(n,east); vec3 m=normalize(n-(east*rise.x+north*rise.y)*uRough); sun=mix(sun,dot(m,uLight),smoothstep(-0.05,0.06,sun)); }
            float up=max(sun,0.0), lit=mix(up,2.0*up/(up+max(mu,0.06)),0.72); skin=pow(skin,vec3(1.25))*vec3(1.30,1.26,1.19);
            vec3 q=p-uShade; float d=length(q-uLight*dot(q,uLight)), pen=1.0-smoothstep(uUmbra.x,uUmbra.y,d), full=1.0-smoothstep(uUmbra.x-0.05,uUmbra.x+0.05,d);
            light=skin*lit*mix(1.0,0.16,pen)*(1.0-full)+skin*lit*full*mix(vec3(0.16,0.034,0.010),vec3(0.030,0.012,0.012),smoothstep(uUmbra.x,0.0,d)); light+=skin*vec3(0.0055,0.0075,0.0105)*smoothstep(0.35,-0.7,dot(-w,uLight)); }
          else if(uKind<1.5){ float up=max(sun,0.0); light=skin*pow(up,0.85)*mix(0.55,1.0,pow(mu,0.55))*(uRinged>0.5?0.62:0.95);
            if(uRinged>0.5){ float down=dot(uLight,uPole); if(abs(down)>0.0005){ float s=-dot(p,uPole)/down; if(s>0.0) light*=1.0-0.80*band(length(p+uLight*s)).a; } } }
          else { light=skin*mix(vec3(1.0,0.36,0.08),vec3(1.10,0.92,0.62),pow(mu,0.6))*1.35; vec2 k=vAt-uCover.xy; float edge=length(k); if(uCover.z<8.0) light*=smoothstep(uCover.w-px,uCover.w+px,edge); }
          light*=cover;
          if(uRinged>0.5){ float lean=dot(w,uPole); if(abs(lean)>0.0005){ float s=-dot(o,uPole)/lean; vec3 q=o+w*s; float r=length(q); vec4 ring=band(r); float along=dot(q,uLight); vec3 Q=S(q), L=S(uLight); float qa=dot(L,L), qb=dot(Q,L), miss=sqrt(max(dot(Q,Q)-qb*qb/qa,0.0)); float shade=along<0.0?smoothstep(0.97,1.03,miss):1.0;
              float same=step(0.0,-dot(w,uPole)*dot(uLight,uPole)); vec3 ice=ring.rgb*mix(0.16,0.66,same)*shade; float front=mix(1.0,step(s,t),cover)*ring.a; light=mix(light,ice,front); block=max(block,front); } }
          gl_FragColor=vec4(light*uWarmth*uFade,block*uNight*uFade); }` }));
    mesh.renderOrder = order; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); return { mesh, u, name };
  }
  const moon = disc("Moon", 4.2), sun = disc("Sun", 4), planets = {};
  moon.u.uMap.value = picture("Moon");

  // Jupiter's four moons, as dots.
  const spots = new T.BufferGeometry(), where = new Float32Array(12); spots.setAttribute("position", new T.BufferAttribute(where, 3));
  const dotUniforms = { uPixel: shared.uPixel, uFade: { value: 0 }, uNight: shared.uNight }, dots = new T.Points(spots, new T.ShaderMaterial({ uniforms: dotUniforms, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: "uniform float uPixel; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); gl_PointSize=11.0*uPixel; }",
    fragmentShader: "uniform float uFade,uNight; void main(){ float r=length(gl_PointCoord-0.5)*2.0; if(r>1.0)discard; gl_FragColor=vec4(vec3(1.0,0.95,0.85)*((1.0-smoothstep(0.20,0.42,r))+0.22*(1.0-r)*(1.0-r))*uFade*mix(0.2,1.0,uNight),1.0); }" }));
  dots.renderOrder = 4.1; dots.frustumCulled = false; dots.visible = false; scene.add(dots);

  const out = V(), top = V(), right = V();
  /** Hands a disc what closeUp() worked out. */
  function put(item, seen, warmth) {
    const { u } = item; item.radius = seen.radius; item.seen = seen;
    out.set(...seen.dir); top.set(0, 1, 0); if (Math.abs(out.y) > 0.999) top.set(0, 0, 1); right.crossVectors(out, top).normalize(); top.crossVectors(right, out).normalize();
    u.uOut.value.copy(out); u.uRight.value.copy(right); u.uTop.value.copy(top); u.uPole.value.set(...seen.pole); u.uPrime.value.set(...seen.prime); u.uEast.value.set(...seen.east); u.uLight.value.set(...seen.sun); u.uSquash.value = 1 / (1 - seen.flat) - 1; u.uWarmth.value.set(...warmth);
    if (seen.shadow) { const { offset, umbra, penumbra, on } = seen.shadow; u.uShade.value.set(...(on ? offset : [0, 99, 0])); u.uUmbra.value.set(...(on ? [umbra, penumbra] : [-2, -1])); }
    if (seen.cover) { const [x, y, z] = seen.cover.offset, near = Math.hypot(x, y, z) < 1 + seen.cover.radius; u.uCover.value.set(right.x * x + right.y * y + right.z * z, top.x * x + top.y * y + top.z * z, near ? 1 : 9, seen.cover.radius); }
  }
  return {
    moon, sun, planets, dots,
    set(name, seen, warmth) {
      const item = name === "Moon" ? moon : name === "Sun" ? sun : planets[name] ??= disc(name, 4);
      if (item.u.uMap.value === plain && MAPPED[name]) item.u.uMap.value = picture(name);
      if (name === "Saturn" && !ringMap) { ringMap = planetMap(T, "saturn-ring", { changed }); item.u.uRing.value = ringMap; }
      put(item, seen, warmth); return item;
    },
    /** The sharp maps, once she comes close, on a PC. */
    finer(name) {
      if (phone) return; maps.get(MAPPED[name])?.finer?.();
      if (name === "Moon" && !relief) { relief = moonRelief(T, () => { moon.u.uRelief.value = relief; moon.u.uRough.value = 1; changed(); }); }
    },
    /** Sizes for this width of view. `half` is the canvas's half height in pixels. */
    size(fov, half, visible) {
      const grow = magnify(fov), per = half / Math.tan(fov * Math.PI / 360);
      for (const item of [moon, sun, ...Object.values(planets)]) {
        const own = item === moon || item === sun ? grow : 1; item.u.uSize.value = item.radius * own; item.pixels = item.radius * own * per;
        item.u.uFade.value = item === moon ? 1 : item === sun ? Math.min(1, Math.max(0, (30 - fov) / 12)) : Math.min(1, Math.max(0, (item.pixels - 1.2) / 2.5)); item.mesh.visible = visible(item.name) && item.u.uFade.value > 0 && item.radius !== undefined;
      }
      const { Jupiter } = planets; dots.visible = Boolean(Jupiter?.mesh.visible); if (!dots.visible) return;
      dotUniforms.uFade.value = Math.min(1, Math.max(0, (Jupiter.pixels - 3) / 6)); const { dir, moons, radius } = Jupiter.seen;
      moons.forEach((m, i) => { const at = m.hidden ? [0, 0, 0] : dir.map((n, k) => (n + m.offset[k] * radius) * 990); where.set(at, i * 3); m.dir = m.hidden ? null : at.map(n => n / 990); }); spots.attributes.position.needsUpdate = true;
    },
    dispose() { for (const map of maps.values()) map.letGo(); ringMap?.letGo(); relief?.letGo(); plain.dispose(); quad.dispose(); },
  };
}
