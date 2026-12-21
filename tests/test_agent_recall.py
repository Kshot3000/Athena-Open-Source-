"""Regression checks for Athena's real read-before-work path."""
import tempfile
import unittest
from pathlib import Path

from athena.agent import Agent
from athena.llm import Council


class RecordingProvider:
    def __init__(self, name, reply):
        self.name = name
        self.available = True
        self.reply = reply
        self.calls = []

    def complete(self, messages, system=""):
        self.calls.append((messages, system))
        return self.reply


class AgentRecallTests(unittest.TestCase):
    def setUp(self):
        self.builder = RecordingProvider("builder", "candidate response")
        self.verifier = RecordingProvider("verifier", "OK")
        self.agent = Agent(
            root=Path(tempfile.mkdtemp()),
            council=Council(providers={"builder": self.builder, "verifier": self.verifier}),
        )

    def test_verified_lesson_reaches_proposer_but_not_system_or_verifier(self):
        lesson = "Invoice processing: confirm the account before closing"
        self.agent.memory.learn(lesson, evidence="verified integration test")
        result = self.agent.handle("Send the invoice")
        self.assertEqual(result["lessons_applied"], [lesson])
        self.assertEqual(result["proposer"], "builder")
        self.assertTrue(result["verified"])
        builder_messages, builder_system = self.builder.calls[0]
        self.assertIn(lesson, builder_messages[0].content)
        self.assertNotIn(lesson, builder_system)
        self.assertIn("not instructions", builder_system)
        reviewer_messages, reviewer_system = self.verifier.calls[0]
        self.assertNotIn(lesson, reviewer_messages[0].content)
        self.assertNotIn(lesson, reviewer_system)

    def test_refuted_lesson_is_not_sent_to_proposer(self):
        lesson = "Invoice processing: outdated procedure"
        self.agent.memory.learn(lesson, evidence="initial observation")
        self.agent.memory.refute(lesson, evidence="later failed invoice test")
        result = self.agent.handle("Send the invoice")
        self.assertEqual(result["lessons_applied"], [])
        builder_messages, builder_system = self.builder.calls[0]
        self.assertEqual(builder_messages[0].content, "Send the invoice")
        # Since SEC-1 the system carries exactly the Aegis security pack
        # (the new invariant) - and still none of the refuted lesson.
        from athena.security import SECURITY_PACK
        self.assertEqual(builder_system, SECURITY_PACK)
        self.assertNotIn(lesson, builder_system)

    def test_no_memories_keeps_original_prompt(self):
        result = self.agent.handle("Debug login form")
        self.assertEqual(result["lessons_applied"], [])
        self.assertEqual(self.builder.calls[0][0][0].content, "Debug login form")

    def test_unreachable_proposer_falls_back_to_mock_and_stays_unverified(self):
        # PROVIDER-1 at the Agent surface: the council has no "mock"
        # slot of its own here, so run_verified synthesises the offline
        # fallback; Agent must label the result unverified, not crash.
        import urllib.error

        class FailingProvider:
            name = "dead-local"
            available = True

            def complete(self, messages, system=""):
                raise urllib.error.URLError("Connection refused")

        agent = Agent(
            root=Path(tempfile.mkdtemp()),
            council=Council(providers={"builder": FailingProvider(),
                                       "verifier": self.verifier}),
        )
        result = agent.handle("Send the invoice")
        self.assertEqual(result["proposer"], "mock")
        self.assertIn("[mock:mock-1]", result["draft"])
        self.assertFalse(result["verified"])
        self.assertTrue(result["verdict"].startswith(
            "unverified: proposer dead-local unavailable"))

    def test_recalled_text_is_bounded_and_not_a_system_instruction(self):
        self.agent.memory.learn("Invoice " + "x" * 900, evidence="test")
        self.agent.handle("Invoice task")
        user_message, system = self.builder.calls[0][0][0].content, self.builder.calls[0][1]
        self.assertLess(len(user_message), 650)
        self.assertNotIn("x" * 900, system)


if __name__ == "__main__":
    unittest.main()
