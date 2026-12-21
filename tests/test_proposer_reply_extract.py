"""GROK-PROPOSER-EXTRACT-1: pulling the module out of a 4B proposer reply.

llm_proposer stripped fences with ``reply.split("```")[1]
.removeprefix("python")``. For the replies a Qwen3.5 4B actually gives
that was wrong in four ways: a ```py fence kept "py" as the first code
line; a leading ```text block quoting the failures was taken as the
module; a fence inside a <think> block was taken before the answer; and
a cut-off reply (opening fence, no close) was returned as a half-written
module. extract_module is faithful on the good shapes and returns ""
(rejected by the lab screen) on the unusable ones. Nothing here widens
what the lab accepts: the screen and scoreboard still decide.
"""
import unittest

from athena.lab_proposers import TEMPLATE, extract_module, llm_proposer
from athena.selfmod import check_code

CODE = TEMPLATE.format(keywords=repr({"finance": ["invoice"], "code": ["bug"], "research": ["compare"], "ops": ["server"]})).strip()


class _Provider:
    def __init__(self, reply):
        self.reply = reply

    def complete(self, messages, system=""):
        return self.reply


class _Council:
    def __init__(self, reply):
        self.p = _Provider(reply)

    def pick(self, role):
        return self.p


class ExtractModuleTests(unittest.TestCase):
    def test_plain_shapes(self):
        self.assertEqual(extract_module(CODE), CODE)
        for tag in ("python", "py", "python3", "Python", ""):
            self.assertEqual(extract_module(f"```{tag}\n{CODE}\n```"), CODE, tag)

    def test_py_tag_is_not_code(self):
        self.assertEqual(check_code(extract_module(f"```py\n{CODE}\n```")), [])
        self.assertEqual(check_code(CODE), [])

    def test_prose_around_fence(self):
        reply = f"Sure! Here is the module:\n```python\n{CODE}\n```\nIt adds bug words."
        self.assertEqual(extract_module(reply), CODE)

    def test_non_python_fence_first_is_skipped(self):
        reply = f"```text\n- fix the invoice (should be: finance)\n```\n```python\n{CODE}\n```"
        self.assertEqual(extract_module(reply), CODE)

    def test_prefers_block_defining_classify(self):
        reply = f"```python\nx = 1\n```\n```python\n{CODE}\n```"
        self.assertEqual(extract_module(reply), CODE)

    def test_think_block_is_dropped(self):
        reply = f"<think>maybe ```python\nbad = 1\n``` first</think>\n```python\n{CODE}\n```"
        self.assertEqual(extract_module(reply), CODE)
        self.assertEqual(extract_module(f"<think>\nhmm\n</think>\n{CODE}"), CODE)

    def test_unusable_replies_fail_closed(self):
        self.assertEqual(extract_module("<think>still thinking"), "")
        self.assertEqual(extract_module(f"```python\n{CODE}"), "")  # cut off
        self.assertEqual(extract_module("```json\n{}\n```"), "")
        self.assertEqual(extract_module(""), "")
        self.assertEqual(extract_module(None), "")
        for bad in ("", "<think>x"):
            self.assertNotEqual(check_code(extract_module(bad)), [])

    def _propose(self, reply):
        return llm_proposer(CODE, [{"task": "t", "expected": "code", "got": "ops"}],
                            council=_Council(reply))

    def test_llm_proposer_end_to_end(self):
        # Behaviour through the public proposer: the screen accepts the
        # good shapes and rejects the unusable ones.
        good = [f"```py\n{CODE}\n```",
                f"```text\n- a task\n```\n```python\n{CODE}\n```",
                f"<think>```python\nbad = 1\n```</think>\n```python\n{CODE}\n```"]
        for reply in good:
            out = self._propose(reply)
            self.assertEqual(out, CODE)
            self.assertEqual(check_code(out), [])
        for reply in (f"```python\n{CODE}", "<think>still thinking"):
            self.assertNotEqual(check_code(self._propose(reply)), [])


if __name__ == "__main__":
    unittest.main()
