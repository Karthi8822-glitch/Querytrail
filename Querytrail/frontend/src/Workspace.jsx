import React, { useState, useRef } from "react";
import {
  FileUp,
  Download,
  Upload,
  Search,
  Play,
  Database,
  Workflow,
  FileSpreadsheet,
  BookOpen,
} from "lucide-react";
import { api, useData, Wait, Select, Status, GridTable, num, money } from "./common";
const fields = [
  "order_id",
  "order_date",
  "customer_id",
  "product",
  "category",
  "quantity",
  "unit_price",
];
export function UploadPage({ refresh, notify, nav, choose }) {
  const [file, setFile] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [drag, setDrag] = useState(false);
  const input = useRef();
  function pick(f) {
    if (!f) return;
    setError("");
    if (!f.name.toLowerCase().endsWith(".csv") || !f.size || f.size > 5242880) {
      setFile(null);
      setError("Choose a nonempty CSV up to 5 MB.");
      return;
    }
    setFile(f);
  }
  async function send() {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const d = await api("imports", { method: "POST", body: form });
      choose(d.id);
      refresh();
      notify(
        d.existing
          ? "This file is already in your workspace."
          : "CSV uploaded. Your raw data is ready.",
      );
      nav("Raw Data Explorer");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="forms">
      <section className="card">
        <h2>Upload a dataset</h2>
        <p>Upload one order per row. Enter unit prices in Indian rupees (₹).</p>
        <input
          ref={input}
          hidden
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => pick(e.target.files[0])}
        />
        <button
          className={"drop " + (drag ? "drag" : "")}
          onClick={() => input.current.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pick(e.dataTransfer.files[0]);
          }}
        >
          <FileUp size={32} />
          <b>{file ? file.name : "Choose a CSV or drop it here"}</b>
          <span>
            {file
              ? num(file.size) + " bytes · Click to change"
              : "UTF-8 CSV · Up to 5 MB · 25,000 rows"}
          </span>
        </button>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        <button className="primary" disabled={busy || !file} onClick={send}>
          <Upload size={16} />
          {busy ? "Uploading…" : "Upload and preview"}
        </button>
      </section>
      <section className="card">
        <h2>Sample dataset</h2>
        <p>
          Explore 1,000 e-commerce records with mixed dates, missing customer
          IDs, and duplicate orders.
        </p>
        <a className="secondary" href="/api/sample" download>
          <Download size={15} />
          Download sample CSV
        </a>
        <h3>Required columns</h3>
        <div className="chips">
          {fields.map((v) => (
            <code key={v}>{v}</code>
          ))}
        </div>
      </section>
    </div>
  );
}
function BatchSelect({ history, batch, setBatch, all = false }) {
  return (
    <Select
      aria-label="Dataset"
      value={batch || ""}
      onChange={(e) => setBatch(e.target.value)}
    >
      {all && <option value="">All datasets</option>}
      {history.map((r) => (
        <option key={r.id} value={r.id}>
          #{r.id} · {r.name}
        </option>
      ))}
    </Select>
  );
}
export function Explorer({ raw, version, history, batch, setBatch, nav }) {
  const [q, setQ] = useState(""),
    [page, setPage] = useState(1);
  const r = useData(
    "records/" +
      (raw ? "raw" : "processed") +
      "?q=" +
      encodeURIComponent(q) +
      "&page=" +
      page +
      (batch ? "&batch=" + batch : ""),
    version,
  );
  const cols = raw ? fields : [...fields, "revenue"];
  return (
    <section className="card">
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            aria-label="Search records"
            placeholder="Search records…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <BatchSelect
          all
          history={history}
          batch={batch}
          setBatch={(v) => {
            setBatch(v);
            setPage(1);
          }}
        />
        {raw && (
          <button className="primary" onClick={() => nav("ETL Pipeline")}>
            <Workflow size={15} />
            Open pipeline
          </button>
        )}
      </div>
      {!r.data ? (
        <Wait error={r.error} />
      ) : (
        <>
          <GridTable
            cols={cols}
            rows={r.data.rows.map((row) => cols.map((c) => !raw && (c === "unit_price" || c === "revenue") ? money(row[c]) : row[c]))}
          />
          <div className="pager">
            <span>
              {num(r.data.total)} records · Page {page} of{" "}
              {Math.max(1, Math.ceil(r.data.total / 25))}
            </span>
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <button
              disabled={page * 25 >= r.data.total}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export function Pipeline({ history, batch, setBatch, refresh, notify, nav }) {
  const current =
    history.find((r) => String(r.id) === String(batch)) || history[0];
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function start() {
    setBusy(true);
    setError("");
    try {
      const r = await api("imports/" + current.id + "/run", { method: "POST" });
      refresh();
      notify(num(r.processed) + " records loaded into SQLite.");
    } catch (e) {
      setError(e.message);
      refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="stagegrid">
        {[
          [
            FileSpreadsheet,
            "Extract",
            "Read the original CSV and preserve its source rows.",
          ],
          [
            Workflow,
            "Transform",
            "Clean dates, validate values, and remove duplicate orders.",
          ],
          [Database, "Load", "Save valid orders and their revenue in SQLite."],
        ].map(([Icon, title, desc]) => (
          <section className="card" key={title}>
            <span className="iconbox">
              <Icon size={20} />
            </span>
            <h2>{title}</h2>
            <p>{desc}</p>
          </section>
        ))}
      </div>
      <section className="card formcard">
        <h2>Run a pipeline</h2>
        <p>Select an uploaded dataset to process.</p>
        {current ? (
          <>
            <BatchSelect
              history={history}
              batch={current.id}
              setBatch={setBatch}
            />
            <div className="health">
              Dataset status <Status value={current.status} />
            </div>
            <div className="health">
              Raw records <b>{num(current.raw_count)}</b>
            </div>
            {current.finished && (
              <div className="health">
                Loaded / Duplicate / Rejected{" "}
                <b>
                  {current.processed} / {current.duplicates} /{" "}
                  {current.rejected}
                </b>
              </div>
            )}
            {(error || current.error) && (
              <p className="error">{error || current.error}</p>
            )}
            <div className="actions">
              <button
                className="primary"
                disabled={busy || current.status === "Completed"}
                onClick={start}
              >
                <Play size={15} />
                {busy
                  ? "Processing…"
                  : current.status === "Completed"
                    ? "Pipeline completed"
                    : "Run pipeline"}
              </button>
              {current.status === "Completed" && (
                <button
                  className="secondary"
                  onClick={() => {
                    setBatch(current.id);
                    nav("Processed Data");
                  }}
                >
                  View processed data
                </button>
              )}
            </div>
          </>
        ) : (
          <button className="primary" onClick={() => nav("Data Upload")}>
            Upload CSV
          </button>
        )}
      </section>
    </>
  );
}
export function History({ history }) {
  const [q, set] = useState("");
  return (
    <section className="card">
      <label className="search">
        <Search size={16} />
        <input
          aria-label="Search pipeline history"
          placeholder="Search pipeline history…"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <GridTable
        cols={[
          "Dataset",
          "Status",
          "Uploaded",
          "Finished",
          "Loaded",
          "Duplicates",
          "Rejected",
          "Time",
        ]}
        rows={history
          .filter((r) =>
            (r.name + " " + r.status).toLowerCase().includes(q.toLowerCase()),
          )
          .map((r) => [
            r.name,
            <Status value={r.status} />,
            new Date(r.created).toLocaleString(),
            r.finished ? new Date(r.finished).toLocaleString() : "—",
            r.processed,
            r.duplicates,
            r.rejected,
            r.duration_ms == null ? "—" : r.duration_ms + " ms",
          ])}
      />
    </section>
  );
}
const lessons = [
  [
    "SELECT",
    "Choose the columns you want to see.",
    "SELECT order_id, product, revenue FROM sales LIMIT 10;",
  ],
  [
    "DISTINCT",
    "Return each category once.",
    "SELECT DISTINCT category FROM sales;",
  ],
  [
    "WHERE",
    "Keep orders with revenue above ₹100.",
    "SELECT * FROM sales WHERE revenue > 100 LIMIT 20;",
  ],
  [
    "AND, OR, NOT",
    "Combine conditions with AND and OR. NOT reverses a condition.",
    "SELECT product, quantity, category FROM sales WHERE (quantity > 1 OR category = 'Books') AND NOT category = 'Sports' LIMIT 20;",
  ],
  [
    "ORDER BY",
    "Sort the largest orders first.",
    "SELECT order_id, revenue FROM sales ORDER BY revenue DESC LIMIT 10;",
  ],
  ["LIMIT", "Return at most five orders.", "SELECT * FROM sales LIMIT 5;"],
  [
    "COUNT",
    "Count the number of orders.",
    "SELECT COUNT(*) AS orders FROM sales;",
  ],
  [
    "SUM",
    "Add revenue across all orders.",
    "SELECT ROUND(SUM(revenue), 2) AS total_revenue FROM sales;",
  ],
  [
    "AVG",
    "Calculate average order revenue.",
    "SELECT ROUND(AVG(revenue), 2) AS average_order FROM sales;",
  ],
  [
    "GROUP BY",
    "Collect orders by category before adding their revenue.",
    "SELECT category, ROUND(SUM(revenue), 2) AS revenue FROM sales GROUP BY category ORDER BY revenue DESC;",
  ],
  [
    "HAVING",
    "Filter groups after counting their orders.",
    "SELECT category, COUNT(*) AS orders FROM sales GROUP BY category HAVING COUNT(*) > 10;",
  ],
  [
    "JOIN",
    "Match each order to its source file using the import ID.",
    "SELECT s.order_id, s.revenue, i.name AS source FROM sales AS s JOIN imports AS i ON s.import_id = i.id LIMIT 20;",
  ],
];
export function Sql() {
  const [idx, setIdx] = useState(0),
    [sql, setSql] = useState(lessons[0][2]),
    [res, setRes] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function run() {
    if (busy) return;
    setBusy(true);
    setError("");
    setRes(null);
    try {
      setRes(
        await api("query", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sql }),
        }),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="card">
        <div className="cardhead">
          <div>
            <h2>SQL editor</h2>
            <p>Query the sales and imports tables in your workspace.</p>
          </div>
          <span className="pill">Read-only</span>
        </div>
        <div className="lesson">
          <BookOpen size={18} />
          <Select
            aria-label="SQL lesson"
            value={idx}
            onChange={(e) => {
              const i = Number(e.target.value);
              setIdx(i);
              setSql(lessons[i][2]);
              setRes(null);
              setError("");
            }}
          >
            {lessons.map(([name], i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </Select>
          <span>{lessons[idx][1]}</span>
        </div>
        <textarea
          aria-label="SQL query"
          spellCheck={false}
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              run();
            }
          }}
        />
        <div className="actions">
          <button
            disabled={busy || !sql.trim()}
            onClick={run}
            className="primary"
          >
            <Play size={15} />
            {busy ? "Running…" : "Run query"}
          </button>
          <small>⌘ / Ctrl + Enter</small>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </section>
      <section className="card">
        <div className="cardhead">
          <h2>Query results</h2>
          {res && (
            <small>
              {res.count} rows · {res.ms} ms
              {res.truncated ? " · First 500 shown" : ""}
            </small>
          )}
        </div>
        {res ? (
          <GridTable cols={res.columns} rows={res.rows} />
        ) : (
          <p>Run a query to see its results here.</p>
        )}
      </section>
    </>
  );
}
