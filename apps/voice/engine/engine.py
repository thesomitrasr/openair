"""The voice engine: Chatterbox behind a small line by line protocol. Own work of Timidlly.

Reads one JSON object per line and answers with one. Nothing here opens a network port.
  {"id":1,"cmd":"speak","text":"...","language":"en","sample":"voice.wav","sample_language":"en","feeling":"normal","out":"clip.wav"}
  {"id":2,"cmd":"check","file":"x.wav"}   is the hidden Chatterbox mark in it?
  {"id":3,"cmd":"mark","file":"x.wav"}    put the hidden mark in (for speech made by Piper)
  {"cmd":"stop"}                          stop the speech being made now
"""
import json
import os
import queue
import re
import sys
import threading
import traceback
import wave

# The answers have the real output for themselves. What the libraries print goes to the log.
OUT = os.fdopen(os.dup(1), "w", encoding="utf-8")
os.dup2(2, 1)

FEELING = {"calm": (0.3, 0.5), "normal": (0.5, 0.5), "strong": (0.8, 0.3)}  # (exaggeration, cfg_weight)
PAUSE = 0.25  # seconds between two pieces
LONGEST = 240  # letters in one piece: Chatterbox makes at most 40 seconds at a time


def say(**answer):
    OUT.write(json.dumps(answer, ensure_ascii=False) + "\n")
    OUT.flush()


def pieces(text, longest=LONGEST):
    """The text in parts that the model can say in one go, cut at the end of a sentence where possible."""
    out = []
    for sentence in re.findall(r"[^.!?।。！？\n]+[.!?।。！？]*", text):
        sentence = " ".join(sentence.split())
        while len(sentence) > longest:
            cut = max(sentence.rfind(c, 0, longest) for c in (",", ";", "،", "，", " "))
            cut = cut + 1 if cut > longest // 3 else longest
            out.append(sentence[:cut].strip())
            sentence = sentence[cut:].strip()
        if not re.search(r"\w", sentence):
            continue
        if out and len(out[-1]) + len(sentence) < longest // 2:
            out[-1] += " " + sentence
        else:
            out.append(sentence)
    return out


def write(path, sound, rate):
    import numpy as np

    with wave.open(path, "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes((np.clip(sound, -1, 1) * 32767).astype("<i2").tobytes())


class Stopped(Exception):
    pass


class Engine:
    def __init__(self):
        import torch

        self.device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
        self.name = self.model = self.voice = self.marker = None
        self.stop = threading.Event()

    def load(self, language):
        """Nano is small and quick on a plain processor, but knows only English. The big model does the rest."""
        name = "nano" if language == "en" and self.device == "cpu" else "multilingual"
        if name != self.name:
            self.model = self.voice = self.name = None  # one at a time, to save memory
            if name == "nano":
                from chatterbox.tts_turbo import ChatterboxTurboTTS

                self.model = ChatterboxTurboTTS.from_pretrained(device=self.device, nano=True)
            else:
                from chatterbox.mtl_tts import ChatterboxMultilingualTTS

                self.model = ChatterboxMultilingualTTS.from_pretrained(device=self.device, t3_model="v3")
            self.name = name
        return self.model

    def speak(self, id, text, language, sample, out, sample_language="", feeling="normal", **_):
        import numpy as np

        parts = pieces(text)
        if not parts:
            raise ValueError("There is nothing to say in that text.")
        if not (self.name == "nano" and language == "en"):
            say(id=id, progress=0, note="Getting the voice ready")
        model = self.load(language)
        strength, weight = FEELING[feeling]
        if self.name == "nano":
            settings = {}
            strength = 0.0  # Nano has no such setting
        else:
            # A voice recorded in another language keeps less of its accent this way (Chatterbox's own advice).
            same = not sample_language or sample_language == language
            settings = {"language_id": language, "exaggeration": strength, "cfg_weight": weight if same else 0.0}
        key = (sample, os.path.getmtime(sample), self.name)
        if key != self.voice:
            model.prepare_conditionals(sample, exaggeration=strength)
            self.voice = key
        sound = []
        for n, part in enumerate(parts):
            if self.stop.is_set():
                raise Stopped
            say(id=id, progress=n / len(parts), note="")
            wav = model.generate(part, **settings)  # Chatterbox puts its hidden mark in here
            sound += [wav.squeeze().cpu().numpy(), np.zeros(int(model.sr * PAUSE), dtype="float32")]
        if self.stop.is_set():
            raise Stopped
        sound = np.concatenate(sound[:-1])
        write(out, sound, model.sr)
        return {"seconds": len(sound) / model.sr}

    def perth(self):
        if self.marker is None:
            import perth

            self.marker = perth.PerthImplicitWatermarker()
        return self.marker

    def check(self, file, **_):
        import librosa
        import numpy as np

        sound, rate = librosa.load(file, sr=None)
        return {"mark": bool(np.mean(self.perth().get_watermark(sound, sample_rate=rate)) > 0.5)}

    def mark(self, file, **_):
        import librosa

        sound, rate = librosa.load(file, sr=None)
        write(file, self.perth().apply_watermark(sound, sample_rate=rate), int(rate))
        return {"mark": True}


def main():
    engine = Engine()
    from chatterbox.mtl_tts import SUPPORTED_LANGUAGES

    say(hello={"device": engine.device, "languages": SUPPORTED_LANGUAGES, "marks": True})
    jobs = queue.Queue()

    def read():
        for line in sys.stdin:
            job = json.loads(line)
            if job["cmd"] == "stop":
                engine.stop.set()
            else:
                jobs.put(job)
        os._exit(0)  # the app has closed

    threading.Thread(target=read, daemon=True).start()
    while True:
        job = jobs.get()
        engine.stop.clear()
        id, cmd = job.pop("id"), job.pop("cmd")
        try:
            if cmd == "speak":
                say(id=id, **engine.speak(id, **job))
            else:
                say(id=id, **{"check": engine.check, "mark": engine.mark}[cmd](**job))
        except Stopped:
            say(id=id, error="Stopped.", stopped=True)
        except Exception as e:  # noqa: BLE001 the app shows it, and the next job still runs
            traceback.print_exc()
            say(id=id, error=str(e) or type(e).__name__)


if __name__ == "__main__":
    main()
