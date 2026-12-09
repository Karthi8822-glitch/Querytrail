"""Create the tables and indexes. Existing records are preserved."""

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def path():
    return Path(os.getenv("NEXUS_DB", ROOT / "database/nexus.sqlite")).resolve()


@contextmanager
def connection(readonly=False):
    db = sqlite3.connect(
        path().as_uri() + "?mode=ro" if readonly else path(), uri=readonly, timeout=15
    )
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize():
    path().parent.mkdir(parents=True, exist_ok=True)
    with connection() as db:
        db.executescript((ROOT / "database/schema.sql").read_text())


if __name__ == "__main__":
    initialize()
    print(path())
