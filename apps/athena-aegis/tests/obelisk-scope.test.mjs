import assert from "node:assert/strict";
import test from "node:test";
import { admittedPickedFiles, pickedFilePath } from "../ui/obelisk-scope.mjs";

// obelisk-scope decides which owner-picked files Athena may see: the
// picker path is sanitised, every path in the chain is gated through
// the Aegis file-read gate, and folders that lead to no admitted file
// are pruned. These tests pin that boundary so a refactor cannot
// silently widen it.

const pick = (webkitRelativePath, name = "f") => ({ webkitRelativePath, name });

test("pickedFilePath accepts ordinary picker paths, preferring webkitRelativePath", () => {
  assert.equal(pickedFilePath(pick("docs/work/notes.md")), "docs/work/notes.md");
  assert.equal(pickedFilePath({ name: "notes.md" }), "notes.md");
  assert.equal(pickedFilePath(pick("", "loose.txt")), "loose.txt");
});

test("pickedFilePath refuses traversal, separators, and disguised paths", () => {
  for (const bad of [
    "../escape.txt",
    "docs/../escape.txt",
    "docs/./notes.md",
    "docs//notes.md",
    "/leading.txt",
    "trailing/",
    "docs\\notes.md",
    "C:/docs/notes.md",
    "docs/ notes.md ",
    "docs/notes.md\n",
    "docs/no\u0000tes.md",
    "docs/\u202eevil.txt",
    "docs/\u2066evil.txt",
    "   ",
  ]) {
    assert.equal(pickedFilePath(pick(bad)), null, JSON.stringify(bad));
  }
  assert.equal(pickedFilePath({ webkitRelativePath: "", name: "" }), null);
  assert.equal(pickedFilePath({}), null);
  assert.equal(pickedFilePath({ webkitRelativePath: 42, name: 42 }), null);
});

test("a single picked file is admitted with its handle kept", () => {
  const file = { name: "notes.md" };
  const { items, files } = admittedPickedFiles([file]);
  assert.deepEqual(items.map((i) => [i.id, i.kind, i.parentId]), [["file:notes.md", "file", null]]);
  assert.equal(files.get("file:notes.md"), file);
});

test("nested picks build the folder chain with parent links", () => {
  const { items, files } = admittedPickedFiles([pick("docs/work/notes.md")]);
  assert.deepEqual(
    items.map((i) => [i.id, i.kind, i.parentId]),
    [
      ["folder:docs", "folder", null],
      ["folder:docs/work", "folder", "folder:docs"],
      ["file:docs/work/notes.md", "file", "folder:docs/work"],
    ],
  );
  assert.equal(files.size, 1);
});

test("a sensitive picked file is denied by the gate and its folder pruned", () => {
  const { items, files } = admittedPickedFiles([pick("docs/.env")]);
  assert.deepEqual(items, []);
  assert.equal(files.size, 0);
});

test("a credential-store pick admits nothing, folder or file", () => {
  const { items, files } = admittedPickedFiles([pick(".ssh/id_rsa")]);
  assert.deepEqual(items, []);
  assert.equal(files.size, 0);
});

test("a folder survives when another picked file inside it is admitted", () => {
  const good = pick("docs/notes.md");
  const { items, files } = admittedPickedFiles([pick("docs/.env"), good]);
  assert.deepEqual(items.map((i) => i.id), ["folder:docs", "file:docs/notes.md"]);
  assert.deepEqual([...files.keys()], ["file:docs/notes.md"]);
});

test("denied or ask permissions admit nothing at all", () => {
  for (const permissions of [{ "file-read": "deny" }, { "file-read": "ask" }]) {
    const { items, files } = admittedPickedFiles([pick("docs/notes.md")], permissions);
    assert.deepEqual(items, []);
    assert.equal(files.size, 0);
  }
});

test("invalid picks are skipped and duplicate picks dedupe", () => {
  const file = pick("docs/notes.md");
  const { items, files } = admittedPickedFiles([pick("../evil.txt"), file, file, {}]);
  assert.deepEqual(items.map((i) => i.id), ["folder:docs", "file:docs/notes.md"]);
  assert.equal(files.size, 1);
  assert.equal(files.get("file:docs/notes.md"), file);
});
