// WIKI-LOOK-1: the pictures of the eight topics on Wikipedia's page, drawn here.
//
//   NODE_PATH=$(npm root -g) node release/topic_pictures.mjs <folder> [name...]
//
// writes 1280 x 800 PNG files. The app has them as 480 x 300 WebP, quality 82,
// in ui/assets/topics. The pictures of her tools are real scenes: release/abilities.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");

const range = (count, make) => Array.from({ length: count }, (_, at) => make(at)).join("");
/** The same "chance" every time, so a picture can be made again. */
const chance = at => Math.abs(Math.sin(at * 127.1 + 3.7) * 43758.5453) % 1;
const svg = (inside, box = "0 0 640 400") => `<svg class="drawn" viewBox="${box}">${inside}</svg>`;
const DEFS = `<svg width="0" height="0" style="position:absolute"><defs>
 <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" result="a"/><feMerge><feMergeNode in="a"/><feMergeNode in="a"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <filter id="soft" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="18"/></filter>
 <linearGradient id="ice" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f2fbff"/><stop offset=".5" stop-color="#8fd8ff"/><stop offset="1" stop-color="#3f9bff"/></linearGradient>
 <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff3cf"/><stop offset=".5" stop-color="#ffd27a"/><stop offset="1" stop-color="#f0a53c"/></linearGradient>
 <linearGradient id="pane" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9ad4ff" stop-opacity=".42"/><stop offset="1" stop-color="#2a66c8" stop-opacity=".22"/></linearGradient>
 <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#3a62a0"/><stop offset="1" stop-color="#0d2148"/></linearGradient>
 <linearGradient id="fire" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff4cf"/><stop offset=".4" stop-color="#ffc45a"/><stop offset="1" stop-color="#ff7a2e"/></linearGradient></defs></svg>`;


