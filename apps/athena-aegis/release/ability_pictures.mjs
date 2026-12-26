// EXPLORE-2: the pictures on the cards whose screens are mostly text (files,
// calendar, lists...). Small scenes of glass and light without a word in them,
// so they hold in every language. Cards with a scene of their own (World, Night
// sky, chess...) keep a picture of the real screen.
//
//   NODE_PATH=$(npm root -g) node release/ability_pictures.mjs <folder> [name...]
//
// writes 1280 x 800 PNG files. The app has them as 640 x 400 WebP, quality 82,
// in ui/assets/abilities.
//
//   CLEAR=1 NODE_PATH=$(npm root -g) node release/ability_pictures.mjs <folder> jobs sites workshop mail links addons cook lists track home room map lessons photos qr pdf scan words offline
//
// writes the same scenes with nothing behind them, cut to their edges. They
// stand on the first page of those screens (start-page.mjs) as WebP, quality 86,
// in ui/assets/start.
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const { qrCode, qrPath } = await import("../ui/qr-code.mjs");
const ui = new URL("../ui/", import.meta.url).pathname;
const picture = path => `data:image/webp;base64,${readFileSync(join(ui, path)).toString("base64")}`;

const range = (count, make) => Array.from({ length: count }, (_, at) => make(at)).join("");
/** The same "chance" every time, so a picture can be made again. */
const chance = at => Math.abs(Math.sin(at * 127.1 + 3.7) * 43758.5453) % 1;
const panel = (style, inside, extra = "") => `<div class="glass ${extra}" style="${style}">${inside}</div>`;
const line = (width, tone = "", style = "") => `<i class="line ${tone}" style="width:${width}%;${style}"></i>`;
const svg = (inside, box = "0 0 640 400") => `<svg class="drawn" viewBox="${box}">${inside}</svg>`;
const DEFS = `<svg width="0" height="0" style="position:absolute"><defs>
 <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" result="a"/><feMerge><feMergeNode in="a"/><feMergeNode in="a"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <filter id="soft" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="18"/></filter>
 <linearGradient id="ice" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f2fbff"/><stop offset=".5" stop-color="#8fd8ff"/><stop offset="1" stop-color="#3f9bff"/></linearGradient>
 <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff3cf"/><stop offset=".5" stop-color="#ffd27a"/><stop offset="1" stop-color="#f0a53c"/></linearGradient>
 <linearGradient id="pane" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9ad4ff" stop-opacity=".42"/><stop offset="1" stop-color="#2a66c8" stop-opacity=".22"/></linearGradient>
 <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#3a62a0"/><stop offset="1" stop-color="#0d2148"/></linearGradient>
 <linearGradient id="fire" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff4cf"/><stop offset=".4" stop-color="#ffc45a"/><stop offset="1" stop-color="#ff7a2e"/></linearGradient></defs></svg>`;

const bar = (address = false) => `<div class="bar"><s></s><s></s><s></s>${address ? "<b></b>" : ""}</div>`;
const page = (style, marked, extra = "") => panel(`width:172px;height:226px;padding:26px 22px;${style}`,
  line(58, "bright", "height:9px;margin-bottom:17px") + range(8, at => line([96, 88, 94, 72, 92, 97, 84, 48][at], at === marked ? "gold" : "")), extra);
const pointer = (x, y) => `<path d="M${x} ${y}l0 62 16-14 11 25 13-6-11-24 21-1z" fill="#fff" stroke="#1b4c9c" stroke-width="2" filter="url(#glow)"/>`;

