import axios from "axios";

const searchCache = new Map();
const SEARCH_CACHE_TTL = 5 * 60 * 1000;
const SEARCH_CACHE_MAX = 100;

export const searchSymbol = async (query, signal) => {
  const key = query.trim().toLowerCase();
  const cached = searchCache.get(key);
  if (cached && Date.now() - cached.time < SEARCH_CACHE_TTL) {
    searchCache.delete(key);
    searchCache.set(key, cached);
    return cached.data;
  }
  searchCache.delete(key);
  const response = await axios.get("/api/stocks/search", {
    params: { q: query.trim() },
    signal,
  });
  if (!Array.isArray(response.data?.result)) {
    throw new Error("Invalid search response");
  }
  if (!signal?.aborted) {
    searchCache.set(key, { time: Date.now(), data: response.data });
    if (searchCache.size > SEARCH_CACHE_MAX) {
      searchCache.delete(searchCache.keys().next().value);
    }
  }
  return response.data;
};

export const fetchStockDetails = async (stockSymbol) => {
  const response = await axios.get(`/api/stocks/${encodeURIComponent(stockSymbol)}/profile`);
  return response.data;
};

export const fetchStockMetrics = async (stockSymbol) => {
  const response = await axios.get(
    `/api/stock-features/companies/${encodeURIComponent(stockSymbol)}/metrics`
  );
  return response.data;
};

export const fetchQuote = async (stockSymbol) => {
  const response = await axios.get(`/api/stocks/${encodeURIComponent(stockSymbol)}/quote`);
  return response.data;
};

export const fetchHistoricalData = async (stockSymbol, from, to) => {
  const response = await axios.get(
    `/api/stocks/${encodeURIComponent(stockSymbol)}/candles`,
    { params: { from, to } }
  );
  return response.data;
};

export const fetchChartEvents = async (stockSymbol, from, to) => {
  const company = `/api/stock-features/companies/${encodeURIComponent(stockSymbol)}`;
  const sources = [
    { type: "insider", url: `${company}/insider-transactions`, field: "data" },
    { type: "dividend", url: `${company}/dividends` },
    { type: "earnings", url: `/api/stocks/${encodeURIComponent(stockSymbol)}/earnings`, undated: true },
    { type: "filings", url: `${company}/filings`, undated: true },
  ];
  return Promise.all(sources.map(async ({ type, url, field, undated }) => {
    try {
      const { data } = await axios.get(url, undated ? {} : { params: { from, to } });
      const items = field ? data?.[field] : data;
      if (!Array.isArray(items)) throw new Error("Invalid event response");
      return { type, items };
    } catch (error) {
      return { type, error: true };
    }
  }));
};

export const fetchCompanyNews = async (stockSymbol) => {
  const response = await axios.get(
    `/api/stocks/${encodeURIComponent(stockSymbol)}/news`
  );
  return response.data;
};
