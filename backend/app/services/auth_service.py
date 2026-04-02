import hashlib
import re
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

from pymongo.collection import Collection
from pymongo.errors import DuplicateKeyError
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


def _build_session_expiry(now: datetime) -> datetime | None:
    if settings.session_expiry_days <= 0:
        return None
    return now + timedelta(days=settings.session_expiry_days)


def _normalize_avatar_data(avatar_base64: str | None) -> str | None:
    if not avatar_base64:
        return None
    cleaned = avatar_base64.strip()
    if not cleaned:
        return None
    if len(cleaned) > 2_500_000:
        raise AuthServiceError("Avatar image is too large. Please choose a smaller image.")
    if cleaned.startswith("data:image"):
        return cleaned
    return f"data:image/jpeg;base64,{cleaned}"


def _user_public_shape(user_document: dict[str, Any]) -> dict[str, Any]:
    serialized = serialize_mongo_document(user_document)
    serialized.setdefault("display_name", None)
    serialized.setdefault("email", None)
    serialized.setdefault("phone", None)
    serialized.setdefault("avatar_data_uri", None)
    serialized.setdefault("auth_provider", "otp")
    return serialized


def request_otp(
    *,
    users_collection: Collection,
    otp_collection: Collection,
    identifier: str,
    channel: str,
    auth_intent: str = "signin",
) -> dict[str, Any]:
    normalized_identifier = _normalize_identifier(identifier, channel)
    user_id = f"{channel}:{normalized_identifier}"
    existing_user = users_collection.find_one({"user_id": user_id})
    if auth_intent == "signin":
        if not existing_user or not existing_user.get("is_registered"):
            raise AuthServiceError(f"{channel.title()} is not registered. Please sign up first.")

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
        "auth_intent": auth_intent,
        "created_at": now,
    }

    try:
        if auth_intent == "signup":
            if existing_user and existing_user.get("is_registered"):
                raise AuthServiceError("Account already exists. Please sign in instead.")

            identifier_fields: dict[str, str] = {}
            if channel == "email":
                identifier_fields["email"] = normalized_identifier
            elif channel == "phone":
                identifier_fields["phone"] = normalized_identifier

            users_collection.update_one(
                {"user_id": user_id},
                {
                    "$setOnInsert": {
                        "user_id": user_id,
                        **identifier_fields,
                        "display_name": None,
                        "avatar_data_uri": None,
                        "is_registered": False,
                        "auth_provider": channel,
                        "created_at": now,
                    },
                    "$set": {"updated_at": now},
                },
                upsert=True,
            )
        otp_collection.insert_one(otp_document)
    except DuplicateKeyError as exc:
        duplicate_field = ""
        details = str(exc).lower()
        if "email" in details:
            duplicate_field = "email"
        elif "phone" in details:
            duplicate_field = "phone"

        if duplicate_field:
            raise AuthServiceError(
                f"{duplicate_field.title()} already exists. Please use login or a different {duplicate_field}."
            ) from exc
        raise AuthServiceError("Account already exists. Please sign in instead.") from exc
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
    avatar_base64: str | None = None,
    auth_intent: str = "signin",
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
    if otp_document.get("auth_intent", "signin") != auth_intent:
        raise AuthServiceError("OTP session intent mismatch. Please request OTP again.")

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

    user_id = f"{channel}:{normalized_identifier}"
    existing_user = users_collection.find_one({"user_id": user_id})
    if auth_intent == "signin":
        if not existing_user or not existing_user.get("is_registered"):
            raise AuthServiceError(f"{channel.title()} is not registered. Please sign up first.")
    if auth_intent == "signup" and existing_user and existing_user.get("is_registered"):
        raise AuthServiceError("Account already exists. Please sign in instead.")

    user_update = {
        "updated_at": now,
        "auth_provider": channel,
        "is_registered": True,
        "last_verified_at": now,
    }
    if channel == "email":
        user_update["email"] = normalized_identifier
    elif channel == "phone":
        user_update["phone"] = normalized_identifier
    if display_name:
        user_update["display_name"] = display_name.strip()
    normalized_avatar_data = _normalize_avatar_data(avatar_base64)
    if normalized_avatar_data:
        user_update["avatar_data_uri"] = normalized_avatar_data

    users_collection.update_one(
        {"user_id": user_id},
        {"$set": user_update, "$setOnInsert": {"created_at": now}},
        upsert=True,
    )
    user_document = users_collection.find_one({"user_id": user_id})
    if not user_document:
        raise AuthServiceError("Unable to fetch authenticated user.")

    access_token = _create_session_token()
    sessions_collection.insert_one(
        {
            "access_token": access_token,
            "user_id": user_document["user_id"],
            "created_at": now,
            "expires_at": _build_session_expiry(now),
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
    avatar_base64: str | None = None,
    auth_intent: str = "signin",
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
    existing_user = users_collection.find_one({"user_id": user_id})
    if auth_intent == "signin":
        if not existing_user or not existing_user.get("is_registered"):
            raise AuthServiceError("Email is not registered. Please sign up first.")
    if auth_intent == "signup" and existing_user and existing_user.get("is_registered"):
        raise AuthServiceError("Account already exists. Please sign in instead.")

    normalized_avatar_data = _normalize_avatar_data(avatar_base64)

    users_collection.update_one(
        {"user_id": user_id},
        {
            "$set": {
                "email": email,
                "display_name": display_name,
                "auth_provider": "google",
                "is_registered": True,
                "updated_at": now,
            },
            "$setOnInsert": {"created_at": now, "avatar_data_uri": None},
        },
        upsert=True,
    )
    if normalized_avatar_data:
        users_collection.update_one(
            {"user_id": user_id},
            {"$set": {"avatar_data_uri": normalized_avatar_data, "updated_at": now}},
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
            "expires_at": _build_session_expiry(now),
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

    if settings.session_expiry_days > 0:
        sessions_collection.update_one(
            {"_id": session["_id"]},
            {"$set": {"expires_at": now + timedelta(days=settings.session_expiry_days)}},
        )

    user_document = users_collection.find_one({"user_id": session["user_id"]})
    if not user_document:
        raise AuthServiceError("Authenticated user not found.")
    return _user_public_shape(user_document)


def _extract_identifier_from_user_id(user_id: str) -> str | None:
    for prefix in ("email:", "phone:", "google:"):
        if user_id.startswith(prefix):
            return user_id.split(":", 1)[1]
    return None


def delete_account(
    *,
    users_collection: Collection,
    sessions_collection: Collection,
    expenses_collection: Collection,
    budgets_collection: Collection,
    recurring_collection: Collection,
    goals_collection: Collection,
    otp_collection: Collection,
    access_token: str,
) -> dict[str, Any]:
    if not access_token:
        raise AuthServiceError("Access token is required for account deletion.")

    now = datetime.now(UTC)
    session = sessions_collection.find_one(
        {"access_token": access_token, "revoked": {"$ne": True}}
    )
    if not session:
        raise AuthServiceError("Invalid session token.")

    user_id = str(session.get("user_id", "")).strip()
    if not user_id:
        raise AuthServiceError("Session does not contain a valid user id.")

    user_document = users_collection.find_one({"user_id": user_id})
    if not user_document:
        raise AuthServiceError("Authenticated user not found.")

    expense_result = expenses_collection.delete_many({"user_id": user_id})
    budget_result = budgets_collection.delete_many({"user_id": user_id})
    recurring_result = recurring_collection.delete_many({"user_id": user_id})
    goals_result = goals_collection.delete_many({"user_id": user_id})
    user_result = users_collection.delete_one({"user_id": user_id})
    if user_result.deleted_count == 0:
        raise AuthServiceError("Account was not deleted. Please try again.")

    identifier = _extract_identifier_from_user_id(user_id)
    otp_query: dict[str, Any] = {"_id": {"$exists": False}}
    if identifier:
        otp_query = {"identifier": identifier}
    otp_result = otp_collection.delete_many(otp_query)

    sessions_collection.update_many(
        {"user_id": user_id},
        {"$set": {"revoked": True, "revoked_at": now, "deleted_with_account": True}},
    )

    return {
        "message": "Account deleted successfully.",
        "user_id": user_id,
        "deleted_expense_count": int(expense_result.deleted_count),
        "deleted_budget_count": int(budget_result.deleted_count),
        "deleted_otp_count": int(otp_result.deleted_count),
        "deleted_recurring_count": int(recurring_result.deleted_count),
        "deleted_goal_count": int(goals_result.deleted_count),
    }
