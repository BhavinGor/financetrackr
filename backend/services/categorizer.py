"""Keyword-based category guesses for imported transactions.

Categories are the app's defaults (see frontend DEFAULT_CATEGORIES). A guess is only made when
a known merchant or phrase appears; anything else is left as 'Other' for the user to fix.
"""
import re
from typing import Optional

_RULES = [
    ('Salary', r'SALARY|PAYROLL'),
    ('Freelance', r'FREELANCE|PAYOUT'),
    ('Rent', r'\bRENT\b|HSG SOC|HOUSING SOC'),
    ('Fuel', r'PETROL|SHELL|HPCL|BPCL|INDIAN OIL|\bIOCL\b|FUEL|BHARAT PETROLEUM'),
    ('Groceries', r'BIGBASKET|BLINKIT|ZEPTO|DMART|GROCER|RELIANCE FRESH|NATURE.?S BASKET|INSTAMART'),
    ('Food', r'ZOMATO|SWIGGY|BEHROUZ|STARBUCKS|RESTAURANT|CAFE|COFFEE|BURGER|PIZZA|DOMINO|MCDONALD|KFC|BIRYANI'),
    ('Transport', r'UBER|\bOLA\b|RAPIDO|METRO|IRCTC|REDBUS|FASTAG'),
    ('Utilities', r'ELECTRICITY|BESCOM|BROADBAND|AIRTEL|\bJIO\b|VODAFONE|\bBSNL\b|WATER BILL|GAS BILL|RECHARGE'),
    ('Entertainment', r'NETFLIX|SPOTIFY|BOOKMYSHOW|PVR|INOX|HOTSTAR|PRIME VIDEO|YOUTUBE'),
    ('Shopping', r'AMAZON|FLIPKART|MYNTRA|AJIO|DECATHLON|IKEA|CROMA|NYKAA'),
    ('Insurance', r'INSURANCE|LIC\b|PREMIUM|LOMBARD|HDFC LIFE'),
    ('Savings', r'\bSIP\b|MUTUAL FUND|\bMF\b|ZERODHA|GROWW|\bPPF\b|\bNPS\b'),
    ('Vehicle Maint.', r'SERVICE CENTRE|GARAGE|TYRE|CAR WASH'),
]
_COMPILED = [(cat, re.compile(pat, re.I)) for cat, pat in _RULES]


def guess_category(text: str) -> Optional[str]:
    for cat, rx in _COMPILED:
        if rx.search(text or ''):
            return cat
    return None
