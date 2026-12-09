import React, { useEffect, useState } from "react";
import { AlertCircle, LoaderCircle, ChevronDown } from "lucide-react";
export const num = (v) => Number(v ?? 0).toLocaleString("en-US");
const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const shortRupees = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1,
});
export const money = (value) => rupees.format(value ?? 0);
export const compactMoney = (value) => shortRupees.format(value ?? 0);
export const dateText = (v) =>
  new Date(v + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
export async function api(path, options) {
  const r = await fetch("/api/" + path, options);
  const data = await r
    .json()
    .catch(() => ({ detail: "The server returned an unexpected response." }));
  if (!r.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Check the inputs and try again.",
    );
  return data;
}
export function useData(path, version = 0) {
  const [state, set] = useState({});
  useEffect(() => {
    let active = true;
    set({});
    api(path)
      .then((data) => active && set({ data }))
      .catch((e) => active && set({ error: e.message }));
    return () => {
      active = false;
    };
  }, [path, version]);
  return state;
}
export function Wait({ error }) {
  return (
    <div className="notice" role="status">
      {error ? (
        <AlertCircle size={17} />
      ) : (
        <LoaderCircle className="spin" size={17} />
      )}{" "}
      {error || "Loading workspace data…"}
    </div>
  );
}
export function Select({ children, ...props }) {
  return (
    <span className="select">
      <select {...props}>{children}</select>
      <ChevronDown size={13} />
    </span>
  );
}
export function Status({ value }) {
  return (
    <span className={"badge " + value.toLowerCase()}>
      <i />
      {value}
    </span>
  );
}
export function GridTable({ cols, rows }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {cols.map((c, i) => (
              <th key={i}>{c.replaceAll("_", " ")}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="empty">No matching records.</p>}
    </div>
  );
}
