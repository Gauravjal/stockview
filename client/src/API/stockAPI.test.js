import axios from "axios";
import { searchSymbol } from "./stockAPI";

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
