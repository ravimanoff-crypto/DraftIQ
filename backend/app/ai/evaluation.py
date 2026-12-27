"""Precision, recall, and F1 evaluation script for the hand-labelled resume test set.

Usage (once Python 3.12 + spaCy are installed):
    Set-Location "p:\\DraftIQ\\backend"
    .\\.venv\\Scripts\\python.exe -m app.ai.evaluation
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.ai.resume_nlp import extract_resume_structured_data

DEFAULT_DATASET_PATH = Path(__file__).resolve().parents[2] / "tests" / "eval" / "labelled_resumes.json"


@dataclass(frozen=True)
class Metrics:
    tp: int
    fp: int
    fn: int

    @property
    def precision(self) -> float:
        denom = self.tp + self.fp
        return round(self.tp / denom, 4) if denom else 1.0

    @property
    def recall(self) -> float:
        denom = self.tp + self.fn
        return round(self.tp / denom, 4) if denom else 1.0

    @property
    def f1(self) -> float:
        p, r = self.precision, self.recall
        return round((2 * p * r) / (p + r), 4) if (p + r) else 0.0


def _score_sets(expected: set[str], predicted: set[str]) -> Metrics:
    tp = len(expected & predicted)
    fp = len(predicted - expected)
    fn = len(expected - predicted)
    return Metrics(tp=tp, fp=fp, fn=fn)


def evaluate_dataset(dataset_path: str | Path | None = None) -> dict[str, Any]:
    path = Path(dataset_path) if dataset_path else DEFAULT_DATASET_PATH
    samples = json.loads(path.read_text(encoding="utf-8"))["samples"]

    counts = {
        "technical_skills": [0, 0, 0],
        "soft_skills": [0, 0, 0],
        "contact_email": [0, 0, 0],
        "education_count": [0, 0, 0],
        "certifications_count": [0, 0, 0],
    }
    per_sample: list[dict[str, Any]] = []

    for sample in samples:
        extracted = extract_resume_structured_data(sample["text"])
        labels = sample["labels"]

        pred_tech = {s["slug"] for s in extracted["technical_skills"]}
        exp_tech = set(labels.get("technical_skills", []))
        m_tech = _score_sets(exp_tech, pred_tech)
        counts["technical_skills"][0] += m_tech.tp
        counts["technical_skills"][1] += m_tech.fp
        counts["technical_skills"][2] += m_tech.fn

        pred_soft = {s["slug"] for s in extracted["soft_skills"]}
        exp_soft = set(labels.get("soft_skills", []))
        m_soft = _score_sets(exp_soft, pred_soft)
        counts["soft_skills"][0] += m_soft.tp
        counts["soft_skills"][1] += m_soft.fp
        counts["soft_skills"][2] += m_soft.fn

        exp_email = {labels["email"].lower()} if labels.get("email") else set()
        pred_email = (
            {extracted["contact"]["email"]["value"].lower()}
            if extracted["contact"].get("email")
            else set()
        )
        m_email = _score_sets(exp_email, pred_email)
        counts["contact_email"][0] += m_email.tp
        counts["contact_email"][1] += m_email.fp
        counts["contact_email"][2] += m_email.fn

        exp_edu_n = int(labels.get("education_count", 0))
        pred_edu_n = len(extracted["education"])
        tp_edu = min(exp_edu_n, pred_edu_n)
        counts["education_count"][0] += tp_edu
        counts["education_count"][1] += max(0, pred_edu_n - exp_edu_n)
        counts["education_count"][2] += max(0, exp_edu_n - pred_edu_n)

        exp_cert_n = int(labels.get("certifications_count", 0))
        pred_cert_n = len(extracted["certifications"])
        tp_cert = min(exp_cert_n, pred_cert_n)
        counts["certifications_count"][0] += tp_cert
        counts["certifications_count"][1] += max(0, pred_cert_n - exp_cert_n)
        counts["certifications_count"][2] += max(0, exp_cert_n - pred_cert_n)

        per_sample.append(
            {
                "id": sample["id"],
                "tech_fp": sorted(pred_tech - exp_tech),
                "tech_fn": sorted(exp_tech - pred_tech),
                "soft_fp": sorted(pred_soft - exp_soft),
                "soft_fn": sorted(exp_soft - pred_soft),
            }
        )

    summary = {}
    total_tp = total_fp = total_fn = 0
    for key, (tp, fp, fn) in counts.items():
        m = Metrics(tp=tp, fp=fp, fn=fn)
        summary[key] = {
            "tp": tp,
            "fp": fp,
            "fn": fn,
            "precision": m.precision,
            "recall": m.recall,
            "f1": m.f1,
        }
        total_tp += tp
        total_fp += fp
        total_fn += fn

    overall = Metrics(tp=total_tp, fp=total_fp, fn=total_fn)
    return {
        "sample_count": len(samples),
        "overall": {
            "tp": overall.tp,
            "fp": overall.fp,
            "fn": overall.fn,
            "precision": overall.precision,
            "recall": overall.recall,
            "f1": overall.f1,
        },
        "by_category": summary,
        "per_sample_errors": per_sample,
    }


def main() -> None:
    report = evaluate_dataset()
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
