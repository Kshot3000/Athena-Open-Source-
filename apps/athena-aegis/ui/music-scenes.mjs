/**
 * MUSIC-VIEW-1: the pictures, written for Athena.
 *
 * Each is a scene for Butterchurn, the WebGL MilkDrop engine (MIT). A
 * scene is drawn as three signals, not colours: red is gold light, green
 * is marble light, blue is water light. The last step turns them into the
 * Olympus palette, so every scene belongs to the same world. No community
 * presets are used. Nothing here flashes: brightness follows the smoothed
 * level of the music, never single beats.
 */
const TAU = Math.PI * 2, clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const same = a => a;
const hush = Array.from({ length: 4 }, () => ({ baseVals: { enabled: 0 }, init_eqs: same, frame_eqs: same, point_eqs: "" }));
const fill = list => [...list, ...hush].slice(0, 4);
const wave = (baseVals, frame, point) => ({ baseVals: { enabled: 1, additive: 1, ...baseVals }, init_eqs: same, frame_eqs: frame ?? same, point_eqs: point });
const shape = (baseVals, frame) => ({ baseVals: { enabled: 1, additive: 1, border_a: 0, ...baseVals }, init_eqs: same, frame_eqs: frame });

const PAINT = `
vec3 GetBlur1(vec2 p) { return texture(sampler_blur1, p).xyz * scale1 + bias1; }
vec3 GetBlur2(vec2 p) { return texture(sampler_blur2, p).xyz * scale2 + bias2; }
vec3 GetBlur3(vec2 p) { return texture(sampler_blur3, p).xyz * scale3 + bias3; }
vec3 paint(vec3 light, vec3 glow, vec2 at) {
  vec3 l = light + glow * 0.8;
  // The app's own colours: deep blue ground, water from royal blue to ice, gold from amber to candle light.
  vec3 col = vec3(0.008, 0.021, 0.066) + vec3(0.012, 0.050, 0.150) * (1.0 - smoothstep(0.0, 0.8, length(at - 0.5)));
  float deep = smoothstep(0.0, 0.55, l.b), high = smoothstep(0.50, 1.25, l.b);
  col += l.b * mix(mix(vec3(0.05, 0.18, 0.95), vec3(0.10, 0.50, 1.20), deep), vec3(0.55, 0.92, 1.0), high);
  col += l.r * mix(vec3(0.80, 0.36, 0.05), vec3(1.0, 0.74, 0.30), clamp(l.r, 0.0, 1.0));
  col += l.g * vec3(0.90, 0.96, 1.0);
  col *= 1.0 - 0.45 * smoothstep(0.45, 0.95, length(at - 0.5));
  return col / (0.75 + 0.45 * col);
}
`;
const plainWarp = fade => ` shader_body {\n ret = texture(sampler_main, uv).rgb * ${fade.toFixed(3)} - 0.003;\n }`;
const plainComp = `${PAINT} shader_body {\n ret = paint(texture(sampler_main, uv).rgb, GetBlur1(uv) * 0.6 + GetBlur3(uv) * 0.5, uv);\n }`;
const scene = (id, name, { base = {}, frame = same, pixel = "", waves = [], shapes = [], warp = plainWarp(0.97), comp = plainComp }) =>
  Object.freeze({ id, name, preset: { version: 2, baseVals: { wave_a: 0, mv_a: 0, gammaadj: 1, warp: 0, decay: 1, wrap: 0, ...base }, init_eqs: same, frame_eqs: frame, pixel_eqs: pixel, waves: fill(waves), shapes: fill(shapes), warp, comp } });

/** A ring drawn by the sound itself. `turn` closes it without a seam. */
const ring = (radius, reach, [r, g, b, a], { spin = 0, channel = "value1", thick = 1 } = {}) => wave({ samples: 512, thick, smoothing: 0.6, r, g, b, a, scaling: 1 }, null, p => {
  const t = p.sample * TAU + p.time * spin, seam = Math.min(1, p.sample * 12, (1 - p.sample) * 12), d = radius + p[channel] * reach * seam;
  p.x = 0.5 + Math.cos(t) * d; p.y = 0.5 + Math.sin(t) * d; return p;
});

