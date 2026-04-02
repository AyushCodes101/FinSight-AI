from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class BudgetModel(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    id: str | None = None
    user_id: str = Field(..., min_length=1, max_length=100)
    monthly_limit: float = Field(..., gt=0)
    month: str | None = Field(default=None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    category_limits: dict[str, float] = Field(default_factory=dict)
    created_at: datetime | None = None


class SetBudgetRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    monthly_limit: float = Field(..., gt=0)
    month: str | None = Field(default=None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    category_limits: dict[str, float] = Field(default_factory=dict)


class BudgetResponse(BaseModel):
    id: str
    user_id: str
    monthly_limit: float
    month: str | None = None
    category_limits: dict[str, float] = Field(default_factory=dict)
    created_at: datetime | None = None
    updated_at: datetime | None = None
