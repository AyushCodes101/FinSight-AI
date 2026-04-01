from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class UserModel(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    id: str | None = None
    user_id: str = Field(..., min_length=1, max_length=100)
    name: str | None = Field(default=None, max_length=120)
    email: str | None = Field(default=None, max_length=120)
    created_at: datetime | None = None

