from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AddExpenseRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    amount: float = Field(..., gt=0)
    merchant: str = Field(..., min_length=1, max_length=150)
    category: str | None = Field(default=None, min_length=2, max_length=40)
    expense_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=240)
    source: str | None = Field(default="manual", max_length=30)


class ExpenseResponse(BaseModel):
    id: str
    user_id: str
    amount: float
    merchant: str
    category: str
    expense_date: datetime
    created_at: datetime
    updated_at: datetime | None = None
    notes: str | None = None
    source: str | None = None
    recurring_expense_id: str | None = None
    parent_expense_id: str | None = None
    split_group_id: str | None = None


class AddExpenseResponse(BaseModel):
    expense: ExpenseResponse
    message: str


class ExpensesResponse(BaseModel):
    user_id: str
    total_count: int
    expenses: list[ExpenseResponse]


class UpdateExpenseRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    amount: float | None = Field(default=None, gt=0)
    merchant: str | None = Field(default=None, min_length=1, max_length=150)
    category: str | None = Field(default=None, min_length=2, max_length=40)
    expense_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=240)


class DuplicateExpenseRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    expense_date: datetime | None = None


class SplitExpenseRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(..., min_length=1, max_length=100)
    split_amounts: list[float] = Field(..., min_length=2)
    split_merchants: list[str] | None = None
    split_categories: list[str] | None = None
    split_notes: list[str] | None = None
    keep_original: bool = False

    @field_validator("split_amounts")
    @classmethod
    def validate_split_amounts(cls, value: list[float]) -> list[float]:
        if any(amount <= 0 for amount in value):
            raise ValueError("All split amounts must be greater than zero.")
        return value

    @field_validator("split_merchants")
    @classmethod
    def validate_split_merchants(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return value
        if not all(item.strip() for item in value):
            raise ValueError("Split merchant names cannot be empty.")
        return value


class SplitExpenseResponse(BaseModel):
    parent_expense_id: str
    created_count: int
    created_expenses: list[ExpenseResponse]
    message: str
