"""Canonical skill slug normalization matching skill_taxonomy.json conventions."""

from __future__ import annotations

import re

_EXACT_OVERRIDES = {
    "c++": "cpp",
    "c#": "csharp",
    "f#": "fsharp",
    ".net": "dotnet",
    "ci/cd": "cicd",
    "node.js": "nodejs",
    "next.js": "nextjs",
    "vue.js": "vuejs",
    "react.js": "react",
    "express.js": "express",
    "asp.net": "aspnet",
}


def slugify_skill(value: str) -> str:
    """Convert a skill name or slug into a collision-safe lowercase taxonomy slug."""
    cleaned = value.strip().lower()
    if cleaned in _EXACT_OVERRIDES:
        return _EXACT_OVERRIDES[cleaned]

    # Preserve punctuation semantics before stripping remaining non-alphanumeric chars.
    normalized = (
        cleaned.replace("++", "pp")
        .replace("#", "sharp")
        .replace("ci/cd", "cicd")
        .replace(".net", "dotnet")
    )
    slug = re.sub(r"[^a-z0-9]+", "-", normalized).strip("-")
    return slug[:100] or "custom-skill"
