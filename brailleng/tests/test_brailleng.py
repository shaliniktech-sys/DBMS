"""End-to-end backend, database, Braille, WebSocket, and audio pipeline tests for BRAILLENG."""

import os
import struct
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_file = tmp_path / "test_brailleng.db"
    upload_dir = tmp_path / "uploads"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    monkeypatch.setenv("SECRET_KEY", "test-secret-key-for-pytest")
    monkeypatch.setenv("DEMO_BLIND_EMAIL", "blind.demo@brailleng.local")
    monkeypatch.setenv("DEMO_BLIND_PASSWORD", "test-blind-pass-123")
    monkeypatch.setenv("DEMO_DEVICE_ID", "esp32-braille-01")
    monkeypatch.setenv("DEMO_DEVICE_TOKEN", "test-device-token-123")
    monkeypatch.setenv("STT_PROVIDER", "none")

    from backend.main import app

    with TestClient(app) as c:
        yield c


def test_braille_hello_and_roundtrip():
    from backend.braille import decode_braille_cells, text_to_braille_cells

    cells = text_to_braille_cells("HELLO")
    # Expect CAP + H, CAP + E, CAP + L, CAP + L, CAP + O => 10 cells
    assert len(cells) == 10
    assert cells[0]["char"] == "CAP"
    assert cells[1]["char"] == "H"

    decoded, invalid = decode_braille_cells([c["dots"] for c in cells])
    assert decoded == "HELLO"
    assert invalid == []

    # Numbers and punctuation
    num_cells = text_to_braille_cells("Hi 42!")
    decoded_num, invalid_num = decode_braille_cells([c["dots"] for c in num_cells])
    assert decoded_num == "Hi 42!"
    assert invalid_num == []


def test_demo_seed_idempotent(client):
    from backend.database import get_db
    from backend.demo_user import seed_demo_blind_user_and_device

    seed_demo_blind_user_and_device()
    seed_demo_blind_user_and_device()

    with get_db() as conn:
        blind_count = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'blind'").fetchone()[0]
        assert blind_count == 1


def test_auth_and_messaging_flow(client):
    # Unauthenticated /me fails
    assert client.get("/api/auth/me").status_code == 401

    # Register sighted user
    reg = client.post(
        "/api/auth/register",
        json={"name": "Alice Sighted", "email": "alice@example.com", "password": "password123"},
    )
    assert reg.status_code == 200
    assert reg.json()["user"]["role"] == "sighted"

    # Contacts should include demo blind user
    contacts = client.get("/api/contacts").json()["contacts"]
    assert len(contacts) == 1
    assert contacts[0]["role"] == "blind"
    convo_id = contacts[0]["conversation_id"]

    # Send message while ESP32 is offline -> status must be 'sent' (never 'displayed')
    msg_res = client.post(
        "/api/messages",
        json={"conversation_id": convo_id, "content": "HELLO"},
    )
    assert msg_res.status_code == 200
    msg = msg_res.json()["message"]
    assert msg["status"] == "sent"
    assert msg["total_chars"] == 10

    # Logout and login as demo blind user
    client.post("/api/auth/logout")
    login_blind = client.post(
        "/api/auth/login",
        json={"email": "blind.demo@brailleng.local", "password": "test-blind-pass-123"},
    )
    assert login_blind.status_code == 200
    assert login_blind.json()["user"]["role"] == "blind"

    blind_msgs = client.get(f"/api/messages/{convo_id}").json()["messages"]
    assert len(blind_msgs) == 1
    assert blind_msgs[0]["content"] == "HELLO"


def test_esp32_websocket_hardware_acks_and_braille_reply(client):
    # Register sighted user and send a message
    client.post(
        "/api/auth/register",
        json={"name": "Bob", "email": "bob@example.com", "password": "password123"},
    )
    convo_id = client.get("/api/contacts").json()["contacts"][0]["conversation_id"]
    sent_msg = client.post("/api/messages", json={"conversation_id": convo_id, "content": "hi"}).json()["message"]

    # Unauthorized ESP32 rejected
    with pytest.raises(Exception):
        with client.websocket_connect("/ws/device?device_id=esp32-braille-01&token=wrong"):
            pass

    # Authorized ESP32 connects -> receives queued message
    with client.websocket_connect("/ws/device?device_id=esp32-braille-01&token=test-device-token-123") as ws:
        # Device status should now be connected
        status = client.get("/api/device/status").json()
        assert status["connected"] is True

        queued = ws.receive_json()
        assert queued["type"] == "braille_message"
        assert queued["message_id"] == sent_msg["id"]
        assert len(queued["cells"]) == 2

        # ESP32 acknowledges receipt
        ws.send_json({"type": "ack_received", "message_id": sent_msg["id"]})
        # ESP32 reports display progress and completion
        ws.send_json(
            {
                "type": "display_progress",
                "message_id": sent_msg["id"],
                "current_index": 0,
                "total_chars": 2,
                "current_char": "h",
                "status": "displaying",
            }
        )
        ws.send_json(
            {
                "type": "display_progress",
                "message_id": sent_msg["id"],
                "current_index": 1,
                "total_chars": 2,
                "current_char": "i",
                "status": "displayed",
            }
        )

        # ESP32 sends a Braille reply from physical buttons
        ws.send_json({"type": "braille_message", "text": "OK"})
        ack = ws.receive_json()
        assert ack["type"] == "braille_message_ack"
        assert ack["ok"] is True

    # After ESP32 disconnects, status must be disconnected
    assert client.get("/api/device/status").json()["connected"] is False

    # Verify DB message statuses updated from real ESP32 ACKs
    msgs = client.get(f"/api/messages/{convo_id}").json()["messages"]
    assert len(msgs) == 2
    assert msgs[0]["status"] == "displayed"
    assert msgs[1]["content"] == "OK"
    assert msgs[1]["message_type"] == "braille"


def test_audio_upload_retains_file_when_stt_unavailable(client):
    # Create minimal valid WAV bytes
    pcm = b"\x00\x00" * 1600
    wav_header = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF",
        36 + len(pcm),
        b"WAVE",
        b"fmt ",
        16,
        1,
        1,
        16000,
        32000,
        2,
        16,
        b"data",
        len(pcm),
    )
    wav_bytes = wav_header + pcm

    resp = client.post(
        "/api/audio/transcribe",
        headers={"X-Device-Id": "esp32-braille-01", "X-Device-Token": "test-device-token-123"},
        files={"file": ("test.wav", wav_bytes, "audio/wav")},
    )
    # STT_PROVIDER=none -> must fail honestly with 503 and retain the WAV file
    assert resp.status_code == 503
    upload_dir = Path(os.environ["UPLOAD_DIR"])
    saved = list(upload_dir.glob("*.wav"))
    assert len(saved) == 1
