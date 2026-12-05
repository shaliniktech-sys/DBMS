"""Conversation and message persistence, authorization, and ESP32 dispatch."""

import json
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import HTTPException

from backend.braille import cells_to_compact_payload, text_to_braille_cells
from backend.database import get_db
from backend.device_manager import get_primary_device
from backend.websocket_manager import ws_manager


def _row_to_message(row) -> dict:
    return {
        "id": row["id"],
        "conversation_id": row["conversation_id"],
        "sender_id": row["sender_id"],
        "receiver_id": row["receiver_id"],
        "sender_name": row["sender_name"],
        "message_type": row["message_type"],
        "content": row["content"],
        "status": row["status"],
        "current_char_index": row["current_char_index"],
        "total_chars": row["total_chars"],
        "created_at": row["created_at"],
    }


def get_contacts_for_user(user: dict) -> List[dict]:
    with get_db() as conn:
        if user["role"] == "sighted":
            blind = conn.execute(
                "SELECT id, name, email, role FROM users WHERE role = 'blind' LIMIT 1"
            ).fetchone()
            if not blind:
                return []

            convo = conn.execute(
                "SELECT id FROM conversations WHERE sighted_user_id = ? AND blind_user_id = ?",
                (user["id"], blind["id"]),
            ).fetchone()
            if not convo:
                now = datetime.now(timezone.utc).isoformat()
                cur = conn.execute(
                    "INSERT INTO conversations (sighted_user_id, blind_user_id, created_at) VALUES (?, ?, ?)",
                    (user["id"], blind["id"], now),
                )
                convo_id = cur.lastrowid
            else:
                convo_id = convo["id"]

            dev = get_primary_device()
            device_online = bool(dev and dev["connection_status"] == "connected")
            return [
                {
                    "id": blind["id"],
                    "name": blind["name"],
                    "email": blind["email"],
                    "role": blind["role"],
                    "conversation_id": convo_id,
                    "online": ws_manager.is_user_online(blind["id"]) or device_online,
                    "device_connected": device_online,
                }
            ]
        else:
            rows = conn.execute(
                """
                SELECT c.id AS conversation_id, u.id, u.name, u.email, u.role,
                       MAX(m.created_at) AS last_msg_at
                FROM conversations c
                JOIN users u ON u.id = c.sighted_user_id
                LEFT JOIN messages m ON m.conversation_id = c.id
                WHERE c.blind_user_id = ?
                GROUP BY c.id, u.id, u.name, u.email, u.role
                ORDER BY COALESCE(last_msg_at, c.created_at) DESC
                """,
                (user["id"],),
            ).fetchall()
            return [
                {
                    "id": r["id"],
                    "name": r["name"],
                    "email": r["email"],
                    "role": r["role"],
                    "conversation_id": r["conversation_id"],
                    "online": ws_manager.is_user_online(r["id"]),
                }
                for r in rows
            ]


