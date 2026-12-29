// BLENDER-1 browser proof. Usage: node tests/scene-browser.mjs [output folder]
// ATHENA_BLENDER=<a Python that has Blender's own bpy module> builds the scenes with the real
// Blender. Without it Blender is a stand-in that returns a drawn test picture.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DESKTOP, PHONE, launch, llm, tooWide } from "./view-harness.mjs";

const real = process.env.ATHENA_BLENDER, script = fileURLToPath(new URL("../src-tauri/blender/scene.py", import.meta.url)), work = mkdtempSync(join(tmpdir(), "athena-scene-"));
const brought = [], saved = [], made = [], removed = [], opened = [], asked = [], files = new Map();
let there = true, wait = null, brush;
const SIZE = { wide: [960, 540], square: [720, 720], tall: [540, 960] };
/** What blender.rs does with a request: write the list down, start Blender, keep its files. */
async function blender(id, request) {
  const [width, height] = SIZE[request.shape], out = join(work, id), alone = request.groups.some(g => g.move);
  if (!real) { const page = brush; await page.setViewportSize({ width: 480, height: 270 }); await page.setContent(`<body style="margin:0;height:100vh;background:linear-gradient(#5b6472,#c8ccd4);display:grid;place-items:center;color:#fff;font:700 28px sans-serif">Test scene ${made.length}</body>`); return { png: await page.screenshot(), webm: Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), blend: Buffer.from("BLEND"), glb: Buffer.from("glTF") }; }
  const groups = request.groups.map(g => ({ ...g, parts: g.parts.map(p => ({ round: false, rough: false, text: "", thick: 0, path: [], profile: [], points: [], ...p })) }));
  writeFileSync(`${out}.json`, JSON.stringify({ look: request.look, groups, ground: null, film: request.film, motion: alone ? "parts" : "turn", frames: request.film ? 12 : 1, width: request.film ? 480 : width, height: request.film ? 270 : height, samples: request.film ? 16 : 48 }));
  await new Promise((done, fail) => { let said = ""; const run = spawn(real, [script, "--", `${out}.json`, out]); run.stdout.on("data", d => { said += d; }); run.stderr.on("data", d => { said += d; }); run.on("exit", code => code === 0 && /ATHENA done/.test(said) ? done() : fail(new Error(said.slice(-600)))); });
  const read = kind => readFileSync(`${out}.${kind}`);
  return { [request.film ? "webm" : "png"]: read(request.film ? "webm" : "png"), blend: read("blend"), glb: read("glb") };
}
const app = await launch(process.argv[2] ?? "scene-captures", {
  answer: prompt => { asked.push(prompt); return /famous singer/.test(prompt) ? "NO" : /as it stands/.test(prompt) ? "Look: sunset\nLawn | cylinder | 200 x 200 x 6 | ground | #5f9e46 | matte\nCat | cat | normal | on Lawn | own | own\nTree | christmas tree | normal | right of Cat | own | own\nGifts | gift | small | 3 around Tree | own | own" : "Here is the list:\nLook: studio\nLawn | cylinder | 200 x 200 x 6 | ground | #5f9e46 | matte\nCat | cat | normal | on Lawn | own | own\nTree | christmas tree | normal | right of Cat | own | own"; },
  native: async (command, args) => {
    if (command === "pack_list") return []; if (command === "movie_ready") return true; if (command === "clear_movie") return null;
    if (command === "movie_made") { brought.push(args); return { id: "m1", name: args.name, seconds: 5, width: 960, height: 540, sound: false }; }
    if (command === "blender_status") return { from: there ? "installed" : "", version: there ? "5.3" : "" };
    if (command === "make_scene") { made.push(args.request); if (wait) await wait; const id = `00000000-0000-4000-8000-${String(made.length).padStart(12, "0")}`; files.set(id, await blender(id, args.request)); return { id, width: 960, height: 540, seconds: 12 }; }
    if (command === "read_scene") { const bytes = files.get(args.id)?.[args.kind]; if (!bytes) throw new Error("gone"); return [...bytes]; }
    if (command === "remove_scene") { removed.push(args.id); files.delete(args.id); return null; }
    if (command === "open_scene") { opened.push(args.id); return null; }
    if (command === "stop_scene" || command === "stop_picture") return null;
    if (command === "save_made_file") { saved.push([args.name, Buffer.from(args.data, "base64")]); return args.name; }
    throw new Error("Not in this stand-in");
  },
});
const { page, context, errors, shot, say, lastReply } = await app.open(DESKTOP);
await page.keyboard.press("Escape"); brush = await context.newPage();
if (real || llm) page.setDefaultTimeout(180_000);
const settled = words => page.waitForFunction(words => new RegExp(words).test(document.querySelector("[data-studio=status]").textContent), words).catch(async error => { throw new Error(`${words}: ${await page.textContent("[data-studio=status]")} ${errors.join()} ${error.message}`); });
const drawn = () => page.waitForFunction(() => document.querySelector(".studio-canvas img")?.naturalWidth > 0), side = name => page.locator(`#studio .pulse-info button:text-is('${name}')`);

