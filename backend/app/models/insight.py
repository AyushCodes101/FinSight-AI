from datetime import datetime

from pydantic import BaseModel


class OverspendingInsight(BaseModel):
    is_overspending: bool
    budget_limit: float | None = None
    current_spent: float
    utilization_percentage: float | None = None
    message: str


class CategoryBreakdown(BaseModel):
    category: str
    total: float
    count: int
    percentage: float


class MonthlyTrend(BaseModel):
    month: str
    total: float
    transaction_count: int
    change_percentage: float | None = None


class PredictiveAnalysis(BaseModel):
    next_month_estimate: float
    projected_month_end: float
    trend_direction: str
    confidence_score: float
    predicted_budget_utilization: float | None = None
    rationale: str


class InsightResponse(BaseModel):
    user_id: str
    total_spent: float
    monthly_spent: float
    expense_count: int
    overspending: OverspendingInsight
    category_breakdown: list[CategoryBreakdown]
    monthly_trends: list[MonthlyTrend]
    predictive_analysis: PredictiveAnalysis
    recommendations: list[str]
    ai_summary: str
    ai_recommendations: list[str]
    ai_risk_level: str
    generated_at: datetime
