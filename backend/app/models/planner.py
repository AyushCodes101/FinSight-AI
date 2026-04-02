from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class WhatIfPlannerRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    no_spend_days: int = Field(default=0, ge=0, le=31)
    global_cut_percentage: float = Field(default=0, ge=0, le=100)
    category_reduction_percentages: dict[str, float] = Field(default_factory=dict)


class WhatIfPlannerResponse(BaseModel):
    user_id: str
    baseline_projected_month_end: float
    projected_with_plan: float
    potential_savings: float
    projected_budget_utilization: float | None = None
    monthly_budget: float | None = None
    scenario_summary: str
    generated_at: datetime


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=1200)


class AssistantChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    message: str = Field(..., min_length=1, max_length=1200)
    history: list[ChatMessage] = Field(default_factory=list)


class AssistantChatResponse(BaseModel):
    user_id: str
    reply: str
    suggestions: list[str]
    generated_at: datetime
