import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import StockContext from "./context/StockContext";
import { fetchChartEvents, fetchHistoricalData } from "../API/stockAPI";
import Chart from "./Chart";

jest.mock("../API/stockAPI", () => ({ fetchHistoricalData: jest.fn(), fetchChartEvents: jest.fn() }));
let mockChartProps;
jest.mock("react-apexcharts", () => (props) => {
  mockChartProps = props;
  return <div data-testid="chart">{props.series[0].data.length} candles</div>;
});

beforeEach(() => {
  jest.clearAllMocks();
  fetchChartEvents.mockResolvedValue([]);
});

test("shows Alpha Vantage candles and calendar-based range filters", async () => {
  fetchHistoricalData.mockResolvedValue({
    s: "ok",
    t: [1735689600, 1738195200, 1738454400],
    o: [1, 2, 3], h: [2, 3, 4], l: [0, 1, 2], c: [1, 2, 3],
  });
  render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  expect(await screen.findByTestId("chart")).toHaveTextContent("3 candles");
  await waitFor(() => expect(fetchChartEvents).toHaveBeenCalledTimes(1));
  await screen.findByText(/No available events/);
  expect(screen.getByText(/latest 100 trading days/)).toBeInTheDocument();
  expect(screen.getByText("Range change").nextSibling).toHaveTextContent("+200.00%");
  expect(screen.getByText("Range high").nextSibling).toHaveTextContent("4.00");
  expect(screen.getByText("Range low").nextSibling).toHaveTextContent("0.00");
  fireEvent.click(screen.getByText("1W"));
  expect(screen.getByTestId("chart")).toHaveTextContent("2 candles");
  expect(screen.getByText("Range change").nextSibling).toHaveTextContent("+50.00%");
  expect(screen.getByRole("button", { name: "1W" })).toHaveAttribute("aria-pressed", "true");
});

test("switches between candlestick and area chart styles", async () => {
  fetchHistoricalData.mockResolvedValue({
    s: "ok",
    t: [1735689600, 1738195200],
    o: [1, 2], h: [2, 3], l: [0, 1], c: [1.5, 2.5],
  });
  render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  expect(await screen.findByTestId("chart")).toHaveTextContent("2 candles");
  expect(mockChartProps.type).toBe("candlestick");
  fireEvent.click(screen.getByRole("button", { name: "Area" }));
  expect(screen.getByRole("button", { name: "Area" })).toHaveAttribute("aria-pressed", "true");
  expect(mockChartProps.type).toBe("area");
  expect(mockChartProps.series[0].data[0].y).toBe(1.5);
  expect(mockChartProps.options.annotations.yaxis[0].y).toBe(2.5);
});

test("shows a clear error if chart data is unavailable", async () => {
  fetchHistoricalData.mockRejectedValue(new Error("quota"));
  render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  expect(await screen.findByRole("alert")).toHaveTextContent("Alpha Vantage");
});

test("shows a negative range change and avoids division by zero", async () => {
  fetchHistoricalData.mockResolvedValue({
    s: "ok", t: [1736121600, 1736208000], o: [1, 1], h: [3, 2], l: [0, 0], c: [2, 1],
  });
  const { unmount } = render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  expect(await screen.findByText("Range change")).toBeInTheDocument();
  await waitFor(() => expect(fetchChartEvents).toHaveBeenCalledTimes(1));
  await screen.findByText(/No available events/);
  expect(screen.getByText("Range change").nextSibling).toHaveTextContent("-50.00%");
  unmount();
  fetchHistoricalData.mockResolvedValue({
    s: "ok", t: [1736121600, 1736208000], o: [0, 1], h: [1, 2], l: [0, 0], c: [0, 1],
  });
  render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  expect(await screen.findByText("Range change")).toBeInTheDocument();
  await waitFor(() => expect(fetchChartEvents).toHaveBeenCalledTimes(2));
  await screen.findByText(/No available events/);
  expect(screen.getByText("Range change").nextSibling).toHaveTextContent("—");
});

