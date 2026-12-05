"""Idempotent seeding of the single preconfigured demo blind user and ESP32 device."""

import os
from datetime import datetime, timezone

from backend.authentication import hash_device_token, hash_password
from backend.database import get_db


def seed_demo_blind_user_and_device() -> dict:
    """Ensure the single demo blind user, their ESP32 device, and sighted conversations exist."""
    name = os.getenv("DEMO_BLIND_NAME", "Demo Blind User").strip()
    email = os.getenv("DEMO_BLIND_EMAIL", "blind.demo@brailleng.local").strip().lower()
    password = os.getenv("DEMO_BLIND_PASSWORD", "brailleng-demo-blind-2026")
    device_id = os.getenv("DEMO_DEVICE_ID", "esp32-braille-01").strip()
    device_name = os.getenv("DEMO_DEVICE_NAME", "BRAILLENG ESP32 Unit 01").strip()
    device_token = os.getenv("DEMO_DEVICE_TOKEN", "brailleng-esp32-secret-token")

    now = datetime.now(timezone.utc).isoformat()

    with get_db() as conn:
        blind_row = conn.execute(
            "SELECT id, name, email, role FROM users WHERE role = 'blind' LIMIT 1"
        ).fetchone()

        if not blind_row:
            conn.execute(
                "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'blind', ?)",
                (name, email, hash_password(password), now),
            )
            blind_row = conn.execute(
                "SELECT id, name, email, role FROM users WHERE role = 'blind' LIMIT 1"
            ).fetchone()
        else:
            # Keep credentials synced with env vars on restart without duplicating
            conn.execute(
                "UPDATE users SET name = ?, email = ?, password_hash = ? WHERE id = ?",
                (name, email, hash_password(password), blind_row["id"]),
            )

        blind_id = blind_row["id"]

        # Seed or update the associated ESP32 device
        token_hash = hash_device_token(device_token)
        dev_row = conn.execute("SELECT id FROM devices WHERE id = ?", (device_id,)).fetchone()
        if not dev_row:
            conn.execute(
                """
                INSERT INTO devices (id, user_id, device_name, device_token_hash, connection_status, last_seen)
                VALUES (?, ?, ?, ?, 'disconnected', NULL)
                """,
                (device_id, blind_id, device_name, token_hash),
            )
        else:
            # Always reset connection_status to disconnected on clean server boot
            conn.execute(
                """
                UPDATE devices
                SET user_id = ?, device_name = ?, device_token_hash = ?, connection_status = 'disconnected'
                WHERE id = ?
                """,
                (blind_id, device_name, token_hash, device_id),
            )

        # Ensure every existing sighted user has a conversation with this demo blind user
        sighted_users = conn.execute("SELECT id FROM users WHERE role = 'sighted'").fetchall()
        for su in sighted_users:
            conn.execute(
                "INSERT OR IGNORE INTO conversations (sighted_user_id, blind_user_id, created_at) VALUES (?, ?, ?)",
                (su["id"], blind_id, now),
            )

    return {
        "blind_user_id": blind_id,
        "device_id": device_id,
    }
