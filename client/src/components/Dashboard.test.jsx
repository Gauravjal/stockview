import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Dashboard } from "./Dashboard";
import StockContext from "./context/StockContext";

jest.mock("../actions/auth", () => ({ logout: jest.fn() }));
jest.mock("./Search.jsx", () => () => <div>Search</div>);
jest.mock("./SideBar.jsx", () => () => <button>Watchlist</button>);
jest.mock("./login.jsx", () => () => <button>Login</button>);
jest.mock("./SignUp.jsx", () => () => <button>Sign Up</button>);
jest.mock("./Overview.jsx", () => () => null);
jest.mock("./Chart.jsx", () => () => null);
jest.mock("./Details.jsx", () => () => null);
jest.mock("./News.jsx", () => () => null);
jest.mock("./StockFeatures.jsx", () => () => null);

function renderDashboard(isAuthenticated) {
  return render(
    <StockContext.Provider value={{ stockSymbol: "AAPL" }}>
      <Dashboard auth={{ isAuthenticated }} logout={jest.fn()} />
    </StockContext.Provider>
  );
}

test("shows account actions instead of the watchlist when signed out", () => {
  renderDashboard(false);
  expect(screen.getByRole("button", { name: "Login" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Sign Up" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Watchlist" })).not.toBeInTheDocument();
});

test("keeps the watchlist available when signed in", () => {
  renderDashboard(true);
  expect(screen.getByRole("button", { name: "Watchlist" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Login" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Sign Up" })).not.toBeInTheDocument();
});

test("highlights the selected stock section", () => {
  renderDashboard(false);
  expect(screen.getByRole("button", { name: "Chart" })).toHaveAttribute("aria-current", "page");
  fireEvent.click(screen.getByRole("button", { name: "News" }));
  expect(screen.getByRole("button", { name: "News" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("button", { name: "Chart" })).not.toHaveAttribute("aria-current");
});

test("renders split data tabs instead of Stock data and activates Filings & Insiders", () => {
  renderDashboard(false);
  expect(screen.queryByRole("button", { name: "Stock data" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Financials" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Filings & Insiders" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Company Intel" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Market" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Filings & Insiders" }));
  expect(screen.getByRole("button", { name: "Filings & Insiders" })).toHaveAttribute("aria-current", "page");
});

