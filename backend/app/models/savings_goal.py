from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class SavingsGoalRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    title: str = Field(..., min_length=2, max_length=120)
    target_amount: float = Field(..., gt=0)
    current_amount: float = Field(default=0, ge=0)
    target_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=280)


class UpdateSavingsGoalRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    title: str | None = Field(default=None, min_length=2, max_length=120)
    target_amount: float | None = Field(default=None, gt=0)
    current_amount: float | None = Field(default=None, ge=0)
    target_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=280)
    status: str | None = Field(default=None, max_length=20)


class GoalContributionRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    amount: float = Field(..., gt=0)


class DeleteSavingsGoalRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)


class SavingsGoalResponse(BaseModel):
    id: str
    user_id: str
    title: str
    target_amount: float
    current_amount: float
    progress_percentage: float
    remaining_amount: float
    target_date: datetime | None = None
    estimated_months_to_target: float | None = None
    notes: str | None = None
    status: str
    created_at: datetime
    updated_at: datetime | None = None


class SavingsGoalsResponse(BaseModel):
    user_id: str
    total_count: int
    goals: list[SavingsGoalResponse]
