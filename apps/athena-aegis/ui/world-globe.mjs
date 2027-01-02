// ATHENA-WORLD-1: the globe itself. CesiumJS (Apache-2.0) runs from
// ui/vendor with its bundled map; it is loaded only when World first opens
// and never contacts a map or tile service.
import { readTone, toneTile } from "./world-tone.mjs";
import { json2satrec } from "./vendor/satellite/io.js";
import { gstime, propagate } from "./vendor/satellite/propagation.js";
import { eciToEcf } from "./vendor/satellite/transforms.js";
import { LAYER } from "./world-feeds.mjs";
import { lineColor, nearestLine, stepped } from "./world-lines.mjs";
import { ahead } from "./world-place.mjs";
import { createStreams } from "./world-streams.mjs";
import { isLight } from "./light.mjs";

const ASSETS = new URL("./vendor/cesium/", import.meta.url).href;
const EARTH = new URL("./vendor/earth/", import.meta.url).href;
// The whole Earth fits a tall phone from here, and a wide window from closer in.
const FAR = 21_000_000, WIDE = 17_500_000;
// The same light for the bundled Earth and for the close-ups.
const DAYLIGHT = Object.freeze({ brightness: 1.08, saturation: 1.15, gamma: 1.05 });
/** How much light the picture of the night gets, with the camera `far` from the middle of the Earth. Cesium leaves it
 *  three tenths from `whole` outward and all of it from `none` inward. */
const NIGHT = 1.75;
export const nightLight = (far, none, whole) => NIGHT * 0.3 / (1 - 0.7 * Math.min(1, Math.max(0, (far - none) / (whole - none))));
// The bundled map blurs below this; the satellite pictures hold up far lower.
const FLOOR = 250_000, PICTURE_FLOOR = 15_000;

/** 1 is night vision, 2 a thermal palette. Both recolour the picture's own
 *  brightness; neither adds a measurement. */
const LOOK = `uniform sampler2D colorTexture; uniform float look; in vec2 v_textureCoordinates;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec4 seen = texture(colorTexture, v_textureCoordinates);
  float light = dot(seen.rgb, vec3(0.299, 0.587, 0.114));
  vec2 off = v_textureCoordinates - 0.5;
  if (look < 1.5) {
    float bright = pow(light, 0.62) * 1.25 + (grain(gl_FragCoord.xy + fract(czm_frameNumber * 0.137) * 91.0) - 0.5) * 0.09;
    bright *= 0.93 + 0.07 * sin(gl_FragCoord.y * 1.6);
    vec3 green = vec3(0.16, 1.0, 0.34) * bright * (1.0 - dot(off, off) * 1.1) + vec3(0.0, 0.035, 0.012);
    // The marks of events keep their colours, or nobody could tell them apart.
    // No ground is as bright and as warm as red and yellow marks are.
    float mark = smoothstep(0.34, 0.5, seen.r - seen.b) * smoothstep(0.72, 0.86, seen.r);
    out_FragColor = vec4(mix(green, seen.rgb, 0.95 * mark), 1.0);
  } else {
    float t = clamp(pow(light, 0.7) * 1.15, 0.0, 1.0);
    vec3 heat = mix(vec3(0.02, 0.01, 0.10), vec3(0.42, 0.04, 0.52), smoothstep(0.0, 0.3, t));
    heat = mix(heat, vec3(0.93, 0.28, 0.16), smoothstep(0.25, 0.55, t));
    heat = mix(heat, vec3(1.0, 0.80, 0.22), smoothstep(0.5, 0.8, t));
    out_FragColor = vec4(mix(heat, vec3(1.0, 1.0, 0.92), smoothstep(0.8, 1.0, t)), 1.0);
  }
}`;

/** Clouds, and the sun shining back from the sea. `sky` holds the clouds in
 *  red and the water in green; `near` fades both out close to the ground. */
const SKY = `czm_material czm_getMaterial(czm_materialInput here) {
  czm_material m = czm_getDefaultMaterial(here);
  vec2 seen = texture(sky, here.st).rg;
  vec3 up = here.normalEC;
  float sun = dot(up, czm_sunDirectionEC), day = smoothstep(-0.12, 0.35, sun);
  // WORLD-CLOUDS-2: coming nearer, the thin clouds go first and the thick ones stay white to the end.
  // Thinned all alike they lay over the sea as a grey film.
  float gone = 1.0 - near, kept = smoothstep(gone * 1.6 - 0.6, gone * 1.6, seen.r);
  float cloud = seen.r * kept * mix(0.12, 0.97, day);
  float shine = max(dot(reflect(-czm_sunDirectionEC, up), normalize(here.positionToEyeEC)), 0.0);
  float glint = seen.g * (1.0 - cloud) * day * (0.42 * pow(shine, 34.0) + 0.08 * pow(shine, 6.0));
  // WORLD-CLOUDS-3: clouds stand above the ground. A look at the cloud a little toward the sun says
  // which side of it is lit, and one a little further whether this ground lies in its shadow.
  vec3 upW = normalize((czm_inverseView * vec4(up, 0.0)).xyz), east = normalize(vec3(-upW.y, upW.x, 0.00001)), north = cross(upW, east);
  float level = max(length(upW.xy), 0.12);
  vec2 lean = vec2(dot(czm_sunDirectionWC, east) / (level * 6.28318), dot(czm_sunDirectionWC, north) / 3.14159) / max(sun, 0.3);
  float sunward = texture(sky, here.st + lean * 0.0045).r, over = texture(sky, here.st + lean * 0.0085).r;
  float body = clamp(0.95 + 0.62 * (seen.r - sunward), 0.5, 1.08), shadow = smoothstep(0.2, 0.85, over) * (1.0 - cloud) * day * 0.42 * near;
  vec3 dusk = mix(vec3(1.0, 0.72, 0.5), vec3(1.0), smoothstep(0.0, 0.3, sun));
  vec3 white = mix(vec3(0.10, 0.14, 0.24), dusk * (0.55 + 0.45 * clamp(sun * 1.6, 0.0, 1.0)), day);
  white *= mix(1.0, body, day);
  float shone = glint * near, all = cloud + shone + shadow;
  m.diffuse = (white * cloud + vec3(1.0, 0.95, 0.84) * shone) / max(all, 0.001);
  m.alpha = min(all, 1.0);
  return m;
}`;

/** NOAA's chance of aurora, drawn as people see it: curtains of green with violet between them that lie
 *  along the circles around the poles, and only where it is dark. The chance itself is not changed. */
const AURORA = `float spot(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float mist(vec2 p, float round) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, round), b = mod(i.x + 1.0, round);
  return mix(mix(spot(vec2(a, i.y)), spot(vec2(b, i.y)), f.x), mix(spot(vec2(a, i.y + 1.0)), spot(vec2(b, i.y + 1.0)), f.x), f.y);
}
czm_material czm_getMaterial(czm_materialInput here) {
  czm_material m = czm_getDefaultMaterial(here);
  vec2 st = here.st; float chance = texture(image, st).a, up = (st.t - 0.5) * 180.0;
  // Whole numbers of steps around the Earth, so there is no seam at 180 degrees.
  float drift = 3.2 * mist(vec2(st.s * 14.0, up * 0.12), 14.0) + 1.1 * mist(vec2(st.s * 48.0, up * 0.3), 48.0);
  float fold = mist(vec2(st.s * 20.0, up * 0.42 + drift), 20.0), fine = mist(vec2(st.s * 420.0, up * 0.25 + drift), 420.0);
  float curtain = 0.3 + 0.95 * smoothstep(0.35, 0.95, fold) * (0.62 + 0.38 * fine);
  float dark = 1.0 - smoothstep(-0.16, 0.06, dot(normalize(here.normalEC), czm_sunDirectionEC));
  m.diffuse = mix(vec3(0.42, 0.36, 0.85), vec3(0.20, 0.98, 0.56), smoothstep(0.1, 0.5, fold));
  m.alpha = clamp(chance * 1.25, 0.0, 1.0) * curtain * mix(0.06, 0.8, dark);
  return m;
}`;

