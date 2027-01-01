// SMALL-PHONE-1: most Android phones are 360 points wide, and words are longer in other languages than in English.
// Every page is opened at that size, and no button lies under another thing, no name over another.
//   NODE_PATH=$(npm root -g) node tests/small-phone-browser.mjs [output folder]   (about 80 s for a language)
//   LANGS=de,fr (from en, de, fr, es, it, pt; de is the one that is tried), IDS=world,calendar for some pages,
//   SIZE=laptop for 1280 x 680 (LAPTOP-1: what a common laptop leaves for the window)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, faults, launch } from "./view-harness.mjs";

const LOCALE = { en: "en-US", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT", pt: "pt-BR" }, only = process.env.IDS?.split(","), laptop = process.env.SIZE === "laptop";
// A card on its way to its place, and what scrolls under buttons that stay at the bottom.
const FINE = { solitaire: /./, wallcal: /wc-gold|Save|speichern|Als PDF|Enregistrer|Garder|Guardar|Salva|Salvar/, hands: /./ };
const app = await launch(process.argv[2] ?? "/tmp/small-phone", { native: () => { throw new Error("Not in this stand-in"); } });
await Promise.all((process.env.LANGS ?? "de").split(",").map(async lang => {
  const { page, shot, errors } = await app.open({ ...laptop ? { ...DESKTOP, viewport: { width: 1280, height: 680 } } : { ...PHONE, viewport: { width: 360, height: 740 } }, locale: LOCALE[lang] }, { storage: { "athena.sounds.v1": "off", "athena.language.v1": lang } }), bad = []; await page.waitForTimeout(600);
  const pages = (await page.evaluate(() => [...new Set([...document.querySelectorAll('[id^="nav-"]')].map(node => node.id.slice(4)))])).filter(id => !only || only.includes(id)); let seen = 0;
  for (const id of pages) {
    await page.evaluate(id => document.getElementById(`nav-${id}`).click(), id); await page.waitForTimeout(600);
    if (await page.evaluate(() => !!document.querySelector("dialog[open]"))) {
      seen++; const look = async () => (await faults(page)).filter(line => /^(?:under|over|cut)/.test(line) && !FINE[id]?.test(line)); let wrong = await look();
      // A busy computer may still be drawing it.
      if (wrong.length) { await page.waitForTimeout(900); wrong = await look(); } if (wrong.length) { bad.push(`${id}: ${wrong.join(" | ")}`); await shot(`${lang}-${id}`); }
      const wide = await page.evaluate(() => { const open = [...document.querySelectorAll("dialog[open]")].at(-1); return open.scrollWidth - open.clientWidth; }); if (wide > 1) bad.push(`${id}: ${wide} points too wide`);
    }
    await page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); }); await page.waitForTimeout(40);
  }
  assert.ok(only || seen > (laptop ? 70 : 80), `${seen} pages opened`); assert.deepEqual(bad, [], lang); assert.deepEqual(errors, [], lang); await page.close();
}));
await app.close();
console.log(`${laptop ? "Laptop" : "Small phone"}: every page fits.`);
