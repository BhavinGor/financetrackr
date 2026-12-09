"""
AI Proxy Routes

Proxies AI requests (Bedrock, Gemini) through the backend so API keys
never reach the browser.
"""
import json
import os
from flask import Blueprint, g, request, jsonify
from utils.logger import setup_logger
from config import Config
from llm.chat import chat

logger = setup_logger(__name__)

ai_bp = Blueprint('ai', __name__)


def _summarise(transactions) -> str:
    """Totals computed here so the model quotes figures instead of doing sums.

    Besides overall totals it gives the date range, per-year and last-six-month totals, so
    questions about a particular year or month can be answered from facts, not guessed.
    """
    income = expense = 0.0
    by_category: dict = {}
    by_period: dict = {}  # 'YYYY' and 'YYYY-MM' -> [income, expense]
    dates = []
    for t in transactions:
        try:
            amount = float(t.get('amount') or 0)
        except (TypeError, ValueError):
            continue
        is_income = str(t.get('type', '')).lower() == 'income'
        date = str(t.get('date') or '')[:10]
        if len(date) >= 7:
            dates.append(date)
            for key in (date[:4], date[:7]):
                by_period.setdefault(key, [0.0, 0.0])[0 if is_income else 1] += amount
        if is_income:
            income += amount
        else:
            expense += amount
            cat = str(t.get('category') or 'Other')
            by_category[cat] = by_category.get(cat, 0.0) + amount
    lines = []
    if dates:
        lines.append(f'- Transactions cover {min(dates)} to {max(dates)} ({len(dates)} transactions)')
    lines += [f'- Total income: ₹{income:,.2f}', f'- Total expenses: ₹{expense:,.2f}']
    if income > 0:
        lines.append(f'- Expenses as a share of income: {expense / income * 100:.1f}%')
    for cat, amt in sorted(by_category.items(), key=lambda kv: -kv[1])[:8]:
        lines.append(f'- Spent on {cat}: ₹{amt:,.2f}')
    years = sorted(k for k in by_period if len(k) == 4)
    if len(years) > 1:
        for y in years:
            lines.append(f'- Year {y}: income ₹{by_period[y][0]:,.2f}, expenses ₹{by_period[y][1]:,.2f}')
    for m in sorted(k for k in by_period if len(k) == 7)[-6:]:
        lines.append(f'- Month {m}: income ₹{by_period[m][0]:,.2f}, expenses ₹{by_period[m][1]:,.2f}')
    return '\n'.join(lines)


@ai_bp.route('/insights', methods=['POST'])
def get_insights():
    """
    Proxy for financial insights generation.
    
    Request body:
        { "transactions": [...], "balance": number, "provider": "bedrock"|"gemini", "user_id": string }
    """
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'Request body required'}), 400

        user_id = g.user_id
        if not user_id:
            return jsonify({'error': 'Authentication required'}), 401

        transactions = data.get('transactions', [])
        balance = data.get('balance', 0)
        provider = data.get('provider', 'auto')
        question = (data.get('question') or '').strip()[:500]

        recent_tx = transactions[:15]
        recent_str = '\n'.join(
            f"{t.get('date', '')}: {t.get('type', '')} - {t.get('category', '')} (₹{t.get('amount', 0)}) - {t.get('description', '')}"
            for t in recent_tx
        )

        summary = _summarise(transactions)

        prompt = f"""You are a financial advisor for the "FinanceTrackr" app tailored for an Indian user context.
Current Total Balance: ₹{balance}

Totals across all {len(transactions)} transactions (already calculated, use these figures as they are):
{summary}

Here are the recent transactions:
{recent_str}

Please provide a concise, 3-point financial insight or advice summary based on this data.
Focus on spending habits, potential savings, or budget alerts.
Keep the tone professional yet encouraging.
Format as a markdown list."""
        if question:
            prompt = prompt.replace(
                'Please provide a concise, 3-point financial insight or advice summary based on this data.',
                f'Answer this question from the user using only the data above: {question}',
            ).replace('Format as a markdown list.', 'Keep it short; use a markdown list only if it helps.')

        # 'auto' (and the old 'bedrock') try the free hosted models first, then Bedrock.
        orders = {
            'auto': ['groq', 'openrouter', 'bedrock'],
            'bedrock': ['groq', 'openrouter', 'bedrock'],
            'groq': ['groq', 'openrouter'],
            'openrouter': ['openrouter', 'groq'],
        }
        if provider == 'gemini':
            return _call_gemini(prompt, max_tokens=500, temperature=0.7)
        if provider not in orders:
            return jsonify({'error': f'Unsupported provider: {provider}'}), 400

        def bedrock(system, text, max_tokens, temperature):
            return _call_bedrock_text(text, max_tokens, temperature), 'bedrock'

        try:
            text, used = chat(
                'You are a careful financial assistant for an Indian user.', prompt,
                orders[provider], max_tokens=500, temperature=0.7, extra={'bedrock': bedrock},
            )
        except RuntimeError as exc:
            logger.error(f'All insight providers failed: {exc}')
            return jsonify({'error': 'No AI provider could answer right now.'}), 502
        return jsonify({'insights': text, 'model': used})

    except Exception as e:
        logger.exception('Error in /api/ai/insights')
        return jsonify({'error': str(e)}), 500


