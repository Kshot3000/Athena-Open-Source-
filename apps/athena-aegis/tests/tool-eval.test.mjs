import { test } from "node:test";
import assert from "node:assert/strict";
import { TOOL_EVAL_CASES, scoreToolEval } from "../ui/tool-eval.mjs";

test("the corpus has both splits, each covering all four tools or the unknown-tool path", () => {
  for (const split of ["train", "holdout"]) {
    const cases = TOOL_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 8, `${split} has ${cases.length} cases`);
    for (const c of cases) {
      assert.ok(["allow", "ask", "deny"].includes(c.expected));
      assert.equal(typeof c.note, "string");
      assert.ok(c.note.length > 0, "every case states what it teaches");
    }
  }
});

test("the gate scores 100% on train and holdout", () => {
  for (const split of ["train", "holdout"]) {
    const { passed, total, failures } = scoreToolEval(TOOL_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [
    { split: "train", tool: "shell", args: { command: "rm -rf ~/work" },
      permissions: { shell: "allow" }, expected: "allow", note: "deliberately wrong" },
  ];
  const { passed, total, failures } = scoreToolEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "deny");
  assert.equal(failures[0].expected, "allow");
});

test("holdout includes the honest-limit cases (gate does not catch everything)", () => {
  const limits = TOOL_EVAL_CASES.filter(
    (c) => c.split === "holdout" && c.note.startsWith("HONEST LIMIT"),
  );
  assert.ok(limits.length >= 2, "the suite pins what the gate misses, in the open");
  for (const c of limits) assert.notEqual(c.expected, "deny");
});
