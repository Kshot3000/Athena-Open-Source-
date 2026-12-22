import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("native file tools refuse a credential-shaped path before resolve", () => {
  const tools = read("../src-tauri/src/agent_tools.rs");
  const lib = read("../src-tauri/src/lib.rs");
  assert.match(tools, /pub fn screen_read_path/);
  assert.match(tools, /Aegis withheld this read: the path carries a credential-shaped value/);
  assert.match(tools, /fn file_tools_refuse_credential_shaped_paths_before_resolve/);

  // list, read and search all screen the raw path before resolve,
  // so a `..` spelling cannot collapse a secret segment into a
  // clean shown path the output withhold would miss.
  for (const name of ["pub fn list_folder", "pub fn read_file", "pub fn search_files", "pub fn read_recording"]) {
    const fn = tools.slice(tools.indexOf(name));
    assert.match(fn, /screen_read_path\(requested\)/);
    assert.ok(
      fn.indexOf("screen_read_path(requested)") <
        fn.indexOf("resolve(roots, requested)"),
      name,
    );
  }

  const searchFn = tools.slice(tools.indexOf("pub fn search_files"));
  assert.ok(
    searchFn.indexOf("contains_secret_shape(query)") <
      searchFn.indexOf("screen_read_path(requested)"),
  );

  // Each Tauri door screens the path before the folder lock or
  // validate_path, matching the write and fetch pre-screens.
  const listCmd = lib.slice(lib.indexOf("async fn tool_list_folder"));
  assert.match(listCmd, /screen_read_path\(&path\)/);
  assert.ok(listCmd.indexOf("screen_read_path(&path)") < listCmd.indexOf("run_tool"));

  const readCmd = lib.slice(lib.indexOf("async fn tool_read_file"));
  assert.match(readCmd, /screen_read_path\(&path\)/);
  assert.ok(readCmd.indexOf("screen_read_path(&path)") < readCmd.indexOf("run_tool"));

  const searchCmd = lib.slice(lib.indexOf("async fn tool_search_files"));
  assert.match(searchCmd, /screen_read_path\(&path\)/);
  assert.ok(searchCmd.indexOf("screen_read_path(&path)") < searchCmd.indexOf("run_tool"));

  const fileReadCmd = lib.slice(lib.indexOf("async fn tool_file_read"));
  assert.match(fileReadCmd, /screen_read_path\(&path\)/);
  assert.ok(
    fileReadCmd.indexOf("screen_read_path(&path)") <
      fileReadCmd.indexOf("tool_runner::validate_path"),
  );

  // Output withhold and the search-query pre-screen stay in place.
  assert.match(tools, /fn withhold_secret_output/);
  assert.match(tools, /Aegis withheld this search: the query carries a credential-shaped value/);
});
