"""LAB-GATE-1: the plain `lab` command must face the same gate as a
candidate submission.

cli.py's candidate path passes suites=GATE_SUITES (the canonical
five-suite gate from PROPOSE-4), but the plain `lab` path passed
nothing, so run_lab_cycle fell back to its main-only default. On the
live subject that reported "train already perfect - nothing to fix"
(main train 12/12) while the combined gate train is 51/62
(semantic-hard train failures exist) - and, worse, a heuristic
candidate could have been ADOPTED on main-only evidence while
regressing semantic/adversarial/semantic-hard/triage, writing
lab/subject.py and a lesson on a gate the council never agreed to.

These tests pin the CLI wiring without touching the live subject or
memory: Agent and run_lab_cycle are mocked, and the call the CLI
actually makes is inspected.
"""
import contextlib
import io
import unittest
from unittest import mock

from athena import cli
from athena.selfmod import GATE_SUITES, LabResult


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


def _run_lab_cli(argv):
    calls = []

    def fake_cycle(subject, memory, proposer, suites=None):
        calls.append({"subject": subject, "memory": memory,
                      "proposer": proposer, "suites": suites})
        return LabResult(False, "pinned fake - not adopted", {}, {})

    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent), \
            mock.patch("athena.selfmod.run_lab_cycle", fake_cycle):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, calls, buf.getvalue()


class PlainLabGateTests(unittest.TestCase):
    def test_plain_lab_passes_the_canonical_gate_suites(self):
        rc, calls, out = _run_lab_cli(["lab"])
        self.assertEqual(rc, 0)
        self.assertEqual(len(calls), 1)  # not adopted -> loop breaks
        self.assertIs(calls[0]["suites"], GATE_SUITES)
        self.assertEqual(set(calls[0]["suites"]),
                         {"main", "semantic", "adversarial",
                          "semantic-hard", "triage"})
        self.assertIn("adopted=False", out)


if __name__ == "__main__":
    unittest.main()
