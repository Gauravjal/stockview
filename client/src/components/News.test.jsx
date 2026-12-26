import React from "react";
import { act, render, screen } from "@testing-library/react";
import StockContext from "./context/StockContext";
import News from "./News";
import { fetchCompanyNews } from "../API/stockAPI";

jest.mock("../API/stockAPI", () => ({ fetchCompanyNews: jest.fn() }));

function renderNews(symbol = "AAPL") {
  return render(<StockContext.Provider value={{ stockSymbol: symbol }}><News /></StockContext.Provider>);
}

beforeEach(() => fetchCompanyNews.mockReset());

test("shows responsive news cards with article details and safe links", async () => {
  fetchCompanyNews.mockResolvedValue([{
    id: 1, headline: "Company update", summary: "A useful summary", source: "Example News",
    datetime: 1735689600, image: "https://example.com/image.jpg", url: "https://example.com/story",
  }]);
  renderNews();
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  expect(await screen.findByText("Company update")).toBeInTheDocument();
  expect(screen.getByText("Example News")).toBeInTheDocument();
  expect(screen.getByText("A useful summary")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /read article/i })).toHaveAttribute("href", "https://example.com/story");
});

test("displays empty and error states", async () => {
  fetchCompanyNews.mockResolvedValueOnce([]);
  const { unmount } = renderNews();
  expect(await screen.findByText(/No recent news available for AAPL/)).toBeInTheDocument();
  unmount();
  fetchCompanyNews.mockRejectedValueOnce(new Error("offline"));
  renderNews();
  expect(await screen.findByRole("alert")).toHaveTextContent("News is unavailable");
});

test("does not display stale articles when the symbol changes", async () => {
  let resolveFirst;
  fetchCompanyNews.mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
    .mockResolvedValueOnce([{ id: 2, headline: "New company news" }]);
  const { rerender } = renderNews();
  rerender(<StockContext.Provider value={{ stockSymbol: "MSFT" }}><News /></StockContext.Provider>);
  expect(await screen.findByText("New company news")).toBeInTheDocument();
  await act(async () => resolveFirst([{ id: 1, headline: "Old company news" }]));
  expect(screen.queryByText("Old company news")).not.toBeInTheDocument();
});
