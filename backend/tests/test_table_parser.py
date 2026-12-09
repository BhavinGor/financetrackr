import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from services.table_parser import parse_statement_table
from services.categorizer import guess_category

TEXT = """HDFC BANK LIMITED
Account No: XXXXXXXX4821 IFSC: HDFC0000412
Statement period: 01/09/2026 to 30/09/2026 Opening balance: Rs. 10,000.00
Date Narration Withdrawal Amt. Deposit Amt. Closing Balance
01/09/26 NEFT-ARMAKUNI SYSTEMS-SALARY 1,00,000.00 1,10,000.00
05/09/26 NEFT/KORAMANGALA HSG SOC RENT 44,000.00 66,000.00
06/09/26 UPI/ZOMATO*1234/BLR 640.00 65,360.00
wrapped continuation
Closing balance: Rs. 65,360.00"""


def test_directions_come_from_the_running_balance():
    d = parse_statement_table(TEXT)
    assert [t['type'] for t in d['transactions']] == ['CREDIT', 'DEBIT', 'DEBIT']
    assert d['transactions'][0]['date'] == '2026-09-01'
    assert d['transactions'][0]['amount'] == 100000.0
    assert d['accountInfo']['closingBalance'] == 65360.0
    assert d['accountInfo']['accountNumber'] == 'XXXXXXXX4821'
    assert 'wrapped continuation' in d['transactions'][2]['rawParticulars']


def test_balances_that_do_not_reconcile_fall_back_to_llm():
    assert parse_statement_table(TEXT.replace('65,360.00', '99,999.00')) is None


def test_non_tabular_text_returns_none():
    assert parse_statement_table('Dear customer, your statement is attached.') is None


def test_categorizer():
    assert guess_category('UPI/ZOMATO*1234') == 'Food'
    assert guess_category('NEFT KORAMANGALA HSG SOC RENT') == 'Rent'
    assert guess_category('ACH D- SIP PARAG PARIKH MF') == 'Savings'
    assert guess_category('random text') is None


def test_page_breaks_and_repeated_headers_do_not_leak_into_narrations():
    text = TEXT.replace("05/09/26", "--- PAGE BREAK ---\nDate Narration Withdrawal Amt. Deposit Amt. Closing Balance\n05/09/26")
    d = parse_statement_table(text)
    assert all('PAGE' not in t['description'] and 'Narration' not in t['description'] for t in d['transactions'])
    assert len(d['transactions']) == 3
