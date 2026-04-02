import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, status
from pymongo.errors import PyMongoError

from app.config.database import get_collection
from app.config.settings import settings
from app.models.budget import BudgetResponse, SetBudgetRequest
from app.models.expense import (
    AddExpenseRequest,
    AddExpenseResponse,
    DuplicateExpenseRequest,
    ExpenseResponse,
    ExpensesResponse,
    SplitExpenseRequest,
    SplitExpenseResponse,
    UpdateExpenseRequest,
)
from app.models.insight import InsightResponse
from app.services.category_service import categorize_expense
from app.services.insight_service import generate_spending_insights
from app.services.llm_insight_service import generate_llm_summary
from app.services.recurring_service import sync_recurring_expenses_for_user
from app.utils.serializers import serialize_mongo_document, serialize_mongo_documents

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Expenses"])


def _validated_object_id(value: str, *, field_name: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {field_name}.",
        )
    return ObjectId(value)


def _normalized_category_limits(category_limits: dict[str, float] | None) -> dict[str, float]:
    if not isinstance(category_limits, dict):
        return {}
    normalized: dict[str, float] = {}
    for key, raw_value in category_limits.items():
        try:
            amount = round(float(raw_value), 2)
        except (TypeError, ValueError):
            continue
        normalized_key = str(key).strip().lower()
        if normalized_key and amount > 0:
            normalized[normalized_key] = amount
    return normalized


def _sync_recurring_for_user(user_id: str) -> None:
    recurring_collection = get_collection("recurring_expenses")
    expenses_collection = get_collection("expenses")
    users_collection = get_collection("users")
    try:
        sync_recurring_expenses_for_user(
            user_id=user_id,
            recurring_collection=recurring_collection,
            expenses_collection=expenses_collection,
            users_collection=users_collection,
        )
    except PyMongoError:
        logger.exception("Recurring expense sync failed for user %s", user_id)


def _build_insights(user_id: str) -> dict[str, Any]:
    expenses_collection = get_collection("expenses")
    budgets_collection = get_collection("budgets")
    _sync_recurring_for_user(user_id)
    expense_records = list(expenses_collection.find({"user_id": user_id}).sort("expense_date", 1))
    budget_document = budgets_collection.find_one({"user_id": user_id})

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
    return insights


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
    category = payload.category or categorize_expense(payload.merchant)

    expense_document = {
        "user_id": payload.user_id,
        "amount": round(payload.amount, 2),
        "merchant": payload.merchant.strip(),
        "category": category,
        "expense_date": expense_date,
        "created_at": now,
        "updated_at": now,
        "notes": payload.notes,
        "source": payload.source or "manual",
    }

    try:
        users_collection.update_one(
            {"user_id": payload.user_id},
            {"$setOnInsert": {"user_id": payload.user_id, "created_at": now}},
            upsert=True,
        )
        insert_result = expenses_collection.insert_one(expense_document)
        stored_expense = expenses_collection.find_one({"_id": insert_result.inserted_id})
    except PyMongoError as exc:
        logger.exception("Unable to create expense record.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to store expense. Please try again.",
        ) from exc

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
    _sync_recurring_for_user(user_id)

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


@router.put("/update-expense/{expense_id}", response_model=ExpenseResponse)
def update_expense(expense_id: str, payload: UpdateExpenseRequest) -> ExpenseResponse:
    expenses_collection = get_collection("expenses")
    expense_object_id = _validated_object_id(expense_id, field_name="expense id")
    update_fields: dict[str, Any] = {"updated_at": datetime.now(UTC)}

    if payload.amount is not None:
        update_fields["amount"] = round(payload.amount, 2)
    if payload.merchant is not None:
        update_fields["merchant"] = payload.merchant.strip()
    if payload.category is not None:
        update_fields["category"] = payload.category.strip().lower()
    if payload.expense_date is not None:
        update_fields["expense_date"] = payload.expense_date
    if payload.notes is not None:
        update_fields["notes"] = payload.notes

    if len(update_fields) <= 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No update fields provided.",
        )

    try:
        result = expenses_collection.update_one(
            {"_id": expense_object_id, "user_id": payload.user_id},
            {"$set": update_fields},
        )
        if result.matched_count == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Expense not found for this user.",
            )
        updated_expense = expenses_collection.find_one({"_id": expense_object_id})
    except PyMongoError as exc:
        logger.exception("Unable to update expense.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update expense. Please try again.",
        ) from exc

    if not updated_expense:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Updated expense could not be retrieved.",
        )
    return ExpenseResponse(**serialize_mongo_document(updated_expense))


