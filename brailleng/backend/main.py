"""BRAILLENG FastAPI Application Entrypoint."""

from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import (
    Depends,
    FastAPI,
    File,
    Form,
    Header,
    HTTPException,
    Response,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
)
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

load_dotenv()

from backend.audio_handler import handle_audio_upload
from backend.authentication import (
    SESSION_COOKIE_NAME,
    authenticate_user,
    clear_session_cookie,
    create_session_token,
    get_current_user_from_token,
    register_sighted_user,
    require_user,
    set_session_cookie,
)
from backend.braille import decode_braille_cells
from backend.database import init_db
from backend.demo_user import seed_demo_blind_user_and_device
from backend.device_manager import (
    authenticate_device,
    get_device_status,
    record_display_progress,
    register_device,
    set_device_connected,
    set_input_mode,
    touch_device,
)
from backend.messaging import (
    create_blind_outgoing_message,
    dispatch_pending_messages_to_device,
    get_contacts_for_user,
    get_messages_for_conversation,
    send_message,
    update_message_status,
)
from backend.websocket_manager import ws_manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    seed_demo_blind_user_and_device()
    yield


app = FastAPI(title="BRAILLENG API", version="1.0.0", lifespan=lifespan)

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"


# ==================== PYDANTIC SCHEMAS ====================
class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


class MessageCreateRequest(BaseModel):
    conversation_id: int
    content: str
    message_type: str = "text"


class DeviceRegisterRequest(BaseModel):
    device_id: str
    device_name: str
    device_token: str


# ==================== AUTHENTICATION ROUTES ====================
@app.post("/api/auth/register")
def api_register(payload: RegisterRequest, response: Response):
    user = register_sighted_user(payload.name, payload.email, payload.password)
    token = create_session_token(user["id"], user["role"])
    set_session_cookie(response, token)
    return {"user": user}


@app.post("/api/auth/login")
def api_login(payload: LoginRequest, response: Response):
    user = authenticate_user(payload.email, payload.password)
    token = create_session_token(user["id"], user["role"])
    set_session_cookie(response, token)
    return {"user": user}


@app.post("/api/auth/logout")
def api_logout(response: Response):
    clear_session_cookie(response)
    return {"ok": True}


@app.get("/api/auth/me")
def api_me(user: dict = Depends(require_user)):
    return {"user": user}


# ==================== CONTACTS & MESSAGING ROUTES ====================
@app.get("/api/contacts")
def api_contacts(user: dict = Depends(require_user)):
    return {"contacts": get_contacts_for_user(user)}


@app.get("/api/messages/{conversation_id}")
def api_get_messages(conversation_id: int, user: dict = Depends(require_user)):
    return {"messages": get_messages_for_conversation(conversation_id, user)}


@app.post("/api/messages")
async def api_send_message(payload: MessageCreateRequest, user: dict = Depends(require_user)):
    msg = await send_message(user, payload.conversation_id, payload.content, payload.message_type)
    return {"message": msg}


# ==================== DEVICE & AUDIO ROUTES ====================
@app.post("/api/device/register")
def api_device_register(payload: DeviceRegisterRequest, user: dict = Depends(require_user)):
    if user["role"] != "blind":
        raise HTTPException(status_code=403, detail="Only the blind user account can register a Braille device.")
    dev = register_device(user["id"], payload.device_id, payload.device_name, payload.device_token)
    return {"device": dev}


@app.get("/api/device/status")
def api_device_status(user: dict = Depends(require_user)):
    return get_device_status()


@app.post("/api/audio/transcribe")
async def api_audio_transcribe(
    file: UploadFile = File(...),
    is_raw_pcm: bool = Form(default=False),
    x_device_id: Optional[str] = Header(default=None),
    x_device_token: Optional[str] = Header(default=None),
):
    if not x_device_id or not x_device_token:
        raise HTTPException(status_code=401, detail="Device authentication headers required.")
    device = authenticate_device(x_device_id, x_device_token)
    if not device:
        raise HTTPException(status_code=401, detail="Invalid device credentials.")

    touch_device(device["id"])
    return await handle_audio_upload(device, file, is_raw_pcm=is_raw_pcm)


