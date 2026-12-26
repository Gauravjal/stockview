import React, { useContext, useEffect, useState } from "react";
import { connect } from "react-redux";
import { MdClear, MdLogout } from "react-icons/md";
import { FaSearch } from "react-icons/fa";
import PropTypes from "prop-types";
import DisplayBestMatches from "./DisplayBestMatches";
import StockContext from "./context/StockContext";
import { logout } from "../actions/auth";
import { searchSymbol } from "../API/stockAPI";

function Search({ isAuthenticated, logout }) {
  const { setStockSymbol } = useContext(StockContext);
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const [state, setState] = useState({ status: "idle", matches: [] });

  useEffect(() => {
    const query = input.trim();
    if (!query || !open) {
      setState({ status: "idle", matches: [] });
      return undefined;
    }
    if (!/^[a-zA-Z0-9 .-]{1,64}$/.test(query)) {
      setState({ status: "invalid", matches: [] });
      return undefined;
    }
    let active = true;
    const controller = new AbortController();
    setState({ status: "loading", matches: [] });
    const timeout = setTimeout(async () => {
      try {
        const result = await searchSymbol(query, controller.signal);
        if (active) setState({ status: "ready", matches: result.result.filter((item) => item.symbol) });
      } catch (error) {
        if (active && !controller.signal.aborted) {
          setState({ status: "error", matches: [], message: error.response?.data?.msg });
        }
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [input, open]);

  const selectSymbol = (symbol) => {
    setStockSymbol(symbol);
    setInput("");
    setOpen(false);
  };
  const showResults = open && input.trim();

  return (
    <div className="relative order-last flex w-full min-w-0 items-center gap-2 sm:order-none sm:mx-auto sm:w-auto sm:flex-1 sm:justify-center">
      <form className="relative w-full sm:max-w-md" onSubmit={(event) => {
        event.preventDefault();
        if (state.matches.length) selectSymbol(state.matches[0].symbol);
      }}>
        <FaSearch aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={input}
          maxLength={64}
          aria-label="Search stocks"
          aria-autocomplete="list"
          aria-expanded={Boolean(showResults && state.matches.length)}
          aria-controls="stock-search-results"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-10 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-100"
          placeholder="Search stocks or companies"
          onFocus={() => setOpen(true)}
          onChange={(event) => { setInput(event.target.value); setOpen(true); }}
          onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
        />
        {input && (
          <button type="button" aria-label="Clear search" onClick={() => { setInput(""); setOpen(false); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800">
            <MdClear />
          </button>
        )}
        {showResults && state.status === "ready" && state.matches.length > 0 && (
          <DisplayBestMatches bestMatches={state.matches} onSelect={selectSymbol} />
        )}
        {showResults && state.status !== "idle" && !(state.status === "ready" && state.matches.length > 0) && (
          <div role={state.status === "error" || state.status === "invalid" ? "alert" : "status"}
            className="absolute left-0 right-0 top-full z-50 mt-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-xl">
            {state.status === "loading" && "Searching..."}
            {state.status === "ready" && "No matching stocks found."}
            {state.status === "invalid" && "Use letters, numbers, spaces, dots or hyphens."}
            {state.status === "error" && (state.message || "Search is unavailable. Please try again.")}
          </div>
        )}
      </form>
      {isAuthenticated && (
        <button type="button" aria-label="Log out" title="Log out" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-lg text-slate-500 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-100" onClick={logout}>
          <MdLogout aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

Search.propTypes = {
  logout: PropTypes.func.isRequired,
  isAuthenticated: PropTypes.bool,
};

export { Search };
export default connect((state) => ({ isAuthenticated: state.auth.isAuthenticated }), { logout })(Search);
