#!/usr/bin/env node
/**
 * Standalone runner for the scored tool-call eval suite
 * (HARNESS-GAP-TOOLS-3): prints train / holdout scores for
 * ui/tool-layer.mjs's gateToolCall and exits 1 if any split is
 * below 100%. Decisions only — nothing is executed.
 *
 *   node eval/run-tool-eval.mjs
 */
import { TOOL_EVAL_CASES, scoreToolEval } from "../ui/tool-eval.mjs";

let failed = false;
for (const split of ["train", "holdout"]) {
  const { passed, total, failures } = scoreToolEval(TOOL_EVAL_CASES, { split });
  console.log(`tool-eval/${split}: ${passed}/${total}`);
  for (const f of failures) {
    failed = true;
    console.log(`  FAIL ${f.tool}: expected ${f.expected}, got ${f.actual} — ${f.note}`);
  }
  if (failures.length > 0) failed = true;
}
process.exit(failed ? 1 : 0);
