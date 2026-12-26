import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { SignUp } from "./SignUp";

jest.mock("../actions/auth", () => ({ register: jest.fn() }));
jest.mock("../components/layout/Alert", () => () => null);

test("opens sign-up and submits the entered credentials", () => {
  const register = jest.fn();
  render(<SignUp register={register} setAlert={jest.fn()} isAuthenticated={false} />);
  fireEvent.click(screen.getByRole("button", { name: "Sign Up" }));
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "investor" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "investor@example.com" } });
  fireEvent.change(screen.getByLabelText("Password", { exact: true }), { target: { value: "password123" } });
  fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "password123" } });
  fireEvent.submit(screen.getByLabelText("Confirm Password").closest("form"));
  expect(register).toHaveBeenCalledWith("investor", "investor@example.com", "password123");
});

test("does not submit mismatched passwords", () => {
  const register = jest.fn();
  const setAlert = jest.fn();
  render(<SignUp register={register} setAlert={setAlert} isAuthenticated={false} />);
  fireEvent.click(screen.getByRole("button", { name: "Sign Up" }));
  fireEvent.change(screen.getByLabelText("Password", { exact: true }), { target: { value: "password123" } });
  fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "different" } });
  fireEvent.submit(screen.getByLabelText("Confirm Password").closest("form"));
  expect(register).not.toHaveBeenCalled();
  expect(setAlert).toHaveBeenCalledWith("Password do not match", "danger");
});
