import React, { useContext, useEffect, useState } from "react";
import StockContext from "./context/StockContext";
import ReactApexChart from "react-apexcharts";
import { fetchChartEvents, fetchHistoricalData } from "../API/stockAPI";

const EVENT_TYPES = {
  dividend: { label: "Dividends", marker: "D", color: "#2563eb" },
  insider: { label: "Insider trades", marker: "I", color: "#9333ea" },
  earnings: { label: "Results", marker: "R", color: "#d97706" },
};

function earningsValue(value) {
  if ((typeof value !== "string" && typeof value !== "number") || String(value).trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(value) : null;
}

function eventDetails(type, item) {
  if (type === "dividend") {
    return {
      date: item.exDate,
      title: "Dividend ex-date",
      details: [
        item.amount != null && `Amount: ${item.amount}${item.currency ? ` ${item.currency}` : ""}`,
        item.payDate && `Payment date: ${item.payDate}`,
      ].filter(Boolean),
    };
  }
  if (type === "insider") {
    return {
      date: item.transactionDate,
      title: item.name ? `Insider trade: ${item.name}` : "Insider trade",
      details: [
        item.change != null && `Shares changed: ${item.change}`,
        item.transactionPrice != null && `Price: ${item.transactionPrice}`,
        item.filingDate && `Filed: ${item.filingDate}`,
      ].filter(Boolean),
    };
  }
  const actual = earningsValue(item.reportedEPS);
  const estimate = earningsValue(item.estimatedEPS);
  const surprise = earningsValue(item.surprise);
  const percentage = earningsValue(item.surprisePercentage);
  return {
    date: item.reportedDate,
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
  const [enabled, setEnabled] = useState({ dividend: true, insider: true, earnings: true });
  const [selectedDate, setSelectedDate] = useState(null);
  const [eventRetry, setEventRetry] = useState(0);
  const [interval, setInterval] = useState(365);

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
  const highs = visibleCandles.map((candle) => candle.y[1]).filter(Number.isFinite);
  const lows = visibleCandles.map((candle) => candle.y[2]).filter(Number.isFinite);
  const price = (value) => Number.isFinite(value)
    ? new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) : "—";
  const grouped = data.length ? groupEvents(eventState.results, data) : new Map();
  const visibleGroups = visibleCandles.map((candle) => ({
    candle,
    events: (grouped.get(candle.x) || []).filter((event) => enabled[event.type]),
  })).filter((group) => group.events.length);
  const selected = visibleGroups.find(({ candle }) => candle.x === selectedDate);
  const failed = eventState.results.filter((result) => result.error);
  const options = {
    chart: { type: "candlestick", height: 350, fontFamily: "inherit", toolbar: { show: false }, animations: { enabled: false } },
    plotOptions: { candlestick: { colors: { upward: "#059669", downward: "#e05268" } } },
    grid: { borderColor: "#eaf0ee", strokeDashArray: 4 },
    xaxis: { type: "datetime", axisBorder: { show: false }, axisTicks: { show: false }, labels: { style: { colors: "#82918d" } } },
    yaxis: { tooltip: { enabled: true }, labels: { style: { colors: "#82918d" } } },
    annotations: {
      points: visibleGroups.map(({ candle, events }) => ({
        x: new Date(candle.x).getTime(),
        y: candle.y[2],
        marker: { size: 5, fillColor: EVENT_TYPES[events[0].type].color, strokeColor: "#fff" },
        click: () => setSelectedDate(candle.x),
        label: {
          text: events.length > 1 ? String(events.length) : EVENT_TYPES[events[0].type].marker,
          borderColor: EVENT_TYPES[events[0].type].color,
          offsetY: 18,
          style: { background: EVENT_TYPES[events[0].type].color, color: "#fff" },
          click: () => setSelectedDate(candle.x),
        },
      })),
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
              <p>Daily candlesticks &amp; company events</p>
            </div>
            <div className="chart-ranges" aria-label="Chart range">
              {ranges.map(([label, days]) => (
                <button key={label} type="button" className={interval === days ? "is-active" : ""}
                  aria-pressed={interval === days} onClick={() => setInterval(days)}>{label}</button>
              ))}
            </div>
          </div>
          <dl className="chart-stats">
            <div><dt>Latest close</dt><dd>{price(lastClose)}</dd></div>
            <div><dt>Range change</dt><dd className={periodChange === null ? "" : periodChange < 0 ? "stat-negative" : "stat-positive"}>
              {periodChange === null ? "—" : `${periodChange > 0 ? "+" : ""}${periodChange.toFixed(2)}%`}</dd></div>
            <div><dt>Range high</dt><dd>{price(highs.length ? Math.max(...highs) : null)}</dd></div>
            <div><dt>Range low</dt><dd>{price(lows.length ? Math.min(...lows) : null)}</dd></div>
          </dl>
          <div className="chart-controls">
            <fieldset className="event-filters">
              <legend>Events</legend>
              {Object.entries(EVENT_TYPES).map(([type, config]) => (
                <label key={type} className="event-filter">
                  <input type="checkbox" checked={enabled[type]} onChange={(event) => setEnabled({ ...enabled, [type]: event.target.checked })} />
                  <span className="event-filter-marker" style={{ color: config.color, borderColor: config.color }}>{config.marker}</span> {config.label}
                </label>
              ))}
            </fieldset>
          </div>
          <p className="chart-hint">
            Range change compares the first and last close. Alpha Vantage free data includes the latest 100 trading days. Events on non-trading days appear on the next candle.
          </p>
          {eventState.loading && <p role="status" className="px-3 text-sm text-slate-500">Loading events...</p>}
          {failed.length > 0 && (
            <p role="alert" className="px-3 text-sm text-amber-700">
              Could not load {failed.map(({ type }) => EVENT_TYPES[type].label.toLowerCase()).join(", ")}. Provider coverage and subscription restrictions may apply.{" "}
              <button className="underline" onClick={() => setEventRetry((value) => value + 1)}>Retry events</button>
            </p>
          )}
          <div className="chart-plot">
            <ReactApexChart options={options} series={[{ data: visibleCandles }]} type="candlestick" height={450} />
          </div>
          {visibleGroups.length > 0 ? (
            <div className="space-y-3 px-3 pb-4">
              <div className="flex flex-wrap gap-2" aria-label="Chart events">
                {visibleGroups.map(({ candle, events }) => (
                  <button key={candle.x} className="event-date"
                    aria-pressed={selectedDate === candle.x} onClick={() => setSelectedDate(candle.x)}>
                    {candle.x.slice(0, 10)}: {events.length} {events.length === 1 ? "event" : "events"}
                  </button>
                ))}
              </div>
              {selected && (
                <section aria-label="Event details" className="event-details">
                  {selected.events.map((event, index) => (
                    <div key={`${event.type}-${index}`} className="py-1 text-sm">
                      <p className="font-semibold">{event.date} · {event.title}</p>
                      {event.details.map((detail) => <p key={detail} className="text-slate-600">{detail}</p>)}
                    </div>
                  ))}
                </section>
              )}
            </div>
          ) : !eventState.loading && (
            <p className="px-3 pb-4 text-sm text-slate-500">No available events in this range for the selected types.</p>
          )}
          <p className="px-3 pb-4 text-xs text-slate-500">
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
