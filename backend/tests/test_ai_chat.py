"""Tests for the insight provider chain and the precomputed totals."""
import os
import sys
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from llm import chat as chat_mod
from api.ai_routes import _summarise


class FakeResponse:
    def __init__(self, status, text=''):
        self.status_code = status
        self._text = text

    def json(self):
        return {'choices': [{'message': {'content': self._text}}]}


def test_falls_through_failed_models_and_providers(monkeypatch):
    monkeypatch.setenv('GROQ_API_KEY', 'g')
    monkeypatch.setenv('OPENROUTER_API_KEY', 'o')
    calls = []

    def fake_post(url, headers=None, json=None, timeout=None):
        calls.append((url, json['model']))
        if 'groq' in url:
            return FakeResponse(404)
        return FakeResponse(200, 'answer from openrouter') if len(calls) > len(chat_mod.GROQ_MODELS) + 1 else FakeResponse(429)

    monkeypatch.setattr(chat_mod.requests, 'post', fake_post)
    text, used = chat_mod.chat('sys', 'hi', ['groq', 'openrouter'])
    assert text == 'answer from openrouter'
    assert used.startswith('openrouter/')
    assert sum('groq' in u for u, _ in calls) == len(chat_mod.GROQ_MODELS)


def test_provider_without_key_is_skipped(monkeypatch):
    monkeypatch.delenv('GROQ_API_KEY', raising=False)
    monkeypatch.setenv('OPENROUTER_API_KEY', 'o')
    monkeypatch.setattr(chat_mod.requests, 'post', lambda *a, **k: FakeResponse(200, 'ok'))
    assert chat_mod.chat('sys', 'hi', ['groq', 'openrouter'])[1].startswith('openrouter/')


def test_all_failing_raises_with_reasons(monkeypatch):
    monkeypatch.delenv('GROQ_API_KEY', raising=False)
    monkeypatch.delenv('OPENROUTER_API_KEY', raising=False)
    with pytest.raises(RuntimeError) as exc:
        chat_mod.chat('sys', 'hi', ['groq', 'openrouter'])
    assert 'GROQ_API_KEY' in str(exc.value)


def test_summary_totals_and_categories():
    out = _summarise([
        {'type': 'Income', 'category': 'Salary', 'amount': 80000},
        {'type': 'Expense', 'category': 'Food', 'amount': 525},
        {'type': 'Expense', 'category': 'Food', 'amount': 75},
        {'type': 'Expense', 'category': 'Fuel', 'amount': 'bad'},
    ])
    assert 'Total income: ₹80,000.00' in out
    assert 'Total expenses: ₹600.00' in out
    assert 'Spent on Food: ₹600.00' in out
    assert '0.8%' in out


def test_summary_includes_date_range_and_yearly_totals():
    from api.ai_routes import _summarise
    txs = [
        {'date': '2025-12-30', 'amount': 100, 'type': 'Income', 'category': 'Salary'},
        {'date': '2026-01-02', 'amount': 40, 'type': 'Expense', 'category': 'Food'},
        {'date': '2026-01-15', 'amount': 500, 'type': 'Income', 'category': 'Salary'},
    ]
    out = _summarise(txs)
    assert 'cover 2025-12-30 to 2026-01-15 (3 transactions)' in out
    assert 'Year 2026: income ₹500.00, expenses ₹40.00' in out
    assert 'Month 2026-01: income ₹500.00, expenses ₹40.00' in out
