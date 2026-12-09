# QueryTrail – Data Engineering Dashboard

QueryTrail is a local learning workspace for taking a CSV from raw rows to business insights. You can inspect each stage, write real SQL against your results, and see how an import changes the charts. The database lives on your computer. No API keys or subscriptions are needed.

## First launch on a MacBook Air M4

1. Unzip the project. In Terminal, type `cd ` with a trailing space, drag the extracted **nexus** folder into Terminal, and press Return. Run the following commands from that folder.
2. Install Python 3.12, Node.js and Git. If you already have Python 3.12 and Node 22 or 24, skip their installation. For a Mac without Homebrew, first follow its official installer instructions. [Homebrew](https://brew.sh/)

   ```sh
   brew install python@3.12 node@22 git
   export PATH="$(brew --prefix node@22)/bin:$PATH"
   python3.12 --version
   node --version
   ```

3. Create a Python virtual environment. This keeps the project's packages together. Activating it selects that copy of Python for this terminal.

   ```sh
   python3.12 -m venv .venv
   source .venv/bin/activate
   python -m pip install -r requirements.txt
   ```

4. Install the frontend packages and build the browser application. Vite writes it to `frontend/dist/`.

   ```sh
   npm --prefix frontend ci
   npm run build
   ```

5. Start the app. FastAPI creates the SQLite tables on startup, imports the sample, and serves both the built dashboard and the REST API.

   ```sh
   .venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8765
   ```

   Open **http://127.0.0.1:8765**. Interactive API documentation is at **http://127.0.0.1:8765/docs**. Keep Terminal open while using the app.

**Stop** by pressing **Control+C** in the server terminal. **Restart** from the project folder with the same command in step 5. Existing uploads, sales, and history persist in `database/nexus.sqlite`. You only need to rebuild after changing the frontend. If the port is busy, stop your earlier server or change the port in the command and browser URL.

## Try an import you can verify

The sample includes 1,000 source rows. On first launch the pipeline loads **984 distinct orders** and removes **16 duplicates**. The default 30-day window ends on November 30, 2026, the latest sample order date. It contains **417 orders** and **₹41,199** in revenue.

1. Make a plain-text file named `my_orders.csv` containing the rows below. The second order row repeats the first. The third contains an invalid date.

   ```csv
   order_id,order_date,customer_id,product,category,quantity,unit_price
   LEARN-001,2026-11-30,LEARN-C1,SQL workbook,Books,2,25.00
   LEARN-001,2026-11-30,LEARN-C1,SQL workbook,Books,2,25.00
   LEARN-002,invalid,LEARN-C2,Desk mat,Office,1,12.00
   ```

2. Open **Data upload**, choose the file, then select **Upload and preview**. In **Raw data explorer**, you can search all three original rows.
3. Select **Open pipeline → Run pipeline**. The summary reports **1 loaded, 1 duplicate, 1 rejected**.
4. Select **View processed data**. The valid order has revenue of **₹50**. Pipeline history retains the source filename, outcome, time, and row counts.
5. Return to **Overview**. With the sample and this import, 30-day revenue is **₹41,249**. Uploading the same file again reopens its existing import.
6. Open **SQL workspace**, enter the query below, and click **Run query**. The result should contain one row with a revenue of 50.

   ```sql
   SELECT order_id, quantity, unit_price, revenue
   FROM sales
   WHERE order_id = 'LEARN-001';
   ```

## How the project fits together

| Location | What you learn there |
| --- | --- |
| `data/generate.py`, `data/ecommerce_sample.csv` | Generate reproducible sample orders with a fixed random seed. |
| `backend/pipeline.py` | Extract original strings, clean a Pandas DataFrame, and load valid rows in one SQLite transaction. |
| `database/schema.sql`, `database/init_db.py` | Create the schema and connect to a local SQLite file. |
| `backend/main.py` | FastAPI receives uploads and returns JSON for the browser. |
| `backend/analytics.py` | Aggregate revenue, customers, products, category shares, and daily series in SQL. |
| `backend/sql.py` | Execute a limited read-only SQL query. |
| `frontend/src/` | React renders nine pages. Recharts draws the charts, and Tailwind and CSS style the workspace. |
| `tests/`, `frontend/tests/` | Exercise the API, transformation rules, and browser workflow. |

### Extract, transform, load

**Extract.** Upload a UTF-8 CSV with the seven columns in the example. The order of the headers can vary. Header names ignore case and surrounding spaces. Files can contain up to 25,000 data rows, 5 MB, and 500 characters per field. The importer keeps the source values in `raw_rows`. A SHA-256 file fingerprint identifies identical uploads even when renamed.

**Transform.** Each row represents one order for one product, possibly containing multiple units. The pipeline trims whitespace, converts numeric strings, accepts ISO dates or US month/day/year, and writes dates as YYYY-MM-DD. Use ISO dates to avoid ambiguity. Missing customer IDs become SQL NULL and missing categories become Uncategorized. Missing IDs, missing product names, invalid dates, fractional or nonpositive quantities, and invalid or negative prices cause a row to be rejected. Quantity is limited to 100,000 and unit price to ₹10,00,000. Prices are rounded to the nearest paise. Order revenue is quantity multiplied by unit price. This sample treats all prices as INR and models gross revenue before taxes, returns, or discounts.

**Load.** The earliest valid copy of an order ID wins. A unique key also prevents duplicates across different files. A database transaction keeps inserted orders and their import totals consistent. For a completed batch, raw count equals loaded plus duplicates plus rejected. Pipeline History includes staged datasets marked Ready and execution outcomes. A completed batch can be reopened safely.

### Reading the dashboard

- The 7-, 30-, and 90-day windows end on the latest order date in the database. Each KPI compares the selected window with the immediately preceding window of equal length. A dash indicates a zero comparison baseline.
- Total customers counts distinct known customer IDs. Total products counts distinct trimmed product names. Total orders counts valid, unique order IDs. The small trend lines summarize activity within the selected period.
- Revenue trend compares daily or seven-day buckets. The final weekly bucket may be shorter. Hover over a point for its value. Hover, focus, or tap a category to see its share in the donut. Sales analytics also provides a revenue bar chart.
- Pipeline health uses all completed imports. Records processed counts loaded unique orders. Data quality is the percentage of raw rows loaded as valid unique orders. A duplicate lowers this score. A missing customer ID alone does not reject an order.
- Settings stores theme and sidebar preferences in this browser.

### SQL learning workspace

Select a lesson to load an editable example and explanation, then run it. Start with SELECT, filter with WHERE and logical operators, and try GROUP BY and JOIN. Use `sales.import_id = imports.id` to find an order's source dataset. The table shows the returned row count and measured execution time. At most 500 rows appear per query. Use COUNT(*) to count a larger result.

The editor opens SQLite in read-only mode, enables query-only mode, and uses SQLite's authorizer to allow reads of `sales` and `imports` and a small set of analytical functions. It executes one statement at a time, limits expression size, and interrupts long computations after approximately one second.

### Working directly with Python

From the project root, with the virtual environment active:

```sh
python -m database.init_db
python data/generate.py
python -m backend.pipeline data/ecommerce_sample.csv
```

These commands create the tables, regenerate the same sample file, and run an import. To explore a fresh workspace without the sample, start the server with a separate database file:

```sh
NEXUS_DB=database/practice.sqlite NEXUS_SEED=0 .venv/bin/python -m uvicorn backend.main:app --port 8765
```

### Developing with live reload

Run these in two terminals from the project root. The Vite development server forwards API requests to FastAPI.

```sh
# Terminal 1
.venv/bin/python -m uvicorn backend.main:app --reload --port 8765
```

```sh
# Terminal 2 (add the Homebrew Node directory to PATH if needed)
npm run dev
```

Open the URL printed by Vite, normally http://localhost:5173. Control+C in each terminal stops both processes.

### Run the automated tests

```sh
.venv/bin/python -m pytest tests -q
npm run build
cd frontend
npx playwright install chromium
npm test
```

The browser test starts its own server on port 8876 and uses a temporary database. It uploads a CSV, runs the pipeline, checks the exact revenue increase, runs every SQL lesson, inspects charts, and changes theme and navigation at mobile width. The API tests cover malformed uploads, concurrent imports, deduplication, invalid values, persistence across requests, query permissions, and result limits. To use a locally installed Chromium, set CHROMIUM_PATH to its executable path before running npm test.

## Put the project on GitHub

1. Create an empty repository called **nexus-data-engineering-dashboard** on GitHub. Leave the README, license, and gitignore options unchecked because this folder already contains project files.
2. From the project root, run:

   ```sh
   git init -b main
   git add .
   git status
   git commit -m "Build QueryTrail data engineering dashboard"
   ```

   If Git asks for your identity, set it for this repository with `git config user.name "Your Name"` and `git config user.email "your-address@example.com"`, then rerun the commit. The included .gitignore excludes the virtual environment, installed JavaScript packages, test output, and SQLite database.
3. Copy the HTTPS repository URL from GitHub. Substitute it for the example URL and push:

   ```sh
   git remote add origin https://github.com/YOUR-USERNAME/nexus-data-engineering-dashboard.git
   git push -u origin main
   ```

   Use your configured Git credential helper or GitHub CLI login if Git asks you to authenticate. GitHub stores the source. Start FastAPI locally to run the application and access its SQLite database.