test("groups events including SEC filings on the next trading candle and supports marker and type selection", async () => {
  fetchHistoricalData.mockResolvedValue({
    s: "ok",
    t: [1735862400, 1736121600, 1736208000],
    o: [1, 2, 3], h: [2, 3, 4], l: [0, 1, 2], c: [1, 2, 3],
  });
  fetchChartEvents.mockResolvedValue([
    { type: "dividend", items: [{ exDate: "2025-01-04", amount: 0.25, currency: "USD" }] },
    { type: "insider", items: [{ transactionDate: "2025-01-06", name: "Jane", change: -100 }] },
    { type: "earnings", items: [
      { reportedDate: "2025-01-06", fiscalDateEnding: "2024-12-31", reportedEPS: "2.00",
        estimatedEPS: "1.90", surprise: "0.10", surprisePercentage: "5.26", reportTime: "post-market" },
      { reportedDate: "None", reportedEPS: "99" },
    ] },
    { type: "filings", items: [
      { form: "10-Q", filedDate: "2025-01-05 00:00:00", acceptedDate: "2025-01-05 06:01:27",
        accessNumber: "0000320193-25-000008", filingUrl: "https://www.sec.gov/Archives/edgar/data/1/10q.htm" },
    ] },
  ]);
  render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  expect(await screen.findByRole("button", { name: "2025-01-06: 4 events" })).toBeInTheDocument();
  expect(mockChartProps.options.annotations.points).toHaveLength(1);
  expect(mockChartProps.options.annotations.points[0].x).toBe(Date.parse("2025-01-06T00:00:00Z"));
  act(() => mockChartProps.options.annotations.points[0].label.click());
  expect(screen.getByLabelText("Event details")).toHaveTextContent("2025-01-04 · Dividend ex-date");
  expect(screen.getByLabelText("Event details")).toHaveTextContent("Insider trade: Jane");
  expect(screen.getByLabelText("Event details")).toHaveTextContent("2025-01-06 · Quarterly results");
  expect(screen.getByLabelText("Event details")).toHaveTextContent("2025-01-05 · SEC filing: 10-Q");
  expect(screen.getByLabelText("Event details")).toHaveTextContent("Accession: 0000320193-25-000008");
  expect(screen.getByRole("link", { name: /Open filing/ })).toHaveAttribute("href", "https://www.sec.gov/Archives/edgar/data/1/10q.htm");
  expect(screen.getByLabelText("Event details")).not.toHaveTextContent("99");
  fireEvent.click(screen.getByLabelText(/SEC filings/));
  expect(screen.getByLabelText("Event details")).not.toHaveTextContent("10-Q");
  expect(screen.getByRole("button", { name: "2025-01-06: 3 events" })).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText(/Insider trades/));
  expect(screen.getByLabelText("Event details")).not.toHaveTextContent("Jane");
  expect(screen.getByRole("button", { name: "2025-01-06: 2 events" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "2025-01-06: 2 events" }));
  fireEvent.click(screen.getByLabelText(/Dividends/));
  fireEvent.click(screen.getByLabelText(/Results/));
  expect(screen.queryByLabelText("Event details")).not.toBeInTheDocument();
  expect(mockChartProps.options.annotations.points).toHaveLength(0);
});

test("shows results without treating missing provider values as numbers", async () => {
  fetchHistoricalData.mockResolvedValue({
    s: "ok", t: [1736121600], o: [1], h: [2], l: [0], c: [1],
  });
  fetchChartEvents.mockResolvedValue([
    { type: "earnings", items: [{ reportedDate: "2025-01-06", reportedEPS: "0",
      estimatedEPS: "None", surprise: "", surprisePercentage: null }] },
  ]);
  render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  fireEvent.click(await screen.findByRole("button", { name: "2025-01-06: 1 event" }));
  expect(screen.getByLabelText("Event details")).toHaveTextContent("Reported EPS: 0");
  expect(screen.getByLabelText("Event details")).not.toHaveTextContent("Estimated EPS");
  expect(screen.getByLabelText("Event details")).not.toHaveTextContent("Surprise");
});

test("ignores event responses from a previously selected symbol", async () => {
  let resolveOldEvents;
  fetchHistoricalData.mockResolvedValue({
    s: "ok", t: [1736121600], o: [1], h: [2], l: [0], c: [1],
  });
  fetchChartEvents.mockImplementationOnce(() => new Promise((resolve) => { resolveOldEvents = resolve; }))
    .mockResolvedValueOnce([{ type: "dividend", items: [] }]);
  const { rerender } = render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  await waitFor(() => expect(fetchChartEvents).toHaveBeenCalledTimes(1));
  rerender(<StockContext.Provider value={{ stockSymbol: "MSFT" }}><Chart /></StockContext.Provider>);
  await waitFor(() => expect(fetchChartEvents).toHaveBeenCalledTimes(2));
  await act(async () => resolveOldEvents([{ type: "insider", items: [{ transactionDate: "2025-01-06", name: "Old" }] }]));
  expect(screen.queryByRole("button", { name: /2025-01-06/ })).not.toBeInTheDocument();
});

test("preserves available events when a source fails and retries", async () => {
  fetchHistoricalData.mockResolvedValue({
    s: "ok", t: [1736121600], o: [1], h: [2], l: [0], c: [1],
  });
  fetchChartEvents.mockResolvedValueOnce([
    { type: "dividend", error: true },
    { type: "insider", items: [{ transactionDate: "2025-01-06", name: "Jane" }] },
    { type: "earnings", items: [] },
    { type: "filings", items: [] },
  ]).mockResolvedValueOnce([
    { type: "dividend", items: [] }, { type: "insider", items: [] },
    { type: "earnings", items: [] }, { type: "filings", items: [] },
  ]);
  render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load dividends");
  expect(screen.getByRole("button", { name: "2025-01-06: 1 event" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry events" }));
  await waitFor(() => expect(fetchChartEvents).toHaveBeenCalledTimes(2));
  await screen.findByText(/No available events/);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("supports interactive scaling, log scale, and expanded height", async () => {
  fetchHistoricalData.mockResolvedValue({
    s: "ok", t: [1736121600, 1736208000], o: [10, 12], h: [13, 14], l: [9, 11], c: [12, 13],
  });
  render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  expect(await screen.findByTestId("chart")).toHaveTextContent("2 candles");
  expect(mockChartProps.options.chart.zoom.enabled).toBe(true);
  expect(mockChartProps.options.chart.zoom.autoScaleYaxis).toBe(true);
  expect(mockChartProps.options.chart.toolbar.show).toBe(true);
  const logButton = screen.getByRole("button", { name: "Log" });
  fireEvent.click(logButton);
  expect(logButton).toHaveAttribute("aria-pressed", "true");
  expect(mockChartProps.options.yaxis.logarithmic).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Expand" }));
  expect(mockChartProps.height).toBe(640);
  fireEvent.click(screen.getByRole("button", { name: "Compact" }));
  expect(mockChartProps.height).toBe(430);
});
