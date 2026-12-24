"""WIKI-FULL-1: pin the full English Wikipedia for src-tauri/packs.json.

Wikimedia publishes every article, already read out of its pages, as Parquet
files (huggingface.co/datasets/wikimedia/structured-wikipedia). About half of
each file is footnotes and records of who edited what. Athena fetches only the
stretches she reads: see src-tauri/src/wiki_cuts.rs, which must pick the same
stretches in the same order as cuts() here.

    pip install pyarrow
    python release/pin_wikipedia.py <folder for the files> [revision]

It writes the files as Athena keeps them, and prints the pack's "files".
"""
import hashlib, io, json, re, struct, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pyarrow.parquet as parquet

REPO = "wikimedia/structured-wikipedia"
FOLDER = "enwiki/data"
SPANS = (("infoboxes", "name"), ("sections", "url"))


def get(url, first=None, last=None):
    for wait in (2, 5, 15, 40, None):
        try:
            headers = {"User-Agent": "Athena-Aegis"}
            if first is not None:
                headers["Range"] = f"bytes={first}-{last}"
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60) as r:
                body = r.read()
                if first is not None and len(body) != last - first + 1:
                    raise OSError("short answer")
                return body, r
        except OSError:
            if wait is None:
                raise
            time.sleep(wait)


def cuts(meta):
    """The stretches of the file that hold what she reads, group by group."""
    names = [meta.row_group(0).column(i).path_in_schema for i in range(meta.num_columns)]
    for g in range(meta.num_row_groups):
        group = meta.row_group(g)
        for first, last in SPANS:
            a, b = group.column(names.index(first)), group.column(names.index(last))
            start = lambda c: min(x for x in (c.data_page_offset, c.dictionary_page_offset) if x)
            yield start(a), start(b) + b.total_compressed_size


def pin(path, whole, revision, out):
    url = f"https://huggingface.co/datasets/{REPO}/resolve/{revision}/{path}"
    tail, answer = get(url, whole - 8, whole - 1)
    signed = answer.url
    footer = struct.unpack("<I", tail[:4])[0] + 8
    end, _ = get(signed, whole - footer, whole - 1)
    meta = parquet.read_metadata(io.BytesIO(b"PAR1" + end))
    name = "en-%02d.wiki" % int(re.search(r"(\d+)\.parquet$", path)[1])
    digest, size = hashlib.sha256(), 0
    with open(out / name, "wb") as file, ThreadPoolExecutor(3) as pool:
        ranges = [(whole - footer, whole)] + list(cuts(meta))
        for body in [end] if not ranges[1:] else pool.map(lambda r: end if r[1] == whole else get(signed, r[0], r[1] - 1)[0], ranges):
            file.write(body)
            digest.update(body)
            size += len(body)
    print(name, size, meta.num_rows, file=sys.stderr, flush=True)
    return {"name": name, "url": url, "bytes": size, "sha256": digest.hexdigest(), "whole": whole, "footer": footer}, meta.num_rows


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    api = f"https://huggingface.co/api/datasets/{REPO}"
    revision = sys.argv[2] if len(sys.argv) > 2 else json.loads(get(api)[0])["sha"]
    listed = [f for f in json.loads(get(f"{api}/tree/{revision}/{FOLDER}?limit=1000")[0]) if f["path"].endswith(".parquet")]
    listed.sort(key=lambda f: int(re.search(r"(\d+)\.parquet$", f["path"])[1]))
    with ThreadPoolExecutor(5) as pool:
        done = list(pool.map(lambda f: pin(f["path"], f["size"], revision, out), listed))
    print(json.dumps({"articles": sum(n for _, n in done), "files": [f for f, _ in done]}, indent=1))


if __name__ == "__main__":
    main()