export const SCENES = Object.freeze([
  scene("halo", "Halo", {
    frame: a => { a.zoom = 1.012 + 0.012 * clamp(a.bass_att - 0.8, 0, 1.2); a.rot = 0.004 * Math.sin(a.time * 0.21); return a; },
    pixel: a => { a.rot += 0.012 * Math.sin(a.ang * 12 + a.time * 0.4) * a.rad; return a; },
    waves: [ring(0.17, 0.30, [0.85, 0.12, 0, 0.75]), ring(0.13, 0.18, [0, 0.05, 0.8, 0.6], { spin: -0.12, channel: "value2" }),
      wave({ samples: 144, thick: 1, spectrum: 1, smoothing: 0.35, scaling: 1 }, null, p => { // rays, one per band
        const i = Math.floor(p.sample * 143 + 0.5), arm = Math.floor(i / 3), t = arm / 48 * TAU + 0.05 * p.time, far = i % 3 === 1 ? 0.21 + clamp(p.value1 * 0.9, 0, 0.22) : 0.205;
        p.x = 0.5 + Math.cos(t) * far; p.y = 0.5 + Math.sin(t) * far; p.r = i % 3 === 1 ? 1 : 0.35; p.g = 0; p.b = 0; p.a = 0.5; return p;
      })],
    warp: plainWarp(0.955),
  }),
  scene("aegean", "Aegean", {
    // Aegean: bass swells, the middle carries the current and treble
    // turns it. Use only smoothed bands and leave luminance alone.
    frame: a => {
      a.zoom = 1 + .003 * clamp(a.bass_att, 0, 2);
      a.dy = .002 + .0015 * clamp(a.mid_att, 0, 2);
      a.rot = .0018 * clamp(a.treb_att, 0, 2) * Math.sin(a.time * .28);
      return a;
    },
    pixel: a => { a.dx = 0.003 * Math.sin(a.y * 14 + a.time * 0.9); a.dy += 0.0022 * Math.sin(a.x * 9 - a.time * 0.7); return a; },
    waves: [0.56, 0.66, 0.77].map((level, i) => wave({ samples: 512, thick: 1, smoothing: 0.82, scaling: 1 }, null, p => {
      const x = p.sample, swell = 0.022 * Math.sin(x * (7 + i * 3) + p.time * (0.8 - i * 0.17)) + 0.012 * Math.sin(x * 19 - p.time * 1.1);
      p.x = x * 1.7 - 0.35; p.y = 1 - level - swell + (i % 2 ? p.value2 : p.value1) * (0.42 - i * 0.08); // y runs upward here
      p.r = i === 0 ? 0.35 : 0; p.g = 0.1; p.b = 0.7 - i * 0.12; p.a = 0.7; return p;
    })),
    warp: ` shader_body {
      vec2 drift = (texture(sampler_noise_hq, uv * 0.35 + time * 0.006).xy - 0.5) * 0.0055;
      ret = texture(sampler_main, uv + drift).rgb * 0.972 - 0.003;
    }`,
    comp: `${PAINT} shader_body {
      vec2 at = uv; float sea = smoothstep(0.50, 0.95, uv.y);
      at.x += sea * 0.012 * sin(uv.y * 90.0 - time * 1.6) * texture(sampler_noise_lq, vec2(uv.y * 0.7, time * 0.02)).x;
      vec3 light = texture(sampler_main, at).rgb;
      vec2 moon = (uv - vec2(0.5, 0.26)) * aspect.xy; float d = length(moon);
      light.g += smoothstep(0.062, 0.058, d) * (1.15 - 0.34 * texture(sampler_noise_mq, uv * 0.9).x - 90.0 * d * d) + 0.05 / (0.25 + d * 9.0) * (0.7 + 0.3 * vol_att);
      vec2 grid = floor(uv * texsize.xy / 3.0); float n = fract(sin(dot(grid, vec2(12.99, 78.23))) * 43758.5);
      light.g += step(0.9984, n) * (0.2 + 0.4 * fract(n * 991.0)) * (1.0 - smoothstep(0.30, 0.48, uv.y)) * smoothstep(0.07, 0.10, d);
      light.r += sea * 0.30 * exp(-abs(uv.x - 0.5) * 11.0) * texture(sampler_noise_mq, vec2(uv.x * 0.5, uv.y * 3.1 - time * 0.025)).x;
      light.b += sea * 0.35 * exp(-abs(uv.x - 0.5) * 9.0) * (0.4 + 0.6 * texture(sampler_noise_mq, vec2(uv.x * 0.6, uv.y * 2.4 - time * 0.03)).x);
      ret = paint(light, GetBlur1(at) * 0.5 + GetBlur2(at) * 0.5, uv);
    }`,
  }),
  scene("constellation", "Constellation", {
    frame: a => { a.zoom = 1.006; a.rot = 0.0022; return a; },
    waves: [0, 1].map(k => wave({ samples: 220, usedots: 1, thick: 1, spectrum: 1, smoothing: 0.2, scaling: 1 }, null, p => { // stars on two arms, brighter with their band
      const i = p.sample * 219, turn = i * 0.105 + k * Math.PI + p.time * 0.07, far = 0.03 + 0.0021 * i + 0.012 * Math.sin(i * 7.3), loud = clamp((k ? p.value2 : p.value1) * 3.2, 0, 1);
      p.x = 0.5 + Math.cos(turn) * far * 1.25; p.y = 0.5 + Math.sin(turn) * far * 0.8; const warm = Math.sin(i * 3.7) > 0.45;
      p.r = warm ? 1 : 0; p.g = 0.35; p.b = warm ? 0 : 1; p.a = 0.1 + 0.9 * loud; return p;
    })).concat(ring(0.05, 0.10, [0.05, 0.1, 0.75, 0.4])),
    warp: plainWarp(0.968),
    comp: `${PAINT} shader_body {
      vec3 light = texture(sampler_main, uv).rgb; vec2 grid = floor(uv * texsize.xy / 3.0); float n = fract(sin(dot(grid, vec2(12.99, 78.23))) * 43758.5);
      light.g += step(0.9982, n) * (0.25 + 0.3 * fract(n * 991.0)); light.b += 0.10 * texture(sampler_noise_hq, uv * 0.22 + time * 0.002).x * (1.0 - length(uv - 0.5));
      ret = paint(light * 1.25, GetBlur1(uv) * 0.7 + GetBlur3(uv) * 0.8, uv);
    }`,
  }),
  scene("laurel", "Laurel", {
    frame: a => { a.zoom = 0.992 - 0.006 * clamp(a.bass_att - 0.8, 0, 1); a.rot = 0.006 * Math.sin(a.time * 0.13); return a; },
    pixel: a => { a.zoom += 0.018 * Math.sin(a.rad * 11 - a.time * 0.5); return a; },
    waves: [0, 1, 2].map(k => wave({ samples: 512, thick: 1, smoothing: 0.72, scaling: 1 }, null, p => { // stems inside the one leaf that is mirrored
      const t = -0.48 + 0.15 * Math.sin(p.sample * (6 + k * 2) + p.time * (0.35 + k * 0.11) + k * 2), d = 0.05 + 0.52 * p.sample, sway = (k === 1 ? p.value2 : p.value1) * (0.25 + 0.5 * p.sample);
      p.x = 0.5 + Math.cos(t) * d - Math.sin(t) * sway; p.y = 0.5 + Math.sin(t) * d + Math.cos(t) * sway; p.r = k === 1 ? 0 : 0.85; p.g = 0.06; p.b = k === 1 ? 0.85 : 0; p.a = 0.10 + 0.20 * p.sample; return p;
    })),
    warp: plainWarp(0.90),
    comp: `${PAINT} shader_body { // folded into twelve leaves
      vec2 at = (uv - 0.5) * aspect.xy; float far = length(at), turn = atan(at.y, at.x) + time * 0.03, leaf = 6.2831853 / 12.0;
      turn = abs(mod(turn, leaf) - leaf * 0.5) + 0.35; vec2 fold = vec2(cos(turn), sin(turn)) * far * 0.92 * aspect.zw + 0.5;
      // Light runs together towards the middle here, so it is measured out again, and the leaves end before the edge.
      float ends = 1.0 - smoothstep(0.34, 0.62, far); vec3 light = texture(sampler_main, fold).rgb; light = pow(light, vec3(1.6)) * 1.15;
      ret = paint(light * ends, GetBlur1(fold) * GetBlur1(fold) * 0.30 * ends, uv);
    }`,
  }),
  scene("nebula", "Nebula", {
    frame: a => { a.zoom = 1.004; a.rot = 0.0015; return a; },
    waves: [ring(0.24, 0.55, [0, 0.03, 0.6, 0.5], { spin: 0.2 }), ring(0.15, 0.34, [0.7, 0.03, 0, 0.34], { spin: -0.13, channel: "value2" })],
    shapes: [0, 1, 2].map(i => shape({ sides: 48, rad: 0.12, a: 0.1, a2: 0, r2: 0, g2: 0, b2: 0 }, a => {
      const t = a.time * (0.17 + i * 0.05) + i * 2.1, level = [a.bass_att, a.mid_att, a.treb_att][i];
      a.x = 0.5 + 0.23 * Math.cos(t); a.y = 0.5 + 0.17 * Math.sin(t * 1.3); a.rad = 0.05 + 0.055 * clamp(level, 0, 2); a.r = i === 1 ? 0.8 : 0.05; a.g = i === 2 ? 0.3 : 0.02; a.b = i === 1 ? 0 : 0.8; a.a = 0.03 + 0.08 * clamp(level - 0.4, 0, 1.2); return a;
    })),
    warp: ` shader_body {
      vec2 a = texture(sampler_noise_hq, uv * 0.18 + vec2(time * 0.004, 0.0)).xy - 0.5, b = texture(sampler_noise_hq, uv * 0.43 - vec2(0.0, time * 0.006)).yz - 0.5;
      ret = texture(sampler_main, uv + vec2(-a.y, a.x) * 0.012 + vec2(-b.y, b.x) * 0.006).rgb * 0.988 - 0.0028;
    }`,
    comp: `${PAINT} shader_body {
      vec3 light = texture(sampler_main, uv).rgb, soft = GetBlur2(uv); vec2 d = vec2(0.004, 0.0);
      float edge = (GetBlur1(uv + d).b - GetBlur1(uv - d).b) + (GetBlur1(uv + d.yx).r - GetBlur1(uv - d.yx).r);
      ret = paint(light * 0.8 + vec3(0.0, max(edge, 0.0) * 1.6, 0.0), soft, uv);
    }`,
  }),
  scene("shield", "Shield", {
    frame: a => { a.zoom = 1; return a; },
    waves: [0, 1, 2].map(k => wave({ samples: 512, thick: 1, spectrum: 1, smoothing: 0.72, scaling: 1 }, null, p => { // the spectrum, bent round the rim
      const half = Math.abs(p.sample * 2 - 1), t = (p.sample - 0.25) * TAU + (k % 2 ? -1 : 1) * p.time * 0.05, base = [0.33, 0.24, 0.14][k];
      const seam = Math.min(1, (1 - half) * 5), d = base + clamp((k ? p.value2 : p.value1) * (0.5 - k * 0.1) * (0.5 + half), 0, 0.12) * seam; p.x = 0.5 + Math.cos(t) * d; p.y = 0.5 + Math.sin(t) * d;
      p.r = k === 1 ? 0 : 0.8; p.g = 0.06; p.b = k === 1 ? 0.85 : 0; p.a = 0.6; return p;
    })),
    shapes: [shape({ sides: 64, x: 0.5, y: 0.5, r: 0, g: 0.06, b: 0.6, r2: 0, g2: 0, b2: 0, a2: 0 }, a => { a.rad = 0.07 + 0.05 * clamp(a.bass_att, 0, 2); a.a = 0.06 + 0.10 * clamp(a.bass_att - 0.5, 0, 1); return a; })],
    warp: ` shader_body { // light runs outward along the bronze
      vec2 at = uv - 0.5; ret = texture(sampler_main, 0.5 + at * (1.0 - 0.010 * smoothstep(0.03, 0.4, length(at)))).rgb * 0.945 - 0.003;
    }`,
    comp: `${PAINT} shader_body {
      vec2 at = (uv - 0.5) * aspect.xy; float far = length(at), rim = 0.0; vec3 light = texture(sampler_main, uv).rgb;
      for (int i = 0; i < 4; i++) rim += smoothstep(0.0022, 0.0, abs(far - 0.115 - float(i) * 0.105));
      light.r += rim * (0.22 + 0.18 * vol_att); ret = paint(light, GetBlur1(uv) * 0.7 + GetBlur3(uv) * 0.5, uv);
    }`,
  }),
]);
export const sceneById = id => SCENES.find(s => s.id === id) ?? SCENES[0];
