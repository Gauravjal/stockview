import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import SideBar from "./SideBar";

jest.mock("./Watchlist", () => () => <div>Saved stocks</div>);

test("opens and closes the watchlist with the close button and Escape", () => {
  render(<SideBar />);
  const toggle = screen.getByRole("button", { name: "Watchlist" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("Saved stocks")).not.toBeInTheDocument();

  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("Saved stocks")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close watchlist" }));
  expect(screen.queryByText("Saved stocks")).not.toBeInTheDocument();

  fireEvent.click(toggle);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByText("Saved stocks")).not.toBeInTheDocument();
});
