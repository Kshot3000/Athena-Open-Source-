/**
 * CHESS-2: the board and pieces in three.js (MIT), on a stone step above a
 * floor that mirrors the stars. It is told where the pieces are and which
 * squares to light, and reports taps on squares and pieces that were dragged.
 * It knows no rules.
 */
import { TALL, makePieces } from "./chess-pieces.mjs";
import { pixelsFor, plainSurfaces } from "./light.mjs";
import { createViewPace } from "./pace.mjs";
import { carve, finishing, hall, mirror, mirrored, starfield } from "./stage-kit.mjs";

const FILES = "abcdefgh", spot = square => ({ x: square.charCodeAt(0) - 97 - 3.5, z: 3.5 - (Number(square[1]) - 1) });
const nameAt = (x, z) => { const file = Math.round(x + 3.5), rank = Math.round(3.5 - z); return file >= 0 && file < 8 && rank >= 0 && rank < 8 && Math.abs(x) < 4 && Math.abs(z) < 4 ? FILES[file] + (rank + 1) : null; };
/** The most pieces of one kind that a game can have, both sides together. */
const MOST = { p: 16, n: 20, b: 20, r: 20, q: 18, k: 2 };
const ABOVE = 1.54, STEP = -0.46, FLOOR = -1.02;

/** How steeply to look down at the board: the narrower the free part, the
 *  steeper, so the board fills it. */
export const steepness = (wide, tall) => 0.80 + 0.24 * Math.max(0, Math.min(1, (1.45 - wide / tall) / 0.45));
/** In a free part that is about as tall as wide, as on a phone, the taken
 *  pieces stand before and behind the board, so its squares get the width. */
export const upright = (wide, tall) => wide / tall < 1.15;
/** What must be in the picture: the board with its step, the tallest crowns at
 *  the back, and the room of the taken pieces. */
export const outline = (tallStep, phone) => { const x = !tallStep ? 5.7 : phone ? 4.7 : 4.95, z = tallStep ? 5.35 : 5.1; return [...[z, -z].flatMap(at => [[-x, STEP, at], [x, STEP, at]]), ...[-3.7, 3.7].flatMap(at => [[-4, 1.55, at], [4, 1.55, at]])]; };
/** Where the taken pieces of a side stand: beside the board, or in a row before or behind it. */
export const shelfAt = (color, i, tallStep) => { const near = color === "w" ? -1 : 1; return tallStep ? { x: near * (4.2 - i * 0.6), y: STEP, z: near * 5.03, s: 0.6 } : { x: near * 5.18, y: STEP, z: near * (4.55 - i * 0.6), s: 0.6 }; };
/** Where the camera must stand, and how far the picture must be shifted, for
 *  these points to fill the free part of the canvas. Pure sums, no drawing. */
export function framed({ points, yaw, pitch, fov, wide, tall, free, aim = [0, 0.2, 0] }) {
  const room = { x: Math.max(120, wide - free.left - free.right), y: Math.max(120, tall - free.top - free.bottom) }, half = Math.tan(fov * Math.PI / 360);
  const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], right = [Math.cos(yaw), 0, -Math.sin(yaw)], up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const box = far => { let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity; for (const p of points) { const d = [p[0] - aim[0], p[1] - aim[1], p[2] - aim[2]], deep = far - dot(d, back); if (deep < 0.5) return null; const x = dot(d, right) / deep / half * tall / 2, y = dot(d, up) / deep / half * tall / 2; l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); t = Math.max(t, y); } return { l, r, b, t }; };
  let near = 4, far = 160; for (let i = 0; i < 26; i++) { const mid = (near + far) / 2, seen = box(mid); if (seen && seen.r - seen.l <= room.x && seen.t - seen.b <= room.y) far = mid; else near = mid; }
  const { l, r, b, t } = box(far); return { far, x: (l + r) / 2 - (free.left + room.x / 2 - wide / 2), y: (free.top + room.y / 2 - tall / 2) + (b + t) / 2, back };
}

/** Gold letters and lines laid into the frame, each side's own way up. */
function paintInlay(size) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = size; const pen = canvas.getContext("2d"), unit = size / 9.2, edge = unit * 0.6; pen.fillStyle = "#000"; pen.fillRect(0, 0, size, size);
  pen.strokeStyle = "#fff"; pen.lineWidth = unit * 0.045; pen.strokeRect(edge - unit * 0.035, edge - unit * 0.035, unit * 8.07, unit * 8.07); pen.lineWidth = unit * 0.018; pen.strokeRect(unit * 0.1, unit * 0.1, size - unit * 0.2, size - unit * 0.2);
  pen.fillStyle = "#fff"; pen.font = `600 ${unit * 0.29}px Cinzel,Georgia,serif`; pen.textAlign = "center"; pen.textBaseline = "middle"; const write = (text, x, y, turn) => { pen.save(); pen.translate(x, y); pen.rotate(turn); pen.fillText(text, 0, unit * 0.02); pen.restore(); };
  for (let i = 0; i < 8; i++) { const along = edge + (i + 0.5) * unit, rank = String(8 - i); write(FILES[i], along, size - edge * 0.5, 0); write(FILES[i], along, edge * 0.5, Math.PI); write(rank, edge * 0.5, along, 0); write(rank, size - edge * 0.5, along, Math.PI); } return canvas;
}

