#!/usr/bin/env python3
"""Picks the chess puzzles that Athena keeps (ui/vendor/chess/puzzles.txt).

They come from the Lichess puzzle database, which is in the public domain
(CC0): https://database.lichess.org/#puzzles. Download one part of it first:

    https://huggingface.co/datasets/Lichess/chess-puzzles/resolve/main/data/train-00000-of-00003.parquet

    python3 scripts/build-chess-puzzles.py train-00000-of-00003.parquet

Each line of the result: position, moves, rating, idea, checkmate in how many
moves (0 for none), Lichess number. The first move is the other player's.
Which puzzles are picked depends only on the file, so a second run gives the
same ones. tests/chess-puzzles.test.mjs plays every one of them through.
"""
import math
import sys
from pathlib import Path

import pyarrow.compute as pc
import pyarrow.parquet as pq

OUT = Path(__file__).resolve().parent.parent / "ui/vendor/chess/puzzles.txt"
# The rarest idea a puzzle has is the one it is kept for.
IDEAS = ["smotheredMate", "backRankMate", "skewer", "trappedPiece", "promotion", "discoveredAttack", "deflection", "pin", "hangingPiece", "fork", "sacrifice", "mateIn1", "mateIn2", "mateIn3"]
LEVELS = [(0, 950), (950, 1200), (1200, 1450), (1450, 1700), (1700, 2000), (2000, 2600)]
EACH = 18


def wanted(path):
    book = pq.ParquetFile(path)
    for group in range(book.metadata.num_row_groups):
        rows = book.read_row_group(group)
        good = pc.and_(pc.and_(pc.greater_equal(rows["Popularity"], 90), pc.greater_equal(rows["NbPlays"], 1000)), pc.less_equal(rows["RatingDeviation"], 90))
        yield from rows.filter(good).to_pylist()


def main():
    shelves = {}
    for row in wanted(sys.argv[1]):
        themes, moves = set(row["Themes"]), row["Moves"].split()
        idea = next((name for name in IDEAS if name in themes), None)
        if not idea or len(moves) > 8 or "castling" in themes:
            continue
        level = next(i for i, (low, high) in enumerate(LEVELS) if low <= row["Rating"] < high or i == len(LEVELS) - 1)
        mate = next((n for n in range(1, 6) if f"mateIn{n}" in themes), 0)
        liked = row["Popularity"] + 4 * math.log10(row["NbPlays"])
        shelves.setdefault((idea, level), []).append((-liked, row["PuzzleId"], row["FEN"], "".join(moves), row["Rating"], idea, mate))
    lines = []
    for shelf in shelves.values():
        for _, number, fen, moves, rating, idea, mate in sorted(shelf)[:EACH]:
            lines.append((rating, number, f"{fen}|{moves}|{rating}|{idea}|{mate}|{number}"))
    lines.sort()
    OUT.write_text("\n".join(line for *_, line in lines) + "\n", encoding="utf-8")
    print(f"{len(lines)} puzzles, {OUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
