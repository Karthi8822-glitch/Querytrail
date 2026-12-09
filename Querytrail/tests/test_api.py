import io
from concurrent.futures import ThreadPoolExecutor
import pytest
from fastapi.testclient import TestClient
from backend.main import app, SAMPLE
from backend.pipeline import stage, run

HEADER = "order_id,order_date,customer_id,product,category,quantity,unit_price\n"
CSV = (
    HEADER
    + "T1,11/30/2026,C1,Book,Books,2,₹10.25\n"
    + "T1,2026-11-30,C1,Book,Books,2,10.25\n"
    + "T2,2026-11-29,,Lamp,,1,12.10\n"
    + "T3,bad,C2,Pen,Office,1,2\n"
    + "T4,2026-11-30,C2,Pen,Office,1.2,2\n"
).encode()


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("NEXUS_DB", str(tmp_path / "test.db"))
    monkeypatch.setenv("NEXUS_SEED", "0")
    with TestClient(app) as client:
        yield client


def upload(client, data=CSV, name="orders.csv"):
    return client.post(
        "/api/imports", files={"file": (name, io.BytesIO(data), "text/csv")}
    )


def test_full_pipeline(client):
    assert client.get("/api/overview").json()["metrics"]["orders"] == 0
    batch = upload(client).json()["id"]
    assert client.get("/api/records/raw?q=%E2%82%B910.25").json()["total"] == 1
    assert client.get("/api/records/processed").json()["total"] == 0
    report = client.post(f"/api/imports/{batch}/run").json()
    assert (report["processed"], report["duplicates"], report["rejected"]) == (2, 1, 2)
    d = client.get("/api/overview").json()
    assert d["metrics"] == dict(revenue=32.6, orders=2, customers=1, products=2)
    assert d["health"]["quality"] == 40
    assert round(sum(row["revenue"] for row in d["trend"]), 2) == 32.6
    assert (
        client.get("/api/records/processed?q=Lamp").json()["rows"][0]["category"]
        == "Uncategorized"
    )
    result = client.post(
        "/api/query",
        json={
            "sql": "SELECT COUNT(*), ROUND(SUM(revenue),2), i.name FROM sales s JOIN imports i ON i.id=s.import_id GROUP BY i.name"
        },
    ).json()
    assert result["rows"] == [[2, 32.6, "orders.csv"]]
    assert upload(client, name="copy.csv").json() == {"id": batch, "existing": True}
    client.post(f"/api/imports/{batch}/run").raise_for_status()
    other = upload(client, CSV + b"\n").json()["id"]
    assert client.post(f"/api/imports/{other}/run").json()["processed"] == 0
    assert client.get("/api/records/processed").json()["total"] == 2
    assert len(client.get("/api/imports").json()) == 2


@pytest.mark.parametrize(
    "data,name",
    [
        (b"", "x.csv"),
        (CSV, "x.txt"),
        (b"a,b\n1,2", "x.csv"),
        (HEADER.encode(), "x.csv"),
        ((HEADER + "a,b\n").encode(), "x.csv"),
        (b"\xff\xfe", "x.csv"),
        (b"x" * 5242881, "x.csv"),
    ],
)
def test_validation(client, data, name):
    assert upload(client, data, name).status_code == 400


@pytest.mark.parametrize(
    "statement",
    [
        "DELETE FROM sales",
        "PRAGMA table_info(sales)",
        "ATTACH DATABASE 'x' AS y",
        "SELECT * FROM raw_rows",
        "SELECT * FROM sqlite_master",
        "SELECT 1; SELECT 2",
        "SELECT randomblob(8)",
    ],
)
def test_query_permissions(client, statement):
    assert client.post("/api/query", json={"sql": statement}).status_code == 400


def test_concurrent_and_sample(client):
    def load(_):
        return run(stage("sample.csv", SAMPLE.read_bytes())[0])

    with ThreadPoolExecutor(max_workers=3) as pool:
        reports = list(pool.map(load, range(3)))
    assert all(r["processed"] == 984 for r in reports)
    assert client.get("/api/records/raw").json()["total"] == 1000
    assert client.get("/api/records/raw?page=41").json()["rows"] == []
    r = client.post("/api/query", json={"sql": "SELECT * FROM sales"}).json()
    assert r["count"] == 500 and r["truncated"]
    assert client.get("/api/overview?days=7").json()["health"]["duplicates"] == 16
    assert client.post("/api/imports/999/run").status_code == 404
    assert client.get("/docs").status_code == 200
