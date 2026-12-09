PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS imports(
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, fingerprint TEXT UNIQUE NOT NULL,
 created TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Ready', raw_count INTEGER NOT NULL,
 processed INTEGER DEFAULT 0, duplicates INTEGER DEFAULT 0, rejected INTEGER DEFAULT 0,
 finished TEXT, duration_ms INTEGER, error TEXT);
CREATE TABLE IF NOT EXISTS raw_rows(
 import_id INTEGER REFERENCES imports(id), row_number INTEGER, payload TEXT NOT NULL,
 PRIMARY KEY(import_id,row_number));
CREATE TABLE IF NOT EXISTS sales(
 order_id TEXT PRIMARY KEY, order_date TEXT NOT NULL, customer_id TEXT, product TEXT NOT NULL,
 category TEXT NOT NULL, quantity INTEGER NOT NULL, unit_price REAL NOT NULL,
 revenue REAL NOT NULL, import_id INTEGER NOT NULL REFERENCES imports(id));
CREATE INDEX IF NOT EXISTS sales_dates ON sales(order_date);
