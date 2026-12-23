#!/usr/bin/env python3
"""NAMES-1: how Athena says words her voice's dictionary does not have.

Makes two files for src-tauri/voice/ from two dictionaries:
  names.txt.gz    words and names from the CMU Pronouncing Dictionary that the
                  voice's own dictionaries lack, in the voice's own signs
  letters.bin.gz  a model that reads any other word from its letters, learned
                  from the voice's British dictionary and the names above

  python3 scripts/build-pronunciation.py --voice DIR --cmudict cmudict.dict
  add --measure to hold words back and report how many are read right

DIR holds lexicon-gb-en.txt and lexicon-us-en.txt of kokoro-multi-lang-v1_0.
cmudict.dict is https://github.com/cmusphinx/cmudict (BSD-2-Clause).
Pure standard library; under a minute.
"""
import argparse, gzip, math, random, struct
from collections import Counter, defaultdict
from pathlib import Path

ORDER = 6
VOWELS = set("AIOQWYaiuæɑɒɔəɛɜɪʊʌᵊᵻ")
MODEL = {"AE": "a", "AW": "W", "AY": "I", "EH": "ɛ", "EY": "A", "IH": "ɪ", "OW": "Q", "OY": "Y", "UH": "ʊ", "UW": "uː",
         "CH": "ʧ", "DH": "ð", "G": "ɡ", "HH": "h", "JH": "ʤ", "NG": "ŋ", "R": "ɹ", "SH": "ʃ", "TH": "θ", "Y": "j", "ZH": "ʒ"}


# ── Dictionaries ─────────────────────────────────────────────────
def voice_words(path):
    words = {}
    for line in open(path, encoding="utf-8"):
        word, *signs = line.split()
        words.setdefault(word.lower(), "".join(signs))
    return words


def cmu_words(path):
    words = {}
    for line in open(path, encoding="utf-8"):
        word, *signs = line.split("#")[0].split()
        if "(" not in word:
            words[word] = signs
    return words


def units(signs):
    """Split a sounds string into single sounds, stress kept on its vowel."""
    out, mark = [], ""
    for c in signs:
        if c in "ˈˌ":
            mark = c
        elif c == "ː" and out:
            out[-1] += c
        else:
            out.append(mark + c)
            mark = ""
    return out


# ── Lining letters up with sounds ────────────────────────────────
def align_costs(pairs, rounds=5, most=2):
    """EM over alignments where each letter makes 0 to `most` sounds."""
    prob = None
    for _ in range(rounds):
        count = defaultdict(float)
        for word, sounds in pairs:
            n, m = len(word), len(sounds)
            if m > most * n:
                continue
            def p(i, j, k):
                if prob is None:
                    return (0.3, 1.0, 0.03)[k]
                return prob.get((word[i], tuple(sounds[j:j + k])), 1e-7)
            ahead = [[0.0] * (m + 1) for _ in range(n + 1)]
            ahead[0][0] = 1.0
            for i in range(n):
                for j in range(m + 1):
                    if ahead[i][j]:
                        for k in range(min(most, m - j) + 1):
                            ahead[i + 1][j + k] += ahead[i][j] * p(i, j, k)
            total = ahead[n][m]
            if not total:
                continue
            back = [[0.0] * (m + 1) for _ in range(n + 1)]
            back[n][m] = 1.0
            for i in range(n - 1, -1, -1):
                for j in range(m + 1):
                    for k in range(min(most, m - j) + 1):
                        if back[i + 1][j + k]:
                            v = p(i, j, k) * back[i + 1][j + k]
                            back[i][j] += v
                            if ahead[i][j]:
                                count[word[i], tuple(sounds[j:j + k])] += ahead[i][j] * v / total
        sums = defaultdict(float)
        for (letter, _), c in count.items():
            sums[letter] += c
        prob = {key: c / sums[key[0]] for key, c in count.items() if c > 1e-4}
    return {key: -math.log(p) for key, p in prob.items()}


def align(word, sounds, costs, most=2):
    n, m = len(word), len(sounds)
    best = {0: (0.0, ())}
    for i in range(n):
        step = {}
        for j, (cost, path) in best.items():
            for k in range(min(most, m - j) + 1):
                chunk = tuple(sounds[j:j + k])
                c = costs.get((word[i], chunk))
                if c is not None and (j + k not in step or cost + c < step[j + k][0]):
                    step[j + k] = (cost + c, path + (chunk,))
        best = step
    return best[m] if m in best else (99.0 * n, None)


