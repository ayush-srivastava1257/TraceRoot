from __future__ import annotations

import base64
import hashlib
from typing import Optional

from cryptography.fernet import Fernet, InvalidToken
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from app.config import settings

SESSION_COOKIE_NAME = "traceroot_session"
OAUTH_STATE_COOKIE_NAME = "traceroot_oauth_state"


def _get_fernet() -> Fernet:
    """Derive a stable Fernet key from TOKEN_ENCRYPTION_KEY or SESSION_SECRET."""
    raw = settings.token_encryption_key or settings.session_secret
    digest = hashlib.sha256(raw.encode("utf-8")).digest()
    key = base64.urlsafe_b64encode(digest)
    return Fernet(key)


def encrypt_secret(plaintext: str) -> str:
    return _get_fernet().encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str) -> Optional[str]:
    if not ciphertext:
        return None
    try:
        return _get_fernet().decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except (InvalidToken, ValueError):
        return None


def _get_serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(settings.session_secret, salt="traceroot-session-v1")


def sign_session(payload: dict) -> str:
    return _get_serializer().dumps(payload)


def verify_session(token: str, max_age_seconds: int = 60 * 60 * 24 * 7) -> Optional[dict]:
    if not token:
        return None
    try:
        data = _get_serializer().loads(token, max_age=max_age_seconds)
        return data if isinstance(data, dict) else None
    except (BadSignature, SignatureExpired):
        return None


def sign_oauth_state(state: str) -> str:
    s = URLSafeTimedSerializer(settings.session_secret, salt="traceroot-oauth-state")
    return s.dumps({"state": state})


def verify_oauth_state(token: str, max_age_seconds: int = 600) -> Optional[str]:
    s = URLSafeTimedSerializer(settings.session_secret, salt="traceroot-oauth-state")
    try:
        data = s.loads(token, max_age=max_age_seconds)
        return data.get("state") if isinstance(data, dict) else None
    except (BadSignature, SignatureExpired):
        return None
