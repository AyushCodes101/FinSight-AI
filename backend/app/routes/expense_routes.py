import logging
from datetime import UTC, datetime

from bson import ObjectId
from fastapi import APIRouter, HTTPException, status
from pymongo.errors import PyMongoError

from app.config.database import get_collection
from app.config.settings import settings
from app.models.budget import BudgetResponse, SetBudgetRequest
from app.models.expense import AddExpenseRequest, AddExpenseResponse, ExpenseResponse, ExpensesResponse
from app.models.insight import InsightResponse
from app.services.category_service import categorize_expense
from app.services.insight_service import generate_spending_insights
from app.services.llm_insight_service import generate_llm_summary
from app.utils.serializers import serialize_mongo_document, serialize_mongo_documents

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Expenses"])


@router.post(
    "/add-expense",
    response_model=AddExpenseResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_expense(payload: AddExpenseRequest) -> AddExpenseResponse:
    users_collection = get_collection("users")
    expenses_collection = get_collection("expenses")
    now = datetime.now(UTC)
    expense_date = payload.expense_date or now
    category = categorize_expense(payload.merchant)

    expense_document = {
        "user_id": payload.user_id,
        "amount": round(payload.amount, 2),
        "merchant": payload.merchant.strip(),
        "category": category,
        "expense_date": expense_date,
        "created_at": now,
    }

    try:
        users_collection.update_one(
            {"user_id": payload.user_id},
            {"$setOnInsert": {"user_id": payload.user_id, "created_at": now}},
            upsert=True,
        )
        insert_result = expenses_collection.insert_one(expense_document)
    except PyMongoError as exc:
        logger.exception("Unable to create expense record.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to store expense. Please try again.",
        ) from exc

    stored_expense = expenses_collection.find_one({"_id": insert_result.inserted_id})
    if not stored_expense:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Expense was inserted but could not be retrieved.",
        )

    return AddExpenseResponse(
        expense=ExpenseResponse(**serialize_mongo_document(stored_expense)),
        message="Expense added successfully.",
    )


@router.get("/get-expenses/{user_id}", response_model=ExpensesResponse)
def get_expenses(user_id: str) -> ExpensesResponse:
    expenses_collection = get_collection("expenses")

    try:
        expense_records = list(expenses_collection.find({"user_id": user_id}).sort("expense_date", -1))
    except PyMongoError as exc:
        logger.exception("Unable to fetch expense records.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch expenses. Please try again.",
        ) from exc

    serialized_expenses = serialize_mongo_documents(expense_records)
    return ExpensesResponse(
        user_id=user_id,
        total_count=len(serialized_expenses),
        expenses=[ExpenseResponse(**item) for item in serialized_expenses],
    )


@router.get("/get-insights/{user_id}", response_model=InsightResponse)
def get_insights(user_id: str) -> InsightResponse:
    expenses_collection = get_collection("expenses")
    budgets_collection = get_collection("budgets")

    try:
        expense_records = list(expenses_collection.find({"user_id": user_id}).sort("expense_date", 1))
        budget_document = budgets_collection.find_one({"user_id": user_id})
    except PyMongoError as exc:
        logger.exception("Unable to compute spending insights.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate insights. Please try again.",
        ) from exc

    serialized_expenses = serialize_mongo_documents(expense_records)
    insights = generate_spending_insights(
        user_id=user_id,
        expenses=serialized_expenses,
        budget_document=serialize_mongo_document(budget_document) if budget_document else None,
    )
    llm_payload = generate_llm_summary(
        user_id=user_id,
        base_insights=insights,
        expenses=serialized_expenses,
    )
    insights.update(llm_payload)
    return InsightResponse(**insights)


@router.delete("/delete-expense/{expense_id}")
def delete_expense(expense_id: str, user_id: str) -> dict[str, str]:
    expenses_collection = get_collection("expenses")
    if not ObjectId.is_valid(expense_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid expense id.",
        )

    try:
        result = expenses_collection.delete_one(
            {"_id": ObjectId(expense_id), "user_id": user_id}
        )
    except PyMongoError as exc:
        logger.exception("Unable to delete expense.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete expense. Please try again.",
        ) from exc

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Expense not found for this user.",
        )

    return {"message": "Expense deleted successfully."}


@router.post("/set-budget", response_model=BudgetResponse, status_code=status.HTTP_201_CREATED)
def set_budget(payload: SetBudgetRequest) -> BudgetResponse:
    budgets_collection = get_collection("budgets")
    users_collection = get_collection("users")
    now = datetime.now(UTC)
    budget_document = {
        "user_id": payload.user_id,
        "monthly_limit": round(payload.monthly_limit, 2),
        "month": payload.month,
        "created_at": now,
        "updated_at": now,
    }

    try:
        users_collection.update_one(
            {"user_id": payload.user_id},
            {"$setOnInsert": {"user_id": payload.user_id, "created_at": now}},
            upsert=True,
        )
        budgets_collection.update_one(
            {"user_id": payload.user_id},
            {
                "$set": {
                    "monthly_limit": budget_document["monthly_limit"],
                    "month": payload.month,
                    "updated_at": now,
                },
                "$setOnInsert": {"created_at": now},
            },
            upsert=True,
        )
    except PyMongoError as exc:
        logger.exception("Unable to save budget.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save budget. Please try again.",
        ) from exc

    saved_budget = budgets_collection.find_one({"user_id": payload.user_id})
    if not saved_budget:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Budget was saved but could not be retrieved.",
        )

    return BudgetResponse(**serialize_mongo_document(saved_budget))


@router.get("/get-budget/{user_id}", response_model=BudgetResponse)
def get_budget(user_id: str) -> BudgetResponse:
    budgets_collection = get_collection("budgets")
    now = datetime.now(UTC)

    try:
        budget_document = budgets_collection.find_one({"user_id": user_id})
    except PyMongoError as exc:
        logger.exception("Unable to fetch budget.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch budget. Please try again.",
        ) from exc

    if not budget_document:
        return BudgetResponse(
            id="default",
            user_id=user_id,
            monthly_limit=round(settings.default_monthly_budget, 2),
            month=now.strftime("%Y-%m"),
            created_at=None,
            updated_at=None,
        )

    return BudgetResponse(**serialize_mongo_document(budget_document))
