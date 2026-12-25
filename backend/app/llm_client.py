from __future__ import annotations

import json
import re
from typing import Any

import httpx

from app.config import settings

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"


class LLMError(RuntimeError):
    """Safe user-facing error from the configured LLM provider (never includes secrets)."""


def get_effective_model() -> str:
    raw = settings.llm_model.strip().strip('"').strip("'")
    if raw.lower().startswith("models/"):
        raw = raw[7:]
    # Normalize display names like "Gemini 3.5 Flash Lite" -> "gemini-3.5-flash-lite"
    normalized = re.sub(r"[\s_]+", "-", raw.lower()).strip("-")
    if not normalized or normalized == "gemini-2.5-flash":
        return DEFAULT_GEMINI_MODEL
    return normalized


def extract_json_object(raw_text: str) -> dict[str, Any]:
    """Extract the first JSON object from an LLM response, stripping optional markdown fences."""
    text = (raw_text or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text)
        text = text.strip()
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            parsed = json.loads(text[start : end + 1])
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass
    raise LLMError("Gemini returned a response that could not be parsed as valid JSON.")


async def generate_text(
    prompt: str,
    *,
    system_instruction: str = "",
    json_mode: bool = False,
    temperature: float = 0.2,
    timeout: float = 45.0,
) -> str:
    """Call the Gemini REST API strictly server-side using `settings.llm_api_key`."""
    provider = (settings.llm_provider or "none").strip().lower()
    if provider != "gemini" or not settings.llm_api_key.strip():
        raise LLMError(
            "Gemini is not configured. Set LLM_PROVIDER=gemini and LLM_API_KEY in backend/.env and restart the backend."
        )

    model = get_effective_model()
    url = f"{GEMINI_API_BASE}/{model}:generateContent"

    body: dict[str, Any] = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": 4096,
        },
    }
    if system_instruction:
        body["systemInstruction"] = {"parts": [{"text": system_instruction}]}
    if json_mode:
        body["generationConfig"]["responseMimeType"] = "application/json"

    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": settings.llm_api_key.strip(),
    }

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(url, headers=headers, json=body)
    except httpx.TimeoutException:
        raise LLMError("Gemini request timed out. Please try again.")
    except httpx.HTTPError as exc:
        raise LLMError(f"Network error contacting Gemini API: {exc.__class__.__name__}")

    if resp.status_code != 200:
        detail = ""
        try:
            err_json = resp.json()
            detail = err_json.get("error", {}).get("message", "")
        except Exception:
            detail = resp.text[:240]
        # Never risk echoing the key back
        safe_detail = detail.replace(settings.llm_api_key.strip(), "[REDACTED]") if settings.llm_api_key else detail
        raise LLMError(f"Gemini API error ({resp.status_code}): {safe_detail[:240] or 'Request rejected.'}")

    data = resp.json()
    candidates = data.get("candidates") or []
    if not candidates:
        raise LLMError("Gemini returned no candidates for this request.")
    parts = candidates[0].get("content", {}).get("parts") or []
    text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
    if not text:
        raise LLMError("Gemini returned an empty response.")
    return text


async def generate_json(
    prompt: str,
    *,
    system_instruction: str = "",
    temperature: float = 0.2,
    timeout: float = 55.0,
) -> dict[str, Any]:
    raw = await generate_text(
        prompt,
        system_instruction=system_instruction,
        json_mode=True,
        temperature=temperature,
        timeout=timeout,
    )
    return extract_json_object(raw)


def slice_code_window(source: str, target_line: int, context_lines: int = 40) -> tuple[str, int, int]:
    """Return a numbered window around `target_line` plus (start_line, end_line)."""
    lines = source.splitlines()
    if not lines:
        return "", 1, 1
    safe_line = max(1, min(target_line, len(lines)))
    start = max(1, safe_line - context_lines)
    end = min(len(lines), safe_line + context_lines)
    snippet = "\n".join(f"{idx}: {lines[idx - 1]}" for idx in range(start, end + 1))
    return snippet, start, end
