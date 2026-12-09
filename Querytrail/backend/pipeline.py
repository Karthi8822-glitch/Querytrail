"""Stage the original strings, then clean and load a batch in one transaction."""

import csv
import hashlib
import io
import json
import time
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path

import pandas as pd
from database.init_db import connection, initialize
from data.generate import FIELDS

MAX_BYTES = 5 * 1024 * 1024


class InputError(ValueError):
    pass


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def stage(name, content):
    if not name.lower().endswith(".csv") or not content or len(content) > MAX_BYTES:
        raise InputError("Choose a nonempty CSV file up to 5 MB.")
    try:
        reader = csv.reader(
            io.StringIO(content.decode("utf-8-sig"), newline=""), strict=True
        )
        header = [s.strip().lower() for s in next(reader, [])]
        if set(header) != set(FIELDS) or len(header) != len(FIELDS):
            raise InputError("Required CSV columns: " + ", ".join(FIELDS))
        rows = []
        for row in reader:
            if not row:
                continue
            if (
                len(row) != len(header)
                or len(rows) >= 25000
                or any(len(v) > 500 for v in row)
            ):
                raise InputError(
                    f"Check column count, field length (500), or row limit (25,000) at line {reader.line_num}."
                )
            rows.append(json.dumps(dict(zip(header, row)), ensure_ascii=False))
    except (UnicodeError, csv.Error) as exc:
        raise InputError("Use a valid UTF-8 CSV file.") from exc
    if not rows:
        raise InputError("The CSV contains no data rows.")
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        fingerprint = hashlib.sha256(content).hexdigest()
        existing = db.execute(
            "SELECT id FROM imports WHERE fingerprint=?", (fingerprint,)
        ).fetchone()
        if existing:
            return existing[0], True
        batch = db.execute(
            "INSERT INTO imports(name,fingerprint,created,raw_count) VALUES (?,?,?,?)",
            (Path(name).name, fingerprint, now(), len(rows)),
        ).lastrowid
        db.executemany(
            "INSERT INTO raw_rows VALUES (?,?,?)",
            ((batch, i, v) for i, v in enumerate(rows, 1)),
        )
        return batch, False


def transform(rows):
    frame = pd.DataFrame(rows, columns=FIELDS)
    for col in FIELDS:
        frame[col] = frame[col].str.strip()
    # Permit deterministic calendar dates. Text like "today" would change on a retry.
    calendar_date = frame.order_date.str.fullmatch(
        r"(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}/\d{1,2}/\d{4})"
    )
    dates = pd.to_datetime(
        frame.order_date.where(calendar_date), format="mixed", errors="coerce"
    )
    frame["order_date"] = [v.date().isoformat() if pd.notna(v) else None for v in dates]
    frame["quantity"] = pd.to_numeric(frame.quantity, errors="coerce")

    def price(value):
        try:
            number = Decimal(value.removeprefix("₹").removeprefix("$").strip())
            if number.is_finite() and 0 <= number <= 1000000:
                return float(number.quantize(Decimal(".01"), rounding=ROUND_HALF_UP))
        except InvalidOperation:
            pass
        return None

    frame["unit_price"] = frame.unit_price.map(price)
    valid = (
        frame.order_id.ne("")
        & frame["product"].ne("")
        & frame.order_date.notna()
        & frame.unit_price.notna()
    )
    valid &= frame.quantity.between(1, 100000) & frame.quantity.mod(1).eq(0)
    clean = frame[valid].copy()
    clean["quantity"] = clean.quantity.astype(int)
    clean["category"] = clean.category.replace("", "Uncategorized")
    clean["customer_id"] = clean.customer_id.replace("", None)
    clean["revenue"] = (clean.quantity * clean.unit_price).round(2)
    return clean, len(frame) - len(clean)


def run(batch):
    start = time.monotonic()
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        record = db.execute("SELECT * FROM imports WHERE id=?", (batch,)).fetchone()
        if not record:
            raise KeyError(batch)
        if record["status"] == "Completed":
            return dict(record)
        db.execute("SAVEPOINT load_rows")
        try:
            raw = [
                json.loads(r[0])
                for r in db.execute(
                    "SELECT payload FROM raw_rows WHERE import_id=? ORDER BY row_number",
                    (batch,),
                )
            ]
            clean, rejected = transform(raw)
            before = db.total_changes
            db.executemany(
                "INSERT INTO sales VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(order_id) DO NOTHING",
                ((*row, batch) for row in clean.itertuples(index=False, name=None)),
            )
            loaded = db.total_changes - before
            db.execute(
                "UPDATE imports SET status='Completed',processed=?,rejected=?,duplicates=?,error=NULL WHERE id=?",
                (loaded, rejected, len(clean) - loaded, batch),
            )
        except Exception:
            db.execute("ROLLBACK TO load_rows")
            db.execute(
                "UPDATE imports SET status='Failed',error='Processing failed. Check the CSV and retry.' WHERE id=?",
                (batch,),
            )
        db.execute(
            "UPDATE imports SET finished=?,duration_ms=? WHERE id=?",
            (now(), round(1000 * (time.monotonic() - start)), batch),
        )
        return dict(db.execute("SELECT * FROM imports WHERE id=?", (batch,)).fetchone())


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Import an e-commerce CSV")
    parser.add_argument("csv", type=Path)
    file = parser.parse_args().csv
    initialize()
    print(run(stage(file.name, file.read_bytes())[0]))
