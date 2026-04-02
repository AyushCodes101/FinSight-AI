from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class RecurringExpenseRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    merchant: str = Field(..., min_length=1, max_length=150)
    amount: float = Field(..., gt=0)
    category: str | None = Field(default=None, min_length=2, max_length=40)
    frequency: Literal["weekly", "monthly"] = "monthly"
    interval: int = Field(default=1, ge=1, le=12)
    start_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=240)
    active: bool = True


class UpdateRecurringExpenseRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    merchant: str | None = Field(default=None, min_length=1, max_length=150)
    amount: float | None = Field(default=None, gt=0)
    category: str | None = Field(default=None, min_length=2, max_length=40)
    frequency: Literal["weekly", "monthly"] | None = None
    interval: int | None = Field(default=None, ge=1, le=12)
    start_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=240)
    active: bool | None = None


class RecurringExpenseResponse(BaseModel):
    id: str
    user_id: str
    merchant: str
    amount: float
    category: str
    frequency: str
    interval: int
    start_date: datetime
    next_run_date: datetime
    notes: str | None = None
    active: bool
    created_at: datetime
    updated_at: datetime | None = None
    last_generated_at: datetime | None = None


class RecurringExpensesResponse(BaseModel):
    user_id: str
    total_count: int
    recurring_expenses: list[RecurringExpenseResponse]


class DeleteRecurringExpenseRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