const SCENES = {
  "topic-black-hole": () => svg(`<defs><linearGradient id="disc"><stop stop-color="#ff8a34" stop-opacity="0"/><stop offset=".2" stop-color="#ffb452"/><stop offset=".5" stop-color="#fff6dc"/><stop offset=".8" stop-color="#ffb452"/><stop offset="1" stop-color="#ff8a34" stop-opacity="0"/></linearGradient></defs>
      <g transform="rotate(-9 320 200)"><ellipse cx="320" cy="200" rx="270" ry="120" fill="#ff9a3e" opacity=".3" filter="url(#soft)"/>
      ${range(5, at => `<circle cx="320" cy="196" r="${103 + at * 6}" fill="none" stroke="${["#fff6dc", "#ffdc9a", "#ffc45a", "#ff9f45", "#ff7a2e"][at]}" stroke-width="${6 - at}" opacity="${.95 - at * .17}" ${at ? "" : 'filter="url(#glow)"'}/>`)}
      <circle cx="320" cy="196" r="100" fill="#01030a"/>
      ${range(9, at => `<path d="M${40 + at * 9} 200Q320 ${222 + at * 7} ${600 - at * 9} 200Q320 ${236 + at * 7} ${40 + at * 9} 200z" fill="url(#disc)" opacity="${.95 - at * .09}"/>`)}
      <path d="M46 200Q320 236 594 200Q320 252 46 200z" fill="url(#disc)" filter="url(#glow)"/></g>`),

  "topic-ancient-egypt": () => svg(`<defs><linearGradient id="lit" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff0c4"/><stop offset="1" stop-color="#d98d3a"/></linearGradient><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8a5f4a"/><stop offset="1" stop-color="#2c2a58"/></linearGradient><linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#d79a4c"/><stop offset="1" stop-color="#4a3350"/></linearGradient></defs>
      <circle cx="446" cy="120" r="120" fill="#ffb452" opacity=".5" filter="url(#soft)"/><circle cx="446" cy="120" r="40" fill="url(#gold)" filter="url(#glow)"/>
      <path d="M470 172 360 306h112z" fill="url(#lit)"/><path d="M470 172l2 134h112z" fill="url(#shade)"/>
      <path d="M262 74 60 306h226z" fill="url(#lit)"/><path d="M262 74l24 232h170z" fill="url(#shade)"/>
      <g stroke="#7a4a28" stroke-opacity=".3" stroke-width="2">${range(10, at => { const t = (at + 1) / 11; return `<path d="M${262 - 202 * t} ${74 + 232 * t}L${262 + 24 * t} ${74 + 232 * t}"/>`; })}</g>
      <path d="M-60 306q190-26 380-4t400-6v150H-60z" fill="url(#sand)"/><path d="M-60 350q210-34 400 0t380-10v100H-60z" fill="#2a2148" opacity=".55"/>
      <g fill="#1a1636">${[[150, 1], [204, .92], [256, .84]].map(([x, s]) => `<path transform="translate(${x} 330) scale(${s})" d="M0 0v-20q2-12 12-10l4-8q5-6 9 0l5 9q10-2 10-14l8-3 2 6-5 3q0 20-9 23v14h-3v-13H9V0z"/>`).join("")}</g>`),

  "topic-octopus": () => svg(`<defs><radialGradient id="skin" cx=".4" cy=".28" r=".8"><stop stop-color="#ffd9b0"/><stop offset=".4" stop-color="#ff8f5c"/><stop offset="1" stop-color="#a5305a"/></radialGradient><linearGradient id="arm" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f07a56"/><stop offset="1" stop-color="#8f2c60"/></linearGradient></defs>
      <ellipse cx="320" cy="190" rx="220" ry="150" fill="#3fb4ff" opacity=".35" filter="url(#soft)"/>
      ${[["M282 214C230 250 150 214 118 262S150 330 172 296", 1], ["M296 224C262 290 196 280 190 336S250 376 250 340", 1], ["M308 230C300 300 262 330 296 372", 1], ["M358 214C410 250 490 214 522 262S490 330 468 296", 1], ["M344 224C378 290 444 280 450 336S390 376 390 340", 1], ["M332 230C340 300 378 330 344 372", 1]].map(([d]) => `<path d="${d}" fill="none" stroke="url(#arm)" stroke-width="27" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#ffd2b4" stroke-opacity=".8" stroke-width="8" stroke-linecap="round" stroke-dasharray=".1 15" transform="translate(0 6)"/>`).join("")}
      <path d="M320 36c70 0 98 50 92 104-4 34-26 48-30 78-4 24-30 34-62 34s-58-10-62-34c-4-30-26-44-30-78-6-54 22-104 92-104z" fill="url(#skin)"/>
      <ellipse cx="288" cy="82" rx="26" ry="16" fill="#fff" opacity=".35" transform="rotate(-28 288 82)"/>
      ${[284, 356].map(x => `<ellipse cx="${x}" cy="186" rx="19" ry="17" fill="#fff3d6"/><rect x="${x - 12}" y="181" width="24" height="10" rx="5" fill="#1a0f2c"/>`).join("")}
      ${range(9, at => `<circle cx="${90 + chance(at + 9) * 460}" cy="${30 + chance(at + 31) * 200}" r="${3 + chance(at) * 6}" fill="none" stroke="#c9efff" stroke-width="2" opacity=".7"/>`)}`),

  "topic-leonardo-da-vinci": () => svg(`<rect x="-60" y="-60" width="760" height="520" fill="#e3c48f"/><rect x="-60" y="-60" width="760" height="520" fill="url(#gold)" opacity=".25"/>
      ${range(24, at => `<ellipse cx="${chance(at) * 640}" cy="${chance(at + 50) * 400}" rx="${20 + chance(at + 8) * 60}" ry="${10 + chance(at + 4) * 30}" fill="#8a5a2a" opacity=".05"/>`)}
      <g fill="none" stroke="#5b3417" stroke-linecap="round" stroke-linejoin="round"><circle cx="320" cy="200" r="168" stroke-width="3.5"/><path d="M184 96h272v272H184z" stroke-width="3.5"/>
      <g stroke-width="17" stroke="#7a4b24"><path d="M320 148 190 148M320 148 450 148M322 150 206 92M318 150 434 92M310 246 306 362M330 246 334 362M308 246 226 338M332 246 414 338"/></g>
      <path d="M288 140h64l-10 108h-44z" fill="#7a4b24" stroke="#7a4b24" stroke-width="10"/><circle cx="320" cy="106" r="23" fill="#7a4b24" stroke="none"/><path d="M299 102q2-20 21-21 19 1 21 21" stroke-width="7"/>
      <g stroke-width="2" opacity=".6">${range(7, at => `<path d="M${28 + at % 2 * 8} ${70 + at * 34}q20-6 40 0t${46 + chance(at) * 26} 0"/><path d="M${526 - at % 2 * 6} ${70 + at * 34}q20-6 40 0t${30 + chance(at + 3) * 26} 0"/>`)}</g></g>`),

  "topic-volcano": () => svg(`<defs><linearGradient id="cone" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#5a78b4"/><stop offset=".5" stop-color="#27406f"/><stop offset="1" stop-color="#101d40"/></linearGradient></defs>
      <circle cx="320" cy="110" r="150" fill="#ff7a2e" opacity=".55" filter="url(#soft)"/>
      <g fill="#46527c" opacity=".75" filter="url(#soft)"><circle cx="310" cy="0" r="50"/><circle cx="390" cy="-30" r="80"/><circle cx="490" cy="-50" r="90"/></g>
      ${range(7, at => { const x = (at - 3) * 40; return `<path d="M320 158Q${320 + x * .6} ${20 + Math.abs(at - 3) * 14} ${320 + x * 1.5} ${96 + Math.abs(at - 3) * 18}" fill="none" stroke="url(#fire)" stroke-width="${8 - Math.abs(at - 3)}" stroke-linecap="round" opacity=".9" filter="url(#glow)"/>`; })}
      ${range(26, at => `<circle cx="${190 + chance(at) * 260}" cy="${10 + chance(at + 60) * 140}" r="${1.5 + chance(at + 20) * 4}" fill="#ffd27a"/>`)}
      <path d="M276 160q44 16 88 0 70 140 336 214v90H-60v-90q266-74 336-214z" fill="url(#cone)"/><path d="M276 160q44 16 88 0l-8 14q-36 10-72 0z" fill="#fff0c0" filter="url(#glow)"/>
      <path d="M316 168q-14 54 8 92t-18 84-8 70h34q-6-40 14-72t-6-82 0-92z" fill="url(#fire)" filter="url(#glow)"/><path d="M294 170q-24 60-64 104t-46 92" fill="none" stroke="url(#fire)" stroke-width="9" stroke-linecap="round" filter="url(#glow)"/><path d="M346 170q20 50 56 86t54 60" fill="none" stroke="url(#fire)" stroke-width="7" stroke-linecap="round" filter="url(#glow)"/>`),

  "topic-northern-lights": () => svg(`<defs><linearGradient id="veil" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7a6bff" stop-opacity="0"/><stop offset=".35" stop-color="#46b8ff" stop-opacity=".55"/><stop offset=".85" stop-color="#5dffb8" stop-opacity=".95"/><stop offset="1" stop-color="#5dffb8" stop-opacity="0"/></linearGradient><filter id="veiled" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5 1.500"/></filter></defs>
      <rect x="-60" y="-60" width="760" height="520" fill="#061430" opacity=".72"/>${range(40, at => `<circle cx="${chance(at) * 640}" cy="${chance(at + 70) * 220}" r="${.8 + chance(at + 5) * 1.4}" fill="#fff" opacity=".8"/>`)}
      ${[[0, 1], [70, .6]].map(([down, light]) => `<g filter="url(#veiled)" opacity="${light}">${range(96, at => { const x = -40 + at * 7.6, foot = 190 + down + Math.sin(at / 11 + down) * 44 + Math.sin(at / 4.3) * 9, tall = 130 + chance(at + down) * 70; return `<rect x="${x}" y="${foot - tall}" width="9" height="${tall}" fill="url(#veil)" opacity="${.45 + chance(at + 40) * .5}"/>`; })}</g>`).join("")}
      <path d="M-60 312 60 236l58 40 84-74 82 78 62-44 92 66 80-86 104 88 78-40v120H-60z" fill="#0a1a3c"/><path d="M202 202l-34 30 22-4 14 12 12-14 24 8zM518 216l-30 32 20-4 12 10 12-14 22 8z" fill="#c9efff" opacity=".85"/>
      <rect x="-60" y="308" width="760" height="150" fill="#0c3a55"/><g fill="#7dffca">${range(16, at => `<rect x="${60 + chance(at) * 460}" y="${314 + at * 6}" width="${50 + chance(at + 9) * 130}" height="2.500" rx="2" opacity="${.55 - at * .025}"/>`)}</g>`),

  "topic-samurai": () => svg(`<defs><linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#7fb1ea"/><stop offset=".5" stop-color="#2a4c8c"/><stop offset="1" stop-color="#0d1c42"/></linearGradient></defs>
      <circle cx="320" cy="190" r="160" fill="#d8402f"/><circle cx="320" cy="190" r="160" fill="none" stroke="#ff9a70" stroke-width="3" filter="url(#glow)"/>
      ${[1, -1].map(side => `<g transform="translate(320 0) scale(${side} 1)">${range(4, at => `<path d="M62 ${190 + at * 26}q${50 + at * 8} 6 ${74 + at * 9} 46-36-12-${74 + at * 9}-12z" fill="url(#steel)" stroke="#ffd27a" stroke-width="2.500"/>`)}</g>`).join("")}
      <path d="M244 214h152l-10 92q-26 40-66 40t-66-40z" fill="#160f22"/><path d="M256 262q64-26 128 0l-10 50q-24 30-54 30t-54-30z" fill="#7c1f28" stroke="#ffb07a" stroke-width="2.500"/><path d="M290 306q30-14 60 0l-6 12h-48z" fill="#160a12"/><path d="M308 262q12-8 24 0l6 26h-36z" fill="#9b2c30"/>
      <path d="M264 236q24-8 44 8-24 10-44-8zM376 236q-24-8-44 8 24 10 44-8z" fill="#fff0c4" filter="url(#glow)"/>
      <path d="M218 212q0-122 102-122t102 122q-102-40-204 0z" fill="url(#steel)" stroke="#ffd27a" stroke-width="3"/><g fill="none" stroke="#bfe2ff" stroke-opacity=".5" stroke-width="2"><path d="M320 90v98M286 96q-22 40-24 102M354 96q22 40 24 102"/></g>
      <path d="M210 216q110-50 220 0l-8 16q-102-40-204 0z" fill="url(#gold)"/>
      <path d="M306 176C216 160 190 90 206 22 226 96 262 130 320 138 378 130 414 96 434 22 450 90 424 160 334 176z" fill="url(#gold)" filter="url(#glow)"/><circle cx="320" cy="158" r="17" fill="#d8402f" stroke="#fff0c4" stroke-width="4"/>`),

  "topic-chocolate": () => svg(`<defs><linearGradient id="choc" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a9683c"/><stop offset=".5" stop-color="#6d3a1e"/><stop offset="1" stop-color="#3c1c10"/></linearGradient></defs>
      <ellipse cx="320" cy="210" rx="240" ry="130" fill="#ffb452" opacity=".35" filter="url(#soft)"/>
      <g transform="rotate(-12 320 200)">${range(12, at => { const x = 140 + at % 4 * 86, y = 66 + (at / 4 | 0) * 86; return at === 3 ? "" : `<g><rect x="${x}" y="${y}" width="88" height="88" fill="#4a2413"/><rect x="${x + 4}" y="${y + 4}" width="80" height="80" rx="8" fill="url(#choc)"/><path d="M${x + 12} ${y + 72}V${y + 18}q0-6 6-6h56" fill="none" stroke="#e2a878" stroke-width="3.500" stroke-linecap="round" opacity=".75"/><rect x="${x + 20}" y="${y + 20}" width="48" height="48" rx="5" fill="#5a2d17" opacity=".55"/></g>`; })}
      <path d="M124 236l22 12 20-14 24 14 22-14 22 14 22-12 24 14 22-14 22 12 22-12 24 14 22-14 22 12 22-12 22 12 22-10v104H124z" fill="url(#gold)"/><g stroke="#b87a2a" stroke-opacity=".5" stroke-width="2">${range(9, at => `<path d="M${150 + at * 40} 254l${chance(at) * 20 - 10} 84"/>`)}</g></g>
      <g transform="translate(470 78) rotate(20)"><rect width="84" height="84" rx="8" fill="url(#choc)" filter="url(#glow)" opacity=".5"/><rect width="84" height="84" rx="8" fill="url(#choc)"/><path d="M9 68V14q0-6 6-6h54" fill="none" stroke="#e2a878" stroke-width="3.500" stroke-linecap="round" opacity=".8"/></g>`),
};

const STYLE = `*{box-sizing:border-box}body{margin:0;width:640px;height:400px;overflow:hidden;background:radial-gradient(90% 90% at 50% 46%,#1f58b8 0,#123478 34%,#091b44 68%,#040b20 100%);position:relative}
/* A card shows the middle 640 x 320 of it. */
.scene{position:absolute;inset:0;perspective:1100px;transform:scale(.88)}
.sky,.drawn{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.sky circle{fill:#dff3ff}`;

const [folder, ...only] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch(), tab = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 2 });
const stars = range(46, at => `<circle cx="${chance(at) * 640}" cy="${chance(at + 100) * 400}" r="${.4 + chance(at + 200) * 1.1}" opacity="${.2 + chance(at + 300) * .6}"/>`);
for (const [name, scene] of Object.entries(SCENES)) {
  if (only.length && !only.includes(name)) continue;
  await tab.setContent(`<style>${STYLE}</style>${DEFS}<svg class="sky" viewBox="0 0 640 400">${stars}</svg><div class="scene">${scene()}</div>`);
  await tab.waitForTimeout(60);
  await tab.screenshot({ path: join(folder, `${name}.png`) });
}
await browser.close();
