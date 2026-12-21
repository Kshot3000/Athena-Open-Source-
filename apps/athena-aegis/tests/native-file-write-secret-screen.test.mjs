import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { looksSecret } from "../ui/athena-memory.mjs";
import { TOOL_RESULT_SECRET_WITHHOLD, toolResultForModel } from "../ui/agent-tools.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("renderer still withholds a credential-shaped write result before the transcript", () => {
  const leaked = "Created notes/password = Sup3rS3cretValue99.md (12 bytes)";
  assert.equal(looksSecret(leaked), true);
  assert.equal(toolResultForModel({ text: leaked }, "write_file"), TOOL_RESULT_SECRET_WITHHOLD);
  assert.doesNotMatch(TOOL_RESULT_SECRET_WITHHOLD, /Sup3rS3cretValue99/);
  assert.equal(
    toolResultForModel({ text: "Created notes/plan.md (12 bytes)" }, "write_file"),
    "Created notes/plan.md (12 bytes)",
  );
});

test("native file_write refuses credential-shaped paths and content before disk", () => {
  const runner = read("../src-tauri/src/tool_runner.rs");
  const lib = read("../src-tauri/src/lib.rs");
  assert.match(runner, /pub fn screen_write_path/);
  assert.match(runner, /pub fn screen_write_content/);
  assert.match(runner, /fn withhold_write_output/);
  assert.match(runner, /Aegis withheld this write: the path carries a credential-shaped value/);
  assert.match(runner, /Aegis refused this write: the content carries a credential-shaped value/);
  assert.match(runner, /Aegis withheld this write: it carries a credential-shaped value/);
  assert.match(runner, /fn write_withholds_credential_shaped_path_content_and_result/);

  // Path and content are screened inside file_write before
  // validate_path, so a bypassed invoke cannot persist a secret
  // or echo a credential-shaped name in the Created line.
  const writeFn = runner.slice(runner.indexOf("pub fn file_write"));
  assert.match(writeFn, /screen_write_path\(raw\)/);
  assert.match(writeFn, /screen_write_content\(content\)/);
  assert.ok(
    writeFn.indexOf("screen_write_path(raw)") <
      writeFn.indexOf("validate_path(raw, true)"),
  );
  assert.ok(
    writeFn.indexOf("screen_write_content(content)") <
      writeFn.indexOf("validate_path(raw, true)"),
  );
  assert.match(writeFn, /withhold_write_output\(RunnerOutput \{/);

  // The command screens the raw path and body before the write
  // grant is read, matching the fetch URL pre-screen.
  const command = lib.slice(lib.indexOf("async fn tool_file_write"));
  assert.match(command, /screen_write_path\(&path\)/);
  assert.match(command, /screen_write_content\(content\)/);
  assert.ok(
    command.indexOf("screen_write_path(&path)") <
      command.indexOf("write_shared"),
  );
  assert.ok(
    command.indexOf("screen_write_content(content)") <
      command.indexOf("tool_runner::file_write"),
  );

  // File reads, weather and fetch already withhold natively; write
  // must not be the remaining IPC leak.
  assert.match(runner, /Aegis withheld this page: it carries a credential-shaped value/);
  const tools = read("../src-tauri/src/agent_tools.rs");
  assert.match(tools, /Aegis withheld this content: it carries a credential-shaped value/);
});
