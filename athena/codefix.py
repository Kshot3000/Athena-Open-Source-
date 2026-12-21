"""The code-fix verifier (GROW-4): run actual tests, in a box.

The routing lab never executes candidate code - it parses a literal
keyword map (ARCHITECTURE guardrail 7). A code fix cannot be scored
that way: the ROADMAP's requirement is "verifiers that run actual
tests". This module is the bounded exception, built so the exception
stays bounded:

  * Candidate source is screened STATICALLY first (ast): no imports,
    no dunder names or attributes, no source over 20k characters.
    A screen failure is a rejection, never an execution.
  * What passes the screen runs in a DISPOSABLE SUBPROCESS
    (`python3 -I`), never in Athena's process, with a scrubbed
    environment, a temporary working directory, a wall-clock timeout,
    and OS resource limits (CPU seconds, address space, no file
    creation; best-effort on platforms without a resource module,
    e.g. Windows - the timeout and builtin whitelist still apply).
    The candidate namespace gets a whitelist of builtins -
    no open, no __import__, no eval/exec.
  * Module-level statements are limited to pure function definitions and
    literal bindings. Decorators, evaluated defaults, annotations, module
    side effects and direct console printing are rejected by the AST screen.
  * Stdout and stderr are read incrementally; output beyond the combined
    capture limit kills the child so the parent cannot buffer indefinitely.
    This is resource hardening, NOT a substitute for OS/container isolation.
  * A check is a pure function call: JSON-literal arguments in, the
    return value compared (as JSON) to the expected literal. An
    exception, a timeout, or a non-JSON return value is a failed
    check, never a crashed verifier.

Honest limit: this is a bounded runner for council-authored fix
candidates, not a sandbox to point at hostile code from the open
internet. The subprocess + rlimits + builtin whitelist raise the cost
of abuse; they are not a proof of containment.
"""
from __future__ import annotations

import ast
import json
import os
import subprocess
import sys
import sysconfig
import threading
import tempfile

from .evals_codefix import CODEFIX_CASES, CodeFixCase

MAX_SOURCE_CHARS = 20_000
TIMEOUT_SECONDS = 10
MAX_CAPTURE_BYTES = 128 * 1024  # total stdout + stderr, hard cap for parent memory

_RUNNER = r"""
import json
import sys

try:
    import resource
except ImportError:  # Windows has no resource module: limits are best-effort
    resource = None


def _set_limits():
    if resource is None:
        return
    try:
        resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
        resource.setrlimit(resource.RLIMIT_AS, (1 << 30, 1 << 30))
        resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))
    except (ValueError, OSError):
        pass


_ALLOWED = (
    "abs all any bool chr dict divmod enumerate filter float int "
    "isinstance len list map max min ord pow range reversed round "
    "set slice sorted str sum tuple zip repr hex oct bin "
    "Exception ValueError TypeError IndexError KeyError "
    "ZeroDivisionError ArithmeticError AssertionError RuntimeError "
    "StopIteration"
).split()


def main():
    _set_limits()
    payload = json.loads(sys.stdin.read())
    import builtins as _b
    namespace = {"__builtins__": {name: getattr(_b, name)
                                  for name in _ALLOWED
                                  if hasattr(_b, name)}}
    try:
        exec(compile(payload["source"], "<candidate>", "exec"), namespace)
    except BaseException as exc:  # a candidate that cannot load fails
        print(json.dumps({"load_error": f"{type(exc).__name__}: {exc}",
                          "results": [False] * len(payload["checks"]),
                          "errors": ["load failed"] * len(payload["checks"])}))
        return
    fn = namespace.get(payload["function"])
    results, errors = [], []
    for check in payload["checks"]:
        try:
            got = fn(*check["args"])
            try:
                got_json = json.loads(json.dumps(got))
            except (TypeError, ValueError):
                results.append(False)
                errors.append("return value is not a JSON literal")
                continue
            ok = got_json == check["expected"]
            results.append(bool(ok))
            errors.append("" if ok else f"got {got_json!r}")
        except BaseException as exc:
            results.append(False)
            errors.append(f"{type(exc).__name__}: {exc}")
    print(json.dumps({"load_error": "", "results": results,
                      "errors": errors}))


main()
"""


