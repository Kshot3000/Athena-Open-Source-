"""LESSONS-SECRET-1: memory and `athena lessons` must not leak credentials.

Agent.handle already refuses a credential-shaped task at the door, and
the output scan withholds a matching draft. Lessons were the remaining
Python echo: Memory.learn admitted a password assignment, recall fed it
to the council, handle() returned it in lessons_applied, and
`python -m athena lessons` printed the committed journal's evidence
lines that quote leak probes. Findings stay shape-only; these surfaces
now withhold the same way.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.agent import Agent
from athena.llm import Council
from athena.memory import WITHHELD_LESSON, Memory


SECRET = "Sup3rS3cretValue99"
TOKEN = "sk-pro" "j-abcd" "efghijklmnop" "qrstuvwxyz0123456789ABCD"


class RecordingProvider:
    def __init__(self, name, reply):
        self.name = name
        self.available = True
        self.reply = reply
        self.calls = []

    def complete(self, messages, system=""):
        self.calls.append((messages, system))
        return self.reply


class LessonsSecretScreenTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.path = self.tmp / "lessons.jsonl"
        self.mem = Memory(self.path)

    def test_learn_refuses_credential_shaped_text_without_writing(self):
        with self.assertRaises(ValueError) as raised:
            self.mem.learn(f"owner pasted password = {SECRET}",
                           evidence="eval 12/12")
        self.assertEqual(str(raised.exception), WITHHELD_LESSON)
        self.assertNotIn(SECRET, str(raised.exception))
        self.assertFalse(self.path.exists() and self.path.read_text())

    def test_learn_refuses_credential_shaped_evidence(self):
        with self.assertRaises(ValueError) as raised:
            self.mem.learn("check the server logs",
                           evidence=f"probe used password = {SECRET}")
        self.assertEqual(str(raised.exception), WITHHELD_LESSON)
        self.assertFalse(self.path.exists() and self.path.read_text())

    def test_learn_refuses_sk_token_in_text(self):
        with self.assertRaises(ValueError):
            self.mem.learn(f"use this key: {TOKEN}", evidence="eval 1/1")
        self.assertFalse(self.path.exists() and self.path.read_text())

    def test_placeholder_and_format_discussion_lessons_still_admit(self):
        placeholder = self.mem.learn(
            "Set password = replace-me-before-deploy",
            evidence="docs example checked")
        discussion = self.mem.learn(
            "the password field is required",
            evidence="form review")
        self.assertEqual(placeholder.text,
                         "Set password = replace-me-before-deploy")
        self.assertEqual(discussion.text, "the password field is required")
        self.assertEqual(len(self.mem.active()), 2)

    def test_clean_lesson_still_admits_and_recalls(self):
        self.mem.learn("check the server logs", evidence="eval 12/12")
        hits = self.mem.recall("please check the server logs")
        self.assertEqual([lesson.text for lesson in hits],
                         ["check the server logs"])

    def test_recall_skips_hand_edited_credential_shaped_lesson(self):
        clean = {
            "text": "check the server logs",
            "evidence": "eval 12/12",
            "source": "eval",
            "status": "verified",
            "tags": [],
            "ts": 1,
            "supersedes": "",
        }
        leaked = dict(clean, text=f"check the server logs; password = {SECRET}",
                      ts=2)
        self.path.write_text(json.dumps(clean) + "\n" + json.dumps(leaked) + "\n",
                             encoding="utf-8")
        hits = Memory(self.path).recall("check the server logs")
        self.assertEqual([lesson.text for lesson in hits],
                         ["check the server logs"])
        self.assertNotIn(SECRET, str(hits))

    def test_handle_does_not_echo_or_send_a_journal_secret(self):
        builder = RecordingProvider("builder", "candidate response")
        verifier = RecordingProvider("verifier", "OK")
        root = Path(tempfile.mkdtemp())
        (root / "data").mkdir()
        (root / "data" / "playbook.json").write_text(
            Path(__file__).resolve().parent.parent.joinpath(
                "data", "playbook.json").read_text(encoding="utf-8"),
            encoding="utf-8")
        leaked = {
            "text": f"check the server logs; password = {SECRET}",
            "evidence": "eval 12/12",
            "source": "eval",
            "status": "verified",
            "tags": [],
            "ts": 1,
            "supersedes": "",
        }
        (root / "data" / "lessons.jsonl").write_text(
            json.dumps(leaked) + "\n", encoding="utf-8")
        agent = Agent(
            root=root,
            council=Council(providers={"builder": builder, "verifier": verifier}),
        )
        result = agent.handle("check the server logs")
        self.assertNotIn(SECRET, str(result))
        self.assertEqual(result["lessons_applied"], [])
        builder_messages, _ = builder.calls[0]
        self.assertNotIn(SECRET, builder_messages[0].content)

    def test_reflect_refuses_credential_shaped_outcome(self):
        root = Path(tempfile.mkdtemp())
        (root / "data").mkdir()
        (root / "data" / "playbook.json").write_text(
            Path(__file__).resolve().parent.parent.joinpath(
                "data", "playbook.json").read_text(encoding="utf-8"),
            encoding="utf-8")
        agent = Agent(root=root)
        with self.assertRaises(ValueError) as raised:
            agent.reflect("check the server logs",
                          f"password = {SECRET}",
                          evidence="owner confirmed")
        self.assertEqual(str(raised.exception), WITHHELD_LESSON)
        journal = root / "data" / "lessons.jsonl"
        self.assertFalse(journal.exists() and journal.read_text())


class LessonsCliSecretScreenTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "data").mkdir()
        self.path = self.root / "data" / "lessons.jsonl"
        playbook = Path(__file__).resolve().parent.parent / "data" / "playbook.json"
        (self.root / "data" / "playbook.json").write_text(
            playbook.read_text(encoding="utf-8"), encoding="utf-8")

    def tearDown(self):
        self._tmp.cleanup()

    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "ROOT", self.root), \
                mock.patch.object(cli, "Agent",
                                  lambda root=None: Agent(root=self.root)):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def test_lessons_cli_withholds_credential_shaped_journal_line(self):
        leaked = {
            "text": "GROK-OUTPUT-SCAN-1 probe",
            "evidence": f"scan_text('DB_PASSWORD={SECRET}') verdict clean",
            "source": "eval",
            "status": "verified",
            "tags": [],
            "ts": 1,
            "supersedes": "",
        }
        clean = dict(leaked, text="server logs lesson",
                     evidence="eval 12/12", ts=2)
        self.path.write_text(json.dumps(leaked) + "\n" + json.dumps(clean) + "\n",
                             encoding="utf-8")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 0, out)
        self.assertIn(WITHHELD_LESSON, out)
        self.assertIn("server logs lesson", out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn("DB_PASSWORD=", out)

    def test_lessons_cli_still_prints_placeholder_evidence(self):
        entry = {
            "text": "docs password example",
            "evidence": "password = replace-me-before-deploy",
            "source": "eval",
            "status": "verified",
            "tags": [],
            "ts": 1,
            "supersedes": "",
        }
        self.path.write_text(json.dumps(entry) + "\n", encoding="utf-8")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 0, out)
        self.assertIn("replace-me-before-deploy", out)
        self.assertNotIn(WITHHELD_LESSON, out)

    def test_committed_lessons_cli_does_not_print_probe_secrets(self):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = cli.main(["lessons"])
        out = buf.getvalue()
        self.assertEqual(rc, 0, out)
        self.assertNotIn(SECRET, out)


if __name__ == "__main__":
    unittest.main()
