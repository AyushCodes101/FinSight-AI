import logging
from datetime import UTC, datetime
from typing import Any

from bson import ObjectId
from fastapi import APIRouter, HTTPException, status
from pymongo.errors import PyMongoError

from app.config.database import get_collection
from app.models.recurring import (
    DeleteRecurringExpenseRequest,
    RecurringExpenseRequest,
    RecurringExpenseResponse,
    RecurringExpensesResponse,
    UpdateRecurringExpenseRequest,
)
from app.services.recurring_service import initialize_recurring_document
from app.utils.serializers import serialize_mongo_document, serialize_mongo_documents

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Recurring"])


def _validated_object_id(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid recurring expense id.",
        )
    return ObjectId(value)


@router.post("/recurring-expenses", response_model=RecurringExpenseResponse, status_code=status.HTTP_201_CREATED)
def create_recurring_expense(payload: RecurringExpenseRequest) -> RecurringExpenseResponse:
    recurring_collection = get_collection("recurring_expenses")
    users_collection = get_collection("users")
    now = datetime.now(UTC)
    recurring_document = initialize_recurring_document(payload.model_dump())

    try:
        users_collection.update_one(
            {"user_id": payload.user_id},
            {"$setOnInsert": {"user_id": payload.user_id, "created_at": now}},
            upsert=True,
        )
        insert_result = recurring_collection.insert_one(recurring_document)
        created_doc = recurring_collection.find_one({"_id": insert_result.inserted_id})
    except PyMongoError as exc:
        logger.exception("Unable to create recurring expense.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create recurring expense.",
        ) from exc

    if not created_doc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Recurring expense created but could not be retrieved.",
        )
    return RecurringExpenseResponse(**serialize_mongo_document(created_doc))


@router.get("/recurring-expenses/{user_id}", response_model=RecurringExpensesResponse)
def get_recurring_expenses(user_id: str) -> RecurringExpensesResponse:
    recurring_collection = get_collection("recurring_expenses")

    try:
        recurring_records = list(
            recurring_collection.find({"user_id": user_id}).sort("created_at", -1)
        )
    except PyMongoError as exc:
        logger.exception("Unable to fetch recurring expenses.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch recurring expenses.",
        ) from exc

    serialized = serialize_mongo_documents(recurring_records)
    return RecurringExpensesResponse(
        user_id=user_id,
        total_count=len(serialized),
        recurring_expenses=[RecurringExpenseResponse(**item) for item in serialized],
    )


@router.patch("/recurring-expenses/{recurring_id}", response_model=RecurringExpenseResponse)
def update_recurring_expense(
    recurring_id: str, payload: UpdateRecurringExpenseRequest
) -> RecurringExpenseResponse:
    recurring_collection = get_collection("recurring_expenses")
    recurring_object_id = _validated_object_id(recurring_id)
    now = datetime.now(UTC)

    update_fields: dict[str, Any] = {"updated_at": now}
    if payload.merchant is not None:
        update_fields["merchant"] = payload.merchant.strip()
    if payload.amount is not None:
        update_fields["amount"] = round(payload.amount, 2)
    if payload.category is not None:
        update_fields["category"] = payload.category.strip().lower()
    if payload.frequency is not None:
        update_fields["frequency"] = payload.frequency
    if payload.interval is not None:
        update_fields["interval"] = int(payload.interval)
    if payload.start_date is not None:
        update_fields["start_date"] = payload.start_date
        update_fields["next_run_date"] = payload.start_date
    if payload.notes is not None:
        update_fields["notes"] = payload.notes
    if payload.active is not None:
        update_fields["active"] = payload.active

    if len(update_fields) <= 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No update fields provided.",
        )

    try:
        result = recurring_collection.update_one(
            {"_id": recurring_object_id, "user_id": payload.user_id},
            {"$set": update_fields},
        )
        if result.matched_count == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Recurring expense not found for this user.",
            )
        updated_doc = recurring_collection.find_one({"_id": recurring_object_id})
    except PyMongoError as exc:
        logger.exception("Unable to update recurring expense.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update recurring expense.",
        ) from exc

    if not updated_doc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Updated recurring expense could not be retrieved.",
        )
    return RecurringExpenseResponse(**serialize_mongo_document(updated_doc))


@router.delete("/recurring-expenses/{recurring_id}")
def delete_recurring_expense(
    recurring_id: str, payload: DeleteRecurringExpenseRequest
) -> dict[str, str]:
    recurring_collection = get_collection("recurring_expenses")
    recurring_object_id = _validated_object_id(recurring_id)

    try:
        result = recurring_collection.delete_one(
            {"_id": recurring_object_id, "user_id": payload.user_id}
        )
    except PyMongoError as exc:
        logger.exception("Unable to delete recurring expense.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete recurring expense.",
        ) from exc

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Recurring expense not found for this user.",
        )
    return {"message": "Recurring expense deleted successfully."}
