import json
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from database.init_db import ROOT, initialize, connection
from backend.pipeline import InputError, MAX_BYTES, stage, run
from backend.analytics import overview
from backend.sql import query

SAMPLE = ROOT / "data/ecommerce_sample.csv"


@asynccontextmanager
async def lifespan(app):
    initialize()
    if os.getenv("NEXUS_SEED", "1") == "1":
        batch, _ = stage(SAMPLE.name, SAMPLE.read_bytes())
        run(batch)
    yield


app = FastAPI(
    title="QueryTrail – Data Engineering Dashboard", version="1.0", lifespan=lifespan
)


@app.exception_handler(InputError)
async def invalid(request, exc):
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.get("/api/overview")
def dashboard(days: int = Query(30, ge=1, le=365)):
    return overview(days)


@app.get("/api/sample")
def sample():
    return FileResponse(SAMPLE, filename=SAMPLE.name, media_type="text/csv")


@app.post("/api/imports")
def upload(file: UploadFile):
    batch, existing = stage(file.filename or "", file.file.read(MAX_BYTES + 1))
    return {"id": batch, "existing": existing}


@app.post("/api/imports/{batch}/run")
def execute(batch: int):
    try:
        result = run(batch)
    except KeyError:
        raise HTTPException(404, "Import not found.")
    if result["status"] == "Failed":
        raise HTTPException(422, result["error"])
    return result


@app.get("/api/imports")
def history():
    with connection(True) as db:
        return [
            dict(r)
            for r in db.execute(
                """SELECT id,name,status,created,finished,raw_count,processed,
            duplicates,rejected,duration_ms,error FROM imports ORDER BY id DESC"""
            )
        ]


@app.get("/api/records/{kind}")
def records(
    kind: str,
    q: str = Query("", max_length=200),
    page: int = Query(1, ge=1, le=100000),
    batch: int | None = None,
):
    if kind not in ("raw", "processed"):
        raise HTTPException(404, "Choose raw or processed data.")
    source = "raw_rows" if kind == "raw" else "sales"
    fields = (
        ["payload"]
        if kind == "raw"
        else [
            "order_id",
            "order_date",
            "customer_id",
            "product",
            "category",
            "quantity",
            "unit_price",
            "revenue",
        ]
    )
    where = (
        " WHERE ("
        + " OR ".join(f"instr(lower(CAST({f} AS TEXT)),lower(?))>0" for f in fields)
        + ")"
    )
    args = [q] * len(fields)
    if batch is not None:
        where += " AND import_id=?"
        args.append(batch)
    with connection(True) as db:
        db.execute("BEGIN")
        count = db.execute("SELECT count(*) FROM " + source + where, args).fetchone()[0]
        sort = (
            "import_id DESC,row_number" if kind == "raw" else "order_date DESC,order_id"
        )
        rows = db.execute(
            "SELECT "
            + ",".join(fields)
            + " FROM "
            + source
            + where
            + " ORDER BY "
            + sort
            + " LIMIT 25 OFFSET ?",
            [*args, (page - 1) * 25],
        )
        return {
            "total": count,
            "rows": [json.loads(r[0]) if kind == "raw" else dict(r) for r in rows],
        }


class Statement(BaseModel):
    sql: str = Field(min_length=1, max_length=8000)


@app.post("/api/query")
def sql(body: Statement):
    return query(body.sql)


if (ROOT / "frontend/dist/index.html").exists():
    app.mount(
        "/", StaticFiles(directory=ROOT / "frontend/dist", html=True), name="dashboard"
    )
