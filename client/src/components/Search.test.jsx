import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Search } from "./Search";
import StockContext from "./context/StockContext";
import { searchSymbol } from "../API/stockAPI";

jest.mock("../API/stockAPI", () => ({ searchSymbol: jest.fn() }));
jest.mock("../actions/auth", () => ({ logout: jest.fn() }));

beforeEach(() => {
  jest.useFakeTimers();
  searchSymbol.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

function setup() {
  const setStockSymbol = jest.fn();
  render(
    <StockContext.Provider value={{ setStockSymbol }}>
      <Search isAuthenticated={false} logout={jest.fn()} />
    </StockContext.Provider>
  );
  return { input: screen.getByLabelText("Search stocks"), setStockSymbol };
}

async function advance() {
  await act(async () => { jest.advanceTimersByTime(350); });
}

test("searches as the user types, debounces, and selects a stock", async () => {
  searchSymbol.mockResolvedValue({ result: [{ symbol: "AAPL", description: "Apple Inc" }] });
  const { input, setStockSymbol } = setup();
  fireEvent.change(input, { target: { value: "a" } });
  fireEvent.change(input, { target: { value: "app" } });
  expect(searchSymbol).not.toHaveBeenCalled();
  await advance();
  expect(searchSymbol).toHaveBeenCalledTimes(1);
  expect(searchSymbol).toHaveBeenCalledWith("app", expect.any(AbortSignal));
  fireEvent.click(screen.getByRole("option", { name: /AAPL/ }));
  expect(setStockSymbol).toHaveBeenCalledWith("AAPL");
  expect(input).toHaveValue("");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("ignores outdated responses and clears results for empty input", async () => {
  let resolveFirst;
  searchSymbol.mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
    .mockResolvedValueOnce({ result: [{ symbol: "MSFT", description: "Microsoft" }] });
  const { input } = setup();
  fireEvent.change(input, { target: { value: "a" } });
  await advance();
  fireEvent.change(input, { target: { value: "ms" } });
  await advance();
  await act(async () => { resolveFirst({ result: [{ symbol: "AAPL" }] }); });
  expect(screen.queryByText("AAPL")).not.toBeInTheDocument();
  expect(screen.getByText("MSFT")).toBeInTheDocument();
  fireEvent.change(input, { target: { value: "" } });
  expect(screen.queryByText("MSFT")).not.toBeInTheDocument();
});

test("shows search errors and rejects unsupported characters", async () => {
  searchSymbol.mockRejectedValue({ response: { data: { msg: "Rate limit reached" } } });
  const { input } = setup();
  fireEvent.change(input, { target: { value: "ABC" } });
  await advance();
  expect(screen.getByRole("alert")).toHaveTextContent("Rate limit reached");
  fireEvent.change(input, { target: { value: "A&" } });
  expect(screen.getByRole("alert")).toHaveTextContent("Use letters");
  expect(searchSymbol).toHaveBeenCalledTimes(1);
});

test("keeps the logout control available for authenticated users", () => {
  const logout = jest.fn();
  render(
    <StockContext.Provider value={{ setStockSymbol: jest.fn() }}>
      <Search isAuthenticated logout={logout} />
    </StockContext.Provider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Log out" }));
  expect(logout).toHaveBeenCalledTimes(1);
});