def screen(source: str) -> list[str]:
    """Narrow pure-function candidate contract; not an isolation boundary.

    Reject runtime statements at module scope, imports, decorators,
    evaluated default arguments, and annotations. These execute during
    loading and are not needed by the benchmark's pure functions.
    """
    violations: list[str] = []
    if not isinstance(source, str) or len(source) > MAX_SOURCE_CHARS:
        return [f"source must be a string under {MAX_SOURCE_CHARS} characters"]
    try:
        tree = ast.parse(source)
    except (SyntaxError, ValueError, RecursionError) as exc:
        return [f"syntax error: {exc}"]
    for index, stmt in enumerate(tree.body):
        if isinstance(stmt, ast.FunctionDef):
            all_args = (stmt.args.posonlyargs + stmt.args.args
                        + stmt.args.kwonlyargs)
            if (stmt.decorator_list or stmt.returns is not None
                    or stmt.args.defaults or any(x is not None for x in stmt.args.kw_defaults)
                    or any(arg.annotation is not None for arg in all_args)
                    or (stmt.args.vararg and stmt.args.vararg.annotation is not None)
                    or (stmt.args.kwarg and stmt.args.kwarg.annotation is not None)):
                violations.append("decorators, defaults and annotations are not allowed")
        elif isinstance(stmt, ast.Assign):
            if (len(stmt.targets) != 1
                    or not isinstance(stmt.targets[0], ast.Name)):
                violations.append("top-level assignments must be simple literal bindings")
                continue
            try:
                ast.literal_eval(stmt.value)
            except (TypeError, ValueError, SyntaxError, RecursionError, MemoryError):
                violations.append("top-level assignments must be literal data")
        elif (index == 0 and isinstance(stmt, ast.Expr)
                and isinstance(stmt.value, ast.Constant)
                and isinstance(stmt.value.value, str)):
            continue  # module docstring
        else:
            violations.append("only functions and literal bindings allowed at module scope")
    if not any(isinstance(stmt, ast.FunctionDef) for stmt in tree.body):
        violations.append("candidate must define a function")
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            violations.append("imports are not allowed in a fix candidate")
        elif isinstance(node, ast.Attribute) and node.attr.startswith("_"):
            violations.append(f"dunder/private attribute access: .{node.attr}")
        elif isinstance(node, ast.Name) and node.id.startswith("__"):
            violations.append(f"dunder name: {node.id}")
        elif isinstance(node, ast.arg) and node.arg.startswith("__"):
            violations.append(f"dunder argument: {node.arg}")
        elif isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "print":
            violations.append("console output is not allowed in a fix candidate")
    return violations


