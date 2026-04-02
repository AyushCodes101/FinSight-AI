from calendar import monthrange
from collections import defaultdict
from datetime import UTC, datetime
from statistics import mean
from typing import Any

from app.config.settings import settings


def _to_datetime(value: object) -> datetime | None:
    if isinstance(value, datetime):
        return value
    return None


def _safe_amount(value: object) -> float:
    if isinstance(value, (int, float)):
        return float(value)
    return 0.0


def _current_month_total(expenses: list[dict[str, Any]]) -> float:
    now = datetime.now(UTC)
    current_month = now.strftime("%Y-%m")
    total = 0.0
    for expense in expenses:
        expense_date = _to_datetime(expense.get("expense_date"))
        if not expense_date:
            continue
        if expense_date.strftime("%Y-%m") == current_month:
            total += _safe_amount(expense.get("amount"))
    return round(total, 2)


def _build_category_breakdown(
    expenses: list[dict[str, Any]], total_spent: float
) -> list[dict[str, Any]]:
    grouped: dict[str, dict[str, float | int]] = defaultdict(
        lambda: {"total": 0.0, "count": 0}
    )

    for expense in expenses:
        category = str(expense.get("category", "others"))
        grouped[category]["total"] = float(grouped[category]["total"]) + _safe_amount(
            expense.get("amount")
        )
        grouped[category]["count"] = int(grouped[category]["count"]) + 1

    breakdown: list[dict[str, Any]] = []
    for category, stats in grouped.items():
        category_total = float(stats["total"])
        percentage = (category_total / total_spent * 100.0) if total_spent > 0 else 0.0
        breakdown.append(
            {
                "category": category,
                "total": round(category_total, 2),
                "count": int(stats["count"]),
                "percentage": round(percentage, 2),
            }
        )

    breakdown.sort(key=lambda item: float(item["total"]), reverse=True)
    return breakdown


