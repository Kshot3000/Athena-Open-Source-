import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("native web_fetch refuses a credential-shaped URL before DNS", () => {
  const runner = read("../src-tauri/src/tool_runner.rs");
  const lib = read("../src-tauri/src/lib.rs");
  assert.match(runner, /pub fn screen_fetch_url/);
  assert.match(runner, /contains_secret_shape\(url\)/);
  assert.match(runner, /Aegis withheld this fetch: the URL carries a credential-shaped value/);
  assert.match(runner, /fn fetch_refuses_credential_shaped_url_before_request/);
  // The command screens the raw URL before plan_fetch, so a
  // credential-shaped query never leaves this device.
  const command = lib.slice(lib.indexOf("async fn tool_web_fetch"));
  assert.match(command, /screen_fetch_url\(&url\)/);
  assert.ok(
    command.indexOf("screen_fetch_url(&url)") <
      command.indexOf("plan_fetch"),
  );
  const fetchFn = runner.slice(runner.indexOf("pub async fn web_fetch"));
  assert.match(fetchFn, /screen_fetch_url\(url\.as_str\(\)\)/);
  assert.ok(
    fetchFn.indexOf("screen_fetch_url(url.as_str())") <
      fetchFn.indexOf("fetch_text"),
  );
  // Output withhold from the previous fetch screen stays in place.
  assert.match(runner, /fn withhold_fetch_output/);
  assert.match(fetchFn, /withhold_fetch_output\(RunnerOutput \{/);
});
