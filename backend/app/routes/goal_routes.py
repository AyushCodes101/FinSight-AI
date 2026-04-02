import logging
from datetime import UTC, datetime
from typing import Any

from bson import ObjectId
from fastapi import APIRouter, HTTPException, status
from pymongo.errors import PyMongoError

from app.config.database import get_collection
from app.models.savings_goal import (
    DeleteSavingsGoalRequest,
    GoalContributionRequest,
    SavingsGoalRequest,
    SavingsGoalResponse,
    SavingsGoalsResponse,
    UpdateSavingsGoalRequest,
)
from app.services.insight_service import generate_spending_insights
from app.services.recurring_service import sync_recurring_expenses_for_user
from app.services.savings_goal_service import build_savings_goal_document, enrich_goal
from app.utils.serializers import serialize_mongo_document, serialize_mongo_documents

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Savings Goals"])


def _validated_object_id(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid savings goal id.",
        )
    return ObjectId(value)


def _monthly_savings_capacity(user_id: str) -> float | None:
    expenses_collection = get_collection("expenses")
    budgets_collection = get_collection("budgets")
    recurring_collection = get_collection("recurring_expenses")
    users_collection = get_collection("users")
    sync_recurring_expenses_for_user(
        user_id=user_id,
        recurring_collection=recurring_collection,
        expenses_collection=expenses_collection,
        users_collection=users_collection,
    )

    expenses = serialize_mongo_documents(
        list(expenses_collection.find({"user_id": user_id}).sort("expense_date", 1))
    )
    budget_doc = budgets_collection.find_one({"user_id": user_id})
    budget = serialize_mongo_document(budget_doc) if budget_doc else None
    insights = generate_spending_insights(user_id=user_id, expenses=expenses, budget_document=budget)
    monthly_spent = float(insights.get("monthly_spent") or 0)
    monthly_budget = float((budget or {}).get("monthly_limit") or 0)
    if monthly_budget <= 0:
        return None
    capacity = round(max(0.0, monthly_budget - monthly_spent), 2)
    return capacity if capacity > 0 else None


def _update_fields_from_payload(payload: UpdateSavingsGoalRequest) -> dict[str, Any]:
    update_fields: dict[str, Any] = {"updated_at": datetime.now(UTC)}
    if payload.title is not None:
        update_fields["title"] = payload.title.strip()
    if payload.target_amount is not None:
        update_fields["target_amount"] = round(payload.target_amount, 2)
    if payload.current_amount is not None:
        update_fields["current_amount"] = round(payload.current_amount, 2)
    if payload.target_date is not None:
        update_fields["target_date"] = payload.target_date
    if payload.notes is not None:
        update_fields["notes"] = payload.notes
    if payload.status is not None:
        update_fields["status"] = payload.status
    return update_fields


@router.post("/savings-goals", response_model=SavingsGoalResponse, status_code=status.HTTP_201_CREATED)
def create_savings_goal(payload: SavingsGoalRequest) -> SavingsGoalResponse:
    goals_collection = get_collection("savings_goals")
    users_collection = get_collection("users")
    goal_document = build_savings_goal_document(payload.model_dump())

    try:
        now = datetime.now(UTC)
        users_collection.update_one(
            {"user_id": payload.user_id},
            {"$setOnInsert": {"user_id": payload.user_id, "created_at": now}},
            upsert=True,
        )
        insert_result = goals_collection.insert_one(goal_document)
        created_doc = goals_collection.find_one({"_id": insert_result.inserted_id})
    except PyMongoError as exc:
        logger.exception("Unable to create savings goal.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create savings goal.",
        ) from exc

    if not created_doc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Savings goal created but could not be retrieved.",
        )
    capacity = _monthly_savings_capacity(payload.user_id)
    enriched = enrich_goal(serialize_mongo_document(created_doc), monthly_savings_capacity=capacity)
    return SavingsGoalResponse(**enriched)


