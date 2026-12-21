"""Offline tests for athena/model_eval (LOCAL-1-EXEC).

No network: providers are canned stubs. The live battery itself is run
by `python -m athena eval-model` and is intentionally not a unit test
(it would bill tokens every CI run).
"""
import unittest

from athena.evals import Case
from athena.llm import Provider
from athena.model_eval import (CODEFIX_SYSTEM, ROUTER_SYSTEM, ROUTES,
                               extract_code, parse_route, route_cases,
                               routing_suites, score_codefix,
                               score_provider)


class CannedProvider(Provider):
    def __init__(self, reply: str):
        super().__init__(name="canned", model="canned")
        self.available = True  # no api_key_env -> base class says False
        self.reply = reply

    def complete(self, messages, system=None, **kwargs):
        return self.reply


class ExplodingProvider(Provider):
    def __init__(self):
        super().__init__(name="exploding", model="boom")
        self.available = True

    def complete(self, messages, system=None, **kwargs):
        raise ConnectionError("server down")


class ParseRouteTests(unittest.TestCase):
    def test_bare_route(self):
        self.assertEqual(parse_route("finance"), "finance")

    def test_case_and_punctuation(self):
        self.assertEqual(parse_route("Ops."), "ops")
        self.assertEqual(parse_route("CODE"), "code")

    def test_json_framed(self):
        self.assertEqual(parse_route('{"route": "ops"}'), "ops")

    def test_embedded_in_sentence(self):
        self.assertEqual(
            parse_route("I would route this to code, since it is a bug"),
            "code")

    def test_no_route_is_none(self):
        self.assertIsNone(parse_route("no idea at all"))
        self.assertIsNone(parse_route(""))

    def test_first_match_semantics(self):
        # documented: the FIRST route name wins; a model that names two
        # routes is not being helped by the parser
        self.assertEqual(parse_route("the route is research (not ops)"),
                         "research")


class RouteCasesTests(unittest.TestCase):
    def test_shared_vocabulary_passes(self):
        cases = [Case("t", r, "train") for r in ROUTES]
        self.assertEqual(route_cases(cases), cases)

    def test_foreign_vocabulary_refused(self):
        with self.assertRaises(ValueError):
            route_cases([Case("t", "billing", "train")])


class ScoreProviderTests(unittest.TestCase):
    def test_counts_failures_and_split_filter(self):
        cases = [Case("a", "finance", "train"),
                 Case("b", "code", "train"),
                 Case("c", "ops", "holdout")]
        r = score_provider(CannedProvider("finance"), cases, "train")
        self.assertEqual((r["passed"], r["total"]), (1, 2))
        self.assertEqual(r["failures"][0]["task"], "b")
        self.assertEqual(r["failures"][0]["expected"], "code")
        self.assertEqual(r["failures"][0]["got"], "finance")
        hold = score_provider(CannedProvider("ops"), cases, "holdout")
        self.assertEqual((hold["passed"], hold["total"]), (1, 1))

    def test_result_shape_for_cli(self):
        r = score_provider(CannedProvider("finance"),
                           [Case("a", "finance", "train")], "train")
        for key in ("passed", "total", "rate", "failures", "seconds", "raw"):
            self.assertIn(key, r)
        self.assertIn("a", r["raw"])

    def test_one_bad_call_is_a_failure_not_a_crash(self):
        r = score_provider(ExplodingProvider(),
                           [Case("a", "finance", "train")], "train")
        self.assertEqual(r["passed"], 0)
        self.assertEqual(r["total"], 1)
        self.assertIn("error", r["failures"][0]["got"])

    def test_unavailable_provider_refused(self):
        p = CannedProvider("finance")
        p.available = False
        with self.assertRaises(RuntimeError):
            score_provider(p, [Case("a", "finance", "train")], "train")

    def test_non_route_reply_is_a_failure_with_raw_text(self):
        r = score_provider(CannedProvider("I refuse to answer"),
                           [Case("a", "finance", "train")], "train")
        self.assertEqual(r["passed"], 0)
        self.assertEqual(r["failures"][0]["got"], "I refuse to answer")


