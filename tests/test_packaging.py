"""Packaging pins (INSTALL-1).

The pip-installed `athena` console script crashed on EVERY command:
pyproject.toml declared no package data, so the wheel omitted
athena/models.json - the model registry that lives inside the package
by design (athena/models.py registry_path()) - and load_registry
raised FileNotFoundError during Agent construction. The repo test
suite could not see it because it always runs from the source tree,
where the file exists.

These pins keep the declaration and the shipped file together: if
either side is dropped, this test fails before another broken wheel
ships. End-to-end proof (venv install + `athena eval`/`athena models`
from a foreign cwd) was observed in the INSTALL-1 run; this file pins
the invariant offline, deterministically.
"""
from __future__ import annotations

import tomllib
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class PackagingTests(unittest.TestCase):
    def test_pyproject_ships_models_json_as_package_data(self):
        with (ROOT / "pyproject.toml").open("rb") as fh:
            project = tomllib.load(fh)
        package_data = (
            project.get("tool", {}).get("setuptools", {}).get("package-data", {})
        )
        self.assertIn(
            "models.json",
            package_data.get("athena", []),
            "athena/models.json must be declared as package data, or the "
            "installed wheel omits the registry and every installed "
            "`athena` command crashes in load_registry (INSTALL-1)",
        )

    def test_registry_file_exists_in_package(self):
        from athena.models import registry_path

        self.assertTrue(
            registry_path().exists(),
            "athena/models.json is the shipped registry; it must exist "
            "in the package the package-data declaration points at",
        )


if __name__ == "__main__":
    unittest.main()