def _build_monthly_trends(expenses: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[str, dict[str, float | int]] = defaultdict(
        lambda: {"total": 0.0, "count": 0}
    )

    for expense in expenses:
        expense_date = _to_datetime(expense.get("expense_date"))
        if not expense_date:
            continue
        month_key = expense_date.strftime("%Y-%m")
        grouped[month_key]["total"] = float(grouped[month_key]["total"]) + _safe_amount(
            expense.get("amount")
        )
        grouped[month_key]["count"] = int(grouped[month_key]["count"]) + 1

    sorted_months = sorted(grouped.keys())
    trends: list[dict[str, Any]] = []
    previous_total: float | None = None

    for month in sorted_months:
        month_total = round(float(grouped[month]["total"]), 2)
        change_percentage: float | None = None
        if previous_total and previous_total > 0:
            change_percentage = round(
                ((month_total - previous_total) / previous_total) * 100.0, 2
            )

        trends.append(
            {
                "month": month,
                "total": month_total,
                "transaction_count": int(grouped[month]["count"]),
                "change_percentage": change_percentage,
            }
        )
        previous_total = month_total

    return trends


def _detect_overspending(
    expenses: list[dict[str, Any]], budget_document: dict[str, Any] | None
) -> dict[str, Any]:
    current_spent = _current_month_total(expenses)
    budget_limit = None

    if budget_document:
        budget_limit = _safe_amount(budget_document.get("monthly_limit"))

    if budget_limit and budget_limit > 0:
        utilization = round((current_spent / budget_limit) * 100.0, 2)
        if current_spent > budget_limit:
            return {
                "is_overspending": True,
                "budget_limit": budget_limit,
                "monthly_budget": budget_limit,
                "current_spent": current_spent,
                "utilization_percentage": utilization,
                "message": "Current month spend has exceeded the configured budget.",
            }
        if utilization >= 85:
            return {
                "is_overspending": False,
                "budget_limit": budget_limit,
                "monthly_budget": budget_limit,
                "current_spent": current_spent,
                "utilization_percentage": utilization,
                "message": "You are close to your monthly budget limit.",
            }
        return {
            "is_overspending": False,
            "budget_limit": budget_limit,
            "monthly_budget": budget_limit,
            "current_spent": current_spent,
            "utilization_percentage": utilization,
            "message": "Spending is currently within your monthly budget.",
        }

    monthly_trends = _build_monthly_trends(expenses)
    if len(monthly_trends) >= 3:
        previous_month_totals = [float(item["total"]) for item in monthly_trends[:-1]]
        current_month = float(monthly_trends[-1]["total"])
        baseline = mean(previous_month_totals) if previous_month_totals else 0.0
        if baseline > 0 and current_month > baseline * 1.25:
            utilization = round((current_month / baseline) * 100.0, 2)
            return {
                "is_overspending": True,
                "budget_limit": round(baseline, 2),
                "monthly_budget": round(baseline, 2),
                "current_spent": round(current_month, 2),
                "utilization_percentage": utilization,
                "message": "Spending is significantly above your historical monthly average.",
            }

    default_limit = settings.default_monthly_budget
    default_utilization = (
        round((current_spent / default_limit) * 100.0, 2) if default_limit else None
    )

    return {
        "is_overspending": bool(default_utilization and default_utilization > 100),
        "budget_limit": default_limit,
        "monthly_budget": default_limit,
        "current_spent": current_spent,
        "utilization_percentage": default_utilization,
        "message": "No explicit budget found. Insights use default baseline budget.",
    }


def _build_category_budget_health(
    expenses: list[dict[str, Any]],
    budget_document: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    if not budget_document:
        return []

    raw_limits = budget_document.get("category_limits") or {}
    if not isinstance(raw_limits, dict) or not raw_limits:
        return []

    now = datetime.now(UTC)
    current_month = now.strftime("%Y-%m")
    spent_by_category: dict[str, float] = defaultdict(float)

    for expense in expenses:
        expense_date = _to_datetime(expense.get("expense_date"))
        if not expense_date or expense_date.strftime("%Y-%m") != current_month:
            continue
        category = str(expense.get("category", "others"))
        spent_by_category[category] += _safe_amount(expense.get("amount"))

    health_rows: list[dict[str, Any]] = []
    for category, budget_limit in raw_limits.items():
        safe_limit = float(budget_limit or 0)
        if safe_limit <= 0:
            continue
        spent = round(spent_by_category.get(category, 0.0), 2)
        utilization = round((spent / safe_limit) * 100.0, 2)
        status = "healthy"
        if utilization >= 100:
            status = "critical"
        elif utilization >= 85:
            status = "watch"
        health_rows.append(
            {
                "category": str(category),
                "spent": spent,
                "budget_limit": round(safe_limit, 2),
                "utilization_percentage": utilization,
                "status": status,
            }
        )

    health_rows.sort(key=lambda item: item["utilization_percentage"], reverse=True)
    return health_rows


def _build_recommendations(
    overspending: dict[str, Any],
    category_breakdown: list[dict[str, Any]],
    monthly_trends: list[dict[str, Any]],
) -> list[str]:
    recommendations: list[str] = []

    if overspending.get("is_overspending"):
        recommendations.append(
            "Spending is above your target. Consider reducing discretionary purchases this month."
        )

    if category_breakdown:
        top_category = category_breakdown[0]
        if float(top_category["percentage"]) >= 40:
            recommendations.append(
                f"'{top_category['category']}' accounts for {top_category['percentage']}% of total spend."
            )

    if len(monthly_trends) >= 2:
        latest_trend = monthly_trends[-1]
        change = latest_trend.get("change_percentage")
        if isinstance(change, (int, float)) and change > 20:
            recommendations.append(
                f"Monthly spending increased by {change}% versus last month. Track large transactions."
            )

    if not recommendations:
        recommendations.append(
            "Spending behavior is stable. Continue tracking to maintain healthy trends."
        )

    return recommendations


def _build_predictive_analysis(
    expenses: list[dict[str, Any]],
    monthly_trends: list[dict[str, Any]],
    budget_document: dict[str, Any] | None,
) -> dict[str, Any]:
    now = datetime.now(UTC)
    current_month_total = _current_month_total(expenses)
    days_in_month = monthrange(now.year, now.month)[1]
    elapsed_days = max(1, now.day)
    projected_month_end = round((current_month_total / elapsed_days) * days_in_month, 2)

    next_month_estimate = projected_month_end
    confidence_score = 0.45
    trend_direction = "stable"

    if len(monthly_trends) >= 2:
        y_values = [float(item["total"]) for item in monthly_trends]
        x_values = list(range(len(y_values)))
        mean_x = sum(x_values) / len(x_values)
        mean_y = sum(y_values) / len(y_values)
        numerator = sum((x - mean_x) * (y - mean_y) for x, y in zip(x_values, y_values))
        denominator = sum((x - mean_x) ** 2 for x in x_values) or 1.0
        slope = numerator / denominator
        next_month_estimate = round(max(0.0, y_values[-1] + slope), 2)

        if slope > 50:
            trend_direction = "upward"
        elif slope < -50:
            trend_direction = "downward"

        confidence_score = min(0.9, 0.45 + (len(y_values) * 0.08))

    budget_limit = (
        _safe_amount(budget_document.get("monthly_limit")) if budget_document else settings.default_monthly_budget
    )
    predicted_budget_utilization = (
        round((next_month_estimate / budget_limit) * 100.0, 2) if budget_limit else None
    )

    if trend_direction == "upward":
        rationale = "Spending trend is increasing based on historical month-over-month movement."
    elif trend_direction == "downward":
        rationale = "Spending trend is decreasing based on recent monthly totals."
    else:
        rationale = "Spending trend appears stable with moderate month-to-month variation."

    return {
        "next_month_estimate": next_month_estimate,
        "projected_month_end": projected_month_end,
        "trend_direction": trend_direction,
        "confidence_score": round(confidence_score, 2),
        "predicted_budget_utilization": predicted_budget_utilization,
        "rationale": rationale,
    }


def generate_spending_insights(
    user_id: str,
    expenses: list[dict[str, Any]],
    budget_document: dict[str, Any] | None = None,
) -> dict[str, Any]:
    total_spent = round(
        sum(_safe_amount(expense.get("amount")) for expense in expenses), 2
    )
    monthly_spent = _current_month_total(expenses)
    category_breakdown = _build_category_breakdown(expenses, total_spent)
    monthly_trends = _build_monthly_trends(expenses)
    overspending = _detect_overspending(expenses, budget_document)
    category_budget_health = _build_category_budget_health(expenses, budget_document)
    recommendations = _build_recommendations(overspending, category_breakdown, monthly_trends)
    predictive_analysis = _build_predictive_analysis(
        expenses=expenses,
        monthly_trends=monthly_trends,
        budget_document=budget_document,
    )

    return {
        "user_id": user_id,
        "total_spent": total_spent,
        "monthly_spent": monthly_spent,
        "expense_count": len(expenses),
        "overspending": overspending,
        "category_breakdown": category_breakdown,
        "category_budget_health": category_budget_health,
        "monthly_trends": monthly_trends,
        "predictive_analysis": predictive_analysis,
        "recommendations": recommendations,
        "ai_summary": "",
        "ai_recommendations": [],
        "ai_risk_level": "unknown",
        "generated_at": datetime.now(UTC),
    }
