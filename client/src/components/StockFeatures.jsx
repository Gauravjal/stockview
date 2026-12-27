import React, { useContext, useEffect, useState } from "react";
import axios from "axios";
import ReactApexChart from "react-apexcharts";
import StockContext from "./context/StockContext";

export const FEATURE_CATEGORIES = {
  fundamentals: "Fundamentals",
  financials: "Financials",
  filings: "Filings & Insiders",
  intel: "Company Intel",
  market: "Market",
};

const FEATURES = [
  { id: "metrics", label: "Basic financials", scope: "company", category: "fundamentals" },
  { id: "peers", label: "Company peers", scope: "company", category: "financials" },
  { id: "recommendations", label: "Analyst recommendations", scope: "company", category: "financials" },
  { id: "earnings", label: "Earnings surprises (last 4 quarters)", scope: "company", category: "financials" },
  { id: "filings", label: "SEC filings", scope: "company", category: "filings" },
  { id: "reported-financials", label: "Reported financials", scope: "company", category: "financials" },
  { id: "insider-sentiment", label: "Insider sentiment", scope: "company", dates: true, category: "filings" },
  { id: "insider-transactions", label: "Insider transactions", scope: "company", dates: true, category: "filings" },
  { id: "lobbying", label: "Lobbying", scope: "company", dates: true, category: "intel" },
  { id: "government-spending", label: "Government spending", scope: "company", dates: true, category: "intel" },
  { id: "patents", label: "Patents", scope: "company", dates: true, category: "intel" },
  { id: "visa-applications", label: "Visa applications", scope: "company", dates: true, category: "intel" },
  { id: "status", label: "Market status", scope: "market", exchange: true, category: "market" },
  { id: "holidays", label: "Market holidays", scope: "market", exchange: true, category: "market" },
  { id: "symbols", label: "Exchange symbols", scope: "market", exchange: true, category: "market" },
  { id: "news", label: "Market news", scope: "market", category: "market" },
  { id: "earnings-calendar", label: "Earnings calendar", scope: "market", dates: true, category: "market" },
  { id: "ipo-calendar", label: "IPO calendar", scope: "market", dates: true, category: "market" },
  { id: "fda-calendar", label: "FDA advisory calendar", scope: "market", category: "market" },
];

const LABEL_KEYS = [
  "period",
  "filedDate",
  "acceptedDate",
  "date",
  "transactionDate",
  "fiscalDateEnding",
  "reportedDate",
  "year",
  "quarter",
  "symbol",
  "name",
];

const ID_KEYS = new Set(["cik", "id", "accessnumber", "accessionnumber"]);

const BADGE_KEYS = new Set([
  "form",
  "type",
  "status",
  "rating",
  "transactioncode",
  "symbol",
  "action",
]);

function formatLabel(label) {
  return label
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function toNumeric(value) {
  if (value === null || value === undefined || typeof value === "boolean") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function findLabelKey(columns, rows) {
  for (const candidate of LABEL_KEYS) {
    const match = columns.find((col) => col.toLowerCase() === candidate.toLowerCase());
    if (match && rows.some((row) => row && row[match] !== null && row[match] !== undefined && String(row[match]).trim() !== "")) {
      return match;
    }
  }
  return null;
}

function formatCompactNumber(value) {
  const num = toNumeric(value);
  if (num === null) return "—";
  const abs = Math.abs(num);
  if (abs >= 1e9) return `${(num / 1e9).toFixed(abs >= 1e10 ? 1 : 2).replace(/\.0+$/, "")}B`;
  if (abs >= 1e6) return `${(num / 1e6).toFixed(abs >= 1e7 ? 1 : 2).replace(/\.0+$/, "")}M`;
  if (abs >= 1e3) return `${(num / 1e3).toFixed(abs >= 1e4 ? 1 : 2).replace(/\.0+$/, "")}K`;
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(num);
}

function formatShortLabel(raw) {
  if (raw === null || raw === undefined || raw === "") return "";
  const str = String(raw).trim();
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})[ T]\d{2}:\d{2}/);
  const dateStr = isoMatch ? isoMatch[1] : str;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const parsed = new Date(`${dateStr}T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) {
      const mon = parsed.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
      const yr = String(parsed.getUTCFullYear()).slice(-2);
      return `${mon} '${yr}`;
    }
    return dateStr;
  }
  return str.length > 12 ? `${str.slice(0, 11)}…` : str;
}

