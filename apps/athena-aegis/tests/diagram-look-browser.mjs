// DIAGRAM-3D-1 browser proof: every kind of diagram gets its lit tiles, the page for one diagram fills the window,
// walking through it works, and the saved picture is not empty. It leaves a picture of each to be looked at.
// Usage: NODE_PATH=$(npm root -g) node tests/diagram-look-browser.mjs [folder]   ONLY=pc or phone, KIND=flow,pie
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/diagram-look"), fence = text => `Here it is.\n\n\`\`\`mermaid\n${text}\n\`\`\``, only = name => name?.split(",");
const KINDS = {
  flow: ["flowchart TD\n  A[Wake up] --> B{Is it raining?}\n  B -->|Yes| C[Take an umbrella]\n  B -->|No| D[Wear sunglasses]\n  C --> E([Walk to work])\n  D --> E\n  E --> F[(Coffee)]", 6],
  pie: ["pie title Where a day goes\n \"Sleep\" : 8\n \"Work\" : 8\n \"Food\" : 2\n \"Fun\" : 4\n \"Travel\" : 2", 1],
  talk: ["sequenceDiagram\n  participant You\n  participant Athena\n  participant PC\n  You->>Athena: Open my photos\n  Athena->>PC: Find the folder\n  PC-->>Athena: 214 pictures\n  Note over You,Athena: Nothing leaves this device", 7],
  mind: ["mindmap\n  root((Garden))\n    Spring\n      Sow\n      Prune\n    Summer\n      Water\n    Winter\n      Plan", 8],
  state: ["stateDiagram-v2\n  [*] --> Seed\n  Seed --> Plant: rain\n  Plant --> [*]", 2],
  time: ["timeline\n  title Flight\n  1903 : Wright brothers\n  1927 : Lindbergh\n  1969 : Moon : Concorde", 7],
  tables: ["erDiagram\n  OWNER ||--o{ DOG : has\n  DOG {\n    string name\n    int age\n  }", 2],
  rooms: ["flowchart LR\n  subgraph House\n    A((Hub)) --> B{{Lamp}}\n    A --> C[/Door/]\n  end\n  C --> D[Garden]", 4],
};
let answer = "", saved = null; const app = await launch(folder, { answer: () => answer, native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved = args; return args.name; } });
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || only(process.env.ONLY).includes(size))) {
    const { page, errors, say, shot } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.tour": "done" } }); page.setDefaultTimeout(12_000); let nr = 0;
    for (const [kind, [text, tiles]] of Object.entries(KINDS)) {
      if (process.env.KIND && !only(process.env.KIND).includes(kind)) continue; answer = fence(text); await say(`draw me a diagram of this, number ${nr + 1}`); await page.waitForFunction(many => document.querySelectorAll(".md-diagram[data-diagram=drawn]").length > many, nr); nr++;
      const seen = await page.evaluate(() => { const svg = [...document.querySelectorAll(".md-diagram .dg-frame svg")].at(-1); svg.scrollIntoView({ block: "center" }); return { faces: svg.querySelectorAll(".dg-face").length, sides: svg.querySelectorAll(".dg-side").length, wrong: [...svg.querySelectorAll(".dg-face")].filter(node => !/url\("?#dgl/.test(getComputedStyle(node).fill)).length }; });
      assert.ok(seen.faces >= tiles && seen.sides === seen.faces && !seen.wrong, `${size}, ${kind}: ${JSON.stringify(seen)}`); await page.waitForTimeout(200); const box = await page.evaluate(() => { const { x, y, width, height } = [...document.querySelectorAll(".md-diagram .dg-frame")].at(-1).getBoundingClientRect(); return { x, y: Math.max(0, y), width, height: Math.min(height, innerHeight - Math.max(0, y)) }; }); await page.screenshot({ path: join(folder, `${size}-${kind}.png`), clip: box });
    }
    await page.locator(".dg-tools button", { hasText: "Save picture" }).last().click(); await page.waitForTimeout(1500); const body = Object.values(saved ?? {}).find(value => typeof value === "string" && value.length > 5000); assert.ok(body, `${size}: a picture is saved`); writeFileSync(join(folder, `${size}-saved.png`), Buffer.from(body, "base64")); saved = null;
    await page.locator(".dg-tools button", { hasText: "Open" }).first().click(); await page.waitForSelector(".dg-stage svg"); await page.waitForTimeout(500);
    assert.deepEqual(await page.evaluate(() => { const box = document.querySelector("dialog.diagram").getBoundingClientRect(); return [box.left, Math.round(box.width) - innerWidth]; }), [0, 0], `${size}: the page fills the window`); await shot(`${size}-open`);
    const walk = page.locator("dialog.diagram button", { hasText: "Walk me through it" }); if (await walk.isVisible()) { await walk.click(); await page.waitForSelector("dialog.diagram .mermaid[data-lit]"); await shot(`${size}-walk`); }
    assert.deepEqual(errors, [], size); console.log(`${size} passes`); await page.context().close();
  }
  console.log(`Diagrams: passes, pictures in ${folder}`);
} finally { await app.close?.(); }
process.exit(0);
