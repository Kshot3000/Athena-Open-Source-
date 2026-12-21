"""Tests for explicit outcome scoring, evidence, privacy and local concurrency."""
from __future__ import annotations

import concurrent.futures
import contextlib
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from athena.outcomes import Outcome, OutcomeLedger, main


class OutcomeLedgerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "outcomes.jsonl"
        self.ledger = OutcomeLedger(self.path)

    def make(self, attempt_id, *, workflow="support", model="qwen",
             verdict="passed", reviewer="test-runner", evidence_ref="ci:run/100"):
        return Outcome(attempt_id=attempt_id, workflow=workflow,
                       model=model, verdict=verdict,
                       reviewer=reviewer, evidence_ref=evidence_ref)

    def test_pass_and_fail_require_external_evidence_reference(self):
        for verdict in ("passed", "failed"):
            with self.subTest(verdict=verdict):
                with self.assertRaises(ValueError):
                    Outcome(attempt_id="run-1", workflow="support", model="qwen",
                            verdict=verdict, reviewer="", evidence_ref="")
                with self.assertRaises(ValueError):
                    Outcome(attempt_id="run-2", workflow="support", model="qwen",
                            verdict=verdict, reviewer="human", evidence_ref="")
        pending = Outcome(attempt_id="pending-1", workflow="support",
                          model="qwen", verdict="unverified")
        self.ledger.record(pending)
        self.assertEqual(self.ledger.summary()["unverified"], 1)
        self.assertIsNone(self.ledger.summary()["pass_rate"])

    def test_invalid_verdict_and_multiline_metadata_rejected(self):
        with self.assertRaises(ValueError):
            Outcome(attempt_id="id-1", workflow="support", model="qwen",
                    verdict="amazing")
        with self.assertRaises(ValueError):
            Outcome(attempt_id="raw\nsecret", workflow="support", model="qwen",
                    verdict="unverified")
        with self.assertRaises(ValueError):
            Outcome(attempt_id="id-2", workflow="support", model="qwen",
                    verdict="passed", reviewer="human", evidence_ref="")

    def test_summary_excludes_unreviewed_from_success_rate(self):
        self.ledger.record(self.make("r1"))
        self.ledger.record(self.make("r2"))
        self.ledger.record(self.make("r3", verdict="failed"))
        self.ledger.record(self.make("r4", verdict="unverified",
                                     reviewer="", evidence_ref=""))
        summary = self.ledger.summary()
        self.assertEqual(summary["attempts"], 4)
        self.assertEqual(summary["reviewed"], 3)
        self.assertEqual(summary["unverified"], 1)
        self.assertEqual(summary["pass_rate"], 0.6667)
        low, high = summary["wilson_95"]
        self.assertLess(low, summary["pass_rate"])
        self.assertGreater(high, summary["pass_rate"])

    def test_single_success_is_not_reported_as_certain(self):
        self.ledger.record(self.make("only"))
        summary = self.ledger.summary()
        self.assertEqual(summary["pass_rate"], 1.0)
        self.assertLess(summary["wilson_95"][0], 0.25)
        self.assertEqual(summary["wilson_95"][1], 1.0)

    def test_model_and_workflow_breakdowns(self):
        self.ledger.record(self.make("a", workflow="support", model="qwen"))
        self.ledger.record(self.make("b", workflow="finance", model="qwen",
                                     verdict="failed"))
        self.ledger.record(self.make("c", workflow="support", model="grok",
                                     verdict="unverified", reviewer="",
                                     evidence_ref=""))
        self.assertEqual(self.ledger.summary(workflow="support")["attempts"], 2)
        self.assertEqual(self.ledger.summary(model="grok")["reviewed"], 0)
        groups = self.ledger.breakdown()
        self.assertEqual(groups["by_workflow"]["finance"]["failed"], 1)
        self.assertEqual(groups["by_model"]["qwen"]["reviewed"], 2)

    def test_duplicate_attempt_rejected_without_mutating_journal(self):
        self.ledger.record(self.make("same"))
        before = self.path.read_bytes()
        with self.assertRaisesRegex(ValueError, "duplicate attempt_id"):
            self.ledger.record(self.make("same", verdict="failed"))
        self.assertEqual(before, self.path.read_bytes())

    def test_competing_agents_cannot_duplicate_an_attempt(self):
        def attempt(_):
            try:
                OutcomeLedger(self.path).record(self.make("race"))
                return True
            except ValueError:
                return False
        with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
            results = list(pool.map(attempt, range(12)))
        self.assertEqual(sum(results), 1)
        self.assertEqual(len(self.ledger.outcomes()), 1)

    def test_multiple_processes_record_every_unique_attempt(self):
        code = (
            "import sys\n"
            "from athena.outcomes import Outcome, OutcomeLedger\n"
            "ledger = OutcomeLedger(sys.argv[1])\n"
            "for i in range(5):\n"
            "    ledger.record(Outcome(f'{sys.argv[2]}-{i}', 'support',"
            " 'qwen', 'passed', 'tester', f'ci:{i}'))\n"
        )
        root = Path(__file__).resolve().parents[1]
        processes = [
            subprocess.Popen([sys.executable, "-c", code, str(self.path),
                              f"agent-{i}"],
                             cwd=root, stdout=subprocess.PIPE,
                             stderr=subprocess.PIPE, text=True)
            for i in range(4)
        ]
        for process in processes:
            try:
                out, err = process.communicate(timeout=20)
            except subprocess.TimeoutExpired:
                process.kill()
                process.communicate()
                self.fail("outcome journal process did not finish in time")
            self.assertEqual(process.returncode, 0, out + err)
        self.assertEqual(self.ledger.summary()["passed"], 20)
        self.assertEqual(len(self.ledger.outcomes()), 20)

    def test_persisted_event_excludes_raw_customer_content(self):
        self.ledger.record(self.make("opaque-id-1"))
        raw = json.loads(self.path.read_text(encoding="utf-8").strip())
        self.assertEqual(set(raw), {"attempt_id", "workflow", "model",
                                    "verdict", "reviewer", "evidence_ref", "ts"})
        self.assertFalse({"prompt", "response", "customer_data", "task"} & set(raw))

    def test_cli_record_and_summary(self):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            self.assertEqual(main(["--ledger", str(self.path), "record", "run-1",
                                   "finance", "qwen", "passed",
                                   "--reviewer", "human-reviewer",
                                   "--evidence-ref", "ticket:QA-10"]), 0)
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            self.assertEqual(main(["--ledger", str(self.path), "summary",
                                   "--workflow", "finance"]), 0)
        report = json.loads(output.getvalue())
        self.assertEqual(report["passed"], 1)
        self.assertEqual(report["workflow"], "finance")


if __name__ == "__main__":
    unittest.main()