function isBadgeColumn(key) {
  return BADGE_KEYS.has(String(key).toLowerCase());
}

function getNumericColumns(columns, rows) {
  const minCount = rows.length === 1 ? 1 : 2;
  return columns.filter((col) => {
    if (ID_KEYS.has(col.toLowerCase())) return false;
    let count = 0;
    for (const row of rows) {
      if (row && toNumeric(row[col]) !== null) {
        count += 1;
        if (count >= minCount) return true;
      }
    }
    return false;
  });
}

function renderValue(value, key) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(value);
  if (typeof value === "string" && /^https?:\/\//i.test(value)) {
    return (
      <a
        className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
        href={value}
        target="_blank"
        rel="noopener noreferrer"
      >
        Open link ↗
      </a>
    );
  }
  if (key && isBadgeColumn(key)) {
    const lower = key.toLowerCase();
    const isHighlight = lower === "symbol" || lower === "form";
    return (
      <span
        className={
          isHighlight
            ? "inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800"
            : "inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700"
        }
      >
        {String(value)}
      </span>
    );
  }
  return String(value);
}

function ChartGrid({ rows, columns }) {
  const numericColumns = getNumericColumns(columns, rows).slice(0, 9);
  const labelKey = findLabelKey(columns, rows);

  let orderedRows = rows;
  if (labelKey && rows.length > 1) {
    const firstDate = Date.parse(String(rows[0]?.[labelKey] || ""));
    const lastDate = Date.parse(String(rows[rows.length - 1]?.[labelKey] || ""));
    if (!Number.isNaN(firstDate) && !Number.isNaN(lastDate) && firstDate > lastDate) {
      orderedRows = [...rows].reverse();
    }
  }

  const categories = orderedRows.map((row, idx) =>
    labelKey ? formatShortLabel(row[labelKey]) : `#${idx + 1}`
  );
  const exactLabels = orderedRows.map((row, idx) =>
    labelKey ? String(row[labelKey] ?? `#${idx + 1}`) : `#${idx + 1}`
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {numericColumns.map((col) => {
        const seriesData = orderedRows.map((row) => toNumeric(row[col]));
        const validValues = seriesData.filter((v) => v !== null);
        const latestValue = validValues.length ? validValues[validValues.length - 1] : null;
        const latestColor = latestValue !== null && latestValue < 0 ? "text-rose-600" : "text-emerald-700";

        const options = {
          chart: {
            type: "bar",
            toolbar: { show: false },
            zoom: { enabled: false },
            fontFamily: "inherit",
            animations: { enabled: false },
          },
          plotOptions: {
            bar: {
              borderRadius: 4,
              borderRadiusApplication: "end",
              columnWidth: "58%",
              colors: {
                ranges: [
                  { from: -Infinity, to: -0.000001, color: "#e11d48" },
                  { from: 0, to: Infinity, color: "#059669" },
                ],
              },
            },
          },
          dataLabels: { enabled: false },
          legend: { show: false },
          grid: {
            borderColor: "#eef3ef",
            strokeDashArray: 4,
            yaxis: { lines: { show: true } },
            xaxis: { lines: { show: false } },
            padding: { left: 4, right: 4, top: 0, bottom: 0 },
          },
          xaxis: {
            categories,
            axisBorder: { show: false },
            axisTicks: { show: false },
            labels: {
              style: { colors: "#7c9186", fontSize: "10px" },
              rotate: 0,
              trim: true,
              hideOverlappingLabels: true,
            },
          },
          yaxis: {
            labels: { show: false },
          },
          annotations: {
            yaxis: [
              {
                y: 0,
                borderColor: "#cbd5e1",
                strokeDashArray: 0,
                borderWidth: 1,
              },
            ],
          },
          tooltip: {
            y: {
              formatter: (val) => formatCompactNumber(val),
            },
            x: {
              formatter: (_val, opts) => exactLabels[opts?.dataPointIndex] || "",
            },
          },
        };

        return (
          <div
            key={col}
            className="mini-chart-card rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="truncate text-sm font-semibold text-slate-700">{formatLabel(col)}</h3>
              <span className={`shrink-0 text-sm font-bold tabular-nums ${latestColor}`}>
                {formatCompactNumber(latestValue)}
              </span>
            </div>
            <ReactApexChart
              type="bar"
              height={175}
              options={options}
              series={[{ name: formatLabel(col), data: seriesData }]}
            />
          </div>
        );
      })}
    </div>
  );
}

