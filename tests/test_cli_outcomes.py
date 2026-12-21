"""Regression tests: the outcomes CLI must answer ledger user errors
with an error line + exit 2, never a traceback (CLI-OUTCOMES-1).

Two holes the earlier "outcomes already exits 2" spot-check missed:
OutcomeLedger construction sat OUTSIDE main's try (a --ledger parent
that is a regular file raised FileExistsError from mkdir, rc 1 with a
traceback), and OutcomeLedger.record's duplicate scan indexed
["attempt_id"] on each existing line, so a ledger line that is a JSON
object without that key raised KeyError - a type main's except tuple
did not catch (also rc 1 with a traceback).
"""
from __future__ import annotations

import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from athena.outcomes import Outcome, OutcomeLedger, main


class OutcomesCliErrorTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)

    def run_main_exit2(self, argv):
        err = io.StringIO()
        with contextlib.redirect_stderr(err), \
                contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(SystemExit) as caught:
                main(argv)
        self.assertEqual(caught.exception.code, 2)
        self.assertIn("outcomes:", err.getvalue())

    def ledger_under_file_parent(self):
        blocker = self.root / "blocker"
        blocker.write_text("not a directory", encoding="utf-8")
        return str(blocker / "ledger.jsonl")

    def test_summary_ledger_parent_is_a_file_is_exit2_not_traceback(self):
        self.run_main_exit2(
            ["--ledger", self.ledger_under_file_parent(), "summary"])

    def test_record_ledger_parent_is_a_file_is_exit2_not_traceback(self):
        self.run_main_exit2(
            ["--ledger", self.ledger_under_file_parent(), "record",
             "a1", "wf", "model", "unverified"])

    def test_record_against_entry_missing_attempt_id_is_exit2(self):
        ledger = self.root / "ledger.jsonl"
        ledger.write_text('{"workflow": "x"}\n', encoding="utf-8")
        before = ledger.read_bytes()
        self.run_main_exit2(
            ["--ledger", str(ledger), "record", "a1", "wf", "model",
             "passed", "--reviewer", "r", "--evidence-ref", "e1"])
        self.assertEqual(ledger.read_bytes(), before)

    def test_record_api_normalises_missing_attempt_id_to_valueerror(self):
        ledger_path = self.root / "ledger.jsonl"
        ledger_path.write_text('{"workflow": "x"}\n', encoding="utf-8")
        ledger = OutcomeLedger(ledger_path)
        with self.assertRaises(ValueError):
            ledger.record(Outcome(attempt_id="a1", workflow="wf",
                                  model="model", verdict="unverified"))

    def test_record_api_normalises_non_object_entry_to_valueerror(self):
        ledger_path = self.root / "ledger.jsonl"
        ledger_path.write_text('["not-a-dict"]\n', encoding="utf-8")
        ledger = OutcomeLedger(ledger_path)
        with self.assertRaises(ValueError):
            ledger.record(Outcome(attempt_id="a1", workflow="wf",
                                  model="model", verdict="unverified"))

    def run_breakdown(self, ledger):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            self.assertEqual(
                main(["--ledger", ledger, "breakdown"]), 0)
        return out.getvalue()

    def record(self, ledger, attempt, workflow, model, verdict="passed"):
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(
                main(["--ledger", ledger, "record", attempt, workflow,
                      model, verdict, "--reviewer", "r",
                      "--evidence-ref", "e1"]), 0)

    def test_breakdown_withholds_credential_shaped_model_and_workflow(self):
        # CLI-OUTCOMES-BREAKDOWN-SECRET-1 (#262): breakdown printed
        # recorded workflow/model names raw as JSON keys, re-disclosing
        # a credential-shaped value the summary/error surfaces withhold.
        secret = "sk-" + "Ab1x" * 12
        ledger = str(self.root / "ledger.jsonl")
        self.record(ledger, "a1", secret, secret)
        text = self.run_breakdown(ledger)
        self.assertNotIn(secret, text)
        self.assertIn("Aegis withheld this value", text)

        parsed = json.loads(text)
        self.assertEqual(
            parsed["by_model"]["Aegis withheld this value: it carries "
                               "a credential-shaped value."]["attempts"], 1)
        self.assertEqual(parsed["overall"]["attempts"], 1)

    def test_breakdown_clean_names_still_name_themselves(self):
        ledger = str(self.root / "ledger.jsonl")
        self.record(ledger, "a1", "invoice-flow", "qwen-local")
        text = self.run_breakdown(ledger)
        self.assertIn("invoice-flow", text)
        self.assertIn("qwen-local", text)

    def test_breakdown_merges_collapsed_withheld_groups(self):
        secret_a = "sk-" + "Ab1x" * 12
        secret_b = "sk-" + "Cd2y" * 12
        ledger = str(self.root / "ledger.jsonl")
        self.record(ledger, "a1", "wf", secret_a, "passed")
        self.record(ledger, "a2", "wf", secret_b, "failed")
        text = self.run_breakdown(ledger)
        self.assertNotIn(secret_a, text)
        self.assertNotIn(secret_b, text)

        parsed = json.loads(text)
        withheld = parsed["by_model"][
            "Aegis withheld this value: it carries a "
            "credential-shaped value."]
        self.assertEqual(withheld["attempts"], 2)
        self.assertEqual(withheld["passed"], 1)
        self.assertEqual(withheld["failed"], 1)
        self.assertEqual(withheld["pass_rate"], 0.5)
        self.assertEqual(parsed["overall"]["attempts"], 2)

    def test_breakdown_merge_pins_derived_fields_and_workflow(self):
        secret_a = "sk-" + "Ab1x" * 12
        secret_b = "sk-" + "Cd2y" * 12
        ledger = str(self.root / "ledger.jsonl")
        self.record(ledger, "a1", secret_a, "m", "passed")
        self.record(ledger, "a2", secret_b, "m", "unverified")
        parsed = json.loads(self.run_breakdown(ledger))
        withheld = parsed["by_workflow"][
            "Aegis withheld this value: it carries a "
            "credential-shaped value."]
        self.assertEqual(withheld["attempts"], 2)
        self.assertEqual(withheld["reviewed"], 1)
        self.assertEqual(withheld["unverified"], 1)
        self.assertEqual(withheld["pass_rate"], 1.0)
        self.assertIsNotNone(withheld["wilson_95"])

    def test_breakdown_unverified_only_merge_has_no_rate(self):
        secret_a = "sk-" + "Ab1x" * 12
        secret_b = "sk-" + "Cd2y" * 12
        ledger = str(self.root / "ledger.jsonl")
        self.record(ledger, "a1", "wf", secret_a, "unverified")
        self.record(ledger, "a2", "wf", secret_b, "unverified")
        parsed = json.loads(self.run_breakdown(ledger))
        withheld = parsed["by_model"][
            "Aegis withheld this value: it carries a "
            "credential-shaped value."]
        self.assertEqual(withheld["attempts"], 2)
        self.assertIsNone(withheld["pass_rate"])
        self.assertIsNone(withheld["wilson_95"])

    def test_breakdown_mixed_clean_and_withheld_groups_sum_to_overall(self):
        secret = "sk-" + "Ab1x" * 12
        ledger = str(self.root / "ledger.jsonl")
        self.record(ledger, "a1", "invoice-flow", "qwen-local", "passed")
        self.record(ledger, "a2", "invoice-flow", secret, "failed")
        parsed = json.loads(self.run_breakdown(ledger))
        self.assertEqual(parsed["by_model"]["qwen-local"]["attempts"], 1)
        self.assertEqual(parsed["overall"]["attempts"], 2)
        self.assertEqual(
            sum(g["attempts"] for g in parsed["by_model"].values()), 2)
        self.assertEqual(
            sum(g["attempts"] for g in parsed["by_workflow"].values()), 2)

    def test_ledger_api_breakdown_still_returns_raw_names(self):
        # Screening lives at the CLI print surface only; the
        # OutcomeLedger API is unchanged (#262 docstring claim).
        secret = "sk-" + "Ab1x" * 12
        ledger = OutcomeLedger(self.root / "ledger.jsonl")
        ledger.record(Outcome(attempt_id="a1", workflow="wf",
                              model=secret, verdict="unverified"))
        self.assertIn(secret, ledger.breakdown()["by_model"])

    def test_valid_record_summary_breakdown_paths_still_return_0(self):
        ledger = str(self.root / "ledger.jsonl")
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(
                main(["--ledger", ledger, "record", "a1", "wf", "model",
                      "passed", "--reviewer", "r",
                      "--evidence-ref", "e1"]), 0)
            self.assertEqual(main(["--ledger", ledger, "summary"]), 0)
            self.assertEqual(main(["--ledger", ledger, "breakdown"]), 0)


if __name__ == "__main__":
    unittest.main()
