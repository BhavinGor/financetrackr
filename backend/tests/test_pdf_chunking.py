import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from api.pdf_routes import split_statement_text


def _statement(rows):
    head = "HDFC BANK\nDate Narration Withdrawal Deposit Balance"
    body = "\n".join(f"{(i % 28) + 1:02d}/09/26 PAYMENT {i} 100.00 5,000.00" for i in range(rows))
    return head + "\n" + body + "\nClosing balance: 5,000.00"


def test_short_statement_is_not_split():
    assert len(split_statement_text(_statement(20))) == 1


def test_long_statement_splits_and_keeps_every_row_once():
    text = _statement(95)
    chunks = split_statement_text(text, max_rows=40)
    assert len(chunks) == 3
    assert all(c.startswith("HDFC BANK\nDate Narration") for c in chunks)
    assert sum(c.count("PAYMENT") for c in chunks) == 95
    assert "Closing balance" in chunks[-1]


def test_text_without_dated_rows_is_left_alone():
    assert split_statement_text("no table here") == ["no table here"]