/** `mayLift(square)` says if a piece there can be picked up now. `onDrop(from,
 *  to)` answers true when that is a move; else the piece goes back. */
export async function createChessScene(canvas, { phone, onSquare, mayLift = () => false, onLift = () => {}, onDrop = () => false, onLand = () => {} }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: phone, powerPreference: "high-performance" }); renderer.setClearColor("#03070f", 1); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, 0.5, 900), pixel = { value: 1 }; scene.background = new T.Color("#03070f"); scene.environment = await hall(T, renderer); scene.environmentIntensity = 0.34;
  const finish = finishing(T, { renderer, scene, camera, phone, glow: [0.22, 0.5, 1], close: { reach: 0.42, strength: 0.8, tint: [0.02, 0.03, 0.05] } });
  // One warm lamp from the right, a cool edge from behind.
  const key = new T.DirectionalLight("#ffe6c2", 2.5), rim = new T.DirectionalLight("#7fd0ff", 0.9); key.position.set(10, 13, -3); key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 512 : 2048); Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 6, far: 34 }); key.shadow.radius = 3; key.shadow.normalBias = 0.025; key.shadow.bias = -0.0004; rim.position.set(-7, 5, -8); scene.add(key, rim, new T.AmbientLight("#8fb8d8", 0.16));

  // --- The place: a mirror of night stone, two steps, the frame, 64 tiles.
  const stars = starfield(T, { phone, many: phone ? 900 : 5200, far: 420, pixel }), dusk = new T.Mesh(new T.SphereGeometry(600, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    // Deep blue light behind the board, and a little of it all along the edge of the world.
    fragmentShader: `varying vec3 d; void main(){ vec3 n=normalize(d); float back=max(0.0,dot(n,vec3(0.10,-0.62,-0.778))); vec3 c=vec3(0.0010,0.0026,0.0062)+vec3(0.006,0.020,0.046)*pow(back,7.0)+vec3(0.003,0.010,0.022)*exp(-abs(n.y)*7.0); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/900.0; gl_FragColor=vec4(max(c,0.0),1.0);
      #include <colorspace_fragment>
      }` })); dusk.renderOrder = -4; dusk.frustumCulled = false; const sky = new T.Group(); sky.add(stars, dusk); scene.add(sky);
  /** Stone of one kind, or of the kind each copy brings, a shade darker or lighter. */
  const rock = (options, kind = null, grain = 1, tint = null, kinds = undefined) => { const m = carve(T, new T.MeshPhysicalMaterial(options), { phone, kind, grain, kinds }); if (!tint) return m; const before = m.onBeforeCompile, was = m.customProgramCacheKey.bind(m); m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.fragmentShader = s.fragmentShader.replace("diffuseColor.rgb=rockColour;", `diffuseColor.rgb=rockColour*vec3(${tint.map(n => n.toFixed(3)).join()});`); }; m.customProgramCacheKey = () => `${was()}tint${tint}`; return m; };
  // TERRACE-1: the board stands on a terrace of dark polished slabs with thin gold between them and a
  // round of pale marble about it. Further out the night takes it.
  const LAMPS = [[-7.9, 6.3], [7.9, 6.3], [-7.9, -6.3], [7.9, -6.3]], ground = new T.MeshPhysicalMaterial({ transparent: true, depthWrite: false, envMapIntensity: 0.45, specularIntensity: 0.5 }); {
    // Its stone is plain and quickly worked out: it covers the whole window.
    ground.customProgramCacheKey = () => "terrace"; ground.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vFlat;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFlat=position.xy;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFlat; float gild, round; float tHash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float tNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(tHash(i),tHash(i+vec2(1,0)),f.x),mix(tHash(i+vec2(0,1)),tHash(i+vec2(1,1)),f.x),f.y); }")
        .replace("#include <color_fragment>", `#include <color_fragment>
          vec2 q=vFlat, cut=abs(fract(q/2.6+0.5)-0.5)*2.6; float far=length(q), fine=fwidth(far)+0.012, line=0.0, joint=(1.0-smoothstep(0.012,0.012+fine,min(cut.x,cut.y)))*0.34; round=smoothstep(8.55,8.55+fine,far)*(1.0-smoothstep(9.55,9.55+fine,far));
          for(int i=0;i<4;i++){ float at=i==0?8.5:i==1?8.66:i==2?9.44:9.6; line=max(line,1.0-smoothstep(0.022,0.022+fine,abs(far-at))); }
          float cloud=tNoise(q*0.9)*0.65+tNoise(q*2.7)*0.35, vein=pow(1.0-abs(2.0*tNoise(q*1.3+cloud*2.2)-1.0),14.0), tone=(0.72+0.56*tHash(floor(q/2.6)))*(0.7+0.6*cloud);
          vec3 stone=mix(vec3(0.0022,0.0080,0.0330)*tone+vec3(0.006,0.014,0.030)*vein,mix(vec3(0.050,0.064,0.094),vec3(0.016,0.023,0.042),vein*0.8+cloud*0.3),round); gild=max(joint*(1.0-round),line); diffuseColor=vec4(mix(stone,vec3(0.50,0.33,0.12),gild*0.8),1.0-smoothstep(13.0,27.0,far));`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(0.20,0.34,round),0.3,gild);").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=gild*0.7;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n{ float warm=0.0; ${LAMPS.map(([x, z]) => `warm+=1.0/(1.0+dot(q-vec2(${x.toFixed(1)},${(-z).toFixed(1)}),q-vec2(${x.toFixed(1)},${(-z).toFixed(1)}))*0.95);`).join(" ")} totalEmissiveRadiance+=vec3(1.0,0.50,0.17)*warm*warm*(0.022+diffuseColor.rgb*1.2); }`); };
  }
  const floor = new T.Mesh(new T.CircleGeometry(30, 64), ground); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; floor.renderOrder = -2; floor.receiveShadow = true; scene.add(floor);
  const glass = phone ? null : mirror(T, { renderer, scene, camera, hide: [floor, sky], on: [0, FLOOR, 0] }); if (glass) mirrored(ground, glass, { strength: 0.55, blur: 1.6 });
  const gold = rock({ envMapIntensity: 1.3 }, 1, 1.6), slab = (half, deep, top, material, bevel = 0.05) => { const shape = new T.Shape([[-half[0], -half[1]], [half[0], -half[1]], [half[0], half[1]], [-half[0], half[1]]].map(([x, y]) => new T.Vector2(x, y))), g = new T.ExtrudeGeometry(shape, { depth: deep - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 4 }), mesh = new T.Mesh(g, material); g.rotateX(Math.PI / 2); g.translate(0, top - bevel, 0); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh; };
  const marble = rock({ specularIntensity: 0.4, envMapIntensity: 0.5 }, 0, 0.55, [0.12, 0.145, 0.19]); const steps = [slab([5.6, 5.02], 0.34, STEP, marble), slab([5.8, 5.22], 0.24, STEP - 0.32, marble)];
  // A golden bowl with a flame at each corner, and on a PC a round of columns; what would stand between the eye and the board is left out.
  const posts = []; { const turned = (points, skin, around = 40) => new T.LatheGeometry(points.map(([r, h]) => new T.Vector2(r, h)), around), bowl = turned([[0, 0], [0.34, 0], [0.34, 0.07], [0.09, 0.16], [0.07, 0.86], [0.16, 0.95], [0.46, 1.14], [0.50, 1.22], [0.42, 1.20], [0, 1.08]]), blaze = new T.PlaneGeometry(2.7, 2.7), brass = new T.MeshPhysicalMaterial({ color: "#8f6428", roughness: 0.3, metalness: 1, envMapIntensity: 0.9 });
    const fire = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: "varying vec2 p; void main(){ p=(uv-0.5)*2.0; vec4 c=modelViewMatrix*vec4(0.0,0.0,0.0,1.0); gl_Position=projectionMatrix*(c+vec4(position.xy,0.0,0.0)); }",
      fragmentShader: "varying vec2 p; float tongue(vec2 at,float high,float wide){ float y=at.y/high; return (1.0-smoothstep(0.35,1.0,abs(at.x)/max(0.001,wide*sqrt(max(0.0,y))*(1.0-y)*1.9)))*step(0.0,y)*step(y,1.0); } void main(){ float d=length(p), f=max(tongue(p+vec2(0.0,0.10),0.42,0.16),max(tongue(p+vec2(0.085,0.10),0.27,0.11),tongue(p+vec2(-0.08,0.10),0.31,0.11))); vec3 c=vec3(1.0,0.44,0.12)*exp(-d*d*9.0)*0.15+mix(vec3(1.0,0.42,0.08),vec3(1.0,0.78,0.38),1.0-smoothstep(-0.1,0.2,p.y))*f*1.05; gl_FragColor=vec4(c*smoothstep(1.0,0.6,d),1.0); }" });
    const pillar = phone ? null : turned([[0, 0], [1.02, 0], [1.02, 0.28], [0.93, 0.34], [0.97, 0.50], [0.84, 0.66], [0.70, 0.72], [0.62, 7.6], [0.60, 17]], null, 64), white = pillar && rock({ envMapIntensity: 0.6 }, 0, 0.5, [0.50, 0.55, 0.66]); if (pillar) { const at = pillar.attributes.position; for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i); if (y > 0.71) { const dip = 1 - 0.07 * Math.abs(Math.sin(Math.atan2(z, x) * 8)); at.setX(i, x * dip); at.setZ(i, z * dip); } } pillar.computeVertexNormals(); }
    for (const [x, z] of LAMPS) { const post = new T.Group(); post.position.set(x, FLOOR, z); const cup = new T.Mesh(bowl, brass), flame = new T.Mesh(blaze, fire); cup.castShadow = true; flame.position.y = 1.32; post.add(cup, flame); scene.add(post); posts.push(post); }
    if (pillar) for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, column = new T.Mesh(pillar, white); column.position.set(Math.cos(a) * 14.2, FLOOR, Math.sin(a) * 14.2); column.userData.column = true; scene.add(column); posts.push(column); } }
  slab([4.62, 4.62], 0.42, -0.012, rock({ clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 1 }, 3, 0.8), 0.06); slab([4.68, 4.68], 0.05, STEP + 0.09, gold, 0.015);
  const inlay = new T.CanvasTexture(paintInlay(phone ? 1024 : 2048)); inlay.anisotropy = 8; const letters = new T.Mesh(new T.PlaneGeometry(9.2, 9.2), new T.MeshPhysicalMaterial({ color: "#d9a850", metalness: 0.35, roughness: 0.35, envMapIntensity: 1.2, emissive: "#6b4a18", alphaMap: inlay, transparent: true, depthWrite: false })); letters.rotation.x = -Math.PI / 2; letters.position.y = -0.006; letters.receiveShadow = true; scene.add(letters);
  const cube = new T.Group(), over90 = new T.Quaternion(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), w = new T.Vector3(), tileShape = new T.ExtrudeGeometry(new T.Shape([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => new T.Vector2(x, y))), { depth: 0.04, bevelEnabled: true, bevelSize: 0.022, bevelOffset: -0.026, bevelThickness: 0.018, bevelSegments: 3 }); tileShape.rotateX(Math.PI / 2); tileShape.translate(0, -0.018, 0);
  for (const light of [true, false]) { const mesh = new T.InstancedMesh(tileShape.clone(), rock({ clearcoat: 0.35, clearcoatRoughness: 0.12, envMapIntensity: 0.6, specularIntensity: 0.6 }, null, light ? 0.55 : 0.7, light ? [0.40, 0.42, 0.44] : [1.3, 1.4, 1.5], [light ? 0 : 3]), 32), cut = new Float32Array(128); let i = 0; for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) if ((f + r) % 2 === (light ? 1 : 0)) { cube.position.set(f - 3.5, 0, 3.5 - r); cube.updateMatrix(); mesh.setMatrixAt(i, cube.matrix); cut.set([f * 5.3 + 1.7, r * 3.1, f * 2.3 + r * 7.9, light ? 0 : 3], i * 4); i++; } mesh.geometry.setAttribute("aRock", new T.InstancedBufferAttribute(cut, 4)); mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); }

  // --- The pieces: all of one shape are drawn at once. Each is cut from its
  // own place in the rock, so no two have the same veins.
  const shining = m => { const before = m.onBeforeCompile, was = m.customProgramCacheKey.bind(m); m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aGlow; varying float vGlow;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow=aGlow;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow;").replace("#include <opaque_fragment>", "float edge=pow(1.0-saturate(dot(normal,normalize(vViewPosition))),2.2); outgoingLight+=rockMetal*rockColour*0.34+vec3(0.22,0.75,1.0)*(0.06+edge*1.5)*vGlow;\n#include <opaque_fragment>"); }; m.customProgramCacheKey = () => `${was()}shine`; return m; };
  const stone = shining(rock({ clearcoat: 0.85, clearcoatRoughness: 0.1, envMapIntensity: 1.05 }, null, 1.5, null, [0, 2])), metal = shining(rock({ envMapIntensity: 1.7 }, null, 1.5, null, [1])), shapes = makePieces(T, phone), racks = {};
  for (const [type, most] of Object.entries(MOST)) racks[type] = [[shapes[type].stone, stone], [shapes[type].gold, metal]].map(([g, material]) => { g.setAttribute("aRock", new T.InstancedBufferAttribute(new Float32Array(most * 4), 4)); g.setAttribute("aGlow", new T.InstancedBufferAttribute(new Float32Array(most), 1)); const mesh = new T.InstancedMesh(g, material, most); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); return mesh; });
  if (phone) { plainSurfaces(scene); scene.traverse(o => { if (o.material?.clearcoat) o.material.clearcoat = 0; }); }
  let all = [], cutting = 0; const pieces = new Map(); let gone = [];
  const make = (type, color) => { const i = cutting++, p = { type, color, x: 0, y: 0, z: 0, s: 1, tip: 0, glow: 0, want: 0, up: 0, rock: [i * 3.7 % 41, i * 7.3 % 37, i * 5.9 % 43] }; all.push(p); return p; };
  /** Write where every piece is for the graphics card. */
  function seat() {
    const count = {}; for (const p of all) { const n = count[p.type] = (count[p.type] ?? -1) + 1; if (n >= MOST[p.type]) continue; const lean = Math.sin(p.tip * Math.PI / 2) * p.s, way = p.way ?? 0; cube.position.set(p.x + Math.cos(way) * lean * 0.3, p.y + p.up + lean * 0.37, p.z - Math.sin(way) * lean * 0.3); cube.quaternion.setFromAxisAngle(up, p.type === "n" ? p.color === "w" ? 0.42 : -2.35 : 0); if (p.tip) cube.quaternion.premultiply(over90.setFromAxisAngle(w.set(Math.sin(way), 0, Math.cos(way)), -p.tip * Math.PI / 2)); cube.scale.setScalar(p.s); cube.updateMatrix(); for (const [k, mesh] of racks[p.type].entries()) { mesh.setMatrixAt(n, cube.matrix); mesh.geometry.attributes.aRock.setXYZW(n, ...p.rock, k ? 1 : p.color === "w" ? 0 : 2); mesh.geometry.attributes.aGlow.setX(n, p.glow); } }
    for (const [type, meshes] of Object.entries(racks)) for (const mesh of meshes) { mesh.count = Math.min(MOST[type], (count[type] ?? -1) + 1); mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.aRock.needsUpdate = mesh.geometry.attributes.aGlow.needsUpdate = true; }
  }

  // --- Lights on squares and an arrow: soft plates just above the board.
  const sheet = new T.PlaneGeometry(1, 1), glow = (colour, shape) => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new T.Color(colour) }, a: { value: 1 }, l: { value: 1 } }, vertexShader: "varying vec2 q; void main(){ q=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }", fragmentShader: `varying vec2 q; uniform vec3 c; uniform float a,l; void main(){ float d=length(q), e=max(abs(q.x),abs(q.y)); float v=${shape}; gl_FragColor=vec4(c,clamp(v*a,0.0,1.0));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const looks = {
    last: glow("#d9b56a", "0.14+0.4*smoothstep(0.72,0.98,e)"), chosen: glow("#4fd4ff", "0.2+0.7*smoothstep(0.72,0.98,e)"), to: glow("#4fd4ff", "0.9*(1.0-smoothstep(0.17,0.25,d))+0.25*exp(-d*d*9.0)"), take: glow("#4fd4ff", "0.95*smoothstep(0.7,0.76,d)*(1.0-smoothstep(0.88,0.94,d))"), under: glow("#8fe6ff", "0.34+0.6*smoothstep(0.8,0.98,e)"),
    check: glow("#ffb45e", "0.95*exp(-d*d*2.0)"), hint: glow("#ffd98a", "0.85*smoothstep(0.74,0.8,d)*(1.0-smoothstep(0.9,0.96,d))+0.2*(1.0-d)"), danger: glow("#ff8d63", "0.85*smoothstep(0.70,0.78,d)*(1.0-smoothstep(0.90,0.98,d))+0.16*(1.0-smoothstep(0.7,0.9,d))"), right: glow("#7ef0c0", "0.2+0.65*smoothstep(0.72,0.98,e)"), wrong: glow("#ff8d63", "0.2+0.65*smoothstep(0.72,0.98,e)"),
  };
  // q.y runs along the arrow; l is its length in squares.
  const dart = glow("#ffbe45", "0.0; float along=(q.y*0.5+0.5)*l, wide=abs(q.x)*0.5, tip=l-along, head=smoothstep(0.02,-0.02,wide-tip*0.62)*step(tip,0.46), shaft=smoothstep(0.02,-0.02,wide-0.085)*step(0.45,tip); v=(head+shaft)*(0.35+0.6*along/l)");
  let lights = [], arrow = null, under = null; const laid = (material, x, z, y) => { const mesh = new T.Mesh(sheet, material); mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.renderOrder = 1; scene.add(mesh); return mesh; };
  function light(list) {
    const before = lights; lights = list.map(([look, square]) => { const had = before.find(l => l.look === look && l.square === square && !l.over); if (had) { had.over = true; return { ...had, over: false }; } const { x, z } = spot(square), mesh = laid(looks[look].clone(), x, z, look === "check" ? 0.012 : 0.008); mesh.material.uniforms.a.value = 0; return { look, square, mesh, a: 0, over: false }; });
    for (const l of before) if (!l.over) { scene.remove(l.mesh); l.mesh.material.dispose(); } dirty = true;
  }
  /** A gold arrow from one square to another, or none. */
  function point(from, to) { if (arrow) { scene.remove(arrow); arrow.material.dispose(); arrow = null; } if (from && to) { const a = spot(from), b = spot(to), dx = b.x - a.x, dz = b.z - a.z, long = Math.hypot(dx, dz) - 0.22; arrow = laid(dart.clone(), (a.x + b.x) / 2 + dx / (long + 0.22) * 0.05, (a.z + b.z) / 2 + dz / (long + 0.22) * 0.05, 0.03); arrow.material.uniforms.l.value = long; arrow.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, -dz)); arrow.scale.set(1, long, 1); arrow.renderOrder = 2; } dirty = true; }
  // Gold dust where a piece is taken.
  const specks = 60, dustAt = new Float32Array(specks * 3), dust = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, uPixel: pixel }, vertexShader: "uniform float t,uPixel; varying float k; void main(){ vec3 p=position*(0.35+1.9*(1.0-exp(-t*3.0))); p.y+=0.15+0.9*t-1.1*t*t*fract(position.x*7.3); k=max(0.0,1.0-t)*(0.5+0.5*fract(position.z*9.1)); vec4 v=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*v; gl_PointSize=clamp(70.0*uPixel*k/-v.z,1.0,14.0); }", fragmentShader: "varying float k; void main(){ float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0)discard; gl_FragColor=vec4(vec3(1.0,0.74,0.34)*exp(-d*d*4.0)*k*1.6,1.0);\n#include <colorspace_fragment>\n}" }));
  for (let i = 0; i < specks; i++) { const a = i * 2.39996, up = (i * 0.618) % 1, r = Math.sqrt(1 - up * up) * (0.25 + 0.2 * ((i * 0.377) % 1)); dustAt.set([Math.cos(a) * r, up * 0.4, Math.sin(a) * r], i * 3); } dust.geometry.setAttribute("position", new T.BufferAttribute(dustAt, 3)); dust.frustumCulled = false; dust.visible = false; scene.add(dust); let puff = 1;

  let live = false, dirty = true, last = 0, yaw = 0, wantYaw = 0, pitch = 0.8, wantPitch = 0.8, tilted = false, zoom = 1, side = "w", tallStep = false, free = { left: 0, right: 0, top: 0, bottom: 0 }, acts = [], thinking = false, warm = 0, seen = null, held = null, over = null, motion = () => true, voice = () => 0;
  const place = (p, square) => { const { x, z } = spot(square); Object.assign(p, { x, y: 0, z, s: 1, tip: 0 }); }, drop = p => { all = all.filter(q => q !== p); };
  /** Taken pieces stand on the step beside the board, by whoever took them. */
  const shelf = ({ color }, i) => shelfAt(color, i, tallStep);
  /** Turn the step the way the window has room, and what stands on it with it. */
  function turnStep(to) {
    if (to === tallStep) return; tallStep = to; for (const [i, mesh] of steps.entries()) { mesh.rotation.y = to ? Math.PI / 2 : 0; mesh.scale.set(to ? 0.95 : 1, 1, to ? 0.95 : 1); }
    for (const color of ["w", "b"]) for (const [i, p] of gone.filter(p => p.color === color).entries()) { const job = acts.find(a => a.p === p); Object.assign(job?.to ?? p, shelf(p, i)); } seen = null; dirty = true;
  }
  function shelve(p, instant) { const to = shelf(p, gone.filter(g => g.color === p.color).length); gone.push(p); if (instant) Object.assign(p, to); return to; }
  /** Put everything where it belongs at once. */
  function set(position, taken) { for (const a of acts.splice(0)) a.done(); held = over = null; all = []; pieces.clear(); gone = []; cutting = 0; for (const { square, type, color } of position) { const p = make(type, color); place(p, square); pieces.set(square, p); } for (const color of ["w", "b"]) for (const type of taken[color]) shelve(make(type, color), true); dirty = true; }
  /** Play a move out. Resolves when the pieces are at rest. */
  function move({ from, to, piece: type, taken, rook, promotion, color }) {
    const p = pieces.get(from); if (!p) return Promise.resolve(); pieces.delete(from); if (over === p) over = null; p.want = 0; const jobs = [], dropped = p.y > 0.2, long = dropped ? 0.16 : 0.62;
    if (taken) { const g = pieces.get(taken); if (g) { pieces.delete(taken); const at = shelve(g, false); jobs.push(slide(g, at, { delay: dropped ? 0.1 : 0.34, long: 0.8, hop: 1.5 })); } }
    pieces.set(to, p); jobs.push(slide(p, { ...spot(to), y: 0, s: 1 }, { long, hop: dropped ? 0 : type === "n" ? 0.95 : taken ? 0.6 : 0.16 }).then(() => { onLand(taken ? "take" : "place"); if (taken) { const { x, z } = spot(to); dust.position.set(x, 0, z); puff = 0; } if (promotion && pieces.get(to) === p) { drop(p); const crowned = make(promotion, color); place(crowned, to); pieces.set(to, crowned); dust.position.set(crowned.x, 0.4, crowned.z); puff = 0; } dirty = true; }));
    if (rook) { const r = pieces.get(rook.from); if (r) { pieces.delete(rook.from); pieces.set(rook.to, r); jobs.push(slide(r, { ...spot(rook.to), y: 0, s: 1 }, { delay: 0.18, long: 0.62, hop: 0.75 }).then(() => onLand("place"))); } } return Promise.all(jobs);
  }
  const slide = (p, to, { delay = 0, long = 0.6, hop = 0 } = {}) => new Promise(done => { acts.push({ p, from: { x: p.x, y: p.y, z: p.z, s: p.s, tip: p.tip }, to: { tip: 0, ...to }, t: -delay, long, hop, done }); dirty = true; });
  function act(passed) { for (const a of acts) { a.t += passed; const k = motion() ? Math.max(0, Math.min(1, a.t / a.long)) : 1, e = a.fall ? k * k : k * k * (3 - 2 * k); for (const c of ["x", "y", "z", "s", "tip"]) a.p[c] = a.from[c] + (a.to[c] - a.from[c]) * e; a.p.y += Math.sin(k * Math.PI) * a.hop; a.over = k >= 1; } const over = acts.filter(a => a.over); acts = acts.filter(a => !a.over); for (const a of over) a.done(); }
  /** The king that lost lies down, toward the side with the most room. */
  function topple(square) {
    const p = pieces.get(square); if (!p || p.tip) return; const { x, z } = spot(square), room = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const way = i * Math.PI / 4, step = i % 2 ? Math.SQRT2 : 1, at = far => nameAt(x + Math.cos(way) * step * far, z - Math.sin(way) * step * far); return { way, free: at(1) && !pieces.has(at(1)) ? at(2) && !pieces.has(at(2)) ? 2 : i % 2 ? 1.6 : 1 : at(1) || i % 2 ? 0 : 0.5 }; }).sort((a, b) => b.free - a.free)[0]; if (!room.free) return; p.way = room.way; const job = { p, from: { x: p.x, y: 0, z: p.z, s: 1, tip: 0 }, to: { x, y: 0, z, s: 1, tip: 1 }, t: -0.35, long: 0.75, hop: 0, fall: true, done: () => onLand("place") }; acts.push(job); dirty = true;
  }

  function draw(ease = 1) {
    const wide = canvas.clientWidth, tall = canvas.clientHeight, turn = yaw + (side === "b" ? Math.PI : 0), to = framed({ points: outline(tallStep, phone), yaw: turn, pitch, fov: camera.fov, wide, tall, free });
    if (!seen) seen = { far: to.far * (motion() && !phone ? 1.14 : 1), x: to.x, y: to.y }; for (const c of ["far", "x", "y"]) seen[c] += (to[c] - seen[c]) * ease; if (Math.abs(seen.far - to.far) > 0.004 || Math.abs(seen.x - to.x) + Math.abs(seen.y - to.y) > 0.3) dirty = true;
    const far = seen.far / zoom; camera.position.set(to.back[0] * far, 0.2 + to.back[1] * far, to.back[2] * far); camera.lookAt(0, 0.2, 0); camera.setViewOffset(wide, tall, seen.x * zoom, -seen.y * zoom, wide, tall); camera.updateMatrixWorld();
    for (const post of posts) { const near = (post.position.x * to.back[0] + post.position.z * to.back[2]) / Math.hypot(post.position.x, post.position.z) / Math.hypot(to.back[0], to.back[2]); post.visible = near < (post.userData.column ? 0.3 : pitch < 0.55 ? 0.9 : 2); }
    seat(); glass?.draw(pace.sharpness > 0.5); finish.render();
  }
  /** Unless the owner tilted the board, it stands as suits the window. */
  const settleTilt = () => { const room = [Math.max(120, canvas.clientWidth - free.left - free.right), Math.max(120, canvas.clientHeight - free.top - free.bottom)]; if (canvas.clientHeight) turnStep(upright(...room)); if (!tilted && canvas.clientHeight) { const to = steepness(...room); if (!seen) pitch = to; wantPitch = to; } dirty = true; };
  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; pace.next(loop); if (!pace.due(now)) return; const passed = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; const calm = motion(), soft = k => calm ? 1 - Math.exp(-passed * k) : 1;
    if (acts.length) { act(passed); dirty = true; } if (Math.abs(wantYaw - yaw) + Math.abs(wantPitch - pitch) > 0.0005) { yaw += (wantYaw - yaw) * soft(7); pitch += (wantPitch - pitch) * soft(7); dirty = true; }
    for (const p of all) { const up = p === held?.p ? 0 : p.want * 0.09; if (Math.abs(p.glow - p.want) > 0.004 || Math.abs(p.up - up) > 0.001) { p.glow += (p.want - p.glow) * soft(14); p.up += (up - p.up) * soft(14); dirty = true; } }
    for (const l of lights) if (l.a < 0.995) { l.a += (1 - l.a) * soft(13); l.mesh.material.uniforms.a.value = l.a; dirty = true; }
    if (held?.away) { for (const c of ["x", "y", "z"]) held.p[c] += (held[c] - held.p[c]) * soft(26); dirty = true; } if (puff < 1) { puff = calm ? Math.min(1, puff + passed / 1.1) : 1; dust.visible = puff < 1; dust.material.uniforms.t.value = puff; dirty = true; }
    // Her side is lit a little more while she thinks or speaks. It never beats.
    const glad = Math.min(1, (thinking ? 0.7 : 0) + voice() * 0.5); if (Math.abs(glad - warm) > 0.004) { warm += (glad - warm) * soft(1.6); rim.intensity = 0.9 + warm * 1.5; dirty = true; }
    if (!dirty) return; dirty = false; draw(soft(5));
  }
  function resize() { const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return; const ratio = pace.sharpness * pixelsFor(phone, 2); pixel.value = ratio; finish.size(x, y, ratio); glass?.size(x, y, ratio); camera.aspect = x / y; camera.updateProjectionMatrix(); settleTilt(); }

  /** The square under a point. Tall pieces count where they are seen, so a
   * tap on a king's crown means the king, not the square behind it. */
  const eyeRay = (px, py) => { camera.updateMatrixWorld(); return v.set(px / canvas.clientWidth * 2 - 1, 1 - py / canvas.clientHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize(); };
  function squareAt(px, py) {
    const eye = camera.position; eyeRay(px, py); const t = -eye.y / v.y, ground = t > 0 ? nameAt(eye.x + v.x * t, eye.z + v.z * t) : null; let hit = null;
    for (const [square, p] of pieces) { const r = 0.27, dx = eye.x - p.x, dz = eye.z - p.z, a = v.x * v.x + v.z * v.z, b = 2 * (dx * v.x + dz * v.z), c = dx * dx + dz * dz - r * r, q = b * b - 4 * a * c; if (q < 0) continue; const s = (-b - Math.sqrt(q)) / (2 * a), y = eye.y + v.y * s; if (y >= 0 && y <= TALL[p.type] && (!hit || s < hit.s)) hit = { square, s }; } return { ground, piece: hit?.square ?? null };
  }
  /** A piece in the hand hangs over the board where the pointer is. */
  function carry(px, py) { const eye = camera.position, high = 0.55; eyeRay(px, py); const t = (high - eye.y) / v.y; if (t <= 0) return; held.x = Math.max(-5, Math.min(5, eye.x + v.x * t)); held.z = Math.max(-5, Math.min(5, eye.z + v.z * t)); held.y = high; const now = nameAt(held.x, held.z); if (now !== held.square) { held.square = now; mark(now); } dirty = true; }
  function mark(square) { if (under) { scene.remove(under); under = null; } if (square) { const { x, z } = spot(square); under = laid(looks.under, x, z, 0.01); } dirty = true; }
  const lifted = square => { const p = square ? pieces.get(square) ?? null : null; if (p === over) return; if (over) over.want = 0; over = p; if (p) p.want = 1; dirty = true; };
  function letGo() { if (!held) return; const { p, from, away } = held; held = null; mark(null); if (away) void slide(p, { ...spot(from), y: 0, s: 1 }, { long: 0.28, hop: 0 }).then(() => onLand("place")); }

  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let moved = 0, pinch = 0; const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, scale = by => { zoom = Math.max(0.6, Math.min(2.8, zoom * by)); dirty = true; }, within = e => { const box = canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; };
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size > 1) { pinch = spread(); moved = 99; letGo(); return; } moved = 0; const { piece, ground } = squareAt(...within(e)), from = [piece, ground].find(s => s && pieces.has(s) && mayLift(s)); held = from && !acts.length && e.button === 0 ? { p: pieces.get(from), from, away: false, square: from, x: 0, y: 0, z: 0 } : null; }, on);
  canvas.addEventListener("pointermove", e => {
    const was = fingers.get(e.pointerId); if (!was) { if (e.pointerType === "mouse" && !fingers.size) { const { piece, ground } = squareAt(...within(e)), mine = [piece, ground].find(s => s && mayLift(s)); lifted(mine); canvas.style.cursor = mine ? "grab" : lights.some(l => /^(?:to|take)$/.test(l.look) && (l.square === piece || l.square === ground)) ? "pointer" : ""; } return; }
    const dx = e.clientX - was.x, dy = e.clientY - was.y; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { const now = spread(); if (pinch && now) scale(now / pinch); pinch = now; return; } moved += Math.abs(dx) + Math.abs(dy); if (moved < 8) return;
    if (held) { if (!held.away) { held.away = true; canvas.style.cursor = "grabbing"; onLift(held.from); } carry(...within(e)); return; } swing(-dx * 0.006, dy * 0.005); yaw = wantYaw; pitch = wantPitch; }, on);
  const lift = e => { const one = fingers.size === 1; if (!fingers.delete(e.pointerId) || !one) return; if (held?.away) { const { from, square } = held; canvas.style.cursor = ""; if (e.type === "pointerup" && square && square !== from) { mark(null); const p = held.p; held = null; if (onDrop(from, square)) return; void slide(p, { ...spot(from), y: 0, s: 1 }, { long: 0.28 }).then(() => onLand("place")); } else letGo(); return; } held = null; if (moved < 8 && e.type === "pointerup") onSquare(squareAt(...within(e))); }; canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on); canvas.addEventListener("pointerleave", () => { if (!fingers.size) lifted(null); }, on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); scale(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); }, { signal: stop.signal, passive: false });
  const swing = (dx, dy) => { tilted = true; wantYaw += dx; wantPitch = Math.max(0.2, Math.min(ABOVE, wantPitch + dy)); dirty = true; }, watcher = new ResizeObserver(resize); watcher.observe(canvas); resize(); seat(); await finish.ready([...Object.values(looks), dart, dust.material]);
  return Object.freeze({
    set, move, light, point, swing, topple, get busy() { return acts.length > 0; }, think(on) { thinking = on; dirty = true; }, sit(color) { if (color !== side) { side = color; sky.rotation.y = side === "b" ? Math.PI : 0; } dirty = true; }, look(above) { wantYaw = 0; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); tilted = above; zoom = 1; if (above) wantPitch = ABOVE; settleTilt(); },
    screenOf(square, up = 0) { const { x, z } = spot(square); w.set(x, up, z).project(camera); return { x: (w.x + 1) / 2 * canvas.clientWidth, y: (1 - w.y) / 2 * canvas.clientHeight }; }, setPanels(next) { free = next; settleTilt(); },
    /** Everything at rest and drawn now, for a picture. */
    settle(turn) { if (turn !== undefined) yaw = wantYaw = turn; yaw = wantYaw; pitch = wantPitch; for (const a of acts.splice(0)) { Object.assign(a.p, a.to); a.done(); } for (const p of all) { p.glow = p.want; p.up = p.want * 0.09; } for (const l of lights) { l.a = 1; l.mesh.material.uniforms.a.value = 1; } resize(); draw(1); },
    start(options) { ({ motion, voice } = options); if (live) return; live = true; dirty = true; resize(); last = performance.now(); pace.next(loop); }, stop() { live = false; pace.stop(); letGo(); for (const a of acts.splice(0)) { Object.assign(a.p, a.to); a.done(); } }, dispose() { live = false; pace.stop(); stop.abort(); watcher.disconnect(); glass?.dispose(); finish.dispose(); renderer.dispose(); },
  });
}
