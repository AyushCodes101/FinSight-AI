from datetime import UTC, datetime, timedelta
from calendar import monthrange
from typing import Any

from bson import ObjectId
from pymongo.collection import Collection

from app.services.category_service import categorize_expense


def _normalize_to_utc(value: Any) -> datetime:
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)
    return datetime.now(UTC)


def _add_months(value: datetime, months: int) -> datetime:
    month_index = value.month - 1 + months
    target_year = value.year + month_index // 12
    target_month = month_index % 12 + 1
    target_day = min(value.day, monthrange(target_year, target_month)[1])
    return value.replace(year=target_year, month=target_month, day=target_day)


def _next_run_date(current_date: datetime, frequency: str, interval: int) -> datetime:
    if frequency == "weekly":
        return current_date + timedelta(weeks=interval)
    return _add_months(current_date, interval)


def sync_recurring_expenses_for_user(
    *,
    user_id: str,
    recurring_collection: Collection,
    expenses_collection: Collection,
    users_collection: Collection,
) -> int:
    now = datetime.now(UTC)
    recurring_docs = list(
        recurring_collection.find(
            {"user_id": user_id, "active": True, "next_run_date": {"$lte": now}}
        ).sort("next_run_date", 1)
    )
    if not recurring_docs:
        return 0

    users_collection.update_one(
        {"user_id": user_id},
        {"$setOnInsert": {"user_id": user_id, "created_at": now}},
        upsert=True,
    )

    inserted_count = 0
    for recurring in recurring_docs:
        run_date = _normalize_to_utc(recurring.get("next_run_date"))
        frequency = str(recurring.get("frequency", "monthly"))
        interval = int(recurring.get("interval", 1) or 1)
        safety_counter = 0

        while run_date <= now and safety_counter < 48:
            expense_document = {
                "user_id": user_id,
                "amount": round(float(recurring.get("amount", 0)), 2),
                "merchant": str(recurring.get("merchant", "")).strip(),
                "category": str(
                    recurring.get("category")
                    or categorize_expense(str(recurring.get("merchant", "")))
                ),
                "expense_date": run_date,
                "created_at": now,
                "updated_at": now,
                "notes": recurring.get("notes"),
                "source": "recurring",
                "recurring_expense_id": str(recurring.get("_id")),
            }

            if expense_document["amount"] > 0 and expense_document["merchant"]:
                expenses_collection.insert_one(expense_document)
                inserted_count += 1

            run_date = _next_run_date(run_date, frequency, interval)
            safety_counter += 1

        recurring_collection.update_one(
            {"_id": recurring["_id"]},
            {
                "$set": {
                    "next_run_date": run_date,
                    "last_generated_at": now,
                    "updated_at": now,
                }
            },
        )

    return inserted_count


def initialize_recurring_document(payload: dict[str, Any]) -> dict[str, Any]:
    now = datetime.now(UTC)
    start_date = _normalize_to_utc(payload.get("start_date") or now)
    return {
        "user_id": payload["user_id"],
        "merchant": payload["merchant"].strip(),
        "amount": round(float(payload["amount"]), 2),
        "category": payload.get("category")
        or categorize_expense(payload["merchant"]),
        "frequency": payload.get("frequency", "monthly"),
        "interval": int(payload.get("interval") or 1),
        "start_date": start_date,
        "next_run_date": start_date,
        "notes": payload.get("notes"),
        "active": bool(payload.get("active", True)),
        "created_at": now,
        "updated_at": now,
    }


def to_object_id(value: str) -> ObjectId:
    return ObjectId(value)