/** A soft light with a bright heart, drawn once per colour. */
function glow(color, ring) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d"), light = c.createRadialGradient(32, 32, 0, 32, 32, 30);
  light.addColorStop(0, "#fff"); light.addColorStop(0.13, color); light.addColorStop(0.3, `${color}88`); light.addColorStop(1, `${color}00`);
  c.fillStyle = light; c.fillRect(0, 0, 64, 64);
  if (ring) { c.strokeStyle = `${color}cc`; c.lineWidth = 2; c.beginPath(); c.arc(32, 32, 18, 0, Math.PI * 2); c.stroke(); }
  return canvas;
}
function arrow(color) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const c = canvas.getContext("2d");
  c.fillStyle = color; c.strokeStyle = "#050b14"; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(16, 3); c.lineTo(25, 28); c.lineTo(16, 22); c.lineTo(7, 28); c.closePath(); c.fill(); c.stroke();
  return canvas;
}

/** NOAA's aurora forecast is one number a degree. Spread over its neighbours it
 *  is a glow instead of steps; 360 by 181, north up, from 180 degrees west. */
function softened(cells) {
  let field = new Float32Array(360 * 181);
  for (const [lon, lat, chance] of cells) field[Math.round(90 - lat) * 360 + ((Math.round(lon) + 180) % 360 + 360) % 360] = chance;
  for (let pass = 0; pass < 2; pass++) field = field.map((_, i) => {
    const x = i % 360, y = (i - x) / 360, up = Math.max(0, y - 1) * 360, down = Math.min(180, y + 1) * 360, west = (x + 359) % 360, east = (x + 1) % 360, line = y * 360;
    return (4 * field[i] + 2 * (field[line + west] + field[line + east] + field[up + x] + field[down + x]) + field[up + west] + field[up + east] + field[down + west] + field[down + east]) / 16;
  });
  return field;
}

const pixels = async (file, width) => {
  const image = new Image(); image.src = `${EARTH}${file}`; await image.decode();
  const canvas = document.createElement("canvas"); canvas.width = width ?? image.naturalWidth; canvas.height = (canvas.width / image.naturalWidth) * image.naturalHeight;
  const c = canvas.getContext("2d", { willReadFrequently: true }); c.drawImage(image, 0, 0, canvas.width, canvas.height);
  return c.getImageData(0, 0, canvas.width, canvas.height);
};
/** What brings the close-ups to the colours of the Earth, see world-tone.mjs. */
async function toneMaps() {
  const [tone, sky] = [readTone((await pixels("tone.webp")).data), await pixels("sky.webp", isLight() ? 2048 : undefined)];
  return { tone, open: { width: sky.width, height: sky.height, data: Uint8Array.from({ length: sky.width * sky.height }, (_, i) => sky.data[i * 4 + 1]) } };
}

/** WORLD-AIR-2: the air as a soft blue glow around the day side of the Earth, as a photograph from
 *  far away shows it. The engine's own air is a line a few points wide from there, and nearly white.
 *  Worked out for each point of the picture from how near its line of sight passes the ground. */
