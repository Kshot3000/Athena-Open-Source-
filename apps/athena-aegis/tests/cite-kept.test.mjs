import test from "node:test";
import assert from "node:assert/strict";
import { citedParts } from "../ui/jobs-view.mjs";

test("CITE-KEPT-1: a source keeps the word before it and the period after it", () => {
  assert.deepEqual(citedParts("It is old [1][2]. Then"), ["It is ", { word: "old ", numbers: ["[1]", "[2]"], after: "." }, " Then"]);
  assert.deepEqual(citedParts("Owls [1, 4] sleep"), [{ word: "Owls ", numbers: ["[1, 4]"], after: "" }, " ", "sleep"]);
  assert.deepEqual(citedParts("no source [x] here"), ["no source [x] here"]);
  for (const text of ["a [1] [2], b [3].", "[7]", "wordwordwordwordwordwordwordword [2]! c"]) assert.equal(citedParts(text).map(part => typeof part === "string" ? part : part.word + part.numbers.join("") + part.after).join("").replace(/\s/g, ""), text.replace(/\s/g, ""), "nothing of it is lost");
});
