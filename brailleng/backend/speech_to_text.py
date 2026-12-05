"""Real speech-to-text integration configurable via environment variables."""

import os
from pathlib import Path
import httpx


class SpeechToTextError(Exception):
    """Raised when transcription cannot be completed by a real STT service."""


async def transcribe_audio_file(file_path: Path) -> str:
    """Transcribe a WAV audio file using the configured real STT provider.

    Never returns fake or placeholder transcriptions.
    """
    provider = os.getenv("STT_PROVIDER", "openai").strip().lower()
    api_key = os.getenv("STT_API_KEY", "").strip()
    model = os.getenv("STT_MODEL", "whisper-1").strip()
    language = os.getenv("STT_LANGUAGE", "en").strip()
    custom_base_url = os.getenv("STT_BASE_URL", "").strip()

    if provider in ("", "none"):
        raise SpeechToTextError("Speech-to-text provider is disabled (STT_PROVIDER=none).")

    if not api_key or api_key == "your-stt-api-key-here":
        raise SpeechToTextError("STT_API_KEY is not configured in .env.")

    audio_bytes = file_path.read_bytes()
    if len(audio_bytes) < 44:
        raise SpeechToTextError("Audio file is too short or empty to transcribe.")

    if provider in ("openai", "groq"):
        default_url = (
            "https://api.openai.com/v1/audio/transcriptions"
            if provider == "openai"
            else "https://api.groq.com/openai/v1/audio/transcriptions"
        )
        endpoint = custom_base_url or default_url
        if provider == "groq" and model == "whisper-1":
            model = "whisper-large-v3"

        headers = {"Authorization": f"Bearer {api_key}"}
        files = {"file": (file_path.name, audio_bytes, "audio/wav")}
        data = {"model": model, "language": language}

        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(endpoint, headers=headers, files=files, data=data)

        if resp.status_code >= 400:
            raise SpeechToTextError(f"STT provider ({provider}) returned HTTP {resp.status_code}: {resp.text[:200]}")

        payload = resp.json()
        text = (payload.get("text") or "").strip()
        if not text:
            raise SpeechToTextError("STT provider returned an empty transcription.")
        return text

    if provider == "deepgram":
        endpoint = custom_base_url or f"https://api.deepgram.com/v1/listen?model=nova-2&language={language}&smart_format=true"
        headers = {
            "Authorization": f"Token {api_key}",
            "Content-Type": "audio/wav",
        }
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(endpoint, headers=headers, content=audio_bytes)

        if resp.status_code >= 400:
            raise SpeechToTextError(f"Deepgram returned HTTP {resp.status_code}: {resp.text[:200]}")

        payload = resp.json()
        try:
            text = payload["results"]["channels"][0]["alternatives"][0]["transcript"].strip()
        except (KeyError, IndexError, TypeError) as exc:
            raise SpeechToTextError("Unexpected Deepgram response format.") from exc
        if not text:
            raise SpeechToTextError("Deepgram returned an empty transcription.")
        return text

    raise SpeechToTextError(f"Unsupported STT_PROVIDER: {provider}")
