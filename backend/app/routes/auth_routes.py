import logging

from fastapi import APIRouter, Header, HTTPException, status
from pymongo.errors import PyMongoError

from app.config.database import get_collection
from app.models.auth import (
    AuthTokenResponse,
    AuthUserResponse,
    DeleteAccountResponse,
    GoogleLoginRequest,
    LogoutRequest,
    RequestOtpRequest,
    RequestOtpResponse,
    VerifyOtpRequest,
)
from app.services.auth_service import (
    AuthServiceError,
    delete_account,
    get_user_from_token,
    login_with_google,
    logout_session,
    request_otp,
    verify_otp,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["Auth"])


def _extract_token(authorization: str | None, body_token: str | None) -> str:
    if body_token:
        return body_token.strip()
    if authorization and authorization.lower().startswith("bearer "):
        return authorization.split(" ", 1)[1].strip()
    return ""


@router.post("/request-otp", response_model=RequestOtpResponse)
def auth_request_otp(payload: RequestOtpRequest) -> RequestOtpResponse:
    users_collection = get_collection("users")
    otp_collection = get_collection("auth_otps")

    try:
        result = request_otp(
            users_collection=users_collection,
            otp_collection=otp_collection,
            identifier=payload.identifier,
            channel=payload.channel,
            auth_intent=payload.auth_intent,
        )
        return RequestOtpResponse(**result)
    except AuthServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except PyMongoError as exc:
        logger.exception("OTP request failed.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to request OTP.",
        ) from exc


@router.post("/verify-otp", response_model=AuthTokenResponse)
def auth_verify_otp(payload: VerifyOtpRequest) -> AuthTokenResponse:
    users_collection = get_collection("users")
    otp_collection = get_collection("auth_otps")
    sessions_collection = get_collection("sessions")

    try:
        result = verify_otp(
            users_collection=users_collection,
            otp_collection=otp_collection,
            sessions_collection=sessions_collection,
            identifier=payload.identifier,
            channel=payload.channel,
            otp=payload.otp,
            otp_session_id=payload.otp_session_id,
            display_name=payload.display_name,
            avatar_base64=payload.avatar_base64,
            auth_intent=payload.auth_intent,
        )
        return AuthTokenResponse(**result)
    except AuthServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except PyMongoError as exc:
        logger.exception("OTP verification failed.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to verify OTP.",
        ) from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("Unexpected error while verifying OTP.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unexpected error while verifying OTP.",
        ) from exc


@router.post("/google-login", response_model=AuthTokenResponse)
def auth_google_login(payload: GoogleLoginRequest) -> AuthTokenResponse:
    users_collection = get_collection("users")
    sessions_collection = get_collection("sessions")

    try:
        result = login_with_google(
            users_collection=users_collection,
            sessions_collection=sessions_collection,
            id_token=payload.id_token,
            fallback_email=payload.email,
            fallback_display_name=payload.display_name,
            avatar_base64=payload.avatar_base64,
            auth_intent=payload.auth_intent,
        )
        return AuthTokenResponse(**result)
    except AuthServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except PyMongoError as exc:
        logger.exception("Google login failed.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to process Google login.",
        ) from exc


@router.post("/logout")
def auth_logout(
    payload: LogoutRequest,
    authorization: str | None = Header(default=None),
) -> dict[str, str]:
    sessions_collection = get_collection("sessions")
    token = _extract_token(authorization, payload.access_token)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Access token required for logout.",
        )

    try:
        logout_session(
            sessions_collection=sessions_collection,
            access_token=token,
        )
        return {"message": "Logged out successfully."}
    except AuthServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except PyMongoError as exc:
        logger.exception("Logout failed.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to logout.",
        ) from exc


@router.get("/me", response_model=AuthUserResponse)
def auth_me(authorization: str | None = Header(default=None)) -> AuthUserResponse:
    token = _extract_token(authorization, None)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization token missing.",
        )
    users_collection = get_collection("users")
    sessions_collection = get_collection("sessions")

    try:
        user = get_user_from_token(
            users_collection=users_collection,
            sessions_collection=sessions_collection,
            access_token=token,
        )
        return AuthUserResponse(**user)
    except AuthServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc
    except PyMongoError as exc:
        logger.exception("Me endpoint failed.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to fetch current user.",
        ) from exc


@router.post("/delete-account", response_model=DeleteAccountResponse)
def auth_delete_account(
    payload: LogoutRequest,
    authorization: str | None = Header(default=None),
) -> DeleteAccountResponse:
    token = _extract_token(authorization, payload.access_token)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Access token required for account deletion.",
        )

    users_collection = get_collection("users")
    sessions_collection = get_collection("sessions")
    expenses_collection = get_collection("expenses")
    budgets_collection = get_collection("budgets")
    recurring_collection = get_collection("recurring_expenses")
    goals_collection = get_collection("savings_goals")
    otp_collection = get_collection("auth_otps")

    try:
        result = delete_account(
            users_collection=users_collection,
            sessions_collection=sessions_collection,
            expenses_collection=expenses_collection,
            budgets_collection=budgets_collection,
            recurring_collection=recurring_collection,
            goals_collection=goals_collection,
            otp_collection=otp_collection,
            access_token=token,
        )
        return DeleteAccountResponse(**result)
    except AuthServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except PyMongoError as exc:
        logger.exception("Account deletion failed.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete account.",
        ) from exc
