import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axios from "axios";
import StockContext from "./context/StockContext";
import StockFeatures from "./StockFeatures";

jest.mock("axios", () => ({ get: jest.fn() }));
jest.mock("react-apexcharts", () => (props) => <div data-testid="feature-chart">{props.type}</div>);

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

test("defaults to Chart view for numeric arrays and switches to Table", async () => {
  axios.get
    .mockResolvedValueOnce({ data: {} })
    .mockResolvedValueOnce({
      data: [
        { period: "2024-09-30", actual: 1.64, estimate: 1.6, surprise: 0.04 },
        { period: "2024-06-30", actual: 1.4, estimate: 1.35, surprise: 0.05 },
        { period: "2024-03-31", actual: 1.53, estimate: 1.5, surprise: 0.03 },
      ],
    });
  renderFeatures();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

  fireEvent.change(screen.getByLabelText("Stock data"), { target: { value: "earnings" } });
  const charts = await screen.findAllByTestId("feature-chart");
  expect(charts).toHaveLength(3);
  charts.forEach((chart) => expect(chart).toHaveTextContent("bar"));
  expect(screen.queryByRole("table")).not.toBeInTheDocument();

  const toggleGroup = screen.getByRole("group", { name: "Data view" });
  const tableBtn = within(toggleGroup).getByRole("button", { name: "Table" });
  const chartBtn = within(toggleGroup).getByRole("button", { name: "Chart" });
  expect(chartBtn).toHaveAttribute("aria-pressed", "true");
  expect(tableBtn).toHaveAttribute("aria-pressed", "false");

  fireEvent.click(tableBtn);
  expect(tableBtn).toHaveAttribute("aria-pressed", "true");
  expect(chartBtn).toHaveAttribute("aria-pressed", "false");
  expect(await screen.findByRole("table")).toBeInTheDocument();
});

test("renders metrics series with Quarterly/Annual and Chart/Table toggles defaulting to Chart", async () => {
  axios.get.mockResolvedValueOnce({
    data: {
      metric: { peBasicExclExtraTTM: 32.1 },
      series: {
        quarterly: {
          currentRatio: [
            { period: "2024-06-30", v: 0.95 },
            { period: "2024-09-30", v: 0.87 },
          ],
          eps: [
            { period: "2024-06-30", v: 1.4 },
            { period: "2024-09-30", v: 1.64 },
          ],
        },
        annual: {
          currentRatio: [
            { period: "2023-09-30", v: 0.99 },
            { period: "2024-09-30", v: 0.87 },
          ],
        },
      },
    },
  });
  const { container } = renderFeatures();

  const charts = await screen.findAllByTestId("feature-chart");
  expect(charts).toHaveLength(2);
  charts.forEach((chart) => expect(chart).toHaveTextContent("bar"));
  expect(screen.queryByRole("table")).not.toBeInTheDocument();

  const summaries = Array.from(container.querySelectorAll("details > summary")).map(
    (el) => el.textContent
  );
  expect(summaries).not.toContain("Series");

  const periodGroup = screen.getByRole("group", { name: "Period type" });
  const quarterlyBtn = within(periodGroup).getByRole("button", { name: "Quarterly" });
  const annualBtn = within(periodGroup).getByRole("button", { name: "Annual" });
  expect(quarterlyBtn).toHaveAttribute("aria-pressed", "true");
  expect(annualBtn).toHaveAttribute("aria-pressed", "false");

  const viewGroup = screen.getByRole("group", { name: "Series view" });
  const chartBtn = within(viewGroup).getByRole("button", { name: "Chart" });
  const tableBtn = within(viewGroup).getByRole("button", { name: "Table" });
  expect(chartBtn).toHaveAttribute("aria-pressed", "true");
  expect(tableBtn).toHaveAttribute("aria-pressed", "false");

  fireEvent.click(annualBtn);
  expect(annualBtn).toHaveAttribute("aria-pressed", "true");
  expect(quarterlyBtn).toHaveAttribute("aria-pressed", "false");
  expect(screen.getAllByTestId("feature-chart")).toHaveLength(1);

  fireEvent.click(tableBtn);
  expect(tableBtn).toHaveAttribute("aria-pressed", "true");
  expect(chartBtn).toHaveAttribute("aria-pressed", "false");
  const matrixTable = await screen.findByRole("table");
  const headers = within(matrixTable)
    .getAllByRole("columnheader")
    .map((el) => el.textContent);
  expect(headers).toEqual(["Metric", "2024-09-30", "2023-09-30"]); }); test("renders SEC filings table-only without Chart/Table toggle", async () => { axios.get.mockResolvedValueOnce({ data: { metric: { pe: 25 } } }).mockResolvedValueOnce({ data: [ { accessNumber: "0000320193-24-000123", symbol: "AAPL", cik: "320193", form: "10-K", filedDate: "2024-11-01 00:00:00", acceptedDate: "2024-11-01 06:01:36", year: 2024 }, { accessNumber: "0000320193-24-000100", symbol: "AAPL", cik: "320193", form: "10-Q", filedDate: "2024-08-02 00:00:00", acceptedDate: "2024-08-02 06:00:12", year: 2024 } ] }); renderFeatures(); await screen.findByText("25"); fireEvent.change(screen.getByLabelText("Stock data"), { target: { value: "filings" } }); const table = await screen.findByRole("table"); expect(table).toBeInTheDocument(); expect(screen.queryByRole("group", { name: "Data view" })).not.toBeInTheDocument(); expect(screen.queryByTestId("feature-chart")).not.toBeInTheDocument(); expect(within(table).getByText("10-K")).toBeInTheDocument();
});
