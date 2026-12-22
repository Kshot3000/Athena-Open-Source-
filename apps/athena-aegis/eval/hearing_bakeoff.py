"""ADDON-VOICE-EVAL-1: compare speech recognition models on the same speech.

    python3 hearing_bakeoff.py speak WORK KOKORO_DIR
    python3 hearing_bakeoff.py score WORK MODEL_DIR [MODEL_DIR ...]

Needs `pip install sherpa-onnx numpy`. KOKORO_DIR is the extracted
kokoro-multi-lang-v1_0 archive and each MODEL_DIR an extracted archive from
the sherpa-onnx `asr-models` release (Moonshine or Whisper). The sentences
are spoken by six Kokoro voices that are not Athena's, then scored clean and
with white noise 10 and 5 dB below the speech. Synthetic speech is easier
than a real room, so use this to rank models, not to promise accuracy.
"""
import json
import re
import resource
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import sherpa_onnx

RATE = 16000
SENTENCES = """what is going on in the world today
open the constellation and show me my files
remind me to call the dentist tomorrow at nine in the morning
what is the weather in chicago
summarize the notes from my last meeting
read the launch plan and tell me what is missing
stop talking
how much memory does the model need on my phone
search my shared folder for the garden budget
write a short email to thank the team for their work
remember that i like short answers
turn off the voice until this evening
show me the most recent storms on the globe
what did we decide about the website last week
find every file about the electric bill
explain how solar panels work in simple words
delete the reminder about the plumber
which tools are you allowed to use
compare the two proposals and pick the better one
start a new conversation about my trip to japan
is my computer fast enough for the larger model
tell me a story about a brave little owl
what time is sunset tonight
make a shopping list with eggs bread and coffee""".split("\n")
SPEAKERS = (0, 3, 5, 11, 16, 26)


def speak(work, kokoro):
    work.mkdir(parents=True, exist_ok=True)
    model = sherpa_onnx.OfflineTtsKokoroModelConfig(
        model=str(kokoro / "model.onnx"), voices=str(kokoro / "voices.bin"), tokens=str(kokoro / "tokens.txt"),
        data_dir=str(kokoro / "espeak-ng-data"), dict_dir=str(kokoro / "dict"), lexicon=str(kokoro / "lexicon-us-en.txt"))
    tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
        model=sherpa_onnx.OfflineTtsModelConfig(kokoro=model, num_threads=4)))
    for i, sentence in enumerate(SENTENCES):
        audio = tts.generate(sentence, sid=SPEAKERS[i % len(SPEAKERS)], speed=1.0 + .15 * (i % 2))
        samples = np.array(audio.samples, np.float32)
        at = np.linspace(0, len(samples) - 1, int(len(samples) * RATE / audio.sample_rate))
        np.save(work / f"{i:02}.npy", np.interp(at, np.arange(len(samples)), samples).astype(np.float32))


def recognizer(folder):
    def find(pattern):
        return str(next(folder.glob(pattern)))
    make = sherpa_onnx.OfflineRecognizer
    common = {"tokens": find("*tokens.txt"), "num_threads": 2}
    if "whisper" in folder.name:
        return make.from_whisper(encoder=find("*-encoder.int8.onnx"), decoder=find("*-decoder.int8.onnx"), **common)
    if (folder / "decoder_model_merged.ort").exists():
        return make.from_moonshine_v2(encoder=find("encoder_model.ort"), decoder=find("decoder_model_merged.ort"), **common)
    return make.from_moonshine(preprocessor=find("preprocess.onnx"), encoder=find("encode.int8.onnx"),
                               uncached_decoder=find("uncached_decode.int8.onnx"), cached_decoder=find("cached_decode.int8.onnx"), **common)


def words(text):
    text = re.sub(r"[^a-z0-9' ]", " ", text.lower().replace(":", ""))
    return [{"9": "nine", "900": "nine"}.get(word, word) for word in text.split()]


def errors(want, got):
    row = list(range(len(got) + 1))
    for i, a in enumerate(want, 1):
        previous, row = row, [i]
        for j, b in enumerate(got, 1):
            row.append(min(previous[j] + 1, row[-1] + 1, previous[j - 1] + (a != b)))
    return row[-1]


def score(work, folder):
    engine, noise = recognizer(folder), np.random.default_rng(1)

    def hear(samples):
        stream = engine.create_stream()
        stream.accept_waveform(RATE, samples)
        start = time.perf_counter()
        engine.decode_stream(stream)
        return stream.result.text, time.perf_counter() - start

    hear(np.zeros(RATE, np.float32))  # the first call also loads the graph
    result, times, seconds = {"model": folder.name}, [], 0
    for label, db in (("clean", None), ("noise_10db", 10), ("noise_5db", 5)):
        wrong = total = 0
        for i, sentence in enumerate(SENTENCES):
            samples = np.load(work / f"{i:02}.npy")
            if db is not None:
                spread = np.sqrt((samples ** 2).mean() / 10 ** (db / 10))
                samples = samples + noise.normal(0, spread, len(samples)).astype(np.float32)
            text, took = hear(samples)
            times.append(took)
            seconds += len(samples) / RATE
            wrong += errors(words(sentence), words(text))
            total += len(words(sentence))
        result[label + "_word_error_percent"] = round(100 * wrong / total, 1)
    result["median_ms"] = round(1000 * sorted(times)[len(times) // 2])
    result["realtime_factor"] = round(sum(times) / seconds, 3)
    result["peak_memory_mb"] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024
    print(json.dumps(result))


if __name__ == "__main__":
    action, work, *folders = sys.argv[1], *map(Path, sys.argv[2:])
    if action == "speak":
        speak(work, folders[0])
    elif len(folders) == 1:
        score(work, folders[0])
    else:  # one process each, so peak memory is per model
        for folder in folders:
            subprocess.run([sys.executable, __file__, "score", str(work), str(folder)], check=True)