# ── American dictionary signs to her British ones ────────────────
def british(word, arpa, costs):
    """Drops the r she would not say; picks o and a sounds by the letter."""
    _, path = align(word, arpa, costs)
    if path is None:
        return None
    letter_of = [(i, s) for i, chunk in enumerate(path) for s in chunk]
    out = []
    for at, (i, sound) in enumerate(letter_of):
        base, stress = (sound[:-1], sound[-1]) if sound[-1].isdigit() else (sound, "")
        after = letter_of[at + 1][1] if at + 1 < len(letter_of) else ""
        before = letter_of[at - 1][1] if at else ""
        later = letter_of[at + 2][1] if at + 2 < len(letter_of) else ""
        open_after, r_after = after[-1:].isdigit(), after == "R"
        mark = {"1": "ˈ", "2": "ˌ"}.get(stress, "")
        letters = word[i:i + 2]
        if base == "R":
            if open_after:
                out.append("ɹ")
            continue
        if base == "ER":
            out.append(mark + ("ə" if stress == "0" else "ɜː") + ("ɹ" if open_after else ""))
            continue
        if base == "AH":
            if stress == "0":
                quiet = after == "L" and not later[-1:].isdigit() or after == "N" and before in ("T", "D", "S", "Z") and not later[-1:].isdigit()
                out.append("ᵊ" if quiet else "ə")
            else:
                out.append(mark + "ʌ")
        elif base == "AA":
            out.append(mark + ("ɑː" if r_after or letters[0] != "o" else "ɒ"))
        elif base == "AO":
            out.append(mark + ("ɒ" if not r_after and letters[0] == "o" and letters not in ("ou", "oa") else "ɔː"))
        elif base == "IY":
            if r_after:
                out.append(mark + "ɪə")
            else:
                out.append(mark + ("i" if stress == "0" else "iː"))
        elif r_after and base == "EH" and later[-1:].isdigit() and (letters[0] == "e" or word[i:i + 3] == "arr"):
            out.append(mark + letters[0].replace("e", "ɛ"))  # Jerry, Barry
        elif r_after and base in ("EH", "IH", "UH"):
            out.append(mark + {"EH": "ɛː", "IH": "ɪə" if not later[-1:].isdigit() else "ɪ", "UH": "ʊə"}[base])
        else:
            out.append(mark + MODEL.get(base, base.lower()))
    return "".join(out)


