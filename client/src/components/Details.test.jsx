import React from "react";
import { act, render, screen } from "@testing-library/react";
import StockContext from "./context/StockContext";
import Details from "./Details";
import { fetchStockDetails, fetchStockMetrics } from "../API/stockAPI";

jest.mock("../API/stockAPI", () => ({
  fetchStockDetails: jest.fn(),
  fetchStockMetrics: jest.fn(),
}));

function renderDetails(symbol = "AAPL") {
  return render(<StockContext.Provider value={{ stockSymbol: symbol }}><Details /></StockContext.Provider>);
}

beforeEach(() => {
  fetchStockDetails.mockReset();
  fetchStockMetrics.mockReset();
});

test("displays formatted profile and financial metric cards", async () => {
  fetchStockDetails.mockResolvedValue({
    ticker: "AAPL", name: "Apple Inc", exchange: "NASDAQ", currency: "USD",
    marketCapitalization: 3000000, shareOutstanding: 15000, finnhubIndustry: "Technology",
    weburl: "https://www.apple.com",
  });
  fetchStockMetrics.mockResolvedValue({ metric: {
    peBasicExclExtraTTM: 25.123, epsBasicExclExtraItemsTTM: 4.5,
    dividendYieldIndicatedAnnual: 0.5, "52WeekHigh": 250,
  } });
  renderDetails();
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  expect(await screen.findByText("Apple Inc")).toBeInTheDocument();
  expect(screen.getByText("USD 3T")).toBeInTheDocument();
  expect(screen.getByText("25.12")).toBeInTheDocument();
  expect(screen.getByText("0.5%")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /website/i })).toHaveAttribute("href", "https://www.apple.com/");
});

test("shows partial profile data when metrics are unavailable", async () => {
  fetchStockDetails.mockResolvedValue({ ticker: "AAPL", name: "Apple Inc" });
  fetchStockMetrics.mockRejectedValue(new Error("unavailable"));
  renderDetails();
  expect(await screen.findByRole("alert")).toHaveTextContent("Financial metrics are unavailable");
  expect(screen.getByText("Apple Inc")).toBeInTheDocument();
});

test("ignores stale requests after changing stocks", async () => {
  let resolveFirst;
  fetchStockDetails.mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
    .mockResolvedValueOnce({ ticker: "MSFT", name: "Microsoft" });
  fetchStockMetrics.mockResolvedValue({ metric: {} });
  const { rerender } = renderDetails();
  rerender(<StockContext.Provider value={{ stockSymbol: "MSFT" }}><Details /></StockContext.Provider>);
  expect(await screen.findByText("Microsoft")).toBeInTheDocument();
  await act(async () => resolveFirst({ ticker: "AAPL", name: "Apple Inc" }));
  expect(screen.queryByText("Apple Inc")).not.toBeInTheDocument();
});

test("renders a clear empty state when neither dataset has data", async () => {
  fetchStockDetails.mockResolvedValue({});
  fetchStockMetrics.mockResolvedValue({ metric: {} });
  renderDetails();
  expect(await screen.findByText("No fundamentals available for AAPL.")).toBeInTheDocument();
});
