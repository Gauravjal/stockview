import React, { useState, useEffect, useContext } from "react";
import { connect, useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { MdAdd, MdRemove } from "react-icons/md";
import { FiActivity, FiArrowDownRight, FiArrowUpRight } from "react-icons/fi";
import StockContext from "./context/StockContext";
import { loadUser } from "../actions/auth";
import { fetchQuote } from "../API/stockAPI";

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const formatPrice = (value) => isNumber(value)
  ? new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
  : "—";

export function Overview() {
  const dispatch = useDispatch();
  const { stockSymbol } = useContext(StockContext);
  const [state, setState] = useState({ symbol: "", quote: null, error: false });
  const currentUser = useSelector((store) => store.auth);
  useEffect(() => {
    let active = true;
    setState({ symbol: stockSymbol, quote: null, error: false });
    fetchQuote(stockSymbol)
      .then((quote) => {
        if (active) setState({ symbol: stockSymbol, quote, error: false });
      })
      .catch(() => {
        if (active) setState({ symbol: stockSymbol, quote: null, error: true });
      });
    return () => { active = false; };
  }, [stockSymbol]);

  const addStock = async () => {
    try {
      await axios.put("/api/users/stocks", { stockSymbol });
      dispatch(loadUser());
    } catch (error) {
      console.error(error);
    }
  };
  const quote = state.symbol === stockSymbol ? state.quote : null;
  const change = isNumber(quote?.dp) ? quote.dp : null;
  const inWatchlist = currentUser?.user?.stocks?.some((stock) => stock.stockSymbol === stockSymbol);
  const hasRange = isNumber(quote?.l) && isNumber(quote?.h) && isNumber(quote?.c)
    && quote.h > quote.l && quote.c >= quote.l && quote.c <= quote.h;
  const rangePosition = hasRange ? (quote.c - quote.l) / (quote.h - quote.l) * 100 : null;

  return (
    <section className="quote-card" aria-label={`${stockSymbol} quote`}>
      <div className="quote-primary">
        <div className="quote-label"><FiActivity aria-hidden="true" /> Current price</div>
        <div className="quote-price-row">
          <strong className="quote-price">{formatPrice(quote?.c)}</strong>
          {change !== null && (
            <span className={`quote-change ${change < 0 ? "is-negative" : ""}`}>
              {change < 0 ? <FiArrowDownRight aria-hidden="true" /> : <FiArrowUpRight aria-hidden="true" />}
              {change > 0 ? "+" : ""}{change.toFixed(2)}%
            </span>
          )}
        </div>
        <p className="quote-caption">Latest quote for {stockSymbol} · change vs previous close</p>
        {state.error && state.symbol === stockSymbol && (
          <p role="alert" className="quote-error">Stock data is unavailable. Check your Finnhub configuration and subscription.</p>
        )}
      </div>
      <div className="quote-range">
        <div className="quote-range-heading"><span>Day's range</span><FiActivity aria-hidden="true" /></div>
        <div className="quote-range-values"><span>{formatPrice(quote?.l)}</span><span>{formatPrice(quote?.h)}</span></div>
        <div className="quote-range-track" aria-hidden="true">
          {rangePosition !== null && <span className="quote-range-indicator" style={{ left: `${rangePosition}%` }} />}
        </div>
        <div className="quote-range-caption"><span>Low</span><span>High</span></div>
      </div>
      {currentUser?.isAuthenticated && (
        <button type="button" className="watchlist-action" onClick={addStock}>
          {inWatchlist ? <MdRemove aria-hidden="true" /> : <MdAdd aria-hidden="true" />}
          {inWatchlist ? "Remove from Watchlist" : "Add to watchlist"}
        </button>
      )}
    </section>
  );
}

const mapStateToProps = (state) => ({ auth: state.auth });
export default connect(mapStateToProps, {})(Overview);
