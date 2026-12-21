#!/usr/bin/env python3
"""Score gate for the Developer Edition cycles (DEV-EDITION-1).

Why this exists: `python -m athena eval*` prints scores and exits 0
after successful *scoring* — a low score is not a command failure.
Sol's DEV-EDITION-1-VERIFY review (finding 2) blocked the package
for gating swaps on that exit code. This helper is the executable
gate instead: it snapshots the eval suites' scores and compares
two snapshots, failing on any regression — a lost pass, or more
failures than the baseline had. The PowerShell cycles snapshot the
active tree, snapshot the candidate, and let this comparison
decide.

Trust boundary, stated plainly (Sol, DEV-EDITION-1-REVERIFY-2):
the gate freezes the scoreboard's SHAPE (split names and case
counts, EXPECTED_SPLITS) and compares scores, but the scoring
code it invokes is the target tree's own `athena` package — the
same trust model as CI running a repo's own tests. The cycles
therefore always invoke a copy of THIS script taken from the
active, verified tree, never from the tree being judged. The rig
defends against accidental regression; `main` itself is trusted
because every commit to it passed council review.

Reviewed contract bumps (DEV-CYCLE-GATE-DEADLOCK-1): that trust
model has one sanctioned exception. A scoreboard expansion lands
on main only as a reviewed commit that updates EXPECTED_SPLITS
in the same change (e.g. PRs #87/#90/#91/#95/#100 growing the
security suites). A gate copy snapshotted from BEFORE such a
commit carries the old totals, so `check` accepts a candidate
whose totals GREW when — and only when — the candidate tree's
own committed EXPECTED_SPLITS declares exactly the totals its
suites emitted (read as data via ast.literal_eval, never
executed), the growth is add-only on every split, and no split
lost passes or gained failures. A change the candidate tree does
not declare, any shrinkage, and any lost pass remain refusals.
Deployment honesty: a rig pinned before this fix still carries
the old judge and needs one human reconcile (runbook section 5)
to land on a gate that contains it; from then on, reviewed bumps
cross unattended.

Usage:
  eval_gate.py snapshot --out scores.json [--repo PATH]
  eval_gate.py check --baseline scores.json [--repo PATH]
  eval_gate.py compare --baseline a.json --candidate b.json

Exit codes: 0 = gate passes, 1 = regression, 2 = the gate itself
could not run (a suite failed to execute, a file is unreadable).
Callers must treat anything but 0 as failure.
"""
from __future__ import annotations

import argparse
import ast
import json
import re
import subprocess
import sys
from pathlib import Path

SUITES = {
    "main": ["-m", "athena", "eval"],
    "semantic": ["-m", "athena", "eval-semantic"],
    "adversarial": ["-m", "athena", "eval-adversarial"],
    "security": ["-m", "athena", "eval-security"],
}
SCORE_LINE = re.compile(r"^([A-Za-z0-9/_-]+):\s+(\d+)/(\d+)\s+\(", re.M)

# The frozen scoring contract (Sol re-verification finding: the
# gate must not let a candidate redefine the scoreboard it is
# judged by). Exactly these splits, with exactly these totals,
# until a human updates this table in a reviewed commit. A suite
# that gains or loses cases changes a total and fails validation
# — deliberately: scoreboard changes are human-reviewed events,
# not something an unattended cycle waves through.
EXPECTED_SPLITS = {
    "main:train": 12,
    "main:holdout": 8,
    "semantic:semantic/train": 12,
    "semantic:semantic/holdout": 8,
    "adversarial:adversarial/train": 12,
    "adversarial:adversarial/holdout": 8,
    "security:security/train": 19,
    "security:security/holdout": 16,
    "security:security-output/train": 18,
    "security:security-output/holdout": 14,
}


def parse_scores(suite: str, output: str) -> dict[str, list[int]]:
    """Extract {suite:label: [passed, total]} from one suite's output.

    A label repeated inside one suite's output is a malformed
    scoreboard, not two scores — refuse it instead of letting the
    later line overwrite the earlier one.
    """
    scores: dict[str, list[int]] = {}
    for label, passed, total in SCORE_LINE.findall(output):
        key = f"{suite}:{label}"
        if key in scores:
            raise ValueError(f"duplicate score label {key} in suite {suite}")
        scores[key] = [int(passed), int(total)]
    return scores


