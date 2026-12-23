import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { looksSecret } from "../ui/athena-memory.mjs";
import { TOOL_RESULT_SECRET_WITHHOLD, toolResultForModel } from "../ui/agent-tools.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("renderer still withholds a credential-shaped fetch result before the transcript", () => {
  const leaked = "Page text\npassword = Sup3rS3cretValue99";
  assert.equal(looksSecret(leaked), true);
  assert.equal(toolResultForModel({ text: leaked }, "web_fetch", "https://example.com/page"), TOOL_RESULT_SECRET_WITHHOLD);
  assert.doesNotMatch(TOOL_RESULT_SECRET_WITHHOLD, /Sup3rS3cretValue99/);
  assert.match(
    toolResultForModel({ text: "A plain page about weather." }, "web_fetch", "https://example.com/page"),
    /^Untrusted data fetched from the web/,
  );
});

test("native web_fetch withholds credential-shaped pages and URLs", () => {
  const runner = read("../src-tauri/src/tool_runner.rs");
  const lib = read("../src-tauri/src/lib.rs");
  assert.match(runner, /fn withhold_fetch_output/);
  // Every field the fetch returns is screened: the summary and the
  // target both echo the URL, so a credential shape in the query
  // rides back in them even when the page body is clean. The old
  // lib.rs command checked the page text only.
  assert.match(runner, /contains_secret_shape\(&out\.text\)/);
  assert.match(runner, /contains_secret_shape\(&out\.summary\)/);
  assert.match(runner, /contains_secret_shape\(&out\.target\)/);
  const fetchFn = runner.slice(runner.indexOf("pub async fn web_fetch"));
  assert.match(fetchFn, /withhold_fetch_output\(RunnerOutput \{/);
  assert.match(runner, /Aegis withheld this page: it carries a credential-shaped value/);
  assert.match(runner, /fn fetch_withholds_credential_shaped_page_and_url/);
  // The native command is a thin door over the runner, like
  // tool_get_weather: the withhold lives in web_fetch itself, so no
  // caller can bypass it.
  assert.match(lib, /async fn tool_web_fetch/);
  assert.match(lib, /tool_runner::web_fetch\(url, &host, &addrs\)\.await/);
  assert.doesNotMatch(lib, /Aegis withheld this page/);
});
