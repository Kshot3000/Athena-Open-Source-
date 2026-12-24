"""DICTIONARY-1: turns Open English WordNet into the small files the app reads.

    python release/build_dictionary.py <folder of the unpacked source> [ui/vendor/wordnet]

Source: https://github.com/globalwordnet/english-wordnet, tag 2026-edition. Its
folder src/yaml is read; needs PyYAML. One file holds all words that begin with
the same two letters, so looking a word up reads one small file. The proper
names (files *-name.yaml and name.*.yaml) are left out: people and places are
for Wikipedia. The output is the same bytes for the same source.
"""
import collections
import gzip
import json
import pathlib
import re
import sys

import yaml

LABELS = {
    "obscenity": "vulgar", "ethnic slur": "offensive", "disparagement": "can be insulting", "slang": "slang", "colloquialism": "informal", "archaism": "old word",
    "British English": "British", "American English": "American", "British spelling": "British spelling", "American spelling": "American spelling", "trade name": "trade name", "trademark": "trade name",
}
RUDE = {"obscenity", "ethnic slur"}
MANY = 12  # of each kind of neighbour


def shard(word):
    """The file a word is in: its first two letters. Mirrors shardOf in ui/words-book.mjs."""
    start = re.sub(r"[^a-z]", "", word.lower().replace("é", "e"))[:2]
    return start if len(start) == 2 else "0"


def read(folder):
    entries, synsets = {}, {}
    for path in sorted((folder / "src" / "yaml").glob("*.yaml")):
        if path.name == "frames.yaml" or path.name.endswith("-name.yaml") or path.name.startswith("name."):
            continue
        with path.open(encoding="utf-8") as text:
            data = yaml.load(text, yaml.CSafeLoader)
        if path.name.startswith("entries-"):
            for word, kinds in data.items():
                entries.setdefault(word, {}).update(kinds)
        else:
            synsets.update(data)
    return entries, synsets


def build(entries, synsets):
    senses = {sense["id"]: (word, sense["synset"]) for word, kinds in entries.items() for entry in kinds.values() for sense in entry["sense"]}
    weight = {word: sum(len(entry["sense"]) for entry in kinds.values()) for word, kinds in entries.items()}
    under = collections.defaultdict(list)
    alike = collections.defaultdict(list)
    for name, synset in synsets.items():
        for other in synset.get("hypernym", []):
            under[other].append(name)
        for other in synset.get("similar", []):
            alike[other].append(name)
    marks = {name: [synsets[each]["members"][0] for each in synset.get("exemplifies", []) if each in synsets] for name, synset in synsets.items()}
    rude = {name for name, all_marks in marks.items() if RUDE & set(all_marks)}
    opposites = collections.defaultdict(list)
    for word, kinds in entries.items():
        for entry in kinds.values():
            for sense in entry["sense"]:
                opposites[sense["synset"]] += [senses[each] for each in sense.get("antonym", []) if each in senses]

    def words(names, skip):
        """The members of these synsets, each once, none of them rude."""
        found = dict.fromkeys(word for name in names if name in synsets and name not in rude for word in synsets[name]["members"] if word in entries and word.lower() not in skip)
        return list(found)

    def meaning(word, sense):
        name = sense["synset"]
        synset = synsets[name]
        same = [each for each in synset["members"] if each != word and each in entries]
        skip = {word.lower(), *(each.lower() for each in same)}
        # Adjectives sit around a chief one: "blissful" is near "happy". The common ones come first.
        chief = synset.get("similar", []) if synset["partOfSpeech"] == "s" else []
        near = []
        if synset["partOfSpeech"] in "asr":
            also = [senses[each][1] for each in sense.get("also", []) if each in senses] + synset.get("also", [])
            for group in (chief, also, synset.get("similar", []) + alike[name]):
                near += sorted(words(group, skip), key=lambda each: -weight[each])
            near = list(dict.fromkeys(near))[:MANY]
        opposite = list(dict.fromkeys(senses[each][0] for each in sense.get("antonym", []) if each in senses))
        far = []
        if not opposite:
            far = list(dict.fromkeys(each for source in [name, *chief] for each, other in opposites[source] if other not in rude and each.lower() not in skip))[:3]
        wide = [synsets[each]["members"][0] for each in synset.get("hypernym", []) if each in synsets][:2]
        narrow = sorted((synsets[each]["members"][0] for each in under[name] if each not in rude), key=lambda each: (-weight.get(each, 0), " " in each, each))
        narrow = [each for each in dict.fromkeys(narrow) if each in entries and each.lower() not in skip][:MANY]
        family = list(dict.fromkeys(senses[each][0] for each in sense.get("derivation", []) if each in senses and senses[each][0].lower() != word.lower()))[:4]
        said = marks[name] + [synsets[senses[each][1] if each in senses else each]["members"][0] for each in sense.get("exemplifies", []) if (senses[each][1] if each in senses else each) in synsets]
        labels = list(dict.fromkeys(LABELS[each] for each in said if each in LABELS))
        examples = [each if isinstance(each, str) else each.get("text", "") for each in synset.get("example", [])]
        examples = sorted((each for each in examples if each), key=lambda each: not re.search(rf"\b{re.escape(word[:max(3, len(word) - 2)])}", each, re.I))[:2]
        out = {"d": synset["definition"][0], "e": examples, "s": same[:MANY], "n": near, "o": opposite[:4], "f": far, "b": [each for each in wide if each in entries], "u": narrow, "r": family, "l": labels}
        return {key: value for key, value in out.items() if value}

    files = collections.defaultdict(dict)
    forms = collections.defaultdict(set)
    for word in sorted(entries):
        parts = []
        for kind, entry in entries[word].items():
            sounds = {each.get("variety", ""): each["value"] for each in entry.get("pronunciation", [])}
            sound = sounds.get("US") or sounds.get("") or sounds.get("GB") or ""
            parts.append({"w": word, "p": kind[0], **({"i": sound} if sound else {}), "s": [meaning(word, sense) for sense in entry["sense"]]})
            for form in entry.get("form", []):
                if form.lower() != word.lower():
                    forms[form.lower()].add(word)
        # The kind of word with the most meanings comes first.
        parts.sort(key=lambda part: -len(part["s"]))
        files[shard(word)].setdefault(word.lower(), []).extend(parts)
    for form, words_of in sorted(forms.items()):
        files[shard(form)].setdefault(form, []).append({"of": sorted(words_of)})
    return files


def main():
    source, target = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else pathlib.Path(__file__).parent.parent / "ui" / "vendor" / "wordnet")
    entries, synsets = read(source)
    files = build(entries, synsets)
    target.mkdir(parents=True, exist_ok=True)
    for old in target.glob("*.bin"):
        old.unlink()
    total = 0
    for name, words in sorted(files.items()):
        plain = json.dumps(words, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode()
        packed = gzip.compress(plain, 9, mtime=0)
        total += len(packed)
        (target / f"{name}.bin").write_bytes(packed)
    book = {"edition": "2026", "words": sum(1 for words in files.values() for parts in words.values() if "w" in parts[0]), "files": sorted(files)}
    (target / "book.json").write_text(json.dumps(book, separators=(",", ":")) + "\n", encoding="utf-8")
    (target / "LICENSE.txt").write_text((source / "WNDB_License.txt").read_text(encoding="utf-8").rstrip() + "\n\n" + (source / "LICENSE.md").read_text(encoding="utf-8"), encoding="utf-8")
    print(f"{book['words']} words in {len(files)} files, {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
