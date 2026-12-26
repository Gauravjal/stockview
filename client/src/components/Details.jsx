import React, { useContext, useEffect, useState } from "react";
import { FiActivity, FiBarChart2, FiBriefcase, FiExternalLink, FiGlobe } from "react-icons/fi";
import StockContext from "./context/StockContext";
import { fetchStockDetails, fetchStockMetrics } from "../API/stockAPI";

function formatNumber(value, suffix = "") {
  if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) return "—";
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(Number(value))}${suffix}`;
}

function formatMarketCap(value, currency) {
  if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) return "—";
  const cap = Number(value) * 1_000_000;
  const amount = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 2 }).format(cap);
  return currency ? `${currency} ${amount}` : amount;
}

function safeUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function MetricCard({ label, value, note }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-2 text-xl font-bold text-slate-800">{value}</dd>
      {note && <p className="mt-1 text-xs text-slate-400">{note}</p>}
    </div>
  );
}

export default function Details() {
  const { stockSymbol } = useContext(StockContext);
  const [state, setState] = useState({ loading: true, profile: null, metrics: null, profileError: false, metricsError: false });

  useEffect(() => {
    let active = true;
    setState({ loading: true, profile: null, metrics: null, profileError: false, metricsError: false });
    Promise.allSettled([fetchStockDetails(stockSymbol), fetchStockMetrics(stockSymbol)])
      .then(([profile, metrics]) => {
        if (!active) return;
        setState({
          loading: false,
          profile: profile.status === "fulfilled" ? profile.value : null,
          metrics: metrics.status === "fulfilled" ? metrics.value?.metric : null,
          profileError: profile.status === "rejected",
          metricsError: metrics.status === "rejected",
        });
      });
    return () => { active = false; };
  }, [stockSymbol]);

  const profile = state.profile;
  const metrics = state.metrics || {};
  const hasProfile = Boolean(profile?.ticker || profile?.name);
  const hasMetrics = Object.keys(metrics).length > 0;
  const website = safeUrl(profile?.weburl);
  const logo = safeUrl(profile?.logo);

  return (
    <section className="space-y-5 py-5" aria-labelledby="fundamentals-heading">
      <header className="rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50 via-white to-slate-50 p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">Company snapshot</p>
        <h2 id="fundamentals-heading" className="mt-2 text-2xl font-bold text-slate-900">Fundamentals</h2>
        <p className="mt-1 text-sm text-slate-500">A closer look at {stockSymbol}'s business and key financials.</p>
      </header>

      {state.loading ? (
        <p role="status" className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">Loading company fundamentals...</p>
      ) : (
        <>
          {(state.profileError || state.metricsError) && (
            <p role="alert" className="rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">
              {state.profileError && state.metricsError
                ? "Company fundamentals are unavailable right now."
                : state.profileError
                  ? "Company profile is unavailable. Financial metrics are shown if available."
                  : "Financial metrics are unavailable. Company profile is shown if available."}
            </p>
          )}
          {!hasProfile && !hasMetrics && !state.profileError && !state.metricsError ? (
            <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">No fundamentals available for {stockSymbol}.</p>
          ) : (
            <>
              {hasProfile && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                  <div className="flex min-w-0 items-center gap-4">
                    {logo ? <img src={logo} alt="" className="h-14 w-14 rounded-xl border border-slate-100 bg-white object-contain p-1" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                      : <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><FiBriefcase size={24} /></div>}
                    <div className="min-w-0">
                      <p className="truncate text-lg font-bold text-slate-900">{profile.name || stockSymbol}</p>
                      <p className="mt-1 text-sm text-slate-500">{[profile.ticker, profile.exchange].filter(Boolean).join(" · ")}</p>
                    </div>
                  </div>
                  {website && <a href={website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-700"><FiGlobe /> Website <FiExternalLink /></a>}
                </div>
              )}
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700"><FiBarChart2 className="text-emerald-600" /> Key metrics</h3>
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <MetricCard label="Market cap" value={formatMarketCap(profile?.marketCapitalization, profile?.currency)} note="Company profile" />
                  <MetricCard label="P/E ratio" value={formatNumber(metrics.peBasicExclExtraTTM)} note="Trailing twelve months" />
                  <MetricCard label="EPS" value={formatNumber(metrics.epsBasicExclExtraItemsTTM)} note="Trailing twelve months" />
                  <MetricCard label="Dividend yield" value={formatNumber(metrics.dividendYieldIndicatedAnnual, "%")} note="Indicated annual" />
                  <MetricCard label="52-week high" value={formatNumber(metrics["52WeekHigh"])} />
                  <MetricCard label="52-week low" value={formatNumber(metrics["52WeekLow"])} />
                  <MetricCard label="Beta" value={formatNumber(metrics.beta)} />
                  <MetricCard label="Shares outstanding" value={formatNumber(profile?.shareOutstanding, "M")} note="Millions" />
                </dl>
              </div>
              {hasProfile && (
                <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                  <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700"><FiActivity className="text-emerald-600" /> Company information</h3>
                  <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      ["Industry", profile.finnhubIndustry],
                      ["Country", profile.country],
                      ["Currency", profile.currency],
                      ["IPO date", profile.ipo],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
                        <dd className="mt-1 text-sm font-medium text-slate-700">{value || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
              <p className="text-xs text-slate-400">Data provided by Finnhub. Availability varies by company and subscription.</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
