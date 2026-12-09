"""Tests for request authentication on the API (PDF parsing and AI)."""
import os
import sys

import jwt
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

SECRET = 'test-secret-value-with-enough-length-1234'


@pytest.fixture(autouse=True)
def env(monkeypatch):
    monkeypatch.setenv('SUPABASE_JWT_SECRET', SECRET)
    monkeypatch.delenv('VITE_SUPABASE_URL', raising=False)
    monkeypatch.delenv('SUPABASE_URL', raising=False)


@pytest.fixture
def client():
    from flask import Flask
    from api.routes import register_routes
    app = Flask(__name__)
    register_routes(app)
    return app.test_client()


def token(sub='uuid-1', email='a@example.com', secret=SECRET):
    return jwt.encode({'sub': sub, 'email': email, 'aud': 'authenticated'}, secret, algorithm='HS256')


def test_rejects_missing_and_forged_tokens(client):
    assert client.post('/api/ai/insights', json={}).status_code == 401
    bad = {'Authorization': f"Bearer {token(secret='x' * 40)}"}
    assert client.post('/api/ai/insights', json={}, headers=bad).status_code == 401


def test_valid_token_passes_the_gate(client):
    res = client.post('/api/ai/insights', json={}, headers={'Authorization': f'Bearer {token()}'})
    assert res.status_code != 401


def test_health_checks_are_public(client):
    assert client.get('/api/pdf/health').status_code == 200


def test_local_token_never_counts_as_verified():
    from api.auth import _verify_local
    forged = jwt.encode({'sub': 'u', 'email': 'a@example.com', 'aud': 'authenticated',
                         'user_metadata': {'email_verified': True}}, SECRET, algorithm='HS256')
    assert _verify_local(forged, SECRET)['verified'] is False
