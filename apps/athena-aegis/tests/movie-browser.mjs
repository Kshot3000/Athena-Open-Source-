// MOVIE-1 browser proof of Edit videos.
// Usage: NODE_PATH=$(npm root -g) ATHENA_FFMPEG=<folder with ffmpeg and ffprobe> node tests/movie-browser.mjs [folder]
// movie.rs has tests of its own with the real FFmpeg. Here a short stand-in runs
// the same program, so the pictures, the film and its length are real.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const bin = process.env.ATHENA_FFMPEG; if (!bin) { console.error("Set ATHENA_FFMPEG to a folder with ffmpeg and ffprobe."); process.exit(2); }
const work = mkdtempSync(join(tmpdir(), "athena-movie-")), folder = resolve(process.argv[2] ?? "/tmp/movie"), run = (...args) => execFileSync(join(bin, "ffmpeg"), ["-v", "error", "-y", ...args], { maxBuffer: 1 << 28 });
const film = (name, source, seconds, sound) => { const path = join(work, name); run("-f", "lavfi", "-i", `${source}${source.includes("=") ? ":" : "="}s=640x360:r=30:d=${seconds}`, ...(sound ? ["-f", "lavfi", "-i", `sine=frequency=${sound}:d=${seconds}`, "-c:a", "aac"] : []), "-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-deadline", "realtime", path); return path; };
const files = new Map(), clip = (id, path, name, seconds, sound) => { files.set(id, path); return { id, name, seconds, width: 640, height: 360, sound }; };
const beach = clip("c1", film("beach.mp4", "gradients=c0=0x2a66c8:c1=0xffd27a:c2=0x8fd8ff:nb_colors=3:speed=0.02", 8, 330), "Beach with the family.mp4", 8, true), dog = clip("c2", film("dog.mp4", "testsrc2", 5), "The dog.MOV", 5, false);
const calls = [], sounds = [], saves = []; let ready = true, picks = [], fail = "", gate = null, made = 0;
const SPIN = { 0: "", 90: "transpose=1,", 180: "hflip,vflip,", 270: "transpose=2," };
const wavLong = bytes => (bytes.length - 44) / (bytes.readUInt32LE(28));
/** Her voice: half a second for every word. */
const spoken = text => { const long = Math.round(24000 * .5 * text.split(/\s+/).length), out = Buffer.alloc(44 + long * 2); out.write("RIFF"); out.writeUInt32LE(36 + long * 2, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(24000, 24); out.writeUInt32LE(48000, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(long * 2, 40); return out; };
const app = await launch(folder, { native: async (command, args) => {
  if (command === "pack_list") return [{ id: "video-editor", kind: "editor", title: "Editing video and sound", bytes_total: 168715328, bytes_done: 0, state: "missing", license: "LGPL-3.0-or-later", note: "" }]; if (command === "movie_ready") return ready; if (command === "athena_voice_status") return { available: true, reason: "Test" };
  if (command.startsWith("athena_speak")) { calls.push([command, args]); return [...spoken(args.text)]; }
  if (command === "movie_pick") { calls.push([command, args]); return picks.shift() ?? { clips: [], refused: [] }; }
  if (command === "movie_made") { calls.push([command, args]); return { ...dog, id: "c2", name: args.name }; }
  if (command === "movie_sound") { const bytes = Buffer.from(args.base64, "base64"); sounds.push(bytes); const id = `s${sounds.length}`; return { id, name: "", seconds: wavLong(bytes), width: 0, height: 0, sound: true }; }
  if (command === "movie_frame") return [...run("-ss", String(args.at), "-i", files.get(args.id), "-frames:v", "1", "-vf", `${SPIN[args.turn]}scale=480:-2`, "-f", "image2pipe", "-c:v", "mjpeg", "-")];
  if (command === "make_movie") {
    calls.push([command, args]); if (gate) await gate; if (fail) { const said = fail; fail = ""; throw new Error(said); } const { clips, sound_only } = args.request, id = `00000000-0000-4000-8000-${String(++made).padStart(12, "0")}`, out = join(work, `${id}.${sound_only ? "mp3" : "mp4"}`), long = clips.reduce((a, c) => a + (c.to - c.from) / c.speed, 0);
    if (sound_only) run("-f", "lavfi", "-i", `sine=d=${long}`, out); else run(...clips.flatMap(c => ["-ss", String(c.from), "-t", String(c.to - c.from), "-i", files.get(c.id)]), "-filter_complex", `${clips.map((c, i) => `[${i}:v]${SPIN[c.turn]}setpts=PTS/${c.speed},fps=30,scale=640:360,setsar=1[c${i}];`).join("")}${clips.map((_, i) => `[c${i}]`).join("")}concat=n=${clips.length}:v=1:a=0`, "-c:v", "libvpx-vp9", "-deadline", "realtime", out);
    files.set(id, out); return { id, kind: sound_only ? "mp3" : "mp4", seconds: long, bytes: readFileSync(out).length, took: 3, shown: true };
  }
  if (command === "read_movie") return [...readFileSync(files.get(args.id))]; if (command === "save_movie") { saves.push(args); return args.name; } if (command === "stop_movie") { fail = "cancelled"; return null; } if (command === "clear_movie") { calls.push([command]); return null; }
  throw new Error("Not in this stand-in");
} });
// Raw sound does not fit through the stand-in's words, so it goes as base64.
const init = () => { const wait = setInterval(() => { const core = globalThis.__TAURI__?.core; if (!core || core.raw) return; clearInterval(wait); const invoke = core.invoke; core.raw = true; core.invoke = (command, args) => { if (command !== "movie_sound") return invoke(command, args); let text = ""; for (let i = 0; i < args.length; i += 30000) text += String.fromCharCode(...args.subarray(i, i + 30000)); return invoke(command, { base64: btoa(text) }); }; }, 5); };

const SIZES = [["pc", DESKTOP], ["laptop", { viewport: { width: 1280, height: 680 } }], ["narrow", { viewport: { width: 760, height: 900 } }], ["german", DESKTOP]], only = process.env.ONLY?.split(",");
async function go([size, options]) {
  const german = size === "german", { page, errors, shot, say, lastReply, context } = await app.open(options, { init, storage: german ? { "athena.language.v1": "de" } : {} }); await page.keyboard.press("Escape");
  const on = name => `#movie [data-mov=${name}]`, press = async name => { await page.locator(on(name)).click(); }, words = name => page.textContent(on(name)), rest = ms => page.waitForTimeout(ms), last = command => calls.filter(([c]) => c === command).at(-1)?.[1];
  const said = re => page.waitForFunction(re => new RegExp(re).test(document.querySelector("#movie [data-mov=said]").textContent), re).catch(async () => assert.fail(`${size}: waited for ${re}, and it says "${await words("said")}" ${errors}`)), idle = () => page.waitForFunction(() => !document.querySelector("#movie [data-mov=make]").disabled && document.querySelector("#movie [data-mov=bar]").hidden);
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#movie *")].filter(n => { const b = n.getBoundingClientRect(); return n.checkVisibility() && b.width && !n.closest(".mov-clips") && (b.right > innerWidth + 1 || b.left < -1); }).map(n => n.outerHTML.slice(0, 90))), [], `${size}, ${when}: beside the screen`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#movie :is(button,select)")].filter(n => { const b = n.getBoundingClientRect(); return n.checkVisibility() && b.width && (b.height < 43.5 || n.tagName === "BUTTON" && n.scrollWidth > n.clientWidth + 1); }).map(n => n.outerHTML.slice(0, 120))), [], `${size}, ${when}: too small`);
  };
  // Without the download she says what is needed, and leads there.
  if (size === "pc") { ready = false; await page.evaluate(() => 0); const bare = await app.open(options, { init }); await bare.page.keyboard.press("Escape"); await bare.say("trim my video"); await bare.page.waitForSelector("#movie[open]"); assert.match(await bare.page.textContent("#movie [data-mov=told]"), /169 MB, once/); await bare.page.waitForTimeout(700); await bare.shot("pc-missing"); await bare.page.click("#movie [data-mov=get]"); await bare.page.waitForSelector("#pack-settings", { state: "visible" }); assert.equal(await bare.page.evaluate(() => document.querySelector("#movie").open), false); await bare.context.close(); ready = true; }
  picks = [{ clips: [beach, dog], refused: [] }];
  if (german) await say("Video schneiden"); else await say("put some music on my holiday video"); await page.waitForSelector("#movie[open]"); await rest(900); await inside("first page"); await shot(`${size}-first`);
  await press("open"); await page.waitForSelector(on("work")); await page.waitForFunction(() => [...document.querySelectorAll("#movie .mov-clip img,#movie .mov-end img")].every(i => i.naturalWidth > 0)).catch(async () => { await shot("fail"); assert.fail(`no pictures: ${errors} ${await words("said")} ${await page.evaluate(() => [...document.querySelectorAll("#movie img")].map(i => i.outerHTML.slice(0, 160)).join("\n"))}`); }); await rest(300); await inside("two clips"); assert.equal(await page.evaluate(() => new Set([...document.querySelectorAll("#movie .mov-tools button")].map(b => Math.round(b.getBoundingClientRect().top))).size), 1, `${size}: the four tools in one row`); if (size === "laptop") assert.ok(await page.evaluate(() => { const root = document.querySelector("#movie"); return root.scrollHeight <= root.clientHeight + 1 && document.querySelector("#movie .mov-tools").getBoundingClientRect().bottom <= document.querySelector("#movie .mov-acts").getBoundingClientRect().top; }), "a low window holds the whole page"); await shot(`${size}-clips`);
  assert.equal(await page.locator("#movie .mov-clip").count(), 2); assert.equal(await words("total"), "0:13.0"); assert.equal(await page.inputValue(on("shape")), "wide");
  if (german) { assert.doesNotMatch((await page.innerText("#movie")).replace(/Beach with the family\.mp4|The dog\.MOV/g, ""), /\b(?:the|clip is|music she|video program|start over|leave out|shape|length)\b/i); await shot("german-page"); assert.deepEqual(errors, []); await context.close(); return console.log("german: passes"); }
  // The ends: by the slider, and typed.
  await page.locator("#movie .mov-clip").first().click(); await page.fill(on("fromat"), "0:02"); await page.press(on("fromat"), "Enter"); await page.fill(on("toat"), "6,5"); await page.press(on("toat"), "Enter"); assert.equal(await words("total"), "0:09.5"); assert.equal(await page.inputValue(on("fromat")), "0:02.0");
  await page.fill(on("fromat"), "9:00"); await page.press(on("fromat"), "Enter"); assert.equal(await page.inputValue(on("fromat")), "0:06.4", "never past its end"); await page.fill(on("fromat"), "2"); await page.press(on("fromat"), "Enter");
  // Cut in two, leave the middle out, change the order.
  await press("half"); assert.equal(await page.locator("#movie .mov-clip").count(), 3); await press("later"); assert.deepEqual(await page.locator("#movie .mov-clip-name").allTextContents(), ["Beach with the family.mp4", "Beach with the family.mp4", "The dog.MOV"]); await press("remove"); assert.equal(await page.locator("#movie .mov-clip").count(), 2);
  // Music she plays, and her voice.
  await page.selectOption(on("piece"), size === "pc" ? "sea" : "lullaby"); await page.waitForSelector(on("songset"), { timeout: 90_000 }); assert.equal(await words("songname"), size === "pc" ? "Calm sea" : "Lullaby"); assert.ok(wavLong(sounds.at(-1)) > 20); await page.locator(on("loud")).fill("60");
  await page.fill(on("words"), "This was our summer. We loved it!"); const before = sounds.length; await press("speak"); await said("Her words are"); assert.equal(sounds.length, before + 1); assert.ok(Math.abs(wavLong(sounds.at(-1)) - 3.78) < .05, "two sentences with a breath"); await page.locator(on("voiceat")).fill("1"); await page.locator(on("soft")).check();
  await inside("music and voice"); await shot(`${size}-ready`);
  // Making it, with a way to stop.
  let open; gate = new Promise(r => { open = r; }); await press("make"); await rest(200); assert.equal(await words("make"), "Stop"); await inside("making"); await shot(`${size}-making`); await press("make"); await rest(100); open(); gate = null; await said("^Stopped"); await idle(); assert.equal(await page.isVisible(on("save")), false);
  await press("make"); await said("^Done: "); await idle(); const { request } = last("make_movie"); assert.deepEqual(request.clips.map(c => [c.id, c.sound]), [["c1", true], ["c2", false]]); assert.deepEqual([request.shape, request.large, request.soft, request.sound_only, request.music.volume, request.voice.at], ["wide", false, true, false, .6, 1]);
  await page.waitForFunction(() => document.querySelector("#movie video").videoWidth > 0); assert.ok(Math.abs(await page.evaluate(() => document.querySelector("#movie video").duration) - 7.25) < .3); await rest(700); await inside("done");
  // FILM-BAR-1: her own bar lies on the lower edge of the film and works it; the browser's gray one is gone.
  const bar = await page.evaluate(async () => { const film = document.querySelector("#movie video"), bar = document.querySelector("#movie .film-bar"), one = film.getBoundingClientRect(), two = bar.getBoundingClientRect(), seek = bar.querySelector("input"); seek.value = "3"; seek.dispatchEvent(new Event("input")); seek.dispatchEvent(new Event("change")); await new Promise(done => setTimeout(done, 400)); const at = film.currentTime; film.muted = true; bar.querySelector("[data-film=play]").click(); await new Promise(done => setTimeout(done, 700)); const ran = !film.paused; film.click(); return { gray: film.controls, left: two.left - one.left, right: one.right - two.right, foot: one.bottom - two.bottom, at, ran, rests: film.paused, told: bar.querySelector("span").textContent, name: bar.querySelector("[data-film=play]").getAttribute("aria-label") }; });
  assert.ok(!bar.gray && bar.left >= 0 && bar.left < 8 && bar.right >= 0 && bar.right < 8 && bar.foot >= 0 && bar.foot < 8 && Math.abs(bar.at - 3) < .2 && bar.ran && bar.rests, `${size}: ${JSON.stringify(bar)}`); assert.match(bar.told, /^0:0\d \/ 0:07$/);
  // The finished video stands right under the clips, and all of it can be seen without scrolling.
  const film = await page.evaluate(() => { const box = s => document.querySelector(`#movie ${s}`).getBoundingClientRect(), cut = document.querySelector("#movie .mov-cut"), v = box("video"); return { under: v.top - box(".mov-strip").bottom, over: box(".mov-cut").top - v.bottom, foot: box(".mov-acts").top - v.bottom, top: v.top, high: v.height, fits: cut.scrollHeight <= cut.clientHeight + 1 }; });
  assert.ok(film.under >= 0 && film.over >= 0 && film.over < 40 && film.foot >= 0 && film.top >= 0 && film.high > 240 && film.fits, `${size}: the finished video ${JSON.stringify(film)}`); await shot(`${size}-done`);
  await press("save"); await said("^Saved: Beach with the family edited.mp4"); assert.equal(saves.at(-1).kind, "mp4");
  // A change takes the old film away and says why.
  await page.locator(on("soft")).click(); await said("^You changed something"); assert.equal(await page.isVisible(on("film")), false); assert.equal(await page.isVisible(on("save")), false);
  await press("only"); await said("^Done: "); await idle(); await press("save"); await said("sound.mp3"); assert.equal(last("make_movie").request.sound_only, true); await inside("the sound");
  assert.deepEqual(await page.evaluate(() => { const box = s => document.querySelector(`#movie ${s}`).getBoundingClientRect(); return [box(".mov-tune").top >= box(".mov-strip").bottom, box(".mov-cut").top >= box(".mov-tune").bottom && box(".mov-cut").top - box(".mov-tune").bottom < 40, box(".mov-cut").width > 400, box(".mov-acts").top >= box(".mov-tune").bottom]; }), [true, true, true, true], `${size}: the sound stands under the clips too`); await rest(400); await shot(`${size}-sound`);
  // TUNE-1: heard from her own player, with a key, a place and the time.
  assert.equal(await page.isVisible(on("film")), false); await page.locator(on("hear")).click(); await page.waitForFunction(() => document.querySelector("#movie [data-mov=film]").currentTime > .2); assert.equal(await page.getAttribute(on("tune"), "data-on"), "true"); assert.match(await page.textContent(on("when")), /^0:0\d\.\d \/ 0:\d\d\.\d$/);
  await page.locator(on("seek")).fill("4"); assert.ok(await page.evaluate(() => document.querySelector("#movie [data-mov=film]").currentTime >= 3.9)); await page.locator(on("hear")).click(); await page.waitForSelector("#movie [data-mov=tune][data-on=false]");
  // A file that is no video is named; a fault of the program is shown.
  picks = [{ clips: [], refused: ["notes.mp4"] }]; await press("add"); await said("^notes.mp4: this could not"); fail = "There is not enough free space for this video."; await press("make"); await said("enough free space");
  await press("again"); assert.equal(await page.isVisible(on("new")), false, "one press never takes the whole film"); await press("again"); assert.equal(await page.isVisible(on("new")), true); assert.ok(calls.some(([c]) => c === "clear_movie")); await page.locator(on("close")).click(); await rest(600); assert.match(await lastReply(), /then the music/);
  await openAbility(page, "nav-movie"); await page.waitForSelector("#movie[open]"); await page.locator(on("close")).click();
  assert.deepEqual(errors, []); await context.close(); console.log(`${size}: passes`);
}
try {
  for (const one of SIZES) if (!only || only.includes(one[0])) await go(one);
  // MOVIE-TURN-1: said before there is a video, done as soon as it is chosen, and gone on with in the chat.
  if (!only || only.includes("turn")) {
    const { page, errors, shot, say, lastReply, context } = await app.open(DESKTOP, { init }), on = name => `#movie [data-mov=${name}]`, words = name => page.textContent(on(name)), shut = async () => { await page.locator(on("close")).click(); await page.waitForTimeout(500); }; await page.keyboard.press("Escape");
    picks = [{ clips: [beach], refused: [] }]; await say("my video is sideways"); await page.waitForSelector("#movie[open]"); await page.locator(on("open")).click(); await page.waitForSelector(on("work")); await page.waitForFunction(() => /^I turned it a quarter to the right/.test(document.querySelector("#movie [data-mov=said]").textContent)); assert.equal(await page.inputValue(on("shape")), "tall");
    await page.waitForFunction(() => [...document.querySelectorAll("#movie .mov-clip img,#movie .mov-end img")].every(i => i.naturalHeight > i.naturalWidth), null, { timeout: 8000 }).catch(() => assert.fail("the pictures are turned too"));
    await page.selectOption(on("speed"), "2"); assert.equal(await words("total"), "0:04.0"); await page.selectOption(on("limit"), "20"); await page.waitForTimeout(400); await shot("turn-page"); await shut();
    for (const [ask, reply] of [["cut the last 1 second", /^It is 0:03\.0 long now/], ["undo that", /^Taken back/], ["turn it again", /^I turned it a quarter to the right/], ["slow it down", /^It plays at its normal speed and is 0:08\.0 long/], ["make it three times slower", /^It plays at 0\.33× speed now/], ["undo that", /^Taken back/], ["cut out 0:02 to 0:04", /^That part is out\. The video is 0:06\.0 long now/], ["it's still too big", /^The finished file stays under 10 MB/], ["make my video under 7 mb", /^The finished file stays under 7 MB/]]) { await say(ask); await page.waitForTimeout(500); assert.match(await lastReply(), reply, ask); await shut(); }
    await say("turn a video into a gif"); await page.waitForTimeout(500); assert.match(await lastReply(), /^That I can't do[^]*get Kdenlive/); assert.equal(await page.evaluate(() => document.querySelector("#movie").open), false, "no page for what she can't do");
    await say("make it"); await page.waitForFunction(() => /^Done: /.test(document.querySelector("#movie [data-mov=said]").textContent)); const { request } = calls.filter(([c]) => c === "make_movie").at(-1)[1];
    assert.deepEqual([request.limit, request.shape, request.clips.map(c => [c.from, c.to, c.turn, c.speed])], [7, "wide", [[0, 2, 180, 1], [4, 8, 180, 1]]]); assert.equal(await page.evaluate(() => document.querySelector("#movie [data-mov=limit]").selectedOptions[0].textContent), "Under 7 MB"); await page.waitForTimeout(500); await shot("turn-done");
    // With nothing on the page a cut is kept too, and the file window opens by itself.
    await page.locator(on("again")).click(); await page.locator(on("again")).click(); await shut(); picks = [{ clips: [beach], refused: [] }]; await say("cut the first 2 seconds"); await page.waitForFunction(() => /^It is 0:06\.0 long now/.test(document.querySelector("#movie [data-mov=said]").textContent)); assert.equal(await lastReply(), "Choose your video, and I cut it right away."); assert.equal(await words("total"), "0:06.0");
    assert.deepEqual(errors, []); await context.close(); console.log("turn: passes");
  }
  // A phone has no FFmpeg: she says so, and the card stays away.
  if (!only || only.includes("phone")) { const { page, say, lastReply, errors } = await app.open(PHONE); await page.keyboard.press("Escape"); await say("trim my video"); await page.waitForTimeout(700); assert.match(await lastReply(), /on a Windows PC/); assert.equal(await page.evaluate(() => document.querySelector("#movie").open || !document.querySelector("#nav-movie").hidden), false); assert.deepEqual(errors, []); console.log("phone: passes"); }
  console.log(`Edit videos: passes, pictures in ${folder}`);
} finally { await app.close(); }
