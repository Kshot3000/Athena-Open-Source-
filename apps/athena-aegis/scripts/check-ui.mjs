// APP-CHECK-AUTO-1: syntax-check every shipped UI script without a hand-kept list.
// Before this, each new ui/*.mjs had to be added to package.json "check" AND to
// .github/workflows/tests.yml, and CI failed whenever someone forgot one.
// Usage: node scripts/check-ui.mjs [--list]
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ui = join(dirname(fileURLToPath(import.meta.url)), "..", "ui");

export function shippedUiScripts() {
  return readdirSync(ui).filter(name => /\.(m?js)$/.test(name)).sort().map(name => `ui/${name}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = shippedUiScripts();
  if (process.argv.includes("--list")) {
    console.log(files.join("\n"));
  } else {
    const failed = files.filter(file => {
      const run = spawnSync(process.execPath, ["--check", join(ui, "..", file)], { stdio: "inherit" });
      return run.status !== 0;
    });
    if (failed.length) {
      console.error(`Syntax check failed in ${failed.length} of ${files.length} UI scripts: ${failed.join(", ")}`);
      process.exit(1);
    }
    console.log(`Syntax-checked ${files.length} UI scripts.`);
  }
}
