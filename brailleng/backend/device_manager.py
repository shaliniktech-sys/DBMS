"""Device authentication, registration, connection tracking, and display progress."""

from datetime import datetime, timezone
from typing import Dict, Optional

from fastapi import HTTPException

from backend.authentication import hash_device_token, verify_device_token
from backend.database import get_db

# Runtime state for active hardware mode/voice status (updated only by real ESP32/backend events)
_runtime_state: Dict[str, dict] = {}


def authenticate_device(device_id: str, device_token: str) -> Optional[dict]:
    with get_db() as conn:
        row = conn.execute(
            "SELECT id, user_id, device_name, device_token_hash, connection_status, last_seen FROM devices WHERE id = ?",
            (device_id,),
        ).fetchone()
        if not row:
            return None
        if not verify_device_token(device_token, row["device_token_hash"]):
            return None
        return dict(row)


def register_device(user_id: int, device_id: str, device_name: str, device_token: str) -> dict:
    clean_id = device_id.strip()
    clean_name = device_name.strip()
    if len(clean_id) < 3 or len(device_token) < 8:
        raise HTTPException(status_code=400, detail="Valid device_id and device_token (min 8 chars) required.")

    token_hash = hash_device_token(device_token)
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM devices WHERE id = ?", (clean_id,)).fetchone()
        if existing:
            conn.execute(
                "UPDATE devices SET user_id = ?, device_name = ?, device_token_hash = ? WHERE id = ?",
                (user_id, clean_name, token_hash, clean_id),
            )
        else:
            conn.execute(
                """
                INSERT INTO devices (id, user_id, device_name, device_token_hash, connection_status, last_seen)
                VALUES (?, ?, ?, ?, 'disconnected', NULL)
                """,
                (clean_id, user_id, clean_name, token_hash),
            )
        row = conn.execute(
            "SELECT id, user_id, device_name, connection_status, last_seen FROM devices WHERE id = ?",
            (clean_id,),
        ).fetchone()
        return dict(row)


def set_device_connected(device_id: str, connected: bool) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    status_str = "connected" if connected else "disconnected"
    with get_db() as conn:
        conn.execute(
            "UPDATE devices SET connection_status = ?, last_seen = ? WHERE id = ?",
            (status_str, now, device_id),
        )
        row = conn.execute(
            "SELECT id, user_id, device_name, connection_status, last_seen FROM devices WHERE id = ?",
            (device_id,),
        ).fetchone()

    state = _runtime_state.setdefault(device_id, {})
    if not connected:
        state["input_mode"] = "BRAILLE_MODE"
        state["voice_status"] = "IDLE"
        state["display_progress"] = None
    return dict(row) if row else {"id": device_id, "connection_status": status_str, "last_seen": now}


def touch_device(device_id: str) -> str:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        conn.execute("UPDATE devices SET last_seen = ? WHERE id = ?", (now, device_id))
    return now


def set_input_mode(device_id: str, mode: str, voice_status: Optional[str] = None) -> None:
    state = _runtime_state.setdefault(device_id, {})
    state["input_mode"] = mode
    if voice_status is not None:
        state["voice_status"] = voice_status


def set_voice_status(device_id: str, status: str, detail: Optional[str] = None) -> None:
    state = _runtime_state.setdefault(device_id, {})
    state["voice_status"] = status
    if detail is not None:
        state["voice_detail"] = detail


def record_display_progress(
    device_id: str,
    message_id: int,
    current_index: int,
    total_chars: int,
    current_char: str,
    status: str,
) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO device_display_progress (device_id, message_id, current_index, total_chars, current_char, status, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(message_id) DO UPDATE SET
                current_index = excluded.current_index,
                total_chars = excluded.total_chars,
                current_char = excluded.current_char,
                status = excluded.status,
                updated_at = excluded.updated_at
            """,
            (device_id, message_id, current_index, total_chars, current_char, status, now),
        )
        conn.execute(
            "UPDATE messages SET status = ?, current_char_index = ?, total_chars = ? WHERE id = ?",
            (status, current_index, total_chars, message_id),
        )

    state = _runtime_state.setdefault(device_id, {})
    progress = {
        "message_id": message_id,
        "current_index": current_index,
        "total_chars": total_chars,
        "current_char": current_char,
        "status": status,
        "updated_at": now,
    }
    state["display_progress"] = progress if status == "displaying" else None
    return progress


def get_primary_device() -> Optional[dict]:
    with get_db() as conn:
        row = conn.execute(
            "SELECT id, user_id, device_name, connection_status, last_seen FROM devices LIMIT 1"
        ).fetchone()
        return dict(row) if row else None


def get_device_status() -> dict:
    dev = get_primary_device()
    if not dev:
        return {
            "connected": False,
            "device_id": None,
            "device_name": "No device registered",
            "last_seen": None,
            "input_mode": "BRAILLE_MODE",
            "voice_status": "IDLE",
            "display_progress": None,
        }

    state = _runtime_state.get(dev["id"], {})
    return {
        "connected": dev["connection_status"] == "connected",
        "device_id": dev["id"],
        "device_name": dev["device_name"],
        "last_seen": dev["last_seen"],
        "input_mode": state.get("input_mode", "BRAILLE_MODE"),
        "voice_status": state.get("voice_status", "IDLE"),
        "voice_detail": state.get("voice_detail", "INMP441 microphone ready."),
        "display_progress": state.get("display_progress"),
    }
