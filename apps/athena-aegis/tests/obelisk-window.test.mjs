import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// obelisk-window is the mini-launcher window's whole wiring layer: it
// holds every native call that window can make, the one storage key
// its placement persists under, and the gesture guards on its drag and
// keyboard controls. It is a side-effect module with no exports, so
// these pins read the shipped source (the no-aegis-tab pattern): a
// refactor that widens the window's native reach, adds a storage key,
// or loosens a gesture guard fails here instead of shipping quietly.

const src = readFileSync(new URL("../ui/obelisk-window.mjs", import.meta.url), "utf8");

test("the window invokes exactly the four allowlisted native commands", () => {
  const commands = [...src.matchAll(/invoke\("([a-z_]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(commands, [
    "hide_obelisk_launcher",
    "obelisk_launcher_geometry",
    "open_obelisk_workspace",
    "position_obelisk_launcher",
  ]);
});

test("the native bridge is the only invoke source and every listener sits behind it", () => {
  assert.ok(src.includes("globalThis.__TAURI__?.core?.invoke"), "bridge lookup changed");
  assert.equal([...src.matchAll(/\binvoke\(/g)].length, 4, "a new raw invoke call appeared");
  const gate = src.indexOf("if (invoke) {");
  assert.ok(gate > 0, "the invoke gate is gone");
  for (const wiring of ["pointerdown", "pointermove", "pointerup", "keydown", "hide_obelisk_launcher"]) {
    assert.ok(src.indexOf(wiring) > gate, `${wiring} is wired outside the invoke gate`);
  }
});

test("imports come only from the pure launcher and stage modules", () => {
  const imports = [...src.matchAll(/from "(\.[^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(imports, ["./orb-launcher.mjs", "./orb-stage.mjs"]);
});

test("placement persists only under the one versioned key, through the serializer", () => {
  assert.ok(src.includes('const storageKey = "athena.obelisk-launcher.v1";'));
  const writes = [...src.matchAll(/localStorage\.setItem\(([^,]+),/g)].map((m) => m[1]);
  assert.deepEqual(writes, ["storageKey"]);
  const reads = [...src.matchAll(/localStorage\.getItem\(([^)]+)\)/g)].map((m) => m[1]);
  assert.deepEqual(reads, ["storageKey"]);
  assert.ok(src.includes("JSON.stringify(serializeLauncher(state))"), "placement is stored unserialized");
});

test("a saved placement is restored only through the clamped restore", () => {
  assert.ok(src.includes("restoreLauncher(saved, area)"), "restore bypasses restoreLauncher");
  assert.ok(src.includes("geometry(false)"), "restore must not follow the cursor");
});

test("native positions are rounded and cursor-following only while dragging", () => {
  assert.ok(src.includes("x: Math.round(x), y: Math.round(y)"), "positions reach native code unrounded");
  assert.ok(src.includes('invoke("position_obelisk_launcher"'), "the move helper changed shape");
  assert.ok(src.includes("move(result.state.position, true)"), "a settled drag must persist its drop");
  assert.ok(src.includes("move(restoreLauncher(saved, area).position, false)"), "restore must not follow the cursor");
});

test("drags start only on the primary button and one drag at a time", () => {
  assert.ok(src.includes("if (event.button !== 0 || dragging) return;"), "the drag guard loosened");
  assert.ok(src.includes("control.setPointerCapture(event.pointerId)"), "drags lost pointer capture");
  assert.ok(src.includes('dragging?.id === event.pointerId'), "moves/ups are not bound to the drag pointer");
});

test("keyboard movement is arrows only, with shift as the large step", () => {
  assert.ok(
    src.includes('["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)'),
    "the keyboard allowlist changed",
  );
  assert.ok(src.includes("moveLauncherByKey(createLauncherState(area), event.key, { large: event.shiftKey })"));
  assert.ok(src.includes("event.preventDefault()"), "arrow moves must not scroll the window");
});

test("the stage motion follows visibility, focus, and reduced-motion only", () => {
  assert.ok(src.includes('matchMedia("(prefers-reduced-motion: reduce)")'));
  assert.ok(src.includes('document.body.classList.toggle("orrery-running", stage.mapAnimated && !dragging)'));
  for (const event of ['"focus"', '"blur"', '"visibilitychange"', '"change"']) {
    assert.ok(src.includes(`addEventListener(${event}, updateMotion)`), `${event} no longer refreshes motion`);
  }
});

test("the window reaches for nothing else: no network, no dynamic code, no extra storage", () => {
  for (const banned of ["fetch(", "eval(", "new Function", "sessionStorage", "indexedDB", "WebSocket", "sendBeacon"]) {
    assert.ok(!src.includes(banned), `${banned} appeared in the launcher window`);
  }
});
