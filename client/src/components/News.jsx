import React, { useContext, useEffect, useState } from "react";
import { FiArrowUpRight, FiClock, FiImage, FiRss } from "react-icons/fi";
import StockContext from "./context/StockContext";
import { fetchCompanyNews } from "../API/stockAPI";

function safeUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function formatDate(timestamp) {
  if (!Number.isFinite(Number(timestamp)) || Number(timestamp) <= 0) return null;
  const date = new Date(Number(timestamp) * 1000);
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat(undefined, {
    year: "numeric", month: "short", day: "numeric",
  }).format(date);
}

function NewsCard({ item }) {
  const [imageFailed, setImageFailed] = useState(false);
  const image = safeUrl(item.image);
  const url = safeUrl(item.url);
  const date = formatDate(item.datetime);
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      {image && !imageFailed ? (
        <div className="flex aspect-[16/9] w-full items-center justify-center bg-slate-50 p-3"><img src={image} alt="" loading="lazy" onError={() => setImageFailed(true)} className="h-full w-full object-contain" /></div>
      ) : (
        <div className="flex h-44 items-center justify-center bg-gradient-to-br from-emerald-50 to-slate-100 text-emerald-300"><FiImage size={34} aria-hidden="true" /></div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">{item.source || "Market news"}</span>
          {date && <span className="inline-flex items-center gap-1"><FiClock /> {date}</span>}
        </div>
        <h3 className="mt-3 text-base font-bold leading-snug text-slate-800">
          {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="hover:text-emerald-700">{item.headline || "Untitled article"}</a> : item.headline || "Untitled article"}
        </h3>
        {item.summary && <p className="mt-2 text-sm leading-6 text-slate-500" style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{item.summary}</p>}
        {url && <a href={url} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-emerald-700 hover:text-emerald-800">Read article <FiArrowUpRight /></a>}
      </div>
    </article>
  );
}

export default function News() {
  const { stockSymbol } = useContext(StockContext);
  const [state, setState] = useState({ loading: true, items: [], error: false });

  useEffect(() => {
    let active = true;
    setState({ loading: true, items: [], error: false });
    fetchCompanyNews(stockSymbol)
      .then((items) => {
        if (active) setState({ loading: false, items: Array.isArray(items) ? items : [], error: false });
      })
      .catch(() => {
        if (active) setState({ loading: false, items: [], error: true });
      });
    return () => { active = false; };
  }, [stockSymbol]);

  return (
    <section className="space-y-5 py-5" aria-labelledby="news-heading">
      <header className="flex items-center justify-between gap-4 rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50 via-white to-slate-50 p-5 sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">Stay informed</p>
          <h2 id="news-heading" className="mt-2 text-2xl font-bold text-slate-900">Latest news</h2>
          <p className="mt-1 text-sm text-slate-500">Recent stories and updates for {stockSymbol}.</p>
        </div>
        <div className="hidden rounded-2xl bg-white p-4 text-emerald-600 shadow-sm sm:block"><FiRss size={24} /></div>
      </header>
      {state.loading ? (
        <p role="status" className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">Loading recent news...</p>
      ) : state.error ? (
        <p role="alert" className="rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">News is unavailable. Check your Finnhub configuration and subscription.</p>
      ) : state.items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.items.map((item, index) => <NewsCard key={item.id ?? `${item.url}-${index}`} item={item} />)}
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">No recent news available for {stockSymbol}.</p>
      )}
      <p className="text-xs text-slate-400">News provided by Finnhub. Coverage and availability vary by company.</p>
    </section>
  );
}
