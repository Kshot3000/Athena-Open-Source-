import test from "node:test";
import assert from "node:assert/strict";
import { dataFormatForName } from "../ui/data-inspector.mjs";

test("dataFormatForName maps only json/csv/log extensions", () => {
  assert.equal(dataFormatForName("notes.JSON"), "json");
  assert.equal(dataFormatForName("table.csv"), "csv");
  assert.equal(dataFormatForName("server.log"), "log");
  assert.equal(dataFormatForName("essay.md"), null);
  assert.equal(dataFormatForName("noextension"), null);
  assert.equal(dataFormatForName(""), null);
  assert.equal(dataFormatForName(null), null);
});

test("document dialog inspect shows a counts-only report and Add to draft inserts it", async () => {
  const nodes = new Map();
  const el = id => {
    if (!nodes.has(id)) nodes.set(id, { value: "", disabled: false, files: [], listeners: {}, get valueAsNumber() { return Number(this.value); }, addEventListener(k, fn) { this.listeners[k] = fn; }, showModal() { this.open = true; }, close() { this.open = false; this.listeners.close?.(); }, focus() {}, dispatchEvent() {} });
    return nodes.get(id);
  };
  const old = globalThis.document;
  try {
    globalThis.document = { getElementById: el };
    el("document-first").value = "1";
    el("document-format").value = "json";
    await import("../ui/document-dialog.js");
    el("document-open").listeners.click();
    el("document-text").value = '{"internal":"sample","count":2}';
    el("document-text").listeners.input();
    el("document-inspect").listeners.click();
    assert.match(el("document-preview").textContent, /JSON is valid/);
    assert.match(el("document-preview").textContent, /Keys: 2/);
    assert.doesNotMatch(el("document-preview").textContent, /internal|sample/);
    assert.equal(el("document-insert").disabled, false);
    el("document-insert").listeners.click();
    assert.match(el("prompt").value, /JSON is valid/);
    assert.doesNotMatch(el("prompt").value, /internal|sample/);
    // Editing the source clears the inspection: insert falls back to the excerpt.
    el("document-text").value = "plain source line";
    el("document-text").listeners.input();
    assert.equal(el("document-insert").disabled, false);
    el("prompt").value = "";
    el("document-insert").listeners.click();
    assert.match(el("prompt").value, /plain source line/);
    assert.doesNotMatch(el("prompt").value, /JSON is valid/);
    // A failed inspection reports the error and disables insert.
    el("document-text").value = '{"private":}';
    el("document-text").listeners.input();
    el("document-inspect").listeners.click();
    assert.match(el("document-status").textContent, /Invalid JSON/);
    assert.equal(el("document-preview").textContent, "");
    assert.equal(el("document-insert").disabled, true);
    // Changing the format after inspecting clears the report: a following
    // insert must carry the excerpt, never the stale report.
    el("document-text").value = '{"a":1}';
    el("document-format").value = "json";
    el("document-text").listeners.input();
    el("document-inspect").listeners.click();
    assert.match(el("document-preview").textContent, /JSON is valid/);
    el("document-format").value = "csv";
    el("document-format").listeners.input();
    assert.doesNotMatch(el("document-preview").textContent, /JSON is valid/);
    el("prompt").value = "";
    el("document-insert").listeners.click();
    assert.match(el("prompt").value, /"a":1/);
    assert.doesNotMatch(el("prompt").value, /JSON is valid/);
    // Inspecting must not destroy passage navigation for the current source.
    el("document-text").value = Array.from({ length: 85 }, (_, i) => "Line " + (i + 1)).join("\n");
    el("document-first").value = "1";
    el("document-text").listeners.input();
    assert.match(el("document-status").textContent, /Lines 1–40 of 85/);
    assert.equal(el("document-next").disabled, false);
    el("document-format").value = "log";
    el("document-inspect").listeners.click();
    assert.match(el("document-preview").textContent, /Nonblank lines: 85/);
    assert.equal(el("document-next").disabled, false, "inspect must keep Next armed");
    el("document-next").listeners.click();
    assert.match(el("document-status").textContent, /Lines 41–80 of 85/);
    assert.doesNotMatch(el("document-preview").textContent, /Log inspection/);
    // A failed insert keeps the reviewed report instead of swapping in the excerpt.
    el("document-text").value = '{"x":1}';
    el("document-format").value = "json";
    el("document-text").listeners.input();
    el("document-inspect").listeners.click();
    assert.match(el("document-preview").textContent, /JSON is valid/);
    assert.equal(el("document-insert").disabled, false);
    el("prompt").value = "x".repeat(12000);
    el("document-insert").listeners.click();
    assert.equal(el("prompt").value, "x".repeat(12000));
    assert.match(el("document-preview").textContent, /JSON is valid/, "failed insert must keep the report preview");
    assert.match(el("document-status").textContent, /Shorten the current draft/);
    assert.equal(el("document-insert").disabled, true);
  } finally {
    globalThis.document = old;
  }
});
