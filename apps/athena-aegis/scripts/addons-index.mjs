// ADDON-1: check every add-on in ui/addons and write the public list.
// Usage: node scripts/addons-index.mjs [--check] [file …]
// With files, only checks them, which is what an author runs first.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { abilityWords, readAddon } from "../ui/addons.mjs";
import { READY_TOOLS } from "../ui/tool-library.mjs";

const folder = new URL("../ui/addons/", import.meta.url), taken = READY_TOOLS.map(tool => tool.name);
export function buildIndex() {
  const files = readdirSync(folder).filter(file => /\.(?:html|md)$/.test(file) && file !== "README.md").sort(), seen = new Set();
  return { v: 1, addons: files.map(file => {
    const text = readFileSync(new URL(file, folder), "utf8"), addon = readAddon(text, taken);
    if (basename(file).replace(/\.\w+$/, "") !== addon.id) throw new Error(`${file}: the file must be named after its id, ${addon.id}.`);
    for (const key of [addon.id, addon.name.toLowerCase(), ...addon.say]) { if (seen.has(key) && key !== addon.name.toLowerCase()) throw new Error(`${file}: "${key}" is used by another add-on.`); seen.add(key); }
    return { id: addon.id, name: addon.name, kind: addon.kind, version: addon.version, author: addon.author, license: addon.license, about: addon.about, file, sha256: createHash("sha256").update(text).digest("hex") };
  }) };
}
if (process.argv[1]?.endsWith("addons-index.mjs")) {
  const files = process.argv.slice(2).filter(each => !each.startsWith("--"));
  if (files.length) for (const file of files) { const addon = readAddon(readFileSync(file, "utf8"), taken); console.log(`${file}: ${addon.name} ${addon.version} is fine.\n  ${abilityWords(addon).join("\n  ")}`); }
  else {
    const text = JSON.stringify(buildIndex(), null, 2) + "\n", at = new URL("index.json", folder);
    if (process.argv.includes("--check")) { if (readFileSync(at, "utf8") !== text) throw new Error("ui/addons/index.json is out of date. Run node scripts/addons-index.mjs."); }
    else writeFileSync(at, text);
    console.log(`${JSON.parse(text).addons.length} add-ons, all fine.`);
  }
}
