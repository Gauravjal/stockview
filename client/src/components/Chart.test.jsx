import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import StockContext from "./context/StockContext";
import { fetchHistoricalData } from "../API/stockAPI";
import Chart from "./Chart";

jest.mock("../API/stockAPI", () => ({ fetchHistoricalData: jest.fn() }));
jest.mock("react-apexcharts", () => (props) => (
  <div data-testid="chart">{props.series[0].data.length} candles</div>
));

test("shows Alpha Vantage candles and calendar-based range filters", async () => {
  fetchHistoricalData.mockResolvedValue({
    s: "ok",
    t: [1735689600, 1738195200, 1738454400],
    o: [1, 2, 3], h: [2, 3, 4], l: [0, 1, 2], c: [1, 2, 3],
  });
  render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  expect(await screen.findByTestId("chart")).toHaveTextContent("3 candles");
  expect(screen.getByText(/latest 100 trading days/)).toBeInTheDocument();
  fireEvent.click(screen.getByText("1W"));
  expect(screen.getByTestId("chart")).toHaveTextContent("2 candles");
});

test("shows a clear error if chart data is unavailable", async () => {
  fetchHistoricalData.mockRejectedValue(new Error("quota"));
  render(<StockContext.Provider value={{ stockSymbol: "AAPL" }}><Chart /></StockContext.Provider>);
  expect(await screen.findByRole("alert")).toHaveTextContent("Alpha Vantage");
});
