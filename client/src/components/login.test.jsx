import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Login } from "./login";

jest.mock("../actions/auth", () => ({ login: jest.fn() }));
jest.mock("../components/layout/Alert", () => () => null);

test("opens login and submits the entered credentials", () => {
  const login = jest.fn();
  render(<Login login={login} />);
  fireEvent.click(screen.getByRole("button", { name: "Login" }));
  expect(screen.getByRole("dialog", { name: "Sign in to StockView" })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "investor@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(login).toHaveBeenCalledWith("investor@example.com", "password123");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