// One known thing: no question to the model.
let go; wait = new Promise(r => { go = r; });
await say("make a 3D model of a red mug"); await page.waitForSelector("#studio[open]"); await settled("Building it in Blender"); await page.waitForTimeout(300); await shot("building"); go(); wait = null;
await settled("^Done"); await drawn(); await page.waitForTimeout(1200); await shot("mug");
assert.equal(asked.length, 0); assert.deepEqual([made[0].film, made[0].shape, made[0].look, made[0].groups.length], [false, "wide", "studio", 1]);
assert.deepEqual(await tooWide(page, "#studio, #studio .pulse-info"), []);
// A plain change, a film, Blender itself, and the three files.
await page.fill("[aria-label='How to change this scene']", "make it blue"); await side("Change it").click(); await settled("^Done"); assert.equal(asked.length, 0); assert.equal(made.at(-1).groups[0].parts[0].color, "#2c6fc4"); await drawn();
await side("Make a film of it").click(); await settled("^Done"); assert.equal(made.at(-1).film, true); assert.equal(await page.locator(".studio-strip button").count(), 3);
if (real) { await page.waitForFunction(() => document.querySelector(".studio-canvas video")?.videoWidth > 0); await page.waitForTimeout(500); } await shot("film");
// MOVIE-1: the film goes on to Edit videos, by its id and nothing else.
await page.click("#studio button:text-is('Cut it, add music')"); await page.waitForSelector("#movie .mov-clip"); assert.deepEqual([brought.length, brought[0].scene, files.has(brought[0].id)], [1, true, true]); assert.equal(await page.evaluate(() => document.querySelector("#studio").open), false); await page.click("#movie [data-mov=close]"); await page.evaluate(() => document.querySelector("#nav-studio").click()); await page.waitForSelector("#studio[open]");
await page.click("[data-studio=tools] .studio-gold"); await settled("^Saved"); assert.equal(saved.at(-1)[0], "Red mug.webm");
await side("Save the Blender file").click(); await settled("^Saved Red mug.blend"); await side("Save the 3D model").click(); await settled("^Saved Red mug.glb"); assert.equal(saved.at(-1)[1].subarray(0, 4).toString(), "glTF");
await side("Open in Blender").click(); await settled("Blender is opening"); assert.equal(opened.length, 1);
// The list can be changed by hand; a word she cannot build is named, and nothing is built.
const before = made.length; await page.fill("[aria-label='What it is built from']", "Thing | dragon | normal | ground | own | own"); await side("Film it again").click(); await settled("dragon.*not a thing"); assert.equal(made.length, before);
await page.click("[data-studio=close]"); assert.match(await lastReply(), /^I built “Red mug” in Blender/);

// Several things: she plans them, and a change goes back to her with the list.
await say("make a 3D scene of a cat next to a christmas tree"); await settled("^Done"); await drawn(); await page.waitForTimeout(300); await shot("cat-and-tree");
assert.equal(llm ? 1 : asked.length, 1); if (!llm) assert.deepEqual(made.at(-1).groups.map(g => g.name), ["Lawn", "Cat", "Tree"]);
await page.fill("[aria-label='How to change this scene']", "put presents under the tree, at sunset"); await side("Change it").click(); await settled("^Done"); await drawn(); await page.waitForTimeout(300); await shot("changed");
if (!llm) { assert.match(asked.at(-1), /as it stands:\nLook: studio\nLawn/); assert.equal(made.at(-1).look, "sunset"); assert.equal(made.at(-1).groups.length, 6); }
await page.click("[data-studio=close]");
await say("make 3D text that says ATHENA in gold"); await settled("^Done"); await drawn(); await page.waitForTimeout(300); await shot("letters"); assert.equal(made.at(-1).groups[0].parts[0].text, "ATHENA");
// Kept, and shown again after a restart; deleting takes Blender's files along.
await page.reload(); await page.waitForTimeout(800); await page.evaluate(() => document.getElementById("nav-studio").click()); await page.waitForTimeout(500); await shot("start");
await page.locator("[data-studio=browse]").click().catch(() => {}); await page.locator("[data-studio=list] button").first().click(); await drawn();
await page.click("#studio button:text-is('Delete')"); await page.click("#studio button:text-is('Delete for good?')"); await page.waitForTimeout(200); assert.equal(removed.length, 1);
if (!llm) { const count = made.length; await page.selectOption("#studio-kind", "scene"); await page.fill("#studio-ask", "a famous singer on a stage"); await page.press("#studio-ask", "Enter"); await settled("does not make that kind"); assert.equal(made.length, count); }
assert.deepEqual(errors, []); await context.close();

// Without Blender she says what is missing; a phone says where it works.
there = false;
for (const [options, words, name] of [[DESKTOP, "She needs Blender", "missing"], [PHONE, "Windows PC", "phone"]]) {
  const other = await app.open(options); await other.page.keyboard.press("Escape"); const count = made.length; await other.say("make a 3D model of a robot"); await other.page.waitForFunction(words => document.querySelector("[data-studio=status]").textContent.includes(words), words);
  await other.page.waitForTimeout(800); await other.shot(name); assert.equal(made.length, count); if (options === PHONE) assert.deepEqual(await tooWide(other.page, "#studio, #studio .pulse-bar"), []); assert.deepEqual(other.errors, []); await other.context.close();
}
await app.close(); console.log(`3D scenes: every check passed${real ? " with the real Blender" : ""}. Captures are in ${app.out}`);
