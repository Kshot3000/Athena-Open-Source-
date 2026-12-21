"""AMBIENT-ENV-1: the code-fix child must start on a shared-library
Python, without inheriting the parent's loader variables or secrets.

First self-hosted CI run (2026-12-11): the scrubbed child env dropped
the loader path, sys.executable exited 127 (libpython not found), and
every code-fix check scored as a candidate failure.
"""
import os
import tempfile
import unittest
from unittest import mock

from athena import codefix


def _env(libdir, names, environ=None, platform="linux",
         executable="/nonexistent/bin/python", prefix="/nonexistent"):
    config = {"LIBDIR": libdir, "INSTSONAME": names[0],
              "LDLIBRARY": names[1]}
    with mock.patch.object(codefix.sys, "platform", platform), \
            mock.patch.object(codefix.sys, "executable", executable), \
            mock.patch.object(codefix.sys, "base_prefix", prefix), \
            mock.patch.object(codefix.sys, "base_exec_prefix", prefix), \
            mock.patch.object(codefix.sysconfig, "get_config_var",
                              side_effect=config.get), \
            mock.patch.dict(os.environ, environ or {"PATH": "/usr/bin"},
                            clear=True):
        return codefix._child_env()


@unittest.skipIf(os.name == "nt", "loader path is a POSIX concern")
class ChildEnv(unittest.TestCase):
    def test_interpreter_libdir_pinned_when_libpython_is_there(self):
        with tempfile.TemporaryDirectory() as d:
            open(os.path.join(d, "libpython3.11.so.1.0"), "w").close()
            env = _env(d, ("libpython3.11.so.1.0", "libpython3.11.so"))
        self.assertEqual(env["LD_LIBRARY_PATH"], d)

    def test_parent_loader_vars_and_secrets_stay_scrubbed(self):
        with tempfile.TemporaryDirectory() as d:
            open(os.path.join(d, "libpython3.11.so"), "w").close()
            env = _env(d, (None, "libpython3.11.so"), environ={
                "PATH": "/usr/bin", "LD_PRELOAD": "/tmp/evil.so",
                "LD_LIBRARY_PATH": "/tmp/evil:/usr/lib",
                "SOME_API_KEY": "canary-" + "x" * 8, "HOME": "/home/x"})
        self.assertEqual(env, {"PATH": "/usr/bin", "LC_ALL": "C",
                               "LD_LIBRARY_PATH": d})

    def test_libdir_without_libpython_is_not_pinned(self):
        with tempfile.TemporaryDirectory() as d:
            env = _env(d, ("libpython3.11.so.1.0", "libpython3.11.so"))
        self.assertNotIn("LD_LIBRARY_PATH", env)

    def test_no_libdir_no_loader_var(self):
        self.assertNotIn("LD_LIBRARY_PATH",
                         _env("", ("libpython3.11.so.1.0", None)))

    def test_relocated_install_found_beside_executable(self):
        # AMBIENT-ENV-2: baked LIBDIR from the build machine does not
        # exist on a self-hosted runner; libpython sits in ../lib.
        with tempfile.TemporaryDirectory() as d:
            os.mkdir(os.path.join(d, "bin"))
            os.mkdir(os.path.join(d, "lib"))
            open(os.path.join(d, "lib", "libpython3.11.so.1.0"), "w").close()
            env = _env("/opt/hostedtoolcache/Python/3.11.18/x64/lib",
                       ("libpython3.11.so.1.0", "libpython3.11.so"),
                       executable=os.path.join(d, "bin", "python"))
        self.assertEqual(env["LD_LIBRARY_PATH"], os.path.join(d, "lib"))

    def test_relocated_install_found_under_base_prefix(self):
        with tempfile.TemporaryDirectory() as d:
            os.mkdir(os.path.join(d, "lib"))
            open(os.path.join(d, "lib", "libpython3.11.so.1.0"), "w").close()
            env = _env("", ("libpython3.11.so.1.0", None), prefix=d)
        self.assertEqual(env["LD_LIBRARY_PATH"], os.path.join(d, "lib"))


if __name__ == "__main__":
    unittest.main()
