"""PLAY-1: pack Google Magenta's melody model and Piano Genie for the Instruments view.

Usage: python3 scripts/build-melody.py ui/assets/instruments
Downloads the published float weights and keeps one signed byte for each, with
a scale for every column. File: a little-endian length, JSON, then the bytes.
"""
import json, struct, sys, urllib.request
from pathlib import Path
import numpy as np

BASE = "https://storage.googleapis.com/magentadata/js/checkpoints/"
MODELS = {
    "melody.bin": ("music_rnn/basic_rnn", {
        "rnn/multi_rnn_cell/cell_0/basic_lstm_cell/kernel": "k0", "rnn/multi_rnn_cell/cell_0/basic_lstm_cell/bias": "b0",
        "rnn/multi_rnn_cell/cell_1/basic_lstm_cell/kernel": "k1", "rnn/multi_rnn_cell/cell_1/basic_lstm_cell/bias": "b1",
        "fully_connected/weights": "kOut", "fully_connected/biases": "bOut"}),
    "genie.bin": ("piano_genie/model/epiano/stp_iq_auto_contour_dt_166006", {
        "phero_model/decoder/rnn_input/dense/kernel": "kIn", "phero_model/decoder/rnn_input/dense/bias": "bIn",
        "phero_model/decoder/rnn/rnn/multi_rnn_cell/cell_0/lstm_cell/kernel": "k0", "phero_model/decoder/rnn/rnn/multi_rnn_cell/cell_0/lstm_cell/bias": "b0",
        "phero_model/decoder/rnn/rnn/multi_rnn_cell/cell_1/lstm_cell/kernel": "k1", "phero_model/decoder/rnn/rnn/multi_rnn_cell/cell_1/lstm_cell/bias": "b1",
        "phero_model/decoder/pitches/dense/kernel": "kOut", "phero_model/decoder/pitches/dense/bias": "bOut"}),
}

def get(url):
    with urllib.request.urlopen(url) as answer:
        return answer.read()

def load(where):
    """Every weight of a published checkpoint by name."""
    out = {}
    for group in json.loads(get(f"{BASE}{where}/weights_manifest.json")):
        data, at = b"".join(get(f"{BASE}{where}/{path}") for path in group["paths"]), 0
        for w in group["weights"]:
            if w["dtype"] != "float32" or "quantization" in w:
                raise SystemExit(f"unexpected weight {w}")
            size = int(np.prod(w["shape"]))
            out[w["name"]] = np.frombuffer(data, "<f4", size, at).reshape(w["shape"])
            at += size * 4
    return out

def pack(weights, names):
    head, body = [], b""
    for full, short in names.items():
        w = weights[full]
        if w.ndim == 1:
            head.append({"name": short, "shape": list(w.shape), "at": len(body), "type": "f4"})
            body += w.astype("<f4").tobytes()
        else:
            scale = np.maximum(np.abs(w).max(0), 1e-9) / 127
            head.append({"name": short, "shape": list(w.shape), "at": len(body), "type": "i1"})
            body += scale.astype("<f4").tobytes() + np.round(w / scale).astype("i1").tobytes()
        body += b"\0" * (-len(body) % 4)
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    return struct.pack("<I", len(text)) + text + body

if __name__ == "__main__":
    for file, (where, names) in MODELS.items():
        packed = pack(load(where), names)
        (Path(sys.argv[1]) / file).write_bytes(packed)
        print(file, len(packed))
