import axios from "axios";
import { fetchChartEvents, searchSymbol } from "./stockAPI";

jest.mock("axios", () => ({ get: jest.fn() }));

beforeEach(() => {
  axios.get.mockReset();
});

test("caches successful search lists case-insensitively until expiry", async () => {
  jest.useFakeTimers();
  axios.get.mockResolvedValue({ data: { result: [{ symbol: "CACHE-TEST" }] } });
  const first = await searchSymbol(" Cache-test ");
  const second = await searchSymbol("cache-test");
  expect(second).toEqual(first);
  expect(axios.get).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(5 * 60 * 1000);
  await searchSymbol("CACHE-TEST");
  expect(axios.get).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});

test("does not cache failed or invalid search responses", async () => {
  axios.get.mockRejectedValueOnce(new Error("network"))
    .mockResolvedValueOnce({ data: {} })
    .mockResolvedValueOnce({ data: { result: [] } });
  await expect(searchSymbol("failed-query")).rejects.toThrow("network");
  await expect(searchSymbol("failed-query")).rejects.toThrow("Invalid search response");
  await expect(searchSymbol("failed-query")).resolves.toEqual({ result: [] });
  expect(axios.get).toHaveBeenCalledTimes(3);
});

test("loads chart event sources independently and rejects invalid responses", async () => {
  axios.get.mockResolvedValueOnce({ data: { data: [{ transactionDate: "2025-01-01" }] } })
    .mockRejectedValueOnce(new Error("subscription"))
    .mockResolvedValueOnce({ data: {} })
    .mockResolvedValueOnce({ data: [{ form: "10-Q", filedDate: "2025-01-15 00:00:00" }] });
  const results = await fetchChartEvents("AAPL", "2025-01-01", "2025-01-31");
  expect(results).toEqual([
    { type: "insider", items: [{ transactionDate: "2025-01-01" }] },
    { type: "dividend", error: true },
    { type: "earnings", error: true },
    { type: "filings", items: [{ form: "10-Q", filedDate: "2025-01-15 00:00:00" }] },
  ]);
  expect(axios.get).toHaveBeenNthCalledWith(2, "/api/stock-features/companies/AAPL/dividends",
    { params: { from: "2025-01-01", to: "2025-01-31" } });
  expect(axios.get).toHaveBeenNthCalledWith(3, "/api/stocks/AAPL/earnings", {});
  expect(axios.get).toHaveBeenNthCalledWith(4, "/api/stock-features/companies/AAPL/filings", {});
});

test("loads Alpha Vantage earnings as company-specific chart events", async () => {
  axios.get.mockResolvedValueOnce({ data: { data: [] } })
    .mockResolvedValueOnce({ data: [] })
    .mockResolvedValueOnce({ data: [{ reportedDate: "2025-01-06", reportedEPS: "2.00" }] })
    .mockResolvedValueOnce({ data: [] });
  const results = await fetchChartEvents("AAPL", "2025-01-01", "2025-01-31");
  expect(results[2]).toEqual({
    type: "earnings", items: [{ reportedDate: "2025-01-06", reportedEPS: "2.00" }],
  });
});
