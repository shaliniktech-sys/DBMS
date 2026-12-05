"""Audio upload validation, retention, and transcription orchestration."""

import os
import struct
from datetime import datetime, timezone
from pathlib import Path

from fastapi import HTTPException, UploadFile

from backend.device_manager import set_input_mode, set_voice_status
from backend.messaging import create_blind_outgoing_message
from backend.speech_to_text import SpeechToTextError, transcribe_audio_file
from backend.websocket_manager import ws_manager


def _get_upload_dir() -> Path:
    path = Path(os.getenv("UPLOAD_DIR", "backend/uploads"))
    path.mkdir(parents=True, exist_ok=True)
    return path


def _max_audio_bytes() -> int:
    mb = float(os.getenv("MAX_AUDIO_SIZE_MB", "10"))
    return int(mb * 1024 * 1024)


def _ensure_wav_bytes(raw: bytes, sample_rate: int = 16000, channels: int = 1, bits_per_sample: int = 16) -> bytes:
    """If raw bytes already have a RIFF/WAVE header, return as-is; otherwise wrap PCM in a WAV header."""
    if len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WAVE":
        return raw

    data_size = len(raw)
    byte_rate = sample_rate * channels * (bits_per_sample // 8)
    block_align = channels * (bits_per_sample // 8)
    header = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF",
        36 + data_size,
        b"WAVE",
        b"fmt ",
        16,
        1,  # PCM
        channels,
        sample_rate,
        byte_rate,
        block_align,
        bits_per_sample,
        b"data",
        data_size,
    )
    return header + raw


async def handle_audio_upload(device: dict, upload: UploadFile, is_raw_pcm: bool = False) -> dict:
    max_bytes = _max_audio_bytes()
    raw = await upload.read()

    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")
    if len(raw) > max_bytes:
        raise HTTPException(status_code=413, detail=f"Audio exceeds maximum size of {max_bytes // (1024 * 1024)} MB.")

    wav_bytes = _ensure_wav_bytes(raw) if is_raw_pcm or not (raw[:4] == b"RIFF") else raw

    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S_%f")
    filename = f"{device['id']}_{ts}.wav"
    saved_path = _get_upload_dir() / filename
    saved_path.write_bytes(wav_bytes)

    set_voice_status(device["id"], "TRANSCRIBING", "Audio received. Running speech-to-text...")
    await ws_manager.broadcast_all_users(
        {
            "type": "voice_status",
            "status": "TRANSCRIBING",
            "detail": "Audio uploaded. Running speech-to-text...",
        }
    )

    try:
        transcription = await transcribe_audio_file(saved_path)
    except SpeechToTextError as exc:
        # Retain recording on disk when STT fails
        err_msg = str(exc)
        set_voice_status(device["id"], "ERROR", f"Transcription failed (recording retained as {filename}): {err_msg}")
        set_input_mode(device["id"], "BRAILLE_MODE", "ERROR")
        await ws_manager.broadcast_all_users(
            {
                "type": "voice_status",
                "status": "ERROR",
                "detail": f"Transcription failed (recording retained): {err_msg}",
            }
        )
        await ws_manager.broadcast_all_users(
            {"type": "input_mode", "mode": "BRAILLE_MODE", "voice_status": "ERROR"}
        )
        raise HTTPException(status_code=503, detail=err_msg)

    # Transcription succeeded -> create message and notify dashboards
    msg = await create_blind_outgoing_message(
        blind_user_id=device["user_id"],
        content=transcription,
        message_type="voice",
    )

    set_voice_status(device["id"], "IDLE", f"Last voice message transcribed: \"{transcription}\"")
    set_input_mode(device["id"], "BRAILLE_MODE", "IDLE")
    await ws_manager.broadcast_all_users(
        {
            "type": "voice_status",
            "status": "IDLE",
            "detail": f"Voice transcribed: \"{transcription}\"",
        }
    )
    await ws_manager.broadcast_all_users(
        {"type": "input_mode", "mode": "BRAILLE_MODE", "voice_status": "IDLE"}
    )

    return {
        "transcription": transcription,
        "audio_file": filename,
        "message": msg,
    }
