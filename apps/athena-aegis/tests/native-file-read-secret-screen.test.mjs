import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { looksSecret } from "../ui/athena-memory.mjs";
import { TOOL_RESULT_SECRET_WITHHOLD, toolResultForModel } from "../ui/agent-tools.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("renderer still withholds a credential-shaped file result before the transcript", () => {
  const leaked = "L1 | password = Sup3rS3cretValue99";
  assert.equal(looksSecret(leaked), true);
  assert.equal(toolResultForModel({ text: leaked }), TOOL_RESULT_SECRET_WITHHOLD);
  assert.doesNotMatch(TOOL_RESULT_SECRET_WITHHOLD, /Sup3rS3cretValue99/);
  assert.equal(toolResultForModel({ text: "L1 | password = replace-me-before-deploy" }),
    "L1 | password = replace-me-before-deploy");
});

test("native file tools withhold credential-shaped reads, listings and searches", () => {
  const tools = read("../src-tauri/src/agent_tools.rs");
  const lib = read("../src-tauri/src/lib.rs");
  assert.match(tools, /fn withhold_secret_output/);
  // Every ToolOutput the file tools build must pass through the
  // screen: exactly the four constructors (list, read, search,
  // recording), each wrapped. A dropped wrapper fails here, not only in the
  // Rust unit tests, which need a full Tauri build to run.
  const wrapped = tools.match(/withhold_secret_output\(ToolOutput \{/g) ?? [];
  assert.equal(wrapped.length, 4);
  assert.equal((tools.match(/Ok\(RecordingOutput \{/g) ?? []).length, 1, "a recording leaves only through that screen");
  // The search query is screened before the folder is resolved,
  // so a credential-shaped query never reaches the walk and its
  // refusal is the search-specific message, not the generic one.
  const searchFn = tools.slice(tools.indexOf("pub fn search_files"));
  assert.match(searchFn, /contains_secret_shape\(query\)/);
  assert.ok(
    searchFn.indexOf("contains_secret_shape(query)") <
      searchFn.indexOf("resolve(roots, requested)"),
  );
  assert.match(tools, /crate::native_aegis::contains_secret_shape\(&out\.text\)/);
  assert.match(tools, /Aegis withheld this content: it carries a credential-shaped value/);
  assert.match(tools, /Aegis withheld this search: the query carries a credential-shaped value/);
  assert.match(tools, /fn file_tools_withhold_credential_shaped_content/);
  // Both native read commands share read_file, so one screen covers
  // the agent door and the harness-gap runner.
  assert.match(lib, /agent_tools::read_file\(roots, &path\)/);
  assert.match(lib, /agent_tools::list_folder\(roots, &path\)/);
  assert.match(lib, /agent_tools::search_files\(roots, &query, &path\)/);
  assert.match(lib, /async fn tool_file_read/);
  // web_fetch already withholds at the native function; file reads
  // must not be the remaining IPC leak.
  const runner = read("../src-tauri/src/tool_runner.rs");
  assert.match(runner, /Aegis withheld this page: it carries a credential-shaped value/);
});
