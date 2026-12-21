"""GROK-REASONING-STRIP-1: a reasoning block is never the answer.

Qwen-family servers without a reasoning parser (or with a chat template
that injects the opening <think>) return the chain of thought inline in
message.content. Before this fix the provider layer returned that whole
string, so the reasoning became the draft: parse_route picked the first
route word of the REASONING, and an only-reasoning reply (budget spent
thinking) came back as the answer or as "". The fake server is a real
HTTP server on 127.0.0.1 with an ephemeral port: no network, no keys.
"""
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from athena.llm import LocalProvider, Message
from athena.model_eval import parse_route
from athena.reply_text import ReasoningOnlyReply, answer_text


class AnswerTextTests(unittest.TestCase):
    def test_leading_think_block_is_removed(self):
        self.assertEqual(
            answer_text("<think>maybe finance? no, a bug</think>\n\ncode"),
            "code")

    def test_thinking_spelling_and_case_and_leading_space(self):
        self.assertEqual(answer_text("  \n<THINKING>x</Thinking> ops"), "ops")

    def test_injected_open_tag_reply_starts_inside_reasoning(self):
        # Qwen *-Thinking templates put "<think>\n" in the prompt, so the
        # reply holds only the closing tag.
        self.assertEqual(
            answer_text("The user mentions an invoice...\n</think>\n\nresearch"),
            "research")

    def test_plain_reply_is_returned_unchanged(self):
        for text in ("finance", "  spaced reply \n", "", "a\nb"):
            with self.subTest(text=text):
                self.assertEqual(answer_text(text), text)

    def test_tag_mentioned_inside_an_answer_is_kept(self):
        for text in ("Close the block with </think>.",
                     "Use <think>x</think> tags like this",
                     "Answer first.\n<think>later</think>\nmore"):
            with self.subTest(text=text):
                self.assertEqual(answer_text(text), text)

    def test_only_one_leading_block_is_removed(self):
        self.assertEqual(
            answer_text("<think>a</think>\nExplain: <think>b</think> is a tag"),
            "Explain: <think>b</think> is a tag")

    def test_unclosed_think_fails_closed(self):
        with self.assertRaisesRegex(ReasoningOnlyReply, "only reasoning.*unclosed"):
            answer_text("<think>the user wants finance so I will say fin")

    def test_empty_answer_after_block_fails_closed(self):
        for text in ("<think>all thought</think>", "<think>x</think>\n  \n",
                     "thinking...\n</think>\n"):
            with self.subTest(text=text):
                with self.assertRaisesRegex(ReasoningOnlyReply, "only reasoning"):
                    answer_text(text)

    def test_empty_content_beside_split_reasoning_fails_closed(self):
        with self.assertRaisesRegex(ReasoningOnlyReply, "only reasoning"):
            answer_text("", "long reasoning that hit the budget")
        # Split reasoning with a real answer is the healthy shape.
        self.assertEqual(answer_text("code", "thought about it"), "code")
        # No reasoning anywhere: an empty reply stays the old behaviour.
        self.assertEqual(answer_text("", None), "")
        self.assertEqual(answer_text("", "   "), "")

    def test_reasoning_only_is_a_runtime_error_for_existing_catches(self):
        self.assertTrue(issubclass(ReasoningOnlyReply, RuntimeError))

    def test_non_string_content_is_a_type_error(self):
        with self.assertRaises(TypeError):
            answer_text(None)


class _Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length", 0)))
        data = json.dumps({"choices": [{"message": self.server.message}]}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, format, *args):
        pass


class ProviderBoundaryTests(unittest.TestCase):
    def setUp(self):
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
        self.httpd.message = {}
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()
        self.provider = LocalProvider(
            name="qwen", model="qwen4-test",
            base_url=f"http://127.0.0.1:{self.httpd.server_address[1]}")

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join(timeout=5)

    def reply(self, **message):
        self.httpd.message = {"role": "assistant", **message}
        return self.provider.complete([Message("user", "Task: fix the failing test")])

    def test_inline_think_is_not_returned_as_the_answer(self):
        out = self.reply(content="<think>Not finance, not ops: a test bug."
                                 "</think>\n\ncode")
        self.assertEqual(out, "code")

    def test_router_scores_the_answer_not_the_reasoning(self):
        # Before the fix parse_route saw "finance" first, in the reasoning.
        out = self.reply(content="<think>Is this finance? No.</think>\ncode")
        self.assertEqual(parse_route(out), "code")

    def test_injected_open_tag_reply_from_the_server(self):
        self.assertEqual(self.reply(content="ops? no\n</think>\n\ncode"), "code")

    def test_unclosed_think_raises_instead_of_answering(self):
        with self.assertRaisesRegex(RuntimeError, "qwen4-test.*only reasoning"):
            self.reply(content="<think>finance finance finance")

    def test_null_content_with_reasoning_content_is_a_clear_error(self):
        # Budget spent thinking: content null, reasoning split out. Was
        # the generic "unreadable response" error.
        for key in ("reasoning_content", "reasoning"):
            with self.subTest(key=key):
                with self.assertRaisesRegex(RuntimeError, "only reasoning"):
                    self.reply(content=None, **{key: "step 1, step 2..."})

    def test_empty_content_with_reasoning_content_is_a_clear_error(self):
        # Was returned as "" - an empty draft with no error at all.
        with self.assertRaisesRegex(RuntimeError, "only reasoning"):
            self.reply(content="", reasoning_content="step 1, step 2...")

    def test_split_reasoning_with_answer_returns_the_answer(self):
        self.assertEqual(
            self.reply(content="research", reasoning_content="hmm"), "research")

    def test_null_content_without_reasoning_is_still_unreadable(self):
        with self.assertRaisesRegex(RuntimeError, "unreadable"):
            self.reply(content=None)


if __name__ == "__main__":
    unittest.main()
