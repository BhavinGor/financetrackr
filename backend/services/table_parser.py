"""Deterministic parser for tabular bank statements.

Statements whose rows read "DATE  NARRATION  AMOUNT  BALANCE" (HDFC, ICICI, SBI and most
others) do not need a language model: the date and amounts are right there, and whether a
row is a debit or a credit follows from how the running balance moved. The result is exact,
instant, and free. `parse_statement_table` returns None when the text does not look like
such a table (or the balances do not reconcile), so the caller can fall back to an LLM.
"""
import re
from typing import Dict, List, Optional

_AMT = r'(?:\d{1,3}(?:,\d{2,3})*|\d+)\.\d{2}'
_DATE = r'\d{2}[-/]\d{2}[-/]\d{2,4}'
_ROW = re.compile(rf'^\s*({_DATE})\s+(.*?)\s+({_AMT})\s+({_AMT})\s*(?:Cr|Dr)?\s*$')
_DATE_START = re.compile(rf'^\s*{_DATE}\b')
# Page furniture that appears between rows on multi-page statements.
_FURNITURE = re.compile(r'^\s*(---.*---|Date\s+Narration\b.*|Page\s+\d+(\s+of\s+\d+)?)\s*$', re.I)
_OPENING = re.compile(rf'Opening\s+balance[:\s]*(?:Rs\.?|INR|₹)?\s*({_AMT})', re.I)
_ACCOUNT_NO = re.compile(r'Account\s*(?:No|Number)\.?[:\s]*([A-Za-z0-9*]{6,})', re.I)

MIN_ROWS = 3
MIN_RECONCILED = 0.9


def _num(s: str) -> float:
    return float(s.replace(',', ''))


def _iso(raw: str) -> str:
    d, m, y = re.split(r'[-/]', raw)
    if len(y) == 2:
        y = '20' + y
    return f'{y}-{m}-{d}'


def parse_statement_table(text: str) -> Optional[Dict]:
    lines = text.splitlines()
    rows: List[Dict] = []
    for line in lines:
        m = _ROW.match(line)
        if m:
            rows.append({'date': m.group(1), 'narration': m.group(2).strip(),
                         'amount': _num(m.group(3)), 'balance': _num(m.group(4))})
        elif rows and line.strip() and not _FURNITURE.match(line) and not _DATE_START.match(line) and not re.search(_AMT, line):
            # A narration that wrapped onto the next line.
            rows[-1]['narration'] += ' ' + line.strip()
    if len(rows) < MIN_ROWS:
        return None

    opening_m = _OPENING.search(text)
    prev = _num(opening_m.group(1)) if opening_m else None
    out, reconciled = [], 0
    for r in rows:
        direction = None
        if prev is not None:
            if abs(prev + r['amount'] - r['balance']) < 0.01:
                direction = 'CREDIT'
            elif abs(prev - r['amount'] - r['balance']) < 0.01:
                direction = 'DEBIT'
        if direction:
            reconciled += 1
        else:
            direction = 'CREDIT' if re.search(r'SALARY|INT\.?\s*PD|INTEREST|REFUND|CREDIT', r['narration'], re.I) else 'DEBIT'
        prev = r['balance']
        out.append({'date': _iso(r['date']), 'amount': r['amount'], 'type': direction,
                    'description': r['narration'], 'rawParticulars': r['narration']})
    if opening_m is None or reconciled / len(rows) < MIN_RECONCILED:
        # Without balances that agree with the amounts we cannot be sure of the direction.
        return None

    head = '\n'.join(lines[:12])
    bank = next((l.strip() for l in lines[:6] if 'BANK' in l.upper()), None)
    acct = _ACCOUNT_NO.search(head)
    return {
        'transactions': out,
        'accountInfo': {
            'bankName': bank, 'accountNumber': acct.group(1) if acct else None,
            'accountType': 'Savings', 'holderName': None,
            'closingBalance': rows[-1]['balance'], 'linkedAccounts': [],
        },
    }