@router.get("/savings-goals/{user_id}", response_model=SavingsGoalsResponse)
def get_savings_goals(user_id: str) -> SavingsGoalsResponse:
    goals_collection = get_collection("savings_goals")
    capacity = _monthly_savings_capacity(user_id)

    try:
        goal_records = list(goals_collection.find({"user_id": user_id}).sort("created_at", -1))
    except PyMongoError as exc:
        logger.exception("Unable to fetch savings goals.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch savings goals.",
        ) from exc

    serialized = serialize_mongo_documents(goal_records)
    enriched_goals = [enrich_goal(item, monthly_savings_capacity=capacity) for item in serialized]
    return SavingsGoalsResponse(
        user_id=user_id,
        total_count=len(enriched_goals),
        goals=[SavingsGoalResponse(**goal) for goal in enriched_goals],
    )


@router.put("/savings-goals/{goal_id}", response_model=SavingsGoalResponse)
def update_savings_goal(goal_id: str, payload: UpdateSavingsGoalRequest) -> SavingsGoalResponse:
    goals_collection = get_collection("savings_goals")
    goal_object_id = _validated_object_id(goal_id)
    update_fields = _update_fields_from_payload(payload)

    if len(update_fields) <= 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No update fields provided.",
        )

    try:
        result = goals_collection.update_one(
            {"_id": goal_object_id, "user_id": payload.user_id},
            {"$set": update_fields},
        )
        if result.matched_count == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Savings goal not found for this user.",
            )
        updated_doc = goals_collection.find_one({"_id": goal_object_id})
    except PyMongoError as exc:
        logger.exception("Unable to update savings goal.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update savings goal.",
        ) from exc

    if not updated_doc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Updated savings goal could not be retrieved.",
        )

    capacity = _monthly_savings_capacity(payload.user_id)
    enriched = enrich_goal(serialize_mongo_document(updated_doc), monthly_savings_capacity=capacity)
    return SavingsGoalResponse(**enriched)


@router.post("/savings-goals/{goal_id}/contribute", response_model=SavingsGoalResponse)
def contribute_to_goal(goal_id: str, payload: GoalContributionRequest) -> SavingsGoalResponse:
    goals_collection = get_collection("savings_goals")
    goal_object_id = _validated_object_id(goal_id)

    try:
        goal_doc = goals_collection.find_one({"_id": goal_object_id, "user_id": payload.user_id})
    except PyMongoError as exc:
        logger.exception("Unable to fetch savings goal for contribution.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update savings goal contribution.",
        ) from exc

    if not goal_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Savings goal not found for this user.",
        )

    current_amount = round(float(goal_doc.get("current_amount") or 0), 2)
    target_amount = round(float(goal_doc.get("target_amount") or 0), 2)
    next_amount = round(current_amount + payload.amount, 2)
    next_status = "completed" if target_amount and next_amount >= target_amount else "active"

    try:
        goals_collection.update_one(
            {"_id": goal_object_id},
            {
                "$set": {
                    "current_amount": next_amount,
                    "status": next_status,
                    "updated_at": datetime.now(UTC),
                }
            },
        )
        updated_doc = goals_collection.find_one({"_id": goal_object_id})
    except PyMongoError as exc:
        logger.exception("Unable to update savings goal contribution.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update savings goal contribution.",
        ) from exc

    if not updated_doc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Updated savings goal could not be retrieved.",
        )

    capacity = _monthly_savings_capacity(payload.user_id)
    enriched = enrich_goal(serialize_mongo_document(updated_doc), monthly_savings_capacity=capacity)
    return SavingsGoalResponse(**enriched)


@router.delete("/savings-goals/{goal_id}")
def delete_savings_goal(goal_id: str, payload: DeleteSavingsGoalRequest) -> dict[str, str]:
    goals_collection = get_collection("savings_goals")
    goal_object_id = _validated_object_id(goal_id)

    try:
        result = goals_collection.delete_one({"_id": goal_object_id, "user_id": payload.user_id})
    except PyMongoError as exc:
        logger.exception("Unable to delete savings goal.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete savings goal.",
        ) from exc

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Savings goal not found for this user.",
        )
    return {"message": "Savings goal deleted successfully."}
