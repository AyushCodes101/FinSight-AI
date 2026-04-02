from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class RequestOtpRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    identifier: str = Field(..., min_length=4, max_length=150)
    channel: Literal["phone", "email"]
    auth_intent: Literal["signin", "signup"] = "signin"


class RequestOtpResponse(BaseModel):
    message: str
    otp_session_id: str
    expires_at: datetime
    dev_otp: str | None = None


class VerifyOtpRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    identifier: str = Field(..., min_length=4, max_length=150)
    channel: Literal["phone", "email"]
    otp: str = Field(..., min_length=4, max_length=10)
    otp_session_id: str
    display_name: str | None = Field(default=None, max_length=120)
    avatar_base64: str | None = Field(default=None, max_length=3_000_000)
    auth_intent: Literal["signin", "signup"] = "signin"


class GoogleLoginRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    id_token: str = Field(..., min_length=8)
    email: str | None = Field(default=None, max_length=150)
    display_name: str | None = Field(default=None, max_length=120)
    avatar_base64: str | None = Field(default=None, max_length=3_000_000)
    auth_intent: Literal["signin", "signup"] = "signin"


class LogoutRequest(BaseModel):
    access_token: str | None = None


class DeleteAccountResponse(BaseModel):
    message: str
    user_id: str
    deleted_expense_count: int
    deleted_budget_count: int
    deleted_otp_count: int
    deleted_recurring_count: int = 0
    deleted_goal_count: int = 0


class AuthUserResponse(BaseModel):
    id: str
    user_id: str
    email: str | None = None
    phone: str | None = None
    display_name: str | None = None
    avatar_data_uri: str | None = None
    auth_provider: str
    created_at: datetime | None = None
    updated_at: datetime | None = None


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AuthUserResponse
