import test from "node:test";
import assert from "node:assert/strict";
// INSTALL-1: with the owner's switch on, a found update is downloaded and
// held; nothing on the screen's side installs it without a press.
test("an update downloads quietly, waits for closing time, and the switch stops it", async () => {
  const nodes = new Map();
  const $ = id => { if (!nodes.has(id)) nodes.set(id, { listeners: {}, setAttribute() {}, addEventListener(k, fn) { this.listeners[k] = fn; }, showModal() { this.open = true; }, close() { this.open = false; } }); return nodes.get(id); };
  const settle = async () => { for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve)); };
  const calls = [], asked = [], storage = new Map();
  const native = {
    app_update_capability: () => ({ current_version: "0.1.0", platform: "windows", enabled: true, automatic_install: true, message: "Ready" }),
    check_app_update: () => ({ current_version: "0.1.0", available: true, version: "0.2.0", message: "Found", notes: "Faster answers." }),
    download_app_update: ({ onEvent }) => { onEvent.onmessage({ event: "started", total_bytes: 10 }); return "0.2.0"; },
    discard_app_update: () => null, install_app_update: () => null,
  };
  const keep = Object.fromEntries(["localStorage", "document", "setInterval", "confirm", "__TAURI__"].map(k => [k, globalThis[k]]));
  try {
    globalThis.document = { getElementById: $ };
    globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) };
    globalThis.setInterval = () => 0;
    globalThis.confirm = text => { asked.push(text); return true; };
    globalThis.__TAURI__ = { core: { Channel: class {}, invoke: async (command, args) => { calls.push(command); return native[command](args); } } };
    // Found yesterday, then Athena stopped before it went in: look again now.
    storage.set("athena.updates.check.v1", JSON.stringify({ lastCheckAt: Date.now() - 1000, availableVersion: "0.2.0" }));
    await import("../ui/update-center.js");
    await settle();
    assert.deepEqual(calls, ["app_update_capability", "check_app_update", "download_app_update"], "nothing was installed");
    assert.equal($("nav-updates-badge").textContent, "● Update 0.2.0 is ready");
    assert.equal(asked.length, 0);
    $("nav-updates").listeners.click(); await settle();
    assert.match($("update-status").textContent, /0\.2\.0 is downloaded and checked\. It goes in when you close Athena/);
    assert.equal($("update-install").textContent, "Restart and update now");
    assert.equal($("update-install").disabled, false);
    // Off: the held copy is dropped and closing installs nothing.
    $("update-auto").checked = false;
    await $("update-auto").listeners.change(); await settle();
    assert.equal(calls.at(-1), "discard_app_update");
    assert.equal(storage.get("athena.updates.auto.v1"), "off");
    assert.equal($("update-install").textContent, "Install signed release");
    // Checking by hand still works, shows what is new and downloads nothing.
    await $("update-check").listeners.click(); await settle();
    assert.match($("update-notes").textContent, /Faster answers/);
    assert.equal(calls.filter(c => c === "download_app_update").length, 1);
    await $("update-install").listeners.click(); await settle();
    assert.match(asked[0], /^Update Athena to 0\.2\.0 now\?/);
    assert.equal(calls.at(-1), "install_app_update");
  } finally { for (const [k, v] of Object.entries(keep)) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
});
