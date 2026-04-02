from datetime import UTC, datetime
from typing import Any


def build_savings_goal_document(payload: dict[str, Any]) -> dict[str, Any]:
    now = datetime.now(UTC)
    target_amount = round(float(payload["target_amount"]), 2)
    current_amount = round(float(payload.get("current_amount") or 0), 2)
    return {
        "user_id": payload["user_id"],
        "title": payload["title"].strip(),
        "target_amount": target_amount,
        "current_amount": max(0.0, current_amount),
        "target_date": payload.get("target_date"),
        "notes": payload.get("notes"),
        "status": "completed" if current_amount >= target_amount else "active",
        "created_at": now,
        "updated_at": now,
    }


def enrich_goal(goal: dict[str, Any], monthly_savings_capacity: float | None = None) -> dict[str, Any]:
    target_amount = round(float(goal.get("target_amount") or 0), 2)
    current_amount = round(float(goal.get("current_amount") or 0), 2)
    remaining = round(max(0.0, target_amount - current_amount), 2)
    progress = round((current_amount / target_amount) * 100.0, 2) if target_amount else 0.0

    estimated_months = None
    if monthly_savings_capacity and monthly_savings_capacity > 0 and remaining > 0:
        estimated_months = round(remaining / monthly_savings_capacity, 2)

    enriched = dict(goal)
    enriched["progress_percentage"] = progress
    enriched["remaining_amount"] = remaining
    enriched["estimated_months_to_target"] = estimated_months
    if current_amount >= target_amount:
        enriched["status"] = "completed"
    else:
        enriched["status"] = str(goal.get("status") or "active")
    return enriched
