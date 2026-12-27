"""Thread-safe singleton embedding model loader (loads SentenceTransformer ONCE per model name)."""

from __future__ import annotations

import math
import threading
from typing import Protocol, Sequence


class EmbeddingModelUnavailableError(RuntimeError):
    """Raised when Sentence Transformers is missing or cannot load the configured model."""


class EmbedderProtocol(Protocol):
    model_name: str

    def encode(self, texts: Sequence[str]) -> list[list[float]]:
        """Encode texts into numeric vectors."""


class _SentenceTransformerAdapter:
    def __init__(self, model_name: str) -> None:
        try:
            from sentence_transformers import SentenceTransformer
        except ImportError as exc:
            raise EmbeddingModelUnavailableError(
                "sentence-transformers is not installed. Install backend/requirements.txt first."
            ) from exc

        try:
            self._model = SentenceTransformer(model_name)
        except Exception as exc:
            raise EmbeddingModelUnavailableError(
                f"Could not load embedding model '{model_name}': {type(exc).__name__}"
            ) from exc
        self.model_name = model_name

    def encode(self, texts: Sequence[str]) -> list[list[float]]:
        vectors = self._model.encode(list(texts), normalize_embeddings=True)
        return [[float(x) for x in row] for row in vectors]


class EmbeddingModelRegistry:
    """Guarantees each embedding model is loaded at most once per process."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._cache: dict[str, EmbedderProtocol] = {}
        self.load_counts: dict[str, int] = {}

    def get(
        self,
        model_name: str = "sentence-transformers/all-MiniLM-L6-v2",
        *,
        loader=None,
    ) -> EmbedderProtocol:
        with self._lock:
            if model_name not in self._cache:
                factory = loader or _SentenceTransformerAdapter
                self._cache[model_name] = factory(model_name)
                self.load_counts[model_name] = self.load_counts.get(model_name, 0) + 1
            return self._cache[model_name]

    def reset_for_tests(self) -> None:
        with self._lock:
            self._cache.clear()
            self.load_counts.clear()


embedding_registry = EmbeddingModelRegistry()


def get_embedding_model(
    model_name: str = "sentence-transformers/all-MiniLM-L6-v2",
    *,
    loader=None,
) -> EmbedderProtocol:
    """Return cached singleton embedder for model_name (loads once)."""
    return embedding_registry.get(model_name, loader=loader)


def cosine_similarity_score(vec_a: Sequence[float], vec_b: Sequence[float]) -> float:
    """Pure-Python cosine similarity scaled to [0.0, 100.0] (clamps negative to 0.0)."""
    if len(vec_a) != len(vec_b) or not vec_a:
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    raw = dot / (norm_a * norm_b)
    return round(max(0.0, min(1.0, raw)) * 100.0, 2)