@router.post("/duplicate-expense/{expense_id}", response_model=ExpenseResponse, status_code=status.HTTP_201_CREATED)
def duplicate_expense(expense_id: str, payload: DuplicateExpenseRequest) -> ExpenseResponse:
    expenses_collection = get_collection("expenses")
    expense_object_id = _validated_object_id(expense_id, field_name="expense id")

    try:
        source_expense = expenses_collection.find_one({"_id": expense_object_id, "user_id": payload.user_id})
    except PyMongoError as exc:
        logger.exception("Unable to fetch expense for duplication.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to duplicate expense.",
        ) from exc

    if not source_expense:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Expense not found for this user.",
        )

    now = datetime.now(UTC)
    duplicate_document = {
        "user_id": payload.user_id,
        "amount": round(float(source_expense.get("amount", 0)), 2),
        "merchant": str(source_expense.get("merchant", "")),
        "category": str(source_expense.get("category", "others")),
        "expense_date": payload.expense_date or now,
        "created_at": now,
        "updated_at": now,
        "notes": source_expense.get("notes"),
        "source": "duplicate",
        "parent_expense_id": str(source_expense.get("_id")),
    }

    try:
        insert_result = expenses_collection.insert_one(duplicate_document)
        created_doc = expenses_collection.find_one({"_id": insert_result.inserted_id})
    except PyMongoError as exc:
        logger.exception("Unable to duplicate expense.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to duplicate expense.",
        ) from exc

    if not created_doc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Duplicated expense could not be retrieved.",
        )
    return ExpenseResponse(**serialize_mongo_document(created_doc))


@router.post("/split-expense/{expense_id}", response_model=SplitExpenseResponse)
def split_expense(expense_id: str, payload: SplitExpenseRequest) -> SplitExpenseResponse:
    expenses_collection = get_collection("expenses")
    expense_object_id = _validated_object_id(expense_id, field_name="expense id")

    source_expense = expenses_collection.find_one({"_id": expense_object_id, "user_id": payload.user_id})
    if not source_expense:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Expense not found for this user.",
        )

    source_amount = round(float(source_expense.get("amount", 0)), 2)
    split_total = round(sum(payload.split_amounts), 2)
    if abs(source_amount - split_total) > 0.01:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Split amounts must sum to the original expense amount.",
        )

    now = datetime.now(UTC)
    split_group_id = str(uuid.uuid4())
    split_docs = []
    for index, split_amount in enumerate(payload.split_amounts):
        merchant = (
            payload.split_merchants[index].strip()
            if payload.split_merchants and index < len(payload.split_merchants)
            else f"{source_expense.get('merchant', 'Expense')} (Part {index + 1})"
        )
        category = (
            payload.split_categories[index].strip().lower()
            if payload.split_categories and index < len(payload.split_categories)
            else str(source_expense.get("category", "others"))
        )
        notes = (
            payload.split_notes[index]
            if payload.split_notes and index < len(payload.split_notes)
            else source_expense.get("notes")
        )
        split_docs.append(
            {
                "user_id": payload.user_id,
                "amount": round(float(split_amount), 2),
                "merchant": merchant,
                "category": category,
                "expense_date": source_expense.get("expense_date") or now,
                "created_at": now,
                "updated_at": now,
                "notes": notes,
                "source": "split",
                "parent_expense_id": str(source_expense.get("_id")),
                "split_group_id": split_group_id,
            }
        )

    try:
        insert_result = expenses_collection.insert_many(split_docs)
        created_docs = list(expenses_collection.find({"_id": {"$in": insert_result.inserted_ids}}))
        if not payload.keep_original:
            expenses_collection.delete_one({"_id": expense_object_id, "user_id": payload.user_id})
    except PyMongoError as exc:
        logger.exception("Unable to split expense.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to split expense.",
        ) from exc

    serialized_created = serialize_mongo_documents(created_docs)
    return SplitExpenseResponse(
        parent_expense_id=expense_id,
        created_count=len(serialized_created),
        created_expenses=[ExpenseResponse(**item) for item in serialized_created],
        message="Expense split successfully.",
    )


@router.delete("/delete-expense/{expense_id}")
def delete_expense(expense_id: str, user_id: str = Query(..., min_length=1)) -> dict[str, str]:
    expenses_collection = get_collection("expenses")
    expense_object_id = _validated_object_id(expense_id, field_name="expense id")

    try:
        result = expenses_collection.delete_one(
            {"_id": expense_object_id, "user_id": user_id}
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
    category_limits = _normalized_category_limits(payload.category_limits)
    month_value = payload.month or now.strftime("%Y-%m")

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
                    "monthly_limit": round(payload.monthly_limit, 2),
                    "month": month_value,
                    "category_limits": category_limits,
                    "updated_at": now,
                },
                "$setOnInsert": {"created_at": now},
            },
            upsert=True,
        )
        saved_budget = budgets_collection.find_one({"user_id": payload.user_id})
    except PyMongoError as exc:
        logger.exception("Unable to save budget.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save budget. Please try again.",
        ) from exc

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
            category_limits={},
            created_at=None,
            updated_at=None,
        )
    return BudgetResponse(**serialize_mongo_document(budget_document))


@router.get("/get-insights/{user_id}", response_model=InsightResponse)
def get_insights(user_id: str) -> InsightResponse:
    try:
        insights = _build_insights(user_id)
    except PyMongoError as exc:
        logger.exception("Unable to compute spending insights.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate insights. Please try again.",
        ) from exc
    return InsightResponse(**insights)
