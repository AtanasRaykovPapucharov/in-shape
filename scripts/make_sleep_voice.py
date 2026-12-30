"""Records the sleep guide: one long file per language and voice, plus the times of every sentence.

    pip install numpy scipy soundfile sherpa-onnx faster-whisper   (and ffmpeg)
    python3 scripts/make_sleep_voice.py path/to/supertonic-3 path/to/whisper

The words are in sleep_guide.json. The voices are F5 and M5 of Supertonic 3 (OpenRAIL-M licence).
Every sentence is spoken several times; a speech recogniser picks the take it understands best.
To use a real person instead, put their recordings in the same places: public/audio/sleep-<lang>-<voice>.mp3.
"""
import difflib, json, pathlib, re, subprocess, sys, tempfile

import numpy as np
import sherpa_onnx as S
import soundfile as sf
from faster_whisper import WhisperModel
from scipy import signal

ROOT = pathlib.Path(__file__).resolve().parent.parent
MODEL, EARS = pathlib.Path(sys.argv[1]), sys.argv[2]
ONLY = sys.argv[3:]  # for example bg-her
SR = 44100
VOICES = {"her": (4, 0.84), "him": (9, 0.86)}  # speaker, speed
INTRO, OUTRO = 7.0, 120.0
TAKES = 3
CACHE = pathlib.Path(tempfile.gettempdir()) / "sleep_takes"
CACHE.mkdir(exist_ok=True)

m = lambda f: str(MODEL / f)
tts = S.OfflineTts(S.OfflineTtsConfig(model=S.OfflineTtsModelConfig(
    supertonic=S.OfflineTtsSupertonicModelConfig(
        duration_predictor=m("duration_predictor.onnx"), text_encoder=m("text_encoder.onnx"),
        vector_estimator=m("vector_estimator.onnx"), vocoder=m("vocoder.onnx"), tts_json=m("tts.json"),
        unicode_indexer=m("unicode_indexer.bin"), voice_style=m("voice.bin")),
    num_threads=2)))
ears = WhisperModel(EARS, device="cpu", compute_type="int8", cpu_threads=2)
plain = lambda t: re.sub(r"[^\w ]", "", t.lower().replace("-", " "))
NUMBERS = {
    "bg": dict(zip("10 9 8 7 6 5 4 3 2 1".split(), "десет девет осем седем шест пет четири три две едно".split())),
    "en": dict(zip("10 9 8 7 6 5 4 3 2 1".split(), "ten nine eight seven six five four three two one".split())),
}


def hear(x, lang):
    y = signal.resample_poly(x, 160, 441).astype(np.float32)
    parts, _ = ears.transcribe(np.pad(y, 8000), language=lang, beam_size=5, condition_on_previous_text=False)
    words = plain(" ".join(p.text for p in parts)).split()
    return " ".join(NUMBERS[lang].get(w, w) for w in words)


def trim(x):
    loud = np.where(np.abs(x) > 0.012)[0]
    x = x[max(0, loud[0] - 1500):loud[-1] + 6000].copy()
    x[:600] *= np.linspace(0, 1, 600)
    x[-4500:] *= np.linspace(1, 0, 4500) ** 1.5
    return x


def take(text, lang, voice):
    """The clearest of several readings of one line."""
    file = CACHE / f"{lang}-{voice}-{abs(hash_text(text))}.npz"
    if file.exists():
        d = np.load(file)
        return d["x"], float(d["score"]), str(d["heard"])
    sid, speed = VOICES[voice]
    best = None
    for n in range(TAKES):
        g = S.GenerationConfig()
        g.sid, g.speed, g.num_steps, g.extra = sid, speed, 16 + 2 * n, {"lang": lang}
        x = trim(np.array(tts.generate(text, g).samples, np.float32))
        heard = hear(x, lang)
        score = difflib.SequenceMatcher(None, plain(text), heard).ratio()
        if best is None or score > best[1]:
            best = (x, score, heard)
        if score > 0.93:
            break
    np.savez(file, x=best[0], score=best[1], heard=best[2])
    return best


def hash_text(t):
    h = 7
    for c in t:
        h = (h * 131 + ord(c)) % (2 ** 52)
    return h


