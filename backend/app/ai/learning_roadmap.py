"""Deterministic learning roadmap generator backed strictly by curated verified resources."""

from __future__ import annotations

import json
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
from typing import Any

RESOURCES_PATH = Path(__file__).with_name("curated_resources.json")

_CATEGORY_LABELS = {
    "programming": "Programming Languages",
    "framework": "Frameworks & Backends",
    "frontend": "Frontend & UI",
    "database": "Databases & Data Storage",
    "cloud_devops": "Cloud & DevOps",
    "ml_nlp": "ML & NLP",
    "testing": "Testing & QA",
    "architecture": "Architecture & APIs",
    "security": "Security & Auth",
    "tooling": "Developer Tooling",
    "soft_skill": "Soft Skills & Ways of Working",
    "other": "Other",
}


@lru_cache(maxsize=1)
def load_curated_resources(path: str | None = None) -> tuple[str, dict[str, dict[str, Any]]]:
    target = Path(path) if path else RESOURCES_PATH
    payload = json.loads(target.read_text(encoding="utf-8"))
    by_slug: dict[str, dict[str, Any]] = {}
    for item in payload.get("skills", []):
        by_slug[item["slug"].lower()] = item
    return str(payload.get("version", "1.0.0")), by_slug


def _build_capstone_project(ordered_steps: list[dict[str, Any]]) -> dict[str, Any] | None:
    mandatory_steps = [s for s in ordered_steps if s["requirement_type"] == "mandatory"]
    chosen = (mandatory_steps or ordered_steps)[:3]
    if not chosen:
        return None
    names = [s["skill_name"] for s in chosen]
    return {
        "title": f"Portfolio Capstone: {' + '.join(names)}",
        "skills_combined": [s["skill_slug"] for s in chosen],
        "estimated_hours": max(6, min(20, sum(max(2, s["estimated_hours"] // 2) for s in chosen))),
        "brief": (
            f"Build and test one small end-to-end project combining {', '.join(names)} "
            "with a README, automated tests, and clear reproduction steps."
        ),
    }


def _topological_sort_steps(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Order mandatory strictly before preferred, respecting prerequisites within each tier."""
    by_slug = {item["skill_slug"]: item for item in items}
    present = set(by_slug.keys())

    def sort_tier(tier_items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        tier_slugs = {i["skill_slug"] for i in tier_items}
        remaining = {
            i["skill_slug"]: sorted(
                [p for p in i.get("prerequisites", []) if p in tier_slugs and p != i["skill_slug"]]
            )
            for i in tier_items
        }
        ordered: list[dict[str, Any]] = []
        emitted: set[str] = set()

        while remaining:
            ready = [slug for slug, deps in remaining.items() if all(d in emitted for d in deps)]
            if not ready:
                # Cycle guard: pick highest priority remaining item deterministically.
                ready = list(remaining.keys())
            ready.sort(key=lambda s: (-by_slug[s]["priority_score"], by_slug[s]["skill_name"].lower()))
            chosen = ready[0]
            ordered.append(by_slug[chosen])
            emitted.add(chosen)
            del remaining[chosen]
        return ordered

    mandatory = [i for i in items if i["requirement_type"] == "mandatory"]
    preferred = [i for i in items if i["requirement_type"] == "preferred"]

    # Ensure if a preferred skill is a prerequisite for a mandatory skill, we flag it clearly.
    ordered_all = sort_tier(mandatory) + sort_tier(preferred)
    for idx, step in enumerate(ordered_all, start=1):
        step["order"] = idx
        step["unmet_prerequisites"] = [p for p in step.get("prerequisites", []) if p in present]
    return ordered_all


def generate_learning_roadmap(
    missing_skills: list[dict[str, Any]],
    *,
    related_matches: list[dict[str, Any]] | None = None,
    weekly_hours: int = 8,
    resources_path: str | None = None,
) -> dict[str, Any]:
    """Build a prioritized, category-grouped learning roadmap from Phase 8 missing skills.

    - Mandatory gaps ALWAYS precede preferred gaps.
    - Never invents courses or URLs: uncatalogued skills return resources=[] with an honest note.
    """
    if weekly_hours < 1:
        raise ValueError("weekly_hours must be >= 1.")

    version, catalog = load_curated_resources(resources_path)

    # Track related-skill familiarity (from Phase 8 partial credit) for transparent ramp-up notes.
    related_by_missing: dict[str, dict[str, Any]] = {}
    for rel in related_matches or []:
        slug = str(rel.get("slug") or "").lower()
        if slug:
            related_by_missing[slug] = rel

    # Include both truly missing AND partial-credit related skills if the caller passes only missing_skills.
    seen: set[str] = set()
    raw_steps: list[dict[str, Any]] = []

    for entry in missing_skills or []:
        slug = str(entry.get("slug") or entry.get("skill") or "").strip().lower()
        if not slug or slug in seen:
            continue
        seen.add(slug)

        req_type = str(entry.get("requirement_type") or "preferred").lower()
        if req_type not in {"mandatory", "preferred"}:
            req_type = "preferred"

        curated = catalog.get(slug)
        skill_name = str(entry.get("skill") or entry.get("name") or (curated["name"] if curated else slug))
        category = str(entry.get("category") or (curated["category"] if curated else "other"))
        prerequisites = list(curated.get("prerequisites", [])) if curated else []

        base_priority = 80 if req_type == "mandatory" else 45
        # Slight boost for foundational skills that have prerequisites or are core languages.
        category_boost = 10 if category in {"programming", "database", "framework"} else 5
        related_info = related_by_missing.get(slug)
        related_penalty = -5 if related_info else 0
        priority_score = max(10, min(100, base_priority + category_boost + related_penalty))

        if curated:
            est_hours = int(curated["estimated_hours"])
            if related_info:
                # Related-skill familiarity modestly reduces ramp-up effort.
                est_hours = max(2, round(est_hours * 0.75))
            topics = list(curated["topics"])
            practice_project = curated["practice_project"]
            resources = list(curated["resources"])
            resource_note = None
        else:
            est_hours = 4
            topics = [
                f"Core fundamentals of {skill_name}",
                f"Hands-on syntax/workflow exercises for {skill_name}",
                f"Build and test a tiny {skill_name} example",
            ]
            practice_project = f"Create a small documented demo using {skill_name} with basic tests."
            resources = []
            resource_note = "No verified curated resource is listed for this skill yet (no URL invented)."

        familiarity_note = (
            f"Related familiarity via '{related_info['related_candidate_skill']}' "
            f"(partial credit {related_info.get('credit', 0):.2f}) reduces estimated ramp-up time."
            if related_info
            else None
        )

        raw_steps.append(
            {
                "order": 0,
                "skill_slug": slug,
                "skill_name": skill_name,
                "category": category,
                "category_label": _CATEGORY_LABELS.get(category, category.title()),
                "requirement_type": req_type,
                "priority_score": priority_score,
                "estimated_hours": est_hours,
                "topics": topics,
                "practice_project": practice_project,
                "prerequisites": prerequisites,
                "familiarity_note": familiarity_note,
                "resources": resources,
                "resource_note": resource_note,
            }
        )

    ordered_steps = _topological_sort_steps(raw_steps)

    grouped_map: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for step in ordered_steps:
        grouped_map[step["category"]].append(step)

    grouped_by_category = [
        {
            "category": cat,
            "category_label": _CATEGORY_LABELS.get(cat, cat.title()),
            "step_count": len(items),
            "estimated_hours": sum(i["estimated_hours"] for i in items),
            "items": items,
        }
        for cat, items in sorted(
            grouped_map.items(),
            key=lambda kv: (-max(i["priority_score"] for i in kv[1]), kv[0]),
        )
    ]

    mandatory_hours = sum(s["estimated_hours"] for s in ordered_steps if s["requirement_type"] == "mandatory")
    preferred_hours = sum(s["estimated_hours"] for s in ordered_steps if s["requirement_type"] == "preferred")
    total_hours = mandatory_hours + preferred_hours

    return {
        "catalog_version": version,
        "total_gaps": len(ordered_steps),
        "mandatory_count": sum(1 for s in ordered_steps if s["requirement_type"] == "mandatory"),
        "preferred_count": sum(1 for s in ordered_steps if s["requirement_type"] == "preferred"),
        "mandatory_hours": mandatory_hours,
        "preferred_hours": preferred_hours,
        "total_estimated_hours": total_hours,
        "estimated_weeks": round(total_hours / weekly_hours, 1) if total_hours else 0.0,
        "weekly_hours_assumed": weekly_hours,
        "roadmap_steps": ordered_steps,
        "grouped_by_category": grouped_by_category,
        "capstone_project": _build_capstone_project(ordered_steps),
    }
