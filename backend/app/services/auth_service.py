import hashlib
import re
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

from pymongo.collection import Collection
from pymongo.errors import PyMongoError

from app.config.settings import settings
from app.utils.serializers import serialize_mongo_document

EMAIL_REGEX = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
PHONE_REGEX = re.compile(r"^\+?[0-9]{8,15}$")


class AuthServiceError(Exception):
    pass


def _to_utc_datetime(value: Any) -> datetime | None:
    if not isinstance(value, datetime):
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _normalize_identifier(identifier: str, channel: str) -> str:
    normalized = identifier.strip()
    if channel == "email":
        normalized = normalized.lower()
        if not EMAIL_REGEX.match(normalized):
            raise AuthServiceError("Invalid email format.")
        return normalized

    normalized = normalized.replace(" ", "")
    if not PHONE_REGEX.match(normalized):
        raise AuthServiceError("Invalid phone number format.")
    return normalized


def _generate_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def _hash_otp(identifier: str, otp: str, session_id: str) -> str:
    payload = f"{identifier}:{otp}:{session_id}:{settings.otp_secret}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _create_session_token() -> str:
    return secrets.token_urlsafe(36)


def _user_public_shape(user_document: dict[str, Any]) -> dict[str, Any]:
    serialized = serialize_mongo_document(user_document)
    serialized.setdefault("display_name", None)
    serialized.setdefault("email", None)
    serialized.setdefault("phone", None)
    serialized.setdefault("auth_provider", "otp")
    return serialized


def request_otp(
    *,
    users_collection: Collection,
    otp_collection: Collection,
    identifier: str,
    channel: str,
) -> dict[str, Any]:
    normalized_identifier = _normalize_identifier(identifier, channel)
    now = datetime.now(UTC)
    otp_code = _generate_otp()
    otp_session_id = secrets.token_urlsafe(16)
    expires_at = now + timedelta(minutes=settings.otp_expiry_minutes)

    otp_document = {
        "identifier": normalized_identifier,
        "channel": channel,
        "otp_session_id": otp_session_id,
        "otp_hash": _hash_otp(normalized_identifier, otp_code, otp_session_id),
        "expires_at": expires_at,
        "attempt_count": 0,
        "verified": False,
        "created_at": now,
    }

    try:
        users_collection.update_one(
            {"user_id": f"{channel}:{normalized_identifier}"},
            {
                "$setOnInsert": {
                    "user_id": f"{channel}:{normalized_identifier}",
                    "email": normalized_identifier if channel == "email" else None,
                    "phone": normalized_identifier if channel == "phone" else None,
                    "display_name": None,
                    "auth_provider": channel,
                    "created_at": now,
                },
                "$set": {"updated_at": now},
            },
            upsert=True,
        )
        otp_collection.insert_one(otp_document)
    except PyMongoError as exc:
        raise AuthServiceError("Unable to create OTP session.") from exc

    return {
        "message": f"OTP generated for {channel}.",
        "otp_session_id": otp_session_id,
        "expires_at": expires_at,
        "dev_otp": otp_code if settings.allow_dev_otp_preview else None,
    }


def verify_otp(
    *,
    users_collection: Collection,
    otp_collection: Collection,
    sessions_collection: Collection,
    identifier: str,
    channel: str,
    otp: str,
    otp_session_id: str,
    display_name: str | None = None,
) -> dict[str, Any]:
    normalized_identifier = _normalize_identifier(identifier, channel)
    now = datetime.now(UTC)

    otp_document = otp_collection.find_one(
        {
            "identifier": normalized_identifier,
            "channel": channel,
            "otp_session_id": otp_session_id,
        }
    )
    if not otp_document:
        raise AuthServiceError("OTP session not found.")
    if otp_document.get("verified"):
        raise AuthServiceError("OTP already used.")
    otp_expires_at = _to_utc_datetime(otp_document.get("expires_at"))
    if otp_expires_at and otp_expires_at < now:
        raise AuthServiceError("OTP has expired.")
    if int(otp_document.get("attempt_count", 0)) >= 5:
        raise AuthServiceError("Maximum OTP attempts exceeded.")

    hashed_input = _hash_otp(normalized_identifier, otp, otp_session_id)
    if hashed_input != otp_document.get("otp_hash"):
        otp_collection.update_one(
            {"_id": otp_document["_id"]},
            {"$inc": {"attempt_count": 1}, "$set": {"updated_at": now}},
        )
        raise AuthServiceError("Invalid OTP.")

    otp_collection.update_one(
        {"_id": otp_document["_id"]},
        {"$set": {"verified": True, "verified_at": now, "updated_at": now}},
    )

    user_update = {
        "email": normalized_identifier if channel == "email" else None,
        "phone": normalized_identifier if channel == "phone" else None,
        "updated_at": now,
        "auth_provider": channel,
    }
    if display_name:
        user_update["display_name"] = display_name.strip()

    users_collection.update_one(
        {"user_id": f"{channel}:{normalized_identifier}"},
        {"$set": user_update, "$setOnInsert": {"created_at": now}},
        upsert=True,
    )
    user_document = users_collection.find_one({"user_id": f"{channel}:{normalized_identifier}"})
    if not user_document:
        raise AuthServiceError("Unable to fetch authenticated user.")

    access_token = _create_session_token()
    sessions_collection.insert_one(
        {
            "access_token": access_token,
            "user_id": user_document["user_id"],
            "created_at": now,
            "expires_at": now + timedelta(days=7),
            "revoked": False,
        }
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": _user_public_shape(user_document),
    }


