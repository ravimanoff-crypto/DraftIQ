"""Optional explanation layer (STRICTLY OFF by default; app works identically without any LLM)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class LLMExplainerConfig:
    enabled: bool = False
    provider: str = "disabled"
    api_key: str = ""
    api_url: str = ""


def _build_deterministic_explanation(
    match_result: dict[str, Any],
    roadmap: dict[str, Any],
) -> dict[str, Any]:
    overall = match_result.get("overall_score", 0.0)
    coverage = (match_result.get("data_coverage") or {}).get("percent", 100.0)
    tech_ev = ((match_result.get("components") or {}).get("technical_skills") or {}).get("evidence") or {}
    exact_n = len(tech_ev.get("exact_matches") or [])
    related_n = len(tech_ev.get("related_matches") or [])
    mandatory_gaps = roadmap.get("mandatory_count", 0)
    preferred_gaps = roadmap.get("preferred_count", 0)
    total_hours = roadmap.get("total_estimated_hours", 0)

    top_steps = [
        f"{step['order']}. {step['skill_name']} ({step['requirement_type']}, ~{step['estimated_hours']}h)"
        for step in (roadmap.get("roadmap_steps") or [])[:3]
    ]

    summary = (
        f"Overall match score is {overall:.1f}/100 (based on {coverage:.1f}% of configured signals). "
        f"Found {exact_n} exact skill match(es) and {related_n} related partial-credit skill(s). "
        f"Closing {mandatory_gaps} mandatory and {preferred_gaps} preferred gap(s) is estimated at ~{total_hours} hours."
    )
    return {
        "mode": "deterministic",
        "llm_used": False,
        "summary": summary,
        "next_actions": top_steps,
        "note": "Generated deterministically without any external LLM call.",
    }


def explain_match_and_roadmap(
    match_result: dict[str, Any],
    roadmap: dict[str, Any],
    *,
    config: LLMExplainerConfig | None = None,
) -> dict[str, Any]:
    """Return a concise explanation; LLM stays OFF by default and falls back cleanly if unconfigured."""
    cfg = config or LLMExplainerConfig()
    if not cfg.enabled or cfg.provider == "disabled":
        return _build_deterministic_explanation(match_result, roadmap)

    # Honest guard: never pretend an LLM ran without an explicit configured provider + key.
    if not cfg.api_key or not cfg.api_url:
        fallback = _build_deterministic_explanation(match_result, roadmap)
        fallback["note"] = (
            "LLM explanation was enabled without complete provider credentials; "
            "fell back cleanly to the deterministic explanation."
        )
        return fallback

    # Placeholder hook kept strictly non-fabricating until an approved provider adapter is wired.
    fallback = _build_deterministic_explanation(match_result, roadmap)
    fallback["note"] = (
        f"Optional LLM provider '{cfg.provider}' adapter is not wired in this build; "
        "used the deterministic explanation instead."
    )
    return fallback