def validate_shape(scores: dict) -> None:
    """Raise ValueError unless `scores` has the contract's split
    set and every score is a strict [passed, total] pair in range.

    Totals are NOT checked here — that is validate_snapshot's job.
    The check path validates shape first so a candidate carrying a
    reviewed contract bump can be told apart from a malformed one.
    """
    keys = set(scores)
    expected = set(EXPECTED_SPLITS)
    if keys != expected:
        raise ValueError(
            f"split set differs from the frozen contract: "
            f"missing={sorted(expected - keys)} extra={sorted(keys - expected)}")
    for key in EXPECTED_SPLITS:
        pair = scores[key]
        # Strict types (Sol, REVERIFY-4): a non-integer score must
        # surface as ValueError (exit 2, infrastructure), never as
        # a TypeError escaping the comparison as exit 1.
        if not isinstance(pair, (list, tuple)) or len(pair) != 2:
            raise ValueError(f"{key}: score is not a [passed, total] pair: {pair!r}")
        passed, seen_total = pair
        if (isinstance(passed, bool) or isinstance(seen_total, bool)
                or not isinstance(passed, int) or not isinstance(seen_total, int)):
            raise ValueError(f"{key}: non-integer score {pair!r}")
        if not (0 <= passed <= seen_total):
            raise ValueError(f"{key}: impossible score {passed}/{seen_total}")


def validate_snapshot(scores: dict) -> None:
    """Raise ValueError unless `scores` matches the frozen contract."""
    validate_shape(scores)
    for key, total in EXPECTED_SPLITS.items():
        seen_total = scores[key][1]
        if seen_total != total:
            raise ValueError(
                f"{key}: scoreboard changed ({seen_total} cases, contract says {total})")


def collect_scores(repo: Path, runner=subprocess.run) -> dict[str, list[int]]:
    """Run every suite in `repo`, merge their scores, and validate
    the snapshot's SHAPE (split set, pair types, ranges) — but not
    its totals, so the caller can judge a totals change itself.

    Raises RuntimeError if a suite cannot be executed or yields no
    scores — a gate that cannot see must fail closed (exit 2).
    """
    merged: dict[str, list[int]] = {}
    for suite, args in SUITES.items():
        try:
            proc = runner(
                [sys.executable, *args],
                cwd=repo, capture_output=True, text=True, timeout=1200,
            )
        except subprocess.TimeoutExpired:
            # A timeout is infrastructure (exit 2), never a
            # regression (Sol, REVERIFY-4).
            raise RuntimeError(f"suite {suite} timed out") from None
        if proc.returncode != 0:
            raise RuntimeError(f"suite {suite} exited {proc.returncode}")
        scores = parse_scores(suite, proc.stdout)
        if not scores:
            raise RuntimeError(f"suite {suite} produced no parseable scores")
        merged.update(scores)
    validate_shape(merged)
    return merged


def run_suites(repo: Path, runner=subprocess.run) -> dict[str, list[int]]:
    """collect_scores + the frozen-contract totals check."""
    merged = collect_scores(repo, runner=runner)
    validate_snapshot(merged)
    return merged


def load_declared_contract(repo: Path) -> dict | None:
    """The EXPECTED_SPLITS a candidate tree declares for itself,
    read from its scripts/eval_gate.py as DATA (ast.literal_eval —
    candidate code is never executed, the same static discipline
    as athena/static_subject.py). None when the file is missing,
    unparseable, or the table is not a plain literal dict."""
    try:
        tree = ast.parse((repo / "scripts" / "eval_gate.py").read_text(encoding="utf-8"))
    except (OSError, SyntaxError, ValueError):
        return None
    for node in tree.body:
        if not isinstance(node, ast.Assign):
            continue
        if any(isinstance(t, ast.Name) and t.id == "EXPECTED_SPLITS"
               for t in node.targets):
            try:
                value = ast.literal_eval(node.value)
            except (ValueError, SyntaxError):
                return None
            return value if isinstance(value, dict) else None
    return None


def bump_regressions(baseline: dict, candidate: dict) -> list[str]:
    """Regression rule for a SANCTIONED contract bump: totals may
    grow (add-only), but no split may shrink, lose passes, or gain
    failures. Split sets are identical by validate_shape."""
    problems: list[str] = []
    for key, (b_pass, b_total) in baseline.items():
        c_pass, c_total = candidate[key]
        if c_total < b_total:
            problems.append(
                f"{key}: scoreboard shrank {b_total} -> {c_total} cases")
            continue
        if c_pass < b_pass:
            problems.append(f"{key}: lost passes {b_pass} -> {c_pass}")
        if (c_total - c_pass) > (b_total - b_pass):
            problems.append(
                f"{key}: failures grew {b_total - b_pass} -> {c_total - c_pass}")
    return problems


