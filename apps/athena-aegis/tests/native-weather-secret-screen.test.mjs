import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { looksSecret } from "../ui/athena-memory.mjs";
import { TOOL_RESULT_SECRET_WITHHOLD, toolResultForModel } from "../ui/agent-tools.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("renderer still withholds a credential-shaped weather result before the transcript", () => {
  const leaked = "Weather for Chicago\nNow: password = Sup3rS3cretValue99";
  assert.equal(looksSecret(leaked), true);
  assert.equal(toolResultForModel({ text: leaked }, "get_weather"), TOOL_RESULT_SECRET_WITHHOLD);
  assert.doesNotMatch(TOOL_RESULT_SECRET_WITHHOLD, /Sup3rS3cretValue99/);
  assert.equal(
    toolResultForModel({ text: "Weather for Chicago\nNow: Light Snow, 28F" }, "get_weather"),
    "Weather for Chicago\nNow: Light Snow, 28F",
  );
});

test("native weather withholds credential-shaped place names and reports", () => {
  const runner = read("../src-tauri/src/tool_runner.rs");
  const lib = read("../src-tauri/src/lib.rs");
  assert.match(runner, /fn screen_weather_place/);
  assert.match(runner, /fn withhold_weather_output/);
  // The place is screened before any NWS call, so a credential-shaped
  // name never rides back in the error that echoes the place.
  const weatherFn = runner.slice(runner.indexOf("pub async fn get_weather"));
  assert.match(weatherFn, /screen_weather_place\(place\)/);
  assert.ok(
    weatherFn.indexOf("screen_weather_place(place)") <
      weatherFn.indexOf("weather_points_url"),
  );
  assert.match(weatherFn, /withhold_weather_output\(RunnerOutput \{/);
  assert.match(runner, /contains_secret_shape\(place\)/);
  assert.match(runner, /contains_secret_shape\(&out\.text\)/);
  assert.match(runner, /Aegis withheld this weather request: the place name carries a credential-shaped value/);
  assert.match(runner, /Aegis withheld this weather report: it carries a credential-shaped value/);
  assert.match(runner, /fn weather_withholds_credential_shaped_place_and_report/);
  // The native command is the only weather door; file tools and
  // web_fetch already withhold at their native commands.
  assert.match(lib, /tool_runner::get_weather\(&place, latitude, longitude\)/);
  assert.match(lib, /async fn tool_get_weather/);
  assert.match(runner, /Aegis withheld this page: it carries a credential-shaped value/);
});
