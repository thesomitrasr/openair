"""Speech to text over the OpenAI transcription format. Own work of Timidlly.

Many services speak it: whisper.cpp and vLLM on your own server, and Groq, OpenAI
and others online, with your own key. The settings are SPEECH_URL (up to and with
/v1), SPEECH_KEY, SPEECH_MODEL and, if everyone speaks one language, SPEECH_LANGUAGE.

The utterances are found the same way as for Nemotron: the VAD cuts a person's
audio at their pauses, and only speech leaves this program. Each utterance is one
request, so the text comes at the end of a sentence, not word by word.
"""

import io
import os
import time
import wave
from dataclasses import dataclass

import httpx
from livekit.agents import DEFAULT_API_CONNECT_OPTIONS, APIConnectOptions, APIError, stt
from livekit.agents import vad as vad_module

import nemotron_stt

TIMEOUT_S = 20.0
SHORTEST_S = 0.3  # a cough or a click


@dataclass(frozen=True)
class Options(nemotron_stt.Options):
    """Settings of the service; `from_env` reads them from `SPEECH_*`."""

    base_url: str = ""
    model: str = "whisper-1"

    def __post_init__(self) -> None:
        """Reject an address that no request could be sent to."""
        if not self.base_url.startswith(("http://", "https://")):
            raise ValueError(f"SPEECH_URL is not an http address: {self.base_url!r}")

    @classmethod
    def from_env(cls) -> Options:
        """Build the options from the `SPEECH_*` environment variables."""
        env = os.environ.get
        return cls(
            base_url=(env("SPEECH_URL") or "").rstrip("/"),
            api_key=env("SPEECH_KEY") or None,
            model=env("SPEECH_MODEL") or cls.model,
            language=env("SPEECH_LANGUAGE") or None,
        )


class STT(nemotron_stt.STT):
    """LiveKit STT for any service with an OpenAI transcription endpoint."""

    def __init__(
        self, options: Options | None = None, *, vad: vad_module.VAD | None
    ) -> None:
        """Build the STT, with the shared voice detector."""
        super().__init__(options or Options.from_env(), vad=vad)
        self._client = httpx.AsyncClient(timeout=TIMEOUT_S)

    @property
    def model(self) -> str:
        """Return the model identifier."""
        return self._opts.model

    @property
    def provider(self) -> str:
        """Return the provider identifier."""
        return "openai-format"

    def stream(
        self, *, conn_options: APIConnectOptions = DEFAULT_API_CONNECT_OPTIONS
    ) -> SpeechStream:
        """Open a new streaming recognition stream."""
        return SpeechStream(
            stt=self,
            opts=self._opts,
            vad=self._vad,
            conn_options=conn_options,
            client=self._client,
        )

    async def aclose(self) -> None:
        """Close the connections."""
        await self._client.aclose()
        await super().aclose()


class SpeechStream(nemotron_stt.SpeechStream):
    """Captions of one participant, one request for each utterance."""

    # The text comes only at the end, so a long one is cut much sooner.
    max_utterance_s = 8.0

    def __init__(self, *, client: httpx.AsyncClient, **kwargs) -> None:
        """Init the speech stream."""
        super().__init__(**kwargs)
        self._client = client

    async def _transcribe(self, utterance: nemotron_stt._Utterance) -> None:
        pcm = bytearray()
        while (chunk := await utterance.chunks.get()) is not None:
            pcm += chunk
        waited = time.monotonic() - utterance.started_at - utterance.seconds
        if waited > TIMEOUT_S:  # behind ones that the service was slow to answer
            raise APIError(f"the service is {waited:.0f}s late")
        if len(pcm) < SHORTEST_S * nemotron_stt.BYTES_PER_SECOND:
            return
        sound = io.BytesIO()
        with wave.open(sound, "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(nemotron_stt.SAMPLE_RATE)
            f.writeframes(pcm)
        opts = self._opts
        form = {"model": opts.model, "response_format": "json"}
        if self._language:
            form["language"] = self._language
        try:
            answer = await self._client.post(
                f"{opts.base_url}/audio/transcriptions",
                headers={"Authorization": f"Bearer {opts.api_key}"}
                if opts.api_key
                else None,
                files={"file": ("speech.wav", sound.getvalue(), "audio/wav")},
                data=form,
            )
            if answer.is_error:
                raise APIError(f"it answered {answer.status_code}: {answer.text[:200]}")
            self._text = answer.json().get("text") or ""
        except (httpx.HTTPError, ValueError) as exc:
            raise APIError(f"{type(exc).__name__}: {exc}") from exc