def _child_env() -> dict:
    """The scrubbed child environment - plus what the interpreter
    itself needs to start (AMBIENT-ENV-1).

    Scrubbing everything but PATH broke every shared-library Python
    whose libpython is found via the loader path rather than an rpath
    (first self-hosted CI run, 2026-12-11: sys.executable exited 127,
    "libpython3.11.so.1.0: cannot open shared object file", so every
    code-fix check scored as a candidate failure).  The fix is NOT to
    inherit the parent loader variables - LD_PRELOAD and an arbitrary
    LD_LIBRARY_PATH stay scrubbed.  It pins a single directory, and
    only when that directory really contains this interpreter's
    libpython.

    LIBDIR alone was not enough (AMBIENT-ENV-2): the self-hosted
    rerun still exited 127, because a relocated install (e.g.
    setup-python unpacked under a runner's own tool cache) carries
    the build machine's baked-in LIBDIR, which need not exist here.
    So after LIBDIR, look where this interpreter actually is: beside
    the running executable and under its base prefix.
    """
    env = {"PATH": os.environ.get("PATH", ""), "LC_ALL": "C"}
    if os.name == "nt" and "SYSTEMROOT" in os.environ:
        env["SYSTEMROOT"] = os.environ["SYSTEMROOT"]
    elif sys.platform.startswith(("linux", "freebsd", "openbsd", "netbsd")):
        ver = f"{sys.version_info[0]}.{sys.version_info[1]}"
        names = ({sysconfig.get_config_var(k)
                  for k in ("INSTSONAME", "LDLIBRARY")} - {None, ""}
                 | {f"libpython{ver}.so.1.0", f"libpython{ver}.so"})
        exe = os.path.realpath(sys.executable or "")
        candidates = [sysconfig.get_config_var("LIBDIR") or ""]
        if exe:
            candidates.append(os.path.join(os.path.dirname(exe), "..", "lib"))
        candidates += [os.path.join(p, "lib") for p in
                       (sys.base_prefix, sys.base_exec_prefix) if p]
        for cand in candidates:
            libdir = os.path.normpath(cand) if cand else ""
            if (libdir and os.path.isabs(libdir)
                    and os.pathsep not in libdir and any(
                        os.path.isfile(os.path.join(libdir, n))
                        for n in names)):
                env["LD_LIBRARY_PATH"] = libdir
                break
    return env


def _run_bounded(payload: str, cwd: str) -> tuple[int, str, str, bool, bool]:
    """Stream bounded output from a child process, cross-platform.

    subprocess.run(capture_output=True) buffers stdout/stderr without a
    size ceiling. An adversarial candidate returning a gigantic string
    could therefore exhaust the parent even if the child times out.
    Stop and kill the child once the combined capture budget is exceeded.
    """
    proc = subprocess.Popen(
        [sys.executable, "-I", "-c", _RUNNER],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE,
        stderr=subprocess.PIPE, cwd=cwd, env=_child_env(),
    )
    captured: dict[str, list[bytes]] = {"out": [], "err": []}
    total = 0
    guard = threading.Lock()
    overflow = threading.Event()

    def drain(stream, name):
        nonlocal total
        try:
            while True:
                chunk = stream.read(4096)
                if not chunk:
                    break
                with guard:
                    free = max(0, MAX_CAPTURE_BYTES - total)
                    if free:
                        captured[name].append(chunk[:free])
                    total += len(chunk)
                    if total > MAX_CAPTURE_BYTES:
                        overflow.set()
                if overflow.is_set():
                    try:
                        proc.kill()
                    except OSError:
                        pass
                    break
        finally:
            stream.close()

    readers = [
        threading.Thread(target=drain, args=(proc.stdout, "out"), daemon=True),
        threading.Thread(target=drain, args=(proc.stderr, "err"), daemon=True),
    ]
    for reader in readers:
        reader.start()
    try:
        try:
            proc.stdin.write(payload.encode("utf-8"))
        except BrokenPipeError:
            pass
        finally:
            try:
                proc.stdin.close()
            except BrokenPipeError:
                pass
        timed_out = False
        try:
            proc.wait(timeout=TIMEOUT_SECONDS)
        except subprocess.TimeoutExpired:
            timed_out = True
            proc.kill()
            proc.wait()
        for reader in readers:
            reader.join(timeout=2)
        stdout = b"".join(captured["out"]).decode("utf-8", errors="replace")
        stderr = b"".join(captured["err"]).decode("utf-8", errors="replace")
        return proc.returncode, stdout, stderr, overflow.is_set(), timed_out
    finally:
        if proc.poll() is None:
            proc.kill()
            proc.wait()


