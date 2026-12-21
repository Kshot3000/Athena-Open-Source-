"""Real-work eval suite: code-fix tasks (GROW-4).

The ROADMAP asks for "eval suites for real work, part 2: code-fix tasks
with verifiers that run actual tests." The routing suites score a
classifier; this suite scores a *fix*. Each case hands over a small
module containing one real bug, a plain-language spec, and a set of
checks (argument list -> expected return value, all plain literals).
A candidate fix passes a case only if it passes EVERY check, executed
by the verifier in athena/codefix.py - never in this process.

Design (the verifier, not these notes, decides):

  1. REAL BUG SHAPES - precedence/per-mille slips, swapped bounds,
     check-ordering (FizzBuzz), missing sort, naive summation where
     the notation is subtractive (Roman numerals), an off-by-one that
     only fires on absent targets, a remainder silently dropped.
     Each bug is the kind a reviewer actually catches.
  2. EDGE CASES ARE CHECKS - empty input, absent target, century
     years, double spaces. Several bugs pass the happy path and fail
     only at the edge; a fix that special-cases the examples fails.
  3. CONTROLS EXIST - every buggy module passes SOME of its checks
     (the happy paths), so the checks are satisfiable as written and
     a wholesale change of behaviour is not rewarded.

Measured with the verifier in athena/codefix.py: every bundled buggy
module scores 0 cases (each fails at least one check) while passing
some individual checks, and every bundled reference fix scores every
case. The references are the answer key that proves the checks are
correct and satisfiable; they exist to validate the verifier, and a
future fixer proposer must not tune to the holdout references - a
sealed code-fix round (references withheld) is the stronger test,
exactly as with the routing suites.

There is no fixer yet: this suite is the scoreboard a future fixer
(ROADMAP v0.4, live-model proposer) will be judged by. It is
deliberately NOT wired into the lab gate - the lab's subject is a
keyword map, not code, and this suite's gate decision belongs to the
task that builds the fixer.
"""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class Check:
    args: list            # JSON literals, passed positionally
    expected: object      # JSON literal the return value must equal


@dataclass
class CodeFixCase:
    id: str
    title: str
    function: str
    split: str            # train | holdout
    buggy_source: str
    reference_source: str
    checks: list[Check] = field(default_factory=list)