def get_conversation_for_user(conversation_id: int, user_id: int) -> dict:
    with get_db() as conn:
        row = conn.execute(
            "SELECT id, sighted_user_id, blind_user_id, created_at FROM conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        if user_id not in (row["sighted_user_id"], row["blind_user_id"]):
            raise HTTPException(status_code=403, detail="Not authorized to access this conversation.")
        return dict(row)


def get_messages_for_conversation(conversation_id: int, user: dict) -> List[dict]:
    get_conversation_for_user(conversation_id, user["id"])
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT m.*, u.name AS sender_name
            FROM messages m
            JOIN users u ON u.id = m.sender_id
            WHERE m.conversation_id = ?
            ORDER BY m.id ASC
            """,
            (conversation_id,),
        ).fetchall()
        return [_row_to_message(r) for r in rows]


async def send_message(user: dict, conversation_id: int, content: str, message_type: str = "text") -> dict:
    clean_content = content.strip()
    if not clean_content:
        raise HTTPException(status_code=400, detail="Message content cannot be empty.")
    if len(clean_content) > 500:
        raise HTTPException(status_code=400, detail="Message exceeds 500 character limit.")
    if message_type not in ("text", "braille", "voice"):
        raise HTTPException(status_code=400, detail="Invalid message type.")

    convo = get_conversation_for_user(conversation_id, user["id"])
    receiver_id = convo["blind_user_id"] if user["id"] == convo["sighted_user_id"] else convo["sighted_user_id"]

    cells = text_to_braille_cells(clean_content)
    compact_cells = cells_to_compact_payload(cells)
    now = datetime.now(timezone.utc).isoformat()

    with get_db() as conn:
        cursor = conn.execute(
            """
            INSERT INTO messages (
                conversation_id, sender_id, receiver_id, message_type,
                content, braille_cells_json, status, current_char_index, total_chars, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, 'sent', 0, ?, ?)
            """,
            (
                conversation_id,
                user["id"],
                receiver_id,
                message_type,
                clean_content,
                json.dumps(compact_cells),
                len(compact_cells),
                now,
            ),
        )
        msg_id = cursor.lastrowid
        row = conn.execute(
            """
            SELECT m.*, u.name AS sender_name
            FROM messages m
            JOIN users u ON u.id = m.sender_id
            WHERE m.id = ?
            """,
            (msg_id,),
        ).fetchone()
        msg_dict = _row_to_message(row)

    # Notify browser dashboards immediately
    await ws_manager.send_to_users([user["id"], receiver_id], {"type": "new_message", "message": msg_dict})

    # If directed to the blind user, forward to physical ESP32 if connected
    if receiver_id == convo["blind_user_id"]:
        dev = get_primary_device()
        if dev and ws_manager.is_device_online(dev["id"]):
            await ws_manager.send_to_device(
                dev["id"],
                {
                    "type": "braille_message",
                    "message_id": msg_dict["id"],
                    "conversation_id": conversation_id,
                    "sender_name": user["name"],
                    "text": clean_content,
                    "cells": compact_cells,
                },
            )

    return msg_dict


async def dispatch_pending_messages_to_device(device_id: str, blind_user_id: int) -> None:
    """When ESP32 connects, send any queued messages with status='sent'."""
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT m.*, u.name AS sender_name
            FROM messages m
            JOIN users u ON u.id = m.sender_id
            WHERE m.receiver_id = ? AND m.status = 'sent'
            ORDER BY m.id ASC
            """,
            (blind_user_id,),
        ).fetchall()

    for r in rows:
        cells = json.loads(r["braille_cells_json"]) if r["braille_cells_json"] else cells_to_compact_payload(text_to_braille_cells(r["content"]))
        await ws_manager.send_to_device(
            device_id,
            {
                "type": "braille_message",
                "message_id": r["id"],
                "conversation_id": r["conversation_id"],
                "sender_name": r["sender_name"],
                "text": r["content"],
                "cells": cells,
            },
        )


async def create_blind_outgoing_message(
    blind_user_id: int,
    content: str,
    message_type: str,
    conversation_id: Optional[int] = None,
) -> Optional[dict]:
    clean_content = content.strip()
    if not clean_content:
        return None

    with get_db() as conn:
        if conversation_id:
            convo = conn.execute(
                "SELECT id, sighted_user_id, blind_user_id FROM conversations WHERE id = ? AND blind_user_id = ?",
                (conversation_id, blind_user_id),
            ).fetchone()
        else:
            # Pick the conversation with the most recent message, or most recently created conversation
            convo = conn.execute(
                """
                SELECT c.id, c.sighted_user_id, c.blind_user_id
                FROM conversations c
                LEFT JOIN messages m ON m.conversation_id = c.id
                WHERE c.blind_user_id = ?
                GROUP BY c.id
                ORDER BY COALESCE(MAX(m.created_at), c.created_at) DESC
                LIMIT 1
                """,
                (blind_user_id,),
            ).fetchone()

        if not convo:
            return None

        now = datetime.now(timezone.utc).isoformat()
        cur = conn.execute(
            """
            INSERT INTO messages (
                conversation_id, sender_id, receiver_id, message_type,
                content, braille_cells_json, status, current_char_index, total_chars, created_at
            )
            VALUES (?, ?, ?, ?, ?, NULL, 'delivered', 0, 0, ?)
            """,
            (convo["id"], blind_user_id, convo["sighted_user_id"], message_type, clean_content, now),
        )
        msg_id = cur.lastrowid
        row = conn.execute(
            """
            SELECT m.*, u.name AS sender_name
            FROM messages m
            JOIN users u ON u.id = m.sender_id
            WHERE m.id = ?
            """,
            (msg_id,),
        ).fetchone()
        msg_dict = _row_to_message(row)

    await ws_manager.send_to_users(
        [convo["sighted_user_id"], blind_user_id],
        {"type": "new_message", "message": msg_dict},
    )
    return msg_dict


async def update_message_status(message_id: int, status: str) -> Optional[dict]:
    with get_db() as conn:
        conn.execute("UPDATE messages SET status = ? WHERE id = ?", (status, message_id))
        row = conn.execute(
            "SELECT id, sender_id, receiver_id, status FROM messages WHERE id = ?",
            (message_id,),
        ).fetchone()
        if not row:
            return None
        info = dict(row)

    await ws_manager.send_to_users(
        [info["sender_id"], info["receiver_id"]],
        {"type": "message_status", "message_id": message_id, "status": status},
    )
    return info
