import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers3,
  LayoutDashboard,
  Upload,
  Table2,
  Workflow,
  Database,
  SquareTerminal,
  ChartNoAxesColumnIncreasing,
  History as HistoryIcon,
  Settings as Gear,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  ChevronRight,
  CalendarDays,
  Menu,
  X,
  CheckCircle2,
  BookOpen,
} from "lucide-react";
import Dashboard from "./Dashboard";
import { UploadPage, Explorer, Pipeline, History, Sql } from "./Workspace";
import { Select, useData, Wait } from "./common";
import "./style.css";
const groups = [
  [
    "Workspace",
    [
      ["Overview Dashboard", "Overview", LayoutDashboard],
      ["Sales Analytics", "Sales analytics", ChartNoAxesColumnIncreasing],
    ],
  ],
  [
    "Data management",
    [
      ["Data Upload", "Data upload", Upload],
      ["Raw Data Explorer", "Raw data explorer", Table2],
      ["ETL Pipeline", "ETL pipeline", Workflow],
      ["Processed Data", "Processed data", Database],
    ],
  ],
  [
    "Tools",
    [
      ["SQL Workspace", "SQL workspace", SquareTerminal],
      ["Pipeline History", "Pipeline history", HistoryIcon],
    ],
  ],
];
const pages = groups
  .flatMap((g) => g[1])
  .concat([["Settings", "Settings", Gear]]);