# ==================== WEBSOCKET: BROWSER CLIENTS ====================
@app.websocket("/ws/client")
async def ws_client_endpoint(websocket: WebSocket):
    token = websocket.cookies.get(SESSION_COOKIE_NAME) or websocket.query_params.get("token")
    user = get_current_user_from_token(token)
    if not user:
        await websocket.close(code=4401)
        return

    await ws_manager.connect_user(user["id"], websocket)
    # Send initial real device status snapshot
    await websocket.send_json({"type": "device_status", **get_device_status()})

    try:
        while True:
            data = await websocket.receive_json()
            if isinstance(data, dict) and data.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        await ws_manager.disconnect_user(user["id"], websocket)
    except Exception:
        await ws_manager.disconnect_user(user["id"], websocket)


# ==================== WEBSOCKET: PHYSICAL ESP32 HARDWARE ====================
@app.websocket("/ws/device")
async def ws_device_endpoint(websocket: WebSocket):
    device_id = websocket.headers.get("x-device-id") or websocket.query_params.get("device_id")
    device_token = websocket.headers.get("x-device-token") or websocket.query_params.get("token")

    if not device_id or not device_token:
        await websocket.close(code=4401)
        return

    device = authenticate_device(device_id, device_token)
    if not device:
        await websocket.close(code=4401)
        return

    await ws_manager.connect_device(device["id"], websocket)
    dev_row = set_device_connected(device["id"], True)

    await ws_manager.broadcast_all_users(
        {
            "type": "device_status",
            "connected": True,
            "device_id": device["id"],
            "last_seen": dev_row.get("last_seen"),
        }
    )

    # Dispatch any queued messages that arrived while ESP32 was offline
    await dispatch_pending_messages_to_device(device["id"], device["user_id"])

    try:
        while True:
            payload = await websocket.receive_json()
            if not isinstance(payload, dict):
                continue

            touch_device(device["id"])
            msg_type = payload.get("type")

            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})

            elif msg_type == "ack_received":
                message_id = int(payload["message_id"])
                await update_message_status(message_id, "delivered")

            elif msg_type == "display_progress":
                message_id = int(payload["message_id"])
                current_index = int(payload.get("current_index", 0))
                total_chars = int(payload.get("total_chars", 0))
                current_char = str(payload.get("current_char", ""))
                status = str(payload.get("status", "displaying"))
                if status not in ("displaying", "displayed"):
                    status = "displaying"

                progress = record_display_progress(
                    device["id"], message_id, current_index, total_chars, current_char, status
                )
                await ws_manager.broadcast_all_users({"type": "display_progress", **progress})
                await update_message_status(message_id, status)

            elif msg_type == "braille_message":
                text = str(payload.get("text", "")).strip()
                if not text and isinstance(payload.get("cells"), list):
                    text, _ = decode_braille_cells(payload["cells"])
                if text:
                    created = await create_blind_outgoing_message(
                        blind_user_id=device["user_id"],
                        content=text,
                        message_type="braille",
                    )
                    await websocket.send_json(
                        {
                            "type": "braille_message_ack",
                            "ok": True,
                            "message_id": created["id"] if created else None,
                        }
                    )

            elif msg_type == "input_mode":
                mode = str(payload.get("mode", "BRAILLE_MODE"))
                voice_status = payload.get("voice_status")
                set_input_mode(device["id"], mode, voice_status)
                await ws_manager.broadcast_all_users(
                    {"type": "input_mode", "mode": mode, "voice_status": voice_status or "IDLE"}
                )

    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        await ws_manager.disconnect_device(device["id"], websocket)
        if not ws_manager.is_device_online(device["id"]):
            dev_row = set_device_connected(device["id"], False)
            await ws_manager.broadcast_all_users(
                {
                    "type": "device_status",
                    "connected": False,
                    "device_id": device["id"],
                    "last_seen": dev_row.get("last_seen"),
                }
            )


# ==================== STATIC FRONTEND SERVING ====================
@app.get("/")
def serve_index():
    return FileResponse(FRONTEND_DIR / "index.html")


app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
