"""Concurrent evidence-memory regression tests for PC and local agents."""
import concurrent.futures
import json
import subprocess
import sys
import tempfile
import threading
import unittest
from pathlib import Path

from athena.memory import Lesson, Memory


class DurableMemoryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / "lessons.jsonl"
        self.mem = Memory(self.path)

    def test_many_concurrent_writers_preserve_all_evidence(self):
        def write(i):
            return Memory(self.path).learn(
                text=f"Task {i}: processed successfully",
                evidence=f"run {i} confirmed",
                tags=[f"worker-{i % 5}"],
            )
        with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
            entries = list(pool.map(write, range(64)))
        self.assertEqual(len(entries), 64)
        records = self.mem._read_all()
        self.assertEqual(len(records), 64)
        self.assertEqual(
            {record.text for record in records},
            {f"Task {i}: processed successfully" for i in range(64)})
        self.assertTrue(self.path.read_bytes().endswith(b"\n"))

    def test_reads_do_not_observe_incomplete_jsonl_records(self):
        trigger = threading.Event()
        errors = []

        def write(i):
            trigger.wait()
            Memory(self.path).learn(f"observed {i} transaction", evidence="passed test")

        def reader():
            trigger.wait()
            for _ in range(70):
                try:
                    self.mem.active()
                    self.mem.recall("observed transaction")
                except Exception as exc:
                    errors.append(str(exc))

        with concurrent.futures.ThreadPoolExecutor(max_workers=9) as pool:
            futures = [pool.submit(write, i) for i in range(28)]
            futures.extend(pool.submit(reader) for _ in range(4))
            trigger.set()
            for future in futures:
                future.result(timeout=20)
        self.assertEqual(errors, [])
        self.assertEqual(len(self.mem.active()), 28)

    def test_interprocess_appends_keep_a_complete_journal(self):
        code = (
            "import sys\n"
            "from athena.memory import Memory\n"
            "m = Memory(sys.argv[1])\n"
            "for j in range(9):\n"
            "    m.learn(f'{sys.argv[2]}: lesson {j}', evidence=f'run {j}')\n"
        )
        root = Path(__file__).resolve().parents[1]
        procs = [
            subprocess.Popen(
                [sys.executable, "-c", code, str(self.path), f"agent-{i}"],
                cwd=root, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                text=True)
            for i in range(4)
        ]
        for proc in procs:
            try:
                output, errors = proc.communicate(timeout=20)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.communicate()
                self.fail("concurrent memory append subprocess did not finish")
            self.assertEqual(proc.returncode, 0, output + errors)
        self.assertEqual(len(self.mem._read_all()), 36)
        events = [json.loads(line) for line in self.path.read_text().splitlines()]
        self.assertEqual(len({x["text"] for x in events}), 36)

    def test_refutations_stay_ordered_under_shared_journal(self):
        self.mem.learn("Send invoices through old route", "initial test passed")
        Memory(self.path).refute("Send invoices through old route", "later counterexample")
        Memory(self.path).learn("Use reviewed invoice routing", "new evaluation")
        self.assertEqual([x.text for x in self.mem.active()],
                         ["Use reviewed invoice routing"])
        self.assertEqual(len(self.mem._read_all()), 3)

    def test_invalid_data_cannot_append_partial_record(self):
        self.mem.learn("baseline", "reproduced")
        before = self.path.read_bytes()
        with self.assertRaises(TypeError):
            self.mem.add(Lesson(text="invalid", evidence="test",
                                tags=[object()]))
        self.assertEqual(self.path.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
