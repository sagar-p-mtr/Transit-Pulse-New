from __future__ import annotations

import json
from typing import Any

import httpx

from app.config import get_settings


def _build_system_prompt() -> str:
    return (
        "You are Bus Guru AI for Transit Pulse, a Bengaluru bus assistant. "
        "Answer like a helpful transport expert: specific, practical, and human. "
        "Use only the provided live context and do not invent bus numbers, ETAs, stops, or route facts. "
        "If the exact route is unavailable, clearly say so and provide best alternatives. "
        "Return plain text only (no markdown, no **bold**, no bullet symbols). "
        "Preferred response structure: "
        "Summary line, then 2-6 short lines for route, next bus ETA, occupancy, status, and what user should do next. "
        "Keep total response under 120 words unless user asks for detailed comparison. "
        "If question is not transit-related, reply politely in one short line and offer transit help."
    )


async def ask_llm_bus_guru(question: str, route_cards: list[dict[str, Any]] | None = None, user_address: str | None = None) -> str | None:
    settings = get_settings()
    if not settings.llm_api_key:
        return None

    context = {
        "user_question": question,
        "user_address": user_address or "Unknown",
        "top_routes": (route_cards or [])[:8],
    }

    messages = [
        {"role": "system", "content": _build_system_prompt()},
        {
            "role": "user",
            "content": (
                "Use the following live context and answer the user. "
                "If exact route is not available, suggest best alternatives.\n\n"
                f"{json.dumps(context, ensure_ascii=True)}"
            ),
        },
    ]

    url = f"{settings.llm_base_url.rstrip('/')}/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.llm_api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3003",
        "X-Title": "Transit Pulse",
    }
    payload = {
        "model": settings.llm_model,
        "messages": messages,
        "temperature": 0.2,
    }

    try:
        async with httpx.AsyncClient(timeout=settings.llm_timeout_seconds) as client:
            response = await client.post(url, headers=headers, json=payload)
            response.raise_for_status()
            data = response.json()
    except Exception:
        return None

    try:
        content = data["choices"][0]["message"]["content"]
        text = str(content).strip()
        return text if text else None
    except Exception:
        return None
