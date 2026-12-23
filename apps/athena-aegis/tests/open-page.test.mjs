// LINK-OPEN-1: what may be opened, and that nothing opens without the owner.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createPageOpener, pageAddress } from "../ui/open-page.mjs";

test("only a plain web page has an address to open", () => {
  assert.equal(pageAddress(" https://en.wikipedia.org/wiki/A_(b)?c=d ").href, "https://en.wikipedia.org/wiki/A_(b)?c=d");
  for (const wrong of ["", null, "calc.exe", "C:\\Windows\\calc.exe", "file:///C:/a.exe", "javascript:alert(1)", "data:text/html,x", "ms-settings:display",
    "https://me:secret@bank.example/", "https://a.example/" + "x".repeat(2000)]) assert.equal(pageAddress(wrong), null, String(wrong));
  // Letters that only look like another site's are shown as what they are.
  assert.match(pageAddress("https://\u0430pple.com/").hostname, /^xn--/);
});

test("a link shows its address and waits for the press", async () => {
  const parts = {}, part = name => parts[name] ??= { textContent: "", hidden: false, disabled: false, addEventListener(_, fn) { this.press = fn; } };
  const dialog = { open: false, querySelector: q => part(/data-page=(\w+)/.exec(q)[1]), showModal() { this.open = true; }, close() { this.open = false; } };
  const opened = [], copied = []; let pc = true, refuse = "", clock = 0;
  const ask = createPageOpener({ dialog, copy: text => copied.push(text), canOpen: () => pc, now: () => clock, open: async address => { if (refuse) throw new Error(refuse); opened.push(address); } });
  assert.equal(ask("javascript:alert(1)"), false); assert.equal(dialog.open, false);
  assert.equal(ask("https://www.bbc.co.uk/news?x=1"), true);
  assert.equal(dialog.open, true); assert.deepEqual(opened, []);
  assert.equal(parts.site.textContent, "bbc.co.uk"); assert.equal(parts.address.textContent, "https://www.bbc.co.uk/news?x=1");
  parts.copy.press(); assert.deepEqual(copied, ["https://www.bbc.co.uk/news?x=1"]);
  // A double click on the link, or a held Enter key, opens nothing.
  clock = 200; await parts.open.press(); assert.deepEqual(opened, []); assert.equal(dialog.open, true); clock = 900;
  refuse = "Athena is set to stay offline."; await parts.open.press(); assert.equal(dialog.open, true); assert.match(parts.status.textContent, /stay offline/);
  refuse = ""; await parts.open.press(); assert.equal(dialog.open, false); assert.deepEqual(opened, ["https://www.bbc.co.uk/news?x=1"]);
  pc = false; ask("https://a.example/"); assert.equal(parts.open.hidden, true);
  // A headline names its paper, and still says where the link leads.
  ask("https://news.google.com/rss/articles/x", "Reuters"); assert.equal(parts.site.textContent, "Reuters · news.google.com");
});

test("the native side checks the address again, writes the visit down and is closed to a child", () => {
  const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8"), rust = read("src-tauri/src/pc_open.rs");
  assert.match(rust, /pub async fn page_open[\s\S]{0,200}page\(&address\)\?;\s*crate::went_online::leaving\(&url\)\?;/);
  assert.match(read("src-tauri/src/lib.rs"), /pc_open::page_open,/);
  assert.doesNotMatch(/CHILD_MAY[\s\S]*?\];/.exec(read("src-tauri/src/profiles.rs"))[0], /page_open/);
});