def _verify_google_id_token(id_token: str) -> dict[str, Any]:
    if settings.google_login_mock_enabled:
        if id_token.startswith("google_mock:"):
            email = id_token.split("google_mock:", 1)[1].strip().lower()
            if not EMAIL_REGEX.match(email):
                raise AuthServiceError("Mock Google token format invalid.")
            return {"email": email, "display_name": email.split("@")[0]}
        raise AuthServiceError("Mock Google login expects token format: google_mock:<email>")

    try:
        from google.auth.transport import requests as google_requests  # type: ignore
        from google.oauth2 import id_token as google_id_token  # type: ignore
    except Exception as exc:  # noqa: BLE001
        raise AuthServiceError("google-auth package missing for real Google token verification.") from exc

    try:
        info = google_id_token.verify_oauth2_token(
            id_token,
            google_requests.Request(),
            settings.google_client_id or None,
        )
    except Exception as exc:  # noqa: BLE001
        raise AuthServiceError("Google token verification failed.") from exc

    email = str(info.get("email", "")).lower()
    if not EMAIL_REGEX.match(email):
        raise AuthServiceError("Google token did not include a valid email.")

    return {
        "email": email,
        "display_name": info.get("name"),
    }


def login_with_google(
    *,
    users_collection: Collection,
    sessions_collection: Collection,
    id_token: str,
    fallback_email: str | None = None,
    fallback_display_name: str | None = None,
) -> dict[str, Any]:
    now = datetime.now(UTC)
    token_info = _verify_google_id_token(id_token)
    email = str(token_info.get("email") or fallback_email or "").lower().strip()
    if not EMAIL_REGEX.match(email):
        raise AuthServiceError("Valid email is required for Google login.")

    display_name = (
        str(token_info.get("display_name") or fallback_display_name or "").strip()
        or email.split("@")[0]
    )

    user_id = f"google:{email}"
    users_collection.update_one(
        {"user_id": user_id},
        {
            "$set": {
                "email": email,
                "display_name": display_name,
                "auth_provider": "google",
                "updated_at": now,
            },
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )
    user_document = users_collection.find_one({"user_id": user_id})
    if not user_document:
        raise AuthServiceError("Unable to fetch authenticated Google user.")

    access_token = _create_session_token()
    sessions_collection.insert_one(
        {
            "access_token": access_token,
            "user_id": user_id,
            "created_at": now,
            "expires_at": now + timedelta(days=7),
            "revoked": False,
        }
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": _user_public_shape(user_document),
    }


def logout_session(*, sessions_collection: Collection, access_token: str) -> None:
    if not access_token:
        raise AuthServiceError("Access token is required for logout.")
    result = sessions_collection.update_one(
        {"access_token": access_token},
        {"$set": {"revoked": True, "revoked_at": datetime.now(UTC)}},
    )
    if result.matched_count == 0:
        raise AuthServiceError("Session not found.")


def get_user_from_token(
    *,
    users_collection: Collection,
    sessions_collection: Collection,
    access_token: str,
) -> dict[str, Any]:
    if not access_token:
        raise AuthServiceError("Access token missing.")
    now = datetime.now(UTC)
    session = sessions_collection.find_one(
        {"access_token": access_token, "revoked": {"$ne": True}}
    )
    if not session:
        raise AuthServiceError("Invalid session token.")
    session_expires_at = _to_utc_datetime(session.get("expires_at"))
    if session_expires_at and session_expires_at < now:
        raise AuthServiceError("Session token has expired.")

    user_document = users_collection.find_one({"user_id": session["user_id"]})
    if not user_document:
        raise AuthServiceError("Authenticated user not found.")
    return _user_public_shape(user_document)
