import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

test("renders array results as tables for objects and peers", async () => {
  axios.get
    .mockResolvedValueOnce({ data: {} })
    .mockResolvedValueOnce({
      data: [
        {
          accessNumber: "0000320193-24-000123",
          symbol: "AAPL",
          form: "10-K",
          filedDate: "2024-11-01",
          filingUrl: "https://www.sec.gov/Archives/edgar/data/320193/000032019324000123/aapl-20240928.htm",
        },
      ],
    })
    .mockResolvedValueOnce({ data: ["MSFT"] });
  renderFeatures();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

  fireEvent.change(screen.getByLabelText("Stock data"), { target: { value: "filings" } });
  const filingsTable = await screen.findByRole("table");
  const headers = within(filingsTable).getAllByRole("columnheader").map((el) => el.textContent);
  expect(headers).toEqual(["Access number", "Symbol", "Form", "Filed date", "Filing url"]);
  const filingsRows = within(filingsTable).getAllByRole("row");
  expect(filingsRows).toHaveLength(2);
  expect(within(filingsRows[1]).getByText("0000320193-24-000123")).toBeInTheDocument();
  expect(within(filingsRows[1]).getByText("AAPL")).toBeInTheDocument();
  expect(within(filingsRows[1]).getByText("10-K")).toBeInTheDocument();
  expect(within(filingsRows[1]).getByText("2024-11-01")).toBeInTheDocument();
  expect(within(filingsRows[1]).getByRole("link", { name: /Open link/i })).toHaveAttribute(
    "href",
    "https://www.sec.gov/Archives/edgar/data/320193/000032019324000123/aapl-20240928.htm"
  );

  fireEvent.change(screen.getByLabelText("Stock data"), { target: { value: "peers" } });
  const peersTable = await screen.findByRole("table");
  expect(within(peersTable).getByRole("columnheader", { name: "Symbol" })).toBeInTheDocument();
  const peersRows = within(peersTable).getAllByRole("row");
  expect(peersRows).toHaveLength(2);
  expect(within(peersRows[1]).getByRole("button", { name: "MSFT" })).toBeInTheDocument();
});