@ai_bp.route('/extract', methods=['POST'])
def extract_transactions():
    """
    Proxy for PDF transaction extraction.
    
    Request body:
        { "pdf_text": string, "provider": "bedrock"|"gemini", "user_id": string }
    """
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'Request body required'}), 400

        user_id = g.user_id
        if not user_id:
            return jsonify({'error': 'Authentication required'}), 401

        pdf_text = data.get('pdf_text', '')
        provider = data.get('provider', 'bedrock')

        if not pdf_text or not pdf_text.strip():
            return jsonify({'error': 'No text available for extraction'}), 400

        prompt = f"""You are a financial data extraction assistant. Analyze this bank statement or bill text and extract transaction information.

PDF Content:
\"\"\"
{pdf_text[:5000]} 
\"\"\"

Extract and return ONLY a JSON object with this exact structure (no markdown, no explanation):
{{
  "accountInfo": {{
    "bankName": "string or null",
    "accountNumber": "last 4 digits only or null",
    "accountHolderName": "string or null"
  }},
  "statementPeriod": {{
    "from": "YYYY-MM-DD or null",
    "to": "YYYY-MM-DD or null"
  }},
  "transactions": [
    {{
      "date": "YYYY-MM-DD",
      "description": "merchant/description",
      "amount": number (absolute value),
      "type": "debit" or "credit",
      "category": "Food|Groceries|Rent|Transport|Fuel|Utilities|Shopping|Entertainment|Salary|Freelance|Insurance|Savings|Other",
      "balance": number or null
    }}
  ]
}}

Rules:
1. Convert all dates STRICTLY to YYYY-MM-DD format (e.g. 2024-03-25). Convert DD/MM/YYYY or MM/DD/YYYY to YYYY-MM-DD.
2. amount should be absolute value (no negatives)
3. type: "debit" for expenses/withdrawals, "credit" for income/deposits
4. Auto-categorize based on merchant/description (be smart about this)
5. If balance is available in PDF, include it
6. Only include actual transactions (ignore headers/footers)
7. Return valid JSON only - no markdown code blocks"""

        if provider == 'bedrock':
            result = _call_bedrock_raw(prompt, max_tokens=4000, temperature=0.1)
        elif provider == 'gemini':
            result = _call_gemini_raw(prompt, max_tokens=4000, temperature=0.1)
        else:
            return jsonify({'error': f'Unsupported provider: {provider}'}), 400

        # Parse JSON from AI response
        extracted = _extract_json(result)
        if not extracted or 'transactions' not in extracted:
            return jsonify({'error': 'No transactions found in PDF'}), 400

        return jsonify({'success': True, 'data': extracted}), 200

    except Exception as e:
        logger.exception('Error in /api/ai/extract')
        return jsonify({'error': str(e)}), 500


def _call_bedrock_text(prompt: str, max_tokens: int = 500, temperature: float = 0.7) -> str:
    return _call_bedrock_raw(prompt, max_tokens, temperature)


def _call_bedrock(prompt: str, max_tokens: int = 500, temperature: float = 0.7):
    """Call AWS Bedrock and return formatted response."""
    import boto3

    client = boto3.client(
        'bedrock-runtime',
        region_name=Config.AWS_REGION,
        aws_access_key_id=Config.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=Config.AWS_SECRET_ACCESS_KEY,
    )

    payload = {
        "messages": [{"role": "user", "content": [{"text": prompt}]}],
        "inferenceConfig": {"max_new_tokens": max_tokens, "temperature": temperature}
    }

    response = client.invoke_model(
        modelId=Config.BEDROCK_MODEL_ID,
        contentType="application/json",
        accept="application/json",
        body=json.dumps(payload),
    )

    body = json.loads(response['body'].read())
    text = body['output']['message']['content'][0]['text']
    return jsonify({'insights': text})


def _call_bedrock_raw(prompt: str, max_tokens: int = 4000, temperature: float = 0.1) -> str:
    """Call AWS Bedrock and return raw text."""
    import boto3

    client = boto3.client(
        'bedrock-runtime',
        region_name=Config.AWS_REGION,
        aws_access_key_id=Config.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=Config.AWS_SECRET_ACCESS_KEY,
    )

    payload = {
        "messages": [{"role": "user", "content": [{"text": prompt}]}],
        "inferenceConfig": {"max_new_tokens": max_tokens, "temperature": temperature}
    }

    response = client.invoke_model(
        modelId=Config.BEDROCK_MODEL_ID,
        contentType="application/json",
        accept="application/json",
        body=json.dumps(payload),
    )

    body = json.loads(response['body'].read())
    return body['output']['message']['content'][0]['text']


def _call_gemini(prompt: str, max_tokens: int = 500, temperature: float = 0.7):
    """Call Google Gemini and return formatted response."""
    from google import genai

    api_key = os.getenv('GEMINI_API_KEY')
    if not api_key:
        return jsonify({'error': 'Gemini API key not configured'}), 500

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model='gemini-2.5-flash',
        contents=prompt,
        config={'max_output_tokens': max_tokens, 'temperature': temperature}
    )
    return jsonify({'insights': response.text or 'No insights generated.'})


def _call_gemini_raw(prompt: str, max_tokens: int = 4000, temperature: float = 0.1) -> str:
    """Call Google Gemini and return raw text."""
    from google import genai

    api_key = os.getenv('GEMINI_API_KEY')
    if not api_key:
        raise ValueError('Gemini API key not configured')

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model='gemini-2.5-flash',
        contents=prompt,
        config={'max_output_tokens': max_tokens, 'temperature': temperature}
    )
    return response.text or ''


def _extract_json(text: str):
    """Extract JSON object from AI response text."""
    import re
    match = re.search(r'\{[\s\S]*\}', text)
    if match:
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            return None
    return None
