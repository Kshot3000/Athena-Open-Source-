"""HANDS-FREE-1: the app's real speech models behind a local web address, so a
browser test can use them. For tests on this machine only.

    python3 speech_server.py KOKORO_DIR HEARING_DIR [PORT]

Needs `pip install sherpa-onnx numpy`. The wake word files and settings are the
ones the app ships (src-tauri/voice/wake). Sound is 16 kHz mono 16-bit PCM.
"""
import io
import json
import re
import sys
import threading
import urllib.parse
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np
import sherpa_onnx

RATE = 16000
kokoro, hearing = Path(sys.argv[1]), Path(sys.argv[2])
wake = Path(__file__).resolve().parents[1] / "src-tauri/voice/wake"
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
    kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
        model=str(kokoro / "model.onnx"), voices=str(kokoro / "voices.bin"), tokens=str(kokoro / "tokens.txt"),
        data_dir=str(kokoro / "espeak-ng-data"), lexicon=str(kokoro / "lexicon-us-en.txt")), num_threads=2)))
whisper = sherpa_onnx.OfflineRecognizer.from_whisper(
    encoder=str(hearing / "base.en-encoder.int8.onnx"), decoder=str(hearing / "base.en-decoder.int8.onnx"),
    tokens=str(hearing / "base.en-tokens.txt"), num_threads=2)
spotter = sherpa_onnx.KeywordSpotter(
    tokens=str(wake / "tokens.txt"), encoder=str(wake / "encoder.int8.onnx"), decoder=str(wake / "decoder.onnx"),
    joiner=str(wake / "joiner.int8.onnx"), keywords_file=str(wake / "keywords.txt"), num_threads=1)
close_calls = "/".join((wake / "close-calls.txt").read_text().splitlines())
# Each engine has its own lock, as in the app.
locks, streams = {path: threading.Lock() for path in ("/speak", "/wake", "/hear")}, None


def speak(text, voice):
    audio = tts.generate(text, sid=voice)
    sound = np.array(audio.samples, np.float32)
    at = np.linspace(0, len(sound) - 1, int(len(sound) * RATE / audio.sample_rate))
    out = io.BytesIO()
    with wave.open(out, "wb") as f:
        f.setnchannels(1), f.setsampwidth(2), f.setframerate(RATE)
        f.writeframes((np.interp(at, np.arange(len(sound)), sound).clip(-1, 1) * 32767).astype("<i2").tobytes())
    return out.getvalue()


def listen(sound):
    """As in src-tauri/src/wake_word.rs: her name in one pass, near misses in another."""
    heard = None
    for stream, answer in zip(streams, ("maybe", "sure")):
        stream.accept_waveform(RATE, sound)
        while spotter.is_ready(stream):
            spotter.decode_stream(stream)
            if spotter.get_result(stream):
                heard = answer
                spotter.reset_stream(stream)
    return heard


def decode(sound):
    work = whisper.create_stream()
    work.accept_waveform(RATE, sound)
    whisper.decode_stream(work)
    return work.result.text.strip()


def transcribe(sound):
    """As in src-tauri/src/speech_in.rs: a stuck recognizer gets a second try."""
    def stuck(text):
        return re.search(r"\b(\w+)(?:\W+\1\b){3}", text.lower())
    text = decode(sound)
    if stuck(text):
        text = decode(np.concatenate([np.zeros(RATE // 2, np.float32), sound]))
    return "" if stuck(text) else text


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        global streams
        url = urllib.parse.urlparse(self.path)
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        with locks["/wake" if url.path == "/start" else url.path]:
            if url.path == "/speak":
                reply = speak(body.decode(), int(urllib.parse.parse_qs(url.query)["voice"][0]))
            elif url.path == "/start":
                streams, reply = (spotter.create_stream(close_calls), spotter.create_stream()), b"null"
            else:
                sound = np.frombuffer(body, "<i2").astype(np.float32) / 32768
                reply = json.dumps((listen if url.path == "/wake" else transcribe)(sound)).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(reply)))
        self.end_headers()
        self.wfile.write(reply)


ThreadingHTTPServer(("127.0.0.1", int(sys.argv[3]) if len(sys.argv) > 3 else 8861), Handler).serve_forever()
