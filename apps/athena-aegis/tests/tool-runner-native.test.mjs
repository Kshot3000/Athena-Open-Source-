// HARNESS-GAP-TOOLS-6: source pins for the native runners. Behaviour
// is proved by the Rust unit tests in tool_runner.rs; these pins keep
// the wiring from silently drifting (a dropped registration, a shell
// that starts spawning, a write aimed at the read-only grant).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TOOL_COMMANDS } from "../ui/tool-run.mjs";

const lib = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const runner = readFileSync(new URL("../src-tauri/src/tool_runner.rs", import.meta.url), "utf8");
const code = runner.split("#[cfg(test)]")[0];

test("every staged command is registered natively", () => {
  const handler = lib.split("generate_handler!")[1];
  for (const command of Object.values(TOOL_COMMANDS)) {
    assert.match(handler, new RegExp(`\\b${command}\\b`), command);
  }
  assert.match(handler, /\bshare_folder_for_writing\b/);
});

test("write uses its own grant, never the read-only shared folders", () => {
  assert.match(lib, /write_shared: Mutex<Vec<PathBuf>>/);
  const write = lib.split("async fn tool_file_write")[1].split("#[tauri::command]")[0];
  assert.match(write, /state\.write_shared/);
  assert.doesNotMatch(write, /state\.shared\b/);
  assert.match(code, /create_new\(true\)/);
  assert.doesNotMatch(code, /remove_file|remove_dir|fs::rename|create_dir|Command::new|process::/);
});

test("shell fails closed and fetch is pinned public HTTPS", () => {
  assert.match(code, /pub fn shell[\s\S]*no shell runner/);
  assert.match(code, /url\.scheme\(\) != "https"/);
  assert.match(code, /\.resolve_to_addrs\(host, addrs\)/);
  assert.match(code, /Policy::none\(\)/);
  assert.match(code, /is_public_ip/);
});
