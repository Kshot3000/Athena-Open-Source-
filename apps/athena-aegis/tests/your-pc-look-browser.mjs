// YOUR-PC-LOOK-1 browser proof: the Your PC window, the files she finds and the plans that wait for a yes,
// in the real page over a stand-in for the native side; in a wide window, in a narrow one and in German.
// Usage: NODE_PATH=$(npm root -g) node tests/your-pc-look-browser.mjs [output folder]
import assert from "node:assert/strict";
import { launch, tooWide } from "./view-harness.mjs";

const day = n => Date.now() - n * 86_400_000;
const FOUND = [["Lease agreement 2026.pdf", "Documents/Home", 3], ["Budget for the new flat.xlsx", "Documents", 9], ["Hallway.jpg", "Pictures", 12], ["Moving plan.pptx", "Desktop", 20], ["Boiler letter.txt", "Documents/Home", 31, true], ["Notes", "Desktop", 40]]
  .map(([name, folder, ago, inside]) => ({ path: `${folder}/${name}`, name, folder, modified: day(ago), created: day(ago), size: (ago + 1) * 700_000, inside: !!inside }));
// FIND-WORDS-1: more than one card shows at once.
const MANY = Array.from({ length: 23 }, (_, n) => ({ path: `Downloads/Holiday clip ${n + 1}.mp4`, name: `Holiday clip ${n + 1}.mp4`, folder: "Downloads", modified: day(n), created: day(n), size: (23 - n) * 310_000_000, inside: false }));
const LONG = "a very long name that somebody gave to one single scanned document without a thought for its reader.pdf";
const TIDY = { ticket: "t1", folder: "Downloads", count: 14, left: 2, more: 0, groups: [
  { folder: "Documents", files: ["Electric bill.pdf", "Lease scan.pdf", "Letter to school.docx", LONG] }, { folder: "Installers", files: ["setup.exe"] },
  { folder: "Pictures", files: ["IMG_2041.jpg", "IMG_2042.jpg", "IMG_2043.jpg", "Screenshot 1.png", "cat.jpg (as cat (2).jpg, that name is taken)"] },
  { folder: "Spreadsheets", files: ["budget.xlsx", "Settings"] }, { folder: "Videos", files: ["holiday clip.mp4", "first steps.mov"] }] };
const UNDO = { ...TIDY, ticket: "t2", count: 3, left: 1, groups: [{ folder: "Downloads", files: ["a.pdf", "b.jpg", "c.zip"] }] };

