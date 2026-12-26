import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import StockContext from "./context/StockContext";
import StockFeatures from "./StockFeatures";

jest.mock("axios", () => ({ get: jest.fn() }));

function renderFeatures() {
  return render(
    <StockContext.Provider value={{ stockSymbol: "AAPL", setStockSymbol: jest.fn() }}>
      <StockFeatures />
    </StockContext.Provider>
  );
}

beforeEach(() => {
  axios.get.mockReset();
});

test("loads company metrics and only requests another feature when selected", async () => {
  axios.get.mockResolvedValueOnce({ data: { metric: { pe: 25 } } })
    .mockResolvedValueOnce({ data: ["MSFT"] });
  renderFeatures();
  expect(await screen.findByText("25")).toBeInTheDocument();
  expect(axios.get).toHaveBeenCalledTimes(1);
  expect(axios.get).toHaveBeenCalledWith(
    "/api/stock-features/companies/AAPL/metrics", { params: {} }
  );
  fireEvent.change(screen.getByLabelText("Stock data"), { target: { value: "peers" } });
  expect(await screen.findByText("MSFT")).toBeInTheDocument();
  expect(axios.get).toHaveBeenCalledTimes(2);
});

test("only applies exchange changes on submission and displays provider errors", async () => {
  axios.get.mockResolvedValue({ data: {} });
  renderFeatures();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByLabelText("Stock data"), { target: { value: "status" } });
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
  fireEvent.change(screen.getByLabelText("Exchange code"), { target: { value: "L" } });
  expect(axios.get).toHaveBeenCalledTimes(2);
  axios.get.mockRejectedValueOnce({ response: { data: { msg: "Subscription required" } } });
  fireEvent.click(screen.getByText("Apply filters"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Subscription required");
  expect(axios.get).toHaveBeenLastCalledWith(
    "/api/stock-features/market/status", { params: { exchange: "L" } }
  );
});
