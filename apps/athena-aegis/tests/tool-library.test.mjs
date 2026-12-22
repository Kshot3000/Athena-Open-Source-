import test from "node:test";import assert from "node:assert/strict";import {READY_TOOLS,PLANNED_TOOLS} from "../ui/tool-library.mjs";
import {readFileSync} from "node:fs";
const html=readFileSync(new URL("../ui/index.html",import.meta.url),"utf8");
import { AGENT_TOOL_NAMES } from "../ui/agent-tools.mjs";
import { availableTools } from "../ui/tool-library.mjs";
test("all shortcuts point to app controls or one of the seven approved runners",()=>{
  const targets=READY_TOOLS.map(t=>t.target||t.runner);
  for(const t of READY_TOOLS)if(!t.runner)assert.ok(html.includes('id="'+t.target+'"'),t.target);
  assert.equal(new Set(targets).size,targets.length);
  const runners=(native,platform)=>availableTools(native,platform).filter(t=>t.runner).map(t=>t.runner).sort();
  // Your PC is the control for finding, tidying and opening.
  assert.deepEqual([["windows",true],["android",true],["windows",false]].map(([p,n])=>availableTools(n,p).some(t=>t.target==="nav-pc")),[true,false,false]);
  // World is show_on_globe's control, and each view already has its own orb.
  assert.deepEqual(runners(true,"windows"),AGENT_TOOL_NAMES.filter(name=>!["show_on_globe","show_view","find_files","tidy_folder","open_on_pc","wikipedia"].includes(name)).sort());
  assert.deepEqual(runners(true,"android"),["get_weather","web_fetch"]);
  assert.deepEqual(runners(false,"windows"),[]);
});
test("planned engines are listed but cannot masquerade as executable controls",()=>{assert.ok(PLANNED_TOOLS.some(t=>t.engine==="ClamAV"));assert.ok(PLANNED_TOOLS.some(t=>t.engine==="YARA-X"));for(const t of PLANNED_TOOLS)assert.equal("target" in t,false);assert.equal(new Set(PLANNED_TOOLS.map(t=>t.name)).size,PLANNED_TOOLS.length)});
test("every shipped add-on plan layer is discoverable in the planned catalog",()=>{const layers={"SearXNG":"web-search.mjs","Stirling PDF":"pdf-tools.mjs","Syncthing":"sync-status.mjs","Restic":"backup.mjs","n8n":"workflow.mjs","Portmaster":"net-status.mjs","Home Assistant":"home-status.mjs","Himalaya":"email-plan.mjs","GitHub MCP server":"github-plan.mjs","dav-mcp":"cal-plan.mjs","SQLite FTS5":"local-index.mjs","FastEmbed":"embed-search.mjs","ComfyUI":"image-gen.mjs","Wan 2.2":"video-gen.mjs","Hugo":"site-build.mjs","Playwright":"site-test.mjs","Blender":"blender-job.mjs","Godot":"godot-job.mjs","MCP filesystem":"mcp-fs-plan.mjs"};for(const [engine,file] of Object.entries(layers)){assert.ok(PLANNED_TOOLS.some(t=>t.engine===engine),engine+" missing from PLANNED_TOOLS");assert.ok(readFileSync(new URL("../ui/"+file,import.meta.url),"utf8").length>0,file)}});

import { plannedToolNote } from "../ui/tool-library.mjs";
import { BUNDLE_TOOLS, AVAILABILITY_LABELS, availabilityNote, bundleRowFor } from "../ui/bundle-manifest.mjs";
const manifest = JSON.parse(readFileSync(new URL("../../../athena/bundle_manifest.json", import.meta.url), "utf8"));

test("every planned catalog engine has exactly one bundle manifest row", () => {
  assert.equal(BUNDLE_TOOLS.length, PLANNED_TOOLS.length);
  for (const t of PLANNED_TOOLS) {
    assert.equal(BUNDLE_TOOLS.filter((r) => r.engine === t.engine).length, 1, t.engine);
  }
});

test("the UI manifest mirrors the canonical JSON manifest field for field", () => {
  assert.equal(manifest.tools.length, BUNDLE_TOOLS.length);
  const byEngine = new Map(manifest.tools.map((r) => [r.engine, r]));
  for (const row of BUNDLE_TOOLS) {
    const j = byEngine.get(row.engine);
    assert.ok(j, row.engine);
    assert.equal(j.class, row.class, row.engine);
    assert.equal(j.license_spdx, row.licenseSpdx, row.engine);
    assert.equal(j.phone, row.phone, row.engine);
    assert.equal(j.pc, row.pc, row.engine);
  }
});

test("no tool may claim Bundled unless the audit classified it bundleable", () => {
  for (const row of BUNDLE_TOOLS) {
    for (const edition of ["phone", "pc"]) {
      if (row[edition] === "bundled") assert.notEqual(row.class, "not-bundleable", row.engine);
    }
    if (row.class === "not-bundleable") {
      assert.notEqual(row.phone, "bundled", row.engine);
      assert.notEqual(row.pc, "bundled", row.engine);
    }
    // Copyleft/obligation rows must carry their obligations in the JSON.
    const j = manifest.tools.find((r) => r.engine === row.engine);
    if (row.class === "obligations") assert.ok(j.obligations.length > 0, row.engine);
  }
});

test("availability wording comes only from the manifest labels", () => {
  const allowed = new Set(Object.values(AVAILABILITY_LABELS));
  for (const t of PLANNED_TOOLS) {
    const note = plannedToolNote(t);
    assert.ok(note.startsWith(t.engine + " · "), note);
    const tail = note.slice(t.engine.length + 3);
    for (const part of tail.split(" · ")) {
      const label = part.replace(/ on (PC|phone)$/, "");
      assert.ok(allowed.has(label), note);
    }
  }
  // Spot-pins for the audit's headline verdicts.
  assert.equal(availabilityNote("ripgrep"), "Bundled");
  assert.equal(availabilityNote("SearXNG"), "Owner-run service");
  assert.equal(availabilityNote("n8n"), "Owner-run service");
  assert.equal(availabilityNote("Stirling PDF"), "Owner-run service");
  assert.equal(availabilityNote("Microsoft Defender"), "Not installed");
  assert.equal(availabilityNote("FFmpeg"), "Bundled on PC · Downloadable pack on phone");
  assert.equal(bundleRowFor("No such engine"), null);
  assert.equal(availabilityNote("No such engine"), "Not installed");
});
