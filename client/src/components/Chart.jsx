import React, { useContext, useEffect, useState } from "react";
import StockContext from "./context/StockContext";
import ReactApexChart from "react-apexcharts";
import { fetchChartEvents, fetchHistoricalData } from "../API/stockAPI";

const EVENT_TYPES = {
  dividend: { label: "Dividends", shortLabel: "Dividend", marker: "D", color: "#2563eb", softBg: "#eff6ff" },
  insider: { label: "Insider trades", shortLabel: "Insider", marker: "I", color: "#9333ea", softBg: "#faf5ff" },
  earnings: { label: "Results", shortLabel: "Earnings", marker: "R", color: "#d97706", softBg: "#fffbeb" },
  filings: { label: "SEC filings", shortLabel: "SEC Filing", marker: "F", color: "#0f766e", softBg: "#f0fdfa" },
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeDate(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function safeUrl(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function earningsValue(value) {
  if ((typeof value !== "string" && typeof value !== "number") || String(value).trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(value) : null;
}

function formatPrice(value) {
  return Number.isFinite(value)
    ? new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
    : "—";
}

function formatTooltipDate(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function eventDetails(type, item) {
  if (type === "dividend") {
    return {
      date: normalizeDate(item.exDate),
      title: "Dividend ex-date",
      details: [
        item.amount != null && `Amount: ${item.amount}${item.currency ? ` ${item.currency}` : ""}`,
        item.payDate && `Payment date: ${item.payDate}`,
      ].filter(Boolean),
    };
  }
  if (type === "insider") {
    return {
      date: normalizeDate(item.transactionDate),
      title: item.name ? `Insider trade: ${item.name}` : "Insider trade",
      details: [
        item.change != null && `Shares changed: ${item.change}`,
        item.transactionPrice != null && `Price: ${item.transactionPrice}`,
        item.filingDate && `Filed: ${item.filingDate}`,
      ].filter(Boolean),
    };
  }
  if (type === "filings") {
    return {
      date: normalizeDate(item.filedDate) || normalizeDate(item.acceptedDate),
      title: item.form ? `SEC filing: ${item.form}` : "SEC filing",
      details: [
        item.acceptedDate && `Accepted: ${item.acceptedDate}`,
        item.accessNumber && `Accession: ${item.accessNumber}`,
      ].filter(Boolean),
      link: safeUrl(item.filingUrl) || safeUrl(item.reportUrl),
      linkLabel: "Open filing ↗",
    };
  }
  const actual = earningsValue(item.reportedEPS);
  const estimate = earningsValue(item.estimatedEPS);
  const surprise = earningsValue(item.surprise);
  const percentage = earningsValue(item.surprisePercentage);
  return {
    date: normalizeDate(item.reportedDate),
    title: "Quarterly results",
    details: [
      item.fiscalDateEnding && `Fiscal quarter ended: ${item.fiscalDateEnding}`,
      ["pre-market", "post-market", "during-market"].includes(item.reportTime) && `Report time: ${item.reportTime}`,
      actual !== null && `Reported EPS: ${actual}`,
      estimate !== null && `Estimated EPS: ${estimate}`,
      surprise !== null && `EPS surprise: ${surprise}`,
      percentage !== null && `Surprise: ${percentage}%`,
    ].filter(Boolean),
  };
}

function groupEvents(results, candles) {
  const grouped = new Map();
  results.forEach(({ type, items }) => {
    if (!items) return;
    items.forEach((item) => {
      if (!item || typeof item !== "object") return;
      const event = eventDetails(type, item);
      if (typeof event.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(event.date)) return;
      if (event.date < candles[0].x.slice(0, 10) || event.date > candles[candles.length - 1].x.slice(0, 10)) return;
      const candle = candles.find((point) => point.x.slice(0, 10) >= event.date);
      if (!candle) return;
      const events = grouped.get(candle.x) || [];
      events.push({ ...event, type });
      grouped.set(candle.x, events);
    });
  });
  return grouped;
}

function Chart() {
  const { stockSymbol } = useContext(StockContext);
  const [chart, setChart] = useState({ symbol: "", data: [], loading: true, error: false });
  const [eventState, setEventState] = useState({ loading: false, results: [] });
  const [enabled, setEnabled] = useState({ dividend: true, insider: true, earnings: true, filings: true });
  const [selectedDate, setSelectedDate] = useState(null);
  const [eventRetry, setEventRetry] = useState(0);
  const [interval, setInterval] = useState(365);
  const [chartType, setChartType] = useState("candlestick");
  const [scaleMode, setScaleMode] = useState("linear");
  const [isExpanded, setIsExpanded] = useState(false);
  const chartHeight = isExpanded ? 640 : 430;

  useEffect(() => {
    let active = true;
    const today = new Date();
    const from = new Date(today);
    from.setFullYear(from.getFullYear() - 3);
    setChart({ symbol: stockSymbol, data: [], loading: true, error: false });
    setSelectedDate(null);
    fetchHistoricalData(stockSymbol, from.toISOString().slice(0, 10), today.toISOString().slice(0, 10))
      .then((response) => {
        if (!active) return;
        const points = response.s === "ok"
          ? response.t.map((timestamp, index) => ({
              x: new Date(timestamp * 1000).toISOString(),
              y: [response.o[index], response.h[index], response.l[index], response.c[index]],
            }))
          : [];
        setChart({ symbol: stockSymbol, data: points, loading: false, error: false });
      })
      .catch(() => {
        if (active) setChart({ symbol: stockSymbol, data: [], loading: false, error: true });
      });
    return () => { active = false; };
  }, [stockSymbol]);

  useEffect(() => {
    let active = true;
    if (chart.symbol !== stockSymbol || !chart.data.length) {
      setEventState({ loading: false, results: [] });
      return () => { active = false; };
    }
    const last = new Date(chart.data[chart.data.length - 1].x);
    const earliest = new Date(last.getTime() - 365 * 24 * 60 * 60 * 1000);
    const from = [chart.data[0].x.slice(0, 10), earliest.toISOString().slice(0, 10)].sort().pop();
    const to = last.toISOString().slice(0, 10);
    setEventState({ loading: true, results: [] });
    fetchChartEvents(stockSymbol, from, to).then((results) => {
      if (active) setEventState({ loading: false, results });
    });
    return () => { active = false; };
  }, [chart, stockSymbol, eventRetry]);

  const data = chart.symbol === stockSymbol ? chart.data : [];
  const lastDate = data.length ? new Date(data[data.length - 1].x).getTime() : 0;
  const cutoff = lastDate - (interval - 1) * 24 * 60 * 60 * 1000;
  const visibleCandles = data.filter((point) => new Date(point.x).getTime() >= cutoff);
  const firstClose = visibleCandles[0]?.y[3];
  const lastClose = visibleCandles[visibleCandles.length - 1]?.y[3];
  const periodChange = Number.isFinite(firstClose) && firstClose !== 0 && Number.isFinite(lastClose)
    ? ((lastClose - firstClose) / firstClose) * 100 : null;
  const isNegative = periodChange !== null && periodChange < 0;
  const trendColor = isNegative ? "#e11d48" : "#059669";
  const highs = visibleCandles.map((candle) => candle.y[1]).filter(Number.isFinite);
  const lows = visibleCandles.map((candle) => candle.y[2]).filter(Number.isFinite);
  const grouped = data.length ? groupEvents(eventState.results, data) : new Map();
  const visibleGroups = visibleCandles.map((candle) => ({
    candle,
    events: (grouped.get(candle.x) || []).filter((event) => enabled[event.type]),
  })).filter((group) => group.events.length);
  const visibleGroupByTime = new Map(
    visibleGroups.map((group) => [new Date(group.candle.x).getTime(), group.events])
  );
  const selected = visibleGroups.find(({ candle }) => candle.x === selectedDate);
  const failed = eventState.results.filter((result) => result.error);

  const series = chartType === "area"
    ? [{ name: stockSymbol, data: visibleCandles.map((candle) => ({ x: candle.x, y: candle.y[3] })) }]
    : [{ name: stockSymbol, data: visibleCandles }];

  const options = {
    chart: {
      type: chartType,
      height: chartHeight,
      fontFamily: "inherit",
      toolbar: {
        show: true,
        autoSelected: "zoom",
        tools: {
          download: true,
          selection: true,
          zoom: true,
          zoomin: true,
          zoomout: true,
          pan: true,
          reset: true,
        },
      },
      zoom: {
        enabled: true,
        type: "xy",
        autoScaleYaxis: true,
      },
      animations: { enabled: false },
      background: "transparent",
    },
    colors: [trendColor],
    stroke: chartType === "area"
      ? { curve: "smooth", width: 2.5, colors: [trendColor] }
      : { width: 1.5 },
    fill: chartType === "area"
      ? {
          type: "gradient",
          gradient: {
            shadeIntensity: 1,
            opacityFrom: 0.28,
            opacityTo: 0.02,
            stops: [0, 95, 100],
          },
        }
      : { opacity: 1 },
    plotOptions: {
      candlestick: {
        wick: { useFillColor: true },
        colors: { upward: "#059669", downward: "#e11d48" },
      },
    },
    grid: {
      borderColor: "#eef3ef",
      strokeDashArray: 4,
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
      padding: { left: 10, right: 16, top: 8, bottom: 4 },
    },
    xaxis: {
      type: "datetime",
      axisBorder: { show: false },
      axisTicks: { show: false },
      crosshairs: {
        show: true,
        stroke: { color: "#94a3b8", width: 1, dashArray: 4 },
      },
      tooltip: { enabled: false },
      labels: {
        datetimeUTC: true,
        format: interval <= 30 ? "dd MMM" : "MMM yy",
        style: { colors: "#7c9186", fontSize: "11px", fontWeight: 600 },
      },
    },
    yaxis: {
      opposite: true,
      logarithmic: scaleMode === "log",
      tooltip: { enabled: true },
      crosshairs: {
        show: true,
        stroke: { color: "#94a3b8", width: 1, dashArray: 4 },
      },
      labels: {
        formatter: (value) => (Number.isFinite(value) ? formatPrice(value) : ""),
        style: { colors: "#7c9186", fontSize: "11px", fontWeight: 600 },
      },
    },
    tooltip: {
      shared: false,
      theme: "light",
      custom: ({ dataPointIndex }) => {
        const candle = visibleCandles[dataPointIndex];
        if (!candle) return "";
        const [open, high, low, close] = candle.y;
        const ts = new Date(candle.x).getTime();
        const dayChange = Number.isFinite(open) && open !== 0 && Number.isFinite(close)
          ? ((close - open) / open) * 100
          : null;
        const dayColor = dayChange !== null && dayChange < 0 ? "#e11d48" : "#059669";
        const dayBg = dayChange !== null && dayChange < 0 ? "#fff1f2" : "#ecfdf5";
        const events = visibleGroupByTime.get(ts) || [];
        const eventsHtml = events.length
          ? `<div class="chart-tooltip-events">${events
              .slice(0, 3)
              .map(
                (event) =>
                  `<span class="chart-tooltip-pill" style="color:${EVENT_TYPES[event.type].color};background:${EVENT_TYPES[event.type].softBg}">${escapeHtml(event.title)}</span>`
              )
              .join("")}${events.length > 3 ? `<span class="chart-tooltip-more">+${events.length - 3} more</span>` : ""}</div>`
          : "";

        return `
          <div class="chart-tooltip">
            <div class="chart-tooltip-header">
              <span class="chart-tooltip-date">${escapeHtml(formatTooltipDate(ts))}</span>
              ${
                dayChange !== null
                  ? `<span class="chart-tooltip-change" style="color:${dayColor};background:${dayBg}">${dayChange > 0 ? "+" : ""}${dayChange.toFixed(2)}%</span>`
                  : ""
              }
            </div>
            ${
              chartType === "area"
                ? `<div class="chart-tooltip-single"><span>Close</span><strong>${formatPrice(close)}</strong></div>`
                : `<div class="chart-tooltip-grid">
                    <div><span>Open</span><strong>${formatPrice(open)}</strong></div>
                    <div><span>High</span><strong>${formatPrice(high)}</strong></div>
                    <div><span>Low</span><strong>${formatPrice(low)}</strong></div>
                    <div><span>Close</span><strong>${formatPrice(close)}</strong></div>
                  </div>`
            }
            ${eventsHtml}
          </div>
        `;
      },
    },
    annotations: {
      yaxis: Number.isFinite(lastClose)
        ? [
            {
              y: lastClose,
              borderColor: trendColor,
              strokeDashArray: 4,
              opacity: 0.65,
              label: {
                text: formatPrice(lastClose),
                position: "right",
                borderColor: trendColor,
                style: {
                  background: trendColor,
                  color: "#ffffff",
                  fontSize: "10px",
                  fontWeight: 700,
                  padding: { left: 6, right: 6, top: 3, bottom: 3 },
                },
              },
            },
          ]
        : [],
      points: visibleGroups.map(({ candle, events }) => {
        const primary = EVENT_TYPES[events[0].type];
        const anchorY = chartType === "area" ? candle.y[3] : candle.y[2];
        return {
          x: new Date(candle.x).getTime(),
          y: anchorY,
          marker: {
            size: 5,
            fillColor: primary.color,
            strokeColor: "#fff",
            strokeWidth: 2,
          },
          click: () => setSelectedDate(candle.x),
          label: {
            text: events.length > 1 ? String(events.length) : primary.marker,
            borderColor: "#ffffff",
            borderWidth: 1.5,
            borderRadius: 99,
            offsetY: 20,
            padding: { left: 6, right: 6, top: 3, bottom: 3 },
            style: {
              background: primary.color,
              color: "#fff",
              fontSize: "10px",
              fontWeight: 800,
            },
            click: () => setSelectedDate(candle.x),
          },
        };
      }),
    },
  };
  const ranges = [["1W", 7], ["1M", 30], ["3M", 90], ["Latest", 365]];

  return (
    <section className="chart-card" id="chart" aria-label="Price chart">
      {chart.loading || chart.symbol !== stockSymbol ? (
        <div className="chart-loading" role="status"><span className="loading" /> Loading price chart...</div>
      ) : chart.error ? (
        <p role="alert" className="chart-message">
          Chart data is unavailable. Check your Alpha Vantage API key and quota.
        </p>
      ) : data.length ? (
        <>
          <div className="chart-header">
            <div>
              <p className="section-eyebrow">Market performance</p>
              <h2>Price history <span className="chart-heading-symbol">{stockSymbol}</span></h2>
              <p>Daily {chartType === "area" ? "closing trend" : "candlesticks"}, company events &amp; SEC filings</p>
            </div>
            <div className="chart-toolbar">
              <div className="chart-mode-toggle" role="group" aria-label="Chart type">
                <button
                  type="button"
                  className={chartType === "candlestick" ? "is-active" : ""}
                  aria-pressed={chartType === "candlestick"}
                  onClick={() => setChartType("candlestick")}
                >
                  Candles
                </button>
                <button
                  type="button"
                  className={chartType === "area" ? "is-active" : ""}
                  aria-pressed={chartType === "area"}
                  onClick={() => setChartType("area")}
                >
                  Area
                </button>
              </div>
              <div className="chart-mode-toggle" role="group" aria-label="Price scale">
                <button
                  type="button"
                  className={scaleMode === "linear" ? "is-active" : ""}
                  aria-pressed={scaleMode === "linear"}
                  onClick={() => setScaleMode("linear")}
                >
                  Linear
                </button>
                <button
                  type="button"
                  className={scaleMode === "log" ? "is-active" : ""}
                  aria-pressed={scaleMode === "log"}
                  onClick={() => setScaleMode("log")}
                >
                  Log
                </button>
              </div>
              <button
                type="button"
                className="chart-expand-btn"
                aria-pressed={isExpanded}
                onClick={() => setIsExpanded((prev) => !prev)}
              >
                {isExpanded ? "Compact" : "Expand"}
              </button>
              <div className="chart-ranges" aria-label="Chart range">
                {ranges.map(([label, days]) => (
                  <button key={label} type="button" className={interval === days ? "is-active" : ""}
                    aria-pressed={interval === days} onClick={() => setInterval(days)}>{label}</button>
                ))}
              </div>
            </div>
          </div>
          <dl className="chart-stats">
            <div><dt>Latest close</dt><dd>{formatPrice(lastClose)}</dd></div>
            <div><dt>Range change</dt><dd className={periodChange === null ? "" : periodChange < 0 ? "stat-negative" : "stat-positive"}>
              {periodChange === null ? "—" : `${periodChange > 0 ? "+" : ""}${periodChange.toFixed(2)}%`}</dd></div>
            <div><dt>Range high</dt><dd>{formatPrice(highs.length ? Math.max(...highs) : null)}</dd></div>
            <div><dt>Range low</dt><dd>{formatPrice(lows.length ? Math.min(...lows) : null)}</dd></div>
          </dl>
          <div className="chart-controls">
            <fieldset className="event-filters">
              <legend>Events</legend>
              {Object.entries(EVENT_TYPES).map(([type, config]) => (
                <label key={type} className={`event-filter ${enabled[type] ? "is-checked" : ""}`}>
                  <input type="checkbox" checked={enabled[type]} onChange={(event) => setEnabled({ ...enabled, [type]: event.target.checked })} />
                  <span className="event-filter-marker" style={{ color: config.color, borderColor: config.color, background: config.softBg }}>{config.marker}</span> {config.label}
                </label>
              ))}
            </fieldset>
          </div>
          <p className="chart-hint">
            Range change compares the first and last close. Alpha Vantage free data includes the latest 100 trading days. Events on non-trading days appear on the next candle. Drag to zoom, pan, or scroll the chart toolbar to scale like TradingView; use Reset to restore the full view.
          </p>
          {eventState.loading && <p role="status" className="px-6 pb-2 text-sm text-slate-500">Loading events...</p>}
          {failed.length > 0 && (
            <p role="alert" className="px-6 pb-2 text-sm text-amber-700">
              Could not load {failed.map(({ type }) => EVENT_TYPES[type].label.toLowerCase()).join(", ")}. Provider coverage and subscription restrictions may apply.{" "}
              <button className="underline" onClick={() => setEventRetry((value) => value + 1)}>Retry events</button>
            </p>
          )}
          <div className="chart-plot">
            <ReactApexChart options={options} series={series} type={chartType} width="100%" height={chartHeight} />
          </div>
          {visibleGroups.length > 0 ? (
            <div className="chart-events-panel">
              <div className="flex flex-wrap gap-2" aria-label="Chart events">
                {visibleGroups.map(({ candle, events }) => {
                  const primary = EVENT_TYPES[events[0].type];
                  return (
                    <button
                      key={candle.x}
                      type="button"
                      className="event-date"
                      aria-pressed={selectedDate === candle.x}
                      onClick={() => setSelectedDate(candle.x)}
                    >
                      <span className="event-date-dot" style={{ background: primary.color }} aria-hidden="true" />
                      {candle.x.slice(0, 10)}: {events.length} {events.length === 1 ? "event" : "events"}
                    </button>
                  );
                })}
              </div>
              {selected && (
                <section aria-label="Event details" className="event-details">
                  {selected.events.map((event, index) => {
                    const meta = EVENT_TYPES[event.type];
                    return (
                      <div
                        key={`${event.type}-${index}`}
                        className="event-detail-card"
                        style={{ borderLeftColor: meta.color }}
                      >
                        <div className="event-detail-head">
                          <span
                            className="event-badge"
                            style={{ color: meta.color, background: meta.softBg }}
                          >
                            {meta.shortLabel}
                          </span>
                          <p className="font-semibold text-slate-800">{event.date} · {event.title}</p>
                        </div>
                        {event.details.length > 0 && (
                          <div className="event-detail-meta">
                            {event.details.map((detail) => (
                              <span key={detail} className="text-slate-600">{detail}</span>
                            ))}
                          </div>
                        )}
                        {event.link && (
                          <a
                            className="event-detail-link"
                            href={event.link}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {event.linkLabel || "Open link ↗"}
                          </a>
                        )}
                      </div>
                    );
                  })}
                </section>
              )}
            </div>
          ) : !eventState.loading && (
            <p className="px-6 pb-4 text-sm text-slate-500">No available events in this range for the selected types.</p>
          )}
          <p className="px-6 pb-5 text-xs text-slate-400">
            Event coverage depends on Finnhub and Alpha Vantage and your subscriptions. Block deals are not currently available.
          </p>
        </>
      ) : (
        <p className="chart-message">No chart data available.</p>
      )}
    </section>
  );
}

export default Chart;