function isSeriesObject(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  return ["annual", "quarterly"].some((key) => {
    const group = item[key];
    return (
      group &&
      typeof group === "object" &&
      !Array.isArray(group) &&
      Object.values(group).some((val) => Array.isArray(val))
    );
  });
}

function formatSeriesPeriodShort(period) {
  if (!period) return "";
  const str = String(period);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const date = new Date(str + "T00:00:00");
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
    }
  }
  return str.slice(0, 10);
}

function SeriesSection({ series }) {
  const periodKeys = ["quarterly", "annual"].filter(
    (key) => series[key] && typeof series[key] === "object" && Object.keys(series[key]).length > 0
  );
  const [periodType, setPeriodType] = useState(periodKeys[0] || "quarterly");
  const [viewMode, setViewMode] = useState("chart");

  if (!periodKeys.length) return <p className="text-sm text-slate-500">No series data available.</p>;

  const activeGroup = series[periodType] || {};
  const metricEntries = Object.entries(activeGroup)
    .map(([metricKey, points]) => {
      if (!Array.isArray(points)) return null;
      const validPoints = points
        .filter((pt) => pt && pt.period != null && typeof pt.v === "number" && Number.isFinite(pt.v))
        .sort((a, b) => String(a.period).localeCompare(String(b.period)))
        .slice(-12);
      if (!validPoints.length) return null;
      return { metricKey, points: validPoints };
    })
    .filter(Boolean);

  const tablePeriods = Array.from(
    new Set(metricEntries.flatMap((entry) => entry.points.map((pt) => String(pt.period))))
  )
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 12);

  return (
    <div className="space-y-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-slate-700">Financial series</span>
          {periodKeys.length > 0 && (
            <div
              role="group"
              aria-label="Period type"
              className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5"
            >
              {periodKeys.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={periodType === key}
                  onClick={() => setPeriodType(key)}
                  className={
                    "rounded-full px-3 py-1 text-xs font-semibold transition " +
                    (periodType === key
                      ? "bg-white text-emerald-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900")
                  }
                >
                  {key === "quarterly" ? "Quarterly" : "Annual"}
                </button>
              ))}
            </div>
          )}
        </div>
        <div
          role="group"
          aria-label="Series view"
          className="data-view-toggle inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5"
        >
          <button
            type="button"
            aria-pressed={viewMode === "chart"}
            onClick={() => setViewMode("chart")}
            className={
              "rounded-full px-3 py-1 text-xs font-semibold transition " +
              (viewMode === "chart"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900")
            }
          >
            Chart
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "table"}
            onClick={() => setViewMode("table")}
            className={
              "rounded-full px-3 py-1 text-xs font-semibold transition " +
              (viewMode === "table"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900")
            }
          >
            Table
          </button>
        </div>
      </div>

      {!metricEntries.length ? (
        <p className="text-sm text-slate-500">No numeric series available.</p>
      ) : viewMode === "chart" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {metricEntries.map(({ metricKey, points }) => {
            const labels = points.map((pt) => formatSeriesPeriodShort(pt.period));
            const exactLabels = points.map((pt) => String(pt.period));
            const values = points.map((pt) => pt.v);
            const latestValue = values[values.length - 1];
            const latestColor = latestValue >= 0 ? "text-emerald-700" : "text-rose-600";
            const options = {
              chart: {
                type: "bar",
                toolbar: { show: false },
                zoom: { enabled: false },
                animations: { enabled: false },
              },
              legend: { show: false },
              dataLabels: { enabled: false },
              plotOptions: {
                bar: {
                  borderRadius: 3,
                  columnWidth: "65%",
                  colors: {
                    ranges: [
                      { from: 0, to: Number.MAX_SAFE_INTEGER, color: "#059669" },
                      { from: Number.MIN_SAFE_INTEGER, to: -1e-12, color: "#e11d48" },
                    ],
                  },
                },
              },
              grid: {
                borderColor: "#eef3ef",
                strokeDashArray: 4,
                xaxis: { lines: { show: false } },
                yaxis: { lines: { show: true } },
              },
              xaxis: {
                categories: labels,
                axisBorder: { show: false },
                axisTicks: { show: false },
                labels: {
                  style: { colors: "#64748b", fontSize: "10px" },
                  trim: true,
                  hideOverlappingLabels: true,
                },
              },
              yaxis: {
                labels: { show: false },
              },
              annotations: {
                yaxis: [
                  {
                    y: 0,
                    borderColor: "#cbd5e1",
                    strokeDashArray: 0,
                    borderWidth: 1,
                  },
                ],
              },
              tooltip: {
                y: {
                  formatter: (val) => formatCompactNumber(val),
                },
                x: {
                  formatter: (_val, opts) => exactLabels[opts && opts.dataPointIndex] || "",
                },
              },
            };

            return (
              <div
                key={metricKey}
                className="mini-chart-card rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h3 className="truncate text-sm font-semibold text-slate-700">{formatLabel(metricKey)}</h3>
                  <span className={"shrink-0 text-sm font-bold tabular-nums " + latestColor}>
                    {formatCompactNumber(latestValue)}
                  </span>
                </div>
                <ReactApexChart
                  type="bar"
                  height={175}
                  options={options}
                  series={[{ name: formatLabel(metricKey), data: values }]}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="stock-table-wrap overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-700">
                  Metric
                </th>
                {tablePeriods.map((period) => (
                  <th
                    key={period}
                    className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-slate-600"
                  >
                    {period}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metricEntries.map(({ metricKey, points }) => {
                const byPeriod = new Map(points.map((pt) => [String(pt.period), pt.v]));
                return (
                  <tr key={metricKey} className="hover:bg-slate-50/70">
                    <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-2 font-medium text-slate-800">
                      {formatLabel(metricKey)}
                    </td>
                    {tablePeriods.map((period) => {
                      const val = byPeriod.get(period);
                      return (
                        <td
                          key={period}
                          className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-slate-700"
                        >
                          {typeof val === "number" ? formatCompactNumber(val) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ObjectFields({ value, onSelectSymbol, depth = 0 }) {
  const entries = Object.entries(value).sort(([a], [b]) => (a === "series" ? -1 : b === "series" ? 1 : 0));
  if (!entries.length) return <p className="text-sm text-slate-500">No data available.</p>;
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map(([key, item]) => (
        <div key={key} className={item && typeof item === "object" ? "sm:col-span-2 lg:col-span-3" : "min-w-0 rounded-lg bg-slate-50 p-3"}>
          {key === "series" && isSeriesObject(item) ? <SeriesSection series={item} /> : key === "metric" && item && typeof item === "object" && !Array.isArray(item) ? (<div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center justify-between gap-3"><h3 className="text-base font-bold text-slate-800">Key metrics</h3><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">{Object.keys(item).length} metrics</span></div><dl className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">{Object.entries(item).map(([metricKey, metricVal]) => (<div key={metricKey} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 transition-colors hover:border-emerald-200 hover:bg-emerald-50/30"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{formatLabel(metricKey)}</dt><dd className="mt-1.5 break-words text-base font-bold tabular-nums text-slate-900">{renderValue(metricVal, metricKey)}</dd></div>))}</dl></div>) : item && typeof item === "object" ? (
            <details open={depth === 0 || undefined} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <summary className="cursor-pointer text-sm font-semibold text-slate-700">{formatLabel(key)}</summary>
              <div className="mt-3">
                {Array.isArray(item) ? <Result data={item} onSelectSymbol={onSelectSymbol} depth={depth + 1} />
                  : <ObjectFields value={item} onSelectSymbol={onSelectSymbol} depth={depth + 1} />}
              </div>
            </details>
          ) : (
            <>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{formatLabel(key)}</dt>
              <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{renderValue(item, key)}</dd>
            </>
          )}
        </div>
      ))}
    </dl>
  );
}

function Result({ data, onSelectSymbol, depth = 0, showCharts = true }) {
  const [page, setPage] = useState(0);
  const [viewMode, setViewMode] = useState("chart");
  useEffect(() => {
    setPage(0);
    setViewMode("chart");
  }, [data]);
  if (Array.isArray(data)) {
    if (!data.length) return <p className="p-4">No data available.</p>;
    const items = data.slice(page * 20, page * 20 + 20);
    const allObjects = items.every((item) => item && typeof item === "object" && !Array.isArray(item));
    const columns = allObjects
      ? Array.from(new Set(data.flatMap((item) => (item && typeof item === "object" && !Array.isArray(item) ? Object.keys(item) : []))))
      : [];
    const numericColumns = allObjects ? getNumericColumns(columns, data) : [];
    const numericColumnSet = new Set(numericColumns);
    const allSymbols = depth === 0 && items.every((item) => typeof item === "string" && /^[A-Z0-9.-]{1,20}$/.test(item));
    return (
      <div className="space-y-3">
        {allObjects ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-slate-500">
                Showing {page * 20 + 1}–{Math.min((page + 1) * 20, data.length)} of {data.length} records
              </p>
              {depth === 0 && showCharts && numericColumns.length > 0 && (
                <div
                  role="group"
                  aria-label="Data view"
                  className="data-view-toggle inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === "chart"}
                    onClick={() => setViewMode("chart")}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      viewMode === "chart"
                        ? "bg-white text-emerald-700 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Chart
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === "table"}
                    onClick={() => setViewMode("table")}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      viewMode === "table"
                        ? "bg-white text-emerald-700 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Table
                  </button>
                </div>
              )}
            </div>
            {showCharts && viewMode === "chart" && numericColumns.length > 0 ? (
              <ChartGrid rows={data} columns={columns} />
            ) : (
              <div className="stock-table-wrap overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-sm">
                    <tr>
                      {columns.map((key) => (
                        <th
                          key={key}
                          scope="col"
                          className={`whitespace-nowrap px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 ${
                            numericColumnSet.has(key) ? "text-right" : ""
                          }`}
                        >
                          {formatLabel(key)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item, index) => (
                      <tr key={page * 20 + index} className="transition-colors even:bg-slate-50/40 hover:bg-emerald-50/50">
                        {columns.map((key) => {
                          const cell = item[key];
                          const isNumeric = numericColumnSet.has(key);
                          return (
                            <td
                              key={key}
                              className={`whitespace-nowrap px-4 py-3 align-top text-slate-800 ${
                                isNumeric ? "text-right font-medium tabular-nums" : ""
                              }`}
                            >
                              {cell && typeof cell === "object" ? (
                                <details className="min-w-[160px]">
                                  <summary className="cursor-pointer font-medium text-emerald-700 hover:underline">
                                    {Array.isArray(cell) ? `View ${cell.length} items` : "View details"}
                                  </summary>
                                  <div className="mt-2 whitespace-normal text-left">
                                    {Array.isArray(cell)
                                      ? <Result data={cell} onSelectSymbol={onSelectSymbol} depth={depth + 1} />
                                      : <ObjectFields value={cell} onSelectSymbol={onSelectSymbol} depth={depth + 1} />}
                                  </div>
                                </details>
                              ) : renderValue(cell, key)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <div className="stock-table-wrap overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-sm">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {allSymbols ? "Symbol" : "Item"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, index) => (
                  <tr key={page * 20 + index} className="transition-colors even:bg-slate-50/40 hover:bg-emerald-50/50">
                    <td className="whitespace-nowrap px-4 py-3 align-top text-slate-800">
                      {typeof item === "string" ? (
                        depth === 0 && /^[A-Z0-9.-]{1,20}$/.test(item) ? (
                          <button className="font-semibold text-emerald-700 hover:underline" onClick={() => onSelectSymbol(item)}>{item}</button>
                        ) : renderValue(item)
                      ) : item && typeof item === "object" ? (
                        <ObjectFields value={item} onSelectSymbol={onSelectSymbol} depth={depth} />
                      ) : renderValue(item)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.length > 20 && (!showCharts || viewMode !== "chart") && (
          <div className="flex items-center justify-between gap-3 py-4 text-sm text-slate-600">
            <button className="rounded-lg border px-3 py-2 disabled:opacity-40" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page + 1} of {Math.ceil(data.length / 20)}</span>
            <button className="rounded-lg border px-3 py-2 disabled:opacity-40" disabled={(page + 1) * 20 >= data.length} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </div>
    );
  }
  if (data && typeof data === "object") {
    return <ObjectFields value={data} onSelectSymbol={onSelectSymbol} depth={depth} />;
  }
  return <p className="p-4">{renderValue(data)}</p>;
}

export default function StockFeatures({ category } = {}) {
  const { stockSymbol, setStockSymbol } = useContext(StockContext);
  const visibleFeatures = category ? FEATURES.filter((item) => item.category === category) : FEATURES;
  const [featureId, setFeatureId] = useState(visibleFeatures[0].id);
  const [exchange, setExchange] = useState("US");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [state, setState] = useState({ loading: false, data: null, error: null });
  const [appliedFilters, setAppliedFilters] = useState({ exchange: "US", from: "", to: "" });

  useEffect(() => {
    if (!visibleFeatures.some((item) => item.id === featureId)) {
      setFeatureId(visibleFeatures[0].id);
    }
  }, [category]);

  const feature = visibleFeatures.find((item) => item.id === featureId) || visibleFeatures[0];

  useEffect(() => {
    let active = true;
    const params = {};
    if (feature.exchange) params.exchange = appliedFilters.exchange.trim().toUpperCase();
    if (feature.dates) {
      if (appliedFilters.from) params.from = appliedFilters.from;
      if (appliedFilters.to) params.to = appliedFilters.to;
    }
    const base = feature.scope === "company"
      ? `/api/stock-features/companies/${encodeURIComponent(stockSymbol)}`
      : "/api/stock-features/market";
    setState({ loading: true, data: null, error: null });
    axios.get(`${base}/${feature.id}`, { params })
      .then(({ data }) => {
        if (active) setState({ loading: false, data, error: null });
      })
      .catch((error) => {
        if (active) setState({
          loading: false,
          data: null,
          error: error.response?.data?.msg || "Data could not be loaded. Please try again.",
        });
      });
    return () => { active = false; };
  }, [feature, stockSymbol, appliedFilters]);

  return (
    <div className="space-y-5 py-5">
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-emerald-50 to-white p-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          {FEATURE_CATEGORIES[category] || "Market intelligence"}
        </p>
        <h2 className="mt-1 text-xl font-bold text-slate-800">{feature.label}</h2>
        <p className="mt-1 text-sm text-slate-500">{feature.scope === "company" ? `Data for ${stockSymbol}` : "Market-wide data"}</p>
      </div>
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
        {category && visibleFeatures.length === 1 ? null : category ? (
          <div className="flex flex-wrap gap-2" role="tablist" aria-label={FEATURE_CATEGORIES[category] || "Stock data"}>
            {visibleFeatures.map((item) => {
              const active = feature.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFeatureId(item.id)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-700"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        ) : (
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-600">
            Stock data
            <select className="rounded-lg border border-slate-200 bg-white p-2 text-slate-800" value={featureId} onChange={(event) => setFeatureId(event.target.value)}>
              {visibleFeatures.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
        )}
        {feature.exchange && (
          <label className="flex flex-col gap-1">
            Exchange code
            <input className="border rounded p-2" value={exchange} maxLength={15} onChange={(event) => setExchange(event.target.value)} />
          </label>
        )}
        {feature.dates && (
          <>
            <label className="flex flex-col gap-1">From<input className="border rounded p-2" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
            <label className="flex flex-col gap-1">To<input className="border rounded p-2" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
          </>
        )}
        {(feature.exchange || feature.dates) && (
          <button className="rounded bg-green-500 px-4 py-2" onClick={() => setAppliedFilters({ exchange, from, to })}>Apply filters</button>
        )}
      </div>
      <p className="text-sm text-gray-600">
        Coverage, history, and availability depend on Finnhub and your subscription. Select a feature to load it.
      </p>
      {state.loading ? <p role="status" className="rounded-xl bg-slate-50 p-5 text-slate-500">Loading stock data…</p> : state.error ? (
        <p role="alert" className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">{state.error}</p>
      ) : <Result data={state.data} onSelectSymbol={setStockSymbol} showCharts={feature.id !== "filings"} />}
    </div>
  );
}
