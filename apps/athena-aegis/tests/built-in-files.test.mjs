// A file the Rust build reads with include_bytes! or include_str! must be in
// git. An ignored one still builds where it was made, and nowhere else.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const app = resolve(dirname(fileURLToPath(import.meta.url)), ".."), root = resolve(app, "../.."), src = resolve(app, "src-tauri/src");
test("every file built into the app is in git", { skip: !existsSync(resolve(root, ".git")) && "not a git checkout" }, () => {
  const tracked = new Set(execFileSync("git", ["-C", root, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 1 << 26 }).split("\0"));
  const wanted = readdirSync(src, { recursive: true }).filter(name => name.endsWith(".rs")).flatMap(name => {
    const file = resolve(src, name);
    return [...readFileSync(file, "utf8").matchAll(/include_(?:bytes|str)!\(\s*"([^"]+)"\s*\)/g)].map(hit => relative(root, resolve(dirname(file), hit[1])).replaceAll("\\", "/"));
  });
  assert.ok(wanted.length > 5, "the scan found the built-in files");
  assert.deepEqual([...new Set(wanted)].filter(name => !tracked.has(name)), []);
});
