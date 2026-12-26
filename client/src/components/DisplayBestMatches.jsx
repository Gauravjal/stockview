import React from "react";

export default function DisplayBestMatches({ bestMatches, onSelect }) {
  return (
    <ul id="stock-search-results" role="listbox" aria-label="Stock search results"
      className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
      {bestMatches.map((item, index) => (
        <li key={`${item.symbol}-${index}`} role="presentation">
          <button type="button" role="option" aria-selected="false"
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-emerald-50 focus:bg-emerald-50 focus:outline-none"
            onClick={() => onSelect(item.symbol)}>
            <span className="min-w-0">
              <span className="block font-semibold text-slate-800">{item.symbol}</span>
              <span className="block truncate text-sm text-slate-500">{item.description}</span>
            </span>
            {item.type && <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600">{item.type}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
