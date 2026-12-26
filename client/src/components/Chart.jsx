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
  const grouped = data.length ? groupEvents(eventState.results, data) : new Map();
  const visibleGroups = visibleCandles.map((candle) => ({
    candle,
    events: (grouped.get(candle.x) || []).filter((event) => enabled[event.type]),
  })).filter((group) => group.events.length);
  const selected = visibleGroups.find(({ candle }) => candle.x === selectedDate);
  const failed = eventState.results.filter((result) => result.error);
  const options = {
    chart: { type: "candlestick", height: 350 },
    title: { text: "Candlestick Chart", align: "left" },
    xaxis: { type: "datetime" },
    yaxis: { tooltip: { enabled: true } },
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
    <div className="border" id="chart">
      {chart.loading || chart.symbol !== stockSymbol ? (
        <div className="loading mx-auto my-5 text-center" />
      ) : chart.error ? (
        <p role="alert" className="my-5 text-center">
          Chart data is unavailable. Check your Alpha Vantage API key and quota.
        </p>
      ) : data.length ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
            <fieldset className="flex flex-wrap gap-3 text-sm text-slate-700">
              <legend className="font-semibold">Events</legend>
              {Object.entries(EVENT_TYPES).map(([type, config]) => (
                <label key={type} className="flex items-center gap-1">
                  <input type="checkbox" checked={enabled[type]} onChange={(event) => setEnabled({ ...enabled, [type]: event.target.checked })} />
                  <span style={{ color: config.color }}>{config.marker}</span> {config.label}
                </label>
              ))}
            </fieldset>
            <div className="flex gap-2">
              {ranges.map(([label, days]) => (
                <button key={label} style={{ color: interval === days ? "#76d18f" : "" }}
                  className="bg-blue-100 px-2 hover:bg-green-300" onClick={() => setInterval(days)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <p className="px-3 py-2 text-sm text-slate-500">
            Alpha Vantage free data includes the latest 100 trading days. Events on non-trading days appear on the next candle.
          </p>
          {eventState.loading && <p role="status" className="px-3 text-sm text-slate-500">Loading events...</p>}
          {failed.length > 0 && (
            <p role="alert" className="px-3 text-sm text-amber-700">
              Could not load {failed.map(({ type }) => EVENT_TYPES[type].label.toLowerCase()).join(", ")}. Provider coverage and subscription restrictions may apply.{" "}
              <button className="underline" onClick={() => setEventRetry((value) => value + 1)}>Retry events</button>
            </p>
          )}
          <ReactApexChart options={options} series={[{ data: visibleCandles }]} type="candlestick" height={450} />
          {visibleGroups.length > 0 ? (
            <div className="space-y-3 px-3 pb-4">
              <div className="flex flex-wrap gap-2" aria-label="Chart events">
                {visibleGroups.map(({ candle, events }) => (
                  <button key={candle.x} className="rounded-full border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50"
                    aria-pressed={selectedDate === candle.x} onClick={() => setSelectedDate(candle.x)}>
                    {candle.x.slice(0, 10)}: {events.length} {events.length === 1 ? "event" : "events"}
                  </button>
                ))}
              </div>
              {selected && (
                <section aria-label="Event details" className="rounded-lg border border-slate-200 bg-slate-50 p-3">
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
        <p className="my-5 text-center">No chart data available.</p>
      )}
    </div>
  );
}

export default Chart;
