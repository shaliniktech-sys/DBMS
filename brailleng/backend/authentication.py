"""Authentication, password hashing, session cookies, and device token verification."""

import hashlib
import hmac
import os
import secrets
from datetime import datetime, timezone
from typing import Optional

from fastapi import Cookie, Depends, Header, HTTPException, Response, status
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from backend.database import get_db

SESSION_COOKIE_NAME = "brailleng_session"


def _get_secret_key() -> str:
    return os.getenv("SECRET_KEY", "dev-insecure-secret-change-in-env")


def _get_serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(_get_secret_key(), salt="brailleng-session-v1")


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 200_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, hex_hash = stored_hash.split("$", 1)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 200_000)
    return hmac.compare_digest(dk.hex(), hex_hash)


def hash_device_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def verify_device_token(token: str, stored_hash: str) -> bool:
    return hmac.compare_digest(hash_device_token(token), stored_hash)


def create_session_token(user_id: int, role: str) -> str:
    return _get_serializer().dumps({"uid": user_id, "role": role})


def decode_session_token(token: str) -> Optional[dict]:
    max_age = int(os.getenv("SESSION_EXPIRE_HOURS", "24")) * 3600
    try:
        data = _get_serializer().loads(token, max_age=max_age)
        if not isinstance(data, dict) or "uid" not in data:
            return None
        return data
    except (BadSignature, SignatureExpired):
        return None


def set_session_cookie(response: Response, token: str) -> None:
    max_age = int(os.getenv("SESSION_EXPIRE_HOURS", "24")) * 3600
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        max_age=max_age,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")


def get_user_by_id(user_id: int) -> Optional[dict]:
    with get_db() as conn:
        row = conn.execute(
            "SELECT id, name, email, role, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        return dict(row) if row else None


def get_current_user_from_token(token: Optional[str]) -> Optional[dict]:
    if not token:
        return None
    payload = decode_session_token(token)
    if not payload:
        return None
    return get_user_by_id(int(payload["uid"]))


def require_user(
    brailleng_session: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
) -> dict:
    token = brailleng_session
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
    user = get_current_user_from_token(token)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    return user


def register_sighted_user(name: str, email: str, password: str) -> dict:
    clean_name = name.strip()
    clean_email = email.strip().lower()
    if len(clean_name) < 2:
        raise HTTPException(status_code=400, detail="Name must be at least 2 characters.")
    if "@" not in clean_email or "." not in clean_email:
        raise HTTPException(status_code=400, detail="Valid email address is required.")
    if len(password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")

    now = datetime.now(timezone.utc).isoformat()
    pw_hash = hash_password(password)

    with get_db() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (clean_email,)).fetchone()
        if existing:
            raise HTTPException(status_code=409, detail="An account with this email already exists.")

        cursor = conn.execute(
            "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'sighted', ?)",
            (clean_name, clean_email, pw_hash, now),
        )
        user_id = cursor.lastrowid

        # Automatically ensure a conversation exists with the seeded demo blind user
        blind_row = conn.execute("SELECT id FROM users WHERE role = 'blind' LIMIT 1").fetchone()
        if blind_row:
            conn.execute(
                "INSERT OR IGNORE INTO conversations (sighted_user_id, blind_user_id, created_at) VALUES (?, ?, ?)",
                (user_id, blind_row["id"], now),
            )

        row = conn.execute(
            "SELECT id, name, email, role, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        return dict(row)


def authenticate_user(email: str, password: str) -> dict:
    clean_email = email.strip().lower()
    with get_db() as conn:
        row = conn.execute(
            "SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ?",
            (clean_email,),
        ).fetchone()
        if not row or not verify_password(password, row["password_hash"]):
            raise HTTPException(status_code=401, detail="Invalid email or password.")
        return {
            "id": row["id"],
            "name": row["name"],
            "email": row["email"],
            "role": row["role"],
            "created_at": row["created_at"],
        }