def soften(x):
    """Closer and warmer: less hiss, a little body, a small quiet room."""
    x = signal.sosfilt(signal.butter(2, 70, "hp", fs=SR, output="sos"), x)
    low = signal.sosfilt(signal.butter(1, 220, "lp", fs=SR, output="sos"), x)
    high = signal.sosfilt(signal.butter(2, 5200, "hp", fs=SR, output="sos"), x)
    x = x + 0.28 * low - 0.42 * high
    r = np.random.default_rng(3)
    t = np.arange(int(0.55 * SR)) / SR
    room = signal.sosfilt(signal.butter(2, 2600, "lp", fs=SR, output="sos"), r.normal(0, 1, len(t))) * np.exp(-t * 9)
    room[: int(0.012 * SR)] = 0
    wet = signal.fftconvolve(x, room / np.sqrt((room ** 2).sum()))[: len(x)]
    return x + 0.10 * wet


def bed(n):
    """A slow pad and a far sea, both very quiet."""
    t = np.arange(n) / SR
    out = np.zeros(n)
    chords = [(110, 164.81, 220, 277.18), (98, 146.83, 220, 246.94), (87.31, 130.81, 220, 261.63), (98, 146.83, 196, 246.94)]
    span = 24.0
    for k, chord in enumerate(chords):
        phase = ((t / span - k) % 4 + 4) % 4
        env = np.clip(1.35 - np.abs(((phase + 2) % 4) - 2.0), 0, 1)
        env = env * env * (3 - 2 * env)
        for i, f in enumerate(chord):
            wob = 1 + 0.18 * np.sin(2 * np.pi * (0.05 + 0.013 * i) * t + k + i)
            out += env * wob * (np.sin(2 * np.pi * f * t + i) + 0.35 * np.sin(2 * np.pi * f * 1.003 * t)) / (1 + 0.55 * i)
    out /= np.abs(out).max()
    r = np.random.default_rng(5)
    sea = signal.sosfilt(signal.butter(2, [90, 620], "bp", fs=SR, output="sos"), r.normal(0, 1, n))
    sea *= 0.45 + 0.4 * np.sin(2 * np.pi * t / 10.5)
    return 0.62 * out + 0.5 * sea / np.abs(sea).max()


def main():
    guide = json.loads((ROOT / "scripts" / "sleep_guide.json").read_text())
    for lang, chapters in guide.items():
        for voice in VOICES:
            name = f"{lang}-{voice}"
            if ONLY and name not in ONLY:
                continue
            at, pieces, lines = INTRO, [], []
            for chapter, script in chapters.items():
                for text, pause in script:
                    x, score, heard = take(text, lang, voice)
                    if score < 0.9:
                        print(f"{name} {score:.2f} | {text} | {heard}", flush=True)
                    pieces.append((at, x))
                    lines.append([round(at, 1), round(at + len(x) / SR, 1), chapter, text])
                    at += len(x) / SR + pause * 0.9
            n = int((at + OUTRO) * SR)
            voice_track = np.zeros(n)
            for start, x in pieces:
                i = int(start * SR)
                x = x * (0.09 / np.sqrt((x[np.abs(x) > 0.02] ** 2).mean()))
                voice_track[i:i + len(x)] += x
            t = np.arange(n) / SR
            fade = np.clip(t / 6, 0, 1) * np.clip((n / SR - t) / 90, 0, 1) ** 1.6
            mix = soften(voice_track) + 0.05 * bed(n) * fade
            mix = np.tanh(mix * 1.5)  # speech at about -20 LUFS, still far from sharp
            wav = pathlib.Path(tempfile.gettempdir()) / f"{name}.wav"
            sf.write(wav, (mix * 0.93 / max(0.93, np.abs(mix).max())).astype(np.float32), SR)
            mp3 = ROOT / "public" / "audio" / f"sleep-{name}.mp3"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-ac", "1", "-ar", "24000",
                            "-b:a", "40k", "-metadata", "title=Във Форма", str(mp3)], check=True)
            out = ROOT / "src" / "data" / "guide" / f"{name}.json"
            out.parent.mkdir(exist_ok=True)
            out.write_text(json.dumps({"length": round(n / SR, 1), "lines": lines}, ensure_ascii=False))
            print(name, f"{n / SR / 60:.1f} min, voice ends {at / 60:.1f}", mp3.stat().st_size // 1024, "KB", flush=True)


main()
