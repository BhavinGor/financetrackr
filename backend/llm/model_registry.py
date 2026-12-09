
"""
Registry for LLM models and their configurations.
"""

# Priority order — free models on OpenRouter that answered a live test on 2026-10-27; this list goes stale, re-check with GET /api/v1/models
MODEL_PRIORITY = [
    "poolside/laguna-s-2.1:free",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "nvidia/nemotron-3.5-lightning:free",
    "google/gemma-4-31b-it:free",
]
