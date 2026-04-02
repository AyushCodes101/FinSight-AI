import json
import re
from datetime import UTC, datetime
from typing import Any

import httpx

from app.config.settings import settings

JSON_PATTERN = re.compile(r"\{.*\}", re.DOTALL)


def generate_what_if_plan(
    *,
    user_id: str,
    monthly_spent: float,
    projected_month_end: float,
    monthly_budget: float | None,
    category_totals: dict[str, float],
    no_spend_days: int,
    global_cut_percentage: float,
    category_reduction_percentages: dict[str, float],
) -> dict[str, Any]:
    category_savings = 0.0
    for category, reduction_percent in category_reduction_percentages.items():
        current_total = float(category_totals.get(category, 0.0))
        reduction = max(0.0, min(100.0, float(reduction_percent or 0)))
        category_savings += current_total * (reduction / 100.0)

    baseline_projected = max(float(projected_month_end or 0), float(monthly_spent or 0))
    average_daily_spend = baseline_projected / 30 if baseline_projected > 0 else 0
    no_spend_savings = average_daily_spend * max(0, no_spend_days)
    global_savings = baseline_projected * (max(0.0, min(100.0, global_cut_percentage)) / 100.0)
    potential_savings = round(min(baseline_projected, category_savings + no_spend_savings + global_savings), 2)
    projected_with_plan = round(max(monthly_spent, baseline_projected - potential_savings), 2)

    budget_utilization = None
    if monthly_budget and monthly_budget > 0:
        budget_utilization = round((projected_with_plan / monthly_budget) * 100.0, 2)

    if budget_utilization is not None:
        if budget_utilization >= 100:
            summary = "This plan still risks overspending. Increase your cut targets."
        elif budget_utilization >= 85:
            summary = "This plan keeps you close to budget. Focus on discipline in high-spend categories."
        else:
            summary = "This plan keeps you comfortably inside budget based on current trajectory."
    else:
        summary = "Plan generated from your spending pattern. Set a budget to get utilization tracking."

    return {
        "user_id": user_id,
        "baseline_projected_month_end": round(baseline_projected, 2),
        "projected_with_plan": projected_with_plan,
        "potential_savings": potential_savings,
        "projected_budget_utilization": budget_utilization,
        "monthly_budget": monthly_budget,
        "scenario_summary": summary,
        "generated_at": datetime.now(UTC),
    }


def _safe_json_parse(text: str) -> dict[str, Any]:
    match = JSON_PATTERN.search(text)
    candidate = match.group(0) if match else text
    try:
        parsed = json.loads(candidate)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        return {}
    return {}


def _rule_based_reply(*, message: str, insights: dict[str, Any], goal_titles: list[str]) -> dict[str, Any]:
    lowered = message.lower()
    monthly_spent = float(insights.get("monthly_spent", 0))
    monthly_budget = float(
        insights.get("overspending", {}).get("budget_limit") or 0
    )
    top_categories = insights.get("category_breakdown", [])[:2]

    if "save" in lowered or "savings" in lowered:
        goals_text = ", ".join(goal_titles[:3]) if goal_titles else "your financial targets"
        reply = (
            f"You spent {monthly_spent:.2f} this month. "
            f"To accelerate savings toward {goals_text}, reduce top discretionary categories first and keep 2 no-spend days weekly."
        )
    elif "budget" in lowered or "overspend" in lowered:
        utilization = insights.get("overspending", {}).get("utilization_percentage")
        reply = (
            f"Current budget utilization is {utilization if utilization is not None else 'not available'}%. "
            "Trim high-value purchases and set category caps for food/travel to stay on plan."
        )
    else:
        category_hint = ", ".join(item.get("category", "others") for item in top_categories) or "top categories"
        reply = (
            "Based on your recent data, focus this week on reducing spend in "
            f"{category_hint} and track every transaction within 24 hours."
        )

    suggestions = [
        "Show me a strict 30-day budget reset plan.",
        "How can I reduce food spending without lifestyle drop?",
        "What are my top leak categories this month?",
    ]
    if monthly_budget > 0 and monthly_spent > monthly_budget:
        suggestions.insert(0, "Give me an emergency overspending recovery plan.")

    return {"reply": reply, "suggestions": suggestions[:3]}


def generate_assistant_reply(
    *,
    user_id: str,
    message: str,
    history: list[dict[str, str]],
    insights: dict[str, Any],
    recent_expenses: list[dict[str, Any]],
    goals: list[dict[str, Any]],
) -> dict[str, Any]:
    goal_titles = [str(goal.get("title", "")).strip() for goal in goals if goal.get("title")]
    default_response = _rule_based_reply(
        message=message,
        insights=insights,
        goal_titles=goal_titles,
    )

    if not settings.groq_api_key:
        return {
            "user_id": user_id,
            "reply": default_response["reply"],
            "suggestions": default_response["suggestions"],
            "generated_at": datetime.now(UTC),
        }

    prompt_payload = {
        "insights": {
            "monthly_spent": insights.get("monthly_spent"),
            "overspending": insights.get("overspending"),
            "category_breakdown": insights.get("category_breakdown", [])[:5],
            "predictive_analysis": insights.get("predictive_analysis"),
        },
        "recent_expenses": [
            {
                "merchant": expense.get("merchant"),
                "amount": expense.get("amount"),
                "category": expense.get("category"),
                "expense_date": str(expense.get("expense_date")),
            }
            for expense in recent_expenses[-20:]
        ],
        "savings_goals": [
            {
                "title": goal.get("title"),
                "target_amount": goal.get("target_amount"),
                "current_amount": goal.get("current_amount"),
                "status": goal.get("status"),
            }
            for goal in goals[:5]
        ],
    }

    messages: list[dict[str, str]] = [
        {
            "role": "system",
            "content": (
                "You are FinSight AI Coach. "
                "Return strict JSON with keys: reply (string), suggestions (array of 3 short strings). "
                "Focus on practical money actions."
            ),
        }
    ]
    for item in history[-8:]:
        role = item.get("role")
        content = item.get("content")
        if role in {"user", "assistant"} and isinstance(content, str) and content.strip():
            messages.append({"role": role, "content": content.strip()})
    messages.append(
        {
            "role": "user",
            "content": (
                f"USER MESSAGE: {message}\n"
                f"FINANCIAL DATA: {json.dumps(prompt_payload, default=str)}"
            ),
        }
    )

    try:
        with httpx.Client(timeout=settings.llm_timeout_seconds) as client:
            response = client.post(
                f"{settings.groq_api_base}/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.groq_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.groq_model,
                    "temperature": 0.35,
                    "messages": messages,
                },
            )
            response.raise_for_status()
            data = response.json()
            content = data.get("choices", [{}])[0].get("message", {}).get("content", "")
            parsed = _safe_json_parse(content)
    except Exception:  # noqa: BLE001
        parsed = {}

    reply = str(parsed.get("reply", "")).strip() or default_response["reply"]
    suggestions = parsed.get("suggestions")
    if not isinstance(suggestions, list):
        suggestions = default_response["suggestions"]
    suggestions = [str(item).strip() for item in suggestions if str(item).strip()][:3]
    if not suggestions:
        suggestions = default_response["suggestions"]

    return {
        "user_id": user_id,
        "reply": reply,
        "suggestions": suggestions,
        "generated_at": datetime.now(UTC),
    }
