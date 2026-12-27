import React, { useContext } from "react";
import SignUp from "./SignUp";
import Login from "./login";
import PropTypes from "prop-types";
import { logout } from "../actions/auth.js";
import { connect } from "react-redux";
import StockContext from "./context/StockContext";
import { AiOutlineStock } from "react-icons/ai";

function Watchlist({ isAuthenticated, logout, auth: { user } }) {
  const { stockSymbol, setStockSymbol } = useContext(StockContext);
  const stocks = user?.stocks || [];

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="border-b border-slate-100 bg-gradient-to-b from-emerald-50/60 to-white px-5 py-4 pr-14">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100/70 text-emerald-700 ring-1 ring-emerald-200/70">
            <AiOutlineStock aria-hidden="true" className="text-xl" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              Watchlist
            </h2>
            <p className="text-xs text-slate-500">
              {isAuthenticated
                ? `${stocks.length} saved ${stocks.length === 1 ? "stock" : "stocks"}`
                : "Save & track tickers"}
            </p>
          </div>
        </div>
      </div>

      {isAuthenticated ? (
        <div className="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar">
          {stocks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100/70 text-emerald-700">
                <AiOutlineStock aria-hidden="true" className="text-xl" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                No stocks in your watchlist
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Search for a ticker to save and revisit it here.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {stocks.map((stock) => {
                const isActive = stock.stockSymbol === stockSymbol;
                return (
                  <button
                    key={stock._id || stock.stockSymbol}
                    type="button"
                    onClick={() => setStockSymbol(stock.stockSymbol)}
                    className={`group flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                      isActive
                        ? "border-emerald-200 bg-emerald-50/80 shadow-sm ring-1 ring-emerald-100"
                        : "border-slate-100 bg-white hover:border-emerald-200 hover:bg-emerald-50/40"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tracking-wide ${
                          isActive
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-100 text-slate-700 group-hover:bg-emerald-100 group-hover:text-emerald-700"
                        }`}
                      >
                        {stock.stockSymbol.slice(0, 2)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {stock.stockSymbol}
                        </p>
                        <p className="text-xs text-slate-500">
                          {isActive ? "Active chart" : "View details"}
                        </p>
                      </div>
                    </div>
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-600"
                      >
                        →
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="m-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100/70 text-emerald-700 ring-1 ring-emerald-200/70">
            <AiOutlineStock aria-hidden="true" className="text-xl" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            Sign in to see your watchlist
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Keep your favorite stocks one click away.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Login />
            <SignUp />
          </div>
        </div>
      )}
    </div>
  );
}

Watchlist.propTypes = {
  auth: PropTypes.object.isRequired,
  logout: PropTypes.func.isRequired,
  isAuthenticated: PropTypes.bool,
};

const mapStateToProps = (state) => ({
  auth: state.auth,
  isAuthenticated: state.auth.isAuthenticated,
});

export default connect(mapStateToProps, { logout })(Watchlist);