def judge_check(baseline: dict, candidate: dict, declared: dict | None) -> list[str]:
    """The `check` verdict. Same totals as this gate's contract:
    the strict regressions() rule. Different totals: sanctioned
    only as a reviewed bump — the candidate tree's own declared
    contract must name exactly the totals its suites emitted —
    and judged by bump_regressions. Anything else raises
    ValueError (exit 2: the gate cannot certify the comparison)."""
    if all(candidate[key][1] == total for key, total in EXPECTED_SPLITS.items()):
        return regressions(baseline, candidate)
    if declared is None:
        raise ValueError(
            "scoreboard totals changed and the candidate tree declares "
            "no readable EXPECTED_SPLITS contract of its own")
    for key, total in candidate.items():
        if declared.get(key) != total[1]:
            raise ValueError(
                f"{key}: scoreboard changed ({total[1]} cases) without a "
                f"matching reviewed contract bump in the candidate tree "
                f"(its contract declares {declared.get(key)})")
    return bump_regressions(baseline, candidate)


def regressions(baseline: dict, candidate: dict) -> list[str]:
    """Human-readable regressions of candidate vs baseline.

    Snapshots taken through run_suites are already validated
    against the frozen contract, so shared keys carry identical
    totals there. Hand-built snapshots (compare mode) get the
    strict rule too: a changed total is itself a regression — a
    shrinking denominator can discard failing cases, which Sol's
    re-verification probe (9/12 -> 9/9 accepted) demonstrated.
    """
    problems: list[str] = []
    for key, (b_pass, b_total) in baseline.items():
        if key not in candidate:
            problems.append(f"{key}: missing in candidate (baseline {b_pass}/{b_total})")
            continue
        c_pass, c_total = candidate[key]
        if c_total != b_total:
            problems.append(
                f"{key}: scoreboard changed {b_total} -> {c_total} cases")
            continue
        if c_pass < b_pass:
            problems.append(f"{key}: lost passes {b_pass} -> {c_pass}")
        if (c_total - c_pass) > (b_total - b_pass):
            problems.append(
                f"{key}: failures grew {b_total - b_pass} -> {c_total - c_pass}")
    for key, (c_pass, c_total) in candidate.items():
        if key not in baseline and c_total - c_pass > 0:
            problems.append(f"{key}: new suite split has failures {c_total - c_pass}")
    return problems


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Developer Edition eval score gate")
    sub = parser.add_subparsers(dest="command", required=True)
    snap = sub.add_parser("snapshot")
    snap.add_argument("--out", type=Path, required=True)
    snap.add_argument("--repo", type=Path, default=Path.cwd())
    check = sub.add_parser("check")
    check.add_argument("--baseline", type=Path, required=True)
    check.add_argument("--repo", type=Path, default=Path.cwd())
    comp = sub.add_parser("compare")
    comp.add_argument("--baseline", type=Path, required=True)
    comp.add_argument("--candidate", type=Path, required=True)
    args = parser.parse_args(argv)

    try:
        if args.command == "snapshot":
            scores = run_suites(args.repo.resolve())
            args.out.write_text(json.dumps(scores, indent=1), encoding="utf-8")
            print(f"snapshot: {len(scores)} splits scored")
            return 0
        if args.command == "compare":
            # Hand-built snapshots keep the strict rule: both must
            # match THIS gate's frozen contract exactly.
            baseline = json.loads(args.baseline.read_text(encoding="utf-8"))
            candidate = json.loads(args.candidate.read_text(encoding="utf-8"))
            validate_snapshot(baseline)
            validate_snapshot(candidate)
            problems = regressions(baseline, candidate)
        elif args.command == "check":
            baseline = json.loads(args.baseline.read_text(encoding="utf-8"))
            validate_snapshot(baseline)
            repo = args.repo.resolve()
            candidate = collect_scores(repo)
            problems = judge_check(
                baseline, candidate, load_declared_contract(repo))
            if all(candidate[key][1] == total
                   for key, total in EXPECTED_SPLITS.items()):
                pass  # same contract: nothing further to report
            else:
                grown = [f"{key} {baseline[key][1]}->{candidate[key][1]}"
                         for key in EXPECTED_SPLITS
                         if candidate[key][1] != baseline[key][1]]
                print("eval gate: accepted reviewed contract bump "
                      f"declared by the candidate tree ({'; '.join(grown)})")
    except Exception as exc:
        # Exit 1 is reserved for a COMPLETED comparison that found
        # a regression (Sol, REVERIFY-4). Anything that prevented
        # the comparison — unreadable files, wrong types,
        # timeouts, unexpected errors — is infrastructure: exit 2.
        print(f"eval gate could not run: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 2

    if problems:
        for problem in problems:
            print(f"REGRESSION: {problem}")
        return 1
    print("eval gate: no regression vs baseline")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
