"""SQLite evaluates the user's SELECT using a separate, read-only connection."""

import math
import sqlite3
import time
from database.init_db import connection
from backend.pipeline import InputError


def query(statement):
    allowed_tables = {"sales", "imports"}
    functions = {
        "count",
        "sum",
        "avg",
        "min",
        "max",
        "round",
        "coalesce",
        "date",
        "strftime",
        "lower",
        "upper",
        "length",
        "abs",
        "total",
        "like",
        "substr",
    }

    def authorize(action, arg1, arg2, database, source):
        permitted = action == sqlite3.SQLITE_SELECT
        permitted |= action == sqlite3.SQLITE_READ and arg1 in allowed_tables
        permitted |= (
            action == sqlite3.SQLITE_FUNCTION and (arg2 or "").lower() in functions
        )
        return sqlite3.SQLITE_OK if permitted else sqlite3.SQLITE_DENY

    with connection(True) as db:
        db.execute("PRAGMA query_only=ON")
        db.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, 250000)
        db.setlimit(sqlite3.SQLITE_LIMIT_EXPR_DEPTH, 50)
        db.setlimit(sqlite3.SQLITE_LIMIT_COMPOUND_SELECT, 10)
        db.set_authorizer(authorize)
        start = time.perf_counter()
        db.set_progress_handler(lambda: int(time.perf_counter() - start > 1), 1000)
        try:
            cursor = db.execute(statement)
            if not cursor.description:
                raise InputError("Enter one read-only SELECT query.")
            rows = cursor.fetchmany(501)

            def display(value):
                # SQL can return binary values and infinities, which JSON cannot encode.
                if isinstance(value, bytes):
                    return "0x" + value.hex()
                if isinstance(value, float) and not math.isfinite(value):
                    return str(value)
                return value

            return {
                "columns": [d[0] for d in cursor.description],
                "rows": [[display(value) for value in r] for r in rows[:500]],
                "truncated": len(rows) > 500,
                "count": min(len(rows), 500),
                "ms": round((time.perf_counter() - start) * 1000, 2),
            }
        except sqlite3.Error as exc:
            raise InputError(f"Query could not run: {exc}") from exc
