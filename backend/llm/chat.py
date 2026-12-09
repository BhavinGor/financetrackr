"""Plain-text chat completion with provider fallback.

Used for insights, where the answer is prose rather than JSON. Each provider
is tried in turn; a provider with no key, or one that fails, is skipped.
"""
import os
import logging
import requests
from typing import Callable, List, Tuple

from .model_registry import MODEL_PRIORITY
from .groq_client import GROQ_MODELS, GROQ_URL
from .openrouter_client import OPENROUTER_URL

logger = logging.getLogger(__name__)


def _openai_style(url: str, key: str, models: List[str], system: str, prompt: str,
                  max_tokens: int, temperature: float, extra_headers=None) -> Tuple[str, str]:
    headers = {'Authorization': f'Bearer {key}', 'Content-Type': 'application/json', **(extra_headers or {})}
    errors = []
    for model in models:
        try:
            res = requests.post(url, headers=headers, timeout=40, json={
                'model': model,
                'messages': [{'role': 'system', 'content': system}, {'role': 'user', 'content': prompt}],
                'max_tokens': max_tokens,
                'temperature': temperature,
            })
            if res.status_code != 200:
                errors.append(f'{model}: HTTP {res.status_code}')
                continue
            text = (res.json().get('choices') or [{}])[0].get('message', {}).get('content', '')
            if text and text.strip():
                return text.strip(), model
            errors.append(f'{model}: empty reply')
        except Exception as exc:  # network, bad JSON
            errors.append(f'{model}: {exc}')
    raise RuntimeError('; '.join(errors) or 'no models')


def _groq(system, prompt, max_tokens, temperature):
    key = os.getenv('GROQ_API_KEY')
    if not key:
        raise RuntimeError('GROQ_API_KEY not configured')
    text, model = _openai_style(GROQ_URL, key, GROQ_MODELS, system, prompt, max_tokens, temperature)
    return text, f'groq/{model}'


def _openrouter(system, prompt, max_tokens, temperature):
    key = os.getenv('OPENROUTER_API_KEY')
    if not key:
        raise RuntimeError('OPENROUTER_API_KEY not configured')
    text, model = _openai_style(OPENROUTER_URL, key, MODEL_PRIORITY, system, prompt, max_tokens, temperature,
                                {'HTTP-Referer': 'https://financetrackr.app', 'X-Title': 'FinanceTrackr'})
    return text, f'openrouter/{model}'


PROVIDERS = {'groq': _groq, 'openrouter': _openrouter}


def chat(system: str, prompt: str, order: List[str], max_tokens: int = 500, temperature: float = 0.7,
         extra: dict = None) -> Tuple[str, str]:
    """Try each provider in `order` (names in PROVIDERS, or keys of `extra`).

    Returns (text, "provider/model"). Raises RuntimeError listing every failure.
    """
    table: dict = {**PROVIDERS, **(extra or {})}
    failures = []
    for name in order:
        fn: Callable = table.get(name)
        if not fn:
            continue
        try:
            return fn(system, prompt, max_tokens, temperature)
        except Exception as exc:
            logger.warning(f'Insight provider {name} failed: {exc}')
            failures.append(f'{name}: {str(exc)[:200]}')
    raise RuntimeError(' | '.join(failures) or 'no provider available')