const SCENES = {
  files: () => page("left:142px;top:88px;transform:rotateY(26deg) rotateZ(-7deg) translateZ(-120px);opacity:.75", -1)
    + page("left:326px;top:86px;transform:rotateY(-26deg) rotateZ(7deg) translateZ(-120px);opacity:.75", -1)
    + page("left:234px;top:80px;transform:translateZ(60px)", 4, "front"),

  folders: () => page("left:196px;top:56px;transform:rotateZ(-9deg) translateZ(-60px)", 2)
    + page("left:272px;top:48px;transform:rotateZ(6deg) translateZ(-30px)", -1)
    + svg(`<path d="M176 168q0-16 16-16h74q9 0 15 7l14 17h153q16 0 16 16v112q0 18-18 18H194q-18 0-18-18z" fill="#1d5cc0" fill-opacity=".82" stroke="#a9dcff" stroke-width="2.5"/>
      <path d="M168 214q-2-16 14-16h276q16 0 14 16l-12 92q-2 16-18 16H198q-16 0-18-16z" fill="url(#ice)" fill-opacity=".62" stroke="#eafaff" stroke-width="2.5" filter="url(#glow)"/>`),

  photos: () => panel("left:112px;top:92px;width:230px;height:176px;transform:rotateY(22deg) rotateZ(-8deg) translateZ(-90px)", `<img src="${picture("assets/abilities/sky.webp")}">`, "photo")
    + panel("left:300px;top:84px;width:250px;height:190px;transform:rotateY(-20deg) rotateZ(5deg) translateZ(-60px)", `<img src="${picture("assets/abilities/water.webp")}">`, "photo")
    + panel("left:178px;top:96px;width:284px;height:206px;transform:translateZ(50px)", `<img src="${picture("assets/abilities/places.webp")}">`
      + ["left:14px;top:14px;border-width:4px 0 0 4px", "right:14px;top:14px;border-width:4px 4px 0 0", "left:14px;bottom:14px;border-width:0 0 4px 4px", "right:14px;bottom:14px;border-width:0 4px 4px 0"].map(at => `<b class="corner" style="${at}"></b>`).join(""), "photo"),

  pc: () => panel("left:92px;top:80px;width:270px;height:178px;transform:rotateY(24deg) translateZ(-60px)", bar() + range(6, at => `<s class="tile ${at === 4 ? "gold" : ""}" style="left:${22 + at % 3 * 80}px;top:${46 + (at / 3 | 0) * 62}px"></s>`))
    + panel("left:290px;top:108px;width:270px;height:186px;transform:rotateY(-16deg) translateZ(30px)", bar() + `<div style="padding:16px 20px">${range(5, at => `<div class="row"><s class="dot ${at === 1 ? "gold" : ""}"></s>${line([62, 74, 48, 68, 55][at], at === 1 ? "gold" : "")}</div>`)}</div>`, "front")
    + svg(pointer(318, 236)),

  dictate: () => panel("left:120px;top:56px;width:400px;height:300px;transform:translateZ(-60px)", bar(true) + `<div style="padding:26px 34px">${range(6, at => line([54, 92, 86, 95, 78, 44][at], at > 2 ? "bright" : "dim", "height:8px"))}</div>`)
    + `<i style="position:absolute;left:306px;top:204px;width:3px;height:24px;border-radius:2px;background:#ffd27a;box-shadow:0 0 14px #ffc45a;transform:translateZ(-50px)"></i>`
    + panel("left:170px;top:294px;width:300px;height:58px;border-radius:29px;display:flex;align-items:center;gap:6px;padding:0 24px 0 8px;transform:translateZ(60px)", `<img src="${picture("assets/orb-small.webp")}" style="width:46px;height:46px;margin-right:12px;filter:drop-shadow(0 0 14px #59c4ff)">${range(17, at => `<i style="flex:1;height:${8 + Math.round(26 * chance(at) * Math.sin((at + 1) / 18 * Math.PI))}px;border-radius:3px;background:#9ee2ff;box-shadow:0 0 8px #59c4ff"></i>`)}`, "front"),

  anywhere: () => panel("left:110px;top:64px;width:420px;height:270px;transform:translateZ(-90px);opacity:.8", bar(true) + `<div style="padding:22px 30px">${range(9, at => line([62, 94, 88, 96, 71, 90, 95, 84, 52][at], "dim"))}</div>`)
    + panel("left:142px;top:112px;width:356px;height:54px;border-radius:27px;display:flex;align-items:center;gap:14px;padding:0 18px 0 8px;transform:translateZ(50px)", `<img src="${picture("assets/orb-small.webp")}" style="width:44px;height:44px;filter:drop-shadow(0 0 12px #59c4ff)">${line(52, "bright", "margin:0;height:9px")}<i class="line gold" style="width:44px;height:22px;margin:0 0 0 auto;border-radius:12px"></i>`, "front")
    + panel("left:142px;top:178px;width:356px;height:104px;padding:20px 24px;transform:translateZ(50px)", range(4, at => line([92, 78, 86, 48][at], "bright", "height:8px")), "front"),

  // NOW-OFFLINE-1: the connection is out, and one light stays on.
  offline: () => svg(`<ellipse cx="320" cy="206" rx="190" ry="96" fill="#2f8cff" opacity=".22" filter="url(#soft)"/>
      <path d="M196 292q-76 0-76-64 0-60 70-64 22-82 114-82 84 0 108 72 92-8 98 66 4 72-78 72z" fill="url(#pane)" stroke="#cdeaff" stroke-width="3.5" filter="url(#glow)"/>
      <g fill="none" stroke="#a9dcff" stroke-width="9" stroke-linecap="round"><path d="M288 222a46 46 0 0 1 64 0" opacity=".62"/><path d="M262 194a84 84 0 0 1 116 0" opacity=".4" stroke-dasharray="2 19"/><path d="M236 166a122 122 0 0 1 168 0" opacity=".28" stroke-dasharray="2 21"/></g>
      <circle cx="320" cy="252" r="40" fill="#ffcf6b" opacity=".5" filter="url(#soft)"/><circle cx="320" cy="252" r="12" fill="url(#gold)" filter="url(#glow)"/>`),

  now: () => svg(`<circle cx="250" cy="150" r="92" fill="#ffcf6b" opacity=".4" filter="url(#soft)"/><circle cx="250" cy="150" r="56" fill="url(#gold)" filter="url(#glow)"/>
      ${range(12, at => `<path d="M250 72v-20" stroke="#ffdf9a" stroke-width="6" stroke-linecap="round" transform="rotate(${at * 30} 250 150)"/>`)}
      <path d="M236 252q-44 0-44-38 0-36 40-38 14-46 64-46 48 0 62 42 50-4 54 40 2 40-44 40z" fill="url(#ice)" stroke="#fff" stroke-width="2" filter="url(#glow)" opacity=".95"/>`)
    + panel("left:352px;top:188px;width:200px;height:112px;transform:rotateY(-18deg) translateZ(50px)", svg(`<path d="M16 84L44 70 66 78 92 46 118 58 146 26 184 34" fill="none" stroke="url(#gold)" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" filter="url(#glow)"/><circle cx="184" cy="34" r="7" fill="#fff"/>`, "0 0 200 112"), "front"),

  room: () => svg(`<g stroke="#5db8ff" stroke-width="1.6" opacity=".55">${range(13, at => `<path d="M${320 + (at - 6) * 22} 236L${320 + (at - 6) * 92} 400"/>`)}${range(6, at => `<path d="M0 ${240 + at * at * 5.6}H640"/>`)}</g>
      <ellipse cx="320" cy="322" rx="96" ry="22" fill="#59c4ff" opacity=".55" filter="url(#soft)"/><ellipse cx="320" cy="322" rx="80" ry="15" fill="none" stroke="#bfeaff" stroke-width="3" filter="url(#glow)"/>`)
    + `<img src="${picture("assets/goddess/athena-launch.webp")}" class="her">`
    + svg(`<g fill="none" stroke="#ffd98a" stroke-width="5" stroke-linecap="round" filter="url(#glow)">${["M196 104V74h32", "M444 104V74h-32", "M196 304v30h32", "M444 304v30h-32"].map(d => `<path d="${d}"/>`).join("")}</g>`),

  hands: () => {
    const at = [[318, 336], [272, 306], [238, 268], [212, 234], [188, 208], [280, 218], [266, 166], [258, 130], [252, 98], [316, 210], [314, 150], [313, 112], [312, 76], [350, 216], [358, 160], [363, 126], [367, 94], [382, 232], [402, 188], [414, 162], [424, 138]];
    const bones = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16], [0, 17], [17, 18], [18, 19], [19, 20], [5, 9], [9, 13], [13, 17]];
    const bone = ([a, b]) => `<path d="M${at[a]}L${at[b]}"/>`;
    return svg(`<g stroke="#3f8fe8" stroke-width="40" stroke-linecap="round" stroke-linejoin="round" opacity=".34">${bones.map(bone).join("")}<path d="M${[0, 1, 5, 9, 13, 17].map(i => at[i]).join("L")}z" fill="#3f8fe8"/></g>
      <g stroke="#a5e0ff" stroke-width="5" stroke-linecap="round" filter="url(#glow)">${bones.map(bone).join("")}</g>${at.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 4 || !i ? 7 : 10}" fill="${i % 4 || !i ? "#f2fbff" : "#ffd98a"}" filter="url(#glow)"/>`).join("")}
      ${range(3, i => `<path d="M${466 + i * 26} ${150 - i * 14}q${34 + i * 8} ${56 + i * 14} 0 ${112 + i * 28}" fill="none" stroke="#ffd98a" stroke-width="5" stroke-linecap="round" opacity="${.85 - i * .25}"/>`)}`);
  },

  calendar: () => panel("left:150px;top:66px;width:340px;height:262px;padding:20px;transform:rotateX(16deg) rotateY(-14deg) rotateZ(2deg) translateZ(20px)", `<div style="display:flex;justify-content:space-between;margin-bottom:16px">${line(34, "bright", "height:11px;margin:0")}${line(12, "gold", "height:11px;margin:0")}</div>
      <div class="month">${range(35, at => `<u class="${at === 17 ? "today" : at < 2 || at > 32 ? "off" : ""}">${[4, 9, 12, 20, 25, 29].includes(at) ? `<em class="${at % 3 ? "" : "gold"}"></em>` : ""}${[9, 25].includes(at) ? "<em class='gold'></em>" : ""}</u>`)}</div>`, "front"),

  reminders: () => svg(`<circle cx="320" cy="200" r="150" fill="#2f8cff" opacity=".2" filter="url(#soft)"/><circle cx="320" cy="200" r="118" fill="url(#pane)" stroke="#a9dcff" stroke-width="3"/>
      ${range(60, at => `<path d="M320 94v${at % 5 ? 6 : 14}" stroke="${at % 5 ? "#8cc6f4" : "#f2fbff"}" stroke-width="${at % 5 ? 2 : 4}" stroke-linecap="round" transform="rotate(${at * 6} 320 200)"/>`)}
      <path d="M320 200V82A118 118 0 0 1 422.2 259z" fill="#ffd27a" opacity=".24"/><path d="M320 82A118 118 0 0 1 422.2 259" fill="none" stroke="url(#gold)" stroke-width="8" stroke-linecap="round" filter="url(#glow)"/>
      <path d="M320 200V124.01" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M320 200l58 33" stroke="#ffd98a" stroke-width="7" stroke-linecap="round" filter="url(#glow)"/><circle cx="320" cy="200" r="9" fill="#fff"/><circle cx="422.2" cy="259" r="12" fill="#ffe9bd" filter="url(#glow)"/>`),

  lists: () => panel("left:178px;top:62px;width:290px;height:274px;padding:30px 28px;transform:rotateY(-18deg) rotateX(6deg) rotateZ(1.5deg) translateZ(20px)", range(5, at => `<div class="row" style="margin-bottom:21px"><s class="tick ${at < 3 ? "on" : ""}">${at < 3 ? '<svg viewBox="0 0 24 24"><path d="M5 13l5 5 9-11" fill="none" stroke="#3b2503" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ""}</s>${line([54, 70, 46, 64, 38][at], at < 3 ? "dim" : "bright", "height:10px")}</div>`), "front"),

  cook: () => svg(`<ellipse cx="320" cy="322" rx="190" ry="30" fill="#ff9a3c" opacity=".5" filter="url(#soft)"/>
      ${range(9, at => { const x = 212 + at * 27, tall = 30 + 16 * chance(at); return `<path d="M${x - 9} 330q-7-14 9-${tall}q16 ${tall - 14} 9 ${tall}z" fill="url(#fire)" filter="url(#glow)"/>`; })}
      <g filter="url(#glow)">${range(3, at => `<path d="M${268 + at * 52} ${122 - at % 2 * 10}c-22-26 22-40 0-${66 + at % 2 * 12}" fill="none" stroke="#d6f1ff" stroke-width="7" stroke-linecap="round" opacity="${[.5, .75, .5][at]}"/>`)}</g>
      <path d="M196 196h-34q-12 0-12 12v8q0 12 12 12h34M444 196h34q12 0 12 12v8q0 12-12 12h-34" fill="none" stroke="#a9dcff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M192 160h256v96q0 44-44 44H236q-44 0-44-44z" fill="url(#pane)" stroke="#d6f1ff" stroke-width="3.5"/><path d="M194 198q32-15 63 0t63 0t63 0t63 0v58q0 42-42 42H236q-42 0-42-42z" fill="url(#gold)" opacity=".62"/>
      ${range(7, at => `<circle cx="${222 + at * 33}" cy="${226 + 44 * chance(at + 5)}" r="${4 + 6 * chance(at + 9)}" fill="#fff6dc" opacity=".72"/>`)}
      <path d="M208 172v84q0 26 22 30" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"/><rect x="180" y="148" width="280" height="17" rx="8.5" fill="url(#ice)" filter="url(#glow)"/>`),

  track: () => page("left:128px;top:74px;width:206px;height:252px;transform:rotateY(20deg) rotateZ(-3deg) translateZ(-50px)", 2)
    + panel("left:288px;top:70px;width:250px;height:246px;transform:rotateY(-14deg) translateZ(40px)", svg(`<path d="M30 190h190M30 140h190M30 90h190" stroke="#9cc8ff" stroke-opacity=".25" stroke-width="2"/>
      ${range(7, at => { const tall = [46, 82, 60, 110, 74, 96, 138][at]; return `<rect x="${36 + at * 26}" y="${190 - tall}" width="15" height="${tall}" rx="5" fill="url(#${at === 6 ? "gold" : "ice"})" ${at === 6 ? 'filter="url(#glow)"' : 'opacity=".82"'}/>`; })}`, "0 0 250 246"), "front"),

  mail: () => page("left:234px;top:44px;height:210px;transform:translateZ(-20px)", 3)
    + svg(`<path d="M170 178q0-16 16-16h268q16 0 16 16v132q0 16-16 16H186q-16 0-16-16z" fill="#1d5cc0" fill-opacity=".5" stroke="#a9dcff" stroke-width="2.5"/><path d="M172 320l118-88q30-22 60 0l118 88" fill="url(#ice)" fill-opacity=".34" stroke="#d6f1ff" stroke-width="2.5"/>
      <path d="M170 176l122 92q28 20 56 0l122-92v134q0 16-16 16H186q-16 0-16-16z" fill="url(#ice)" fill-opacity=".52" stroke="#eafaff" stroke-width="2.5" filter="url(#glow)"/><circle cx="464" cy="166" r="20" fill="url(#gold)" filter="url(#glow)"/>`),

  meeting: () => svg(`<g filter="url(#glow)">${range(41, at => {
      const tall = 14 + 96 * Math.exp(-(((at - 11) / 7) ** 2)) * (.45 + .55 * chance(at)) + 110 * Math.exp(-(((at - 29) / 7) ** 2)) * (.4 + .6 * chance(at + 60));
      return `<rect x="${113 + at * 10.2}" y="${146 - tall / 2}" width="5.4" height="${tall}" rx="2.7" fill="${at < 21 ? "#8fd8ff" : "#ffd27a"}"/>`;
    })}</g>`)
    + panel("left:122px;top:226px;width:200px;height:88px;padding:20px", range(3, at => line([92, 78, 54][at])))
    + panel("left:322px;top:246px;width:196px;height:88px;padding:20px", range(3, at => line([88, 96, 40][at], "gold")), "warm"),

  jobs: () => svg(`<g fill="none" stroke="#9ad8ff" stroke-width="3.5" stroke-dasharray="1 9" stroke-linecap="round"><path d="M200 116C262 116 268 180 340 190"/><path d="M182 208C230 208 270 204 340 200"/><path d="M212 300C262 300 268 226 340 212"/></g>
      ${[[164, 116], [146, 208], [176, 300]].map(([x, y], at) => `<circle cx="${x}" cy="${y}" r="44" fill="#4aa8ff" opacity=".35" filter="url(#soft)"/><circle cx="${x}" cy="${y}" r="25" fill="${at === 1 ? "url(#gold)" : "url(#ice)"}" filter="url(#glow)"/><circle cx="${x}" cy="${y}" r="36" fill="none" stroke="#a9dcff" stroke-width="2" opacity=".45"/><path d="M${x} ${y - 36}A36 36 0 ${["1 1", "0 1", "1 1"][at]} ${[`${x - 36} ${y}`, `${x + 36} ${y}`, `${x} ${y + 36}`][at]}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`).join("")}`)
    + page("left:336px;top:70px;height:262px;width:196px;transform:rotateY(-18deg) translateZ(30px)", 0, "front"),

  sites: () => panel("left:130px;top:66px;width:384px;height:262px;transform:rotateY(-14deg) rotateX(5deg) translateZ(10px)", `${bar(true)}<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;padding:18px">${range(6, at => `<div class="offer ${at === 1 ? "gold" : ""}"><b></b>${line(80)}${line(48, at === 1 ? "gold" : "")}</div>`)}</div>`, "front")
    + svg(`<circle cx="338" cy="186" r="30" fill="none" stroke="#ffd98a" stroke-width="4" opacity=".75"/>${pointer(334, 182)}`),

  // Maps has a picture of the real screen on its card. This one stands on its first page, where no map is saved yet.
  map: () => panel("left:150px;top:96px;width:340px;height:236px;transform:rotateX(56deg) rotateZ(-24deg)", svg(`
      <path d="M-10 150C70 120 110 190 190 160S300 90 360 120" fill="none" stroke="#8fd8ff" stroke-width="24" stroke-opacity=".55"/>
      <rect x="54" y="58" width="62" height="34" rx="6" fill="#7be0b0" opacity=".55"/><rect x="242" y="126" width="46" height="66" rx="6" fill="#7be0b0" opacity=".5"/>
      ${range(9, at => `<rect x="${[56, 86, 146, 180, 146, 186, 242, 56, 150][at]}" y="${[14, 14, 14, 14, 60, 60, 58, 214, 214][at]}" width="${[22, 26, 26, 34, 30, 28, 44, 60, 64][at]}" height="${[22, 22, 22, 22, 32, 32, 34, 16, 16][at]}" rx="4" fill="#dff3ff" opacity=".34"/>`)}
      <g stroke="#f2fbff" stroke-linecap="round" fill="none"><path d="M40-10v260M130-10v260M228-10v260M300-10v260M-10 46h360M-10 104h360M-10 204h360" stroke-width="5" stroke-opacity=".62"/><path d="M-10 236L228 46l130-70" stroke="url(#gold)" stroke-width="8" filter="url(#glow)"/></g>`, "0 0 340 236"), "front")
    + svg(`<ellipse cx="350" cy="196" rx="26" ry="8" fill="#ffc45a" opacity=".8" filter="url(#soft)"/><path d="M350 194c-36-52-52-76-52-104a52 52 0 0 1 104 0c0 28-16 52-52 104z" fill="url(#gold)" stroke="#fff3cf" stroke-width="3" filter="url(#glow)"/><circle cx="350" cy="90" r="19" fill="#0d2148" opacity=".85"/>`),

  // A page with one line that is new, and the eye that saw it (PAGE-WATCH-1).
  watch: () => panel("left:112px;top:58px;width:300px;height:276px;transform:rotateY(16deg) rotateX(4deg)", `${bar()}<div style="padding:20px 24px">${line(58, "bright", "height:12px;margin-bottom:18px")}${range(3, at => line([92, 84, 70][at]))}<div style="margin:16px -10px;padding:13px 10px 2px;border-radius:9px;background:rgb(255 200 100/.24)">${line(64, "gold", "height:11px")}</div>${range(3, at => line([88, 94, 46][at]))}</div>`, "front")
    + svg(`<g transform="translate(424 212)"><circle r="104" fill="#ffc45a" opacity=".3" filter="url(#soft)"/><path d="M-104 0S-62-66 0-66 104 0 104 0 62 66 0 66-104 0-104 0z" fill="#0c2a63" fill-opacity=".86" stroke="url(#ice)" stroke-width="7" stroke-linejoin="round" filter="url(#glow)"/><circle r="40" fill="url(#gold)" filter="url(#glow)"/><circle r="17" fill="#0d2148"/><circle cx="-12" cy="-13" r="8" fill="#fff"/></g>`),
  home: () => svg(`<ellipse cx="320" cy="326" rx="190" ry="26" fill="#ffc860" opacity=".4" filter="url(#soft)"/><path d="M320 70L486 194h-28v126q0 8-8 8H190q-8 0-8-8V194h-28z" fill="url(#pane)" stroke="#c4e8ff" stroke-width="4" stroke-linejoin="round" filter="url(#glow)"/>
      ${[226, 350].map(x => `<rect x="${x - 14}" y="194" width="92" height="82" fill="#ffc45a" opacity=".6" filter="url(#soft)"/><rect x="${x}" y="208" width="64" height="54" rx="6" fill="url(#gold)" filter="url(#glow)"/><path d="M${x + 32} 208v54M${x} 235h64" stroke="#a7691a" stroke-width="3" opacity=".6"/>`).join("")}
      ${range(3, at => `<path d="M${304 - at * 13} ${162 - at * 13}a${22 + at * 18} ${22 + at * 18} 0 0 1 ${32 + at * 26} 0" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity="${1 - at * .25}"/>`)}<circle cx="320" cy="176" r="6" fill="#fff"/>`),

  lessons: () => svg(`<circle cx="320" cy="104" r="96" fill="#ff9a3e" opacity=".5" filter="url(#soft)"/>${range(30, at => {
      const angle = -Math.PI / 2 + (chance(at) - .5) * 1.9, far = 26 + chance(at + 40) * 80;
      return `<circle cx="${320 + Math.cos(angle) * far}" cy="${134 + Math.sin(angle) * far}" r="${1.6 + chance(at + 9) * 3.6}" fill="${at % 3 ? "#ffd27a" : "#fff4cf"}" filter="url(#glow)"/>`;
    })}
      <path d="M292 136h56l170 200H122z" fill="url(#rock)" stroke="#8fc8ff" stroke-width="2.5"/>${range(4, at => `<path d="M${262 - at * 36} ${172 + at * 42}q${58 + at * 36} ${18 + at * 5} ${116 + at * 72} 0" fill="none" stroke="#8fc8ff" stroke-width="2" opacity="${.55 - at * .08}"/>`)}
      <path d="M306 134h28q-4 56 6 106 10 38 52 56 14 28-72 30-86-2-72-30 42-18 52-56 10-50 6-106z" fill="url(#fire)" filter="url(#glow)"/><path d="M318 216q-40 8-66 34M322 190q36 10 58 34" stroke="url(#fire)" stroke-width="8" fill="none" stroke-linecap="round"/>
      <path d="M300 136q-20 26-42 62M340 136q16 34 36 52" stroke="#ff9a3e" stroke-width="7" fill="none" stroke-linecap="round" filter="url(#glow)"/>`),

  translate: () => svg(`<path d="M146 84h196q18 0 18 18v84q0 18-18 18H222l-40 34 4-34h-40q-18 0-18-18v-84q0-18 18-18z" fill="url(#ice)" fill-opacity=".8" stroke="#eafaff" stroke-width="2.5" filter="url(#glow)"/>
      ${[[0, 172], [1, 138], [2, 92]].map(([at, wide]) => `<rect x="156" y="${112 + at * 25}" width="${wide}" height="9" rx="4.5" fill="#0f3f8f" opacity=".8"/>`).join("")}
      <path d="M298 206h196q18 0 18 18v84q0 18-18 18h-40l4 32-40-32H298q-18 0-18-18v-84q0-18 18-18z" fill="url(#gold)" fill-opacity=".9" stroke="#fff3d6" stroke-width="2.5" filter="url(#glow)"/>
      ${[[0, 150], [1, 176], [2, 110]].map(([at, wide]) => `<rect x="310" y="${234 + at * 25}" width="${wide}" height="9" rx="4.5" fill="#6b4208" opacity=".8"/>`).join("")}
      <g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"><path d="M394 128q64 4 66 48M446 164l14 14 12-16"/><path d="M262 298q-54-4-56-36M192 276l14-14 14 14"/></g>`),

  wiki: () => page("left:134px;top:86px;transform:rotateY(28deg) translateZ(-90px);opacity:.7", -1) + page("left:334px;top:86px;transform:rotateY(-28deg) translateZ(-90px);opacity:.7", -1)
    + panel("left:186px;top:66px;width:268px;height:264px;padding:24px;transform:translateZ(40px)", `${line(46, "bright", "height:12px;margin-bottom:18px")}<div class="mars"></div>${range(8, at => line(at < 4 ? [46, 52, 40, 50][at] : [96, 90, 98, 62][at - 4], at === 5 ? "gold" : "", at === 4 ? "clear:both" : ""))}`, "front"),
  // What Studio makes: the four cards on its first page (ui/assets/start/make-*.webp, cut like the cards in Explore).
  "make-slides": () => panel("left:96px;top:96px;width:300px;height:190px;padding:26px;transform:rotateY(26deg) rotateZ(-5deg) translateZ(-130px);opacity:.75", line(52, "bright", "height:11px;margin-bottom:20px") + range(4, at => line([80, 66, 74, 40][at])))
    + panel("left:250px;top:90px;width:300px;height:190px;padding:26px;transform:rotateY(-26deg) rotateZ(5deg) translateZ(-130px);opacity:.75", `<div style="display:flex;align-items:end;gap:14px;height:100%">${range(5, at => `<i style="flex:1;height:${[34, 52, 46, 74, 96][at]}%;border-radius:7px 7px 3px 3px;background:rgb(228 244 255/.6)"></i>`)}</div>`)
    + panel("left:150px;top:84px;width:340px;height:220px;transform:translateZ(50px)", `<div style="position:absolute;left:28px;top:44px;width:128px">${line(96, "bright", "height:13px")}${line(70, "bright", "height:13px;margin-bottom:22px")}${line(40, "gold")}${line(88)}${line(74)}${line(82)}</div>
      <svg viewBox="0 0 160 220" style="position:absolute;right:0;top:0;width:160px;height:220px"><g fill="none" stroke="#d9f0ff" stroke-width="1.6" opacity=".7"><ellipse cx="80" cy="110" rx="34" ry="34"/><ellipse cx="80" cy="110" rx="62" ry="62"/></g><circle cx="80" cy="110" r="17" fill="url(#gold)" filter="url(#glow)"/><circle cx="107" cy="89" r="7" fill="url(#ice)" filter="url(#glow)"/><circle cx="27" cy="142" r="9" fill="url(#ice)" filter="url(#glow)"/></svg>`, "front"),
  "make-document": () => page("left:150px;top:78px;width:190px;height:248px;transform:rotateY(24deg) rotateZ(-6deg) translateZ(-120px);opacity:.75", -1)
    + page("left:306px;top:78px;width:190px;height:248px;transform:rotateY(-24deg) rotateZ(6deg) translateZ(-120px);opacity:.75", -1)
    + panel("left:212px;top:52px;width:216px;height:286px;padding:26px 24px;transform:translateZ(50px)", `${line(72, "bright", "height:13px")}${line(44, "gold", "margin-bottom:18px")}<div style="height:74px;border-radius:9px;margin-bottom:16px;background:linear-gradient(170deg,#cfeaff,#5ea9f2 52%,#1d5cc0 53%,#123f8c);position:relative;overflow:hidden"><b style="position:absolute;right:26px;top:13px;width:22px;height:22px;border-radius:50%;background:#ffe7b0;box-shadow:0 0 18px #ffc45a"></b></div>${range(6, at => line([96, 88, 93, 78, 95, 52][at]))}`, "front"),
  "make-sheet": () => panel("left:120px;top:58px;width:350px;height:262px;padding:18px;transform:rotateY(12deg) rotateX(6deg)", `<div style="display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;gap:6px">${range(28, at => { const row = at / 4 | 0, col = at % 4; return `<i style="height:26px;border-radius:5px;display:flex;align-items:center;padding:0 8px;background:${row === 0 ? "rgb(255 210 122/.92)" : row === 6 ? "rgb(228 244 255/.5)" : `rgb(228 244 255/${col ? ".16" : ".28"})`}"><b style="height:6px;border-radius:5px;width:${col ? 40 + chance(at) * 40 : 50 + chance(at) * 40}%;margin-left:${col ? "auto" : 0};background:${row === 0 ? "#6b4208" : "rgb(240 249 255/.85)"}"></b></i>`; })}</div>`)
    + panel("left:352px;top:158px;width:200px;height:168px;padding:22px;transform:rotateY(-14deg) translateZ(70px)", `<div style="display:flex;align-items:end;gap:12px;height:100%">${range(5, at => `<i style="flex:1;height:${[42, 60, 50, 78, 100][at]}%;border-radius:7px 7px 3px 3px;background:${at === 4 ? "linear-gradient(180deg,#fff0c8,#ffc45a);box-shadow:0 0 24px #ffc45a" : "linear-gradient(180deg,#f2fbff,#7cc4ff)"}"></i>`)}</div>`, "front"),
  "make-picture": () => panel("left:140px;top:50px;width:360px;height:286px;transform:rotateY(-10deg) rotateX(3deg)", `<svg viewBox="0 0 360 286" style="display:block;width:100%;height:100%" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#07143c"/><stop offset=".6" stop-color="#1f4f9e"/><stop offset="1" stop-color="#5a8fd0"/></linearGradient><linearGradient id="beam" x1="1" y1="0" x2="0" y2="0"><stop stop-color="#fff3cf" stop-opacity=".95"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></linearGradient><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2f74c9"/><stop offset="1" stop-color="#06133a"/></linearGradient></defs>
      <rect width="360" height="286" fill="url(#dusk)"/>${range(26, at => `<circle cx="${chance(at + 7) * 360}" cy="${chance(at + 61) * 120}" r="${.6 + chance(at + 5) * 1.2}" fill="#fff" opacity="${.3 + chance(at + 31) * .6}"/>`)}
      <path d="M0 130q60-34 120-12t120-8 120 4v90H0z" fill="#2a5cab" opacity=".45"/><path d="M252 92L-20 30v92z" fill="url(#beam)" opacity=".8"/><path d="M268 92l110-26v52z" fill="#ffe7b0" opacity=".45"/>
      <rect y="196" width="360" height="90" fill="url(#sea)"/><path d="M96 286C140 232 190 212 240 200q50-6 120 48v38z" fill="#0b1c46"/><path d="M245 108h30l10 92h-50z" fill="#eef7ff"/><path d="M243 128h34l3 22h-40zM238 172h44l2 20h-48z" fill="#d8573c"/><rect x="240" y="100" width="40" height="8" rx="2" fill="#12306e"/><rect x="248" y="80" width="24" height="20" rx="3" fill="#ffe7a8" filter="url(#glow)"/><path d="M243 81l17-17 17 17z" fill="#12306e"/>
      ${range(5, at => `<path d="M${-20 + at * 9} ${214 + at * 15}q26-${13 - at} 52 0t52 0 52 0 52 0 52 0 52 0 52 0 52 0" fill="none" stroke="#d9f0ff" stroke-width="${2.6 - at * .3}" opacity="${.75 - at * .12}"/>`)}</svg>`, "photo"),
  // A strip of film with a ship sailing on from picture to picture, and the sign to start it.
  "make-video": () => svg(`<g transform="rotate(-7 320 200)"><path d="M-30 96h700v208h-700z" fill="#0b1f4d" fill-opacity=".86" stroke="url(#ice)" stroke-width="2.5" filter="url(#glow)"/>${range(20, at => `<g fill="#cfeaff" opacity=".8"><rect x="${-18 + at * 35}" y="106" width="17" height="13" rx="3.500"/><rect x="${-18 + at * 35}" y="281" width="17" height="13" rx="3.500"/></g>`)}
      ${range(3, at => { const x = 14 + at * 208, sail = 40 + at * 44; return `<svg x="${x}" y="130" width="196" height="140" viewBox="0 0 196 140"><rect width="196" height="140" rx="9" fill="#2c6cc4"/><rect width="196" height="88" fill="#17408e"/><circle cx="${150 - at * 14}" cy="${34 + at * 12}" r="16" fill="#ffd27a"/><path d="M${sail} 34v50h34z" fill="#f4faff"/><path d="M${sail - 5} 44v40h-22z" fill="#bfe0ff"/><path d="M${sail - 32} 88h72l-12 17h-48z" fill="#ffb95a"/>${range(3, row => `<path d="M${-40 + at * 12 + row * 9} ${103 + row * 13}q20-9 40 0t40 0 40 0 40 0 40 0 40 0" fill="none" stroke="#d9f0ff" stroke-width="2.4" opacity="${.8 - row * .2}"/>`)}</svg>`; })}</g>
      <circle cx="320" cy="200" r="78" fill="#ffc45a" opacity=".45" filter="url(#soft)"/><circle cx="320" cy="200" r="50" fill="url(#gold)" stroke="#fff3d6" stroke-width="3" filter="url(#glow)"/><path d="M306 176l38 24-38 24z" fill="#5b3a08" stroke="#5b3a08" stroke-width="7" stroke-linejoin="round"/>`),
  // Pages in order, and the front one is signed by hand.
  // A sheet of glass cells, one column in gold, the chosen cell lit, and what it adds up to in front.
  sheet: () => {
    const cols = [96, 86, 86, 86], x = at => 26 + cols.slice(0, at).reduce((sum, one) => sum + one, 0), cell = (row, column) => { const top = 24 + row * 34, head = row === 0, gold = column === 3; return `<rect x="${x(column)}" y="${top}" width="${cols[column] - 6}" height="28" rx="5" fill="${head ? "rgb(154 212 255/.34)" : gold ? "rgb(255 210 122/.2)" : "rgb(120 180 255/.1)"}" stroke="${head ? "rgb(190 228 255/.7)" : gold ? "rgb(255 210 122/.6)" : "rgb(140 200 255/.28)"}"/><rect x="${x(column) + (column ? cols[column] - 18 - (22 + chance(row * 5 + column) * 32) : 10)}" y="${top + 11}" width="${column ? 22 + chance(row * 5 + column) * 32 : 36 + chance(row + 2) * 34}" height="6" rx="3" fill="${head ? "#eaf7ff" : gold ? "url(#gold)" : "rgb(200 230 255/.62)"}"/>`; };
    return panel("width:400px;height:262px;left:96px;top:62px;transform:rotateY(-17deg) rotateX(9deg) rotateZ(-2deg)", `<svg viewBox="0 0 400 262" style="position:absolute;inset:0;width:100%;height:100%">${range(7, row => range(4, column => cell(row, column)))}<rect x="${x(3) - 2}" y="${24 + 6 * 34 - 2}" width="${cols[3] - 2}" height="32" rx="7" fill="rgb(255 210 122/.35)" stroke="#fff3cf" stroke-width="3" filter="url(#glow)"/></svg>`)
      + svg('<g filter="url(#glow)"><path d="M548 196h-74l38 46-38 46h74" fill="none" stroke="url(#gold)" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/></g>');
  },
  pdf: () => page("left:118px;top:92px;transform:rotateY(24deg) rotateZ(-6deg) translateZ(-110px);opacity:.75", -1)
    + page("left:352px;top:92px;transform:rotateY(-24deg) rotateZ(6deg) translateZ(-110px);opacity:.75", -1)
    + panel("left:216px;top:62px;width:208px;height:272px;padding:28px 24px;transform:translateZ(60px)", line(58, "bright", "height:10px;margin-bottom:18px") + range(6, at => line([96, 88, 94, 72, 92, 48][at]))
      + `<svg viewBox="0 0 160 70" style="display:block;width:100%;margin-top:8px;overflow:visible"><path d="M4 58h152" stroke="#bfe6ff" stroke-width="1.6" opacity=".7"/><path d="M12 48C28 8 48 0 45 22 42 44 26 54 32 38 38 24 54 26 52 38 51 46 62 42 66 32 70 24 78 26 74 38 72 46 84 42 90 30 96 20 104 22 98 38 96 48 118 40 148 26" fill="none" stroke="url(#gold)" stroke-width="4.200" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"/></svg>`, "front"),
  // One word in the middle and its neighbours: alike in blue, the opposite in gold.
  words: () => svg([[150, 96], [494, 92], [112, 218], [532, 222], [198, 322]].map(([x, y]) => `<path d="M320 196L${x} ${y}" stroke="#9fdcff" stroke-width="2.500" opacity=".75"/>`).join("") + `<path d="M320 196L454 328" stroke="#ffd27a" stroke-width="3" filter="url(#glow)"/>`)
    + [[150, 96, 116], [494, 92, 96], [112, 218, 92], [532, 222, 118], [198, 322, 104]].map(([x, y, wide]) => panel(`left:${x - wide / 2 - 16}px;top:${y - 21}px;width:${wide + 32}px;height:42px;padding:16px;border-radius:30px`, line(100, "bright", "height:9px;margin:0"))).join("")
    + panel("left:384px;top:305px;width:140px;height:46px;padding:18px;border-radius:30px", line(100, "gold", "height:9px;margin:0"), "warm")
    + panel("left:208px;top:150px;width:224px;height:92px;padding:0;border-radius:50px;display:grid;place-items:center", `<i style="width:142px;height:18px;border-radius:12px;background:linear-gradient(90deg,#fff,#a9e2ff);box-shadow:0 0 26px #8fe0ff"></i>`, "front"),
  // Three tries of a word without a letter in it: dark, a ring, and the last one all gold on a line of light.
  guess: () => svg([["no", "near", "no", "no", "near"], ["near", "right", "no", "near", "no"], ["right", "right", "right", "right", "right"]].map((row, y) => (y === 2 ? `<path d="M128 308h384" stroke="#ffd27a" stroke-width="3" filter="url(#glow)"/>` : "") + row.map((mark, x) => {
    const at = `cx="${128 + x * 96}" cy="${92 + y * 108}"`;
    return mark === "right" ? `<circle ${at} r="36" fill="url(#gold)" filter="url(#glow)"/>` : mark === "near" ? `<circle ${at} r="34" fill="#5aaaff" fill-opacity=".2" stroke="url(#ice)" stroke-width="6"/>` : `<circle ${at} r="35" fill="#0b1c44" fill-opacity=".85" stroke="#9fdcff" stroke-opacity=".35" stroke-width="1.500"/>`;
  }).join("")).join("")),
  // A ball in the air, and under it the chance of each side as one bar of light.
  sports: () => svg(`<ellipse cx="320" cy="164" rx="150" ry="120" fill="#ffc45a" opacity=".2" filter="url(#soft)"/><path d="M112 262C178 92 262 60 320 60" fill="none" stroke="#9fdcff" stroke-width="3" stroke-dasharray="2 13" stroke-linecap="round" filter="url(#glow)"/>
      <circle cx="320" cy="160" r="94" fill="#0f2c66" fill-opacity=".9" stroke="url(#gold)" stroke-width="5" filter="url(#glow)"/><g fill="none" stroke="url(#gold)" stroke-width="5" stroke-linecap="round"><path d="M226 160h188M320 66v188M256 91c34 42 34 96 0 138M384 91c-34 42-34 96 0 138"/></g>
      <g filter="url(#glow)"><path d="M130 326h228" stroke="url(#gold)" stroke-width="24" stroke-linecap="round"/><path d="M394 326h116" stroke="url(#ice)" stroke-width="24" stroke-linecap="round"/></g>`),
  // Candles climbing, with their average through them. The prices of nothing.
  markets: () => panel("left:104px;top:62px;width:432px;height:276px;border-radius:22px;transform:rotateY(-10deg) rotateX(5deg)", `<svg viewBox="0 0 432 276" width="100%" height="100%">${range(4, at => `<path d="M0 ${54 + at * 56}h432" stroke="#e0f2ff" stroke-opacity=".16"/>`)}${[[196, 40, 1], [178, 34, 1], [186, 30, 0], [150, 52, 1], [140, 28, 1], [152, 34, 0], [120, 48, 1], [96, 44, 1], [108, 28, 0], [66, 58, 1]].map(([y, tall, up], at) => `<g fill="${up ? "url(#ice)" : "url(#gold)"}" ${at === 9 ? 'filter="url(#glow)"' : ""}><rect x="${41 + at * 38}" y="${y - 16}" width="3" height="${tall + 32}" rx="1.5"/><rect x="${32 + at * 38}" y="${y}" width="21" height="${tall}" rx="5"/></g>`).join("")}<path d="M30 236C110 226 170 196 230 176S340 134 402 84" fill="none" stroke="url(#gold)" stroke-width="5" stroke-linecap="round" filter="url(#glow)"/></svg>`, "front"),
  // An open book with a light that lies on one of its lines, as when she reads it.
  books: () => svg(`<g filter="url(#glow)"><path d="M320 118C270 84 176 78 104 98v196c72-20 166-14 216 20 50-34 144-40 216-20V98c-72-20-166-14-216 20z" fill="url(#pane)" stroke="url(#ice)" stroke-width="3"/><path d="M320 118v196" stroke="#dff4ff" stroke-opacity=".7" stroke-width="2.500"/></g>`
    + range(6, at => `<path d="M136 ${134 + at * 25}c54-9 106-5 152 13" fill="none" stroke="${at === 2 ? "url(#gold)" : "#dff4ff"}" stroke-opacity="${at === 2 ? 1 : .55}" stroke-width="${at === 2 ? 9 : 6}" stroke-linecap="round"${at === 2 ? ' filter="url(#glow)"' : ""}/><path d="M352 ${147 + at * 25}c46-18 98-22 152-13" fill="none" stroke="#dff4ff" stroke-opacity=".55" stroke-width="6" stroke-linecap="round"/>`)),
  // The scales, level, and one side in gold.
  law: () => svg(`<g fill="none" stroke="url(#ice)" stroke-linecap="round" stroke-linejoin="round"><path d="M320 84v214M250 312h140" stroke-width="12" filter="url(#glow)"/><path d="M168 128c56-6 100-14 152-26 52 12 96 20 152 26" stroke-width="10" filter="url(#glow)"/><path d="M168 130l-58 112M168 130l58 112M472 130l-58 112M472 130l58 112" stroke-width="3" stroke-opacity=".8"/></g><circle cx="320" cy="78" r="16" fill="url(#gold)" filter="url(#glow)"/><path d="M98 242h140c-6 42-34 62-70 62s-64-20-70-62z" fill="url(#pane)" stroke="#8fd8ff" stroke-width="4"/><path d="M402 242h140c-6 42-34 62-70 62s-64-20-70-62z" fill="url(#gold)" filter="url(#glow)"/>`),
  // Three blocks a child knows, and the line a finger drew under them.
  kids: () => [["left:96px;top:96px;transform:rotateY(14deg) rotateZ(-8deg)", "A", "#ffd27a"], ["left:246px;top:66px;transform:rotateZ(3deg) translateZ(40px)", "B", "#8fd8ff"], ["left:398px;top:98px;transform:rotateY(-14deg) rotateZ(9deg)", "3", "#ffb0c8"]].map(([style, sign, color]) => panel(`${style};width:148px;height:148px;border-radius:30px;display:grid;place-items:center`, `<b style="font:700 104px/1 DM Sans,system-ui,sans-serif;color:${color};text-shadow:0 0 26px ${color}">${sign}</b>`, "front")).join("")
    + svg(`<path d="M116 312c46-52 82-52 118 0s74 52 112 0 76-50 112-6" fill="none" stroke="url(#gold)" stroke-width="13" stroke-linecap="round" filter="url(#glow)"/><circle cx="462" cy="310" r="17" fill="#fff" filter="url(#glow)"/>`),
  // Blocks snapped together, and the light on its way to the gate (CODE-BLOCKS-1).
  coding: () => svg(`<g transform="translate(70 62) rotate(-4)">${[["#2fae6b", 0, 0, 150], ["#e08a1e", 0, 62, 210], ["#3d8ff0", 34, 124, 150], ["#1ba5b4", 34, 186, 170]].map(([color, x, y, wide]) => `<path d="M${x} ${y + 12}q0-12 12-12h16c4 0 4 9 10 9h16c6 0 6-9 10-9h${wide - 76}q12 0 12 12v34q0 12-12 12h-${wide - 76}c-4 0-4 9-10 9h-16c-6 0-6-9-10-9h-16q-12 0-12-12z" fill="${color}" stroke="#ffffff88" stroke-width="2"/><rect x="${x + 22}" y="${y + 25}" width="${wide - 66}" height="9" rx="4.500" fill="#ffffffcc"/>`).join("")}<path d="M0 118h34v136h176q12 0 12 12v14q0 12-12 12H12q-12 0-12-12z" fill="#e08a1e" stroke="#ffffff88" stroke-width="2"/></g>`)
    + svg(`${[[340, 262], [412, 262], [412, 190], [484, 190], [484, 118]].map(([x, y]) => `<rect x="${x}" y="${y}" width="64" height="64" rx="14" fill="url(#pane)" stroke="#bfe4ff" stroke-width="2"/>`).join("")}<path d="M500 170v-24a16 16 0 0 1 32 0v24" fill="none" stroke="url(#gold)" stroke-width="9" stroke-linecap="round" filter="url(#glow)"/><circle cx="444" cy="222" r="17" fill="#fff" filter="url(#glow)"/>`),
  // A box of the board with some of its numbers, and the one that was missing in gold.
  sudoku: () => panel("left:176px;top:56px;width:288px;height:288px;padding:0;border-radius:22px;display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);transform:rotateY(-12deg) rotateX(6deg)", [5, 0, 8, 0, 7, 2, 9, 4, 0].map((number, at) => `<i style="display:grid;place-items:center;font:600 54px/1 DM Sans,system-ui,sans-serif;color:${at === 4 ? "#2a1a02" : "#f2fbff"};border:0 solid rgb(224 242 255/.45);border-width:0 ${at % 3 < 2 ? 1.5 : 0}px ${at < 6 ? 1.5 : 0}px 0;text-shadow:${at === 4 ? "none" : "0 0 16px #59c4ff"};${at === 4 ? "background:linear-gradient(160deg,#fff0c8,#ffc45a);box-shadow:0 0 40px #ffc45a" : ""}">${number || ""}</i>`).join(""), "front"),
  // A finished page with its name in gold, and an older one behind it (RESUME-1).
  resume: () => page("left:150px;top:78px;width:196px;height:256px;transform:rotateY(22deg) rotateZ(-5deg) translateZ(-60px);opacity:.75", 9)
    + panel("left:270px;top:36px;width:236px;height:318px;padding:0;overflow:hidden;transform:rotateY(-14deg) translateZ(30px)", `<div style="height:84px;background:linear-gradient(120deg,#fff0c8,#ffc45a);box-shadow:0 0 34px rgb(255 196 90/.55)"></div><div style="position:absolute;left:22px;top:20px;width:44px;height:44px;border-radius:50%;background:#173a70"></div><i class="line" style="position:absolute;left:82px;top:28px;width:112px;height:11px;margin:0;background:#173a70"></i><i class="line" style="position:absolute;left:82px;top:50px;width:74px;margin:0;background:#173a70;opacity:.6"></i><div style="padding:22px">${[54, 92, 78, 0, 46, 88, 96, 70, 0, 40, 84].map(width => width ? line(width, width < 56 ? "gold" : "", "margin-bottom:12px") : `<div style="height:8px"></div>`).join("")}</div>`, "front"),
  // Three players and what they have, the first of them in gold with a crown (SCORES-1).
  scores: () => `<div style="position:absolute;inset:0;transform:rotateY(-10deg) rotateX(5deg)">${[["128", 58, 150, true], ["96", 44, 150], ["71", 52, 110]].map(([points, name, bar, best], at) => panel(`left:${best ? 100 : 128}px;top:${46 + at * 106 + (at ? 14 : 0)}px;width:${best ? 440 : 384}px;height:${best ? 104 : 88}px;padding:0;border-radius:24px;${best ? "border:2px solid #ffd27a;box-shadow:0 0 44px rgb(255 196 90/.45)" : ""}`, `<svg viewBox="0 0 24 24" style="position:absolute;left:24px;top:50%;width:${best ? 52 : 40}px;translate:0 -50%;fill:${best ? "#ffc45a" : "#8fd4ff"};opacity:${best ? 1 : .75}">${best ? `<path d="M3.500 8l4.200 3.600L12 5l4.300 6.600L20.500 8l-1.600 10H5.100z"/>` : `<circle cx="12" cy="8" r="4.500"/><path d="M3.500 21a8.500 8.500 0 0 1 17 0z"/>`}</svg><i class="line" style="position:absolute;left:100px;top:50%;margin:0;translate:0 -50%;width:${bar}px"></i><b style="position:absolute;right:28px;top:50%;translate:0 -50%;font:650 ${best ? 62 : 46}px/1 DM Sans,system-ui,sans-serif;color:${best ? "#ffd98a" : "#f2fbff"};text-shadow:0 0 18px ${best ? "#ffb52e" : "#59c4ff"}">${points}</b>`, best ? "front" : "")).join("")}</div>`,
  // Two words that share a letter: her name, the same in every language, and a god's (CROSSWORD-1).
  crossword: () => `<div style="position:absolute;inset:0;transform:rotateY(-10deg) rotateX(6deg)">${[..."ATHENA"].map((letter, at) => [letter, 95 + at * 76, 124]).concat([..."ZEUS"].flatMap((letter, at) => at === 1 ? [] : [[letter, 95 + 3 * 76, 124 + (at - 1) * 76]])).map(([letter, left, top]) => { const lit = letter === "E"; return panel(`left:${left}px;top:${top}px;width:70px;height:70px;padding:0;border-radius:13px;display:grid;place-items:center;font:650 40px/1 DM Sans,system-ui,sans-serif;color:${lit ? "#2a1a02" : "#f2fbff"};text-shadow:${lit ? "none" : "0 0 16px #59c4ff"};${lit ? "background:linear-gradient(160deg,#fff0c8,#ffc45a);box-shadow:0 0 40px #ffc45a" : ""}`, letter, "front"); }).join("")}</div>`,
  // Three cards held like a fan, the ace of hearts in front.
  solitaire: () => [["left:150px;top:92px;transform:rotateZ(-17deg)", "K", "M12 1.500C9.500 6 2.500 9.500 2.500 14.500a4.800 4.800 0 0 0 8.200 3.400c-.2 2-1 3.500-2.400 4.600h7.400c-1.400-1.100-2.200-2.600-2.400-4.600a4.800 4.800 0 0 0 8.200-3.400C21.500 9.500 14.500 6 12 1.500z", "#14294d"], ["left:246px;top:66px;transform:rotateZ(-1deg)", "Q", "M12 1.200c2.200 4.200 5 7.700 8.400 10.800-3.400 3.100-6.200 6.600-8.400 10.800C9.800 18.600 7 15.100 3.600 12 7 8.900 9.800 5.400 12 1.200z", "#c3183a"], ["left:340px;top:92px;transform:rotateZ(15deg)", "A", "M12 22C8.500 17.500 1.800 13.200 1.800 7.900A5.400 5.400 0 0 1 12 5.200a5.400 5.400 0 0 1 10.200 2.700c0 5.300-6.700 9.600-10.200 14.100z", "#c3183a"]].map(([style, sign, shape, color], at) => panel(`${style};width:164px;height:236px;border-radius:18px;background:linear-gradient(165deg,#fffdf6,#d9e8ff);${at === 2 ? "border:3px solid #ffd27a;box-shadow:0 0 60px rgb(255 196 90/.55)" : ""}`, `<b style="position:absolute;left:14px;top:10px;font:700 46px/1 DM Sans,system-ui,sans-serif;color:${color}">${sign}</b><svg viewBox="0 0 24 24" style="position:absolute;right:20px;bottom:22px;width:94px;height:94px;fill:${color}"><path d="${shape}"/></svg>`)).join(""),
  // Five painted scenes laid out by the page's own code (COLLAGE-1).
  collage: () => `<canvas width="1280" height="800" data-collage style="position:absolute;inset:0;width:640px;height:400px"></canvas>`,
  // The evening sea in twelve pieces as the page cuts them, one of them on its way (JIGSAW-1).
  jigsaw: () => `<canvas width="1280" height="800" data-jigsaw style="position:absolute;inset:0;width:640px;height:400px"></canvas>`,
  // Four words, a key and no letters: the password of nobody.
  // A crooked sheet in the frame of the scanner, and the straight one that comes out.
  scan: () => page("left:96px;top:104px;transform:rotateY(30deg) rotateX(14deg) rotateZ(-15deg) translateZ(-70px);opacity:.8", -1)
    + page("left:312px;top:76px;width:196px;height:250px;transform:translateZ(40px)", 3, "front")
    + ["left:280px;top:44px;border-width:5px 0 0 5px;border-radius:12px 0 0 0", "left:512px;top:44px;border-width:5px 5px 0 0;border-radius:0 12px 0 0", "left:280px;top:322px;border-width:0 0 5px 5px;border-radius:0 0 0 12px", "left:512px;top:322px;border-width:0 5px 5px 0;border-radius:0 0 12px 0"].map(at => `<b class="corner" style="${at}"></b>`).join("")
    + `<i style="position:absolute;left:270px;top:206px;width:284px;height:5px;border-radius:5px;background:linear-gradient(90deg,transparent,#fff3cf 18%,#ffd27a 50%,#fff3cf 82%,transparent);box-shadow:0 0 26px 5px #ffc45a;transform:translateZ(80px)"></i>`,
  password: () => panel("left:96px;top:128px;width:448px;height:112px;padding:0 34px;display:flex;align-items:center;gap:14px;border-radius:26px;transform:rotateY(-10deg) rotateX(5deg)", [92, 70, 108, 56].map((wide, at) => (at ? `<i style="width:12px;height:4px;border-radius:4px;background:#ffd27a;box-shadow:0 0 10px #ffc45a"></i>` : "") + `<i style="width:${wide}px;height:16px;border-radius:9px;background:linear-gradient(90deg,#f2fbff,#8fd8ff);box-shadow:0 0 16px #59c4ff"></i>`).join(""), "front")
    + svg(`<g transform="rotate(-24 330 280)" fill="none" stroke="url(#gold)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"><circle cx="244" cy="286" r="36"/><path d="M280 286h170M412 286v32M446 286v26"/></g>`),
  // The figure of ui/workout-figure.mjs in the middle of a jump, a squat and a push-up.
  // Three fronts as the page paints them (CARDS-1).
  cards: () => [["hearts", 150, 104, -15], ["winter", 330, 104, 14], ["cake", 236, 66, -1]].map(([design, x, y, turn], at) => `<canvas width="544" height="704" data-front="${design}" style="position:absolute;left:${x}px;top:${y}px;width:${at === 2 ? 190 : 164}px;border-radius:9px;transform:rotateZ(${turn}deg);box-shadow:0 14px 34px rgb(0 4 24/.6)"></canvas>`).join(""),
  // A sheet of music with a small tune on it; the note that sounds is gold.
  songbook: () => page("left:104px;top:92px;width:210px;height:236px;transform:rotateY(26deg) rotateZ(-7deg) translateZ(-90px);opacity:.7", -1)
    + panel("left:176px;top:62px;width:330px;height:274px;transform:rotateZ(3deg)", `<svg viewBox="0 0 330 274" style="position:absolute;inset:0;width:100%;height:100%">${range(3, line => `<g transform="translate(0 ${line * 80})"><path d="${range(5, at => `M24 ${34 + at * 10}h282`)}M306 34v40M166 34v40" stroke="#eaf6ff" stroke-width="1.8" opacity=".85"/>${[[64, 5, 0, 0], [98, 3, 4, 3, 6, 2], [134, 4, 2, 5, 1, 6], [196, 1, 6, 3, 4, 0], [232, 2, 1, 6, 3, 5], [272, 4, 3, 2, 5, 1]].map(([x, ...steps]) => { const y = 74 - steps[line] * 5, gold = line === 1 && x === 196, ink = gold ? "url(#gold)" : "#fff", up = steps[line] < 4; return `<g ${gold ? 'filter="url(#glow)"' : ""}><ellipse cx="${x}" cy="${y}" rx="${gold ? 9.5 : 7.5}" ry="${gold ? 7 : 5.5}" transform="rotate(-20 ${x} ${y})" fill="${ink}"/><path d="M${up ? x + 6.6 : x - 6.6} ${y}v${up ? -33 : 33}" stroke="${gold ? "#ffd27a" : ink}" stroke-width="2.4"/></g>`; }).join("")}</g>`)}</svg>`, "front")
    + svg(`<g fill="url(#gold)" stroke="url(#gold)" filter="url(#glow)"><ellipse cx="498" cy="286" rx="21" ry="15" transform="rotate(-20 498 286)"/><ellipse cx="566" cy="270" rx="21" ry="15" transform="rotate(-20 566 270)"/><path d="M515 280V176L583 160V264" fill="none" stroke-width="8" stroke-linejoin="round"/><path d="M515 186L583 170" stroke-width="18"/></g>`),
  // Three generations, joined by gold; the one at the foot is you.
  family: () => { const face = (x, y, r, gold = false) => `<g transform="translate(${x} ${y})"><rect x="${-r * 1.05}" y="${-r * 1.15}" width="${r * 2.1}" height="${r * 2.5}" rx="${r * .32}" fill="url(#pane)" stroke="${gold ? "#ffd27a" : "#c4e8ff"}" stroke-width="${gold ? 4 : 2.5}" ${gold ? 'filter="url(#glow)"' : ""}/><circle cy="${-r * .2}" r="${r * .7}" fill="#0c2a68" opacity=".55"/><circle cy="${-r * .38}" r="${r * .27}" fill="url(#${gold ? "gold" : "ice"})"/><path d="M${-r * .5} ${r * .28}a${r * .5} ${r * .46} 0 0 1 ${r} 0a${r * .7} ${r * .7} 0 0 1 ${-r} 0z" fill="url(#${gold ? "gold" : "ice"})"/><rect x="${-r * .55}" y="${r * .75}" width="${r * 1.1}" height="${r * .17}" rx="${r * .09}" fill="${gold ? "#fff3cf" : "#f2fbff"}"/><rect x="${-r * .34}" y="${r * 1.02}" width="${r * .68}" height="${r * .12}" rx="${r * .06}" fill="#a9dcff" opacity=".7"/></g>`;
    return svg(`<ellipse cx="320" cy="210" rx="250" ry="150" fill="#2f8cff" opacity=".22" filter="url(#soft)"/><g fill="none" stroke="url(#gold)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"><path d="M150 84H250M200 84V146M390 84H490M440 84V146M200 210H440.1M320 210V262"/></g>
      ${[[136, 84], [264, 84], [376, 84], [504, 84]].map(([x, y]) => face(x, y, 40)).join("")}${face(200, 204, 46)}${face(440, 204, 46)}${face(320, 318, 52, true)}`); },
  workout: () => `<canvas width="1280" height="800" style="position:absolute;inset:0;width:640px;height:400px" data-draw="workout"></canvas>`,
  // Somebody in the frame of the camera, in the middle of a squat, and the count (REP-COUNT-1).
  reps: () => `<canvas width="1280" height="800" style="position:absolute;inset:0;width:640px;height:400px" data-draw="reps"></canvas>`
    + ["left:84px;top:44px;border-width:5px 0 0 5px;border-radius:14px 0 0 0", "left:348px;top:44px;border-width:5px 5px 0 0;border-radius:0 14px 0 0", "left:84px;top:324px;border-width:0 0 5px 5px;border-radius:0 0 0 14px", "left:348px;top:324px;border-width:0 5px 5px 0;border-radius:0 0 14px 0"].map(at => `<b class="corner" style="${at}"></b>`).join("")
    + `<b style="position:absolute;left:412px;top:112px;width:190px;text-align:center;font:650 176px/1 DM Sans,system-ui,sans-serif;letter-spacing:-.05em;color:#ffdf9c;text-shadow:0 0 34px #ffc45a">12</b>`,
  // Three strings from a neck, the arc above them, and the light in its golden gate.
  tuner: () => svg(`<circle cx="320" cy="150" r="120" fill="#ffc45a" opacity=".2" filter="url(#soft)"/><g fill="none" stroke-linecap="round"><path d="M110 214A228 228 0 0 1 530 214" stroke="#9ad4ff" stroke-width="5" opacity=".7"/>${range(17, at => { const a = (-150 + at * 7.5) * Math.PI / 180, long = at % 4 === 0 ? 26 : 14; return `<path d="M${320 + 212 * Math.cos(a)} ${304 + 212 * Math.sin(a)}L${320 + (212 - long) * Math.cos(a)} ${304 + (212 - long) * Math.sin(a)}" stroke="#cfe9ff" stroke-width="4" opacity=".75"/>`; })}<path d="M284 80A228 228 0 0 1 356 80" stroke="url(#gold)" stroke-width="13" filter="url(#glow)"/></g><circle cx="320" cy="76" r="14" fill="#fff" filter="url(#glow)"/>`)
    + svg(`<g fill="none" stroke-linecap="round">${[[176, 8], [224, 7], [272, 6], [320, 6], [368, 4.5], [416, 3.5], [464, 3]].filter((_, at) => at !== 3).map(([x, wide], at) => `<path d="M${x} 232l.1 140" stroke="${at === 2 ? "#ffd27a" : "#a9dcff"}" stroke-width="${wide}" ${at === 2 ? 'filter="url(#glow)"' : 'opacity=".8"'}/>`).join("")}</g>`)
    + `<b style="position:absolute;left:0;right:0;top:112px;text-align:center;font:600 92px/1 DM Sans,system-ui,sans-serif;color:#fff3cf;text-shadow:0 0 26px #ffc45a">D</b>`,
  // A real code, for the name of the app, and the phone that reads it.
  qr: () => { const code = qrCode("Athena"), side = code.size; return panel("left:112px;top:44px;width:300px;height:300px;padding:28px;transform:rotateY(18deg) rotateX(4deg)", `<svg viewBox="0 0 ${side} ${side}" style="display:block;width:100%;height:100%;overflow:visible"><path d="${qrPath(code, 0)}" fill="#f4fbff" filter="drop-shadow(0 0 .5px #8fd8ff)"/><path d="M0 0h7v7h-7zM1 1v5h5v-5z" fill="#ffd27a" fill-rule="evenodd"/><path d="M2 2h3v3h-3z" fill="#ffd27a"/></svg>`)
    + panel("left:388px;top:96px;width:140px;height:252px;padding:14px;border-radius:26px;transform:rotateY(-20deg) rotateZ(3deg) translateZ(80px)", `<div style="height:100%;border-radius:15px;background:linear-gradient(180deg,rgb(6 24 66/.72),rgb(6 24 66/.45));display:grid;place-items:center;position:relative"><s class="corner" style="left:16px;top:52px;border-width:4px 0 0 4px;border-radius:9px 0 0 0"></s><s class="corner" style="right:16px;top:52px;border-width:4px 4px 0 0;border-radius:0 9px 0 0"></s><s class="corner" style="left:16px;bottom:52px;border-width:0 0 4px 4px;border-radius:0 0 0 9px"></s><s class="corner" style="right:16px;bottom:52px;border-width:0 4px 4px 0;border-radius:0 0 9px 0"></s><svg viewBox="0 0 24 24" width="52" fill="none" stroke="#ffd98a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" filter="drop-shadow(0 0 5px #ffc45a)"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></div>`, "front"); },
  // These three have no card of their own; they stand on a first page.
  workshop: () => panel("left:104px;top:58px;width:330px;height:250px;transform:rotateY(20deg) rotateX(4deg) translateZ(-50px)", bar() + `<div style="padding:18px 22px">${[[0, 40, "gold"], [1, 62, ""], [1, 48, "bright"], [2, 54, ""], [2, 36, "gold"], [1, 30, ""], [1, 66, "bright"], [0, 22, ""]].map(([deep, wide, tone], at) => `<div class="row" style="margin-bottom:13px;gap:8px;padding-left:${deep * 22}px">${line(wide, tone)}${at % 3 === 1 ? line(16, "dim") : ""}</div>`).join("")}</div>`)
    + panel("left:330px;top:104px;width:206px;height:236px;padding:24px;border-radius:20px;transform:rotateY(-14deg) translateZ(60px)", `${line(62, "bright", "height:11px;margin-bottom:18px")}<div style="height:54px;border-radius:12px;background:rgb(6 24 66/.5);margin-bottom:16px;display:flex;align-items:center;padding:0 14px">${line(44, "gold", "height:13px;margin:0")}</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">${range(6, at => `<i style="height:32px;border-radius:9px;background:${at === 4 ? "linear-gradient(160deg,#fff0c8,#ffc45a);box-shadow:0 0 22px #ffc45a" : "rgb(228 244 255/.42)"}"></i>`)}</div>`, "front"),
  links: () => svg(`<g fill="none" stroke="#9ad8ff" stroke-width="3.5" stroke-dasharray="1 9" stroke-linecap="round">${[[150, 110], [130, 262], [320, 58], [500, 118], [506, 268], [322, 346]].map(([x, y]) => `<path d="M${x} ${y}L320 202"/>`).join("")}</g>
      <circle cx="320" cy="202" r="86" fill="#4aa8ff" opacity=".4" filter="url(#soft)"/><circle cx="320" cy="202" r="48" fill="url(#ice)" filter="url(#glow)"/><circle cx="320" cy="202" r="66" fill="none" stroke="#a9dcff" stroke-width="2" opacity=".5"/>`)
    + [[150, 110], [130, 262], [320, 58], [500, 118], [506, 268], [322, 346]].map(([x, y], at) => `<s class="tile ${at === 3 ? "gold" : ""}" style="left:${x - 34}px;top:${y - 27}px;width:68px;height:54px;border-radius:14px"></s>`).join(""),
  addons: () => svg(`<g transform="translate(320 196)"><circle r="150" fill="#2f8cff" opacity=".2" filter="url(#soft)"/>${[[-112, -96, ""], [4, -96, ""], [-112, 20, ""]].map(([x, y]) => `<rect x="${x}" y="${y}" width="106" height="106" rx="20" fill="url(#pane)" stroke="#c4e8ff" stroke-width="2.5" filter="url(#glow)"/>`).join("")}
      <path transform="translate(26 40) rotate(9)" d="M14 0h30a17 17 0 1 1 26 0h28q14 0 14 14v28a17 17 0 1 1 0 26v28q0 14-14 14H14Q0 110 0 96V68a17 17 0 1 0 0-26V14Q0 0 14 0z" fill="url(#gold)" stroke="#fff3d6" stroke-width="2.5" filter="url(#glow)"/></g>`),
};

const STYLE = `*{box-sizing:border-box}body{margin:0;width:640px;height:400px;overflow:hidden;background:radial-gradient(90% 90% at 50% 46%,#1f58b8 0,#123478 34%,#091b44 68%,#040b20 100%);position:relative}
/* A card shows the middle 640 x 320 of it. */
.scene{position:absolute;inset:0;perspective:1100px;transform:scale(.88)}
.sky,.drawn{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.sky circle{fill:#dff3ff}
.glass{position:absolute;border-radius:14px;border:1.6px solid rgb(186 226 255/.6);background:linear-gradient(155deg,rgb(168 216 255/.4),rgb(44 104 200/.4) 55%,rgb(20 56 130/.55));box-shadow:0 0 44px rgb(70 160 255/.34),0 26px 50px rgb(0 6 26/.5),inset 0 1px 0 rgb(255 255 255/.55);overflow:hidden}
.front{background:linear-gradient(155deg,rgb(178 222 255/.82),rgb(62 128 226/.86) 50%,rgb(26 72 164/.92));box-shadow:0 0 70px rgb(90 180 255/.5),0 30px 60px rgb(0 6 26/.6),inset 0 1px 0 rgb(255 255 255/.8)}
.warm{border-color:rgb(255 222 158/.7);background:linear-gradient(155deg,rgb(255 226 160/.34),rgb(120 86 40/.5))}
.line{display:block;height:7px;border-radius:9px;background:rgb(228 244 255/.66);margin-bottom:12px}.line.bright{background:#fff}.line.dim{opacity:.55}.line.gold{background:linear-gradient(90deg,#ffe7b0,#ffc45a);box-shadow:0 0 16px #ffc45a}
.photo{padding:0;border:4px solid #eef8ff;border-radius:10px}.photo img{width:100%;height:100%;object-fit:cover;display:block}.corner{position:absolute;width:32px;height:32px;border:0 solid #ffd98a;filter:drop-shadow(0 0 6px #ffc45a)}
.bar{height:30px;display:flex;align-items:center;gap:7px;padding:0 13px;background:rgb(214 238 255/.24);border-bottom:1px solid rgb(200 232 255/.4)}.bar s{width:9px;height:9px;border-radius:9px;background:#dff3ff}.bar s:first-child{background:#ffd27a}.bar b{flex:1;height:13px;margin-left:12px;border-radius:9px;background:rgb(4 16 48/.5)}
.tile{position:absolute;width:62px;height:48px;border-radius:9px;background:linear-gradient(160deg,#dff3ff,#5fb2ff);opacity:.88}.tile.gold,.dot.gold{background:linear-gradient(160deg,#fff0c8,#ffc45a);box-shadow:0 0 22px #ffc45a}
.row{display:flex;align-items:center;gap:16px;margin-bottom:12px}.row .line{margin:0}.dot{width:16px;height:16px;border-radius:5px;background:#d3edff;flex:none}
.tick{width:28px;height:28px;border-radius:9px;border:2.5px solid #eaf8ff;flex:none}.tick.on{border:0;background:linear-gradient(160deg,#fff0c8,#ffc45a);box-shadow:0 0 18px rgb(255 196 90/.8)}
.month{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}.month u{height:31px;border-radius:7px;background:rgb(228 244 255/.24);display:grid;align-content:end;gap:3px;padding:5px;text-decoration:none}.month .off{opacity:.35}.month .today{background:linear-gradient(160deg,#fff0c8,#ffc45a);box-shadow:0 0 26px #ffc45a}.month em{height:5px;border-radius:5px;background:#eaf8ff}.month em.gold{background:#ffd27a}
.offer{border-radius:10px;padding:8px;background:rgb(228 244 255/.18)}.offer b{display:block;height:44px;border-radius:7px;margin-bottom:9px;background:linear-gradient(150deg,#dcf0ff,#4b9bf0)}.offer.gold b{background:linear-gradient(150deg,#fff0c8,#f0a53c)}.offer .line{height:5px;margin-bottom:6px}.offer.gold{box-shadow:0 0 0 2px #ffd98a,0 0 24px rgb(255 196 90/.6)}
.her{position:absolute;left:50%;top:60px;height:270px;transform:translateX(-50%);filter:drop-shadow(0 0 18px #59c4ff)}
.mars{float:right;width:96px;height:96px;margin:0 0 14px 16px;border-radius:50%;background:radial-gradient(circle at 34% 30%,#ffd9a8,#e88a4a 38%,#a8472a 68%,#3c1420);box-shadow:0 0 30px rgb(255 140 70/.6)}`;

const [folder, ...only] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const clear = !!process.env.CLEAR, browser = await chromium.launch(), tab = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 2 });
const stars = range(46, at => `<circle cx="${chance(at) * 640}" cy="${chance(at + 100) * 400}" r="${.4 + chance(at + 200) * 1.1}" opacity="${.2 + chance(at + 300) * .6}"/>`);
for (const [name, scene] of Object.entries(SCENES)) {
  if (only.length && !only.includes(name)) continue;
  await tab.setContent(`<style>${STYLE}</style>${DEFS}${clear ? "<style>body{background:none}</style>" : `<svg class="sky" viewBox="0 0 640 400">${stars}</svg>`}<div class="scene">${scene()}</div>`);
  if (await tab.$("[data-draw]")) {
    const [figure, moves] = ["workout-figure", "workout-moves"].map(file => `data:text/javascript;base64,${readFileSync(join(ui, `${file}.mjs`)).toString("base64")}`);
    await tab.evaluate(async ([figure, moves]) => {
      const { drawFigure, figureAt } = await import(figure), { MOVES } = await import(moves), canvas = document.querySelector("[data-draw]"), c = canvas.getContext("2d"), one = canvas.dataset.draw === "reps", middle = one ? 464 : 640;
      const pool = c.createRadialGradient(middle, 0, 0, middle, 0, one ? 300 : 520); pool.addColorStop(0, "rgb(120 200 255/.5)"); pool.addColorStop(1, "rgb(120 200 255/0)"); c.save(); c.translate(0, 700); c.scale(1, .16); c.fillStyle = pool; c.beginPath(); c.arc(middle, 0, 520, 0, 7); c.fill(); c.restore();
      c.lineWidth = 9; c.strokeStyle = "#ffd27a"; c.beginPath(); c.ellipse(middle, 700, one ? 230 : 420, one ? 36 : 62, 0, 0, 7); c.stroke();
      for (const [id, at, x, floor, scale] of one ? [["squat", 1.1, 500, 700, 380]] : [["squat", 1.1, 270, 690, 250], ["quad", 2, 1010, 690, 250], ["jacks", .42, 640, 720, 318]]) drawFigure(c, figureAt(MOVES[id], at), { x, floor, scale, front: !!MOVES[id].front }, { uses: MOVES[id].uses });
    }, [figure, moves]);
  }
  if (await tab.$("[data-jigsaw]")) await tab.evaluate(async ([art, logic]) => {
    const { paintArt } = await import(art), { cutPieces, trace } = await import(logic), picture = document.createElement("canvas"); picture.width = 1000; picture.height = 760; const sea = picture.getContext("2d"); sea.translate(0, -560); paintArt(sea, "sea", 1400); const cut = { cols: 4, rows: 3, tall: picture.height / picture.width, seed: 7 };
    const c = document.querySelector("[data-jigsaw]").getContext("2d"), F = 780, w = F / 4, h = F * cut.tall / 3; c.translate(250, 100);
    for (const [id, sides] of cutPieces(cut).entries()) {
      const col = id % 4, row = Math.floor(id / 4), away = { 3: [70, -34, .16], 11: [84, 44, -.2], 8: [-96, 40, .22] }[id] ?? [0, 0, 0], path = trace(new Path2D(), sides, F); c.save(); c.translate(col * w + w / 2 + away[0], row * h + h / 2 + away[1]); c.rotate(away[2]); c.translate(-w / 2, -h / 2);
      c.shadowColor = "rgb(0 0 0/.6)"; c.shadowBlur = 22; c.shadowOffsetY = 10; c.fill(path); c.shadowColor = "transparent"; c.clip(path); c.drawImage(picture, -col * w, -row * h, F, F * cut.tall); c.lineWidth = 4; c.translate(1.6, 1.6); c.strokeStyle = "rgb(255 255 255/.5)"; c.stroke(path); c.translate(-3.2, -3.2); c.strokeStyle = "rgb(4 10 24/.5)"; c.stroke(path); c.restore();
    }
  }, ["cards-art", "jigsaw-logic"].map(file => `data:text/javascript;base64,${readFileSync(join(ui, `${file}.mjs`)).toString("base64")}`));
  if (await tab.$("[data-collage]")) await tab.evaluate(async ([art, logic]) => {
    const { paintArt } = await import(art), { paintCollage } = await import(logic), photos = [["sea", 1000, 760, 560], ["balloons", 760, 960, 420], ["flowers", 1000, 640, 760], ["winter", 1000, 760, 640], ["fireworks", 820, 860, 400]].map(([id, width, height, up]) => { const image = document.createElement("canvas"); image.width = width; image.height = height; const c = image.getContext("2d"); c.translate((width - 1000) / 2, -up); paintArt(c, id, 1400); return { image, width, height, turn: 0, zoom: 1, x: .5, y: .5 }; });
    const made = document.createElement("canvas"); made.width = 960; made.height = 640; paintCollage(made.getContext("2d"), { layout: "large-left", gap: 2.6, round: 2.4, back: "white", words: "", font: "hand" }, photos, 960, 640);
    const c = document.querySelector("[data-collage]").getContext("2d"); c.translate(640, 400); c.rotate(-.045); c.shadowColor = "rgb(0 4 20/.7)"; c.shadowBlur = 60; c.shadowOffsetY = 26; c.drawImage(made, -480, -320);
  }, ["cards-art", "collage-logic"].map(file => `data:text/javascript;base64,${readFileSync(join(ui, `${file}.mjs`)).toString("base64")}`));
  if (await tab.$("[data-front]")) await tab.evaluate(async art => { const { heightOf, paintArt } = await import(art); for (const canvas of document.querySelectorAll("[data-front]")) { const c = canvas.getContext("2d"); c.scale(.544, .544); paintArt(c, canvas.dataset.front, heightOf("letter")); } }, `data:text/javascript;base64,${readFileSync(join(ui, "cards-art.mjs")).toString("base64")}`);
  await tab.waitForTimeout(60);
  await tab.screenshot({ path: join(folder, `${name}.png`), omitBackground: clear });
}
await browser.close();
