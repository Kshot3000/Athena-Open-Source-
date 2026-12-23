"""Guard: the collector enumerations in README.md and
docs/ATHENA_WORLD.md must name every collector the code ships.

PR #298 caught docs/ATHENA_WORLD.md up after it had stopped at
collector #34 while the code shipped 50; the README list then
drifted the same way (issue #308: 39 of 50 named). This test pins
both enumerations to the collector table so the next collector
cannot ship without its doc entries.
"""

import pathlib
import unittest

from athena import research_collect

ROOT = pathlib.Path(__file__).resolve().parent.parent


def _flat(text: str) -> str:
    return " ".join(text.split())


class CollectorDocsGuardTests(unittest.TestCase):
    def test_every_collector_named_in_readme_and_world_doc(self):
        readme = _flat((ROOT / "README.md").read_text(encoding="utf-8"))
        world = _flat(
            (ROOT / "docs" / "ATHENA_WORLD.md").read_text(encoding="utf-8"))
        missing = []
        for key, (source, _fn) in sorted(
                research_collect._COLLECTORS.items()):
            # README carries the explicit enumeration: the exact
            # source name must appear there.
            if source not in readme:
                missing.append(f"{key} ({source}) missing from README.md")
            # ATHENA_WORLD documents each collector in prose under
            # its own wording; its anchor is the CLI invocation.
            if f"research-collect {key}" not in world:
                missing.append(
                    f"{key} has no research-collect entry in "
                    "docs/ATHENA_WORLD.md")
        self.assertEqual(missing, [])

    def test_collector_table_and_all_keys_agree(self):
        self.assertEqual(
            sorted(research_collect._COLLECTORS),
            sorted(research_collect.ALL_KEYS))


if __name__ == "__main__":
    unittest.main()