const descriptions = [
  "Monitor sales performance and data pipeline activity.",
  "Explore revenue trends and compare product categories.",
  "Bring e-commerce data into your workspace.",
  "Inspect source records before transformation.",
  "Clean, validate, and load your orders into SQLite.",
  "Explore validated orders and calculated revenue.",
  "Learn SQL by querying your own data.",
  "Review import outcomes and processing times.",
  "Customize your local workspace.",
];
const slug = (s) => s.toLowerCase().replaceAll(" ", "-");
function fromHash() {
  return (
    pages.find((p) => slug(p[0]) === location.hash.slice(1))?.[0] || pages[0][0]
  );
}
function App() {
  const [page, setPage] = useState(fromHash),
    [collapsed, collapse] = useState(
      () => localStorage.getItem("nexus-collapsed") === "true",
    ),
    [mobile, setMobile] = useState(false),
    [theme, setTheme] = useState(
      () => localStorage.getItem("nexus-theme") || "light",
    ),
    [days, setDays] = useState(30),
    [version, setVersion] = useState(0),
    [batch, setBatch] = useState(""),
    [toast, notify] = useState("");
  const runs = useData("imports", version),
    refresh = () => setVersion((x) => x + 1),
    nav = (name) => {
      location.hash = slug(name);
      setPage(name);
      setMobile(false);
      window.scrollTo(0, 0);
    };
  useEffect(() => {
    const cb = () => {
      setPage(fromHash());
      setMobile(false);
    };
    window.addEventListener("hashchange", cb);
    return () => window.removeEventListener("hashchange", cb);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("nexus-theme", theme);
  }, [theme]);
  useEffect(() => {
    localStorage.setItem("nexus-collapsed", collapsed);
  }, [collapsed]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => notify(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  const ix = pages.findIndex((p) => p[0] === page),
    label = pages[ix][1],
    dash = ix < 2;
  const navButton = ([key, title, Icon]) => (
    <button
      key={key}
      title={title}
      className={"navitem " + (page === key ? "active" : "")}
      aria-current={page === key ? "page" : undefined}
      onClick={() => nav(key)}
    >
      <Icon size={18} />
      <span>{title}</span>
    </button>
  );
  return (
    <div
      className={
        "shell " +
        (collapsed ? "collapsed " : "") +
        (mobile ? "mobile-open" : "")
      }
    >
      {mobile && (
        <button
          aria-label="Close navigation"
          className="overlay"
          onClick={() => setMobile(false)}
        />
      )}
      <aside>
        <div className="brand">
          <Layers3 size={33} strokeWidth={2.3} />
          <span>QueryTrail</span>
          <button
            className="mobileonly"
            aria-label="Close sidebar"
            onClick={() => setMobile(false)}
          >
            <X />
          </button>
        </div>
        <div className="sidebody">
          {groups.map(([title, items]) => (
            <div className="navgroup" key={title}>
              <div className="grouphead">{title}</div>
              {items.map(navButton)}
            </div>
          ))}
        </div>
        <div className="sidebottom">
          {navButton(pages.at(-1))}
          <div className="project">
            <div className="projecticon">
              <Layers3 size={17} />
            </div>
            <div>
              <b>QueryTrail workspace</b>
              <small>Local environment</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="body">
        <header>
          <button
            className="iconbtn desktoponly"
            title="Toggle sidebar"
            aria-label="Toggle sidebar"
            onClick={() => collapse(!collapsed)}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} />
            ) : (
              <PanelLeftClose size={17} />
            )}
          </button>
          <button
            className="iconbtn mobileonly"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu size={20} />
          </button>
          <div className="crumb">
            <span>Workspace</span>
            <ChevronRight size={13} />
            <b>{label}</b>
          </div>
          <div className="topright">
            <span className="connection">
              <i className={runs.data ? "online" : ""} />
              {runs.data
                ? "Database connected"
                : runs.error
                  ? "Database offline"
                  : "Connecting"}
            </span>
            <button
              className="iconbtn"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              aria-label="Toggle theme"
              title="Toggle theme"
            >
              {theme === "light" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              className="avatar"
              aria-label="Workspace settings"
              onClick={() => nav("Settings")}
            >
              QT
            </button>
          </div>
        </header>
        <main>
          <div className="pagehead">
            <div>
              <h1>{label}</h1>
              <p>{descriptions[ix]}</p>
            </div>
            {dash && (
              <div className="actions">
                <div className="datepick">
                  <CalendarDays size={15} />
                  <Select
                    aria-label="Reporting period"
                    value={days}
                    onChange={(e) => setDays(+e.target.value)}
                  >
                    {[7, 30, 90].map((n) => (
                      <option key={n} value={n}>
                        Last {n} days
                      </option>
                    ))}
                  </Select>
                </div>
                <button className="primary" onClick={() => nav("Data Upload")}>
                  <Upload size={15} />
                  Upload data
                </button>
              </div>
            )}
          </div>
          {dash ? (
            <Dashboard
              days={days}
              version={version}
              nav={nav}
              analytics={ix === 1}
            />
          ) : page === "Data Upload" ? (
            <UploadPage {...{ refresh, notify, nav, choose: setBatch }} />
          ) : page === "SQL Workspace" ? (
            <Sql />
          ) : page === "Settings" ? (
            <section className="card formcard">
              <h2>Workspace preferences</h2>
              <div className="setting">
                <div>
                  <b>Appearance</b>
                  <p>Choose a color theme for this browser.</p>
                </div>
                <Select
                  aria-label="Appearance"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </Select>
              </div>
              <div className="setting">
                <div>
                  <b>Sidebar</b>
                  <p>Set the desktop navigation width.</p>
                </div>
                <Select
                  aria-label="Sidebar width"
                  value={collapsed ? "compact" : "expanded"}
                  onChange={(e) => collapse(e.target.value === "compact")}
                >
                  <option value="expanded">Expanded</option>
                  <option value="compact">Compact</option>
                </Select>
              </div>
              <div className="setting">
                <div>
                  <b>API documentation</b>
                  <p>Explore FastAPI endpoints in Swagger.</p>
                </div>
                <a
                  href="/docs"
                  className="secondary"
                  target="_blank"
                  rel="noreferrer"
                >
                  <BookOpen size={15} />
                  Open docs
                </a>
              </div>
            </section>
          ) : !runs.data ? (
            <Wait error={runs.error} />
          ) : page === "Pipeline History" ? (
            <History history={runs.data} />
          ) : page === "ETL Pipeline" ? (
            <Pipeline
              history={runs.data}
              {...{ batch, setBatch, refresh, notify, nav }}
            />
          ) : (
            <Explorer
              key={page}
              history={runs.data}
              raw={page === "Raw Data Explorer"}
              {...{ version, batch, setBatch, nav }}
            />
          )}
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {toast}
          <button aria-label="Dismiss notification" onClick={() => notify("")}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
