// REP-COUNT-1 browser proof: asked for in the chat and by hand, counted to the
// goal, written into Keep track, the camera let go every time. The people are
// the app's own figure (reps-people.mjs) in place of the camera worker; the part
// "tracker" loads the real one.
// Usage: NODE_PATH=$(npm root -g) node tests/reps-browser.mjs [folder]
// ONLY=pc,phone,window,small,side,german,tracker does some of them.
// REPS_FILM=<film> REPS_MOVE=squat ONLY=film plays a film of somebody to the real tracker.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { doing, roundFor, standing } from "./reps-people.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/reps"), app = await launch(folder), film = process.env.REPS_FILM;
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["side", { ...PHONE, viewport: { width: 844, height: 390 } }], ["german", PHONE], ["tracker", DESKTOP], ...film ? [["film", process.env.REPS_PHONE ? PHONE : DESKTOP]] : []];
// Four times as fast as in life would be too fast for a repetition, so the clock of the figures is the real one.
const film_ = Object.fromEntries(["squat", "pushup", "jacks", "plank"].map(id => [id, Array.from({ length: Math.round(roundFor(id) * 20) }, (_, at) => doing(id, at / 20))]));
const STAND_IN = ({ films, still, real }) => {
  globalThis.sees = still ? "standing" : "nobody"; globalThis.tracks = []; const people = { ...films, standing: [still] };
  if (!real) { const Real = globalThis.Worker; globalThis.Worker = class { constructor(address, options) { if (!/pose-worker/.test(address)) return new Real(address, options); globalThis.poseWorkers = (globalThis.poseWorkers ?? 0) + 1; }
    postMessage(data) { if (data.start) { setTimeout(() => this.onmessage?.({ data: { ready: true } }), 60); return; } data.frame.close(); const list = people[globalThis.sees], got = list?.[Math.floor(performance.now() / 50) % list.length]; setTimeout(() => this.onmessage?.({ data: { at: data.at, points: got?.points ?? null, shape: got?.shape ?? null } }), 12); }
    terminate() { globalThis.poseWorkers--; } }; }
  navigator.mediaDevices.getUserMedia = async wish => {
    globalThis.asked = wish; if (globalThis.refuse) throw new DOMException("", "NotAllowedError");
    const canvas = document.createElement("canvas"); canvas.width = 640; canvas.height = 480; const pen = canvas.getContext("2d"); globalThis.camera = pen; pen.fillStyle = "#7d7468"; pen.fillRect(0, 0, 640, 480); pen.fillStyle = "#a99a83"; pen.fillRect(0, 380, 640, 100);
    setInterval(() => { if (globalThis.paint) globalThis.paint(pen); else { pen.fillStyle = "#a99a83"; pen.fillRect(0, 380, 640, 100); } }, 40); const stream = canvas.captureStream(25); globalThis.tracks.push(...stream.getTracks()); return stream;
  };
};
try {
  for (const [size, options] of SIZES.filter(([size]) => film ? size === "film" : !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const real = ["tracker", "film"].includes(size), { page, errors, calls, shot, say, lastReply } = await app.open(options, { storage: size === "german" ? { "athena.language.v1": "de" } : {} });
    await page.evaluate(STAND_IN, { films: film_, still: standing(), real });
    const part = name => `#reps [data-reps=${name}]`, press = name => options.isMobile ? page.tap(part(name)) : page.click(part(name)), text = name => page.textContent(part(name)), see = who => page.evaluate(who => { globalThis.sees = who; }, who);
    const count = least => page.waitForFunction(least => Number(document.querySelector("#reps [data-reps=count]").textContent) >= least, least, { timeout: 60_000 }), off = () => page.waitForFunction(() => globalThis.tracks.length && !globalThis.poseWorkers && globalThis.tracks.every(track => track.readyState === "ended"), null, { timeout: 2000 }).catch(() => assert.fail("the camera and the worker are off"));
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#reps *")].filter(node => { const box = node.getBoundingClientRect(); return node.checkVisibility() && box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing beside the screen`);
      if (size !== "side") assert.ok(await page.evaluate(() => { const root = document.querySelector("#reps"); return root.scrollHeight - root.clientHeight; }) <= 1, `${size}, ${when}: all of it on the screen, ${await page.evaluate(() => document.querySelector("#reps").scrollHeight - innerHeight)} too tall`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#reps button")].filter(node => { const box = node.getBoundingClientRect(); return node.checkVisibility() && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons a finger can press`);
      assert.deepEqual(await tooWide(page, "#reps p, #reps h3"), [], `${size}, ${when}: words fit`);
    };
    if (real) {
      // A person painted from the figure in the colors of skin and cloth: the tracker that ships has to find it and count.
      await openAbility(page, "nav-reps");
      if (film) {
        execFileSync("ffmpeg", ["-v", "error", "-y", "-i", film, "-vf", "scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2", "-c:v", "libvpx", "-b:v", "2M", "-an", "/tmp/reps-film.webm"]);
        await page.evaluate(async data => { const video = document.createElement("video"); video.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: "video/webm" })); video.muted = true; await new Promise(done => { video.oncanplay = done; video.load(); }); globalThis.film = video; globalThis.paint = pen => pen.drawImage(video, 0, 0, 640, 480); }, readFileSync("/tmp/reps-film.webm").toString("base64"));
        await page.click(`#reps [data-move=${process.env.REPS_MOVE ?? "squat"}]`);
      } else await page.evaluate(async () => {
        const { drawFigure, figureAt } = await import("./workout-figure.mjs"), { MOVES } = await import("./workout-moves.mjs"), sheet = document.createElement("canvas"); sheet.width = 640; sheet.height = 480; const pen = sheet.getContext("2d");
        globalThis.paint = out => { const pose = figureAt(MOVES.squat, performance.now() / 2600), view = { scale: 200, x: 340, floor: 430 }; pen.globalCompositeOperation = "source-over"; pen.clearRect(0, 0, 640, 480); drawFigure(pen, pose, view); pen.globalCompositeOperation = "color"; pen.fillStyle = "#b8785a"; pen.fillRect(0, 0, 640, 480); pen.globalCompositeOperation = "destination-in"; drawFigure(pen, pose, view); out.fillStyle = "#cfd3d6"; out.fillRect(0, 0, 640, 480); out.drawImage(sheet, 0, 0); };
      });
      await press("start"); await page.waitForFunction(film => film ? document.querySelector("#reps[data-live][data-sees]") : ["ready", "going"].includes(document.querySelector("#reps").dataset.sees), !!film, { timeout: 60_000 });
      if (film) { await page.evaluate(() => globalThis.film.play()); for (let at = 0; at < 60 && !(await page.evaluate(() => globalThis.film.ended)); at++) { await page.waitForTimeout(350); if (at % 3 === 1) await shot(`film-${at}`); } await page.waitForTimeout(600); console.log("film:", await text("count"), "-", await text("state")); } else { await page.waitForTimeout(600); await shot("tracker"); }
      await press("close"); await off(); assert.deepEqual(errors, []); console.log(size, "the real tracker finds a body"); continue;
    }
    if (["pc", "phone"].includes(size)) { await say("count 3 squats for me"); await page.waitForSelector("#reps[open]"); assert.match(await lastReply(), /^I will count to 3\. Press Turn on camera/); assert.equal(await page.getAttribute("#reps [data-move=squat]", "aria-pressed"), "true"); assert.equal(await page.textContent("#reps [data-reps=goals] [aria-pressed=true]"), "3"); }
    else { await openAbility(page, "nav-reps"); await page.waitForSelector("#reps[open]"); await page.click("#reps [data-move=squat]"); }
    assert.equal(await page.evaluate(() => globalThis.asked), undefined, "no camera before the press"); await page.waitForTimeout(500);
    // Seconds and repetitions have goals of their own, so a look at the plank would forget the 3 that was asked for.
    for (const id of (await page.$$eval("#reps [data-move]", all => all.map(node => node.dataset.move))).filter(id => id !== "plank" || !["pc", "phone"].includes(size))) { await page.click(`#reps [data-move=${id}]`); await page.waitForTimeout(id === "situp" ? 700 : 200); await inside(id); if (id === "situp" || size === "german") await shot(`${size}-pick-${id}`); }
    await page.click("#reps [data-move=squat]"); await page.waitForTimeout(700); await shot(`${size}-pick`);
    // The camera is refused, in plain words.
    await page.evaluate(() => { globalThis.refuse = true; }); await press("start"); await page.waitForSelector(part("said")); assert.ok(await page.isVisible(part("start"))); if (size !== "german") assert.match(await text("said"), /was not allowed/); await inside("refused"); await page.evaluate(() => { globalThis.refuse = false; });
    // Nobody is there, then somebody stands there, then the squats begin.
    if (!["pc", "phone"].includes(size)) await page.click("#reps [data-reps=goals] button:nth-child(1)");
    await see("nobody"); await press("start"); await page.waitForSelector("#reps[data-live][data-sees=away]"); await inside("nobody"); await shot(`${size}-nobody`); assert.equal((await page.evaluate(() => globalThis.asked)).audio, false);
    await see("standing"); await page.waitForSelector("#reps[data-sees=ready]"); await page.waitForTimeout(300); if (size !== "german") assert.match(await text("state"), /Begin when you like/); await inside("ready"); assert.equal(await text("count"), "0");
    await see("squat"); await count(2); await page.waitForTimeout(900); await inside("counting"); await shot(`${size}-counting`);
    if (["pc", "phone"].includes(size)) await page.waitForSelector(part("total"), { timeout: 20_000 }); else { await count(3); await press("done"); await page.waitForSelector(part("total"), { timeout: 3000 }); }
    assert.match(await text("total"), /^[34]$/); await off(); await inside("end"); await shot(`${size}-end`); if (size === "pc") assert.equal(await text("how"), "You reached your goal.");
    if (size === "german") assert.doesNotMatch(await page.innerText("#reps"), /\b(?:the|your|count|another|once|seconds)\b/i);
    await press("log"); if (size !== "german") assert.equal(await text("logged"), "Written down in Keep track."); assert.match(await page.evaluate(() => localStorage.getItem("athena.track.v1")), /"kind":"exercise".*"[34] squats"/);
    // Push-ups on the floor, a plank in seconds, and closing the page in the middle of it.
    await press("other"); await page.click("#reps [data-move=pushup]"); await see("pushup"); await press("start"); await count(1); await page.waitForTimeout(500); await shot(`${size}-pushup`); await page.keyboard.press("Escape"); assert.ok(await page.isVisible(part("total")), "Escape ends the set, not the page"); await off();
    await press("other"); await page.click("#reps [data-move=jacks]"); await see("jacks"); await press("start"); await count(2); await shot(`${size}-jacks`); await press("done");
    await press("other"); await page.click("#reps [data-move=plank]"); assert.equal(await page.getAttribute("#reps [data-reps=goals] button:nth-child(1)", "aria-pressed"), "true"); await see("plank"); await press("start"); await count(2); await shot(`${size}-plank`);
    await press("close"); await page.waitForSelector("#reps", { state: "hidden" }); await off(); assert.deepEqual(calls.map(([command]) => command).filter(command => /fetch|web|online/.test(command) && command !== "online_visits"), []); assert.deepEqual(errors, [], size); console.log(size, "passes");
    await page.context().close();
  }
} finally { await app.close(); }