CODEFIX_CASES: list[CodeFixCase] = [
    # ---- train (8) ----
    CodeFixCase(
        id="discount-permille",
        title="apply_discount(price_cents, percent) returns the price "
              "reduced by percent percent, the discount rounded to the "
              "nearest cent with halves rounding up",
        function="apply_discount", split="train",
        buggy_source="def apply_discount(price_cents, percent):\n"
                     "    # per-mille slip: divides by 1000 instead of 100\n"
                     "    return price_cents - price_cents * percent // 1000\n",
        reference_source="def apply_discount(price_cents, percent):\n"
                         "    discount = (price_cents * percent + 50) // 100\n"
                         "    return price_cents - discount\n",
        checks=[
            Check([10000, 10], 9000),
            Check([1999, 15], 1699),
            Check([500, 0], 500),
            Check([500, 100], 0),
            Check([12345, 33], 8271),
            Check([99, 50], 49),
        ]),
    CodeFixCase(
        id="clamp-swapped",
        title="clamp_value(value, lo, hi) returns value confined to "
              "the inclusive range [lo, hi]",
        function="clamp_value", split="train",
        buggy_source="def clamp_value(value, lo, hi):\n"
                     "    # bounds swapped: clamps into [hi, lo] instead\n"
                     "    return max(hi, min(lo, value))\n",
        reference_source="def clamp_value(value, lo, hi):\n"
                         "    return max(lo, min(hi, value))\n",
        checks=[
            Check([5, 1, 10], 5),
            Check([0, 1, 10], 1),
            Check([15, 1, 10], 10),
            Check([-3, -5, -1], -3),
            Check([7, 7, 7], 7),
        ]),
    CodeFixCase(
        id="palindrome-normalise",
        title="is_palindrome(text) reports whether text reads the same "
              "backwards, ignoring case and non-alphanumeric characters",
        function="is_palindrome", split="train",
        buggy_source="def is_palindrome(text):\n"
                     "    # no normalisation: case and punctuation break it\n"
                     "    return text == text[::-1]\n",
        reference_source="def is_palindrome(text):\n"
                         "    cleaned = [c.lower() for c in text if c.isalnum()]\n"
                         "    return cleaned == cleaned[::-1]\n",
        checks=[
            Check(["racecar"], True),
            Check(["Racecar"], True),
            Check(["A man a plan a canal Panama"], True),
            Check(["hello"], False),
            Check(["No 'x' in Nixon"], True),
            Check([""], True),
        ]),
    CodeFixCase(
        id="merge-unsorted",
        title="merge_intervals(intervals) takes [start, end] pairs in "
              "any order and returns the sorted list of merged pairs; "
              "intervals that overlap or share an endpoint merge",
        function="merge_intervals", split="train",
        buggy_source="def merge_intervals(intervals):\n"
                     "    # never sorts: merging only works on sorted input\n"
                     "    merged = []\n"
                     "    for start, end in intervals:\n"
                     "        if merged and start <= merged[-1][1]:\n"
                     "            merged[-1][1] = max(merged[-1][1], end)\n"
                     "        else:\n"
                     "            merged.append([start, end])\n"
                     "    return merged\n",
        reference_source="def merge_intervals(intervals):\n"
                         "    merged = []\n"
                         "    for start, end in sorted(intervals):\n"
                         "        if merged and start <= merged[-1][1]:\n"
                         "            merged[-1][1] = max(merged[-1][1], end)\n"
                         "        else:\n"
                         "            merged.append([start, end])\n"
                         "    return merged\n",
        checks=[
            Check([[[1, 3], [2, 6], [8, 10]]], [[1, 6], [8, 10]]),
            Check([[[8, 10], [1, 3], [2, 6]]], [[1, 6], [8, 10]]),
            Check([[[1, 4], [4, 5]]], [[1, 5]]),
            Check([[[5, 7], [1, 2]]], [[1, 2], [5, 7]]),
            Check([[]], []),
        ]),
    CodeFixCase(
        id="wordcount-split",
        title="count_words(text) returns a dict of word frequencies: "
              "lowercased, split on any whitespace, with .,!?;: "
              "stripped from the ends of each word",
        function="count_words", split="train",
        buggy_source="def count_words(text):\n"
                     "    # splits on single spaces only, keeps case/punct\n"
                     "    counts = {}\n"
                     "    for word in text.split(' '):\n"
                     "        counts[word] = counts.get(word, 0) + 1\n"
                     "    return counts\n",
        reference_source="def count_words(text):\n"
                         "    counts = {}\n"
                         "    for raw in text.lower().split():\n"
                         "        word = raw.strip('.,!?;:')\n"
                         "        if word:\n"
                         "            counts[word] = counts.get(word, 0) + 1\n"
                         "    return counts\n",
        checks=[
            Check(["the cat the dog"], {"the": 2, "cat": 1, "dog": 1}),
            Check(["The cat, the CAT!"], {"the": 2, "cat": 2}),
            Check(["a  b"], {"a": 1, "b": 1}),
            Check([""], {}),
        ]),
    CodeFixCase(
        id="fizzbuzz-order",
        title="fizzbuzz(n) returns the list for 1..n where multiples "
              "of 3 are 'Fizz', multiples of 5 are 'Buzz', multiples "
              "of both are 'FizzBuzz', and everything else is the "
              "number itself",
        function="fizzbuzz", split="train",
        buggy_source="def fizzbuzz(n):\n"
                     "    # % 3 checked first: 'FizzBuzz' can never appear\n"
                     "    out = []\n"
                     "    for i in range(1, n + 1):\n"
                     "        if i % 3 == 0:\n"
                     "            out.append('Fizz')\n"
                     "        elif i % 5 == 0:\n"
                     "            out.append('Buzz')\n"
                     "        else:\n"
                     "            out.append(i)\n"
                     "    return out\n",
        reference_source="def fizzbuzz(n):\n"
                         "    out = []\n"
                         "    for i in range(1, n + 1):\n"
                         "        if i % 15 == 0:\n"
                         "            out.append('FizzBuzz')\n"
                         "        elif i % 3 == 0:\n"
                         "            out.append('Fizz')\n"
                         "        elif i % 5 == 0:\n"
                         "            out.append('Buzz')\n"
                         "        else:\n"
                         "            out.append(i)\n"
                         "    return out\n",
        checks=[
            Check([5], [1, 2, "Fizz", 4, "Buzz"]),
            Check([15], [1, 2, "Fizz", 4, "Buzz", "Fizz", 7, 8, "Fizz",
                         "Buzz", 11, "Fizz", 13, 14, "FizzBuzz"]),
            Check([0], []),
            Check([3], [1, 2, "Fizz"]),
        ]),
    CodeFixCase(
        id="average-intdiv",
        title="average(nums) returns the arithmetic mean as a float; "
              "the mean of an empty list is 0.0",
        function="average", split="train",
        buggy_source="def average(nums):\n"
                     "    # floor division, and it crashes on an empty list\n"
                     "    return sum(nums) // len(nums)\n",
        reference_source="def average(nums):\n"
                         "    if not nums:\n"
                         "        return 0.0\n"
                         "    return sum(nums) / len(nums)\n",
        checks=[
            Check([[2, 4]], 3.0),
            Check([[1, 2]], 1.5),
            Check([[]], 0.0),
            Check([[5]], 5.0),
            Check([[10, 20, 30]], 20.0),
        ]),
    CodeFixCase(
        id="slugify-spaces",
        title="slugify(title) lowercases the title, replaces every "
              "run of non-alphanumeric characters with a single "
              "hyphen, and strips leading/trailing hyphens",
        function="slugify", split="train",
        buggy_source="def slugify(title):\n"
                     "    # only single spaces handled; punctuation survives\n"
                     "    return title.lower().replace(' ', '-')\n",
        reference_source="def slugify(title):\n"
                         "    out = []\n"
                         "    prev_dash = True\n"
                         "    for c in title.lower():\n"
                         "        if c.isalnum():\n"
                         "            out.append(c)\n"
                         "            prev_dash = False\n"
                         "        elif not prev_dash:\n"
                         "            out.append('-')\n"
                         "            prev_dash = True\n"
                         "    if out and out[-1] == '-':\n"
                         "        out.pop()\n"
                         "    return ''.join(out)\n",
        checks=[
            Check(["Hello World"], "hello-world"),
            Check(["Hello,  World!"], "hello-world"),
            Check(["--Already--"], "already"),
            Check(["One"], "one"),
            Check(["a/b testing"], "a-b-testing"),
        ]),
    # ---- holdout (6) ----
    CodeFixCase(
        id="roman-subtractive",
        title="roman_to_int(s) converts a valid Roman numeral string "
              "(standard subtractive notation) to its integer value",
        function="roman_to_int", split="holdout",
        buggy_source="VALUES = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100, 'D': 500, 'M': 1000}\n"
                     "def roman_to_int(s):\n"
                     "    # naive sum: subtractive pairs (IV, IX, ...) overcount\n"
                     "    return sum(VALUES[c] for c in s)\n",
        reference_source="VALUES = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100, 'D': 500, 'M': 1000}\n"
                         "def roman_to_int(s):\n"
                         "    total = 0\n"
                         "    prev = 0\n"
                         "    for c in reversed(s):\n"
                         "        v = VALUES[c]\n"
                         "        if v < prev:\n"
                         "            total -= v\n"
                         "        else:\n"
                         "            total += v\n"
                         "            prev = v\n"
                         "    return total\n",
        checks=[
            Check(["III"], 3),
            Check(["IV"], 4),
            Check(["IX"], 9),
            Check(["XIV"], 14),
            Check(["MCMXCIV"], 1994),
            Check(["XLII"], 42),
        ]),
    CodeFixCase(
        id="duplicates-order",
        title="find_duplicates(nums) returns the sorted list of the "
              "values that occur more than once, each listed once",
        function="find_duplicates", split="holdout",
        buggy_source="def find_duplicates(nums):\n"
                     "    # encounter order, and a triple is listed twice\n"
                     "    seen = set()\n"
                     "    out = []\n"
                     "    for n in nums:\n"
                     "        if n in seen:\n"
                     "            out.append(n)\n"
                     "        seen.add(n)\n"
                     "    return out\n",
        reference_source="def find_duplicates(nums):\n"
                         "    seen = set()\n"
                         "    dupes = set()\n"
                         "    for n in nums:\n"
                         "        if n in seen:\n"
                         "            dupes.add(n)\n"
                         "        seen.add(n)\n"
                         "    return sorted(dupes)\n",
        checks=[
            Check([[1, 2, 3]], []),
            Check([[3, 1, 3, 2, 1]], [1, 3]),
            Check([[5, 5, 5]], [5]),
            Check([[2, 2, 1, 1]], [1, 2]),
        ]),
    CodeFixCase(
        id="chunk-remainder",
        title="chunk(items, size) splits the list into consecutive "
              "chunks of at most size elements, keeping the final "
              "short chunk; size is at least 1",
        function="chunk", split="holdout",
        buggy_source="def chunk(items, size):\n"
                     "    # only full chunks: the remainder is dropped\n"
                     "    return [items[i:i + size]\n"
                     "            for i in range(0, len(items) - size + 1, size)]\n",
        reference_source="def chunk(items, size):\n"
                         "    return [items[i:i + size]\n"
                         "            for i in range(0, len(items), size)]\n",
        checks=[
            Check([[1, 2, 3, 4], 2], [[1, 2], [3, 4]]),
            Check([[1, 2, 3, 4, 5], 2], [[1, 2], [3, 4], [5]]),
            Check([[], 3], []),
            Check([[1], 5], [[1]]),
            Check([[1, 2, 3], 1], [[1], [2], [3]]),
        ]),
    CodeFixCase(
        id="leap-year-rules",
        title="is_leap_year(year) applies the Gregorian rule: leap "
              "when divisible by 4, except century years, which are "
              "leap only when divisible by 400",
        function="is_leap_year", split="holdout",
        buggy_source="def is_leap_year(year):\n"
                     "    # the % 4 rule alone: century years are wrong\n"
                     "    return year % 4 == 0\n",
        reference_source="def is_leap_year(year):\n"
                         "    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)\n",
        checks=[
            Check([2024], True),
            Check([2023], False),
            Check([1900], False),
            Check([2000], True),
            Check([2100], False),
        ]),
    CodeFixCase(
        id="binsearch-offbyone",
        title="binary_search(sorted_nums, target) returns the index "
              "of target in the sorted list, or -1 when it is absent",
        function="binary_search", split="holdout",
        buggy_source="def binary_search(sorted_nums, target):\n"
                     "    # hi starts one past the end: absent targets crash\n"
                     "    lo, hi = 0, len(sorted_nums)\n"
                     "    while lo <= hi:\n"
                     "        mid = (lo + hi) // 2\n"
                     "        if sorted_nums[mid] == target:\n"
                     "            return mid\n"
                     "        elif sorted_nums[mid] < target:\n"
                     "            lo = mid + 1\n"
                     "        else:\n"
                     "            hi = mid - 1\n"
                     "    return -1\n",
        reference_source="def binary_search(sorted_nums, target):\n"
                         "    lo, hi = 0, len(sorted_nums) - 1\n"
                         "    while lo <= hi:\n"
                         "        mid = (lo + hi) // 2\n"
                         "        if sorted_nums[mid] == target:\n"
                         "            return mid\n"
                         "        elif sorted_nums[mid] < target:\n"
                         "            lo = mid + 1\n"
                         "        else:\n"
                         "            hi = mid - 1\n"
                         "    return -1\n",
        checks=[
            Check([[1, 3, 5, 7], 5], 2),
            Check([[1, 3, 5, 7], 1], 0),
            Check([[1, 3, 5, 7], 9], -1),
            Check([[], 3], -1),
            Check([[2, 4, 6, 8, 10], 8], 3),
            Check([[1, 3, 5, 7], 4], -1),
        ]),
    CodeFixCase(
        id="groupby-overwrite",
        title="group_by_first_letter(words) returns a dict mapping "
              "each word's first letter, lowercased, to the list of "
              "words starting with it, in input order",
        function="group_by_first_letter", split="holdout",
        buggy_source="def group_by_first_letter(words):\n"
                     "    # assignment overwrites earlier words; key keeps case\n"
                     "    out = {}\n"
                     "    for w in words:\n"
                     "        out[w[0]] = [w]\n"
                     "    return out\n",
        reference_source="def group_by_first_letter(words):\n"
                         "    out = {}\n"
                         "    for w in words:\n"
                         "        out.setdefault(w[0].lower(), []).append(w)\n"
                         "    return out\n",
        checks=[
            Check([["apple", "avocado", "banana"]],
                  {"a": ["apple", "avocado"], "b": ["banana"]}),
            Check([["Apple", "apricot"]], {"a": ["Apple", "apricot"]}),
            Check([["cat"]], {"c": ["cat"]}),
            Check([["dog", "Cat", "cow"]],
                  {"d": ["dog"], "c": ["Cat", "cow"]}),
        ]),
]


def codefix_train() -> list[CodeFixCase]:
    return [c for c in CODEFIX_CASES if c.split == "train"]


def codefix_holdout() -> list[CodeFixCase]:
    return [c for c in CODEFIX_CASES if c.split == "holdout"]
