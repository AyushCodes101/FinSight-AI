import json
import re
from typing import Any

import httpx

from app.config.settings import settings

JSON_PATTERN = re.compile(r"\{.*\}", re.DOTALL)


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


def generate_llm_summary(
    *,
    user_id: str,
    base_insights: dict[str, Any],
    expenses: list[dict[str, Any]],
) -> dict[str, Any]:
    default_response = {
        "ai_summary": (
            "AI summary unavailable. Set GROQ_API_KEY in backend/.env and restart backend."
            if not settings.groq_api_key
            else "AI summary could not be generated right now. Showing rule-based insights."
        ),
        "ai_recommendations": base_insights.get("recommendations", [])[:3],
        "ai_risk_level": "unknown",
    }

    if not settings.groq_api_key:
        return default_response

    condensed_expenses = [
        {
            "merchant": expense.get("merchant"),
            "amount": expense.get("amount"),
            "category": expense.get("category"),
            "expense_date": str(expense.get("expense_date")),
        }
        for expense in expenses[-20:]
    ]

    prompt_payload = {
        "user_id": user_id,
        "total_spent": base_insights.get("total_spent"),
        "monthly_spent": base_insights.get("monthly_spent"),
        "overspending": base_insights.get("overspending"),
        "monthly_trends": base_insights.get("monthly_trends", []),
        "predictive_analysis": base_insights.get("predictive_analysis"),
        "top_recent_expenses": condensed_expenses,
    }

    system_prompt = (
        "You are a senior financial coach AI. "
        "Return strict JSON with keys: ai_summary (string), ai_recommendations (array of 3 concise strings), "
        "ai_risk_level (one of low/medium/high)."
    )
    user_prompt = (
        "Generate personalized spending analysis for this user data. "
        "Focus on practical actions, budget discipline, and next-month planning.\n"
        f"DATA:\n{json.dumps(prompt_payload, default=str)}"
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
                    "temperature": 0.3,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
            response.raise_for_status()
            data = response.json()
            content = (
                data.get("choices", [{}])[0]
                .get("message", {})
                .get("content", "")
            )
            parsed = _safe_json_parse(content)
    except Exception:  # noqa: BLE001
        return default_response

    ai_summary = str(parsed.get("ai_summary", "")).strip()
    ai_recommendations = parsed.get("ai_recommendations", [])
    ai_risk_level = str(parsed.get("ai_risk_level", "")).lower().strip()

    if not ai_summary:
        ai_summary = default_response["ai_summary"]
    if not isinstance(ai_recommendations, list):
        ai_recommendations = default_response["ai_recommendations"]
    ai_recommendations = [str(item).strip() for item in ai_recommendations if str(item).strip()][:3]
    if ai_risk_level not in {"low", "medium", "high"}:
        ai_risk_level = "unknown"

    return {
        "ai_summary": ai_summary,
        "ai_recommendations": ai_recommendations or default_response["ai_recommendations"],
        "ai_risk_level": ai_risk_level,
    }
