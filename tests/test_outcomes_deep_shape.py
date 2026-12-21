"""Regression tests: the outcomes ledger must validate the DEEP shape
of its entries, not just field presence (OUTCOMES-DEEP-1).

JOURNAL-DEEP-1 deep-validated lessons + submissions and its sweep
cleared outcomes as "already deep-validated" - it is not:

* Outcome.__post_init__ tests verdict membership in a frozenset, so an
  unhashable verdict (a list from a hand-edited ledger line) raises a
  raw TypeError, and ts accepts bool (True is an int subclass) even
  though Lesson ts is explicitly non-bool.
* A falsy wrong-typed reviewer / evidence_ref (0, []) slips past the
  truthiness guard in __post_init__ unchecked.
* OutcomeLedger._snapshot builds Outcome(**json.loads(line))
  unguarded, so a non-object / missing-field / extra-field line leaks
  internal TypeError phrasing ("argument after ** must be a mapping",
  "missing 3 required positional arguments", "unexpected keyword
  argument", "unhashable type") instead of a normalised ValueError.
* record's duplicate scan validated only attempt_id presence, so
  record appended at rc 0 to a ledger whose other fields were corrupt
  - a successful record that leaves summary/breakdown broken.

Every malformed entry must be a ValueError at the data boundary (the
CLI then answers error line + exit 2 with a clean message), record
must refuse a corrupt existing ledger without mutating it, and valid
paths are unchanged.
"""
from __future__ import annotations

import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from athena.outcomes import Outcome, OutcomeLedger, main

VALID = {"attempt_id": "a1", "workflow": "wf", "model": "m",
         "verdict": "passed", "reviewer": "r", "evidence_ref": "e",
         "ts": 1}


def corrupt_lines():
    missing = {k: v for k, v in VALID.items() if k != "verdict"}
    return {
        "non-object scalar": "42",
        "non-object list": "[1, 2]",
        "missing field": json.dumps(missing),
        "extra field": json.dumps({**VALID, "extra": 1}),
        "verdict list": json.dumps({**VALID, "verdict": ["passed"]}),
        "verdict bad value": json.dumps({**VALID, "verdict": "pass"}),
        "attempt_id int": json.dumps({**VALID, "attempt_id": 123}),
        "ts bool": json.dumps({**VALID, "ts": True}),
        "ts string": json.dumps({**VALID, "ts": "now"}),
    }


class OutcomeConstructionDeepShapeTests(unittest.TestCase):
    def build(self, **overrides):
        fields = dict(VALID)
        fields.update(overrides)
        return Outcome(**fields)

    def test_unhashable_verdict_is_valueerror_not_typeerror(self):
        for verdict in (["passed"], {"v": "passed"}):
            with self.subTest(verdict=type(verdict).__name__):
                with self.assertRaises(ValueError):
                    self.build(verdict=verdict)

    def test_bool_ts_is_valueerror(self):
        for ts in (True, False):
            with self.subTest(ts=ts):
                with self.assertRaises(ValueError):
                    self.build(ts=ts)

    def test_falsy_wrong_typed_optional_fields_are_valueerror(self):
        for overrides in ({"reviewer": 0}, {"reviewer": []},
                          {"evidence_ref": 0}, {"evidence_ref": []}):
            with self.subTest(overrides=overrides):
                with self.assertRaises(ValueError):
                    self.build(**overrides)

    def test_valid_construction_unchanged(self):
        outcome = self.build()
        self.assertEqual(outcome.attempt_id, "a1")
        pending = Outcome(attempt_id="p1", workflow="wf", model="m",
                          verdict="unverified")
        self.assertEqual(pending.reviewer, "")


class OutcomeLedgerDeepShapeTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "ledger.jsonl"

    def write(self, line):
        self.path.write_text(line + "\n", encoding="utf-8")

    def test_snapshot_normalises_every_corrupt_line_to_valueerror(self):
        for label, line in corrupt_lines().items():
            with self.subTest(label=label):
                self.write(line)
                ledger = OutcomeLedger(self.path)
                with self.assertRaises(ValueError):
                    ledger.outcomes()
                with self.assertRaises(ValueError):
                    ledger.summary()
                with self.assertRaises(ValueError):
                    ledger.breakdown()

    def test_record_refuses_corrupt_existing_ledger_without_mutating(self):
        for label, line in corrupt_lines().items():
            with self.subTest(label=label):
                self.write(line)
                before = self.path.read_bytes()
                ledger = OutcomeLedger(self.path)
                with self.assertRaises(ValueError):
                    ledger.record(Outcome(
                        attempt_id="new1", workflow="wf", model="m",
                        verdict="unverified"))
                self.assertEqual(self.path.read_bytes(), before)

    def test_cli_summary_on_corrupt_ledger_is_clean_exit2(self):
        internal = ("argument after **", "unhashable",
                    "required positional", "unexpected keyword")
        for label, line in corrupt_lines().items():
            with self.subTest(label=label):
                self.write(line)
                err = io.StringIO()
                with contextlib.redirect_stderr(err), \
                        contextlib.redirect_stdout(io.StringIO()):
                    with self.assertRaises(SystemExit) as caught:
                        main(["--ledger", str(self.path), "summary"])
                self.assertEqual(caught.exception.code, 2)
                self.assertIn("outcomes:", err.getvalue())
                for phrase in internal:
                    self.assertNotIn(phrase, err.getvalue())

    def test_cli_record_on_corrupt_ledger_is_exit2_and_untouched(self):
        for label, line in corrupt_lines().items():
            with self.subTest(label=label):
                self.write(line)
                before = self.path.read_bytes()
                err = io.StringIO()
                with contextlib.redirect_stderr(err), \
                        contextlib.redirect_stdout(io.StringIO()):
                    with self.assertRaises(SystemExit) as caught:
                        main(["--ledger", str(self.path), "record",
                              "new1", "wf", "m", "unverified"])
                self.assertEqual(caught.exception.code, 2)
                self.assertEqual(self.path.read_bytes(), before)

    def test_valid_ledger_paths_unchanged(self):
        ledger = str(self.path)
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(
                main(["--ledger", ledger, "record", "a1", "wf", "model",
                      "passed", "--reviewer", "r",
                      "--evidence-ref", "e1"]), 0)
            self.assertEqual(main(["--ledger", ledger, "summary"]), 0)
            self.assertEqual(main(["--ledger", ledger, "breakdown"]), 0)
        self.assertEqual(OutcomeLedger(self.path).summary()["passed"], 1)


if __name__ == "__main__":
    unittest.main()
