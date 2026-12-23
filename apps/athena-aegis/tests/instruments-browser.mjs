// PLAY-1 browser proof of the Instruments view: it plays, answers, teaches and
// performs, and the sound that leaves it has the right pitch.
// Usage: NODE_PATH=$(npm root -g) node tests/instruments-browser.mjs <outdir>
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/instruments-browser", { args: ["--autoplay-policy=no-user-gesture-required"] });
// Listens to everything that reaches the speakers.
const listen = () => { const connect = AudioNode.prototype.connect; globalThis.ears = []; AudioNode.prototype.connect = function (to, ...rest) { if (to instanceof AudioDestinationNode) { const ear = this.context.createAnalyser(); ear.fftSize = 32768; ear.smoothingTimeConstant = 0; connect.call(this, ear); globalThis.ears.push(ear); } return connect.call(this, to, ...rest); }; };
const pitch = page => page.evaluate(() => { let best = { hz: 0, loud: -Infinity }; for (const ear of globalThis.ears) { const all = new Float32Array(ear.frequencyBinCount), hz = ear.context.sampleRate / ear.fftSize; ear.getFloatFrequencyData(all); for (let i = Math.round(100 / hz); i < 1500 / hz; i++) if (all[i] > best.loud) best = { hz: i * hz, loud: all[i] }; } return best; });
for (const [name, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  const view = await app.open(options, { init: listen }), { page: p } = view, state = () => p.evaluate(() => document.getElementById("instruments").view?.state), at = note => p.evaluate(n => { const root = document.getElementById("instruments"), box = root.querySelector("canvas").getBoundingClientRect(), { x, y } = root.view.at(n); return { x: x + box.left, y: y + box.top }; }, note), until = (test, given) => p.waitForFunction(test, given, { timeout: 60_000 });
  await view.say("open the piano"); await p.waitForSelector("#instruments[open]"); await until(() => document.getElementById("instruments").view?.state.playable && document.getElementById("instruments").view.state.ready); await p.waitForTimeout(900); await view.shot(`${name}-piano`);
  // The A above middle C sounds like one.
  const a = await at(69); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.waitForTimeout(900); const heard = await pitch(p); assert.ok(Math.abs(heard.hz - 440) < 4, `A4 at ${heard.hz} Hz`); await view.shot(`${name}-press`); await p.mouse.up();
  for (const [i, key] of ["a", "d", "g", "k"].entries()) { await p.keyboard.down(key); await p.waitForTimeout(260); if (i === 3) await view.shot(`${name}-chord`); } assert.equal(await p.textContent("[data-play=heard]"), "C major"); for (const key of ["a", "d", "g", "k"]) await p.keyboard.up(key);
  // She plays back what the owner played, in the owner's colour.
  await p.click("[data-play=back]"); await until(() => document.getElementById("instruments").view.state.hers > 0); assert.match(await p.textContent("[data-play=status]"), /what you played/); await until(() => !document.getElementById("instruments").view.state.playing);
  // Duet: four notes, a pause, and she answers.
  await p.click("[data-play=modes] [data-id=duet]"); for (const key of ["a", "d", "g", "d"]) { await p.keyboard.down(key); await p.waitForTimeout(220); await p.keyboard.up(key); } await until(() => document.getElementById("instruments").view.state.hers > 0); assert.match(await p.textContent("[data-play=status]"), /My turn, in C/); await p.waitForTimeout(1800); await view.shot(`${name}-duet`);
  // Easy keys.
  await p.click("[data-play=modes] [data-id=easy]"); await p.waitForTimeout(700); for (let i = 0; i < 6; i++) { const box = await p.locator(`[data-pad="${i}"]`).boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.waitForTimeout(260); if (i === 5) await view.shot(`${name}-easy`); await p.mouse.up(); }
  // Teach me: a wrong key does not move it on, the right one does.
  await p.click("[data-play=close]"); await view.say("teach me twinkle twinkle little star"); await until(() => document.getElementById("instruments").view.state.next === 60 && /^Next: C/.test(document.querySelector("[data-play=status]").textContent)); await p.waitForTimeout(400); await view.shot(`${name}-teach`); const { left } = await state();
  const tap = async note => { const spot = await at(note); await p.mouse.move(spot.x, spot.y); await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up(); }; await tap(62); assert.equal((await state()).left, left);
  for (const note of [60, 60, 67, 67]) { await until(n => document.getElementById("instruments").view.state.next === n && /^Next/.test(document.querySelector("[data-play=status]").textContent), note); await p.waitForTimeout(700); await tap(note); } assert.equal((await state()).left, left - 4);
  // She plays, on the harp.
  await p.click("[data-play=close]"); await view.say("play Canon on the harp"); await until(() => document.getElementById("instruments").view.state.hers > 0 && document.getElementById("instruments").view.state.kind === "harp"); const peak = await p.evaluate(async () => { let top = 0; for (let i = 0; i < 26; i++) { await new Promise(done => setTimeout(done, 100)); for (const ear of globalThis.ears) { const wave = new Float32Array(4096); ear.fftSize = 4096; ear.getFloatTimeDomainData(wave); for (const v of wave) top = Math.max(top, Math.abs(v)); } } return top; }); assert.ok(peak > .05 && peak < 1, `peak ${peak}`); console.log(name, "loudest sample", peak.toFixed(2)); await view.shot(`${name}-harp`);
  await p.click("[data-play=modes] [data-id=free]"); await p.waitForTimeout(500); const [x, y] = await at(60).then(s => [s.x, s.y]), end = await at(74) ?? await at(64); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(end.x, end.y, { steps: 14 }); await view.shot(`${name}-strum`); await p.mouse.up();
  for (const kind of ["guitar", "xylophone", "flute", "cello"]) { await p.click(`[data-play=kinds] [data-id=${kind}]`); await until(k => { const { state } = document.getElementById("instruments").view; return state.playable && state.kind === k; }, kind); }
  assert.deepEqual(await tooWide(p, "#instruments, #instruments :not(.sr-only):not(.pulse-tools):not(.pulse-tools *):not(option)"), []); await p.click("[data-play=close]"); assert.deepEqual(view.errors, []); await view.context.close();
}
await app.close(); console.log("Instruments: piano, duet, easy keys, lesson, harp and four more all work, and A4 is 440 Hz.");
process.exit(0);