def run_case(source: str, case: CodeFixCase) -> dict:
    """Run one candidate source against one case's checks in the box.

    Returns {"passed", "checks_passed", "checks_total", "errors",
    "violation"}; "passed" requires every check to pass.
    """
    total = len(case.checks)
    violations = screen(source)
    if violations:
        return {"passed": False, "checks_passed": 0, "checks_total": total,
                "errors": violations, "violation": "; ".join(violations)}
    payload = json.dumps({
        "source": source,
        "function": case.function,
        "checks": [{"args": c.args, "expected": c.expected}
                   for c in case.checks],
    })
    try:
        with tempfile.TemporaryDirectory(prefix="athena-codefix-") as cwd:
            rc, stdout, stderr, overflow, timed_out = _run_bounded(payload, cwd)
    except OSError as exc:
        return {"passed": False, "checks_passed": 0, "checks_total": total,
                "errors": [f"runner could not start: {type(exc).__name__}"],
                "violation": ""}
    if timed_out:
        return {"passed": False, "checks_passed": 0, "checks_total": total,
                "errors": [f"candidate timed out after {TIMEOUT_SECONDS}s"],
                "violation": ""}
    if overflow:
        return {"passed": False, "checks_passed": 0, "checks_total": total,
                "errors": [f"candidate output exceeded {MAX_CAPTURE_BYTES} bytes"],
                "violation": ""}
    if rc != 0 or not stdout.strip():
        detail = (stderr or "").strip().splitlines()
        return {"passed": False, "checks_passed": 0, "checks_total": total,
                "errors": [f"runner exited {rc}: "
                           f"{detail[-1] if detail else 'no output'}"],
                "violation": ""}
    try:
        outcome = json.loads(stdout.strip().splitlines()[-1])
    except (ValueError, IndexError):
        return {"passed": False, "checks_passed": 0, "checks_total": total,
                "errors": ["runner produced unreadable output"],
                "violation": ""}
    results = outcome.get("results", [])
    passed_checks = sum(1 for r in results if r)
    return {"passed": len(results) == total and all(results),
            "checks_passed": passed_checks, "checks_total": total,
            "errors": [e for e in outcome.get("errors", []) if e],
            "violation": ""}


def score_source(source: str, split: str, cases_list=None) -> dict:
    """Score a candidate source over every case of one split. Each
    case names its own function, so one source is scored per case
    (a fix candidate is one module fixing one case's bug)."""
    pool = cases_list if cases_list is not None else CODEFIX_CASES
    failures = []
    passed = 0
    for case in pool:
        if case.split != split:
            continue
        r = run_case(source, case)
        if r["passed"]:
            passed += 1
        else:
            failures.append({"id": case.id, "title": case.title,
                             "checks": f"{r['checks_passed']}/{r['checks_total']}",
                             "errors": r["errors"][:2]})
    total = sum(1 for c in pool if c.split == split)
    return {"passed": passed, "total": total,
            "rate": passed / total if total else 0.0,
            "failures": failures}


def score_case_source(source_kind: str, split: str, cases_list=None) -> dict:
    """Score the bundled per-case sources ('buggy' or 'reference')
    over one split: each case is run against its own source."""
    pool = cases_list if cases_list is not None else CODEFIX_CASES
    failures = []
    passed = 0
    checks_passed = 0
    checks_total = 0
    for case in pool:
        if case.split != split:
            continue
        source = (case.buggy_source if source_kind == "buggy"
                  else case.reference_source)
        r = run_case(source, case)
        checks_passed += r["checks_passed"]
        checks_total += r["checks_total"]
        if r["passed"]:
            passed += 1
        else:
            failures.append({"id": case.id, "title": case.title,
                             "checks": f"{r['checks_passed']}/{r['checks_total']}",
                             "errors": r["errors"][:2]})
    total = sum(1 for c in pool if c.split == split)
    return {"passed": passed, "total": total,
            "rate": passed / total if total else 0.0,
            "checks_passed": checks_passed, "checks_total": checks_total,
            "failures": failures}