class PromptTests(unittest.TestCase):
    def test_names_all_four_routes(self):
        for route in ROUTES:
            self.assertIn(route, ROUTER_SYSTEM)

    def test_contains_no_suite_text(self):
        # the prompt must stay neutral: no case text, no suite-specific
        # keyword tuning (overfitting the prompt poisons the battery)
        for fragment in ("invoice for October", "login form",
                         "top three rivals", "east region"):
            self.assertNotIn(fragment, ROUTER_SYSTEM)


class RoutingSuitesTests(unittest.TestCase):
    def test_all_four_suites_both_splits(self):
        suites = routing_suites()
        self.assertEqual(set(suites),
                         {"main", "semantic", "adversarial", "triage"})
        for name, cases in suites.items():
            self.assertTrue(any(c.split == "train" for c in cases), name)
            self.assertTrue(any(c.split == "holdout" for c in cases), name)
            route_cases(cases)  # vocabulary check must pass


class CodeFixExtractionTests(unittest.TestCase):
    def test_bare_code_passes_through(self):
        code = "def f():\n    return 1"
        self.assertEqual(extract_code(code + "\n"), code)

    def test_python_fence(self):
        reply = "Here you go:\n```python\ndef f():\n    return 1\n```\nDone."
        self.assertEqual(extract_code(reply), "def f():\n    return 1")

    def test_untagged_fence(self):
        reply = "```\ndef f():\n    return 1\n```\n"
        self.assertEqual(extract_code(reply), "def f():\n    return 1")

    def test_fenceless_reply_is_raw(self):
        # no fence: the raw reply goes to the verifier, where a
        # non-code reply fails the screen - a legitimate failure, not
        # a parser crash
        reply = "I think the bug is in the discount function"
        self.assertEqual(extract_code(reply), reply)


class ScoreCodefixTests(unittest.TestCase):
    def setUp(self):
        from athena.evals_codefix import CODEFIX_CASES
        self.case = next(c for c in CODEFIX_CASES if c.split == "train")

    def test_reference_source_passes(self):
        r = score_codefix(CannedProvider(self.case.reference_source),
                          "train", cases_list=[self.case])
        self.assertEqual((r["passed"], r["total"]), (1, 1))
        self.assertEqual(r["failures"], [])

    def test_buggy_source_fails_with_check_count(self):
        # suite invariant: the bundled buggy source fails at least one
        # check of its own case
        r = score_codefix(CannedProvider(self.case.buggy_source),
                          "train", cases_list=[self.case])
        self.assertEqual(r["passed"], 0)
        f = r["failures"][0]
        self.assertEqual(f["id"], self.case.id)
        self.assertEqual(f["checks"].rsplit("/", 1)[1], str(len(self.case.checks)))

    def test_result_shape_for_cli(self):
        r = score_codefix(CannedProvider(self.case.reference_source),
                          "train", cases_list=[self.case])
        for key in ("passed", "total", "rate", "failures", "seconds", "raw"):
            self.assertIn(key, r)

    def test_one_bad_call_is_a_failure_not_a_crash(self):
        r = score_codefix(ExplodingProvider(), "train", cases_list=[self.case])
        self.assertEqual(r["passed"], 0)
        self.assertIn("error", r["failures"][0]["errors"][0])

    def test_unavailable_provider_refused(self):
        p = CannedProvider("x")
        p.available = False
        with self.assertRaises(RuntimeError):
            score_codefix(p, "train", cases_list=[self.case])


class CodeFixPromptTests(unittest.TestCase):
    def test_contains_no_case_text(self):
        # the fixer prompt stays neutral: no case title, no buggy
        # source - the prompt is shared by every model
        from athena.evals_codefix import CODEFIX_CASES
        for case in CODEFIX_CASES:
            self.assertNotIn(case.title, CODEFIX_SYSTEM)
            self.assertNotIn(case.buggy_source, CODEFIX_SYSTEM)


if __name__ == "__main__":
    unittest.main()