async function look(name, options, code) {
  let folders = [];
  const list = () => folders.map(name => ({ name, path: name }));
  const app = await launch(process.argv[2] ?? "/tmp/your-pc-look", { native: (command, args) => {
    if (["shared_folders", "pc_folders"].includes(command)) return list();
    if (command === "writable_folders") return [];
    if (command === "pc_allow") { folders = args?.pick ? [...folders, "Taxes"] : ["Desktop", "Documents", "Downloads"]; return list(); }
    if (command === "tool_find_files") return args.request.order === "largest" ? { files: MANY, total: 23, complete: true, exact: true, looked: ["Desktop", "Downloads"] } : { files: FOUND, total: 6, complete: true, exact: true, looked: ["Desktop"] };
    if (command === "pc_plan_tidy") return TIDY;
    if (command === "pc_plan_undo") return UNDO;
    if (command === "pc_plan_open") return { ticket: "t3", name: "Boiler letter.txt", kind: "file", place: "Documents/Home" };
    throw new Error("Not in this stand-in");
  } });
  try {
    const { page, errors, calls, shot, context } = await app.open({ ...options, deviceScaleFactor: 2, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", ...(code && { "athena.language.v1": code }) } });
    const say = (en, de) => code ? de : en, asked = command => calls.filter(([name]) => name === command);
    const open = async () => { await page.evaluate(() => document.getElementById("nav-pc").click()); await page.waitForSelector("#pc-dialog[open]"); await page.waitForTimeout(300); };
    const fits = async part => assert.deepEqual(await tooWide(page, `${part}, ${part} *:not(.sr-only,input)`), []);
    const card = page.locator("#oly-aegis"), answer = async n => { await card.locator(".oly-actions button").nth(n).click(); await page.waitForFunction(() => document.querySelector("#cancel-chat").hidden); };

    // The window: writing starts at once, and it says what she can reach.
    await open(); assert.equal(await page.evaluate(() => document.activeElement.id), "pc-find-text"); await fits("#pc-dialog"); await shot(`${name}-window`);
    assert.equal(await page.getAttribute("#pc-access", "data-open"), "false");
    await page.click("#pc-allow"); await page.waitForSelector("#pc-allow", { state: "hidden" });
    assert.equal(await page.getAttribute("#pc-access", "data-open"), "true"); assert.equal(await page.inputValue("[name=pc-folder]:checked"), "Downloads");
    // The choices are real radio buttons: arrows move through them, and one stays chosen when a folder is added.
    await page.focus("[name=pc-folder]:checked"); await page.keyboard.press("ArrowLeft"); assert.equal(await page.inputValue("[name=pc-folder]:checked"), "Documents");
    await page.click("#pc-pick"); await page.waitForFunction(() => document.querySelectorAll("[name=pc-folder]").length === 4); assert.equal(await page.inputValue("[name=pc-folder]:checked"), "Documents");
    await page.check("[name=pc-how][value=month]"); await fits("#pc-dialog"); await shot(`${name}-window-allowed`);

    // The plan: every file stands under its folder, whole, and the list can be scrolled by keyboard.
    await page.click("#pc-tidy button[type=submit]"); await card.waitFor();
    assert.deepEqual([asked("pc_plan_tidy")[0][1].request.folder, asked("pc_plan_tidy")[0][1].request.how], ["Documents", "month"]);
    assert.match(await card.locator("h3").textContent(), say(/^Move 14 files inside Downloads\?$/, /^14 Dateien innerhalb von Downloads verschieben\?$/));
    assert.deepEqual(await page.$$eval(".pc-plan li li", all => all.map(each => each.textContent)), TIDY.groups.flatMap(group => group.files));
    assert.deepEqual(await page.$$eval(".pc-plan li strong", all => all.map(each => each.textContent)), TIDY.groups.map(group => group.folder), "a real folder keeps its name in every language");
    assert.equal(await page.evaluate(() => document.querySelector(".pc-plan>ul").tabIndex), 0); await fits(".pc-plan"); await page.waitForTimeout(300); await shot(`${name}-plan`);
    const buttons = await card.locator(".oly-actions").boundingBox(); assert.ok(buttons.y + buttons.height <= options.viewport.height && buttons.x + buttons.width <= options.viewport.width, "the answer is on the screen");
    await answer(1); assert.equal(asked("pc_move").length, 0);

    await open(); await page.click("#pc-undo"); await card.waitFor(); assert.match(await page.textContent(".pc-plan strong"), say(/^Back to Downloads$/, /^Zurück zu Downloads$/)); await shot(`${name}-undo`); await answer(1);

    // Found files carry a sign for their kind. A ready-made search asks for what it says.
    await open(); await page.click("[data-find]"); await page.waitForSelector(".found-files"); await page.waitForTimeout(300);
    assert.deepEqual(asked("tool_find_files")[0][1].request.types.includes("jpg") && asked("tool_find_files")[0][1].request.after !== null, true);
    assert.deepEqual(await page.$$eval(".found-files .file-sign", all => all.map(each => [each.textContent, each.dataset.family])), [["PDF", "pdf"], ["XLSX", "sheet"], ["JPG", "picture"], ["PPTX", "slides"], ["TXT", "other"]]);
    await fits(".found-files"); await shot(`${name}-found`);

    await open(); await page.fill("#pc-open-text", "boiler letter"); await page.press("#pc-open-text", "Enter"); await card.waitFor();
    assert.equal(await page.textContent(".pc-one strong"), "Boiler letter.txt"); assert.match(await page.textContent(".pc-one small"), /Documents\/Home$/); await fits(".pc-plan"); await shot(`${name}-open`); await answer(1);
    assert.equal(asked("pc_open").length, 0);

    // FIND-WORDS-1: asked in the chat, sizes on every line, and the rest behind one button.
    await page.fill("#prompt", "what's taking up space on my computer"); await page.press("#prompt", "Enter");
    const box = page.locator(".found-box").last(), rows = box.locator("li"); await box.locator(".found-more").waitFor();
    assert.equal(await rows.count(), 8); assert.match(await rows.first().textContent(), /6\.6 GB/); await fits(".found-box"); await page.waitForTimeout(300); await shot(`${name}-largest`);
    await box.locator(".found-more").click(); assert.equal(await rows.count(), 23); assert.equal(await box.locator(".found-more").count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.closest("li")?.querySelector("strong").textContent), "Holiday clip 9.mp4", "the keyboard goes on where the list went on");
    assert.deepEqual(errors, []); await context.close(); console.log(`${name}: passed`);
  } finally { await app.close(); }
}
// A phone gives her no files: she says so, and nothing is looked for.
async function phone() {
  const app = await launch(process.argv[2] ?? "/tmp/your-pc-look", { native: command => { if (["shared_folders", "writable_folders"].includes(command)) return []; throw new Error("Not in this stand-in"); } });
  try {
    const { page, errors, calls, shot, context } = await app.open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce", userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36" }, { storage: { "athena.sounds.v1": "off" } });
    await page.fill("#prompt", "show my downloads"); await page.press("#prompt", "Enter");
    await page.waitForFunction(() => /can't look through the files on this phone/.test(document.querySelector("#messages").textContent)); await page.waitForTimeout(400); await shot("phone-answer");
    assert.equal(calls.some(([name]) => /tool_find_files|qwen_chat_stream/.test(name)), false); assert.deepEqual(errors, []); await context.close(); console.log("phone: passed");
  } finally { await app.close(); }
}
await Promise.all([phone(), look("wide", { viewport: { width: 1396, height: 889 } }), look("narrow", { viewport: { width: 390, height: 844 } }), look("german", { viewport: { width: 1396, height: 889 } }, "de")]);
