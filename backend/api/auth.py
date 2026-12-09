"""
Request authentication.

Every API request must carry a Supabase access token (`Authorization: Bearer`).
The token is verified server-side and the user id comes from it, never from the
request body or query string. (App data lives in Supabase Postgres behind
row-level security; this API only serves PDF parsing and AI.)

Verification: if SUPABASE_JWT_SECRET is set the HS256 signature is checked
locally; otherwise the token is checked by asking Supabase (`/auth/v1/user`),
with a short cache so one page load does not make dozens of round trips.
"""
import os
import time
from typing import Optional

import jwt
import requests
from flask import Flask, g, jsonify, request

from utils.logger import setup_logger

logger = setup_logger(__name__)

_CACHE_TTL = 60
_cache: dict = {}


def _settings():
    return (
        (os.getenv('SUPABASE_URL') or os.getenv('VITE_SUPABASE_URL') or '').rstrip('/'),
        os.getenv('SUPABASE_ANON_KEY') or os.getenv('VITE_SUPABASE_ANON_KEY') or '',
        os.getenv('SUPABASE_JWT_SECRET') or '',
    )


def _verify_local(token: str, secret: str) -> Optional[dict]:
    try:
        claims = jwt.decode(token, secret, algorithms=['HS256'], audience='authenticated')
    except jwt.PyJWTError:
        return None
    return {
        'id': claims.get('sub'),
        'email': claims.get('email'),
        # user_metadata is user-editable, so a local token never proves the email.
        'verified': False,
    }


def _verify_remote(token: str, url: str, anon: str) -> Optional[dict]:
    hit = _cache.get(token)
    if hit and hit[0] > time.time():
        return hit[1]
    try:
        res = requests.get(
            f'{url}/auth/v1/user',
            headers={'Authorization': f'Bearer {token}', 'apikey': anon},
            timeout=8,
        )
    except requests.RequestException as exc:
        logger.error(f'Supabase unreachable: {exc}')
        return None
    if res.status_code != 200:
        return None
    data = res.json()
    user = {
        'id': data.get('id'),
        'email': data.get('email'),
        'verified': bool(data.get('email_confirmed_at') or data.get('confirmed_at')),
    }
    _cache[token] = (time.time() + _CACHE_TTL, user)
    if len(_cache) > 500:
        _cache.clear()
    return user


def authenticate() -> Optional[tuple]:
    """before_request hook: sets g.user_id / g.user_email or returns a 401."""
    if request.method == 'OPTIONS' or request.path.endswith('/health'):
        return None
    header = request.headers.get('Authorization', '')
    if not header.lower().startswith('bearer '):
        return jsonify({'error': 'Authentication required'}), 401
    token = header[7:].strip()

    url, anon, secret = _settings()
    user = _verify_local(token, secret) if secret else None
    if user is None and url and anon:
        user = _verify_remote(token, url, anon)
    if not user or not user.get('id'):
        return jsonify({'error': 'Invalid or expired session'}), 401

    g.user_id = user['id']
    g.user_email = (user.get('email') or '').lower()
    return None


def protect(app: Flask) -> None:
    """Require a verified session on every /api/ route."""
    @app.before_request
    def _require_session():
        if request.path.startswith('/api/'):
            return authenticate()
        return None