# ── The letter model: which sound each letter makes, given the last few ──
class Model:
    def __init__(self, rows, order=ORDER, keep=3):
        """rows: (weight, [(letter, chunk)…]). Interpolated Kneser-Ney."""
        names = Counter(pair for weight, row in rows for pair in row)
        self.pairs = [("", ())] + [p for p, c in names.most_common() if c >= 3]
        ids = {p: i + 1 for i, p in enumerate(self.pairs)}
        self.start = self.end = 1
        grams = [Counter() for _ in range(order + 1)]
        for weight, row in rows:
            if any(p not in ids for p in row):
                continue
            seq = (self.start,) + tuple(ids[p] for p in row) + (self.end,)
            for n in range(1, order + 1):
                for i in range(len(seq) - n + 1):
                    grams[n][seq[i:i + n]] += weight
        # Kneser-Ney: below the top order, count the different words before.
        counts = [None] * (order + 1)
        counts[order] = grams[order]
        for n in range(order - 1, 0, -1):
            c = Counter(g[1:] for g in grams[n + 1])
            for g, v in grams[n].items():
                if g[0] == self.start:
                    c[g] = v
            counts[n] = c
        self.prob, self.back = {}, {}
        lower = {(): 1.0 / (len(self.pairs) + 1)}
        for n in range(1, order + 1):
            c = {g: v for g, v in counts[n].items() if n < 4 or grams[n][g] >= keep}
            once = sum(1 for v in c.values() if v == 1) or 1
            twice = sum(1 for v in c.values() if v == 2) or 1
            cut = min(max(once / (once + 2 * twice), 0.4), 0.9)
            total, kinds = defaultdict(float), Counter()
            for g, v in counts[n].items():
                total[g[:-1]] += v
            held = defaultdict(float)
            for g, v in c.items():
                held[g[:-1]] += max(v - cut, 0) / total[g[:-1]]
            now = {}
            for ctx in held:
                self.back[ctx] = max(1.0 - held[ctx], 1e-6)
            for g, v in c.items():
                now[g] = max(v - cut, 0) / total[g[:-1]] + self.back[g[:-1]] * self.p(g[1:], lower)
            self.prob.update(now)
            lower = now
        self.order = order

    def p(self, gram, _=None):
        scale = 1.0
        while gram:
            if gram in self.prob:
                return scale * self.prob[gram]
            scale *= self.back.get(gram[:-1], 1.0)
            gram = gram[1:]
        return scale * 1e-4

    def tidy(self):
        """Contexts nobody continues from carry no weight worth storing."""
        ctx = {g[:-1] for g in self.prob}
        self.back = {g: v for g, v in self.back.items() if g in ctx}

    def pack(self):
        """Little-endian: pairs, then the tree level by level. Each branch is
        u16 pair, u8 probability, u8 back-off, u16 number of children."""
        out = [b"ATHL", struct.pack("<HH", len(self.pairs), self.order)]
        for letter, chunk in self.pairs:
            text = (letter + "\t" + "".join(chunk)).encode()
            out.append(struct.pack("<B", len(text)) + text)
        squash = lambda p: min(255, max(0, round(-math.log(p) * 16)))
        level = [()]
        children = defaultdict(list)
        for g in self.prob:
            children[g[:-1]].append(g)
        for _ in range(self.order):
            nxt = [g for parent in level for g in sorted(children.get(parent, []))]
            out.append(struct.pack("<I", len(nxt)))
            cols = [[g[-1] for g in nxt], [squash(self.prob[g]) for g in nxt],
                    [squash(self.back.get(g, 1.0)) for g in nxt], [len(children.get(g, [])) for g in nxt]]
            for col, kind in zip(cols, "HBBH"):
                out.append(struct.pack(f"<{len(col)}{kind}", *col))
            level = nxt
        return b"".join(out)

    def read(self, word, beam=24):
        by_letter = getattr(self, "by_letter", None)
        if by_letter is None:
            by_letter = self.by_letter = defaultdict(list)
            for i, (letter, chunk) in enumerate(self.pairs[1:], 2):
                by_letter[letter].append((i, sum("ˈ" in s for s in chunk)))
        states = [(0.0, (self.start,), 0)]
        for letter in word:
            step = [(cost - math.log(self.p(path[-(self.order - 1):] + (i,))), path + (i,), main + first)
                    for cost, path, main in states for i, first in by_letter[letter] if main + first <= 1]
            states = sorted(step)[:beam]
        best = min(((c - math.log(self.p(p[-(self.order - 1):] + (self.end,))) + (0 if main else 6), p)
                    for c, p, main in states), default=None)
        return best and "".join("".join(self.pairs[i - 1][1]) for i in best[1][1:])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", type=Path, required=True)
    ap.add_argument("--cmudict", type=Path, required=True)
    ap.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "src-tauri/voice")
    ap.add_argument("--measure", action="store_true")
    args = ap.parse_args()
    rng = random.Random(1)

    gb, us = voice_words(args.voice / "lexicon-gb-en.txt"), voice_words(args.voice / "lexicon-us-en.txt")
    cmu = {w: s for w, s in cmu_words(args.cmudict).items() if w.isalpha() and w.isascii() and len(w) > 1}
    costs = align_costs(rng.sample(sorted(cmu.items()), 12000))
    turned = {w: british(w, s, costs) for w, s in cmu.items()}
    turned = {w: s for w, s in turned.items() if s}

    # The names file: what neither dictionary has, less what an ending explains.
    def has_base(w):
        # "evans" is "evan" and a z; "lucas" is not "luca" and a z.
        base = turned.get(w[:-1], "")
        return w.endswith("s") and base and turned[w] == base + ("s" if base[-1] in "ptkfθ" else "z")
    # "gps" and "tv" have no vowel: the app spells those itself.
    sayable = lambda w: set(w) & set("aeiouy") or w in ("jr", "sr", "msgr", "mssrs")
    names = {w: s for w, s in turned.items() if sayable(w) and w not in gb and w not in us and not has_base(w)}

    learn = {w: units(s) for w, s in {**names, **{w: s for w, s in gb.items() if w.isascii() and w.isalpha() and len(w) > 1}}.items()}
    test = []
    if args.measure:
        test = rng.sample([w for w in names if len(w) > 3], 800) + rng.sample([w for w in gb if w in learn and len(w) > 3], 400)
        for w in test:
            learn.pop(w)
    line_up = align_costs(rng.sample(sorted(learn.items()), 15000))
    rows = []
    for w, s in learn.items():
        cost, path = align(w, s, line_up)
        # Abbreviations and oddities ("etc", "mr") would teach nonsense.
        if path and cost / len(w) < 3.5:
            rows.append((2 if w in names else 1, list(zip(w, path))))
    model = Model(rows)
    model.tidy()
    print(f"{len(names)} names, learned from {len(rows)} of {len(learn)} words, {len(model.prob)} branches")

    if args.measure:
        plain = lambda s: s.replace("ˈ", "").replace("ˌ", "").replace("ː", "").replace("ᵊ", "ə").replace("i", "ɪ")
        for label, part in (("names", test[:800]), ("words", test[800:])):
            said = [(w, "".join(names.get(w) or gb[w]), model.read(w)) for w in part]
            exact = sum(a == b for _, a, b in said)
            close = sum(plain(a) == plain(b or "") for _, a, b in said)
            print(f"held-back {label}: {exact}/{len(said)} exactly right, {close}/{len(said)} right but for stress and vowel length")
            for w, a, b in said[:14]:
                print(f"   {w:16} {a:18} {b}")
        return
    pack = lambda data: gzip.compress(data, 9, mtime=0)
    lines = "".join(f"{w} {s}\n" for w, s in sorted(names.items()))
    for name, data in (("names.txt.gz", lines.encode()), ("letters.bin.gz", model.pack())):
        (args.out / name).write_bytes(pack(data))
        print(name, len(data), "bytes,", (args.out / name).stat().st_size, "packed")


if __name__ == "__main__":
    main()
