// SHEET-TIMES-1, WRAP-GROWS-1, ROOM-FOR-NUMBERS-1: a time sheet typed by hand, and a
// file whose cells hold long notes, narrow columns and looks without a number.
// node tests/sheet-times-browser.mjs [folder]   ONLY=pc,phone
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { createBook, loadEngine } from "../ui/sheet-engine.mjs";

await loadEngine(readFileSync(new URL("../ui/vendor/ironcalc/wasm_bg.wasm", import.meta.url)));
const made = await createBook({ language: "en", region: "en-US", zone: "UTC", currency: "USD" }), one = (row, column, bottom = row) => ({ top: row, bottom, left: column, right: column });
for (const [row, column, text] of [[1, 1, "What"], [1, 2, "Due"], [1, 3, "Cost"], [1, 4, "Part"], [1, 5, "Note"], [2, 1, "Rent"], [2, 2, "11/01/2026"], [2, 3, "1450"], [2, 4, "3.333333333"], [2, 5, "Goes out by itself"], [3, 1, "Food"], [3, 3, "1688.4"], [3, 4, "8"], [3, 5, "Went over because of Thanksgiving dinner for eleven people and two dogs"], [4, 1, "Car"]]) made.write(row, column, text);
made.look(one(2, 2, 6), "num_fmt", "mm/dd/yyyy"); made.look(one(2, 3, 6), "num_fmt", '_("$"* #,##0.00_);_("$"* \\(#,##0.00\\);_("$"* "-"??_);_(@_)'); made.look(one(2, 5, 4), "alignment.wrap_text", "true"); made.setWidth(2, 2, 66); made.setWidth(3, 3, 76); made.setWidth(4, 4, 56); made.setWidth(5, 5, 170);
const FILE = { name: "Budget.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from(made.toXlsx()) };
const app = await launch(process.argv[2] ?? "/tmp/sheet-times", { answer: () => "Gladly." });
await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size)).map(async ([size, options]) => {
  const { page, shot, errors } = await app.open({ ...options, reducedMotion: "reduce" }), on = part => `#sheet [data-sht=${part}]`, rest = ms => page.waitForTimeout(ms);
  /** Every cell in sight by its name, as it is drawn. */
  const cells = () => page.evaluate(() => { const at = node => node.getBoundingClientRect(), heads = [...document.querySelectorAll("#sheet .sht-head")].map(node => ({ name: node.textContent, box: at(node) })), out = {}; for (const node of document.querySelectorAll("#sheet .sht-cell")) { const box = at(node), x = box.left + 3, y = box.top + 3, column = heads.find(({ name, box }) => /^[A-Z]/.test(name) && x > box.left && x < box.right), row = heads.find(({ name, box }) => /^\d/.test(name) && y > box.top && y < box.bottom); if (column && row) out[column.name + row.name] = { text: node.textContent, high: box.height, cut: node.firstChild.offsetHeight > box.height + 1, small: Number.parseFloat(getComputedStyle(node.firstChild).fontSize), x: box.left + box.width / 2, y: box.top + box.height / 2 }; } return out; });
  const until = async (name, want) => { for (let go = 0; go < 40; go++) { if ((await cells())[name]?.text === want) return; await rest(60); } assert.equal((await cells())[name]?.text, want, `${size}: ${name}`); };
  const type = async (name, text) => { let spot; for (let go = 0; go < 40 && !(spot = (await cells())[name]); go++) await rest(60); await (options.hasTouch ? page.touchscreen.tap(spot.x, spot.y) : page.mouse.click(spot.x, spot.y)); await rest(90); if (options.hasTouch) { await page.touchscreen.tap(spot.x, spot.y); await page.fill(on("bar"), text); await page.press(on("bar"), "Enter"); } else { await page.keyboard.type(text); await page.keyboard.press("Enter"); } await rest(120); };
  await openAbility(page, "nav-sheet"); await rest(400); await page.click(on("blank")); await page.waitForSelector("#sheet .sht-cell");
  for (const [name, text, want] of [["A1", "9:00", "9:00"], ["B1", "5:30 pm", "5:30 PM"], ["C1", "=B1-A1", "8:30"], ["A2", "8:15 am", "8:15 AM"], ["B2", "16:45", "16:45"], ["C2", "=B2-A2", "8:30"], ["C3", "=SUM(C1:C2)", "17:00"], ["A4", "Nov 3, 2026", "Nov 3, 2026"], ["B4", "Dec 24, 2026", "Dec 24, 2026"], ["C4", "=B4-A4", "51"]]) { await type(name, text); await until(name, want); }
  await shot(`${size}-times`); await page.click(on("undo")); await until("C4", "");
  await page.setInputFiles(on("file"), FILE); await page.waitForFunction(() => !document.querySelector("#sheet").dataset.busy); await until("A2", "Rent"); await rest(400);
  const all = await cells(); assert.equal(all.B2.text, "11/01/2026"); assert.match(all.C2.text, /1,450\.00/); assert.match(all.D2.text, /^3\.3+$/); assert.ok(all.D2.text.length < 11, "fewer decimals"); for (const name of ["B2", "C2"]) assert.ok(all[name].small >= 8.8, `${size}: ${name} can be read`);
  for (const name of ["B3", "C4", "B5"]) assert.equal(all[name]?.text ?? "", "", `${size}: ${name} is empty`);
  if (size === "pc") { assert.ok(all.E3.high > all.E2.high * 1.5, "the row is as high as its note"); assert.ok(!all.E3.cut && !all.E2.cut, "all of the note"); }
  else { await page.evaluate(() => { document.querySelector("#sheet .sht-stage").scrollLeft = 200; }); await rest(500); const now = await cells(); assert.ok(now.E3.high > now.E2.high * 1.5 && !now.E3.cut, "the row is as high as its note"); }
  await shot(`${size}-file`); assert.deepEqual(errors, []);
}));
await app.close();
console.log("sheet-times: ok");
