"""Tidy the rows of docs/PC_TEST.md after a merge.

Several people add rows at once, and git keeps both sides of that file. So a
row can stand there twice, or two rows can carry one number. This drops the
double (the later one stays) and gives the second of two equal numbers a new
one at the end of its section.

    python3 scripts/pc_test_rows.py
"""

import re
import sys
from pathlib import Path

PLAN = Path(__file__).resolve().parent.parent / "docs" / "PC_TEST.md"
ROW = re.compile(r"\| (\d+)\.(\d+) \|(.*)")


def tidy(text):
    """Return the text with every row once and every number once."""
    lines = text.split("\n")
    last = {}
    for at, line in enumerate(lines):
        row = ROW.match(line)
        if row:
            last[row[1], row[3].strip()] = at
    kept = []
    for at, line in enumerate(lines):
        row = ROW.match(line)
        if not row or last[row[1], row[3].strip()] == at:
            kept.append(line)
    top = {}
    for line in kept:
        row = ROW.match(line)
        if row:
            top[row[1]] = max(top.get(row[1], 0), int(row[2]))
    seen = set()
    for at, line in enumerate(kept):
        row = ROW.match(line)
        if not row:
            continue
        if (row[1], row[2]) in seen:
            top[row[1]] += 1
            kept[at] = f"| {row[1]}.{top[row[1]]} |{row[3]}"
        seen.add((row[1], row[2]))
    return "\n".join(kept)


def main():
    before = PLAN.read_text(encoding="utf-8")
    after = tidy(before)
    if after == before:
        print("Every row and number stands there once.")
        return 0
    PLAN.write_text(after, encoding="utf-8")
    print(f"Tidied: {len(before.splitlines()) - len(after.splitlines())} double rows dropped.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
