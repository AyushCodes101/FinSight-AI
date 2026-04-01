from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class AddExpenseRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    amount: float = Field(..., gt=0)
    merchant: str = Field(..., min_length=1, max_length=150)
    expense_date: datetime | None = None


class ExpenseResponse(BaseModel):
    id: str
    user_id: str
    amount: float
    merchant: str
    category: str
    expense_date: datetime
    created_at: datetime


class AddExpenseResponse(BaseModel):
    expense: ExpenseResponse
    message: str


class ExpensesResponse(BaseModel):
    user_id: str
    total_count: int
    expenses: list[ExpenseResponse]

