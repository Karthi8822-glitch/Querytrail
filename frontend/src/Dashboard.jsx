import React, { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";
import {
  IndianRupee,
  ShoppingBag,
  Users,
  Package,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Layers3,
  CopyCheck,
  ShieldCheck,
  FileSpreadsheet,
  ChevronRight,
} from "lucide-react";
import { num, money, compactMoney, dateText, Select, Wait, Status, useData } from "./common";
const tones = ["#537544", "#d49b45", "#9692b5", "#bad09a", "#648b80"];
const metrics = [
  ["revenue", "Total revenue", IndianRupee],
  ["orders", "Total orders", ShoppingBag],
  ["customers", "Total customers", Users],
  ["products", "Total products", Package],
];
function Spark({ data, field }) {
  const chunks = Array.from({ length: 12 }, (_, i) =>
    data
      .slice(
        Math.floor((i * data.length) / 12),
        Math.floor(((i + 1) * data.length) / 12),
      )
      .reduce((s, r) => s + r[field], 0),
  );
  const max = Math.max(...chunks),
    min = Math.min(...chunks);
  const points = chunks
    .map((v, i) =>
      [2 + i * 6.7, 26 - ((v - min) / (max - min || 1)) * 20].join(","),
    )
    .join(" ");
  return (
    <svg className="spark" viewBox="0 0 78 30" aria-hidden="true">
      <polygon points={"2,30 " + points + " 76,30"} fill="var(--sparkfill)" />
      <polyline
        points={points}
        stroke="var(--spark)"
        strokeWidth="1.6"
        fill="none"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Kpis({ d }) {
  return (
    <div className="kpis">
      {metrics.map(([key, label, Icon]) => {
        const prev = d.previous[key],
          delta = prev ? (100 * (d.metrics[key] - prev)) / prev : null;
        const Trend = delta < 0 ? ArrowDownRight : ArrowUpRight;
        return (
          <article className="card kpi" key={key}>
            <div className="klabel">
              <span className="iconbox">
                <Icon size={16} />
              </span>
              {label}
            </div>
            <strong>
              {key === "revenue" ? money(d.metrics[key]) : num(d.metrics[key])}
            </strong>
            <div className="kfoot">
              <span
                title="Change from the preceding period"
                className={"delta " + (delta > 0 ? "positive" : "")}
              >
                {delta !== null && delta !== 0 && <Trend size={12} />}{" "}
                {delta === null
                  ? "—"
                  : (delta > 0 ? "+" : "") + delta.toFixed(1) + "%"}
              </span>
              <Spark data={d.trend} field={key} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
function Revenue({ d }) {
  const [mode, set] = useState("Daily");
  const points =
    mode === "Daily"
      ? d.trend
      : d.trend.reduce((arr, row, i) => {
          if (i % 7 === 0) arr.push({ ...row });
          else {
            arr.at(-1).revenue += row.revenue;
            arr.at(-1).previous += row.previous;
          }
          return arr;
        }, []);
  return (
    <section className="card chartcard">
      <div className="cardhead">
        <div>
          <h2>Revenue trend</h2>
          <p>
            {dateText(d.start)} – {dateText(d.end)}, {d.end.slice(0, 4)}
          </p>
        </div>
        <Select
          aria-label="Trend interval"
          value={mode}
          onChange={(e) => set(e.target.value)}
        >
          <option>Daily</option>
          <option>Weekly</option>
        </Select>
      </div>
      <div className="legend">
        <span>
          <i />
          Current period
        </span>
        <span>
          <i className="dashed" />
          Previous period
        </span>
      </div>
      <div className="trend">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={points}
            margin={{ left: -12, right: 8, top: 8, bottom: 0 }}
          >
            <defs>
              <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--line)" stopOpacity=".16" />
                <stop
                  offset="100%"
                  stopColor="var(--line)"
                  stopOpacity=".008"
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--grid)"
              strokeDasharray="3 4"
            />
            <XAxis
              dataKey="day"
              tickFormatter={dateText}
              tickLine={false}
              axisLine={false}
              minTickGap={30}
              tickMargin={12}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={65}
              tickFormatter={compactMoney}
            />
            <Tooltip
              labelFormatter={dateText}
              formatter={(v, n) => [money(v), n]}
              contentStyle={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: 9,
              }}
            />
            <Area
              type="monotone"
              dataKey="previous"
              name="Previous period"
              stroke="#b98a40"
              strokeDasharray="5 5"
              strokeWidth={1.7}
              fill="none"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              name="Current period"
              stroke="var(--line)"
              fill="url(#wash)"
              strokeWidth={2.7}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
function Categories({ d }) {
  const [active, set] = useState(null);
  const all = d.categories;
  const cats =
    all.length <= 5
      ? all
      : [
          ...all.slice(0, 4),
          {
            name: "Other categories",
            value: all.slice(4).reduce((s, c) => s + c.value, 0),
          },
        ];
  const sum = d.metrics.revenue;
  return (
    <section className="card catcard">
      <div className="cardhead">
        <div>
          <h2>Sales by category</h2>
          <p>Share of total revenue</p>
        </div>
      </div>
      <div className="donut">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={cats}
              dataKey="value"
              innerRadius="72%"
              outerRadius="96%"
              startAngle={90}
              endAngle={-270}
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
              onMouseEnter={(_, i) => set(i)}
              onMouseLeave={() => set(null)}
            >
              {cats.map((c, i) => (
                <Cell key={i} fill={tones[i]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="donutlabel">
          <strong>
            {active !== null && cats[active]
              ? Math.round((cats[active].value / sum) * 100) + "%"
              : compactMoney(sum)}
          </strong>
          <small>{cats[active]?.name || "Total revenue"}</small>
        </div>
      </div>
      <div className="catlist">
        {cats.map((c, i) => (
          <button
            onFocus={() => set(i)}
            onBlur={() => set(null)}
            onMouseEnter={() => set(i)}
            onMouseLeave={() => set(null)}
            onClick={() => set(active === i ? null : i)}
            key={i}
          >
            <i style={{ background: tones[i] }} />
            {c.name}
            <b>{sum ? ((100 * c.value) / sum).toFixed(1) : 0}%</b>
          </button>
        ))}
      </div>
    </section>
  );
}
export default function Dashboard({ days, version, nav, analytics = false }) {
  const result = useData("overview?days=" + days, version),
    history = useData("imports", version);
  if (!result.data) return <Wait error={result.error} />;
  const d = result.data;
  return (
    <>
      <Kpis d={d} />
      <div className="chartlayout">
        <Revenue d={d} />
        <Categories d={d} />
      </div>
      {analytics ? (
        <section className="card">
          <h2>Category revenue</h2>
          <p>Revenue in Indian rupees</p>
          <div style={{ height: 240, marginTop: 20 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.categories}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis tickFormatter={compactMoney} />
                <Tooltip formatter={money} />
                <Bar
                  dataKey="value"
                  name="Revenue"
                  fill="var(--line)"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      ) : (
        <div className="lower">
          <section className="card">
            <div className="cardhead">
              <div>
                <h2>Recent pipeline runs</h2>
                <p>Latest activity from your data pipeline</p>
              </div>
              <button
                className="textbutton"
                onClick={() => nav("Pipeline History")}
              >
                View history <ChevronRight size={14} />
              </button>
            </div>
            {!history.data ? (
              <Wait error={history.error} />
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Dataset</th>
                      <th>Status</th>
                      <th>Records</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.data
                      .filter((x) => x.finished)
                      .slice(0, 4)
                      .map((r) => (
                        <tr key={r.id}>
                          <td>
                            <span className="filecell">
                              <FileSpreadsheet size={16} />
                              {r.name}
                            </span>
                          </td>
                          <td>
                            <Status value={r.status} />
                          </td>
                          <td>{num(r.processed)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className="card">
            <div className="cardhead">
              <div>
                <h2>Pipeline health</h2>
                <p>Across all completed imports</p>
              </div>
              <Activity size={18} />
            </div>
            {[
              [Layers3, "Records processed", num(d.health.processed)],
              [CopyCheck, "Duplicates removed", num(d.health.duplicates)],
              [
                ShieldCheck,
                "Data quality",
                d.health.quality == null ? "—" : d.health.quality + "%",
              ],
            ].map(([Icon, name, val]) => (
              <div className="health" key={name}>
                <Icon size={15} />
                {name}
                <b>{val}</b>
              </div>
            ))}
          </section>
        </div>
      )}
    </>
  );
}
