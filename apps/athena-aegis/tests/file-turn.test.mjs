// FILE-WINDOW-2: one file window at a time, whichever button opens it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FILE_WINDOW_BUSY, fileWindowOpen, takeFileTurn, watchFileButtons } from "../ui/file-turn.mjs";

const button = () => Object.assign(new EventTarget(), { localName: "input", type: "file", disabled: false, isConnected: true });
test("a second press waits until the first window is closed", () => {
  const page = new EventTarget(), told = []; watchFileButtons(page, words => told.push(words));
  const press = input => { const event = new Event("click", { cancelable: true }); Object.defineProperty(event, "target", { value: input }); page.dispatchEvent(event); return !event.defaultPrevented; };
  const one = button(), two = button();
  assert.ok(press(one)); assert.ok(fileWindowOpen()); assert.throws(takeFileTurn, /already open/);
  assert.equal(press(two), false); assert.equal(press(one), false); assert.deepEqual(told, [FILE_WINDOW_BUSY, FILE_WINDOW_BUSY]);
  one.dispatchEvent(new Event("cancel")); assert.ok(!fileWindowOpen()); takeFileTurn();
  assert.ok(press(two)); two.dispatchEvent(new Event("change")); assert.ok(press(one));
  one.isConnected = false; assert.ok(!fileWindowOpen(), "a button that left the page holds nobody up");
});
test("the page and native code say the same", () => assert.ok(readFileSync(new URL("../src-tauri/src/file_window.rs", import.meta.url), "utf8").includes(FILE_WINDOW_BUSY)));
