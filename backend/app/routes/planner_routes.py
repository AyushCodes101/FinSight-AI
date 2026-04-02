import logging
from datetime import datetime

from fastapi import APIRouter, HTTPException, status
from pymongo.errors import PyMongoError

from app.config.database import get_collection
from app.config.settings import settings
from app.models.planner import (
    AssistantChatRequest,
    AssistantChatResponse,
    WhatIfPlannerRequest,
    WhatIfPlannerResponse,
)
from app.services.assistant_service import generate_assistant_reply, generate_what_if_plan
from app.services.insight_service import generate_spending_insights
from app.services.llm_insight_service import generate_llm_summary
from app.services.recurring_service import sync_recurring_expenses_for_user
from app.utils.serializers import serialize_mongo_document, serialize_mongo_documents

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Planner"])


def _load_financial_context(user_id: str) -> tuple[list[dict], dict | None, dict]:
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

    expense_records = list(expenses_collection.find({"user_id": user_id}).sort("expense_date", 1))
    budget_document = budgets_collection.find_one({"user_id": user_id})
    serialized_expenses = serialize_mongo_documents(expense_records)
    serialized_budget = serialize_mongo_document(budget_document) if budget_document else None
    insights = generate_spending_insights(
        user_id=user_id,
        expenses=serialized_expenses,
        budget_document=serialized_budget,
    )
    llm_payload = generate_llm_summary(
        user_id=user_id,
        base_insights=insights,
        expenses=serialized_expenses,
    )
    insights.update(llm_payload)
    return serialized_expenses, serialized_budget, insights


@router.post("/what-if-planner", response_model=WhatIfPlannerResponse)
def what_if_planner(payload: WhatIfPlannerRequest) -> WhatIfPlannerResponse:
    try:
        serialized_expenses, serialized_budget, insights = _load_financial_context(payload.user_id)
    except PyMongoError as exc:
        logger.exception("Unable to generate what-if plan.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate what-if plan.",
        ) from exc

    now = datetime.now()
    current_month_key = now.strftime("%Y-%m")
    category_totals: dict[str, float] = {}
    for expense in serialized_expenses:
        expense_date = expense.get("expense_date")
        if isinstance(expense_date, datetime):
            if expense_date.strftime("%Y-%m") != current_month_key:
                continue
        category = str(expense.get("category", "others"))
        category_totals[category] = category_totals.get(category, 0.0) + float(expense.get("amount") or 0)

    result = generate_what_if_plan(
        user_id=payload.user_id,
        monthly_spent=float(insights.get("monthly_spent") or 0),
        projected_month_end=float(
            (insights.get("predictive_analysis") or {}).get("projected_month_end") or 0
        ),
        monthly_budget=float(
            (serialized_budget or {}).get("monthly_limit") or settings.default_monthly_budget
        ),
        category_totals=category_totals,
        no_spend_days=payload.no_spend_days,
        global_cut_percentage=payload.global_cut_percentage,
        category_reduction_percentages=payload.category_reduction_percentages,
    )
    return WhatIfPlannerResponse(**result)


@router.post("/assistant-chat", response_model=AssistantChatResponse)
def assistant_chat(payload: AssistantChatRequest) -> AssistantChatResponse:
    goals_collection = get_collection("savings_goals")
    try:
        serialized_expenses, _, insights = _load_financial_context(payload.user_id)
        goals = serialize_mongo_documents(
            list(goals_collection.find({"user_id": payload.user_id}).sort("created_at", -1))
        )
    except PyMongoError as exc:
        logger.exception("Unable to generate assistant chat response.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate assistant response.",
        ) from exc

    history = [item.model_dump() for item in payload.history]
    result = generate_assistant_reply(
        user_id=payload.user_id,
        message=payload.message,
        history=history,
        insights=insights,
        recent_expenses=serialized_expenses,
        goals=goals,
    )
    return AssistantChatResponse(**result)