const AIR = `uniform sampler2D colorTexture; uniform float haze; in vec2 v_textureCoordinates;
const vec3 RADII = vec3(6378137.0, 6378137.0, 6356752.3);
const float strength = 1.8, thin = 0.016, wide = 0.07, share = 0.4;
void main() {
  vec4 seen = texture(colorTexture, v_textureCoordinates);
  // The line of sight from the shape of the view alone: near the ground the engine draws in
  // several depths, and the far end of the last one is no place to measure from.
  vec2 at = v_textureCoordinates * 2.0 - 1.0;
  vec3 sight = normalize(vec3(at.x / czm_projection[0][0], at.y / czm_projection[1][1], -1.0));
  vec3 dir = (czm_inverseView * vec4(sight, 0.0)).xyz / RADII, eye = czm_viewerPositionWC / RADII;
  vec3 near = eye + max(-dot(eye, dir) / dot(dir, dir), 0.0) * dir;
  // In Earth radii above the edge: nothing over the ground, the most right at the edge.
  float above = length(near) - 1.0, up = max(above, 0.0), air = smoothstep(-0.0012, 0.0012, above) * ((1.0 - share) * exp(-up / thin) + share * exp(-up / wide));
  float day = smoothstep(-0.22, 0.32, dot(near / max(length(near), 0.001), czm_sunDirectionWC));
  // Near the ground the engine's own sky is the better one.
  float away = smoothstep(0.12, 0.7, length(eye) - 1.0);
  // Pale at the ground, deeper blue further out, as thin air is.
  vec3 blue = mix(vec3(0.42, 0.72, 1.0), vec3(0.10, 0.36, 1.0), smoothstep(0.0, 0.035, above));
  // Where the engine's air over the ground is not drawn, the ground pales toward the edge here.
  float over = haze * day * away * step(above, 0.0) * (0.15 + 0.6 * exp(min(above, 0.0) / 0.05));
  out_FragColor = vec4(mix(seen.rgb, vec3(0.36, 0.62, 1.0), over) + blue * air * day * away * strength, seen.a);
}`;
const GLOW = { glowOnly: false, contrast: 110, brightness: -0.5, delta: 1.2, sigma: 2.4, stepSize: 2.2 };
// A shell around the whole Earth has a corner every two degrees: the engine's own one degree took four times as long, and
// between two corners it still stays a kilometre over the sea.
const COARSE = Math.PI / 90;
// Metres above the sea a cable is drawn, and how many points beside it still press it.
const LINE_HEIGHT = 7000, LINE_REACH = 11;
export async function createGlobe(host, { outlines, onPick, onFrame, motion, busy = () => false }) {
  globalThis.CESIUM_BASE_URL = ASSETS;
  const C = await import("./vendor/cesium/index.js");
  // WORLD-SKY-1: behind the Earth, the stars a person can see, each where it really is and in its
  // own colour, over the Milky Way as Gaia counted it (scripts/build-world-sky.py). The engine's own
  // sky held a quarter of a million faint stars, which read as grey grain around the globe.
  const stars = side => new URL(`./vendor/earth/stars-${isLight() ? "small-" : ""}${side}.webp`, import.meta.url).href;
  const widget = new C.CesiumWidget(host, {
    baseLayer: false,
    skyBox: new C.SkyBox({ sources: { positiveX: stars("px"), negativeX: stars("mx"), positiveY: stars("py"), negativeY: stars("my"), positiveZ: stars("pz"), negativeZ: stars("mz") } }),
    // No hosted Cesium service is used, so its logo does not belong here; the
    // engine and the map are credited in the footer.
    creditContainer: document.createElement("div"), orderIndependentTranslucency: false, scene3DOnly: true, requestRenderMode: true, maximumRenderTimeChange: Infinity, showRenderLoopErrors: false,
    contextOptions: { webgl: { powerPreference: "high-performance" } },
  });
  const { scene, camera, clock } = widget;
  // Named before anything below asks for a picture: the still clouds are put on at once.
  const draw = () => scene.requestRender();
  const color = (css, alpha = 1) => C.Color.fromCssColorString(css).withAlpha(alpha);
  const at = (lat, lon, height = 0) => C.Cartesian3.fromDegrees(lon, lat, height);
  clock.shouldAnimate = false;
  scene.globe.enableLighting = true;
  scene.globe.baseColor = color("#0a1a2c");
  scene.globe.nightFadeInDistance = 1e9;
  scene.backgroundColor = color("#050b14");
  // A thin haze over the ground, a clear blue edge against space.
  scene.globe.atmosphereLightIntensity = 5;
  scene.skyAtmosphere.atmosphereLightIntensity = 75;
  // WORLD-GLOW-1: what is bright shines a little into the dark beside it: the lit edge of the air, the
  // lights of the cities, the marks. Not on a phone.
  const shine = scene.postProcessStages.bloom; Object.assign(shine.uniforms, GLOW);
  // On a phone this one pass stands for all the air there is.
  const air = scene.postProcessStages.add(new C.PostProcessStage({ fragmentShader: AIR, uniforms: { haze: isLight() ? 1 : 0 } }));
  // Each of these brings programs the graphics card has to be taught, and the page stands still meanwhile. So they come
  // one picture after the other, not all with the first: that held the whole app for more than half a second.
  air.enabled = scene.skyAtmosphere.show = false;
  const coming = [() => { air.enabled = true; }, ...(isLight() ? [] : [() => { scene.skyAtmosphere.show = true; }, () => { shine.enabled = true; }])];
  const nextPart = scene.postRender.addEventListener(() => { const put = coming.shift(); if (!put) return nextPart(); put(); draw(); });
  scene.screenSpaceCameraController.minimumZoomDistance = FLOOR;
  scene.screenSpaceCameraController.maximumZoomDistance = 60_000_000;
  scene.screenSpaceCameraController.enableTilt = false;
  const light = isLight(), dots = globalThis.devicePixelRatio || 1, SHARP = Math.min(dots, 2), TILES = light ? 30 : scene.globe.tileCacheSize;
  // LIGHT-1: on a phone, coarser tiles, no air glow, and 30 pictures a second.
  if (light) { scene.globe.maximumScreenSpaceError = 3; scene.globe.showGroundAtmosphere = false; scene.msaaSamples = 1; widget.targetFrameRate = 30; }
  // WORLD-SHARP-1: the engine asks for hard squares when it draws fewer points than the screen has.
  widget.canvas.style.imageRendering = "auto"; if (light) scene.postProcessStages.fxaa.enabled = true;
  // A still Earth is drawn with every point; one that moves with fewer, and with fewer again where that is still slow.
  let easy = Math.min(SHARP, light ? 1.5 : 2), slow = 0, scale = SHARP;
  const sharpen = next => { if (next === scale || widget.isDestroyed()) return; scale = next; widget.resolutionScale = next; widget.resize(); widget.canvas.style.imageRendering = "auto"; draw(); };
  const paced = elapsed => { if (scale !== easy || elapsed <= 0) return; slow = elapsed > (light ? 45 : 30) ? slow + 1 : Math.max(0, slow - 2); if (slow > 40 && easy > 1) { slow = 0; easy = Math.max(1, easy - 0.35); sharpen(easy); } };
  camera.moveStart.addEventListener(() => sharpen(easy)); camera.moveEnd.addEventListener(() => sharpen(SHARP));
  widget.resolutionScale = SHARP;
  // EARTH-1: NASA's Blue Marble where it is day at the moment shown, and its
  // Black Marble, with the lights of the cities, where it is night.
  const earth = (name, maximumLevel, options) => { const layer = new C.ImageryLayer(new C.UrlTemplateImageryProvider({
    url: `${EARTH}${name}/{z}/{y}_{x}.webp`, tilingScheme: new C.GeographicTilingScheme(), tileWidth: 512, tileHeight: 512, maximumLevel,
  }), options); widget.imageryLayers.add(layer); return layer; };
  earth("day", 3, DAYLIGHT);
  // Cesium shows the night side at three tenths of its light; this gives it back.
  const night = earth("night", 3, { dayAlpha: 0, nightAlpha: 1, brightness: NIGHT, gamma: 1.05 });
  // WORLD-LOOK-1: nearer than halfway home it lights the night like the day, and then three times too much came back:
  // a city turned into a white screen wherever no close-up covers it. Now it stays as bright as it is from afar, and
  // where this picture is only a blur and no close-up has come, it steps back.
  scene.preUpdate.addEventListener(() => { night.brightness = nightLight(C.Cartesian3.magnitude(camera.positionWC), scene.globe.lightingFadeOutDistance, scene.globe.lightingFadeInDistance) * (came ? 1 : 1 - 0.6 * nightly()); });
  // Drawn with the solid things, straight after the ground: among the
  // translucent ones every glow would leave a dark hole in the clouds.
  const sky = new C.EllipsoidSurfaceAppearance({ aboveGround: true, flat: true, translucent: false,
    renderState: { depthTest: { enabled: true }, blending: C.BlendingState.ALPHA_BLEND, cull: { enabled: true, face: C.CullFace.BACK } },
    material: new C.Material({ translucent: false, fabric: { type: "AthenaSky", uniforms: { sky: C.Material.DefaultImageId, near: 1 }, source: SKY } }) });
  // Under the coast lines and the marks, so a cloud never hides an event.
  const clouds = scene.primitives.add(new C.Primitive({ asynchronous: false, allowPicking: false, appearance: sky,
    geometryInstances: new C.GeometryInstance({ geometry: new C.RectangleGeometry({ rectangle: C.Rectangle.MAX_VALUE, height: 3000, granularity: COARSE, vertexFormat: C.EllipsoidSurfaceAppearance.VERTEX_FORMAT }) }) }));
  // Not before there is an Earth under them: on a slow PC they came first.
  let cover = null, covered = false, ground = false, most = 0;
  scene.globe.tileLoadProgressEvent.addEventListener(left => { most = Math.max(most, left); if (most && !left && !ground) { ground = true; scene.requestRender(); } });
  scene.preUpdate.addEventListener(() => {
    const near = Math.min(1, Math.max(0, (camera.positionCartographic.height - 3_000_000) / 6_000_000));
    clouds.show = ground && covered && cover !== false && near > 0; sky.material.uniforms.near = near;
  });
  let still = null;
  /** Clouds of this hour in place of the still picture; null brings that back,
   *  false shows none. A cover is one byte a place, north up, from 180 degrees west. */
  async function setClouds(next) {
    cover = next; draw(); if (next === false) return;
    still ??= fetch(`${EARTH}sky.webp`).then(answer => { if (!answer.ok) throw new Error("No clouds."); return answer.blob(); });
    let source; try { source = await still; } catch (error) { still = null; throw error; }
    if (next) {
      const { width, height } = next, small = await createImageBitmap(source, { resizeWidth: width, resizeHeight: height });
      const canvas = document.createElement("canvas"); Object.assign(canvas, { width, height });
      const c = canvas.getContext("2d", { willReadFrequently: true }); c.drawImage(small, 0, 0); small.close();
      // Red is cloud, green is water: only the clouds change.
      const all = c.getImageData(0, 0, width, height); for (let i = 0; i < next.data.length; i++) all.data[i * 4] = next.data[i]; source = all;
    }
    // Unpacked beside the page: unpacked here, the still picture held everything up for a fifth of a second.
    source = await createImageBitmap(source, { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
    if (cover !== next || widget.isDestroyed()) return source.close();
    // Smaller copies for afar: without them thin clouds break up into dots.
    const texture = new C.Texture({ context: scene.context, source, sampler: new C.Sampler({ wrapS: C.TextureWrap.REPEAT, minificationFilter: C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR, maximumAnisotropy: 8 }) });
    texture.generateMipmap(); source.close(); sky.material.uniforms.sky = texture; covered = true; draw();
  }
  void setClouds(null).catch(() => {});
  let pictures = null;

  // Points closer than a fifth of a degree add weight, not detail, at the
  // heights this view allows.
  const thin = path => path.filter((p, i) => {
    if (i === 0 || i === path.length - 1) { path.last = p; return true; }
    if (Math.hypot(p[0] - path.last[0], p[1] - path.last[1]) < 0.2) return false;
    path.last = p; return true;
  });
  const lines = (paths, css, alpha, width) => {
    const instances = paths.map(thin).filter(path => path.length > 1).map(path => new C.GeometryInstance({
      geometry: new C.PolylineGeometry({ positions: path.map(([lon, lat]) => at(lat, lon, 6000)), width, arcType: C.ArcType.NONE, vertexFormat: C.PolylineMaterialAppearance.VERTEX_FORMAT }),
    }));
    return scene.primitives.add(new C.Primitive({ geometryInstances: instances, asynchronous: false, allowPicking: false, appearance: new C.PolylineMaterialAppearance({ translucent: true, material: C.Material.fromType("Color", { color: color(css, alpha) }) }) }));
  };
  const drawn = [lines(outlines.coast, "#8fdcff", 0.2, 1.2), lines(outlines.border, "#e8cf9a", 0.26, 1)];
  // The bundled outlines are a few kilometres coarse: right from space, wrong
  // against a close-up picture of the same shore.
  scene.preUpdate.addEventListener(() => {
    const show = !pictures || camera.positionCartographic.height > 700_000;
    for (const line of [...drawn, ...marks.get("shade") ?? []]) line.show = show;
  });

  const marks = new Map(), sprites = new Map(), entities = new Map(), signs = new Map();
  const sprite = (layer, kind) => {
    const key = `${layer}:${kind}`;
    if (!sprites.has(key)) sprites.set(key, kind === "arrow" ? arrow(LAYER[layer].color) : glow(LAYER[layer].color, kind === "ring"));
    return sprites.get(key);
  };
  const drop = key => { const old = marks.get(key); if (old) { for (const part of [old].flat()) scene.primitives.remove(part); marks.delete(key); } };
  // A mark is flat and the Earth is round: the ground used to cut a bite out of
  // every glow. They are drawn whole, and only on this side of the horizon.
  const horizon = new C.EllipsoidalOccluder(C.Ellipsoid.WGS84);
  let looked = null;
  scene.preUpdate.addEventListener(() => {
    if (looked && C.Cartesian3.equalsEpsilon(looked, camera.positionWC, 0, 500)) return;
    looked = C.Cartesian3.clone(camera.positionWC); horizon.cameraPosition = looked;
    for (const [id, sign] of signs) if (id !== riding?.id) sign.show = horizon.isPointVisible(sign.position);
    // WORLD-NAME-1: the name of a station near the edge of the Earth was cut in half by the ground. It is drawn whole, and only on this side.
    for (const shell of shells.values()) for (const sat of shell.sats) if (sat.label && sat.point.show) sat.label.show = horizon.isPointVisible(sat.label.position);
  });

  function setEntities(layer, items) {
    drop(layer);
    for (const [id, e] of entities) if (e.layer === layer) { entities.delete(id); signs.delete(id); }
    const placed = items.filter(e => e.lat !== null);
    if (!placed.length) { draw(); return; }
    const plane = layer === "aircraft" || layer === "military";
    const group = scene.primitives.add(new C.BillboardCollection({ scene }));
    for (const e of placed) {
      entities.set(e.id, e);
      const kind = plane ? "arrow" : e.weight >= 0.7 ? "ring" : "glow";
      signs.set(e.id, group.add({
        id: e.id, position: at(e.lat, e.lon, plane ? e.alt + 3000 : 4000), image: sprite(layer, kind), imageId: `${layer}:${kind}`,
        scale: plane ? 0.5 : 0.28 + e.weight * 0.75, rotation: plane && e.heading !== null ? -C.Math.toRadians(e.heading) : 0, alignedAxis: plane ? C.Cartesian3.UNIT_Z : C.Cartesian3.ZERO,
        scaleByDistance: new C.NearFarScalar(1e6, 1.25, 2.2e7, 0.55), disableDepthTestDistance: Infinity,
      }));
    }
    marks.set(layer, group); looked = null; draw();
  }

  /** Many small marks, one for each entry. Fires glow by their strength; street
   *  cameras are plain dots with a dark rim, so a city full of them stays readable. */
  function setDots(layer, items) {
    drop(layer);
    for (const [id, e] of entities) if (e.layer === layer) { entities.delete(id); signs.delete(id); }
    if (items.length) {
      const fire = layer === "hotspots", group = scene.primitives.add(new C.PointPrimitiveCollection()), near = fire ? new C.NearFarScalar(1.5e6, 2.4, 1.6e7, 0.8) : new C.NearFarScalar(4e4, 1.4, 1e6, 0.5);
      const base = color(LAYER[layer].color, fire ? 0.85 : 1), hot = color("#ffd08a"), rim = fire ? color("#ff3d0a", 0.35) : color("#04121c", 0.9);
      for (const e of items) {
        entities.set(e.id, e);
        const strong = fire ? Math.max(0, (e.weight - 0.25) / 0.35) : 0;
        group.add({ id: e.id, position: at(e.lat, e.lon, fire ? 5000 : 60), pixelSize: fire ? 1.6 + strong * 4 : 8, color: strong > 0.6 ? hot : base, outlineColor: rim, outlineWidth: fire ? strong * 3 : 2, scaleByDistance: near });
      }
      marks.set(layer, group);
    }
    draw();
  }

  /** Cables and pipelines. The picked one is wide and bright. */
  const lineSets = new Map();
  function setLines(layer, items, picked = null) {
    let set = lineSets.get(layer);
    if (set?.items !== items) {
      drop(layer); lineSets.delete(layer);
      for (const [id, e] of entities) if (e.layer === layer) entities.delete(id);
      if (!items.length) { draw(); return; }
      const group = scene.primitives.add(new C.PolylineCollection()), kinds = new Map();
      set = { items, byId: new Map(), picked: null };
      for (const e of items) {
        entities.set(e.id, e);
        const css = lineColor(e), plain = kinds.get(css) ?? C.Material.fromType("Color", { color: color(css, 0.62) }); kinds.set(css, plain);
        // A long straight stretch would cut through the round Earth.
        set.byId.set(e.id, { plain, css, lines: e.lines.map(line => group.add({ id: e.id, width: 1.6, material: plain,
          positions: stepped(line).map(([lon, lat]) => at(lat, lon, LINE_HEIGHT)) })) });
      }
      lineSets.set(layer, set); marks.set(layer, group);
    }
    if (set.picked !== picked) {
      const paint = (id, width, material) => { for (const line of set.byId.get(id)?.lines ?? []) { line.width = width; line.material = material; } };
      const before = set.byId.get(set.picked), next = set.byId.get(picked);
      if (before) paint(set.picked, 1.6, before.plain);
      if (next) paint(picked, 9, C.Material.fromType("PolylineGlow", { color: C.Color.lerp(color(next.css), C.Color.WHITE, 0.45, new C.Color()), glowPower: 0.3 }));
      set.picked = picked;
    }
    draw();
  }

  /** A colour for each country, as a picture over the whole Earth. */
  function setCountries(painted) {
    drop("countries");
    if (painted?.length) {
      const wide = light || host.clientWidth < 700 ? 2048 : 4096, canvas = document.createElement("canvas");
      canvas.width = wide; canvas.height = wide / 2;
      const c = canvas.getContext("2d"), scale = wide / 360;
      for (const { css, polygons } of painted) {
        c.fillStyle = css; c.beginPath();
        // A shape that crosses 180 degrees is drawn once on either side.
        for (const shift of [-360, 0, 360]) for (const ring of polygons.flat()) ring.points.forEach(([lon, lat], i) => c[i ? "lineTo" : "moveTo"]((lon + shift + 180) * scale, (90 - lat) * scale));
        c.fill("evenodd");
      }
      const material = new C.Material({ fabric: { type: "AthenaCountries", uniforms: { image: C.Material.DefaultImageId }, source: "czm_material czm_getMaterial(czm_materialInput m){czm_material r=czm_getDefaultMaterial(m);vec4 c=texture(image,m.st);r.diffuse=c.rgb;r.alpha=c.a*.38;return r;}" }, translucent: true });
      material.uniforms.image = canvas;
      marks.set("countries", scene.primitives.add(new C.Primitive({ asynchronous: false, allowPicking: false,
        geometryInstances: new C.GeometryInstance({ geometry: new C.RectangleGeometry({ rectangle: C.Rectangle.MAX_VALUE, height: 6000, granularity: COARSE, vertexFormat: C.EllipsoidSurfaceAppearance.VERTEX_FORMAT }) }),
        appearance: new C.EllipsoidSurfaceAppearance({ flat: true, aboveGround: true, translucent: true, material }) })));
    }
    draw();
  }

  function setGps(cells) {
    drop("gps");
    for (const [id, e] of entities) if (e.layer === "gps") entities.delete(id);
    if (cells.length) {
      for (const cell of cells) entities.set(cell.id, cell);
      marks.set("gps", [["#ff3d6e", c => c.high], ["#ffb454", c => !c.high]].map(([css, wanted]) => [css, cells.filter(wanted)]).filter(([, group]) => group.length)
        .map(([css, group]) => scene.primitives.add(new C.Primitive({ asynchronous: false,
          geometryInstances: group.map(cell => new C.GeometryInstance({ id: cell.id,
            geometry: new C.RectangleGeometry({ rectangle: C.Rectangle.fromDegrees(cell.west, cell.south, cell.west + 2, cell.south + 2), height: 9000, vertexFormat: C.EllipsoidSurfaceAppearance.VERTEX_FORMAT }) })),
          appearance: new C.EllipsoidSurfaceAppearance({ aboveGround: true, flat: true, translucent: true, material: C.Material.fromType("Color", { color: color(css, 0.4) }) }) }))));
    }
    draw();
  }

  function setAurora(aurora) {
    drop("aurora");
    if (aurora?.cells.length) {
      const canvas = document.createElement("canvas");
      canvas.width = 360; canvas.height = 181;
      const c = canvas.getContext("2d"), glow = c.createImageData(360, 181);
      softened(aurora.cells).forEach((chance, i) => {
        const strength = Math.min(1, chance / 70);
        glow.data.set([70 + 90 * strength, 245 - 10 * strength, 150 + 50 * strength, 255 * 0.72 * Math.min(1, strength * 1.6) ** 0.8], i * 4);
      });
      c.putImageData(glow, 0, 0);
      // Cesium keeps the first material of a type and copies it for the next one.
      // A canvas in it cannot be copied, so the picture goes in afterwards.
      const material = new C.Material({ fabric: { type: "AthenaAurora", uniforms: { image: C.Material.DefaultImageId }, source: AURORA }, translucent: true });
      material.uniforms.image = canvas;
      marks.set("aurora", scene.primitives.add(new C.Primitive({ asynchronous: false, allowPicking: false,
        geometryInstances: new C.GeometryInstance({ geometry: new C.RectangleGeometry({ rectangle: C.Rectangle.MAX_VALUE, height: 110_000, vertexFormat: C.EllipsoidSurfaceAppearance.VERTEX_FORMAT }) }),
        // Marked translucent by hand: Cesium takes an image for opaque, and an
        // opaque sky hides every border, aircraft and GPS cell below it.
        appearance: new C.EllipsoidSurfaceAppearance({ flat: true, translucent: true, material }) })));
    }
    draw();
  }

  /** Real satellite pictures under a low camera. `fetchTile` answers with JPEG
   *  bytes from the native side; this page has no network of its own. */
  let source = [null, null], wide = false, tone = null;
  const overhead = new C.Cartesian3();
  // By night the lights of the cities show from afar, the ground from close by.
  const nightly = () => Math.min(1, Math.max(0, (1_100_000 - camera.positionCartographic.height) / 700_000));
  // They begin at a height that differs over the view, so from there on they
  // covered half of it and ended in a hard square. Seen from straight above they
  // come in softly once they cover all of it, and once they are there.
  let shown = 0, since = 0, last = 0, came = false;
  scene.globe.tileLoadProgressEvent.addEventListener(left => { if (!left && pictures && shown < 1) draw(); });
  function arrive() {
    const now = performance.now(), tiles = scene.globe._surface?._tilesToRender ?? [], whole = wide || camera.pitch > -1.3 || tiles.length > 0 && tiles.every(tile => tile.level >= 5);
    if (!whole) since = 0; else if (!since) { since = now; setTimeout(draw, 5100); }
    const goal = whole && (shown > 0 || scene.globe.tilesLoaded || now - since > 5000) ? 1 : 0;
    if (goal !== shown) { shown = Math.min(1, Math.max(0, shown + Math.sign(goal - shown) * Math.min(100, now - last) / 500)); draw(); }
    last = now; pictures.alpha = shown;
  }
  scene.preUpdate.addEventListener(() => {
    if (!pictures) return;
    arrive();
    // This close Cesium lights the night side like the day. A little darker, the
    // ground stays readable and still looks like night.
    const dark = Math.min(1, Math.max(0, -5 * C.Cartesian3.dot(C.Cartesian3.normalize(camera.positionWC, overhead), scene.context.uniformState.sunDirectionWC)));
    const near = nightly();
    // Seen from afar they match the big Earth; close by they may be clearer.
    pictures.nightAlpha = near; pictures.gamma = DAYLIGHT.gamma + 0.3 * near; pictures.brightness = DAYLIGHT.brightness * (1 - 0.35 * dark);
  });
  function setImagery(fetchTile, report) {
    source = [fetchTile, report];
    if (pictures) { widget.imageryLayers.remove(pictures, true); pictures = null; }
    scene.screenSpaceCameraController.minimumZoomDistance = fetchTile ? PICTURE_FLOOR : FLOOR;
    if (fetchTile) {
      let active = 0, rest = 0;
      const scheme = new C.WebMercatorTilingScheme();
      const provider = {
        tilingScheme: scheme, rectangle: scheme.rectangle, tileWidth: 256, tileHeight: 256, minimumLevel: 0, maximumLevel: 14, hasAlphaChannel: true,
        errorEvent: new C.Event(), credit: undefined, proxy: undefined, tileDiscardPolicy: undefined, getTileCredits: () => undefined, pickFeatures: () => undefined,
        requestImage(x, y, level) {
          // Undefined asks Cesium to try again on a later frame.
          if (active >= 6 || performance.now() < rest) { setTimeout(draw, 400); return undefined; }
          active++;
          return fetchTile(level, x, y).then(async bytes => {
            // On Windows the bytes arrive as a plain list of numbers, which a Blob would write out as text.
            const picture = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: "image/jpeg" })), canvas = document.createElement("canvas");
            canvas.width = canvas.height = 256;
            const c = canvas.getContext("2d", { willReadFrequently: true }); c.drawImage(picture, 0, 0, 256, 256); picture.close();
            // In the colours of the Earth around them; without the map they stay as they are.
            const maps = await (tone ??= toneMaps()).catch(() => null);
            if (maps) { const square = c.getImageData(0, 0, 256, 256); toneTile(square.data, level, x, y, maps.tone, maps.open); c.putImageData(square, 0, 0); }
            came = true; report(""); return canvas;
          }).catch(error => { rest = performance.now() + 15_000; came = false; report(String(error?.message ?? error)); throw error; }).finally(() => { active--; draw(); });
        },
      };
      pictures = new C.ImageryLayer(provider, { minimumTerrainLevel: wide ? 0 : 5, ...DAYLIGHT, alpha: 0, nightAlpha: nightly() });
      shown = since = 0; widget.imageryLayers.add(pictures);
    }
    draw();
  }

  /** Light up one country: a gold wash and a bright edge. null clears it. */
  function shade(polygons) {
    drop("shade");
    if (polygons?.length) {
      const flat = points => C.Cartesian3.fromDegreesArray(points.flat()), pieces = [];
      const rings = polygons.flat().filter(ring => ring.points.length > 3);
      // A shape round the pole has no inside that can be filled; its edge still shows.
      const fills = polygons.filter(p => p.length && p.every(ring => ring.east - ring.west < 300) && p[0].points.length > 3).map(([outer, ...holes]) => new C.GeometryInstance({
        geometry: new C.PolygonGeometry({ height: 5000, granularity: C.Math.toRadians(2), vertexFormat: C.EllipsoidSurfaceAppearance.VERTEX_FORMAT,
          polygonHierarchy: new C.PolygonHierarchy(flat(outer.points.slice(0, -1)), holes.filter(h => h.points.length > 3).map(h => new C.PolygonHierarchy(flat(h.points.slice(0, -1))))) }) }));
      if (fills.length) pieces.push(new C.Primitive({ asynchronous: false, allowPicking: false, geometryInstances: fills,
        appearance: new C.EllipsoidSurfaceAppearance({ aboveGround: true, flat: true, translucent: true, material: C.Material.fromType("Color", { color: color("#e6b85c", 0.2) }) }) }));
      pieces.push(new C.Primitive({ asynchronous: false, allowPicking: false,
        geometryInstances: rings.map(ring => new C.GeometryInstance({ geometry: new C.PolylineGeometry({ positions: ring.points.map(([lon, lat]) => at(lat, lon, 8000)), width: 5, arcType: C.ArcType.NONE, vertexFormat: C.PolylineMaterialAppearance.VERTEX_FORMAT }) })),
        appearance: new C.PolylineMaterialAppearance({ translucent: true, material: C.Material.fromType("PolylineGlow", { color: color("#ffdf9a", 1), glowPower: 0.28 }) }) }));
      marks.set("shade", pieces.map(piece => scene.primitives.add(piece)));
    }
    draw();
  }

  // Satellites: SGP4 from the feed's own elements. A large shell is spread
  // over frames so a full pass never blocks the page.
  const shells = new Map();
  let clockMs = Date.now();
  function place(sat, ms, result) {
    const date = new Date(ms), state = propagate(sat.rec, date), p = state?.position;
    if (!p || !Number.isFinite(p.x)) return null;
    const f = eciToEcf(p, gstime(date));
    return C.Cartesian3.fromElements(f.x * 1000, f.y * 1000, f.z * 1000, result);
  }
  function setSatellites(layer, orbits) {
    drop(layer); shells.delete(layer); showOrbit(null);
    if (!orbits.length) { draw(); return 0; }
    const small = orbits.length < 100, group = scene.primitives.add(new C.PointPrimitiveCollection());
    const labels = small ? scene.primitives.add(new C.LabelCollection({ scene })) : null;
    const sats = [];
    for (const omm of orbits) {
      let rec; try { rec = json2satrec(omm); } catch { continue; }
      const sat = { rec, omm }, position = rec.error ? null : place(sat, clockMs);
      if (!position) continue;
      const id = `${layer}:${omm.NORAD_CAT_ID}`, main = small && /^(ISS \(ZARYA\)|CSS \(TIANHE\))$/.test(omm.OBJECT_NAME);
      sat.id = id;
      sat.point = group.add({ id, position, pixelSize: main ? 9 : small ? 5 : 1.8, color: color(LAYER[layer].color, small ? 1 : 0.8), outlineColor: color("#fff"), outlineWidth: main ? 2 : 0 });
      if (main) sat.label = labels.add({ id, position, text: omm.OBJECT_NAME.startsWith("ISS") ? "ISS" : "Tiangong", font: "600 14px 'DM Sans', sans-serif", fillColor: color("#f3e3bd"), outlineColor: color("#050b14"), outlineWidth: 4, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(12, -10), disableDepthTestDistance: Infinity });
      sats.push(sat);
    }
    const shell = { sats, next: 0, due: 0 };
    shells.set(layer, shell);
    marks.set(layer, labels ? [group, labels] : group);
    draw();
    return sats.length;
  }
  const scratch = new C.Cartesian3();
  /** Moves what the clock has made due, some in each picture. @returns whether anything moved */
  function stepShells(count = 1500) {
    let moved = false;
    for (const shell of shells.values()) {
      for (let n = Math.min(count, shell.due); n > 0; n--) { shell.due--; moved = true;
        const sat = shell.sats[shell.next = (shell.next + 1) % shell.sats.length], p = place(sat, clockMs, scratch);
        sat.point.show = !!p;
        if (p) { sat.point.position = p; if (sat.label) { sat.label.position = p; sat.label.show = !looked || horizon.isPointVisible(p); } }
      }
    }
    return moved;
  }
  let orbitLine = null;
  function showOrbit(id) {
    if (orbitLine) { scene.primitives.remove(orbitLine); orbitLine = null; }
    const sat = [...shells.values()].flatMap(s => s.sats).find(s => s.id === id);
    if (!sat) return;
    const minutes = (2 * Math.PI) / sat.rec.no, positions = [];
    // Held in the Earth's frame at this instant, so the ring closes.
    const turn = gstime(new Date(clockMs));
    for (let i = 0; i <= 120; i++) {
      const p = propagate(sat.rec, new Date(clockMs + (i / 120) * minutes * 60_000))?.position;
      if (p) { const f = eciToEcf(p, turn); positions.push(new C.Cartesian3(f.x * 1000, f.y * 1000, f.z * 1000)); }
    }
    orbitLine = scene.primitives.add(new C.PolylineCollection());
    orbitLine.add({ positions, width: 2, material: C.Material.fromType("PolylineGlow", { color: color("#c5a66b", 0.9), glowPower: 0.25 }) });
    draw();
  }
  function satellite(id) {
    const sat = [...shells.values()].flatMap(s => s.sats).find(s => s.id === id), p = sat && place(sat, clockMs);
    if (!p) return null;
    const g = C.Cartographic.fromCartesian(p);
    return { name: sat.omm.OBJECT_NAME, epoch: Date.parse(`${sat.omm.EPOCH}Z`), lat: C.Math.toDegrees(g.latitude), lon: C.Math.toDegrees(g.longitude), alt: g.height };
  }

  // ── Riding along ─────────────────────────────────────────────────
  /** Where a satellite or aircraft is at this moment, and which way it goes. */
  function whereabouts(id, last = null) {
    const sat = [...shells.values()].flatMap(s => s.sats).find(s => s.id === id);
    let p, next, speed, time = null;
    if (sat) {
      p = place(sat, clockMs); next = place(sat, clockMs + 1000);
      const v = propagate(sat.rec, new Date(clockMs))?.velocity;
      if (!p || !next || !v) return null;
      speed = Math.hypot(v.x, v.y, v.z) * 1000;
    } else {
      const e = entities.get(id) ?? last;
      if (!e || !Number.isFinite(e.heading) || !Number.isFinite(e.speed)) return null;
      const here = ahead(e, clockMs), on = ahead({ ...e, ...here, speed: Math.max(e.speed, 50), time: 0 }, 1000);
      p = at(here.lat, here.lon, e.alt); next = at(on.lat, on.lon, e.alt); ({ speed, time } = e); last = e;
    }
    const g = C.Cartographic.fromCartesian(p);
    return { p, next, speed, time, entity: last, lat: C.Math.toDegrees(g.latitude), lon: C.Math.toDegrees(g.longitude), alt: g.height };
  }
  let riding = null;
  const V = C.Cartesian3, mix = (a, b, t) => V.lerp(a, b, t, new V()), unit = v => V.normalize(v, new V());
  function ride(id, mode) {
    if (riding) {
      riding = null; looked = null; scene.screenSpaceCameraController.enableInputs = true;
    }
    // From orbit the eye reaches a whole continent, so the pictures cover all
    // of it instead of ending in steps halfway to the horizon.
    const all = !!mode && !entities.has(id);
    if (all !== wide) { wide = all; setImagery(...source); }
    if (!mode) return;
    camera.cancelFlight();
    riding = { id, mode, from: { p: V.clone(camera.positionWC), d: V.clone(camera.directionWC), u: V.clone(camera.upWC) }, began: 0, seen: null, entity: null }; wake();
    // The camera belongs to the ride until the owner ends it.
    scene.screenSpaceCameraController.enableInputs = false; held = true;
  }
  /** Look straight down again from where the ride ended. */
  function level() {
    const g = camera.positionCartographic;
    camera.setView({ destination: at(C.Math.toDegrees(g.latitude), C.Math.toDegrees(g.longitude), Math.max(g.height, pictures ? 200_000 : 1_500_000)) }); draw();
  }
  function stepRide(now) {
    const w = whereabouts(riding.id, riding.entity);
    if (!w) return;
    riding.began ||= now;
    // A new report rarely agrees with the estimate; ease over the difference.
    if (w.entity !== riding.entity) { riding.gap = riding.seen && V.distance(riding.seen, w.p) < 20_000 ? V.subtract(riding.seen, w.p, new V()) : new V(); riding.gapAt = now; }
    riding.entity = w.entity;
    const p = riding.gap ? V.add(w.p, V.multiplyByScalar(riding.gap, Math.exp((riding.gapAt - now) / 1200), new V()), new V()) : w.p;
    riding.seen = p;
    const up = unit(p), along = V.subtract(w.next, w.p, new V());
    V.subtract(along, V.multiplyByScalar(up, V.dot(along, up), new V()), along); V.normalize(along, along);
    const add = (base, a, x, b, y) => V.add(base, V.add(V.multiplyByScalar(a, x, new V()), V.multiplyByScalar(b, y, new V()), new V()), new V());
    let eye, gaze;
    if (riding.mode === "cockpit") {
      // Aim a little under the horizon, which sinks as height grows.
      const dip = Math.acos(6_371_000 / (6_371_000 + Math.max(300, w.alt))) + 0.07;
      eye = add(p, up, Math.max(40, 300 - w.alt), along, 60); gaze = add(new V(), along, Math.cos(dip), up, -Math.sin(dip));
    } else {
      const back = w.entity ? 9000 : 900_000;
      eye = add(p, along, -back, up, back * 0.55); gaze = unit(V.subtract(p, eye, new V()));
    }
    const t = motion() ? Math.min(1, (now - riding.began) / 2600) : 1, ease = t * t * (3 - 2 * t), { from } = riding;
    if (t < 1) {
      // Swing round the Earth, never through it.
      const reach = V.magnitude(from.p) + (V.magnitude(eye) - V.magnitude(from.p)) * ease;
      eye = V.multiplyByScalar(unit(mix(unit(from.p), unit(eye), ease)), reach, new V()); gaze = unit(mix(from.d, gaze, ease));
    }
    const top = t < 1 ? mix(from.u, up, ease) : up;
    V.subtract(top, V.multiplyByScalar(gaze, V.dot(top, gaze), new V()), top); V.normalize(top, top);
    camera.setView({ destination: eye, orientation: { direction: gaze, up: top } });
    const sign = signs.get(riding.id);
    if (sign) { sign.position = p; sign.show = riding.mode !== "cockpit"; }
    const sat = [...shells.values()].flatMap(s => s.sats).find(s => s.id === riding.id);
    if (sat) { sat.point.position = p; sat.point.show = riding.mode !== "cockpit"; if (sat.label) { sat.label.position = p; sat.label.show = sat.point.show; } }
    draw();
  }

  // ── Wind ─────────────────────────────────────────────────────────
  let streams = null;
  function setWind(field) {
    if (!field) { streams?.show(null); return true; }
    streams ??= createStreams(host, { count: light ? 600 : host.clientWidth < 700 ? 1300 : 3200 });
    streams?.show(field);
    return !!streams;
  }
  const relative = new C.Matrix4(), matrix = new Float32Array(16), eyeUnit = new C.Cartesian3();
  /** The camera as the wind needs it. Positions are sent relative to the eye,
   *  because 32-bit numbers jitter by metres when counted from the Earth's centre. */
  function sight() {
    C.Matrix4.setTranslation(camera.viewMatrix, C.Cartesian3.ZERO, relative);
    C.Matrix4.multiply(camera.frustum.projectionMatrix, relative, relative);
    matrix.set(relative);
    const p = camera.positionWC, height = camera.positionCartographic.height, horizon = Math.acos(6_371_000 / (6_371_000 + Math.max(1000, height)));
    C.Cartesian3.normalize(p, eyeUnit);
    const tall = 2 * Math.tan((camera.frustum.fovy ?? 1) / 2), wide = Math.max(1, camera.frustum.aspectRatio ?? 1);
    return { matrix, eye: [p.x, p.y, p.z], centre: [eyeUnit.x, eyeUnit.y, eyeUnit.z],
      reach: riding ? horizon : Math.min(horizon, Math.asin(Math.min(1, tall * wide * 0.6 * height / 6_371_000)) || horizon),
      scale: tall * height / Math.max(1, scene.canvas.clientHeight) };
  }

  /** The paths of storms, brightest where they are now. */
  function setTracks(storms) {
    drop("tracks");
    if (storms.length) {
      const lines = scene.primitives.add(new C.PolylineCollection()), labels = scene.primitives.add(new C.LabelCollection({ scene }));
      for (const storm of storms) {
        const now = storm.track.at(-1);
        if (storm.track.length > 1) lines.add({ positions: C.Cartesian3.fromDegreesArrayHeights(storm.track.flatMap(p => [p.lon, p.lat, 12_000])), width: 6, material: C.Material.fromType("PolylineGlow", { color: color("#ffb86b", 0.9), glowPower: 0.22, taperPower: 1 }) });
        labels.add({ id: storm.id, position: at(now.lat, now.lon, 12_000), text: storm.title, font: "600 13px 'DM Sans', sans-serif", fillColor: color("#ffd9a8"), outlineColor: color("#050b14"), outlineWidth: 4, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(14, -10), translucencyByDistance: new C.NearFarScalar(9e6, 1, 1.6e7, 0) });
      }
      marks.set("tracks", [lines, labels]);
    }
    draw();
  }

  let lens = null, lensLook = 0;
  /** "natural", "night" or "thermal". */
  function setLook(look) {
    lensLook = { night: 1, thermal: 2 }[look] ?? 0;
    if (lensLook) lens ??= scene.postProcessStages.add(new C.PostProcessStage({ fragmentShader: LOOK, uniforms: { look: () => lensLook } }));
    if (lens) lens.enabled = !!lensLook;
    draw();
  }

  // Cesium's own picking misses lines this thin, so the nearest one is measured,
  // at the height they are drawn.
  const raised = new C.Ellipsoid(6_378_137 + LINE_HEIGHT, 6_378_137 + LINE_HEIGHT, 6_356_752 + LINE_HEIGHT);
  function lineAt(position) {
    const p = lineSets.size ? camera.pickEllipsoid(position, raised) : null;
    if (!p) return null;
    const g = C.Cartographic.fromCartesian(p, raised), pixel = 2 * Math.tan((camera.frustum.fovy ?? 1) / 2) * C.Cartesian3.distance(camera.positionWC, p) / Math.max(1, scene.canvas.clientHeight);
    return nearestLine([...lineSets.values()].flatMap(set => set.items), C.Math.toDegrees(g.longitude), C.Math.toDegrees(g.latitude), LINE_REACH * pixel / 111_195);
  }
  const handler = new C.ScreenSpaceEventHandler(scene.canvas);
  handler.setInputAction(({ position }) => {
    const hit = scene.pick(position, 12, 12);
    const id = typeof hit?.id === "string" ? hit.id : lineAt(position);
    if (id) { onPick(id, null); return; }
    const ground = camera.pickEllipsoid(position, scene.globe.ellipsoid), g = ground && C.Cartographic.fromCartesian(ground);
    onPick(null, g ? { lat: C.Math.toDegrees(g.latitude), lon: C.Math.toDegrees(g.longitude) } : null);
  }, C.ScreenSpaceEventType.LEFT_CLICK);
  let touched = 0;
  const touch = () => { touched = performance.now(); wake(); };
  for (const type of ["pointerdown", "wheel"]) scene.canvas.addEventListener(type, touch, { passive: true });

  let running = false, frame = 0, previous = 0, flying = false, held = false, later = 0, left = 0, turned = 0;
  // Somebody works in another window: satellites, wind, arriving maps and the engine's own loop would go
  // on drawing for nobody. So she looks once a second whether anything new has to be shown, and no more.
  // A flight, a ride, her story of the world and a hand on the globe go on as they were, and maps
  // that are still on their way may arrive first.
  const unseen = now => {
    if (document.hasFocus() || flying || riding || busy() || now - touched < 3000) { left = now; return false; }
    return now - left > (scene.globe.tilesLoaded ? 3000 : 20_000);
  };
  const wake = () => { if (!later) return; clearTimeout(later); later = 0; widget.useDefaultRenderLoop = true; previous = 0; draw(); frame = requestAnimationFrame(tick); };
  function tick(now) {
    frame = 0;
    if (!running) return;
    if (unseen(now)) {
      widget.useDefaultRenderLoop = false; left = now - 20_001; onFrame?.(now); widget.render();
      later = setTimeout(() => { later = 0; tick(performance.now()); }, 1000); return;
    }
    if (!widget.useDefaultRenderLoop) { widget.useDefaultRenderLoop = true; previous = 0; }
    const elapsed = Math.min(100, now - (previous || now)); previous = now; paced(elapsed);
    if (stepShells()) draw();
    if (riding) stepRide(now);
    // The idle world turns slowly, a quarter of a point in a picture: thirty a second are as smooth as all a
    // fast screen could show, for a fifth of the work. A touch, a flight or a chosen place stops it.
    if (motion() && !flying && !held && now - touched > 8000) { turned += elapsed; if (turned > 30) { camera.rotate(C.Cartesian3.UNIT_Z, -turned * 0.00002); turned = 0; draw(); } }
    onFrame?.(now);
    if (streams?.on) streams.frame(sight(), elapsed / 1000, { moving: motion(), look: lensLook });
    frame = requestAnimationFrame(tick);
  }
  // A long way is flown high, a short hop stays low.
  const travel = (lat, lon) => { const g = camera.positionCartographic; return Math.max(g.height, 1.4 * C.Cartesian3.distance(at(C.Math.toDegrees(g.latitude), C.Math.toDegrees(g.longitude)), at(lat, lon))); };
  const overlay = new C.Cartesian2(), normal = new C.Cartesian3(), toCamera = new C.Cartesian3();

  return {
    setEntities, setDots, setLines, setCountries, setGps, setAurora, setSatellites, setImagery, setWind, setTracks, setLook, setClouds, shade, showOrbit, satellite, ride, level, whereabouts,
    entity: id => entities.get(id) ?? null,
    /** Move the sun, the shadow line and every satellite to this moment. */
    setTime(ms, jump = false) {
      clockMs = ms; clock.currentTime = C.JulianDate.fromDate(new Date(ms));
      for (const shell of shells.values()) shell.due = shell.sats.length;
      if (jump) stepShells(Infinity);
      draw();
    },
    flyTo({ lat, lon, height = 4_200_000 }) {
      held = true;
      const seconds = motion() ? 2.6 : 0;
      return new Promise(resolve => {
        const done = () => { flying = false; draw(); resolve(); };
        if (!seconds) { camera.setView({ destination: at(lat, lon, height) }); done(); return; }
        flying = true; wake();
        camera.flyTo({ destination: at(lat, lon, height), duration: seconds, maximumHeight: Math.max(height, Math.min(11_000_000, travel(lat, lon))), easingFunction: C.EasingFunction.CUBIC_IN_OUT, complete: done, cancel: done });
      });
    },
    stopFlight() { camera.cancelFlight(); },
    /** Closer or farther over the same place, for "zoom out". */
    step(closer, far = false) {
      const { lat, lon, height } = this.centre(), by = far ? 5 : 2.4;
      if (!closer && height >= FAR * 0.97) return "widest";
      return this.flyTo({ lat, lon, height: closer ? Math.max(scene.screenSpaceCameraController.minimumZoomDistance * 1.5, height / by) : Math.min(FAR, height * by) });
    },
    /** Turn or approach with the keyboard, slower when close to the ground. */
    nudge(x, y, closer) {
      const height = camera.positionCartographic.height, turn = Math.min(0.12, height / 60_000_000);
      camera.cancelFlight(); touch();
      if (x) camera.rotateRight(-x * turn); if (y) camera.rotateUp(-y * turn);
      if (closer > 0) camera.zoomIn(height * 0.25); else if (closer < 0 && height < FAR * 1.5) camera.zoomOut(height * 0.33);
      draw();
    },
    home(lon = 0) { held = false; camera.cancelFlight(); camera.setView({ destination: at(18, lon, host.clientWidth > host.clientHeight ? WIDE : FAR) }); draw(); },
    release() { held = false; },
    /** Stand still, until something else is asked for. */
    hold() { camera.cancelFlight(); held = true; },
    centre() {
      const g = camera.positionCartographic;
      return { lat: C.Math.toDegrees(g.latitude), lon: C.Math.toDegrees(g.longitude), height: g.height };
    },
    /** Where a place is on screen, or null when it is behind the Earth. */
    screen(lat, lon, alt = 4000) {
      const p = at(lat, lon, alt);
      C.Cartesian3.normalize(p, normal); C.Cartesian3.subtract(camera.positionWC, p, toCamera);
      if (C.Cartesian3.dot(normal, toCamera) <= 0) return null;
      const w = C.SceneTransforms.worldToWindowCoordinates(scene, p, overlay);
      return w ? { x: w.x, y: w.y } : null;
    },
    start() { if (running) return; running = true; previous = 0; left = performance.now(); scene.globe.tileCacheSize = TILES; widget.resolutionScale = scale = SHARP; widget.useDefaultRenderLoop = true; widget.resize(); draw(); frame = requestAnimationFrame(tick); addEventListener("focus", wake); },
    stop() { running = false; cancelAnimationFrame(frame); clearTimeout(later); later = 0; removeEventListener("focus", wake); camera.cancelFlight(); widget.useDefaultRenderLoop = false; },
    /** Closed for a while: give back the graphics memory its pictures take. */
    rest() {
      if (running) return;
      widget.resolutionScale = .01; scene.globe.tileCacheSize = 0;
      scene.canvas.width = scene.canvas.height = 1;
      for (let i = 0; i < 3; i++) { scene.requestRender(); scene.render(); }
    },
    onLost(callback) { scene.renderError.addEventListener(() => callback()); scene.canvas.addEventListener("webglcontextlost", () => callback()); },
    ready: () => scene.globe.tilesLoaded,
    draw,
  };
}
